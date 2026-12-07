import { ArrowRight, Download } from 'lucide-react';
import type { RepoConfig, StyleConfig } from '../types/svalbard';
import { downloadRepoZip } from '../utils/repoGenerator';
import { getPmtilesReleaseUrl } from '../utils/mapStyleBuilder';

interface PipelineSpecViewProps {
  repoConfig: RepoConfig;
  styleConfig: StyleConfig;
  onOpenRepoFiles: () => void;
}

const LAYER_MAPPING_ROWS = [
  {
    outputLayer: 'land',
    dataset: 'NP_S100_Kartdata',
    sourcePattern: 'S100_Land_f',
    geometry: 'Polygon / MultiPolygon',
    crsTransform: 'EPSG:25833 → EPSG:4326',
    attributes: 'Geometry, coastline boundary',
  },
  {
    outputLayer: 'glaciers',
    dataset: 'NP_S100_Kartdata',
    sourcePattern: 'S100_Isbreer_f',
    geometry: 'Polygon / MultiPolygon',
    crsTransform: 'EPSG:25833 → EPSG:4326',
    attributes: 'Geometry, glacier extent',
  },
  {
    outputLayer: 'contours',
    dataset: 'NP_S100_SHP.zip',
    sourcePattern: 'S100_Koter_l.shp',
    geometry: 'LineString',
    crsTransform: 'EPSG:25833 → EPSG:4326',
    attributes: 'hoyde (elevation meters)',
  },
  {
    outputLayer: 'lakes',
    dataset: 'NP_S100_SHP.zip',
    sourcePattern: 'S100_Vann_f.shp',
    geometry: 'Polygon / MultiPolygon',
    crsTransform: 'EPSG:25833 → EPSG:4326',
    attributes: 'Geometry, freshwater lakes',
  },
  {
    outputLayer: 'cabins',
    dataset: 'NP_S100_SHP.zip',
    sourcePattern: 'S100_TekniskSituasjon_p.shp',
    geometry: 'Point',
    crsTransform: 'EPSG:25833 → EPSG:4326',
    attributes: 'Cabins, huts & research stations',
  },
  {
    outputLayer: 'places',
    dataset: 'NP_S0_Stedsnavn_FileGDB.zip',
    sourcePattern: 'Stedsnavn.gdb (S2000–S100_Stedsnavn_p)',
    geometry: 'Point',
    crsTransform: 'EPSG:25833 → EPSG:4326',
    attributes: 'skrivemaate, prioritet',
  },
];

export function PipelineSpecView({
  repoConfig,
  styleConfig,
  onOpenRepoFiles,
}: PipelineSpecViewProps) {
  const pmtilesUrl = getPmtilesReleaseUrl(repoConfig);

  const stages = [
    {
      index: '01',
      title: 'Runner & Native Toolchain',
      subtitle: 'ubuntu-latest · GDAL + Felt tippecanoe',
      detail:
        'Installs gdal-bin, libsqlite3-dev, zlib1g-dev, and jq via apt-get, then clones and compiles Felt’s tippecanoe directly from source with parallel make.',
      command: 'git clone --depth 1 https://github.com/felt/tippecanoe.git && make -j$(nproc) && sudo make install',
    },
    {
      index: '02',
      title: 'Norsk Polarinstitutt Acquisition',
      subtitle: 'geodata.npolar.no · NP_S100_Kartdata & NP_S0_Stedsnavn',
      detail:
        'Downloads official Svalbard 1:100,000 cartographic vector layers and the S0 official place names registry with automated mirror fallback and ZIP integrity verification.',
      command: `curl -fL "${repoConfig.s100DatasetUrl}" -o data/raw/NP_S100_Kartdata.zip`,
    },
    {
      index: '03',
      title: 'CRS Reprojection & Schema Extraction',
      subtitle: 'ogr2ogr · EPSG:25833 → EPSG:4326 GeoJSONSeq',
      detail:
        'Auto-discovers Shapefile, File Geodatabase (.gdb), or GeoPackage (.gpkg) layers, reprojects from ETRS89 / UTM zone 33N to RFC7946 WGS84, and normalizes skrivemaate and prioritet attributes.',
      command: 'ogr2ogr -f GeoJSONSeq -s_srs EPSG:25833 -t_srs EPSG:4326 -lco RFC7946=YES out.geojsonseq input',
    },
    {
      index: '04',
      title: 'PMTiles Compilation & Layer Merge',
      subtitle: `tippecanoe & tile-join · z${repoConfig.minZoom}–z${repoConfig.maxZoom}`,
      detail:
        'Builds density-tuned PMTiles for topographic polygons, contours, and priority-ordered S0_Stedsnavn place names (--include=skrivemaate --include=prioritet), then joins them into a single svalbard.pmtiles archive.',
      command: `tippecanoe --minimum-zoom=${repoConfig.minZoom} --maximum-zoom=${repoConfig.maxZoom} --include=skrivemaate --include=prioritet -L places:places.geojsonseq`,
    },
    {
      index: '05',
      title: 'Public GitHub Release Publication',
      subtitle: `softprops/action-gh-release@v2 · Tag ${repoConfig.releaseTag || 'v1.0.0'}`,
      detail: `Stamps the exact repository Release URL into style.json (configured with text-rotation-alignment: "${styleConfig.textRotationAlignment}") and publishes both svalbard.pmtiles and style.json for direct HTTP Range streaming.`,
      command: `pmtiles://${pmtilesUrl}`,
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 lg:p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-xs font-mono text-slate-500">
              GitHub Actions · .github/workflows/build-tiles.yml
            </p>
            <h1 className="text-2xl font-semibold text-slate-900 mt-1">
              Svalbard Vector Tile Build Pipeline
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
              End-to-end automated compilation from Norsk Polarinstitutt UTM33N vector sources into
              a single cloud-native PMTiles archive and Course-Up MapLibre stylesheet.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenRepoFiles}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Inspect Workflow YAML</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => downloadRepoZip(repoConfig, styleConfig)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Repo (.zip)</span>
            </button>
          </div>
        </div>

        {/* 5-Stage Pipeline Steps */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Automated Execution Stages (ubuntu-latest)
          </h2>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white overflow-hidden">
            {stages.map((stage) => (
              <div key={stage.index} className="p-5 flex flex-col md:flex-row gap-4 md:gap-6">
                <div className="md:w-56 shrink-0">
                  <div className="text-xs font-mono font-semibold text-blue-700 tabular-nums">
                    Stage {stage.index}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 mt-1">{stage.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{stage.subtitle}</p>
                </div>
                <div className="flex-1 min-w-0 space-y-2.5">
                  <p className="text-sm text-slate-600 leading-relaxed">{stage.detail}</p>
                  <div className="bg-slate-950 text-slate-200 font-mono text-[11px] px-3.5 py-2.5 rounded-md overflow-x-auto">
                    {stage.command}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Layer Extraction Matrix */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Extracted Vector Layers & Preserved Attributes
            </h2>
            <span className="text-xs font-mono text-slate-500">
              6 source layers → svalbard.pmtiles
            </span>
          </div>

          <div className="border border-slate-200 rounded-lg bg-white overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                  <th className="py-3 px-4">PMTiles Layer</th>
                  <th className="py-3 px-4">Norsk Polarinstitutt Dataset</th>
                  <th className="py-3 px-4">Source Table</th>
                  <th className="py-3 px-4">CRS Reprojection</th>
                  <th className="py-3 px-4">Preserved Attributes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {LAYER_MAPPING_ROWS.map((row) => (
                  <tr key={row.outputLayer} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {row.outputLayer}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">{row.dataset}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">{row.sourcePattern}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                      {row.crsTransform}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-800">{row.attributes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
