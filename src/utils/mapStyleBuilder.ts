import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  StyleSpecification,
} from 'maplibre-gl';
import type {
  GeoJsonFeatureCollection,
  LayerVisibility,
  RepoConfig,
  StyleConfig,
  StyleTheme,
} from '../types/svalbard';
import {
  SVALBARD_CABINS_GEOJSON,
  SVALBARD_CONTOURS_GEOJSON,
  SVALBARD_GLACIERS_GEOJSON,
  SVALBARD_LAKES_GEOJSON,
  SVALBARD_LAND_GEOJSON,
  SVALBARD_PLACES_GEOJSON,
} from '../data/svalbardGeoData';

export interface ThemePalette {
  name: string;
  description: string;
  ocean: string;
  land: string;
  landStroke: string;
  glacierFill: string;
  glacierStroke: string;
  moraineFill: string;
  riverPlainFill: string;
  riverLine: string;
  builtupFill: string;
  runwayFill: string;
  roadLine: string;
  contourMinor: string;
  contourIndex: string;
  contourGlacierMinor: string;
  contourGlacierIndex: string;
  lakeFill: string;
  lakeStroke: string;
  cabinFill: string;
  cabinStroke: string;
  textPrimary: string;
  textSecondary: string;
  textWater: string;
  textHalo: string;
  textWaterHalo: string;
  routeLine: string;
}

export const THEME_PALETTES: Record<StyleTheme, ThemePalette> = {
  'arctic-daylight': {
    name: 'TopoSvalbard Official (toposvalbard.npolar.no)',
    description:
      'Exact official colors and square cabin symbols extracted directly from Norsk Polarinstitutt NP_Basiskart_Svalbard_WMS.',
    ocean: '#C0E8FC',
    land: '#E8DFC8',
    landStroke: '#64C8FF',
    glacierFill: '#F0FFFF',
    glacierStroke: '#99DBFF',
    moraineFill: '#D2D2D2',
    riverPlainFill: '#D5E4F2',
    riverLine: '#66C9FF',
    builtupFill: '#FFC8C8',
    runwayFill: '#D9B8B8',
    roadLine: '#9C9C9C',
    contourMinor: '#BF9D7C',
    contourIndex: '#A37652',
    contourGlacierMinor: '#99DBFF',
    contourGlacierIndex: '#67B7E6',
    lakeFill: '#D4EFFC',
    lakeStroke: '#64C8FF',
    cabinFill: '#9C9C9C',
    cabinStroke: '#4D4D4D',
    textPrimary: '#525252',
    textSecondary: '#686868',
    textWater: '#007FBF',
    textHalo: '#FFFFFF',
    textWaterHalo: '#E1E1E1',
    routeLine: '#C83232',
  },
  'polar-night': {
    name: 'Polar Night (Cockpit Dark)',
    description:
      'Low-glare dark obsidian chart tuned for nocturnal vessel bridges, snowmobiles, and winter polar navigation.',
    ocean: '#091522',
    land: '#182230',
    landStroke: '#385673',
    glacierFill: '#243B53',
    glacierStroke: '#60A5FA',
    moraineFill: '#273240',
    riverPlainFill: '#1B2D40',
    riverLine: '#38BDF8',
    builtupFill: '#5C3038',
    runwayFill: '#47363B',
    roadLine: '#64748B',
    contourMinor: '#3A4A5E',
    contourIndex: '#5B738F',
    contourGlacierMinor: '#3B6E9C',
    contourGlacierIndex: '#60A5FA',
    lakeFill: '#0F2B46',
    lakeStroke: '#38BDF8',
    cabinFill: '#F97316',
    cabinStroke: '#091522',
    textPrimary: '#F1F5F9',
    textSecondary: '#CBD5E1',
    textWater: '#7DD3FC',
    textHalo: '#091522',
    textWaterHalo: '#091522',
    routeLine: '#38BDF8',
  },
  'nautical-chart': {
    name: 'Hydrographic Chart (S-57)',
    description:
      'Maritime plotter palette emphasizing coastline contrast, fjord channels, and sheltered cabins.',
    ocean: '#CFE8F3',
    land: '#ECE6CE',
    landStroke: '#334155',
    glacierFill: '#F5FAFD',
    glacierStroke: '#3B82F6',
    moraineFill: '#D4D0C4',
    riverPlainFill: '#D9E8F2',
    riverLine: '#2563EB',
    builtupFill: '#F5C2C2',
    runwayFill: '#D6B8B8',
    roadLine: '#78716C',
    contourMinor: '#B9AF90',
    contourIndex: '#857B5F',
    contourGlacierMinor: '#93C5FD',
    contourGlacierIndex: '#3B82F6',
    lakeFill: '#93C5FD',
    lakeStroke: '#2563EB',
    cabinFill: '#B91C1C',
    cabinStroke: '#FFFFFF',
    textPrimary: '#0F172A',
    textSecondary: '#1E293B',
    textWater: '#0369A1',
    textHalo: '#F8FAFC',
    textWaterHalo: '#E0F2FE',
    routeLine: '#0F766E',
  },
};

export function getReleaseBaseUrl(repo: RepoConfig): string {
  const owner = repo.githubOwner.trim() || 'your-username';
  const name = repo.repoName.trim() || 'svalbard-vector-tiles';
  if (repo.releaseTag.trim() && repo.releaseTag.trim() !== 'latest') {
    return `https://github.com/${owner}/${name}/releases/download/${repo.releaseTag.trim()}`;
  }
  return `https://github.com/${owner}/${name}/releases/latest/download`;
}

export function getPmtilesReleaseUrl(repo: RepoConfig): string {
  return `${getReleaseBaseUrl(repo)}/svalbard.pmtiles`;
}

export function getSpriteReleaseUrl(repo: RepoConfig): string {
  return `${getReleaseBaseUrl(repo)}/sprite`;
}

/**
 * Generates the production-ready MapLibre GL `style.json` shipped in the
 * GitHub Release alongside `svalbard.pmtiles` and the TopoSvalbard sprite sheet.
 * Uses exact colors & symbology from `https://toposvalbard.npolar.no`
 * (`NP_Basiskart_Svalbard_WMS`) plus `text-rotation-alignment: "viewport"`.
 */
export function buildProductionStyleJson(repo: RepoConfig, styleConfig: StyleConfig): StyleSpecification {
  const p = THEME_PALETTES[styleConfig.theme];
  const pmtilesUrl = getPmtilesReleaseUrl(repo);
  const spriteUrl = getSpriteReleaseUrl(repo);
  const rotationAlign = styleConfig.textRotationAlignment;
  const pitchAlign = styleConfig.textPitchAlignment;

  const isIceContourExpr: ExpressionSpecification = [
    '==',
    ['coalesce', ['get', 'MEDIUM'], ['get', 'medium'], ''],
    'I',
  ];

  const isIndexContourExpr: ExpressionSpecification = [
    '==',
    ['%', ['to-number', ['coalesce', ['get', 'HOEYDE'], ['get', 'hoyde'], ['get', 'HOYDE'], 0]], 250],
    0,
  ];

  const isWaterOrGlacierLabelExpr: ExpressionSpecification = [
    '>=',
    ['to-number', ['coalesce', ['get', 'etikett'], ['get', 'ETIKETT'], 131]],
    200,
  ];

  const landMinorFilter: FilterSpecification = ['all', ['!', isIceContourExpr], ['!', isIndexContourExpr]];
  const landIndexFilter: FilterSpecification = ['all', ['!', isIceContourExpr], isIndexContourExpr];
  const iceMinorFilter: FilterSpecification = ['all', isIceContourExpr, ['!', isIndexContourExpr]];
  const iceIndexFilter: FilterSpecification = ['all', isIceContourExpr, isIndexContourExpr];

  const productionLayers: LayerSpecification[] = [
    {
      id: 'background-ocean',
      type: 'background',
      paint: {
        'background-color': p.ocean,
      },
    },
    {
      id: 'svalbard-land-fill',
      type: 'fill',
      source: 'svalbard',
      'source-layer': 'land',
      paint: {
        'fill-color': p.land,
      },
    },
    {
      id: 'svalbard-river-plains-fill',
      type: 'fill',
      source: 'svalbard',
      'source-layer': 'river_plains',
      minzoom: 9,
      paint: {
        'fill-color': p.riverPlainFill,
      },
    },
    {
      id: 'svalbard-glaciers-fill',
      type: 'fill',
      source: 'svalbard',
      'source-layer': 'glaciers',
      paint: {
        'fill-color': p.glacierFill,
      },
    },
    {
      id: 'svalbard-glaciers-outline',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'glaciers',
      paint: {
        'line-color': p.glacierStroke,
        'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.4, 11, 1.0],
      },
    },
    {
      id: 'svalbard-moraines-fill',
      type: 'fill',
      source: 'svalbard',
      'source-layer': 'moraines',
      minzoom: 9,
      paint: {
        'fill-color': p.moraineFill,
      },
    },
    {
      id: 'svalbard-builtup-fill',
      type: 'fill',
      source: 'svalbard',
      'source-layer': 'builtup',
      minzoom: 8,
      paint: {
        'fill-color': [
          'match',
          ['coalesce', ['get', 'KAT'], ['get', 'kat'], ''],
          'Rullebane',
          p.runwayFill,
          p.builtupFill,
        ],
      },
    },
    // TopoSvalbard dual-color contours: brown (#BF9D7C / #A37652) on land, cyan (#99DBFF / #67B7E6) on glaciers
    {
      id: 'svalbard-contours-land-minor',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'contours',
      minzoom: 9,
      filter: landMinorFilter,
      paint: {
        'line-color': p.contourMinor,
        'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.55, 13, 0.85],
      },
    },
    {
      id: 'svalbard-contours-land-index',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'contours',
      minzoom: 6,
      filter: landIndexFilter,
      paint: {
        'line-color': p.contourIndex,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.65, 12, 1.25],
      },
    },
    {
      id: 'svalbard-contours-glacier-minor',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'contours',
      minzoom: 9,
      filter: iceMinorFilter,
      paint: {
        'line-color': p.contourGlacierMinor,
        'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.55, 13, 0.85],
      },
    },
    {
      id: 'svalbard-contours-glacier-index',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'contours',
      minzoom: 6,
      filter: iceIndexFilter,
      paint: {
        'line-color': p.contourGlacierIndex,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.65, 12, 1.25],
      },
    },
  ];

  if (styleConfig.showContourLabels) {
    productionLayers.push({
      id: 'svalbard-contours-labels',
      type: 'symbol',
      source: 'svalbard',
      'source-layer': 'contours',
      minzoom: 10,
      filter: isIndexContourExpr,
      layout: {
        'symbol-placement': 'line',
        'text-field': [
          'to-string',
          ['coalesce', ['get', 'HOEYDE'], ['get', 'hoyde'], ['get', 'HOYDE'], ''],
        ],
        'text-font': ['Noto Sans Regular'],
        'text-size': 9.5,
        'text-rotation-alignment': rotationAlign,
        'text-pitch-alignment': pitchAlign,
      },
      paint: {
        'text-color': ['case', isIceContourExpr, p.contourGlacierIndex, p.contourIndex],
        'text-halo-color': p.textHalo,
        'text-halo-width': 1.2,
      },
    });
  }

  productionLayers.push(
    {
      id: 'svalbard-rivers-line',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'rivers',
      minzoom: 8,
      paint: {
        'line-color': p.riverLine,
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 13, 1.1],
      },
    },
    {
      id: 'svalbard-lakes-fill',
      type: 'fill',
      source: 'svalbard',
      'source-layer': 'lakes',
      paint: {
        'fill-color': p.lakeFill,
      },
    },
    {
      id: 'svalbard-lakes-outline',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'lakes',
      paint: {
        'line-color': p.lakeStroke,
        'line-width': 0.75,
      },
    },
    {
      id: 'svalbard-coastline',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'land',
      paint: {
        'line-color': p.landStroke,
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.75, 11, 1.2],
      },
    },
    {
      id: 'svalbard-roads-line',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'roads',
      minzoom: 9,
      paint: {
        'line-color': p.roadLine,
        'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.75, 13, 1.5],
      },
    },
    {
      id: 'svalbard-cabins-symbol',
      type: 'symbol',
      source: 'svalbard',
      'source-layer': 'cabins',
      minzoom: 8,
      layout: {
        'icon-image': 'toposvalbard-cabin',
        'icon-size': ['interpolate', ['linear'], ['zoom'], 8, 0.65, 12, 1.0],
        'icon-allow-overlap': true,
        'icon-rotation-alignment': rotationAlign,
      },
    },
    {
      id: 'svalbard-places-major',
      type: 'symbol',
      source: 'svalbard',
      'source-layer': 'places',
      minzoom: 4,
      filter: [
        '<=',
        ['to-number', ['coalesce', ['get', 'prioritet'], 5]],
        Math.min(2, styleConfig.maxPriorityLevel),
      ],
      layout: {
        'text-field': ['get', 'skrivemaate'],
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10.5, 8, 13, 12, 14.5],
        'text-rotation-alignment': rotationAlign,
        'text-pitch-alignment': pitchAlign,
        'text-anchor': 'center',
        'text-padding': 4,
        'symbol-sort-key': ['to-number', ['coalesce', ['get', 'prioritet'], 5]],
      },
      paint: {
        'text-color': ['case', isWaterOrGlacierLabelExpr, p.textWater, p.textPrimary],
        'text-halo-color': ['case', isWaterOrGlacierLabelExpr, p.textWaterHalo, p.textHalo],
        'text-halo-width': 1.4,
      },
    },
    {
      id: 'svalbard-places-secondary',
      type: 'symbol',
      source: 'svalbard',
      'source-layer': 'places',
      minzoom: 6,
      filter: [
        'all',
        ['>', ['to-number', ['coalesce', ['get', 'prioritet'], 5]], 2],
        ['<=', ['to-number', ['coalesce', ['get', 'prioritet'], 5]], styleConfig.maxPriorityLevel],
      ],
      layout: {
        'text-field': ['get', 'skrivemaate'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 6, 9.5, 10, 11.5, 14, 13],
        'text-rotation-alignment': rotationAlign,
        'text-pitch-alignment': pitchAlign,
        'text-anchor': 'top',
        'text-offset': [0, 0.35],
        'text-padding': 3,
        'symbol-sort-key': ['to-number', ['coalesce', ['get', 'prioritet'], 5]],
      },
      paint: {
        'text-color': ['case', isWaterOrGlacierLabelExpr, p.textWater, p.textSecondary],
        'text-halo-color': ['case', isWaterOrGlacierLabelExpr, p.textWaterHalo, p.textHalo],
        'text-halo-width': 1.2,
      },
    }
  );

  return {
    version: 8,
    name: 'TopoSvalbard Official Vector Style (Norsk Polarinstitutt S100 + S0)',
    metadata: {
      'svalbard:source': 'Norsk Polarinstitutt NP_S100_SHP & NP_S0_Stedsnavn_FileGDB (CC BY 4.0)',
      'svalbard:palette_reference': 'https://toposvalbard.npolar.no (NP_Basiskart_Svalbard_WMS)',
      'svalbard:crs_input': 'EPSG:25833',
      'svalbard:crs_output': 'EPSG:4326',
      'svalbard:course_up_ready': rotationAlign === 'viewport',
    },
    center: [16.0, 78.45],
    zoom: 6,
    sprite: spriteUrl,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      svalbard: {
        type: 'vector',
        url: `pmtiles://${pmtilesUrl}`,
        attribution: '© Norsk Polarinstitutt (NP_S100_Kartdata & NP_S0_Stedsnavn, CC BY 4.0)',
      },
    },
    layers: productionLayers,
  };
}

/**
 * Builds the live interactive MapLibre style for the in-app Svalbard preview.
 * Renders the exact TopoSvalbard colors, dual land/glacier contours, and crisp
 * square cabin & settlement sprite symbols registered via map.addImage().
 */
export function buildInteractivePreviewStyle(
  styleConfig: StyleConfig,
  visibility: LayerVisibility,
  options: {
    customPmtilesUrl?: string | null;
    useNativeGlyphs: boolean;
    routeGeoJson: GeoJsonFeatureCollection;
    vesselGeoJson: GeoJsonFeatureCollection;
  }
): StyleSpecification {
  const p = THEME_PALETTES[styleConfig.theme];
  const rotationAlign = styleConfig.textRotationAlignment;
  const pitchAlign = styleConfig.textPitchAlignment;
  const isPmtiles = Boolean(options.customPmtilesUrl);

  const sources: StyleSpecification['sources'] = isPmtiles
    ? {
        svalbard: {
          type: 'vector',
          url: options.customPmtilesUrl!.startsWith('pmtiles://')
            ? options.customPmtilesUrl!
            : `pmtiles://${options.customPmtilesUrl!}`,
          attribution: '© Norsk Polarinstitutt (PMTiles live archive)',
        },
        expeditionRoute: {
          type: 'geojson',
          data: options.routeGeoJson,
        },
        expeditionVessel: {
          type: 'geojson',
          data: options.vesselGeoJson,
        },
      }
    : {
        land: { type: 'geojson', data: SVALBARD_LAND_GEOJSON },
        glaciers: { type: 'geojson', data: SVALBARD_GLACIERS_GEOJSON },
        contours: { type: 'geojson', data: SVALBARD_CONTOURS_GEOJSON },
        lakes: { type: 'geojson', data: SVALBARD_LAKES_GEOJSON },
        cabins: { type: 'geojson', data: SVALBARD_CABINS_GEOJSON },
        places: { type: 'geojson', data: SVALBARD_PLACES_GEOJSON },
        expeditionRoute: { type: 'geojson', data: options.routeGeoJson },
        expeditionVessel: { type: 'geojson', data: options.vesselGeoJson },
      };

  const src = (layer: string) =>
    isPmtiles ? { source: 'svalbard', 'source-layer': layer } : { source: layer };

  const vis = (enabled: boolean): 'visible' | 'none' => (enabled ? 'visible' : 'none');

  const isIceContourExpr: ExpressionSpecification = [
    '==',
    ['coalesce', ['get', 'MEDIUM'], ['get', 'medium'], ''],
    'I',
  ];

  const isIndexContourExpr: ExpressionSpecification = [
    '==',
    ['%', ['to-number', ['coalesce', ['get', 'HOEYDE'], ['get', 'hoyde'], 0]], 250],
    0,
  ];

  const isWaterOrGlacierLabelExpr: ExpressionSpecification = [
    '>=',
    ['to-number', ['coalesce', ['get', 'etikett'], ['get', 'ETIKETT'], 131]],
    200,
  ];

  const layers: LayerSpecification[] = [
    {
      id: 'background-ocean',
      type: 'background',
      paint: {
        'background-color': p.ocean,
      },
    },
    {
      id: 'svalbard-land-fill',
      type: 'fill',
      ...src('land'),
      layout: { visibility: vis(visibility.land) },
      paint: {
        'fill-color': p.land,
      },
    },
    {
      id: 'svalbard-glaciers-fill',
      type: 'fill',
      ...src('glaciers'),
      layout: { visibility: vis(visibility.glaciers) },
      paint: {
        'fill-color': p.glacierFill,
      },
    },
    {
      id: 'svalbard-glaciers-outline',
      type: 'line',
      ...src('glaciers'),
      layout: { visibility: vis(visibility.glaciers) },
      paint: {
        'line-color': p.glacierStroke,
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.6, 10, 1.2],
      },
    },
    {
      id: 'svalbard-contours-line',
      type: 'line',
      ...src('contours'),
      layout: { visibility: vis(visibility.contours) },
      paint: {
        'line-color': [
          'case',
          isIceContourExpr,
          ['case', isIndexContourExpr, p.contourGlacierIndex, p.contourGlacierMinor],
          ['case', isIndexContourExpr, p.contourIndex, p.contourMinor],
        ],
        'line-width': ['case', isIndexContourExpr, 1.25, 0.75],
      },
    },
    {
      id: 'svalbard-lakes-fill',
      type: 'fill',
      ...src('lakes'),
      layout: { visibility: vis(visibility.lakes) },
      paint: {
        'fill-color': p.lakeFill,
      },
    },
    {
      id: 'svalbard-lakes-outline',
      type: 'line',
      ...src('lakes'),
      layout: { visibility: vis(visibility.lakes) },
      paint: {
        'line-color': p.lakeStroke,
        'line-width': 0.85,
      },
    },
    {
      id: 'svalbard-coastline',
      type: 'line',
      ...src('land'),
      layout: { visibility: vis(visibility.land) },
      paint: {
        'line-color': p.landStroke,
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.9, 10, 1.5],
      },
    },
    {
      id: 'expedition-route-line',
      type: 'line',
      source: 'expeditionRoute',
      paint: {
        'line-color': p.routeLine,
        'line-width': 2.2,
        'line-dasharray': [2, 1.5],
        'line-opacity': 0.85,
      },
    },
    // TopoSvalbard square cabin icon (registered via map.addImage)
    {
      id: 'svalbard-cabins-points',
      type: 'symbol',
      ...src('cabins'),
      layout: {
        visibility: vis(visibility.cabins),
        'icon-image': 'toposvalbard-cabin',
        'icon-size': ['interpolate', ['linear'], ['zoom'], 5, 0.75, 10, 1.1],
        'icon-allow-overlap': true,
        'icon-rotation-alignment': rotationAlign,
      },
    },
    // TopoSvalbard settlement icons (Longyearbyen, Ny-Ålesund, Barentsburg, Pyramiden, Sveagruva)
    {
      id: 'svalbard-places-dots',
      type: 'symbol',
      ...src('places'),
      layout: {
        visibility: vis(visibility.places),
        'icon-image': [
          'match',
          ['coalesce', ['get', 'settlement'], ''],
          'major',
          'toposvalbard-settlement-major',
          'minor',
          'toposvalbard-settlement-minor',
          '',
        ],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 4, 0.8, 9, 1.1],
        'icon-allow-overlap': true,
        'icon-rotation-alignment': rotationAlign,
      },
      filter: [
        'all',
        ['has', 'settlement'],
        ['<=', ['to-number', ['coalesce', ['get', 'prioritet'], 5]], styleConfig.maxPriorityLevel],
      ],
    },
    {
      id: 'expedition-vessel-halo',
      type: 'circle',
      source: 'expeditionVessel',
      paint: {
        'circle-radius': 10,
        'circle-color': p.routeLine,
        'circle-opacity': 0.2,
      },
    },
    {
      id: 'expedition-vessel-marker',
      type: 'circle',
      source: 'expeditionVessel',
      paint: {
        'circle-radius': 5,
        'circle-color': p.routeLine,
        'circle-stroke-color': '#FFFFFF',
        'circle-stroke-width': 2,
      },
    },
  ];

  // Add native WebGL MapLibre symbol layers when glyphs endpoint is reachable
  if (options.useNativeGlyphs) {
    if (styleConfig.showContourLabels) {
      layers.push({
        id: 'svalbard-contours-labels',
        type: 'symbol',
        ...src('contours'),
        layout: {
          visibility: vis(visibility.contours),
          'symbol-placement': 'line',
          'text-field': [
            'to-string',
            ['coalesce', ['get', 'HOEYDE'], ['get', 'hoyde'], ''],
          ],
          'text-font': ['Noto Sans Regular'],
          'text-size': 9.5,
          'text-rotation-alignment': rotationAlign,
          'text-pitch-alignment': pitchAlign,
        },
        paint: {
          'text-color': ['case', isIceContourExpr, p.contourGlacierIndex, p.contourIndex],
          'text-halo-color': p.textHalo,
          'text-halo-width': 1.2,
        },
      });
    }

    layers.push(
      {
        id: 'svalbard-places-major',
        type: 'symbol',
        ...src('places'),
        layout: {
          visibility: vis(visibility.places),
          'text-field': ['get', 'skrivemaate'],
          'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10.5, 8, 13, 11, 14.5],
          'text-rotation-alignment': rotationAlign,
          'text-pitch-alignment': pitchAlign,
          'text-anchor': 'bottom',
          'text-offset': [0, -0.45],
          'text-padding': 4,
        },
        filter: [
          '<=',
          ['to-number', ['coalesce', ['get', 'prioritet'], 5]],
          Math.min(2, styleConfig.maxPriorityLevel),
        ],
        paint: {
          'text-color': ['case', isWaterOrGlacierLabelExpr, p.textWater, p.textPrimary],
          'text-halo-color': ['case', isWaterOrGlacierLabelExpr, p.textWaterHalo, p.textHalo],
          'text-halo-width': 1.4,
        },
      },
      {
        id: 'svalbard-places-secondary',
        type: 'symbol',
        ...src('places'),
        layout: {
          visibility: vis(visibility.places),
          'text-field': ['get', 'skrivemaate'],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 5, 9.5, 9, 11.5, 12, 13],
          'text-rotation-alignment': rotationAlign,
          'text-pitch-alignment': pitchAlign,
          'text-anchor': 'top',
          'text-offset': [0, 0.35],
          'text-padding': 3,
        },
        filter: [
          'all',
          ['>', ['to-number', ['coalesce', ['get', 'prioritet'], 5]], 2],
          ['<=', ['to-number', ['coalesce', ['get', 'prioritet'], 5]], styleConfig.maxPriorityLevel],
        ],
        paint: {
          'text-color': ['case', isWaterOrGlacierLabelExpr, p.textWater, p.textSecondary],
          'text-halo-color': ['case', isWaterOrGlacierLabelExpr, p.textWaterHalo, p.textHalo],
          'text-halo-width': 1.2,
        },
      }
    );
  }

  return {
    version: 8,
    name: 'TopoSvalbard Vector Preview',
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources,
    layers,
  };
}
