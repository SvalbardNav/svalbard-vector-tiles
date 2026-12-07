import JSZip from 'jszip';
import type { RepoConfig, RepoFile, StyleConfig } from '../types/svalbard';
import { buildProductionStyleJson, getPmtilesReleaseUrl } from './mapStyleBuilder';

export function generateBuildTilesWorkflow(repo: RepoConfig): string {
  const tag = repo.releaseTag.trim() || 'v1.0.0';
  const s100Url =
    repo.s100DatasetUrl.trim() ||
    'https://publicdatasets.data.npolar.no/kartdata/NP_S100_SHP.zip';
  const s0Url =
    repo.s0StedsnavnUrl.trim() ||
    'https://publicdatasets.data.npolar.no/kartdata/NP_S0_Stedsnavn_FileGDB.zip';

  return `name: Build Svalbard PMTiles

on:
  workflow_dispatch:
    inputs:
      release_tag:
        description: 'GitHub Release tag (e.g. ${tag})'
        required: false
        default: '${tag}'
      s100_url:
        description: 'Norsk Polarinstitutt NP_S100 Shapefile ZIP URL'
        required: false
        default: '${s100Url}'
      s0_stedsnavn_url:
        description: 'Norsk Polarinstitutt NP_S0_Stedsnavn FileGDB ZIP URL'
        required: false
        default: '${s0Url}'
  schedule:
    - cron: '0 0 1 * *'

permissions:
  contents: write

jobs:
  build-tiles:
    name: Build & Publish TopoSvalbard PMTiles
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v6

      - name: Install GDAL and Tippecanoe build dependencies
        run: |
          sudo apt-get update
          sudo apt-get install -y --no-install-recommends \\
            gdal-bin \\
            libgdal-dev \\
            build-essential \\
            libsqlite3-dev \\
            zlib1g-dev \\
            unzip \\
            curl \\
            jq \\
            python3 \\
            ca-certificates
          ogr2ogr --version

      - name: Compile Felt tippecanoe from source
        run: |
          git clone --depth 1 https://github.com/felt/tippecanoe.git /tmp/tippecanoe
          cd /tmp/tippecanoe
          make -j"$(nproc)"
          sudo make install
          tippecanoe --version

      - name: Download Norsk Polarinstitutt datasets
        env:
          S100_URL: \${{ inputs.s100_url || '${s100Url}' }}
          S0_URL: \${{ inputs.s0_stedsnavn_url || '${s0Url}' }}
        run: |
          mkdir -p data/s100 data/stedsnavn data/geojson dist

          download_zip() {
            local out="$1"
            shift
            for url in "$@"; do
              echo "Downloading $url ..."
              if curl -fL --retry 3 --retry-delay 5 --connect-timeout 30 "$url" -o "$out" && unzip -tq "$out" >/dev/null 2>&1; then
                echo "Verified valid ZIP from $url ($(du -h "$out" | cut -f1))"
                return 0
              fi
              echo "Invalid or non-ZIP response from $url, trying next mirror..."
              rm -f "$out"
            done
            echo "::error::Failed to download a valid ZIP archive for $out"
            return 1
          }

          download_zip data/s100.zip \\
            "$S100_URL" \\
            "https://publicdatasets.data.npolar.no/kartdata/NP_S100_SHP.zip" \\
            "https://publicdata.npolar.no/kartdata/NP_S100_SHP.zip"

          download_zip data/stedsnavn.zip \\
            "$S0_URL" \\
            "https://publicdatasets.data.npolar.no/kartdata/NP_S0_Stedsnavn_FileGDB.zip" \\
            "https://publicdata.npolar.no/kartdata/NP_S0_Stedsnavn_FileGDB.zip"

          unzip -o -q data/s100.zip -d data/s100
          unzip -o -q data/stedsnavn.zip -d data/stedsnavn

          echo "=== Extracted S100 Shapefiles ==="
          find data/s100 -iname "*.shp" | sort
          echo "=== Extracted Stedsnavn Containers ==="
          find data/stedsnavn \\( -iname "*.gdb" -o -iname "*.shp" -o -iname "*.gpkg" \\) | sort

      - name: Extract and reproject layers (EPSG:25833 -> EPSG:4326)
        run: |
          chmod +x scripts/extract-layers.sh scripts/build-pmtiles.sh scripts/build-sprites.py
          ./scripts/extract-layers.sh data/s100 data/stedsnavn data/geojson

      - name: Compile svalbard.pmtiles with Felt tippecanoe
        env:
          MIN_ZOOM: '${repo.minZoom}'
          MAX_ZOOM: '${repo.maxZoom}'
        run: |
          ./scripts/build-pmtiles.sh data/geojson dist/svalbard.pmtiles

      - name: Generate TopoSvalbard 1x & 2x MapLibre sprites
        run: |
          python3 scripts/build-sprites.py dist
          ls -lh dist/sprite*

      - name: Stamp GitHub Release URLs into MapLibre style.json
        env:
          RELEASE_TAG: \${{ inputs.release_tag || '${tag}' }}
        run: |
          RELEASE_BASE="https://github.com/\${{ github.repository }}/releases/download/\${RELEASE_TAG}"
          PMTILES_URL="pmtiles://\${RELEASE_BASE}/svalbard.pmtiles"
          SPRITE_URL="\${RELEASE_BASE}/sprite"
          jq --arg url "$PMTILES_URL" --arg sprite "$SPRITE_URL" \\
            '.sources.svalbard.url = $url | .sprite = $sprite' \\
            style/style.json > dist/style.json

      - name: Publish svalbard.pmtiles, style.json & sprites to GitHub Release
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          RELEASE_TAG: \${{ inputs.release_tag || '${tag}' }}
        run: |
          ASSETS=(
            dist/svalbard.pmtiles
            dist/style.json
            dist/sprite.png
            dist/sprite.json
            dist/sprite@2x.png
            dist/sprite@2x.json
          )
          if gh release view "$RELEASE_TAG" >/dev/null 2>&1; then
            gh release upload "$RELEASE_TAG" "\${ASSETS[@]}" --clobber
          else
            gh release create "$RELEASE_TAG" \\
              "\${ASSETS[@]}" \\
              --title "Svalbard Vector Tiles (\${RELEASE_TAG})" \\
              --notes "Built automatically from Norsk Polarinstitutt NP_S100_SHP and NP_S0_Stedsnavn_FileGDB (EPSG:25833 -> EPSG:4326) with official TopoSvalbard colors, stippled moraines/river plains, red roads, peak spot heights, all mountain/river/glacier/valley names, sprites, and Course-Up ready style.json." \\
              --latest
          fi
`;
}

export function generateExtractLayersScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

S100_DIR="\${1:-data/s100}"
STEDSNAVN_DIR="\${2:-data/stedsnavn}"
OUT_DIR="\${3:-data/geojson}"

mkdir -p "$OUT_DIR"

extract_shp() {
  local pattern="$1"
  local out_file="$2"
  local shp
  shp=$(find "$S100_DIR" -type f -iname "*.shp" | grep -iE "$pattern" | head -n 1 || true)

  if [[ -z "$shp" ]]; then
    echo "WARN: No shapefile matching '$pattern' found in $S100_DIR; creating empty $out_file"
    : > "$out_file"
    return 0
  fi

  echo "[ogr2ogr] $shp -> $out_file (EPSG:25833 -> EPSG:4326)"
  ogr2ogr -f GeoJSONSeq \\
    --config OGR_ENABLE_PARTIAL_REPROJECTION YES \\
    -s_srs EPSG:25833 \\
    -t_srs EPSG:4326 \\
    -lco RS=NO \\
    -makevalid \\
    -skipfailures \\
    "$out_file" "$shp"
}

# Full TopoSvalbard NP_S100_SHP terrain, hydrography, roads, cabins & peak spot heights
extract_shp 'S100_Land_f\\.shp$' "\${OUT_DIR}/land.geojsonseq"
extract_shp 'S100_Isbreer_f\\.shp$' "\${OUT_DIR}/glaciers.geojsonseq"
extract_shp 'S100_(Koter|Hoydekurver)_l\\.shp$' "\${OUT_DIR}/contours.geojsonseq"
extract_shp 'S100_Vann_f\\.shp$' "\${OUT_DIR}/lakes.geojsonseq"
extract_shp 'S100_Vann_l\\.shp$' "\${OUT_DIR}/rivers.geojsonseq"
extract_shp 'S100_Elvesletter_f\\.shp$' "\${OUT_DIR}/river_plains.geojsonseq"
extract_shp 'S100_Morener_f\\.shp$' "\${OUT_DIR}/moraines.geojsonseq"
extract_shp 'S100_TekniskSituasjon_f\\.shp$' "\${OUT_DIR}/builtup.geojsonseq"
extract_shp 'S100_TekniskSituasjon_l\\.shp$' "\${OUT_DIR}/roads.geojsonseq"
extract_shp 'S100_(TekniskSituasjon|Bygninger|Hytte).*_p\\.shp$' "\${OUT_DIR}/cabins.geojsonseq"
extract_shp 'S100_H.*ydepunkt_p\\.shp$' "\${OUT_DIR}/spot_heights.geojsonseq"

# Extract ALL NP_S0_Stedsnavn point names (mountains, peaks, ridges, settlements)
# AND ALL line names (rivers, glaciers, valleys, fjords) with skrivemaate, prioritet & etikett
: > "\${OUT_DIR}/places.geojsonseq"
: > "\${OUT_DIR}/place_lines.geojsonseq"
GDB_DIR=$(find "$STEDSNAVN_DIR" -type d -iname "*.gdb" | head -n 1 || true)

if [[ -n "$GDB_DIR" ]]; then
  echo "Inspecting FileGDB layers in $GDB_DIR:"
  ogrinfo -so -q "$GDB_DIR"

  extract_gdb_layer() {
    local layer="$1"
    local default_prio="$2"
    local dest="$3"
    if ogrinfo -so -q "$GDB_DIR" | awk '{print $2}' | grep -qx "$layer"; then
      echo "[ogr2ogr] $GDB_DIR ($layer -> $dest)"
      ogr2ogr -f GeoJSONSeq \\
        --config OGR_ENABLE_PARTIAL_REPROJECTION YES \\
        -s_srs EPSG:25833 \\
        -t_srs EPSG:4326 \\
        -lco RS=NO \\
        -skipfailures \\
        /vsistdout/ "$GDB_DIR" "$layer" \\
      | jq -c --argjson dp "$default_prio" '
          select(.geometry != null)
          | (.properties | with_entries(.key |= ascii_downcase)) as $raw
          | ($raw.skrivemaate // $raw.snavn // $raw.textstring // $raw.navn // $raw.name // "") as $label
          | select($label != "")
          | (($raw.mstokk // 0) | tonumber? // 0) as $ms
          | (($raw.etikett // 131) | tonumber? // 131) as $et
          | (
              if ($ms >= 2000000) then 1
              elif ($ms >= 1000000) then 2
              elif ($ms >= 250000) then 3
              elif ($et == 111 or $et == 211) then 2
              elif ($et == 121 or $et == 221) then 3
              else (($raw.prioritet // $raw.prio // $dp) | tonumber? // $dp)
              end
            ) as $prio
          | (
              if $prio <= 1 then 4
              elif $prio == 2 then 6
              elif $prio == 3 then 8
              else 9
              end
            ) as $mz
          | {
              type: "Feature",
              tippecanoe: { minzoom: $mz },
              properties: {
                skrivemaate: $label,
                prioritet: $prio,
                etikett: $et,
                mstokk: $ms,
                terrengform: ($raw.terrengform // $raw.terrengfor // "")
              },
              geometry: .geometry
            }
        ' >> "$dest"
    fi
  }

  # Point place names (all mountains, peaks, ridges, settlements, bays)
  extract_gdb_layer "S2000_Stedsnavn_p" 1 "\${OUT_DIR}/places.geojsonseq"
  extract_gdb_layer "S1000_Stedsnavn_p" 2 "\${OUT_DIR}/places.geojsonseq"
  extract_gdb_layer "S250_Stedsnavn_p" 3 "\${OUT_DIR}/places.geojsonseq"
  extract_gdb_layer "S100_Stedsnavn_p" 4 "\${OUT_DIR}/places.geojsonseq"

  # Line place names (all rivers, glaciers, valleys, fjords)
  extract_gdb_layer "S2000_Stedsnavn_l" 1 "\${OUT_DIR}/place_lines.geojsonseq"
  extract_gdb_layer "S1000_Stedsnavn_l" 2 "\${OUT_DIR}/place_lines.geojsonseq"
  extract_gdb_layer "S250_Stedsnavn_l" 3 "\${OUT_DIR}/place_lines.geojsonseq"
  extract_gdb_layer "S100_Stedsnavn_l" 4 "\${OUT_DIR}/place_lines.geojsonseq"
else
  STEDS_SHP=$(find "$STEDSNAVN_DIR" -type f -iname "*.shp" | head -n 1 || true)
  if [[ -n "$STEDS_SHP" ]]; then
    echo "[ogr2ogr] $STEDS_SHP -> \${OUT_DIR}/places.geojsonseq"
    ogr2ogr -f GeoJSONSeq \\
      --config OGR_ENABLE_PARTIAL_REPROJECTION YES \\
      -s_srs EPSG:25833 \\
      -t_srs EPSG:4326 \\
      -lco RS=NO \\
      -skipfailures \\
      /vsistdout/ "$STEDS_SHP" \\
    | jq -c '
        select(.geometry != null)
        | .properties |= (
            with_entries(.key |= ascii_downcase)
            | {
                skrivemaate: (.skrivemaate // .snavn // .navn // .name // ""),
                prioritet: ((.prioritet // .prio // 4) | tonumber? // 4),
                etikett: ((.etikett // 131) | tonumber? // 131)
              }
          )
        | select(.properties.skrivemaate != "")
      ' > "\${OUT_DIR}/places.geojsonseq"
  else
    echo "WARN: No Stedsnavn dataset found in $STEDSNAVN_DIR"
  fi
fi

wc -l "\${OUT_DIR}"/*.geojsonseq
ls -lh "$OUT_DIR"
`;
}

export function generateBuildPmtilesScript(repo: RepoConfig): string {
  return `#!/usr/bin/env bash
set -euo pipefail

GEOJSON_DIR="\${1:-data/geojson}"
OUT_PMTILES="\${2:-dist/svalbard.pmtiles}"
MIN_ZOOM="\${MIN_ZOOM:-${repo.minZoom}}"
MAX_ZOOM="\${MAX_ZOOM:-${repo.maxZoom}}"

mkdir -p "$(dirname "$OUT_PMTILES")"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

BASE_LAYERS=()
for layer in land glaciers lakes rivers river_plains moraines builtup roads cabins spot_heights; do
  if [[ -s "\${GEOJSON_DIR}/\${layer}.geojsonseq" ]]; then
    BASE_LAYERS+=(-L "\${layer}:\${GEOJSON_DIR}/\${layer}.geojsonseq")
  fi
done

PARTS=()

if [[ \${#BASE_LAYERS[@]} -gt 0 ]]; then
  tippecanoe \\
    -o "\${TMP_DIR}/base.pmtiles" \\
    --force \\
    --read-parallel \\
    --minimum-zoom="$MIN_ZOOM" \\
    --maximum-zoom="$MAX_ZOOM" \\
    --coalesce-densest-as-needed \\
    --extend-zooms-if-still-dropping \\
    --simplification=4 \\
    "\${BASE_LAYERS[@]}"
  PARTS+=("\${TMP_DIR}/base.pmtiles")
fi

if [[ -s "\${GEOJSON_DIR}/contours.geojsonseq" ]]; then
  tippecanoe \\
    -o "\${TMP_DIR}/contours.pmtiles" \\
    --force \\
    --read-parallel \\
    --minimum-zoom="$MIN_ZOOM" \\
    --maximum-zoom="$MAX_ZOOM" \\
    --drop-densest-as-needed \\
    --simplification=6 \\
    -L "contours:\${GEOJSON_DIR}/contours.geojsonseq"
  PARTS+=("\${TMP_DIR}/contours.pmtiles")
fi

# Compile ALL mountain/peak/settlement point names with --drop-rate=1 (zero dropped names)
if [[ -s "\${GEOJSON_DIR}/places.geojsonseq" ]]; then
  tippecanoe \\
    -o "\${TMP_DIR}/places.pmtiles" \\
    --force \\
    --read-parallel \\
    --minimum-zoom="$MIN_ZOOM" \\
    --maximum-zoom="$MAX_ZOOM" \\
    --include=skrivemaate \\
    --include=prioritet \\
    --include=etikett \\
    --include=mstokk \\
    --include=terrengform \\
    --order-by=prioritet \\
    --drop-rate=1 \\
    --no-feature-limit \\
    --no-tile-size-limit \\
    -L "places:\${GEOJSON_DIR}/places.geojsonseq"
  PARTS+=("\${TMP_DIR}/places.pmtiles")
fi

# Compile ALL river/glacier/valley/fjord line names with zero dropping & intact label curves
if [[ -s "\${GEOJSON_DIR}/place_lines.geojsonseq" ]]; then
  tippecanoe \\
    -o "\${TMP_DIR}/place_lines.pmtiles" \\
    --force \\
    --read-parallel \\
    --minimum-zoom="$MIN_ZOOM" \\
    --maximum-zoom="$MAX_ZOOM" \\
    --include=skrivemaate \\
    --include=prioritet \\
    --include=etikett \\
    --include=mstokk \\
    --include=terrengform \\
    --no-line-simplification \\
    --no-feature-limit \\
    --no-tile-size-limit \\
    -L "place_lines:\${GEOJSON_DIR}/place_lines.geojsonseq"
  PARTS+=("\${TMP_DIR}/place_lines.pmtiles")
fi

tile-join \\
  --force \\
  --no-tile-size-limit \\
  --name="Svalbard Vector Tiles (TopoSvalbard S100 + S0)" \\
  --attribution="© Norsk Polarinstitutt (CC BY 4.0)" \\
  -o "$OUT_PMTILES" \\
  "\${PARTS[@]}"

ls -lh "$OUT_PMTILES"
`;
}

export function generateBuildSpritesScript(): string {
  return `#!/usr/bin/env python3
"""
Generates 1x and 2x MapLibre sprite sheets matching official TopoSvalbard
(https://toposvalbard.npolar.no) symbols and seamless fill patterns using
Python 3 stdlib only (no Pillow/ImageMagick required):
  - toposvalbard-cabin (crisp dark square building/cabin marker)
  - toposvalbard-settlement-major (Longyearbyen ringed circle)
  - toposvalbard-settlement-minor (secondary settlement circle)
  - toposvalbard-moraine-pattern (16x16 seamless brown stipple over warm sand)
  - toposvalbard-riverplain-pattern (16x16 seamless light-blue stipple)
"""

import json
import os
import struct
import sys
import zlib


def write_png(path: str, width: int, height: int, pixels) -> None:
    raw = bytearray()
    for y in range(height):
        raw.append(0)
        for x in range(width):
            raw.extend(pixels[y][x])

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), 9)
    with open(path, "wb") as f:
        f.write(b"\\x89PNG\\r\\n\\x1a\\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b""))


def build_sprite(out_dir: str, scale: int) -> None:
    s = scale
    w, h = 96 * s, 24 * s
    px = [[(0, 0, 0, 0) for _ in range(w)] for _ in range(h)]

    def rect(x0: int, y0: int, rw: int, rh: int, rgba) -> None:
        for y in range(max(0, y0), min(h, y0 + rh)):
            for x in range(max(0, x0), min(w, x0 + rw)):
                px[y][x] = rgba

    def circle(cx: float, cy: float, r: float, rgba) -> None:
        r2 = r * r
        for y in range(max(0, int(cy - r - 1)), min(h, int(cy + r + 2))):
            for x in range(max(0, int(cx - r - 1)), min(w, int(cx + r + 2))):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r2:
                    px[y][x] = rgba

    # 1. toposvalbard-cabin (16x16 at 1x)
    rect(3 * s, 5 * s, 10 * s, 10 * s, (255, 255, 255, 235))
    rect(4 * s, 6 * s, 8 * s, 8 * s, (26, 26, 26, 255))
    rect(5 * s, 7 * s, 6 * s, 6 * s, (46, 46, 46, 255))

    # 2. toposvalbard-settlement-major (20x20 at 1x)
    circle(28 * s, 10 * s, 7 * s, (255, 255, 255, 255))
    circle(28 * s, 10 * s, 6 * s, (60, 60, 60, 255))
    circle(28 * s, 10 * s, 4.5 * s, (255, 255, 255, 255))
    circle(28 * s, 10 * s, 3 * s, (200, 50, 50, 255))

    # 3. toposvalbard-settlement-minor (16x16 at 1x)
    circle(48 * s, 10 * s, 5 * s, (255, 255, 255, 255))
    circle(48 * s, 10 * s, 4 * s, (60, 60, 60, 255))
    circle(48 * s, 10 * s, 2.5 * s, (255, 255, 255, 255))
    circle(48 * s, 10 * s, 1.5 * s, (60, 60, 60, 255))

    # 4. toposvalbard-moraine-pattern (16x16 seamless brown stipple over warm sand)
    mx, my = 60 * s, 4 * s
    rect(mx, my, 16 * s, 16 * s, (224, 211, 188, 225))
    moraine_dots = [
        (2, 2), (7, 1), (12, 3), (4, 6), (10, 6), (14, 8),
        (1, 10), (7, 11), (12, 13), (4, 14), (15, 2), (9, 15),
    ]
    for dx, dy in moraine_dots:
        rect(mx + dx * s, my + dy * s, max(1, s), max(1, s), (120, 98, 74, 240))

    # 5. toposvalbard-riverplain-pattern (16x16 seamless light-blue stipple)
    rx, ry = 78 * s, 4 * s
    rect(rx, ry, 16 * s, 16 * s, (220, 238, 248, 235))
    river_dots = [(2, 3), (8, 2), (13, 4), (5, 8), (11, 9), (2, 13), (9, 14), (14, 12)]
    for dx, dy in river_dots:
        rect(rx + dx * s, ry + dy * s, max(1, s), max(1, s), (88, 185, 245, 230))

    suffix = "@2x" if scale == 2 else ""
    write_png(os.path.join(out_dir, f"sprite{suffix}.png"), w, h, px)
    manifest = {
        "toposvalbard-cabin": {"width": 16 * s, "height": 16 * s, "x": 0, "y": 2 * s, "pixelRatio": s},
        "toposvalbard-settlement-major": {"width": 20 * s, "height": 20 * s, "x": 18 * s, "y": 0, "pixelRatio": s},
        "toposvalbard-settlement-minor": {"width": 16 * s, "height": 16 * s, "x": 40 * s, "y": 2 * s, "pixelRatio": s},
        "toposvalbard-moraine-pattern": {"width": 16 * s, "height": 16 * s, "x": 60 * s, "y": 4 * s, "pixelRatio": s},
        "toposvalbard-riverplain-pattern": {"width": 16 * s, "height": 16 * s, "x": 78 * s, "y": 4 * s, "pixelRatio": s},
    }
    with open(os.path.join(out_dir, f"sprite{suffix}.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)


if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else "dist"
    os.makedirs(target, exist_ok=True)
    build_sprite(target, 1)
    build_sprite(target, 2)
    print(f"Wrote 1x and 2x TopoSvalbard sprites to {target}/")
`;
}

export function generatePreviewHtml(repo: RepoConfig): string {
  const owner = repo.githubOwner.trim() || 'your-username';
  const name = repo.repoName.trim() || 'svalbard-vector-tiles';
  const tag = repo.releaseTag.trim() || 'v1.0.0';
  const styleUrl = `https://github.com/${owner}/${name}/releases/download/${tag}/style.json`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TopoSvalbard Vector Tiles — Live MapLibre Viewer</title>
  <link href="https://unpkg.com/maplibre-gl@5.2.0/dist/maplibre-gl.css" rel="stylesheet" />
  <script src="https://unpkg.com/maplibre-gl@5.2.0/dist/maplibre-gl.js"></script>
  <script src="https://unpkg.com/pmtiles@4.3.0/dist/pmtiles.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: system-ui, sans-serif; }
    .hud {
      position: absolute; top: 12px; left: 12px; z-index: 10;
      background: rgba(255, 255, 255, 0.95); border: 1px solid #cbd5e1;
      border-radius: 8px; padding: 10px 14px; font-size: 13px; color: #0f172a;
      display: flex; align-items: center; gap: 12px;
    }
    .hud button {
      background: #1d4ed8; color: #fff; border: 0; border-radius: 6px;
      padding: 6px 10px; font-size: 12px; cursor: pointer;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div class="hud">
    <span><strong>TopoSvalbard</strong> · Longyearbyen</span>
    <label>Bearing: <input id="bearing" type="range" min="0" max="359" value="0" /> <span id="bval">0°</span></label>
    <button id="reset">North-Up</button>
  </div>
  <script>
    const protocol = new pmtiles.Protocol();
    maplibregl.addProtocol("pmtiles", protocol.tile);

    // Loads style.json directly from your GitHub Release (with TopoSvalbard colors + sprites)
    const map = new maplibregl.Map({
      container: "map",
      style: "${styleUrl}",
      center: [15.635, 78.21],
      zoom: 11,
      bearing: 0,
      pitch: 0
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }));

    const slider = document.getElementById("bearing");
    const label = document.getElementById("bval");
    slider.addEventListener("input", () => {
      const deg = Number(slider.value);
      label.textContent = deg + "°";
      map.jumpTo({ bearing: deg });
    });
    document.getElementById("reset").addEventListener("click", () => {
      slider.value = "0";
      label.textContent = "0°";
      map.easeTo({ bearing: 0, pitch: 0 });
    });
  </script>
</body>
</html>
`;
}

export function generateReadme(repo: RepoConfig, styleConfig: StyleConfig): string {
  const owner = repo.githubOwner.trim() || 'your-username';
  const name = repo.repoName.trim() || 'svalbard-vector-tiles';
  const pmtilesUrl = getPmtilesReleaseUrl(repo);

  return `# ${name}

Automated vector tile build pipeline for **Svalbard** using official **Norsk Polarinstitutt** cartographic datasets (\`NP_S100_SHP\` and \`NP_S0_Stedsnavn_FileGDB\`), styled to match **TopoSvalbard** (\`https://toposvalbard.npolar.no\`) and published as a single cloud-native **PMTiles** archive with a Course-Up ready **MapLibre GL** \`style.json\` and 1×/2× sprite sheets on GitHub Releases.

> **Note on viewing colors:** A \`.pmtiles\` file stores raw vector geometry only (not colors). Tools like \`pmtiles.io\` assign random debug colors per layer. To see the official TopoSvalbard colors, stippled moraines, red roads, and all mountain/river labels, load \`style.json\` in MapLibre (or open \`preview/index.html\`).

## Layers & Datasets

| Source Dataset | Extracted Layers | Native CRS | Output CRS | Preserved Attributes |
| :--- | :--- | :--- | :--- | :--- |
| \`NP_S100_SHP\` | \`land\`, \`glaciers\`, \`contours\`, \`lakes\`, \`rivers\`, \`river_plains\`, \`moraines\`, \`builtup\`, \`roads\`, \`cabins\`, \`spot_heights\` | \`EPSG:25833\` (ETRS89 / UTM 33N) | \`EPSG:4326\` | Geometry, \`HOEYDE\` & \`MEDIUM\` (dual contours & peak heights), \`KAT\` (built-up/runways), \`OBJTYPE\` (roads/trails) |
| \`NP_S0_Stedsnavn_FileGDB\` | \`places\` (points: all mountains, peaks, settlements) & \`place_lines\` (lines: all rivers, glaciers, valleys, fjords) | \`EPSG:25833\` (ETRS89 / UTM 33N) | \`EPSG:4326\` | \`skrivemaate\`, \`prioritet\`, \`etikett\` (land vs water/glacier color), \`mstokk\`, \`terrengform\` |

## Repository Structure

\`\`\`text
${name}/
├── .github/
│   └── workflows/
│       └── build-tiles.yml    # Builds GDAL + Felt tippecanoe, extracts layers, generates sprites, publishes Release
├── scripts/
│   ├── extract-layers.sh      # ogr2ogr EPSG:25833 -> EPSG:4326 GeoJSONSeq extraction (all S100 + S0 point & line names)
│   ├── build-pmtiles.sh       # tippecanoe (--drop-rate=1 on places/place_lines) & tile-join PMTiles compilation
│   └── build-sprites.py       # Generates 1x & 2x TopoSvalbard MapLibre sprite sheets (cabin, settlement & stipple patterns)
├── style/
│   └── style.json             # Official TopoSvalbard MapLibre GL style (text-rotation-alignment: ${styleConfig.textRotationAlignment})
├── preview/
│   └── index.html             # Standalone MapLibre + PMTiles TopoSvalbard viewer
└── README.md
\`\`\`

## Quick Start: Push to Your GitHub Repository

\`\`\`bash
# Inside the unzipped ${name} folder:
git init
git branch -M main
git add .
git commit -m "Initial Svalbard PMTiles workflow and TopoSvalbard MapLibre style"
git remote add origin https://github.com/${owner}/${name}.git
git push -u origin main
\`\`\`

Then open **Actions → Build Svalbard PMTiles → Run workflow** in GitHub. When complete, \`svalbard.pmtiles\`, \`style.json\`, and the 1×/2× TopoSvalbard sprite sheets will be published to your public GitHub Releases page:

- **PMTiles Archive:** \`${pmtilesUrl}\`
- **MapLibre Style:** \`https://github.com/${owner}/${name}/releases/latest/download/style.json\`
- **MapLibre Sprites:** \`https://github.com/${owner}/${name}/releases/latest/download/sprite\` (\`.png\`, \`.json\`, \`@2x.png\`, \`@2x.json\`)

## Course-Up Navigation Mode

Point labels use \`"text-rotation-alignment": "${styleConfig.textRotationAlignment}"\` and \`"text-pitch-alignment": "${styleConfig.textPitchAlignment}"\`, while curved river, valley, and glacier line labels (\`place_lines\`) use \`"text-keep-upright": true\` so every label stays legible as your map bearing rotates continuously in Course-Up mode.

## Data License & Attribution

Map data © **Norsk Polarinstitutt** (\`geodata.npolar.no\`), licensed under **CC BY 4.0**. Symbology matched to **TopoSvalbard** (\`https://toposvalbard.npolar.no\`).
`;
}

export function generateGitignore(): string {
  return `# Raw downloaded Norsk Polarinstitutt archives & extracted GeoJSON
data/
dist/
*.pmtiles
*.geojson
*.geojsonseq
*.zip
*.gpkg
*.gdb/

# OS & editor files
.DS_Store
Thumbs.db
`;
}

export function generateRepositoryFiles(repo: RepoConfig, styleConfig: StyleConfig): RepoFile[] {
  const styleJson = JSON.stringify(buildProductionStyleJson(repo, styleConfig), null, 2);

  return [
    {
      path: '.github/workflows/build-tiles.yml',
      name: 'build-tiles.yml',
      language: 'yaml',
      description: 'GitHub Actions workflow on ubuntu-latest: installs GDAL, compiles Felt tippecanoe, downloads NP_S100 & NP_S0 datasets, extracts all mountains/rivers/spot heights, builds svalbard.pmtiles + TopoSvalbard sprites, and publishes to GitHub Releases.',
      content: generateBuildTilesWorkflow(repo),
    },
    {
      path: 'scripts/extract-layers.sh',
      name: 'extract-layers.sh',
      language: 'bash',
      description: 'Extracts all TopoSvalbard S100 layers (including spot heights) plus both S100_Stedsnavn_p (mountains/peaks) and S100_Stedsnavn_l (rivers/glaciers/valleys) from EPSG:25833 to EPSG:4326 GeoJSONSeq.',
      content: generateExtractLayersScript(),
    },
    {
      path: 'scripts/build-pmtiles.sh',
      name: 'build-pmtiles.sh',
      language: 'bash',
      description: 'Compiles all TopoSvalbard GeoJSON layers into svalbard.pmtiles using --drop-rate=1 on places and place_lines so zero mountain or river names are dropped.',
      content: generateBuildPmtilesScript(repo),
    },
    {
      path: 'scripts/build-sprites.py',
      name: 'build-sprites.py',
      language: 'python',
      description: 'Zero-dependency Python script generating 1x and 2x MapLibre sprite PNGs and JSON manifests for TopoSvalbard cabin, settlement, moraine stipple, and river-plain stipple symbols.',
      content: generateBuildSpritesScript(),
    },
    {
      path: 'style/style.json',
      name: 'style.json',
      language: 'json',
      description: 'Official TopoSvalbard MapLibre GL style JSON pointing to the GitHub Release PMTiles archive and sprites with stippled moraines, red roads, peak spot heights, and all mountain/river labels.',
      content: styleJson,
    },
    {
      path: 'preview/index.html',
      name: 'index.html',
      language: 'html',
      description: 'Standalone MapLibre GL JS + PMTiles viewer loading your GitHub Release style.json with full TopoSvalbard colors and Course-Up rotation.',
      content: generatePreviewHtml(repo),
    },
    {
      path: 'README.md',
      name: 'README.md',
      language: 'markdown',
      description: 'Setup documentation, git push commands, TopoSvalbard layer reference, and Norsk Polarinstitutt attribution.',
      content: generateReadme(repo, styleConfig),
    },
    {
      path: '.gitignore',
      name: '.gitignore',
      language: 'text',
      description: 'Excludes raw downloaded Norsk Polarinstitutt archives and local build outputs.',
      content: generateGitignore(),
    },
  ];
}

export async function downloadRepoZip(repo: RepoConfig, styleConfig: StyleConfig): Promise<void> {
  const zip = new JSZip();
  const folderName = repo.repoName.trim() || 'svalbard-vector-tiles';
  const root = zip.folder(folderName);
  if (!root) return;

  const files = generateRepositoryFiles(repo, styleConfig);
  for (const file of files) {
    const isExecutable = file.path.endsWith('.sh') || file.path.endsWith('.py');
    root.file(file.path, file.content, {
      unixPermissions: isExecutable ? '755' : '644',
    });
  }

  const blob = await zip.generateAsync({ type: 'blob', platform: 'UNIX' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${folderName}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadSingleFile(file: RepoFile): void {
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
