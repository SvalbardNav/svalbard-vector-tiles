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
  const dtmUrl =
    repo.dtmDatasetUrl.trim() ||
    'https://publicdatasets.data.npolar.no/kartdata/S0_Terrengmodell/Mosaikk/NP_S0_DTM20.zip';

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
      dtm_url:
        description: 'Norsk Polarinstitutt Svalbard DTM ZIP URL (NP_S0_DTM20 or NP_S0_DTM50)'
        required: false
        default: '${dtmUrl}'
      dem_max_zoom:
        description: 'Maximum DEM hillshade zoom (z11 = ~15.6 m/px at 78°N, matches 20 m DTM)'
        required: false
        default: '11'
      public_base_url:
        description: 'Optional public HTTPS base URL for FTP-hosted style.json (e.g. https://yourdomain.no/Svalbard-vectormap)'
        required: false
        default: ''
      force_rebuild:
        description: 'Force rebuild even if Norsk Polarinstitutt datasets have not changed'
        required: false
        type: boolean
        default: false

permissions:
  contents: write

jobs:
  check-upstream:
    name: Check Norsk Polarinstitutt for map data updates
    runs-on: ubuntu-latest
    outputs:
      should_build: \${{ steps.check.outputs.should_build }}
      source_state_b64: \${{ steps.check.outputs.source_state_b64 }}

    steps:
      - name: Check NP dataset HTTP headers against last built release
        id: check
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          RELEASE_TAG: \${{ inputs.release_tag || '${tag}' }}
          S100_URL: \${{ inputs.s100_url || '${s100Url}' }}
          S0_URL: \${{ inputs.s0_stedsnavn_url || '${s0Url}' }}
          DTM_URL: \${{ inputs.dtm_url || '${dtmUrl}' }}
          FORCE_REBUILD: \${{ inputs.force_rebuild || false }}
        run: |
          python3 - <<'PY'
          import base64, hashlib, json, os, subprocess

          def fetch_headers(urls):
              for url in urls:
                  res = subprocess.run(
                      ["curl", "-fsSI", "-L", "--retry", "3", "--retry-delay", "2", "--connect-timeout", "20", url],
                      capture_output=True, text=True,
                  )
                  if res.returncode == 0:
                      blocks = [b for b in res.stdout.replace("\\r\\n", "\\n").split("\\n\\n") if b.strip()]
                      hdrs = {}
                      for line in blocks[-1].splitlines()[1:]:
                          if ":" in line:
                              k, v = line.split(":", 1)
                              hdrs[k.strip().lower()] = v.strip()
                      return {
                          "url": url,
                          "etag": hdrs.get("etag", ""),
                          "lastModified": hdrs.get("last-modified", ""),
                          "contentLength": hdrs.get("content-length", ""),
                      }
              raise SystemExit(f"Failed to fetch HTTP HEAD metadata for {urls}")

          datasets = {
              "s100": fetch_headers([
                  os.environ["S100_URL"],
                  "https://publicdatasets.data.npolar.no/kartdata/NP_S100_SHP.zip",
              ]),
              "stedsnavn": fetch_headers([
                  os.environ["S0_URL"],
                  "https://publicdatasets.data.npolar.no/kartdata/NP_S0_Stedsnavn_FileGDB.zip",
              ]),
              "dtm": fetch_headers([
                  os.environ["DTM_URL"],
                  "https://publicdatasets.data.npolar.no/kartdata/S0_Terrengmodell/Mosaikk/NP_S0_DTM20.zip",
                  "https://publicdatasets.data.npolar.no/kartdata/S0_Terrengmodell/Mosaikk/NP_S0_DTM50.zip",
              ]),
          }

          canonical = json.dumps(datasets, sort_keys=True, separators=(",", ":"))
          fingerprint = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
          state = {"fingerprint": fingerprint, "datasets": datasets}
          state_json = json.dumps(state, indent=2, sort_keys=True) + "\\n"
          state_b64 = base64.b64encode(state_json.encode("utf-8")).decode("ascii")

          print("Current Norsk Polarinstitutt dataset metadata:")
          print(state_json)

          force = os.environ.get("FORCE_REBUILD", "false").lower() == "true"
          should_build = True
          reason = "First build with upstream change tracking"

          if force:
              reason = "Force rebuild enabled"
          else:
              prev_path = "/tmp/prev-source-state.json"
              dl = subprocess.run(
                  ["gh", "release", "download", os.environ["RELEASE_TAG"], "-R", os.environ["GITHUB_REPOSITORY"], "-p", "source-state.json", "-O", prev_path, "--clobber"],
                  capture_output=True, text=True,
              )
              if dl.returncode == 0 and os.path.exists(prev_path):
                  try:
                      with open(prev_path, "r", encoding="utf-8") as f:
                          prev = json.load(f)
                      if prev.get("fingerprint") == fingerprint:
                          should_build = False
                          reason = f"No Norsk Polarinstitutt updates detected (fingerprint {fingerprint[:12]})"
                      else:
                          changed = [
                              k for k in datasets
                              if prev.get("datasets", {}).get(k) != datasets[k]
                          ]
                          reason = f"Upstream dataset changes detected in: {', '.join(changed) or 'metadata'}"
                  except Exception as exc:
                      reason = f"Previous source-state.json unreadable ({exc}); rebuilding"

          print(f"Decision: should_build={should_build} — {reason}")
          with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as out:
              out.write(f"should_build={'true' if should_build else 'false'}\\n")
              out.write(f"source_state_b64={state_b64}\\n")
          PY

  build-tiles:
    name: Build & Publish TopoSvalbard Vector + DTM Hillshade PMTiles
    needs: check-upstream
    if: \${{ needs.check-upstream.outputs.should_build == 'true' }}
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v6

      - name: Install GDAL, Python raster tools, Tippecanoe deps & go-pmtiles
        run: |
          sudo apt-get update
          sudo apt-get install -y --no-install-recommends \\
            gdal-bin \\
            libgdal-dev \\
            python3 \\
            python3-gdal \\
            python3-numpy \\
            python3-pil \\
            build-essential \\
            libsqlite3-dev \\
            zlib1g-dev \\
            unzip \\
            curl \\
            lftp \\
            jq \\
            ca-certificates
          ogr2ogr --version

          curl -fL "https://github.com/protomaps/go-pmtiles/releases/download/v1.31.2/go-pmtiles_1.31.2_Linux_x86_64.tar.gz" -o /tmp/go-pmtiles.tar.gz
          tar -xzf /tmp/go-pmtiles.tar.gz -C /tmp pmtiles
          sudo install -m 755 /tmp/pmtiles /usr/local/bin/pmtiles
          pmtiles version

      - name: Compile Felt tippecanoe from source
        run: |
          git clone --depth 1 https://github.com/felt/tippecanoe.git /tmp/tippecanoe
          cd /tmp/tippecanoe
          make -j"$(nproc)"
          sudo make install
          tippecanoe --version

      - name: Download Norsk Polarinstitutt datasets (S100 + Stedsnavn + S0 DTM)
        env:
          S100_URL: \${{ inputs.s100_url || '${s100Url}' }}
          S0_URL: \${{ inputs.s0_stedsnavn_url || '${s0Url}' }}
          DTM_URL: \${{ inputs.dtm_url || '${dtmUrl}' }}
        run: |
          mkdir -p data/s100 data/stedsnavn data/dtm data/geojson dist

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

          download_zip data/dtm.zip \\
            "$DTM_URL" \\
            "https://publicdatasets.data.npolar.no/kartdata/S0_Terrengmodell/Mosaikk/NP_S0_DTM20.zip" \\
            "https://publicdatasets.data.npolar.no/kartdata/S0_Terrengmodell/Mosaikk/NP_S0_DTM50.zip"

          unzip -o -q data/s100.zip -d data/s100
          unzip -o -q data/stedsnavn.zip -d data/stedsnavn
          unzip -o -q data/dtm.zip -d data/dtm
          rm -f data/s100.zip data/stedsnavn.zip data/dtm.zip

          echo "=== Extracted S100 Shapefiles ==="
          find data/s100 -iname "*.shp" | sort
          echo "=== Extracted Stedsnavn Containers ==="
          find data/stedsnavn \\( -iname "*.gdb" -o -iname "*.shp" -o -iname "*.gpkg" \\) | sort
          echo "=== Extracted NP Svalbard DTM GeoTIFFs ==="
          find data/dtm -iname "*.tif" | sort

      - name: Extract and reproject layers (EPSG:25833 -> EPSG:4326)
        run: |
          chmod +x scripts/extract-layers.sh scripts/build-pmtiles.sh scripts/build-dem-pmtiles.py scripts/build-sprites.py
          ./scripts/extract-layers.sh data/s100 data/stedsnavn data/geojson

      - name: Compile svalbard.pmtiles with Felt tippecanoe
        env:
          MIN_ZOOM: '${repo.minZoom}'
          MAX_ZOOM: '${repo.maxZoom}'
        run: |
          ./scripts/build-pmtiles.sh data/geojson dist/svalbard.pmtiles

      - name: Build svalbard-dem.pmtiles from Norsk Polarinstitutt NP_S0_DTM20
        env:
          MIN_ZOOM: '${repo.minZoom}'
          DEM_MAX_ZOOM: \${{ inputs.dem_max_zoom || '11' }}
        run: |
          DTM_TIF=$(find data/dtm -type f -iname "*.tif" | head -n 1 || true)
          python3 scripts/build-dem-pmtiles.py "$DTM_TIF" dist/svalbard-dem.mbtiles "$MIN_ZOOM" "$DEM_MAX_ZOOM"
          pmtiles convert dist/svalbard-dem.mbtiles dist/svalbard-dem.pmtiles
          rm -f dist/svalbard-dem.mbtiles
          ls -lh dist/svalbard-dem.pmtiles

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
          DEM_URL="pmtiles://\${RELEASE_BASE}/svalbard-dem.pmtiles"
          SPRITE_URL="\${RELEASE_BASE}/sprite"
          jq --arg url "$PMTILES_URL" --arg dem "$DEM_URL" --arg sprite "$SPRITE_URL" \\
            '.sources.svalbard.url = $url | (if .sources["svalbard-dem"] then .sources["svalbard-dem"].url = $dem else . end) | .sprite = $sprite' \\
            style/style.json > dist/style.json

      - name: Publish svalbard.pmtiles, svalbard-dem.pmtiles, style.json & sprites to GitHub Release
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          RELEASE_TAG: \${{ inputs.release_tag || '${tag}' }}
          SOURCE_STATE_B64: \${{ needs.check-upstream.outputs.source_state_b64 }}
        run: |
          printf '%s' "$SOURCE_STATE_B64" | base64 -d > dist/source-state.json
          ASSETS=(
            dist/svalbard.pmtiles
            dist/svalbard-dem.pmtiles
            dist/style.json
            dist/sprite.png
            dist/sprite.json
            dist/sprite@2x.png
            dist/sprite@2x.json
            dist/source-state.json
          )
          if gh release view "$RELEASE_TAG" >/dev/null 2>&1; then
            gh release upload "$RELEASE_TAG" "\${ASSETS[@]}" --clobber
          else
            gh release create "$RELEASE_TAG" \\
              "\${ASSETS[@]}" \\
              --title "Svalbard Vector & Hillshade Tiles (\${RELEASE_TAG})" \\
              --notes "Built 100% from Norsk Polarinstitutt datasets: NP_S100_SHP, NP_S0_Stedsnavn_FileGDB, and NP_S0_DTM20 (Terrarium DEM PMTiles) with TopoSvalbard colors, NW 315° hillshade, stippled moraines/river plains, red roads, peak spot heights, all mountain/river/glacier/valley names, sprites, and Course-Up ready style.json." \\
              --latest
          fi

      - name: Upload built map files to FTP server (ftp.domeneshop.no)
        env:
          FTP_SERVER: \${{ secrets.FTP_SERVER || vars.FTP_SERVER || 'ftp.domeneshop.no' }}
          FTP_USERNAME: \${{ secrets.FTP_USERNAME }}
          FTP_PASSWORD: \${{ secrets.FTP_PASSWORD }}
          FTP_REMOTE_DIR: \${{ vars.FTP_REMOTE_DIR || 'www/Svalbard-vectormap' }}
          PUBLIC_BASE_URL: \${{ inputs.public_base_url || vars.FTP_PUBLIC_BASE_URL || '' }}
          RELEASE_TAG: \${{ inputs.release_tag || '${tag}' }}
          BUILD_VERSION: \${{ github.run_number }}
        run: |
          if [[ -z "$FTP_USERNAME" || -z "$FTP_PASSWORD" ]]; then
            echo "::warning::Skipping FTP upload: add FTP_USERNAME and FTP_PASSWORD in Repository Settings -> Secrets and variables -> Actions."
            exit 0
          fi

          rm -rf dist/ftp
          mkdir -p dist/ftp/fonts
          cp dist/svalbard.pmtiles dist/svalbard-dem.pmtiles dist/sprite.png dist/sprite.json dist/sprite@2x.png dist/sprite@2x.json dist/ftp/

          if [[ -n "$PUBLIC_BASE_URL" ]]; then
            BASE="\${PUBLIC_BASE_URL%/}"
            jq --arg url "\${BASE}/svalbard.pmtiles" \\
               --arg dem "\${BASE}/svalbard-dem.pmtiles" \\
               --arg sprite "\${BASE}/sprite" \\
               --arg glyphs "\${BASE}/fonts/{fontstack}/{range}.pbf" \\
               '.sources.svalbard.url = $url | (if .sources["svalbard-dem"] then .sources["svalbard-dem"].url = $dem else . end) | .sprite = $sprite | .glyphs = $glyphs' \\
               dist/style.json > dist/ftp/style.json
          else
            jq --arg url "svalbard.pmtiles" \\
               --arg dem "svalbard-dem.pmtiles" \\
               --arg sprite "sprite" \\
               --arg glyphs "fonts/{fontstack}/{range}.pbf" \\
               '.sources.svalbard.url = $url | (if .sources["svalbard-dem"] then .sources["svalbard-dem"].url = $dem else . end) | .sprite = $sprite | .glyphs = $glyphs' \\
               dist/style.json > dist/ftp/style.json
          fi

          LFTP_SCRIPT="/tmp/upload_svalbard.lftp"
          LFTP_FONTS="/tmp/upload_svalbard_fonts.lftp"
          trap 'rm -f "$LFTP_SCRIPT" "$LFTP_FONTS"' EXIT
          umask 077
          : > "$LFTP_FONTS"

          echo "Downloading unpacked Noto Sans font glyphs for offline use..."
          echo 'mkdir -p -f "fonts"' >> "$LFTP_FONTS"
          FONT_RANGES=(0-255 256-511 512-767 768-1023 1024-1279 7680-7935 8192-8447)
          for FONT in "Noto Sans Regular" "Noto Sans Bold"; do
            ENC_FONT="\${FONT// /%20}"
            mkdir -p "dist/ftp/fonts/\${FONT}"
            echo "mkdir -p -f \\"fonts/\${FONT}\\"" >> "$LFTP_FONTS"
            for RANGE in "\${FONT_RANGES[@]}"; do
              curl -fsSL --retry 3 "https://demotiles.maplibre.org/font/\${ENC_FONT}/\${RANGE}.pbf" \\
                -o "dist/ftp/fonts/\${FONT}/\${RANGE}.pbf"
              echo "put -O \\"fonts/\${FONT}\\" \\"fonts/\${FONT}/\${RANGE}.pbf\\"" >> "$LFTP_FONTS"
            done
          done

          # Generate auto-incrementing version.json manifest for SvalbardNav update checks
          python3 - <<'PY'
          import datetime, hashlib, json, os

          root = "dist/ftp"
          ver = int(os.environ.get("BUILD_VERSION", "1"))
          now = datetime.datetime.now(datetime.timezone.utc)
          files = []
          total_bytes = 0

          for dirpath, dirnames, filenames in os.walk(root):
              dirnames.sort()
              for fn in sorted(filenames):
                  if fn == "version.json":
                      continue
                  full = os.path.join(dirpath, fn)
                  rel = os.path.relpath(full, root).replace(os.sep, "/")
                  h = hashlib.sha256()
                  with open(full, "rb") as f:
                      for chunk in iter(lambda: f.read(1024 * 1024), b""):
                          h.update(chunk)
                  sz = os.path.getsize(full)
                  total_bytes += sz
                  files.append({"path": rel, "size": sz, "sha256": h.hexdigest()})

          source_fingerprint = ""
          if os.path.exists("dist/source-state.json"):
              with open("dist/source-state.json", "r", encoding="utf-8") as sf:
                  source_fingerprint = json.load(sf).get("fingerprint", "")

          manifest = {
              "version": ver,
              "versionName": f"{now.strftime('%Y.%m.%d')}.{ver}",
              "builtAt": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
              "releaseTag": os.environ.get("RELEASE_TAG", "latest-tiles"),
              "sourceFingerprint": source_fingerprint,
              "totalBytes": total_bytes,
              "files": files,
          }
          out_path = os.path.join(root, "version.json")
          with open(out_path, "w", encoding="utf-8") as f:
              json.dump(manifest, f, indent=2)
              f.write("\\n")
          print(f"Generated version.json: version={ver} ({manifest['versionName']}), {len(files)} files, {total_bytes} bytes")
          PY

          cat > "$LFTP_SCRIPT" <<EOF
          set cmd:fail-exit yes
          set ftp:passive-mode true
          set ftp:ssl-allow true
          set ftp:ssl-force false
          set ssl:verify-certificate no
          set xfer:clobber yes
          set net:timeout 60
          set net:max-retries 3
          open -u "$FTP_USERNAME","$FTP_PASSWORD" "$FTP_SERVER"
          mkdir -p -f "$FTP_REMOTE_DIR"
          cd "$FTP_REMOTE_DIR"
          lcd dist/ftp
          put svalbard.pmtiles
          put svalbard-dem.pmtiles
          put style.json
          put sprite.png
          put sprite.json
          put sprite@2x.png
          put sprite@2x.json
          EOF
          cat "$LFTP_FONTS" >> "$LFTP_SCRIPT"
          # Upload version.json last so clients only see the new version after all map files finish uploading
          echo "put version.json" >> "$LFTP_SCRIPT"
          echo "bye" >> "$LFTP_SCRIPT"

          echo "Uploading updated Svalbard map files, unpacked fonts, and version.json to \${FTP_SERVER}/\${FTP_REMOTE_DIR} ..."
          lftp -f "$LFTP_SCRIPT"
          echo "FTP upload complete."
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
    -dim XY \\
    -lco RS=NO \\
    -lco RFC7946=YES \\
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

# Enforce strict RFC 7946 polygon winding (CCW exterior, CW holes) & unpack GeometryCollections
python3 - "$OUT_DIR" <<'PY'
import json, os, sys

out_dir = sys.argv[1]

def signed_area(ring):
    s = 0.0
    for i in range(len(ring) - 1):
        s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
    return s * 0.5

def fix_poly_rings(rings, stats):
    out = []
    for idx, r in enumerate(rings):
        if len(r) < 4:
            continue
        if r[0][0] != r[-1][0] or r[0][1] != r[-1][1]:
            r = r + [r[0]]
        area = signed_area(r)
        if area == 0.0:
            continue
        if idx == 0 and area < 0.0:
            r = list(reversed(r))
            stats["reversed_outer"] += 1
        elif idx > 0 and area > 0.0:
            r = list(reversed(r))
            stats["reversed_hole"] += 1
        out.append(r)
    return out if out else None

def collect_polys(geom):
    gtype = geom.get("type")
    if gtype == "Polygon":
        return [geom["coordinates"]]
    if gtype == "MultiPolygon":
        return list(geom["coordinates"])
    if gtype == "GeometryCollection":
        polys = []
        for g in geom.get("geometries", []):
            polys.extend(collect_polys(g))
        return polys
    return []

for layer in ("land", "glaciers", "lakes", "river_plains", "moraines", "builtup"):
    path = os.path.join(out_dir, f"{layer}.geojsonseq")
    if not os.path.exists(path) or os.path.getsize(path) == 0:
        continue
    tmp = path + ".rfc7946"
    stats = {"feats": 0, "reversed_outer": 0, "reversed_hole": 0}
    with open(path, "r", encoding="utf-8") as fin, open(tmp, "w", encoding="utf-8") as fout:
        for line in fin:
            line = line.strip()
            if not line:
                continue
            feat = json.loads(line)
            geom = feat.get("geometry")
            if not geom:
                continue
            fixed_polys = [fp for rings in collect_polys(geom) if (fp := fix_poly_rings(rings, stats))]
            if not fixed_polys:
                continue
            feat["geometry"] = (
                {"type": "Polygon", "coordinates": fixed_polys[0]}
                if len(fixed_polys) == 1
                else {"type": "MultiPolygon", "coordinates": fixed_polys}
            )
            fout.write(json.dumps(feat, separators=(",", ":")) + "\\n")
            stats["feats"] += 1
    os.replace(tmp, path)
    print(f"[rfc7946] {layer}: feats={stats['feats']} reversed_outer={stats['reversed_outer']} reversed_hole={stats['reversed_hole']}")
PY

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

PARTS=()

# Compile land & glaciers in a dedicated zero-drop pass so dense rivers/moraines
# never trigger tile-size dropping or coalescing on major Svalbard ice caps
TERRAIN_LAYERS=()
for layer in land glaciers; do
  if [[ -s "\${GEOJSON_DIR}/\${layer}.geojsonseq" ]]; then
    TERRAIN_LAYERS+=(-L "\${layer}:\${GEOJSON_DIR}/\${layer}.geojsonseq")
  fi
done

if [[ \${#TERRAIN_LAYERS[@]} -gt 0 ]]; then
  tippecanoe \\
    -o "\${TMP_DIR}/terrain.pmtiles" \\
    --force \\
    --read-parallel \\
    --minimum-zoom="$MIN_ZOOM" \\
    --maximum-zoom="$MAX_ZOOM" \\
    --no-tile-size-limit \\
    --no-feature-limit \\
    --no-tiny-polygon-reduction \\
    --simplification=2 \\
    "\${TERRAIN_LAYERS[@]}"
  PARTS+=("\${TMP_DIR}/terrain.pmtiles")
fi

BASE_LAYERS=()
for layer in lakes rivers river_plains moraines builtup roads; do
  if [[ -s "\${GEOJSON_DIR}/\${layer}.geojsonseq" ]]; then
    BASE_LAYERS+=(-L "\${layer}:\${GEOJSON_DIR}/\${layer}.geojsonseq")
  fi
done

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

# Preserve 100% of all 1,315 S100_TekniskSituasjon_p buildings, cabins, ruins & markers
if [[ -s "\${GEOJSON_DIR}/cabins.geojsonseq" ]]; then
  tippecanoe \\
    -o "\${TMP_DIR}/cabins.pmtiles" \\
    --force \\
    --read-parallel \\
    --minimum-zoom="$MIN_ZOOM" \\
    --maximum-zoom="$MAX_ZOOM" \\
    --drop-rate=1 \\
    --no-feature-limit \\
    --no-tile-size-limit \\
    -L "cabins:\${GEOJSON_DIR}/cabins.geojsonseq"
  PARTS+=("\${TMP_DIR}/cabins.pmtiles")
fi

# Preserve all peak spot elevations without point dropping from zoom 9+
if [[ -s "\${GEOJSON_DIR}/spot_heights.geojsonseq" ]]; then
  tippecanoe \\
    -o "\${TMP_DIR}/spot_heights.pmtiles" \\
    --force \\
    --read-parallel \\
    --minimum-zoom=9 \\
    --maximum-zoom="$MAX_ZOOM" \\
    --drop-rate=1 \\
    --no-feature-limit \\
    --no-tile-size-limit \\
    -L "spot_heights:\${GEOJSON_DIR}/spot_heights.geojsonseq"
  PARTS+=("\${TMP_DIR}/spot_heights.pmtiles")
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
    w, h = 188 * s, 24 * s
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

    # 1. toposvalbard-cabin (16x16 @ x=0,y=2): crisp solid dark square (10x10 core) with 1px white halo
    rect(2 * s, 4 * s, 12 * s, 12 * s, (255, 255, 255, 240))
    rect(3 * s, 5 * s, 10 * s, 10 * s, (34, 34, 34, 255))

    # 2. toposvalbard-settlement-major (20x20 @ x=18,y=0)
    circle(28 * s, 10 * s, 7 * s, (255, 255, 255, 255))
    circle(28 * s, 10 * s, 6 * s, (60, 60, 60, 255))
    circle(28 * s, 10 * s, 4.5 * s, (255, 255, 255, 255))
    circle(28 * s, 10 * s, 3 * s, (200, 50, 50, 255))

    # 3. toposvalbard-settlement-minor (16x16 @ x=40,y=2)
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

    # 6. toposvalbard-ruin (16x16 @ x=98,y=2): gray square with dark outline (ARC=Ruin)
    rect(100 * s, 4 * s, 12 * s, 12 * s, (255, 255, 255, 230))
    rect(101 * s, 5 * s, 10 * s, 10 * s, (78, 78, 78, 255))
    rect(102 * s, 6 * s, 8 * s, 8 * s, (164, 164, 164, 255))

    # 7. toposvalbard-tank (16x16 @ x=116,y=2): crisp dark circle (ARC=Tank)
    circle(124 * s, 10 * s, 5 * s, (255, 255, 255, 235))
    circle(124 * s, 10 * s, 4 * s, (52, 52, 52, 255))
    circle(124 * s, 10 * s, 2.2 * s, (120, 120, 120, 255))

    # 8. toposvalbard-tech-x (16x16 @ x=134,y=2): TopoSvalbard technical/mine x mark
    for d in range(-4, 5):
        rect((142 + d) * s - s // 2, (10 + d) * s - s // 2, max(2, 2 * s), max(2, 2 * s), (84, 84, 84, 245))
        rect((142 + d) * s - s // 2, (10 - d) * s - s // 2, max(2, 2 * s), max(2, 2 * s), (84, 84, 84, 245))

    # 9. toposvalbard-beacon (16x16 @ x=152,y=2): coastal beacon diamond
    for dy in range(-5, 6):
        bw = 6 - abs(dy)
        rect((160 - bw) * s, (10 + dy) * s, (2 * bw) * s, s, (255, 255, 255, 235))
    for dy in range(-4, 5):
        bw = 5 - abs(dy)
        rect((160 - bw) * s, (10 + dy) * s, (2 * bw) * s, s, (38, 38, 38, 255))
    rect(159 * s, 9 * s, 2 * s, 2 * s, (230, 59, 50, 255))

    # 10. toposvalbard-helipad (16x16 @ x=170,y=2): helipad ring + H
    circle(178 * s, 10 * s, 6 * s, (255, 255, 255, 240))
    circle(178 * s, 10 * s, 5 * s, (46, 46, 46, 255))
    circle(178 * s, 10 * s, 3.8 * s, (255, 255, 255, 255))
    rect(176 * s, 7 * s, s, 6 * s, (46, 46, 46, 255))
    rect(179 * s, 7 * s, s, 6 * s, (46, 46, 46, 255))
    rect(176 * s, 10 * s, 4 * s, s, (46, 46, 46, 255))

    suffix = "@2x" if scale == 2 else ""
    write_png(os.path.join(out_dir, f"sprite{suffix}.png"), w, h, px)
    manifest = {
        "toposvalbard-cabin": {"width": 16 * s, "height": 16 * s, "x": 0, "y": 2 * s, "pixelRatio": s},
        "toposvalbard-settlement-major": {"width": 20 * s, "height": 20 * s, "x": 18 * s, "y": 0, "pixelRatio": s},
        "toposvalbard-settlement-minor": {"width": 16 * s, "height": 16 * s, "x": 40 * s, "y": 2 * s, "pixelRatio": s},
        "toposvalbard-moraine-pattern": {"width": 16 * s, "height": 16 * s, "x": 60 * s, "y": 4 * s, "pixelRatio": s},
        "toposvalbard-riverplain-pattern": {"width": 16 * s, "height": 16 * s, "x": 78 * s, "y": 4 * s, "pixelRatio": s},
        "toposvalbard-ruin": {"width": 16 * s, "height": 16 * s, "x": 98 * s, "y": 2 * s, "pixelRatio": s},
        "toposvalbard-tank": {"width": 16 * s, "height": 16 * s, "x": 116 * s, "y": 2 * s, "pixelRatio": s},
        "toposvalbard-tech-x": {"width": 16 * s, "height": 16 * s, "x": 134 * s, "y": 2 * s, "pixelRatio": s},
        "toposvalbard-beacon": {"width": 16 * s, "height": 16 * s, "x": 152 * s, "y": 2 * s, "pixelRatio": s},
        "toposvalbard-helipad": {"width": 16 * s, "height": 16 * s, "x": 170 * s, "y": 2 * s, "pixelRatio": s},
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

export function generateBuildDemPmtilesScript(): string {
  return `#!/usr/bin/env python3
"""
Converts Norsk Polarinstitutt's official Svalbard DTM GeoTIFF (NP_S0_DTM20 or
NP_S0_DTM50) into a Terrarium RGB raster-dem MBTiles archive ready for
\`pmtiles convert\` and MapLibre GL \`hillshade\` (and optional 3D terrain).

Key design guarantees:
  - Reprojects and builds overviews in Float32 meters before RGB encoding
    (prevents 256-meter Terrarium byte-boundary spikes across zooms).
  - Skips empty/ocean tiles completely and flattens coastal nodata to 0.0 m
    (zero fjord bathymetry noise and compact PMTiles size).
"""

import io
import math
import os
import sqlite3
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from osgeo import gdal
from PIL import Image, features

gdal.UseExceptions()

ORIGIN = 20037508.342789244
WORLD = 2.0 * ORIGIN
WARPED_TIF = "/tmp/np_dtm_3857.tif"
USE_WEBP = bool(features.check("webp"))
_DS = None


def init_worker(path: str) -> None:
    global _DS
    _DS = gdal.Open(path, gdal.GA_ReadOnly)


def render_tile(args):
    z, tx, ty = args
    n = 1 << z
    tile_m = WORLD / n
    x0 = -ORIGIN + tx * tile_m
    x1 = x0 + tile_m
    y1 = ORIGIN - ty * tile_m
    y0 = y1 - tile_m

    ds = gdal.Warp(
        "",
        _DS,
        format="MEM",
        width=256,
        height=256,
        outputBounds=(x0, y0, x1, y1),
        resampleAlg=gdal.GRA_Bilinear,
        srcNodata=-9999.0,
        dstNodata=-9999.0,
    )
    arr = ds.GetRasterBand(1).ReadAsArray().astype(np.float32)
    ds = None

    valid = (arr > -500.0) & (arr < 10000.0) & np.isfinite(arr)
    if not np.any(valid):
        return None
    elev = np.where(valid & (arr > 0.0), arr, 0.0)
    if float(np.max(elev)) <= 0.05:
        return None

    # Quantize to 0.5 m steps: keeps hillshade completely smooth while eliminating
    # sub-millimeter bilinear noise in the blue channel (~4-6x smaller tiles)
    elev = np.round(elev * 2.0) * 0.5
    val = np.clip(elev + 32768.0, 0.0, 65535.996)
    r = np.floor(val / 256.0).astype(np.uint8)
    g = np.floor(val - r.astype(np.float32) * 256.0).astype(np.uint8)
    b = np.floor((val - np.floor(val)) * 256.0).astype(np.uint8)
    rgb = np.stack([r, g, b], axis=-1)

    buf = io.BytesIO()
    img = Image.fromarray(rgb, mode="RGB")
    if USE_WEBP:
        img.save(buf, format="WEBP", lossless=True, quality=75, method=4)
    else:
        img.save(buf, format="PNG", compress_level=9)
    tms_y = (n - 1) - ty
    return (z, tx, tms_y, buf.getvalue())


def main() -> None:
    if len(sys.argv) < 3:
        print("Usage: build-dem-pmtiles.py <S0_DTM20.tif> <out.mbtiles> [min_zoom] [max_zoom]")
        sys.exit(1)

    src_tif = sys.argv[1]
    out_mbtiles = sys.argv[2]
    min_z = int(sys.argv[3]) if len(sys.argv) > 3 else 4
    max_z = int(sys.argv[4]) if len(sys.argv) > 4 else 11

    src_ds = gdal.Open(src_tif, gdal.GA_ReadOnly)
    has_proj = bool(src_ds.GetProjection())
    src_ds = None

    warp_cmd = [
        "gdalwarp", "-overwrite", "-t_srs", "EPSG:3857",
        "-r", "bilinear", "-ot", "Float32", "-dstnodata", "-9999",
        "-co", "TILED=YES", "-co", "COMPRESS=DEFLATE", "-co", "BIGTIFF=IF_SAFER",
        "-multi", "-wo", "NUM_THREADS=ALL_CPUS",
    ]
    if not has_proj:
        warp_cmd += ["-s_srs", "EPSG:25833"]
    warp_cmd += [src_tif, WARPED_TIF]
    subprocess.run(warp_cmd, check=True)
    subprocess.run(
        [
            "gdaladdo", "-r", "average", "--config", "COMPRESS_OVERVIEW", "DEFLATE",
            WARPED_TIF, "2", "4", "8", "16", "32", "64", "128",
        ],
        check=True,
    )

    ds = gdal.Open(WARPED_TIF, gdal.GA_ReadOnly)
    gt = ds.GetGeoTransform()
    minx = gt[0]
    maxy = gt[3]
    maxx = minx + gt[1] * ds.RasterXSize
    miny = maxy + gt[5] * ds.RasterYSize
    ds = None

    if os.path.exists(out_mbtiles):
        os.remove(out_mbtiles)
    conn = sqlite3.connect(out_mbtiles)
    conn.execute("PRAGMA synchronous=OFF")
    conn.execute("PRAGMA journal_mode=MEMORY")
    conn.execute("CREATE TABLE metadata (name TEXT, value TEXT)")
    conn.execute("CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB)")
    conn.execute("CREATE UNIQUE INDEX tile_index ON tiles (zoom_level, tile_column, tile_row)")

    conn.executemany(
        "INSERT INTO metadata VALUES (?, ?)",
        [
            ("name", "Svalbard Terrain DEM (NP_S0_DTM20)"),
            ("type", "baselayer"),
            ("version", "1.0"),
            ("description", "Terrarium RGB raster-dem tiles compiled from Norsk Polarinstitutt NP_S0_DTM20"),
            ("format", "webp" if USE_WEBP else "png"),
            ("minzoom", str(min_z)),
            ("maxzoom", str(max_z)),
            ("bounds", "9.5,74.2,34.0,81.0"),
            ("attribution", "© Norsk Polarinstitutt (NP_S0_DTM20, CC BY 4.0)"),
        ],
    )

    total_written = 0
    workers = max(1, os.cpu_count() or 2)
    with ProcessPoolExecutor(max_workers=workers, initializer=init_worker, initargs=(WARPED_TIF,)) as pool:
        for z in range(min_z, max_z + 1):
            n = 1 << z
            tile_m = WORLD / n
            tx0 = max(0, int(math.floor((minx + ORIGIN) / tile_m)))
            tx1 = min(n - 1, int(math.floor((maxx + ORIGIN) / tile_m)))
            ty0 = max(0, int(math.floor((ORIGIN - maxy) / tile_m)))
            ty1 = min(n - 1, int(math.floor((ORIGIN - miny) / tile_m)))
            tasks = [(z, tx, ty) for tx in range(tx0, tx1 + 1) for ty in range(ty0, ty1 + 1)]
            batch = []
            z_written = 0
            for res in pool.map(render_tile, tasks, chunksize=32):
                if res is not None:
                    batch.append(res)
                    z_written += 1
                    if len(batch) >= 500:
                        conn.executemany("INSERT OR REPLACE INTO tiles VALUES (?, ?, ?, ?)", batch)
                        batch.clear()
            if batch:
                conn.executemany("INSERT OR REPLACE INTO tiles VALUES (?, ?, ?, ?)", batch)
            conn.commit()
            total_written += z_written
            print(f"[DEM z={z}] wrote {z_written} land tiles (scanned {len(tasks)})")

    conn.close()
    os.remove(WARPED_TIF)
    print(f"Total Terrarium DEM tiles written: {total_written}")


if __name__ == "__main__":
    main()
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
| \`NP_S0_DTM20\` (20 m DTM) | \`svalbard-dem.pmtiles\` (Terrarium RGB \`raster-dem\` for NW 315° hillshade & 3D terrain) | \`EPSG:25833\` (ETRS89 / UTM 33N) | \`EPSG:3857\` | Float32 meters encoded to lossless Terrarium RGB PNGs (z4–z12, land-only, 0 m flat ocean) |

## Repository Structure

\`\`\`text
${name}/
├── .github/
│   └── workflows/
│       └── build-tiles.yml    # Builds GDAL + Felt tippecanoe + NP_S0_DTM20 DEM PMTiles, sprites & Release
├── scripts/
│   ├── extract-layers.sh      # ogr2ogr EPSG:25833 -> EPSG:4326 GeoJSONSeq extraction (all S100 + S0 point & line names)
│   ├── build-pmtiles.sh       # tippecanoe (--drop-rate=1 on places/place_lines) & tile-join PMTiles compilation
│   ├── build-dem-pmtiles.py   # Converts Norsk Polarinstitutt NP_S0_DTM20 GeoTIFF into Terrarium svalbard-dem.pmtiles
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
      path: 'scripts/build-dem-pmtiles.py',
      name: 'build-dem-pmtiles.py',
      language: 'python',
      description: 'Reprojects Norsk Polarinstitutt NP_S0_DTM20 (20 m Svalbard DTM) to Float32 EPSG:3857 and encodes land-only Terrarium RGB PNG tiles for svalbard-dem.pmtiles hillshade.',
      content: generateBuildDemPmtilesScript(),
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
