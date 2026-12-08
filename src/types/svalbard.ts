export type WorkspaceTab = 'map' | 'repo' | 'pipeline' | 'style';

export type MapLayerKey = 'land' | 'glaciers' | 'hillshade' | 'contours' | 'lakes' | 'cabins' | 'places';

export type StyleTheme = 'arctic-daylight' | 'polar-night' | 'nautical-chart';

export type NavigationMode = 'north-up' | 'course-up';

export type TextAlignmentMode = 'viewport' | 'map';

export interface LayerVisibility {
  land: boolean;
  glaciers: boolean;
  hillshade: boolean;
  contours: boolean;
  lakes: boolean;
  cabins: boolean;
  places: boolean;
}

export interface RepoConfig {
  githubOwner: string;
  repoName: string;
  releaseTag: string;
  minZoom: number;
  maxZoom: number;
  s100DatasetUrl: string;
  s0StedsnavnUrl: string;
  dtmDatasetUrl: string;
}

export interface StyleConfig {
  theme: StyleTheme;
  textRotationAlignment: TextAlignmentMode;
  textPitchAlignment: TextAlignmentMode;
  maxPriorityLevel: number; // 1 = major regions only, 5 = all local names
  showContourLabels: boolean;
  contourIntervalMeters: number;
  showHillshade: boolean;
  hillshadeExaggeration: number; // 0.1 to 0.9
}

export interface SelectedMapFeature {
  layer: MapLayerKey;
  title: string;
  subtitle: string;
  coordinates: [number, number]; // [lng, lat]
  properties: Record<string, string | number | boolean | null>;
}

export interface RepoFile {
  path: string;
  name: string;
  language: 'yaml' | 'bash' | 'python' | 'json' | 'html' | 'markdown' | 'text';
  description: string;
  content: string;
}

export interface CameraPreset {
  id: string;
  label: string;
  region: string;
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
}

export type GeoJsonGeometry =
  | { type: 'Point'; coordinates: [number, number] }
  | { type: 'LineString'; coordinates: [number, number][] }
  | { type: 'Polygon'; coordinates: [number, number][][] };

export interface GeoJsonFeature {
  type: 'Feature';
  properties: Record<string, string | number | boolean | null>;
  geometry: GeoJsonGeometry;
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}
