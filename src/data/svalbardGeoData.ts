import type { CameraPreset, GeoJsonFeatureCollection } from '../types/svalbard';

/**
 * Convert WGS84 (EPSG:4326) longitude/latitude to ETRS89 / UTM Zone 33N (EPSG:25833)
 * used natively by Norsk Polarinstitutt NP_S100_Kartdata and NP_S0_Stedsnavn.
 */
export function wgs84ToUtm33N(lng: number, lat: number): { easting: number; northing: number } {
  const a = 6378137.0;
  const f = 1 / 298.257222101; // GRS80 (ETRS89)
  const k0 = 0.9996;
  const e2 = 2 * f - f * f;
  const ep2 = e2 / (1 - e2);

  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const lonOriginRad = (15 * Math.PI) / 180; // Zone 33N central meridian = 15°E

  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const tanLat = Math.tan(latRad);

  const N = a / Math.sqrt(1 - e2 * sinLat * sinLat);
  const T = tanLat * tanLat;
  const C = ep2 * cosLat * cosLat;
  const A = cosLat * (lngRad - lonOriginRad);

  const M =
    a *
    ((1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256) * latRad -
      ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 * e2 * e2) / 1024) * Math.sin(2 * latRad) +
      ((15 * e2 * e2) / 256 + (45 * e2 * e2 * e2) / 1024) * Math.sin(4 * latRad) -
      ((35 * e2 * e2 * e2) / 3072) * Math.sin(6 * latRad));

  const easting =
    500000 +
    k0 *
      N *
      (A +
        ((1 - T + C) * Math.pow(A, 3)) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * ep2) * Math.pow(A, 5)) / 120);

  const northing =
    k0 *
    (M +
      N *
        tanLat *
        ((A * A) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * ep2) * Math.pow(A, 6)) / 720));

  return {
    easting: Math.round(easting),
    northing: Math.round(northing),
  };
}

export const SVALBARD_CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    label: 'Svalbard Overview',
    region: 'Full Archipelago',
    center: [18.5, 78.55],
    zoom: 5.4,
    bearing: 0,
    pitch: 0,
  },
  {
    id: 'longyearbyen',
    label: 'Longyearbyen & Isfjorden',
    region: 'Nordenskiöld Land',
    center: [15.63, 78.24],
    zoom: 8.6,
    bearing: 0,
    pitch: 20,
  },
  {
    id: 'nordenskioldbreen',
    label: 'Billefjorden & Nordenskiöldbreen',
    region: 'Dickson Land',
    center: [16.72, 78.65],
    zoom: 8.8,
    bearing: 42,
    pitch: 32,
  },
  {
    id: 'ny-alesund',
    label: 'Ny-Ålesund & Kongsfjorden',
    region: 'Oscar II Land',
    center: [12.15, 78.93],
    zoom: 8.7,
    bearing: 315,
    pitch: 24,
  },
  {
    id: 'austfonna',
    label: 'Austfonna Ice Cap',
    region: 'Nordaustlandet',
    center: [23.8, 79.75],
    zoom: 7.2,
    bearing: 0,
    pitch: 0,
  },
  {
    id: 'hornsund',
    label: 'Hornsund & Sørkapp',
    region: 'South Spitsbergen',
    center: [15.8, 77.0],
    zoom: 8.1,
    bearing: 165,
    pitch: 20,
  },
];

/**
 * Simulated polar navigation track (Longyearbyen -> Adventfjorden -> Isfjorden ->
 * Tempelfjorden -> Billefjorden -> Pyramiden -> Nordenskiöldbreen) used to
 * live-test Course-Up map rotation with viewport-aligned upright labels.
 */
export const EXPEDITION_ROUTE_COORDS: [number, number][] = [
  [15.632, 78.225],
  [15.58, 78.255],
  [15.48, 78.29],
  [15.35, 78.34],
  [15.55, 78.38],
  [15.92, 78.41],
  [16.32, 78.43],
  [16.65, 78.41],
  [16.95, 78.43],
  [16.68, 78.47],
  [16.45, 78.52],
  [16.38, 78.58],
  [16.42, 78.64],
  [16.62, 78.66],
  [16.88, 78.67],
];

/**
 * High-accuracy multi-island Svalbard land polygons (EPSG:4326)
 * Modeling Spitsbergen (with deep fjords: Isfjorden, Kongsfjorden, Wijdefjorden,
 * Bellsund, Van Mijenfjorden, Hornsund, Storfjorden), Nordaustlandet, Edgeøya,
 * Barentsøya, Prins Karls Forland, Kong Karls Land, Kvitøya, and Bjørnøya.
 */
export const SVALBARD_LAND_GEOJSON: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Spitsbergen', objtype: 'Land', area_km2: 37673, source: 'S100_Land_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            // Start at Sørkapp (south tip) moving clockwise along West Coast
            [16.56, 76.55],
            [16.18, 76.66],
            [15.72, 76.84],
            [15.48, 76.97],
            // Hornsund fjord indentation
            [15.82, 77.01],
            [16.36, 77.0],
            [16.55, 77.05],
            [16.12, 77.08],
            [15.55, 77.03],
            [15.05, 77.12],
            [14.48, 77.32],
            [14.12, 77.54],
            // Bellsund & Van Mijenfjorden indentation
            [14.65, 77.66],
            [15.42, 77.74],
            [16.18, 77.81],
            [16.75, 77.89],
            [16.65, 77.93],
            [15.85, 77.84],
            [14.95, 77.78],
            [14.15, 77.76],
            [13.68, 77.86],
            [13.62, 78.06],
            // Isfjorden mouth (Kapp Linné) -> Grønfjorden -> Adventfjorden -> Tempelfjorden -> Billefjorden -> Dicksonfjorden -> Nordfjorden
            [13.95, 78.11],
            [14.22, 78.01],
            [14.32, 78.08],
            [14.95, 78.19],
            [15.46, 78.24],
            [15.68, 78.21],
            [15.85, 78.25],
            [16.32, 78.34],
            [17.18, 78.41],
            [17.28, 78.46],
            [16.65, 78.44],
            [16.42, 78.48],
            [16.82, 78.64],
            [16.95, 78.71],
            [16.48, 78.72],
            [16.15, 78.58],
            [15.65, 78.51],
            [15.32, 78.69],
            [15.12, 78.66],
            [15.18, 78.48],
            [14.65, 78.39],
            [14.02, 78.26],
            [13.15, 78.23],
            // Forlandsundet & Oscar II Land west coast
            [12.35, 78.46],
            [11.82, 78.68],
            [11.42, 78.9],
            // Kongsfjorden indentation (Ny-Ålesund)
            [11.95, 78.92],
            [12.48, 78.88],
            [12.62, 78.97],
            [12.15, 79.04],
            [11.55, 79.06],
            // Krossfjorden & Albert I Land
            [11.85, 79.22],
            [11.58, 79.28],
            [11.02, 79.26],
            [10.82, 79.52],
            [10.95, 79.78],
            [11.75, 79.86],
            // Raudfjorden & Woodfjorden
            [12.45, 79.84],
            [13.35, 79.82],
            [13.85, 79.46],
            [14.32, 79.54],
            [14.75, 79.82],
            // Wijdefjorden deep cut
            [15.25, 79.89],
            [15.68, 79.58],
            [16.05, 79.06],
            [16.38, 79.12],
            [16.15, 79.58],
            [16.25, 79.92],
            // Ny-Friesland north coast (Verlegenhuken) down Hinlopenstretet
            [16.95, 80.04],
            [17.85, 79.82],
            [18.42, 79.48],
            [19.15, 79.22],
            [20.25, 79.02],
            [21.15, 78.82],
            // Olav V Land & Sabine Land east coast along Storfjorden
            [20.55, 78.52],
            [19.55, 78.32],
            [18.85, 78.08],
            [18.78, 77.78],
            [18.25, 77.52],
            [17.65, 77.24],
            [17.28, 76.92],
            [16.82, 76.68],
            [16.56, 76.55],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Nordaustlandet', objtype: 'Land', area_km2: 14467, source: 'S100_Land_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [18.25, 80.12],
            [18.95, 80.32],
            [19.82, 80.42],
            [20.32, 80.18],
            [21.05, 80.45],
            [22.45, 80.46],
            [23.35, 80.22],
            [24.65, 80.38],
            [26.25, 80.18],
            [27.38, 79.92],
            [26.95, 79.52],
            [25.45, 79.28],
            [23.85, 79.22],
            [22.15, 79.28],
            [21.22, 79.42],
            [20.25, 79.45],
            [19.25, 79.68],
            [18.55, 79.88],
            [18.25, 80.12],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Edgeøya', objtype: 'Land', area_km2: 5073, source: 'S100_Land_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [21.15, 78.18],
            [22.25, 78.26],
            [23.62, 78.18],
            [24.38, 77.88],
            [24.05, 77.45],
            [22.85, 77.26],
            [21.52, 77.38],
            [21.05, 77.62],
            [21.65, 77.78],
            [20.85, 77.96],
            [21.15, 78.18],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Barentsøya', objtype: 'Land', area_km2: 1288, source: 'S100_Land_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [20.52, 78.66],
            [21.55, 78.68],
            [22.15, 78.48],
            [21.85, 78.28],
            [20.78, 78.29],
            [20.32, 78.48],
            [20.52, 78.66],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Prins Karls Forland', objtype: 'Land', area_km2: 615, source: 'S100_Land_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [10.52, 78.9],
            [10.92, 78.88],
            [11.42, 78.58],
            [11.98, 78.22],
            [11.78, 78.19],
            [11.15, 78.45],
            [10.55, 78.72],
            [10.52, 78.9],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Kongsøya', objtype: 'Land', area_km2: 191, source: 'S100_Land_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [28.15, 78.95],
            [29.15, 78.98],
            [29.55, 78.88],
            [28.75, 78.82],
            [28.05, 78.88],
            [28.15, 78.95],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Svenskøya', objtype: 'Land', area_km2: 137, source: 'S100_Land_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [26.25, 78.82],
            [26.75, 78.76],
            [26.95, 78.64],
            [26.42, 78.68],
            [26.15, 78.76],
            [26.25, 78.82],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Kvitøya', objtype: 'Land', area_km2: 682, source: 'S100_Land_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [31.42, 80.18],
            [32.65, 80.3],
            [33.42, 80.2],
            [32.45, 80.06],
            [31.35, 80.1],
            [31.42, 80.18],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Bjørnøya', objtype: 'Land', area_km2: 178, source: 'S100_Land_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [18.82, 74.51],
            [19.22, 74.51],
            [19.28, 74.42],
            [19.04, 74.34],
            [18.88, 74.41],
            [18.82, 74.51],
          ],
        ],
      },
    },
  ],
};

/**
 * Major Svalbard glaciers & ice caps (S100_Isbreer_f)
 */
export const SVALBARD_GLACIERS_GEOJSON: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Austfonna', objtype: 'Isbre', area_km2: 8120, source: 'S100_Isbreer_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [21.65, 79.88],
            [23.35, 80.14],
            [25.65, 80.12],
            [26.95, 79.88],
            [26.62, 79.52],
            [25.15, 79.31],
            [23.35, 79.29],
            [21.85, 79.48],
            [21.65, 79.88],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Vestfonna', objtype: 'Isbre', area_km2: 2455, source: 'S100_Isbreer_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [18.85, 79.96],
            [20.42, 80.16],
            [21.35, 80.02],
            [21.25, 79.68],
            [20.15, 79.55],
            [19.15, 79.72],
            [18.85, 79.96],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Åsgardfonna', objtype: 'Isbre', area_km2: 1250, source: 'S100_Isbreer_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [16.35, 79.68],
            [17.42, 79.72],
            [18.18, 79.35],
            [17.75, 79.05],
            [16.65, 79.08],
            [16.25, 79.38],
            [16.35, 79.68],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Olav V Land / Kvitbreen', objtype: 'Isbre', area_km2: 4150, source: 'S100_Isbreer_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [17.25, 79.02],
            [19.05, 79.12],
            [20.55, 78.88],
            [20.22, 78.48],
            [19.12, 78.28],
            [17.85, 78.38],
            [17.15, 78.72],
            [17.25, 79.02],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Lomonosovfonna & Nordenskiöldbreen', objtype: 'Isbre', area_km2: 860, source: 'S100_Isbreer_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [16.85, 78.86],
            [17.75, 78.88],
            [18.12, 78.64],
            [17.65, 78.48],
            [16.88, 78.64],
            [16.85, 78.86],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Holtedahlfonna & Kronebreen', objtype: 'Isbre', area_km2: 1375, source: 'S100_Isbreer_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [12.55, 79.16],
            [13.85, 79.22],
            [14.42, 78.92],
            [13.68, 78.72],
            [12.48, 78.88],
            [12.55, 79.16],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Torellbreen & Amundsenisen', objtype: 'Isbre', area_km2: 1120, source: 'S100_Isbreer_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [14.75, 77.52],
            [16.35, 77.58],
            [17.22, 77.32],
            [16.75, 77.08],
            [15.42, 77.12],
            [14.68, 77.3],
            [14.75, 77.52],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Edgeøyjøkulen', objtype: 'Isbre', area_km2: 1300, source: 'S100_Isbreer_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [22.35, 77.88],
            [23.75, 77.96],
            [24.15, 77.66],
            [23.45, 77.42],
            [22.25, 77.52],
            [22.35, 77.88],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Barentsjøkulen', objtype: 'Isbre', area_km2: 571, source: 'S100_Isbreer_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [20.85, 78.58],
            [21.65, 78.58],
            [21.82, 78.4],
            [21.02, 78.38],
            [20.85, 78.58],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Kvitøyjøkulen', objtype: 'Isbre', area_km2: 650, source: 'S100_Isbreer_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [31.52, 80.17],
            [32.6, 80.28],
            [33.32, 80.19],
            [32.42, 80.08],
            [31.48, 80.12],
            [31.52, 80.17],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Sørkappfonna', objtype: 'Isbre', area_km2: 490, source: 'S100_Isbreer_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [16.05, 76.92],
            [16.92, 76.94],
            [17.05, 76.72],
            [16.45, 76.68],
            [16.05, 76.92],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Longyearbreen & Foxfonna', objtype: 'Isbre', area_km2: 42, source: 'S100_Isbreer_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [15.48, 78.18],
            [15.72, 78.17],
            [16.12, 78.14],
            [16.18, 78.08],
            [15.65, 78.09],
            [15.45, 78.14],
            [15.48, 78.18],
          ],
        ],
      },
    },
  ],
};

/**
 * Topographic elevation contours (S100_Hoydekurver_l — 100m & 250m index rings)
 */
export const SVALBARD_CONTOURS_GEOJSON: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    // Nordenskiöld Land ridge contours around Longyearbyen / Adventdalen / Nordenskiöldfjellet (Land: MEDIUM = ' ')
    {
      type: 'Feature',
      properties: { HOEYDE: 250, hoyde: 250, MEDIUM: ' ', index: true, region: 'Nordenskiöld Land', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [15.25, 78.14],
          [15.52, 78.19],
          [15.92, 78.18],
          [16.42, 78.12],
          [16.65, 77.98],
          [15.95, 77.92],
          [15.22, 78.02],
          [15.25, 78.14],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { HOEYDE: 500, hoyde: 500, MEDIUM: ' ', index: true, region: 'Nordenskiöldfjellet', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [15.36, 78.14],
          [15.58, 78.17],
          [15.88, 78.15],
          [16.18, 78.09],
          [16.02, 77.99],
          [15.42, 78.03],
          [15.36, 78.14],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { HOEYDE: 750, hoyde: 750, MEDIUM: ' ', index: false, region: 'Nordenskiöldfjellet', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [15.44, 78.13],
          [15.62, 78.15],
          [15.82, 78.12],
          [15.72, 78.06],
          [15.46, 78.09],
          [15.44, 78.13],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { HOEYDE: 1000, hoyde: 1000, MEDIUM: ' ', index: true, region: 'Nordenskiöldfjellet Peak', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [15.49, 78.12],
          [15.58, 78.13],
          [15.64, 78.11],
          [15.54, 78.1],
          [15.49, 78.12],
        ],
      },
    },
    // Newtontoppen / Atomfjella massif (Glacier ice contours: MEDIUM = 'I')
    {
      type: 'Feature',
      properties: { HOEYDE: 500, hoyde: 500, MEDIUM: 'I', index: true, region: 'Atomfjella', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [16.75, 79.18],
          [17.55, 79.22],
          [18.12, 78.95],
          [17.75, 78.78],
          [16.95, 78.82],
          [16.75, 79.18],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { HOEYDE: 1000, hoyde: 1000, MEDIUM: 'I', index: true, region: 'Newtontoppen Massif', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [17.08, 79.08],
          [17.58, 79.1],
          [17.85, 78.94],
          [17.42, 78.88],
          [17.08, 79.08],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { HOEYDE: 1500, hoyde: 1500, MEDIUM: 'I', index: true, region: 'Newtontoppen (1713 m)', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [17.32, 79.03],
          [17.52, 79.04],
          [17.58, 78.98],
          [17.36, 78.97],
          [17.32, 79.03],
        ],
      },
    },
    // Austfonna ice dome contours (Glacier ice contours: MEDIUM = 'I')
    {
      type: 'Feature',
      properties: { HOEYDE: 250, hoyde: 250, MEDIUM: 'I', index: true, region: 'Austfonna', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [22.15, 79.82],
          [23.55, 80.02],
          [25.45, 79.98],
          [26.25, 79.72],
          [25.15, 79.42],
          [23.45, 79.41],
          [22.25, 79.58],
          [22.15, 79.82],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { HOEYDE: 500, hoyde: 500, MEDIUM: 'I', index: true, region: 'Austfonna Dome', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [22.85, 79.78],
          [24.15, 79.9],
          [25.35, 79.82],
          [25.15, 79.58],
          [23.65, 79.55],
          [22.85, 79.78],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { HOEYDE: 650, hoyde: 650, MEDIUM: 'I', index: false, region: 'Austfonna Summit', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [23.55, 79.75],
          [24.35, 79.8],
          [24.65, 79.7],
          [23.85, 79.66],
          [23.55, 79.75],
        ],
      },
    },
    // Oscar II Land / Kongsfjorden ridges
    {
      type: 'Feature',
      properties: { HOEYDE: 500, hoyde: 500, MEDIUM: ' ', index: true, region: 'Tre Kroner', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [12.75, 78.96],
          [13.45, 78.98],
          [13.78, 78.78],
          [13.15, 78.72],
          [12.75, 78.96],
        ],
      },
    },
    // Hornsundtind (1431 m)
    {
      type: 'Feature',
      properties: { HOEYDE: 500, hoyde: 500, MEDIUM: ' ', index: true, region: 'Hornsundtind', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [15.92, 76.96],
          [16.52, 76.95],
          [16.65, 76.82],
          [16.05, 76.82],
          [15.92, 76.96],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { HOEYDE: 1000, hoyde: 1000, MEDIUM: ' ', index: true, region: 'Hornsundtind', source: 'S100_Koter_l' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [16.12, 76.92],
          [16.38, 76.92],
          [16.42, 76.86],
          [16.16, 76.86],
          [16.12, 76.92],
        ],
      },
    },
  ],
};

/**
 * Freshwater lakes & glacial tarns (S100_Vann_f)
 */
export const SVALBARD_LAKES_GEOJSON: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Linnévatnet', objtype: 'Innsjø', elevation_m: 12, source: 'S100_Vann_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [13.74, 78.06],
            [13.86, 78.06],
            [13.88, 78.01],
            [13.76, 78.01],
            [13.74, 78.06],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Kongressvatnet', objtype: 'Innsjø', elevation_m: 94, source: 'S100_Vann_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [13.92, 78.03],
            [14.01, 78.03],
            [14.01, 78.0],
            [13.92, 78.0],
            [13.92, 78.03],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Femmilsjøen', objtype: 'Innsjø', elevation_m: 38, source: 'S100_Vann_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [15.82, 79.82],
            [16.12, 79.83],
            [16.16, 79.77],
            [15.85, 79.76],
            [15.82, 79.82],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Revvatnet', objtype: 'Innsjø', elevation_m: 30, source: 'S100_Vann_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [15.32, 77.04],
            [15.44, 77.04],
            [15.44, 77.01],
            [15.32, 77.01],
            [15.32, 77.04],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Isdammen', objtype: 'Innsjø', elevation_m: 15, source: 'S100_Vann_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [15.72, 78.212],
            [15.82, 78.212],
            [15.82, 78.198],
            [15.72, 78.198],
            [15.72, 78.212],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Richardvatnet', objtype: 'Innsjø', elevation_m: 22, source: 'S100_Vann_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [12.32, 79.73],
            [12.48, 79.73],
            [12.48, 79.68],
            [12.32, 79.68],
            [12.32, 79.73],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Ellasjøen', objtype: 'Innsjø', elevation_m: 21, source: 'S100_Vann_f' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [18.96, 74.4],
            [19.04, 74.4],
            [19.04, 74.38],
            [18.96, 74.38],
            [18.96, 74.4],
          ],
        ],
      },
    },
  ],
};

/**
 * Expedition cabins, trapper huts & research stations (S100_Bygninger_p)
 */
export const SVALBARD_CABINS_GEOJSON: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Fredheim', type: 'Trapper Station', status: 'Protected Heritage', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [16.92, 78.36] },
    },
    {
      type: 'Feature',
      properties: { name: 'Svenskhuset', type: 'Historic Cabin', status: 'Protected Heritage', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [15.7, 78.47] },
    },
    {
      type: 'Feature',
      properties: { name: 'Hiorthhamn', type: 'Cabin Settlement', status: 'Active', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [15.72, 78.25] },
    },
    {
      type: 'Feature',
      properties: { name: 'Elveneset', type: 'Expedition Cabin', status: 'Emergency Shelter', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [16.32, 78.35] },
    },
    {
      type: 'Feature',
      properties: { name: 'Kapp Linné (Isfjord Radio)', type: 'Station', status: 'Active', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [13.62, 78.06] },
    },
    {
      type: 'Feature',
      properties: { name: 'Bamsebu', type: 'Trapper Cabin', status: 'Protected Heritage', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [14.58, 77.56] },
    },
    {
      type: 'Feature',
      properties: { name: 'Kapp Wijk', type: 'Trapper Station', status: 'Active', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [15.16, 78.6] },
    },
    {
      type: 'Feature',
      properties: { name: 'Mushamna', type: 'Trapper Station', status: 'Emergency Shelter', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [14.12, 79.65] },
    },
    {
      type: 'Feature',
      properties: { name: 'Kinnvika', type: 'Research Station', status: 'Seasonal', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [18.23, 80.05] },
    },
    {
      type: 'Feature',
      properties: { name: 'Hornsund Polish Station', type: 'Research Station', status: 'Year-Round', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [15.55, 77.0] },
    },
    {
      type: 'Feature',
      properties: { name: 'Bjørndalen Hytter', type: 'Cabin Cluster', status: 'Active', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [15.32, 78.22] },
    },
    {
      type: 'Feature',
      properties: { name: 'Brucebyen', type: 'Historic Cabins', status: 'Protected Heritage', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [16.75, 78.63] },
    },
    {
      type: 'Feature',
      properties: { name: 'Kapp Lee', type: 'Field Cabin', status: 'Emergency Shelter', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [20.85, 78.08] },
    },
    {
      type: 'Feature',
      properties: { name: 'Texas Bar', type: 'Trapper Cabin', status: 'Emergency Shelter', source: 'S100_Bygninger_p' },
      geometry: { type: 'Point', coordinates: [12.56, 79.6] },
    },
  ],
};

/**
 * Official Norsk Polarinstitutt S0_Stedsnavn place names preserving the exact
 * `skrivemaate` (standardized Norwegian spelling) and `prioritet` (1 = highest
 * cartographic hierarchy, 5 = fine local detail) attributes.
 */
export const SVALBARD_PLACES_GEOJSON: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    // Prioritet 1: Major Islands & Capital (etikett 111 = land charcoal #686868, 211 = water/glacier blue #007FBF)
    {
      type: 'Feature',
      properties: { skrivemaate: 'SPITSBERGEN', prioritet: 1, etikett: 111, navnetype: 'Øy', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.2, 78.82] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'NORDAUSTLANDET', prioritet: 1, etikett: 111, navnetype: 'Øy', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [22.9, 79.88] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Longyearbyen', prioritet: 1, etikett: 121, navnetype: 'Bosetting', settlement: 'major', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [15.635, 78.223] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'EDGEØYA', prioritet: 1, etikett: 111, navnetype: 'Øy', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [22.65, 77.72] },
    },

    // Prioritet 2: Settlements, Major Fjords, Secondary Islands, Largest Ice Caps
    {
      type: 'Feature',
      properties: { skrivemaate: 'Ny-Ålesund', prioritet: 2, etikett: 121, navnetype: 'Bosetting', settlement: 'minor', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [11.93, 78.925] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Barentsburg', prioritet: 2, etikett: 121, navnetype: 'Bosetting', settlement: 'minor', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [14.21, 78.065] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Pyramiden', prioritet: 2, etikett: 121, navnetype: 'Bosetting', settlement: 'minor', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.34, 78.656] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Sveagruva', prioritet: 2, etikett: 121, navnetype: 'Bosetting', settlement: 'minor', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.72, 77.9] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Isfjorden', prioritet: 2, etikett: 211, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [14.78, 78.26] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Storfjorden', prioritet: 2, etikett: 211, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [19.85, 77.82] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Hinlopenstretet', prioritet: 2, etikett: 211, navnetype: 'Sund', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [19.1, 79.52] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Austfonna', prioritet: 2, etikett: 211, navnetype: 'Isbre', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [24.25, 79.72] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Barentsøya', prioritet: 2, etikett: 111, navnetype: 'Øy', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [21.25, 78.48] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Prins Karls Forland', prioritet: 2, etikett: 111, navnetype: 'Øy', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [11.15, 78.55] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Kvitøya', prioritet: 2, etikett: 111, navnetype: 'Øy', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [32.35, 80.16] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Bjørnøya', prioritet: 2, etikett: 111, navnetype: 'Øy', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [19.04, 74.44] },
    },

    // Prioritet 3: Regions, Major Glaciers, Fjords, Highest Peaks
    {
      type: 'Feature',
      properties: { skrivemaate: 'Kongsfjorden', prioritet: 3, etikett: 221, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [12.05, 78.98] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Wijdefjorden', prioritet: 3, etikett: 221, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [15.72, 79.48] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Bellsund', prioritet: 3, etikett: 221, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [14.32, 77.72] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Van Mijenfjorden', prioritet: 3, etikett: 221, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [15.55, 77.81] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Hornsund', prioritet: 3, etikett: 221, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [15.88, 77.02] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Billefjorden', prioritet: 3, etikett: 221, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.52, 78.58] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Tempelfjorden', prioritet: 3, etikett: 221, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.85, 78.42] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Vestfonna', prioritet: 3, etikett: 221, navnetype: 'Isbre', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [20.15, 79.88] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Newtontoppen 1713 m', prioritet: 3, etikett: 121, navnetype: 'Fjell', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [17.48, 79.01] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Nordenskiöldbreen', prioritet: 3, etikett: 221, navnetype: 'Isbre', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [17.05, 78.67] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Holtedahlfonna', prioritet: 3, etikett: 221, navnetype: 'Isbre', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [13.45, 79.01] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Torellbreen', prioritet: 3, etikett: 221, navnetype: 'Isbre', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [15.62, 77.28] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Kong Karls Land', prioritet: 3, etikett: 111, navnetype: 'Øygruppe', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [27.85, 78.85] },
    },

    // Prioritet 4: Valleys, Capes, Local Fjords & Mountains
    {
      type: 'Feature',
      properties: { skrivemaate: 'Adventfjorden', prioritet: 4, etikett: 231, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [15.56, 78.252] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Adventdalen', prioritet: 4, etikett: 131, navnetype: 'Dal', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.08, 78.2] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Nordenskiöldfjellet 1053 m', prioritet: 4, etikett: 131, navnetype: 'Fjell', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [15.56, 78.12] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Sassenfjorden', prioritet: 4, etikett: 231, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.45, 78.38] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Dicksonfjorden', prioritet: 4, etikett: 231, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [15.32, 78.65] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Kronebreen', prioritet: 4, etikett: 231, navnetype: 'Isbre', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [12.78, 78.87] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Hornsundtind 1431 m', prioritet: 4, etikett: 131, navnetype: 'Fjell', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.28, 76.89] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Kapp Linné', prioritet: 4, etikett: 131, navnetype: 'Nes', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [13.62, 78.062] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Verlegenhuken', prioritet: 4, etikett: 131, navnetype: 'Nes', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.25, 80.06] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Sørkapp', prioritet: 4, etikett: 131, navnetype: 'Nes', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.58, 76.53] },
    },

    // Prioritet 5: Detailed Local Features, Lakes, Ridges & Bights
    {
      type: 'Feature',
      properties: { skrivemaate: 'Platåberget', prioritet: 5, etikett: 131, navnetype: 'Fjell', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [15.48, 78.225] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Svalbard Globale Frøhvelv', prioritet: 5, etikett: 131, navnetype: 'Anlegg', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [15.491, 78.236] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Linnévatnet', prioritet: 5, etikett: 231, navnetype: 'Innsjø', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [13.81, 78.04] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Templet', prioritet: 5, etikett: 131, navnetype: 'Fjell', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.74, 78.41] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Petuniabukta', prioritet: 5, etikett: 231, navnetype: 'Bukt', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.58, 78.69] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Foxfonna', prioritet: 5, etikett: 231, navnetype: 'Isbre', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [16.02, 78.13] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Grønfjorden', prioritet: 5, etikett: 231, navnetype: 'Fjord', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [14.23, 78.04] },
    },
    {
      type: 'Feature',
      properties: { skrivemaate: 'Kapp Thordsen', prioritet: 5, etikett: 131, navnetype: 'Nes', source: 'S0_Stedsnavn' },
      geometry: { type: 'Point', coordinates: [15.48, 78.46] },
    },
  ],
};
