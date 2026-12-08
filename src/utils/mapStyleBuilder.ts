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
  moraineDot: string;
  riverPlainFill: string;
  riverLine: string;
  builtupFill: string;
  runwayFill: string;
  roadLine: string;
  trailLine: string;
  contourMinor: string;
  contourIndex: string;
  contourGlacierMinor: string;
  contourGlacierIndex: string;
  lakeFill: string;
  lakeStroke: string;
  cabinFill: string;
  cabinStroke: string;
  spotHeightDot: string;
  textPrimary: string;
  textSecondary: string;
  textWater: string;
  textHalo: string;
  textWaterHalo: string;
  routeLine: string;
  hillshadeShadow: string;
  hillshadeHighlight: string;
  hillshadeAccent: string;
}

export const SVALBARD_DEM_TILES_URL =
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

export const THEME_PALETTES: Record<StyleTheme, ThemePalette> = {
  'arctic-daylight': {
    name: 'TopoSvalbard Official (toposvalbard.npolar.no)',
    description:
      'Matched to Norsk Polarinstitutt TopoSvalbard basemap colors, NW terrain hillshade, stippled moraines, red Longyearbyen roads, dual contours, spot heights, and curved river/glacier labels.',
    ocean: '#BFE5FB',
    land: '#E6D8BE',
    landStroke: '#5BBBF5',
    glacierFill: '#F2FAFF',
    glacierStroke: '#7CC6F2',
    moraineFill: '#D9CDB8',
    moraineDot: '#7D6750',
    riverPlainFill: '#D8ECF8',
    riverLine: '#58B9F5',
    builtupFill: '#F4CBCB',
    runwayFill: '#D9B8B8',
    roadLine: '#E63B32',
    trailLine: '#6E6E6E',
    contourMinor: '#B09474',
    contourIndex: '#8F6B49',
    contourGlacierMinor: '#7CC6F2',
    contourGlacierIndex: '#3DA0DE',
    lakeFill: '#D4EFFC',
    lakeStroke: '#5BBBF5',
    cabinFill: '#2E2E2E',
    cabinStroke: '#1A1A1A',
    spotHeightDot: '#7A5C3E',
    textPrimary: '#1E1E1E',
    textSecondary: '#2B2B2B',
    textWater: '#1B82C9',
    textHalo: '#F6EFE2',
    textWaterHalo: '#F2FAFF',
    routeLine: '#C83232',
    hillshadeShadow: '#5E5446',
    hillshadeHighlight: '#FFFDF8',
    hillshadeAccent: '#7D715E',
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
    moraineDot: '#64748B',
    riverPlainFill: '#1B2D40',
    riverLine: '#38BDF8',
    builtupFill: '#5C3038',
    runwayFill: '#47363B',
    roadLine: '#F87171',
    trailLine: '#94A3B8',
    contourMinor: '#3A4A5E',
    contourIndex: '#5B738F',
    contourGlacierMinor: '#3B6E9C',
    contourGlacierIndex: '#60A5FA',
    lakeFill: '#0F2B46',
    lakeStroke: '#38BDF8',
    cabinFill: '#F97316',
    cabinStroke: '#091522',
    spotHeightDot: '#CBD5E1',
    textPrimary: '#F1F5F9',
    textSecondary: '#CBD5E1',
    textWater: '#7DD3FC',
    textHalo: '#091522',
    textWaterHalo: '#091522',
    routeLine: '#38BDF8',
    hillshadeShadow: '#020617',
    hillshadeHighlight: '#475569',
    hillshadeAccent: '#1E293B',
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
    moraineDot: '#78716C',
    riverPlainFill: '#D9E8F2',
    riverLine: '#2563EB',
    builtupFill: '#F5C2C2',
    runwayFill: '#D6B8B8',
    roadLine: '#DC2626',
    trailLine: '#78716C',
    contourMinor: '#B9AF90',
    contourIndex: '#857B5F',
    contourGlacierMinor: '#93C5FD',
    contourGlacierIndex: '#3B82F6',
    lakeFill: '#93C5FD',
    lakeStroke: '#2563EB',
    cabinFill: '#B91C1C',
    cabinStroke: '#FFFFFF',
    spotHeightDot: '#57534E',
    textPrimary: '#0F172A',
    textSecondary: '#1E293B',
    textWater: '#0369A1',
    textHalo: '#F8FAFC',
    textWaterHalo: '#E0F2FE',
    routeLine: '#0F766E',
    hillshadeShadow: '#57534E',
    hillshadeHighlight: '#FFFFFF',
    hillshadeAccent: '#78716C',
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

export function getDemPmtilesReleaseUrl(repo: RepoConfig): string {
  return `${getReleaseBaseUrl(repo)}/svalbard-dem.pmtiles`;
}

export function getSpriteReleaseUrl(repo: RepoConfig): string {
  return `${getReleaseBaseUrl(repo)}/sprite`;
}

/**
 * Generates the production-ready MapLibre GL `style.json` shipped in the
 * GitHub Release alongside `svalbard.pmtiles`, `svalbard-dem.pmtiles` (built
 * from Norsk Polarinstitutt NP_S0_DTM20), and the TopoSvalbard sprite sheet.
 */
export function buildProductionStyleJson(repo: RepoConfig, styleConfig: StyleConfig): StyleSpecification {
  const p = THEME_PALETTES[styleConfig.theme];
  const pmtilesUrl = getPmtilesReleaseUrl(repo);
  const demPmtilesUrl = getDemPmtilesReleaseUrl(repo);
  const spriteUrl = getSpriteReleaseUrl(repo);
  const rotationAlign = styleConfig.textRotationAlignment;
  const pitchAlign = styleConfig.textPitchAlignment;
  const isTopoOfficial = styleConfig.theme === 'arctic-daylight';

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
      minzoom: 8,
      paint: isTopoOfficial
        ? {
            'fill-pattern': 'toposvalbard-riverplain-pattern',
          }
        : {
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
        'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.45, 11, 1.0],
      },
    },
    {
      id: 'svalbard-moraines-fill',
      type: 'fill',
      source: 'svalbard',
      'source-layer': 'moraines',
      minzoom: 8,
      paint: isTopoOfficial
        ? {
            'fill-pattern': 'toposvalbard-moraine-pattern',
          }
        : {
            'fill-color': p.moraineFill,
            'fill-opacity': 0.75,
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
          ['coalesce', ['get', 'OBJTYPE'], ['get', 'objtype'], ['get', 'KAT'], ['get', 'kat'], ''],
          ['Rullebane', 'KaiBrygge'],
          p.runwayFill,
          p.builtupFill,
        ],
      },
    },
  ];

  // TopoSvalbard NW-illuminated terrain hillshade (sits above land/glaciers/moraines and below contours/water/labels)
  if (styleConfig.showHillshade) {
    productionLayers.push({
      id: 'svalbard-hillshade',
      type: 'hillshade',
      source: 'svalbard-dem',
      paint: {
        'hillshade-illumination-direction': 315,
        'hillshade-illumination-anchor': rotationAlign,
        'hillshade-exaggeration': styleConfig.hillshadeExaggeration,
        'hillshade-shadow-color': p.hillshadeShadow,
        'hillshade-highlight-color': p.hillshadeHighlight,
        'hillshade-accent-color': p.hillshadeAccent,
      },
    });
  }

  productionLayers.push(
    // TopoSvalbard dual-color contours: warm brown on land, sky blue on glaciers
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
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.7, 12, 1.25],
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
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.7, 12, 1.25],
      },
    }
  );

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
        'symbol-spacing': 320,
        'text-field': [
          'to-string',
          ['coalesce', ['get', 'HOEYDE'], ['get', 'hoyde'], ['get', 'HOYDE'], ''],
        ],
        'text-font': ['Noto Sans Regular'],
        'text-size': 9.5,
        'text-keep-upright': true,
      },
      paint: {
        'text-color': ['case', isIceContourExpr, p.contourGlacierIndex, p.contourIndex],
        'text-halo-color': ['case', isIceContourExpr, p.glacierFill, p.land],
        'text-halo-width': 1.4,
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
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.65, 13, 1.15],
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
        'line-width': 0.8,
      },
    },
    {
      id: 'svalbard-coastline',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'land',
      paint: {
        'line-color': p.landStroke,
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.75, 11, 1.25],
      },
    },
    // TopoSvalbard red roads + dark gray tracks/powerlines/cableways (S100_TekniskSituasjon_l)
    {
      id: 'svalbard-roads-line',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'roads',
      minzoom: 8,
      paint: {
        'line-color': [
          'match',
          ['coalesce', ['get', 'OBJTYPE'], ['get', 'objtype'], ''],
          [
            'Sti',
            'Scooterløype',
            'NP_VegrestKjørespor',
            'Kraftledning',
            'LuftledningHSP',
            'Taubane',
            'Gondolbane',
            'Rørgate',
            'KaiBryggeKant',
          ],
          p.trailLine,
          p.roadLine,
        ],
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.85, 13, 1.6],
      },
    },
    // Peak spot height dots + numeric elevations (S100_Høydepunkt_p: 456, 514, 794, 1051...)
    {
      id: 'svalbard-spot-heights-dot',
      type: 'circle',
      source: 'svalbard',
      'source-layer': 'spot_heights',
      minzoom: 10,
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 1.4, 13, 2.2],
        'circle-color': p.spotHeightDot,
        'circle-stroke-color': p.textHalo,
        'circle-stroke-width': 0.6,
      },
    },
    {
      id: 'svalbard-spot-heights-label',
      type: 'symbol',
      source: 'svalbard',
      'source-layer': 'spot_heights',
      minzoom: 10,
      layout: {
        'text-field': [
          'to-string',
          ['coalesce', ['get', 'HOEYDE'], ['get', 'hoyde'], ['get', 'HOYDE'], ''],
        ],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 10, 9, 13, 10.5],
        'text-anchor': 'bottom-left',
        'text-offset': [0.35, -0.15],
        'text-rotation-alignment': rotationAlign,
        'text-pitch-alignment': pitchAlign,
        'text-padding': 1,
      },
      paint: {
        'text-color': p.textSecondary,
        'text-halo-color': p.textHalo,
        'text-halo-width': 1.2,
      },
    },
    // Official TopoSvalbard non-building technical markers (ruins, tanks, beacons, helipads, mines/masts)
    {
      id: 'svalbard-tech-symbols',
      type: 'symbol',
      source: 'svalbard',
      'source-layer': 'cabins',
      minzoom: 9,
      filter: [
        'match',
        ['coalesce', ['get', 'ARC'], ['get', 'arc'], 'Bygning'],
        ['Bygning', 'SambandHytte', 'Skole', 'Flyterminal', 'Kirke', 'Sykehus', ''],
        false,
        true,
      ],
      layout: {
        'icon-image': [
          'match',
          ['coalesce', ['get', 'ARC'], ['get', 'arc'], ''],
          'Ruin',
          'toposvalbard-ruin',
          'Tank',
          'toposvalbard-tank',
          ['Navigasjonslys', 'Båke', 'LanterneNedlagt'],
          'toposvalbard-beacon',
          'Helikopterlandingsplass',
          'toposvalbard-helipad',
          'toposvalbard-tech-x',
        ],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 9, 0.55, 13, 0.9],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-rotation-alignment': rotationAlign,
      },
    },
    // Official TopoSvalbard solid dark square buildings & cabins (all 841 S100_TekniskSituasjon_p buildings)
    {
      id: 'svalbard-cabins-symbol',
      type: 'symbol',
      source: 'svalbard',
      'source-layer': 'cabins',
      minzoom: 7,
      filter: [
        'match',
        ['coalesce', ['get', 'ARC'], ['get', 'arc'], 'Bygning'],
        ['Bygning', 'SambandHytte', 'Skole', 'Flyterminal', 'Kirke', 'Sykehus', ''],
        true,
        false,
      ],
      layout: {
        'icon-image': 'toposvalbard-cabin',
        'icon-size': ['interpolate', ['linear'], ['zoom'], 7, 0.52, 10, 0.78, 13, 1.05],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-rotation-alignment': rotationAlign,
      },
    },
    // Curved line labels from S100_Stedsnavn_l: rivers (Longyearelva, Endalselva), glaciers (Longyearbreen, Larsbreen), valleys (Endalen)
    {
      id: 'svalbard-place-lines',
      type: 'symbol',
      source: 'svalbard',
      'source-layer': 'place_lines',
      minzoom: 7,
      filter: [
        '<=',
        ['to-number', ['coalesce', ['get', 'prioritet'], 4]],
        styleConfig.maxPriorityLevel,
      ],
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 300,
        'text-field': ['get', 'skrivemaate'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 7, 9.5, 10, 11.5, 13, 13],
        'text-keep-upright': true,
        'text-max-angle': 38,
        'text-padding': 2,
        'symbol-sort-key': ['to-number', ['coalesce', ['get', 'prioritet'], 4]],
      },
      paint: {
        'text-color': ['case', isWaterOrGlacierLabelExpr, p.textWater, p.textSecondary],
        'text-halo-color': ['case', isWaterOrGlacierLabelExpr, p.textWaterHalo, p.textHalo],
        'text-halo-width': 1.3,
      },
    },
    // Major islands, settlements & regional place names (prioritet 1-2)
    {
      id: 'svalbard-places-major',
      type: 'symbol',
      source: 'svalbard',
      'source-layer': 'places',
      minzoom: 4,
      filter: [
        '<=',
        ['to-number', ['coalesce', ['get', 'prioritet'], 4]],
        Math.min(2, styleConfig.maxPriorityLevel),
      ],
      layout: {
        'text-field': ['get', 'skrivemaate'],
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10.5, 8, 13, 12, 14.5],
        'text-rotation-alignment': rotationAlign,
        'text-pitch-alignment': pitchAlign,
        'text-anchor': 'center',
        'text-padding': 3,
        'symbol-sort-key': ['to-number', ['coalesce', ['get', 'prioritet'], 4]],
      },
      paint: {
        'text-color': ['case', isWaterOrGlacierLabelExpr, p.textWater, p.textPrimary],
        'text-halo-color': ['case', isWaterOrGlacierLabelExpr, p.textWaterHalo, p.textHalo],
        'text-halo-width': 1.4,
      },
    },
    // All mountains, peaks, ridges, passes, bays & local points (S100_Stedsnavn_p, prioritet 3-5)
    {
      id: 'svalbard-places-secondary',
      type: 'symbol',
      source: 'svalbard',
      'source-layer': 'places',
      minzoom: 7,
      filter: [
        'all',
        ['>', ['to-number', ['coalesce', ['get', 'prioritet'], 4]], 2],
        ['<=', ['to-number', ['coalesce', ['get', 'prioritet'], 4]], styleConfig.maxPriorityLevel],
      ],
      layout: {
        'text-field': ['get', 'skrivemaate'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 7, 9.5, 10, 11.5, 13, 13],
        'text-rotation-alignment': rotationAlign,
        'text-pitch-alignment': pitchAlign,
        'text-anchor': 'center',
        'text-padding': 2,
        'symbol-sort-key': ['to-number', ['coalesce', ['get', 'prioritet'], 4]],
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
      'svalbard:source': 'Norsk Polarinstitutt NP_S100_SHP, NP_S0_Stedsnavn_FileGDB & NP_S0_DTM20 (CC BY 4.0)',
      'svalbard:palette_reference': 'https://toposvalbard.npolar.no',
      'svalbard:crs_input': 'EPSG:25833',
      'svalbard:crs_output': 'EPSG:4326',
      'svalbard:course_up_ready': rotationAlign === 'viewport',
    },
    center: [15.635, 78.21],
    zoom: 11,
    sprite: spriteUrl,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      svalbard: {
        type: 'vector',
        url: `pmtiles://${pmtilesUrl}`,
        attribution: '© Norsk Polarinstitutt (NP_S100_SHP & NP_S0_Stedsnavn_FileGDB, CC BY 4.0)',
      },
      ...(styleConfig.showHillshade
        ? {
            'svalbard-dem': {
              type: 'raster-dem' as const,
              url: `pmtiles://${demPmtilesUrl}`,
              encoding: 'terrarium' as const,
              tileSize: 256,
              attribution: '© Norsk Polarinstitutt (NP_S0_DTM20, CC BY 4.0)',
            },
          }
        : {}),
    },
    layers: productionLayers,
  };
}

/**
 * Builds the live interactive MapLibre style for both the built-in Svalbard
 * preview AND any live published `svalbard.pmtiles` + `svalbard-dem.pmtiles` URLs.
 */
export function buildInteractivePreviewStyle(
  styleConfig: StyleConfig,
  visibility: LayerVisibility,
  options: {
    customPmtilesUrl?: string | null;
    customDemPmtilesUrl?: string | null;
    useNativeGlyphs: boolean;
    routeGeoJson: GeoJsonFeatureCollection;
    vesselGeoJson: GeoJsonFeatureCollection;
  }
): StyleSpecification {
  const p = THEME_PALETTES[styleConfig.theme];
  const rotationAlign = styleConfig.textRotationAlignment;
  const pitchAlign = styleConfig.textPitchAlignment;
  const isPmtiles = Boolean(options.customPmtilesUrl);
  const isTopoOfficial = styleConfig.theme === 'arctic-daylight';

  const demSource = options.customDemPmtilesUrl
    ? {
        type: 'raster-dem' as const,
        url: options.customDemPmtilesUrl.startsWith('pmtiles://')
          ? options.customDemPmtilesUrl
          : `pmtiles://${options.customDemPmtilesUrl}`,
        encoding: 'terrarium' as const,
        tileSize: 256,
        attribution: '© Norsk Polarinstitutt (NP_S0_DTM20 PMTiles)',
      }
    : {
        type: 'raster-dem' as const,
        tiles: [SVALBARD_DEM_TILES_URL],
        encoding: 'terrarium' as const,
        tileSize: 256,
        minzoom: 0,
        maxzoom: 14,
        attribution: 'Preview DEM (Production Release uses NP_S0_DTM20)',
      };

  const sources: StyleSpecification['sources'] = isPmtiles
    ? {
        svalbard: {
          type: 'vector',
          url: options.customPmtilesUrl!.startsWith('pmtiles://')
            ? options.customPmtilesUrl!
            : `pmtiles://${options.customPmtilesUrl!}`,
          attribution: '© Norsk Polarinstitutt (Live PMTiles Archive)',
        },
        'svalbard-dem': demSource,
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
        'svalbard-dem': demSource,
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
  ];

  // Full S100 terrain layers when rendering a live PMTiles archive
  if (isPmtiles) {
    layers.push({
      id: 'svalbard-river-plains-fill',
      type: 'fill',
      ...src('river_plains'),
      minzoom: 8,
      layout: { visibility: vis(visibility.lakes) },
      paint: isTopoOfficial
        ? { 'fill-pattern': 'toposvalbard-riverplain-pattern' }
        : { 'fill-color': p.riverPlainFill },
    });
  }

  layers.push(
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
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.55, 11, 1.1],
      },
    }
  );

  if (isPmtiles) {
    layers.push(
      {
        id: 'svalbard-moraines-fill',
        type: 'fill',
        ...src('moraines'),
        minzoom: 8,
        layout: { visibility: vis(visibility.glaciers) },
        paint: isTopoOfficial
          ? { 'fill-pattern': 'toposvalbard-moraine-pattern' }
          : { 'fill-color': p.moraineFill, 'fill-opacity': 0.75 },
      },
      {
        id: 'svalbard-builtup-fill',
        type: 'fill',
        ...src('builtup'),
        minzoom: 8,
        layout: { visibility: vis(visibility.land) },
        paint: {
          'fill-color': [
            'match',
            ['coalesce', ['get', 'OBJTYPE'], ['get', 'objtype'], ['get', 'KAT'], ['get', 'kat'], ''],
            ['Rullebane', 'KaiBrygge'],
            p.runwayFill,
            p.builtupFill,
          ],
        },
      }
    );
  }

  // Terrain hillshade sits cleanly above land/glaciers/moraines/builtup and below contours/water/roads/labels
  layers.push({
    id: 'svalbard-hillshade',
    type: 'hillshade',
    source: 'svalbard-dem',
    layout: {
      visibility: vis(visibility.hillshade && styleConfig.showHillshade),
    },
    paint: {
      'hillshade-illumination-direction': 315,
      'hillshade-illumination-anchor': rotationAlign,
      'hillshade-exaggeration': styleConfig.hillshadeExaggeration,
      'hillshade-shadow-color': p.hillshadeShadow,
      'hillshade-highlight-color': p.hillshadeHighlight,
      'hillshade-accent-color': p.hillshadeAccent,
    },
  });

  layers.push({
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
  });

  if (isPmtiles) {
    layers.push({
      id: 'svalbard-rivers-line',
      type: 'line',
      ...src('rivers'),
      minzoom: 8,
      layout: { visibility: vis(visibility.lakes) },
      paint: {
        'line-color': p.riverLine,
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.65, 13, 1.15],
      },
    });
  }

  layers.push(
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
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.85, 11, 1.35],
      },
    }
  );

  if (isPmtiles) {
    layers.push(
      {
        id: 'svalbard-roads-line',
        type: 'line',
        ...src('roads'),
        minzoom: 8,
        layout: { visibility: vis(visibility.cabins) },
        paint: {
          'line-color': [
            'match',
            ['coalesce', ['get', 'OBJTYPE'], ['get', 'objtype'], ''],
            [
              'Sti',
              'Scooterløype',
              'NP_VegrestKjørespor',
              'Kraftledning',
              'LuftledningHSP',
              'Taubane',
              'Gondolbane',
              'Rørgate',
              'KaiBryggeKant',
            ],
            p.trailLine,
            p.roadLine,
          ],
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.85, 13, 1.6],
        },
      },
      {
        id: 'svalbard-spot-heights-dot',
        type: 'circle',
        ...src('spot_heights'),
        minzoom: 10,
        layout: { visibility: vis(visibility.contours) },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 1.4, 13, 2.2],
          'circle-color': p.spotHeightDot,
          'circle-stroke-color': p.textHalo,
          'circle-stroke-width': 0.6,
        },
      }
    );
  }

  layers.push(
    {
      id: 'expedition-route-line',
      type: 'line',
      source: 'expeditionRoute',
      paint: {
        'line-color': p.routeLine,
        'line-width': 2.2,
        'line-dasharray': [2, 1.5],
        'line-opacity': isPmtiles ? 0.5 : 0.85,
      },
    },
    ...(isPmtiles
      ? [
          {
            id: 'svalbard-tech-symbols',
            type: 'symbol' as const,
            ...src('cabins'),
            minzoom: 9,
            filter: [
              'match',
              ['coalesce', ['get', 'ARC'], ['get', 'arc'], 'Bygning'],
              ['Bygning', 'SambandHytte', 'Skole', 'Flyterminal', 'Kirke', 'Sykehus', ''],
              false,
              true,
            ] as FilterSpecification,
            layout: {
              visibility: vis(visibility.cabins),
              'icon-image': [
                'match',
                ['coalesce', ['get', 'ARC'], ['get', 'arc'], ''],
                'Ruin',
                'toposvalbard-ruin',
                'Tank',
                'toposvalbard-tank',
                ['Navigasjonslys', 'Båke', 'LanterneNedlagt'],
                'toposvalbard-beacon',
                'Helikopterlandingsplass',
                'toposvalbard-helipad',
                'toposvalbard-tech-x',
              ] as ExpressionSpecification,
              'icon-size': ['interpolate', ['linear'], ['zoom'], 9, 0.55, 13, 0.9] as ExpressionSpecification,
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
              'icon-rotation-alignment': rotationAlign,
            },
          },
        ]
      : []),
    {
      id: 'svalbard-cabins-points',
      type: 'symbol',
      ...src('cabins'),
      minzoom: isPmtiles ? 7 : 4,
      ...(isPmtiles
        ? {
            filter: [
              'match',
              ['coalesce', ['get', 'ARC'], ['get', 'arc'], 'Bygning'],
              ['Bygning', 'SambandHytte', 'Skole', 'Flyterminal', 'Kirke', 'Sykehus', ''],
              true,
              false,
            ] as FilterSpecification,
          }
        : {}),
      layout: {
        visibility: vis(visibility.cabins),
        'icon-image': 'toposvalbard-cabin',
        'icon-size': ['interpolate', ['linear'], ['zoom'], 5, 0.55, 10, 0.8, 13, 1.05],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-rotation-alignment': rotationAlign,
      },
    },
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
    }
  );

  // Add native WebGL MapLibre symbol layers when glyphs endpoint is reachable
  if (options.useNativeGlyphs) {
    if (styleConfig.showContourLabels) {
      layers.push({
        id: 'svalbard-contours-labels',
        type: 'symbol',
        ...src('contours'),
        minzoom: isPmtiles ? 10 : 5,
        filter: isIndexContourExpr,
        layout: {
          visibility: vis(visibility.contours),
          'symbol-placement': 'line',
          'symbol-spacing': 320,
          'text-field': [
            'to-string',
            ['coalesce', ['get', 'HOEYDE'], ['get', 'hoyde'], ''],
          ],
          'text-font': ['Noto Sans Regular'],
          'text-size': 9.5,
          'text-keep-upright': true,
        },
        paint: {
          'text-color': ['case', isIceContourExpr, p.contourGlacierIndex, p.contourIndex],
          'text-halo-color': ['case', isIceContourExpr, p.glacierFill, p.land],
          'text-halo-width': 1.3,
        },
      });
    }

    if (isPmtiles) {
      layers.push(
        {
          id: 'svalbard-spot-heights-label',
          type: 'symbol',
          ...src('spot_heights'),
          minzoom: 10,
          layout: {
            visibility: vis(visibility.contours),
            'text-field': [
              'to-string',
              ['coalesce', ['get', 'HOEYDE'], ['get', 'hoyde'], ''],
            ],
            'text-font': ['Noto Sans Regular'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 10, 9, 13, 10.5],
            'text-anchor': 'bottom-left',
            'text-offset': [0.35, -0.15],
            'text-rotation-alignment': rotationAlign,
            'text-pitch-alignment': pitchAlign,
            'text-padding': 1,
          },
          paint: {
            'text-color': p.textSecondary,
            'text-halo-color': p.textHalo,
            'text-halo-width': 1.2,
          },
        },
        {
          id: 'svalbard-place-lines',
          type: 'symbol',
          ...src('place_lines'),
          minzoom: 7,
          filter: [
            '<=',
            ['to-number', ['coalesce', ['get', 'prioritet'], 4]],
            styleConfig.maxPriorityLevel,
          ],
          layout: {
            visibility: vis(visibility.places),
            'symbol-placement': 'line',
            'symbol-spacing': 300,
            'text-field': ['get', 'skrivemaate'],
            'text-font': ['Noto Sans Regular'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 7, 9.5, 10, 11.5, 13, 13],
            'text-keep-upright': true,
            'text-max-angle': 38,
            'text-padding': 2,
          },
          paint: {
            'text-color': ['case', isWaterOrGlacierLabelExpr, p.textWater, p.textSecondary],
            'text-halo-color': ['case', isWaterOrGlacierLabelExpr, p.textWaterHalo, p.textHalo],
            'text-halo-width': 1.3,
          },
        }
      );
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
          'text-padding': 3,
        },
        filter: [
          '<=',
          ['to-number', ['coalesce', ['get', 'prioritet'], 4]],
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
          'text-size': ['interpolate', ['linear'], ['zoom'], 6, 9.5, 10, 11.5, 13, 13],
          'text-rotation-alignment': rotationAlign,
          'text-pitch-alignment': pitchAlign,
          'text-anchor': 'center',
          'text-padding': 2,
        },
        filter: [
          'all',
          ['>', ['to-number', ['coalesce', ['get', 'prioritet'], 4]], 2],
          ['<=', ['to-number', ['coalesce', ['get', 'prioritet'], 4]], styleConfig.maxPriorityLevel],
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
