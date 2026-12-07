import JSZip from 'jszip';
import type { RepoConfig, RepoFile, StyleConfig } from '../types/svalbard';
import { buildProductionStyleJson, getPmtilesReleaseUrl } from './mapStyleBuilder';

export function generateBuildTilesWorkflow(repo: RepoConfig): string {
  const releaseTag = repo.releaseTag.trim() || 'v1.0.0';
  return `name: Build Svalbard PMTiles

on:
  workflow_dispatch:
    inputs:
      release_tag:
        description: 'GitHub Release tag (e.g. v1.0.0 or latest-tiles)'
        required: false
        default: '${releaseTag}'
      s100_url:
        description: 'Norsk Polarinstitutt NP_S100 Shapefile ZIP URL'
        required: false
        default: '${repo.s100DatasetUrl}'
      s0_stedsnavn_url:
        description: 'Norsk Polarinstitutt NP_S0_Stedsnavn FileGDB ZIP URL'
        required: false
        default: '${repo.s0StedsnavnUrl}'
      min_zoom:
        description: 'Minimum vector tile zoom'
        required: false
        default: '${repo.minZoom}'
      max_zoom:
        description: 'Maximum vector tile zoom'
        required: false
        default: '${repo.maxZoom}'
  push:
    branches: [ main ]
    paths:
      - '.github/workflows/build-tiles.yml'
      - 'scripts/**'
      - 'style/style.json'

permissions:
  contents: write

jobs:
  build-and-publish:
    name: Build & Publish svalbard.pmtiles
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v6

      - name: Install GDAL and build dependencies
        run: |
          sudo apt-get update
          sudo apt-get install -y --no-install-recommends \\
            gdal-bin \\
            libgdal-dev \\
            build-essential \\
            libsqlite3-dev \\
            zlib1g-dev \\
            git \\
            curl \\
            unzip \\
            jq \\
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
          S100_PRIMARY: \${{ inputs.s100_url || '${repo.s100DatasetUrl}' }}
          S0_PRIMARY: \${{ inputs.s0_stedsnavn_url || '${repo.s0StedsnavnUrl}' }}
        run: |
          mkdir -p data/raw/s100 data/raw/s0

          download_with_fallback() {
            local out="$1"
            shift
            for url in "$@"; do
              echo "Attempting download: $url"
              if curl -fL --retry 3 --retry-delay 5 --connect-timeout 30 "$url" -o "$out" && unzip -tq "$out" >/dev/null 2>&1; then
                echo "Verified valid ZIP archive from: $url ($(du -h "$out" | cut -f1))"
                return 0
              fi
              rm -f "$out"
            done
            echo "::error::Failed to download valid ZIP archive for $out"
            return 1
          }

          download_with_fallback data/raw/NP_S100_SHP.zip \\
            "$S100_PRIMARY" \\
            "https://publicdatasets.data.npolar.no/kartdata/NP_S100_SHP.zip" \\
            "https://publicdata.npolar.no/kartdata/NP_S100_SHP.zip"

          download_with_fallback data/raw/NP_S0_Stedsnavn_FileGDB.zip \\
            "$S0_PRIMARY" \\
            "https://publicdatasets.data.npolar.no/kartdata/NP_S0_Stedsnavn_FileGDB.zip" \\
            "https://publicdata.npolar.no/kartdata/NP_S0_Stedsnavn_FileGDB.zip"

          unzip -o -q data/raw/NP_S100_SHP.zip -d data/raw/s100
          unzip -o -q data/raw/NP_S0_Stedsnavn_FileGDB.zip -d data/raw/s0

          echo "=== Extracted S100 Shapefiles ==="
          find data/raw/s100 -iname "*.shp" | sort
          echo "=== Extracted S0 Stedsnavn Containers ==="
          find data/raw/s0 \\( -iname "*.gdb" -o -iname "*.shp" -o -iname "*.gpkg" \\) | sort

      - name: Extract and reproject layers (EPSG:25833 -> EPSG:4326)
        run: |
          chmod +x scripts/extract-layers.sh
          ./scripts/extract-layers.sh data/raw/s100 data/raw/s0 data/geojson

      - name: Compile svalbard.pmtiles with tippecanoe
        env:
          MIN_ZOOM: \${{ inputs.min_zoom || '${repo.minZoom}' }}
          MAX_ZOOM: \${{ inputs.max_zoom || '${repo.maxZoom}' }}
        run: |
          chmod +x scripts/build-pmtiles.sh
          ./scripts/build-pmtiles.sh data/geojson dist/svalbard.pmtiles "$MIN_ZOOM" "$MAX_ZOOM"
          ls -lh dist/svalbard.pmtiles

      - name: Prepare release MapLibre style.json
        env:
          RELEASE_TAG: \${{ inputs.release_tag || '${releaseTag}' }}
        run: |
          mkdir -p dist
          PMTILES_URL="pmtiles://https://github.com/\${{ github.repository }}/releases/download/\${RELEASE_TAG}/svalbard.pmtiles"
          jq --arg url "$PMTILES_URL" '.sources.svalbard.url = $url' style/style.json > dist/style.json
          echo "Configured MapLibre style.json source URL: $PMTILES_URL"

      - name: Publish svalbard.pmtiles and style.json to GitHub Release
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          RELEASE_TAG: \${{ inputs.release_tag || '${releaseTag}' }}
        run: |
          if gh release view "$RELEASE_TAG" >/dev/null 2>&1; then
            gh release upload "$RELEASE_TAG" dist/svalbard.pmtiles dist/style.json --clobber
          else
            gh release create "$RELEASE_TAG" \\
              dist/svalbard.pmtiles \\
              dist/style.json \\
              --title "Svalbard Vector Tiles ($RELEASE_TAG)" \\
              --notes "Built from Norsk Polarinstitutt NP_S100_SHP and NP_S0_Stedsnavn_FileGDB (EPSG:25833 -> EPSG:4326). Includes Course-Up ready MapLibre style.json (CC BY 4.0)." \\
              --latest
          fi
`;
}

export function generateExtractLayersScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

S100_DIR="\${1:-data/raw/s100}"
S0_DIR="\${2:-data/raw/s0}"
OUT_DIR="\${3:-data/geojson}"

mkdir -p "$OUT_DIR"

extract_shp() {
  local search_dir="$1"
  local pattern="$2"
  local out_file="$3"

  local shp_file
  shp_file=$(find "$search_dir" -type f -iname "*.shp" | grep -iE "$pattern" | head -n 1 || true)
  if [[ -n "$shp_file" ]]; then
    echo "[ogr2ogr] Extracting '$shp_file' -> '$out_file'"
    ogr2ogr -f GeoJSONSeq \\
      --config OGR_ENABLE_PARTIAL_REPROJECTION YES \\
      -s_srs EPSG:25833 -t_srs EPSG:4326 \\
      -lco RS=NO \\
      -makevalid \\
      -skipfailures \\
      "$out_file" "$shp_file"
    return 0
  fi

  echo "::warning::No shapefile matched '$pattern' in '$search_dir'; writing empty GeoJSONSeq."
  : > "$out_file"
}

echo "=== Extracting NP_S100_SHP (EPSG:25833 -> EPSG:4326) ==="

# 1. Land polygons (S100_Land_f.shp)
extract_shp "$S100_DIR" 'S100_Land_f\\.shp$' "$OUT_DIR/land.geojsonseq"

# 2. Glaciers / Isbreer (S100_Isbreer_f.shp)
extract_shp "$S100_DIR" 'S100_Isbreer_f\\.shp$' "$OUT_DIR/glaciers.geojsonseq"

# 3. Topographic contours / Koter (S100_Koter_l.shp)
extract_shp "$S100_DIR" 'S100_(Koter|Hoydekurver)_l\\.shp$' "$OUT_DIR/contours.geojsonseq"

# 4. Lakes / Freshwater (S100_Vann_f.shp)
extract_shp "$S100_DIR" 'S100_Vann_f\\.shp$' "$OUT_DIR/lakes.geojsonseq"

# 5. Cabins & Technical Structures (S100_TekniskSituasjon_p.shp)
extract_shp "$S100_DIR" 'S100_(TekniskSituasjon|Bygninger|Hytte).*_p\\.shp$' "$OUT_DIR/cabins.geojsonseq"

echo "=== Extracting NP_S0_Stedsnavn (preserving skrivemaate & prioritet) ==="

: > "$OUT_DIR/places.geojsonseq"
GDB_DIR=$(find "$S0_DIR" -type d -iname "*.gdb" | head -n 1 || true)

if [[ -n "$GDB_DIR" ]]; then
  echo "Found File Geodatabase: $GDB_DIR"
  ogrinfo -so -q "$GDB_DIR"

  extract_gdb_places() {
    local layer="$1"
    local default_prio="$2"
    if ogrinfo -so -q "$GDB_DIR" | awk '{print $2}' | grep -qx "$layer"; then
      echo "[ogr2ogr] Extracting '$layer' (priority $default_prio)"
      ogr2ogr -f GeoJSONSeq \\
        --config OGR_ENABLE_PARTIAL_REPROJECTION YES \\
        -s_srs EPSG:25833 -t_srs EPSG:4326 \\
        -lco RS=NO \\
        -skipfailures \\
        /vsistdout/ "$GDB_DIR" "$layer" \\
      | jq -c --argjson p "$default_prio" '
          select(.geometry != null)
          | .properties |= (
              with_entries(.key |= ascii_downcase)
              | {
                  skrivemaate: (.skrivemaate // .snavn // .textstring // .navn // .name // ""),
                  prioritet: ((.prioritet // .prio // $p) | tonumber? // $p),
                  terrengform: (.terrengform // .terrengfor // "")
                }
            )
          | select(.properties.skrivemaate != "")
        ' >> "$OUT_DIR/places.geojsonseq"
    fi
  }

  extract_gdb_places "S2000_Stedsnavn_p" 1
  extract_gdb_places "S1000_Stedsnavn_p" 2
  extract_gdb_places "S250_Stedsnavn_p" 3
  extract_gdb_places "S100_Stedsnavn_p" 4
else
  STEDS_SHP=$(find "$S0_DIR" -type f -iname "*.shp" | head -n 1 || true)
  if [[ -n "$STEDS_SHP" ]]; then
    ogr2ogr -f GeoJSONSeq \\
      --config OGR_ENABLE_PARTIAL_REPROJECTION YES \\
      -s_srs EPSG:25833 -t_srs EPSG:4326 \\
      -lco RS=NO \\
      -skipfailures \\
      /vsistdout/ "$STEDS_SHP" \\
    | jq -c '
        select(.geometry != null)
        | .properties |= (
            with_entries(.key |= ascii_downcase)
            | {
                skrivemaate: (.skrivemaate // .snavn // .navn // .name // ""),
                prioritet: ((.prioritet // .prio // 4) | tonumber? // 4)
              }
          )
        | select(.properties.skrivemaate != "")
      ' > "$OUT_DIR/places.geojsonseq"
  fi
fi

echo "=== Extraction complete ==="
ls -lh "$OUT_DIR"
`;
}

export function generateBuildPmtilesScript(repo: RepoConfig): string {
  return `#!/usr/bin/env bash
set -euo pipefail

IN_DIR="\${1:-data/geojson}"
OUT_PMTILES="\${2:-dist/svalbard.pmtiles}"
MIN_ZOOM="\${3:-${repo.minZoom}}"
MAX_ZOOM="\${4:-${repo.maxZoom}}"

mkdir -p "$(dirname "$OUT_PMTILES")"

echo "=== Compiling individual layer tilesets with Felt tippecanoe ==="

BASE_LAYERS=()
for layer in land glaciers lakes cabins; do
  if [[ -s "$IN_DIR/\${layer}.geojsonseq" ]]; then
    BASE_LAYERS+=(-L "\${layer}:$IN_DIR/\${layer}.geojsonseq")
  fi
done

PARTS=()

if [[ \${#BASE_LAYERS[@]} -gt 0 ]]; then
  tippecanoe \\
    -o "$IN_DIR/base.pmtiles" \\
    --force \\
    --read-parallel \\
    --minimum-zoom="$MIN_ZOOM" \\
    --maximum-zoom="$MAX_ZOOM" \\
    --coalesce-densest-as-needed \\
    --extend-zooms-if-still-dropping \\
    --simplification=4 \\
    "\${BASE_LAYERS[@]}"
  PARTS+=("$IN_DIR/base.pmtiles")
fi

if [[ -s "$IN_DIR/contours.geojsonseq" ]]; then
  tippecanoe \\
    -o "$IN_DIR/contours.pmtiles" \\
    --force \\
    --read-parallel \\
    --minimum-zoom="$MIN_ZOOM" \\
    --maximum-zoom="$MAX_ZOOM" \\
    --drop-densest-as-needed \\
    --simplification=6 \\
    -L "contours:$IN_DIR/contours.geojsonseq"
  PARTS+=("$IN_DIR/contours.pmtiles")
fi

if [[ -s "$IN_DIR/places.geojsonseq" ]]; then
  tippecanoe \\
    -o "$IN_DIR/places.pmtiles" \\
    --force \\
    --read-parallel \\
    --minimum-zoom="$MIN_ZOOM" \\
    --maximum-zoom="$MAX_ZOOM" \\
    --include=skrivemaate \\
    --include=prioritet \\
    --order-by=prioritet \\
    --drop-rate=1.8 \\
    --extend-zooms-if-still-dropping \\
    -L "places:$IN_DIR/places.geojsonseq"
  PARTS+=("$IN_DIR/places.pmtiles")
fi

echo "=== Merging layers into unified $OUT_PMTILES ==="

tile-join \\
  --force \\
  --no-tile-size-limit \\
  --name="Svalbard Vector Tiles (NP S100 + S0)" \\
  --attribution="© Norsk Polarinstitutt (CC BY 4.0)" \\
  -o "$OUT_PMTILES" \\
  "\${PARTS[@]}"

rm -f "$IN_DIR/base.pmtiles" "$IN_DIR/contours.pmtiles" "$IN_DIR/places.pmtiles"

echo "Successfully built $OUT_PMTILES"
`;
}

export function generatePreviewHtml(repo: RepoConfig): string {
  const owner = repo.githubOwner.trim() || 'your-username';
  const name = repo.repoName.trim() || 'svalbard-vector-tiles';
  const styleUrl = `https://github.com/${owner}/${name}/releases/latest/download/style.json`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Svalbard Vector Map — Course-Up Preview</title>
  <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <script src="https://unpkg.com/pmtiles@3.2.0/dist/pmtiles.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #map { width: 100%; height: 100%; font-family: system-ui, sans-serif; }
    .hud {
      position: absolute; top: 14px; left: 14px; z-index: 10;
      background: rgba(255,255,255,0.94); border: 1px solid #cbd5e1;
      border-radius: 8px; padding: 12px 14px; width: 270px;
      box-shadow: 0 2px 10px rgba(15,23,42,0.08);
    }
    .hud h1 { font-size: 14px; color: #0f172a; margin-bottom: 6px; }
    .hud p { font-size: 12px; color: #475569; margin-bottom: 10px; }
    .row { display: flex; align-items: center; gap: 8px; font-size: 12px; }
    input[type="range"] { flex: 1; }
    button {
      margin-top: 8px; padding: 6px 10px; font-size: 12px; cursor: pointer;
      background: #1d4ed8; color: #fff; border: none; border-radius: 6px;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div class="hud">
    <h1>Svalbard Vector Tiles</h1>
    <p>Labels stay upright during Course-Up rotation via <code>text-rotation-alignment: viewport</code>.</p>
    <div class="row">
      <label for="bearing">Heading:</label>
      <input id="bearing" type="range" min="0" max="360" value="0" />
      <span id="bearing-val">0°</span>
    </div>
    <button id="reset">Reset North-Up</button>
  </div>

  <script>
    const protocol = new pmtiles.Protocol();
    maplibregl.addProtocol('pmtiles', protocol.tile);

    // Points to your local style/style.json during dev, or swap with your GitHub Release URL:
    // ${styleUrl}
    const map = new maplibregl.Map({
      container: 'map',
      style: '../style/style.json',
      center: [15.65, 78.25],
      zoom: 7,
      bearing: 0,
      pitch: 20,
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

    const slider = document.getElementById('bearing');
    const readout = document.getElementById('bearing-val');
    slider.addEventListener('input', (e) => {
      const deg = Number(e.target.value);
      readout.textContent = deg + '°';
      map.setBearing(deg);
    });
    document.getElementById('reset').addEventListener('click', () => {
      slider.value = '0';
      readout.textContent = '0°';
      map.easeTo({ bearing: 0, pitch: 0, duration: 500 });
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

Automated GitHub Actions pipeline that builds a unified **Svalbard PMTiles vector tile archive** (\`svalbard.pmtiles\`) and a Course-Up ready **MapLibre GL \`style.json\`** from Norsk Polarinstitutt's open cartographic datasets.

## Datasets Included

| Source Dataset | Extracted Layers | Native CRS | Output CRS | Preserved Attributes |
| :--- | :--- | :--- | :--- | :--- |
| \`NP_S100_Kartdata\` | \`land\`, \`glaciers\`, \`contours\`, \`lakes\`, \`cabins\` | \`EPSG:25833\` (ETRS89 / UTM 33N) | \`EPSG:4326\` | Geometry, \`hoyde\` (contours) |
| \`NP_S0_Stedsnavn\` | \`places\` | \`EPSG:25833\` (ETRS89 / UTM 33N) | \`EPSG:4326\` | \`skrivemaate\`, \`prioritet\` |

## Repository Structure

\`\`\`text
${name}/
├── .github/
│   └── workflows/
│       └── build-tiles.yml    # Builds GDAL + Felt tippecanoe, extracts layers, publishes Release
├── scripts/
│   ├── extract-layers.sh      # ogr2ogr EPSG:25833 -> EPSG:4326 GeoJSONSeq extraction
│   └── build-pmtiles.sh       # tippecanoe & tile-join PMTiles compilation
├── style/
│   └── style.json             # MapLibre GL style (text-rotation-alignment: ${styleConfig.textRotationAlignment})
├── preview/
│   └── index.html             # Standalone MapLibre + PMTiles Course-Up demo
└── README.md
\`\`\`

## Quick Start: Push to Your GitHub Repository

\`\`\`bash
# Inside the unzipped ${name} folder:
git init
git branch -M main
git add .
git commit -m "Initial Svalbard PMTiles workflow and MapLibre style"
git remote add origin https://github.com/${owner}/${name}.git
git push -u origin main
\`\`\`

Then open **Actions → Build Svalbard PMTiles → Run workflow** in GitHub. When complete, \`svalbard.pmtiles\` and \`style.json\` will be published to your public GitHub Releases page:

- **PMTiles Archive:** \`${pmtilesUrl}\`
- **MapLibre Style:** \`https://github.com/${owner}/${name}/releases/latest/download/style.json\`

## Course-Up Navigation Mode

All symbol layers in \`style/style.json\` are configured with:

\`\`\`json
"text-rotation-alignment": "${styleConfig.textRotationAlignment}",
"text-pitch-alignment": "${styleConfig.textPitchAlignment}"
\`\`\`

This ensures official \`skrivemaate\` place names stay upright and legible as your map bearing rotates continuously in Course-Up mode (vessel plotters, snowmobiles, or mobile GPS apps).

## Data License & Attribution

Map data © **Norsk Polarinstitutt** (\`geodata.npolar.no\`), licensed under **CC BY 4.0**.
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
      description: 'GitHub Actions workflow on ubuntu-latest: installs GDAL, compiles Felt tippecanoe, downloads NP_S100 & NP_S0 datasets, builds svalbard.pmtiles, and publishes to GitHub Releases.',
      content: generateBuildTilesWorkflow(repo),
    },
    {
      path: 'scripts/extract-layers.sh',
      name: 'extract-layers.sh',
      language: 'bash',
      description: 'Extracts land, glaciers, contours, lakes, cabins, and S0_Stedsnavn from EPSG:25833 to EPSG:4326 GeoJSONSeq via ogr2ogr, normalizing skrivemaate and prioritet attributes.',
      content: generateExtractLayersScript(),
    },
    {
      path: 'scripts/build-pmtiles.sh',
      name: 'build-pmtiles.sh',
      language: 'bash',
      description: 'Compiles all 6 GeoJSON layers into a single svalbard.pmtiles archive with Felt tippecanoe and tile-join.',
      content: generateBuildPmtilesScript(repo),
    },
    {
      path: 'style/style.json',
      name: 'style.json',
      language: 'json',
      description: 'Ready-to-use MapLibre GL style JSON pointing to the GitHub Release PMTiles archive with text-rotation-alignment: viewport for Course-Up mode.',
      content: styleJson,
    },
    {
      path: 'preview/index.html',
      name: 'index.html',
      language: 'html',
      description: 'Standalone MapLibre GL JS + PMTiles HTML viewer for testing Course-Up rotation locally or on GitHub Pages.',
      content: generatePreviewHtml(repo),
    },
    {
      path: 'README.md',
      name: 'README.md',
      language: 'markdown',
      description: 'Setup documentation, git push commands, and Norsk Polarinstitutt attribution.',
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
    const isExecutable = file.path.endsWith('.sh');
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
