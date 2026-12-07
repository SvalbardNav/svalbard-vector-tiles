import type {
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
  contourMinor: string;
  contourIndex: string;
  lakeFill: string;
  lakeStroke: string;
  cabinFill: string;
  cabinStroke: string;
  textPrimary: string;
  textSecondary: string;
  textHalo: string;
  routeLine: string;
}

export const THEME_PALETTES: Record<StyleTheme, ThemePalette> = {
  'arctic-daylight': {
    name: 'Arctic Daylight (TopoSvalbard)',
    description: 'High-contrast glacial white, muted tundra stone, and crisp fjord blue inspired by Norsk Polarinstitutt S100.',
    ocean: '#D5E6F2',
    land: '#F4F1EA',
    landStroke: '#648399',
    glacierFill: '#FFFFFF',
    glacierStroke: '#7CC0E6',
    contourMinor: '#C2B8A3',
    contourIndex: '#998C73',
    lakeFill: '#A8D5EE',
    lakeStroke: '#4D8BB5',
    cabinFill: '#C2410C',
    cabinStroke: '#FFFFFF',
    textPrimary: '#0F172A',
    textSecondary: '#334155',
    textHalo: '#FFFFFF',
    routeLine: '#1D4ED8',
  },
  'polar-night': {
    name: 'Polar Night (Cockpit Dark)',
    description: 'Low-glare dark obsidian chart tuned for nocturnal vessel bridges, snowmobiles, and winter polar navigation.',
    ocean: '#091522',
    land: '#182230',
    landStroke: '#385673',
    glacierFill: '#243B53',
    glacierStroke: '#60A5FA',
    contourMinor: '#2D3C4E',
    contourIndex: '#475E78',
    lakeFill: '#0F2B46',
    lakeStroke: '#38BDF8',
    cabinFill: '#F97316',
    cabinStroke: '#091522',
    textPrimary: '#F1F5F9',
    textSecondary: '#CBD5E1',
    textHalo: '#091522',
    routeLine: '#38BDF8',
  },
  'nautical-chart': {
    name: 'Hydrographic Chart (S-57)',
    description: 'Maritime plotter palette emphasizing coastline contrast, fjord channels, and sheltered cabins.',
    ocean: '#CFE8F3',
    land: '#ECE6CE',
    landStroke: '#334155',
    glacierFill: '#F5FAFD',
    glacierStroke: '#3B82F6',
    contourMinor: '#B9AF90',
    contourIndex: '#857B5F',
    lakeFill: '#93C5FD',
    lakeStroke: '#2563EB',
    cabinFill: '#B91C1C',
    cabinStroke: '#FFFFFF',
    textPrimary: '#0F172A',
    textSecondary: '#1E293B',
    textHalo: '#F8FAFC',
    routeLine: '#0F766E',
  },
};

export function getPmtilesReleaseUrl(repo: RepoConfig): string {
  const owner = repo.githubOwner.trim() || 'your-username';
  const name = repo.repoName.trim() || 'svalbard-vector-tiles';
  if (repo.releaseTag.trim() && repo.releaseTag.trim() !== 'latest') {
    return `https://github.com/${owner}/${name}/releases/download/${repo.releaseTag.trim()}/svalbard.pmtiles`;
  }
  return `https://github.com/${owner}/${name}/releases/latest/download/svalbard.pmtiles`;
}

/**
 * Generates the production-ready MapLibre GL `style.json` shipped in the
 * GitHub Release alongside `svalbard.pmtiles`.
 * Configured with `text-rotation-alignment: "viewport"` and `text-pitch-alignment: "viewport"`
 * so labels stay upright in Course-Up navigation mode.
 */
export function buildProductionStyleJson(repo: RepoConfig, styleConfig: StyleConfig): StyleSpecification {
  const p = THEME_PALETTES[styleConfig.theme];
  const pmtilesUrl = getPmtilesReleaseUrl(repo);
  const rotationAlign = styleConfig.textRotationAlignment;
  const pitchAlign = styleConfig.textPitchAlignment;

  const contourIndexFilter: FilterSpecification = [
    '==',
    ['%', ['to-number', ['coalesce', ['get', 'hoyde'], ['get', 'HOYDE'], 0]], 250],
    0,
  ];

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
      id: 'svalbard-glaciers-fill',
      type: 'fill',
      source: 'svalbard',
      'source-layer': 'glaciers',
      paint: {
        'fill-color': p.glacierFill,
        'fill-opacity': 0.92,
      },
    },
    {
      id: 'svalbard-glaciers-outline',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'glaciers',
      paint: {
        'line-color': p.glacierStroke,
        'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 11, 1.4],
      },
    },
    {
      id: 'svalbard-contours-minor',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'contours',
      minzoom: 9,
      paint: {
        'line-color': p.contourMinor,
        'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.4, 13, 0.9],
        'line-opacity': 0.72,
      },
    },
    {
      id: 'svalbard-contours-index',
      type: 'line',
      source: 'svalbard',
      'source-layer': 'contours',
      minzoom: 6,
      filter: contourIndexFilter,
      paint: {
        'line-color': p.contourIndex,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.6, 12, 1.5],
        'line-opacity': 0.85,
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
      filter: contourIndexFilter,
      layout: {
        'symbol-placement': 'line',
        'text-field': ['concat', ['to-string', ['coalesce', ['get', 'hoyde'], ['get', 'HOYDE'], '']], ' m'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 10,
        'text-rotation-alignment': rotationAlign,
        'text-pitch-alignment': pitchAlign,
      },
      paint: {
        'text-color': p.contourIndex,
        'text-halo-color': p.textHalo,
        'text-halo-width': 1.2,
      },
    });
  }

  productionLayers.push(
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
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.7, 10, 1.6],
      },
    },
    {
      id: 'svalbard-cabins-points',
      type: 'circle',
      source: 'svalbard',
      'source-layer': 'cabins',
      minzoom: 7,
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 7, 3, 12, 6],
        'circle-color': p.cabinFill,
        'circle-stroke-color': p.cabinStroke,
        'circle-stroke-width': 1.5,
      },
    },
    {
      id: 'svalbard-places-major',
      type: 'symbol',
      source: 'svalbard',
      'source-layer': 'places',
      minzoom: 4,
      filter: ['<=', ['to-number', ['coalesce', ['get', 'prioritet'], 5]], Math.min(2, styleConfig.maxPriorityLevel)],
      layout: {
        'text-field': ['get', 'skrivemaate'],
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 8, 14, 12, 16],
        'text-rotation-alignment': rotationAlign,
        'text-pitch-alignment': pitchAlign,
        'text-anchor': 'center',
        'text-padding': 4,
        'symbol-sort-key': ['to-number', ['coalesce', ['get', 'prioritet'], 5]],
      },
      paint: {
        'text-color': p.textPrimary,
        'text-halo-color': p.textHalo,
        'text-halo-width': 1.8,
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
        'text-size': ['interpolate', ['linear'], ['zoom'], 6, 10, 10, 12.5, 14, 14],
        'text-rotation-alignment': rotationAlign,
        'text-pitch-alignment': pitchAlign,
        'text-anchor': 'top',
        'text-offset': [0, 0.4],
        'text-padding': 3,
        'symbol-sort-key': ['to-number', ['coalesce', ['get', 'prioritet'], 5]],
      },
      paint: {
        'text-color': p.textSecondary,
        'text-halo-color': p.textHalo,
        'text-halo-width': 1.4,
      },
    }
  );

  return {
    version: 8,
    name: 'Svalbard Vector Topographic (Norsk Polarinstitutt S100 + S0)',
    metadata: {
      'svalbard:source': 'Norsk Polarinstitutt NP_S100_Kartdata & NP_S0_Stedsnavn (CC BY 4.0)',
      'svalbard:crs_input': 'EPSG:25833',
      'svalbard:crs_output': 'EPSG:4326',
      'svalbard:course_up_ready': rotationAlign === 'viewport',
    },
    center: [16.0, 78.45],
    zoom: 6,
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
 * Supports both the embedded Svalbard GeoJSON dataset AND an optional live
 * external `svalbard.pmtiles` URL via MapLibre + PMTiles protocol.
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

  const layers: StyleSpecification['layers'] = [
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
        'fill-opacity': 0.94,
      },
    },
    {
      id: 'svalbard-glaciers-outline',
      type: 'line',
      ...src('glaciers'),
      layout: { visibility: vis(visibility.glaciers) },
      paint: {
        'line-color': p.glacierStroke,
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.7, 10, 1.8],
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
          ['==', ['%', ['to-number', ['coalesce', ['get', 'hoyde'], 0]], 500], 0],
          p.contourIndex,
          p.contourMinor,
        ],
        'line-width': [
          'case',
          ['==', ['%', ['to-number', ['coalesce', ['get', 'hoyde'], 0]], 500], 0],
          1.35,
          0.75,
        ],
        'line-opacity': 0.85,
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
        'line-width': 1,
      },
    },
    {
      id: 'svalbard-coastline',
      type: 'line',
      ...src('land'),
      layout: { visibility: vis(visibility.land) },
      paint: {
        'line-color': p.landStroke,
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.0, 10, 2.0],
      },
    },
    {
      id: 'expedition-route-line',
      type: 'line',
      source: 'expeditionRoute',
      paint: {
        'line-color': p.routeLine,
        'line-width': 2.5,
        'line-dasharray': [2, 1.5],
        'line-opacity': 0.85,
      },
    },
    {
      id: 'svalbard-cabins-points',
      type: 'circle',
      ...src('cabins'),
      layout: { visibility: vis(visibility.cabins) },
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 3.5, 10, 6],
        'circle-color': p.cabinFill,
        'circle-stroke-color': p.cabinStroke,
        'circle-stroke-width': 1.75,
      },
    },
    {
      id: 'svalbard-places-dots',
      type: 'circle',
      ...src('places'),
      layout: { visibility: vis(visibility.places) },
      filter: ['<=', ['to-number', ['coalesce', ['get', 'prioritet'], 5]], styleConfig.maxPriorityLevel],
      paint: {
        'circle-radius': [
          'match',
          ['to-number', ['coalesce', ['get', 'prioritet'], 5]],
          1,
          3.5,
          2,
          2.8,
          2,
        ],
        'circle-color': p.textPrimary,
        'circle-opacity': 0.45,
      },
    },
    {
      id: 'expedition-vessel-halo',
      type: 'circle',
      source: 'expeditionVessel',
      paint: {
        'circle-radius': 11,
        'circle-color': p.routeLine,
        'circle-opacity': 0.22,
      },
    },
    {
      id: 'expedition-vessel-marker',
      type: 'circle',
      source: 'expeditionVessel',
      paint: {
        'circle-radius': 5.5,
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
          'text-field': ['concat', ['to-string', ['coalesce', ['get', 'hoyde'], '']], ' m'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 10,
          'text-rotation-alignment': rotationAlign,
          'text-pitch-alignment': pitchAlign,
        },
        paint: {
          'text-color': p.contourIndex,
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
          'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 8, 13.5, 11, 15],
          'text-rotation-alignment': rotationAlign,
          'text-pitch-alignment': pitchAlign,
          'text-anchor': 'bottom',
          'text-offset': [0, -0.4],
          'text-padding': 4,
        },
        filter: [
          '<=',
          ['to-number', ['coalesce', ['get', 'prioritet'], 5]],
          Math.min(2, styleConfig.maxPriorityLevel),
        ],
        paint: {
          'text-color': p.textPrimary,
          'text-halo-color': p.textHalo,
          'text-halo-width': 1.8,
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
          'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 9, 12, 12, 13.5],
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
          'text-color': p.textSecondary,
          'text-halo-color': p.textHalo,
          'text-halo-width': 1.4,
        },
      }
    );
  }

  return {
    version: 8,
    name: 'Svalbard Vector Preview',
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources,
    layers,
  };
}
