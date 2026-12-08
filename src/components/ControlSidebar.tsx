import { useState } from 'react';
import {
  Compass,
  Eye,
  EyeOff,
  FolderGit2,
  Layers,
  Link2,
  Navigation,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import type {
  LayerVisibility,
  MapLayerKey,
  NavigationMode,
  RepoConfig,
  StyleConfig,
} from '../types/svalbard';
import {
  getDemPmtilesReleaseUrl,
  getPmtilesReleaseUrl,
  THEME_PALETTES,
} from '../utils/mapStyleBuilder';

interface ControlSidebarProps {
  repoConfig: RepoConfig;
  styleConfig: StyleConfig;
  visibility: LayerVisibility;
  bearing: number;
  pitch: number;
  navigationMode: NavigationMode;
  isSimulatingTrack: boolean;
  customPmtilesUrl: string | null;
  customDemPmtilesUrl: string | null;
  onRepoConfigChange: (next: RepoConfig) => void;
  onStyleConfigChange: (next: StyleConfig) => void;
  onToggleLayer: (layer: MapLayerKey) => void;
  onBearingChange: (bearing: number) => void;
  onPitchChange: (pitch: number) => void;
  onNavigationModeChange: (mode: NavigationMode) => void;
  onToggleSimulation: () => void;
  onResetNorth: () => void;
  onApplyCustomPmtilesUrl: (url: string | null, demUrl?: string | null) => void;
}

const LAYER_META: { key: MapLayerKey; label: string; source: string }[] = [
  { key: 'land', label: 'Land & Coastline', source: 'S100_Land_f.shp' },
  { key: 'glaciers', label: 'Glaciers & Ice Caps', source: 'S100_Isbreer_f.shp' },
  { key: 'hillshade', label: 'Terrain Hillshade', source: 'NP_S0_DTM20 (svalbard-dem)' },
  { key: 'contours', label: 'Elevation Contours', source: 'S100_Koter_l.shp' },
  { key: 'lakes', label: 'Freshwater Lakes', source: 'S100_Vann_f.shp' },
  { key: 'cabins', label: 'Cabins & Stations', source: 'S100_TekniskSituasjon_p.shp' },
  { key: 'places', label: 'Place Names', source: 'Stedsnavn.gdb' },
];

export function ControlSidebar({
  repoConfig,
  styleConfig,
  visibility,
  bearing,
  pitch,
  navigationMode,
  isSimulatingTrack,
  customPmtilesUrl,
  customDemPmtilesUrl,
  onRepoConfigChange,
  onStyleConfigChange,
  onToggleLayer,
  onBearingChange,
  onPitchChange,
  onNavigationModeChange,
  onToggleSimulation,
  onResetNorth,
  onApplyCustomPmtilesUrl,
}: ControlSidebarProps) {
  const [pmtilesDraft, setPmtilesDraft] = useState<string>(customPmtilesUrl ?? '');
  const [demPmtilesDraft, setDemPmtilesDraft] = useState<string>(customDemPmtilesUrl ?? '');
  const palette = THEME_PALETTES[styleConfig.theme];

  const getSwatchColor = (layer: MapLayerKey): string => {
    switch (layer) {
      case 'land':
        return palette.land;
      case 'glaciers':
        return palette.glacierStroke;
      case 'hillshade':
        return palette.hillshadeShadow;
      case 'contours':
        return palette.contourIndex;
      case 'lakes':
        return palette.lakeFill;
      case 'cabins':
        return palette.cabinFill;
      case 'places':
        return palette.textPrimary;
    }
  };

  return (
    <aside className="w-full lg:w-[336px] xl:w-[352px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 overflow-y-auto">
      <div className="divide-y divide-slate-200">
        {/* Section 1: Course-Up Navigation Tester */}
        <section className="p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Navigation className="w-3.5 h-3.5 text-blue-700" />
              <span>Course-Up Orientation Tester</span>
            </div>
            <button
              type="button"
              onClick={onResetNorth}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>North-Up</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onNavigationModeChange('north-up')}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                navigationMode === 'north-up'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              North-Up
            </button>
            <button
              type="button"
              onClick={() => onNavigationModeChange('course-up')}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                navigationMode === 'course-up'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Course-Up
            </button>
          </div>

          {/* Bearing Scrubber */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="bearing-slider" className="text-slate-600">
                Heading Bearing
              </label>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {String(bearing).padStart(3, '0')}°
              </span>
            </div>
            <input
              id="bearing-slider"
              type="range"
              min={0}
              max={359}
              value={bearing}
              onChange={(e) => onBearingChange(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          {/* Pitch Scrubber */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="pitch-slider" className="text-slate-600">
                Camera Pitch
              </label>
              <span className="font-mono tabular-nums font-medium text-slate-900">{pitch}°</span>
            </div>
            <input
              id="pitch-slider"
              type="range"
              min={0}
              max={60}
              value={pitch}
              onChange={(e) => onPitchChange(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          {/* Label Alignment Live Comparison */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 font-mono text-[11px]">text-rotation-alignment</span>
              <span className="text-[11px] text-slate-500">
                {styleConfig.textRotationAlignment === 'viewport'
                  ? 'Labels stay upright'
                  : 'Labels spin with map'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              {(['viewport', 'map'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    onStyleConfigChange({
                      ...styleConfig,
                      textRotationAlignment: mode,
                      textPitchAlignment: mode,
                    })
                  }
                  className={`py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
                    styleConfig.textRotationAlignment === mode
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleSimulation}
            className={`w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              isSimulatingTrack
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200'
            }`}
          >
            {isSimulatingTrack ? (
              <>
                <Square className="w-3.5 h-3.5" />
                <span>Stop Isfjorden Track</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Simulate Isfjorden Course-Up Track</span>
              </>
            )}
          </button>
        </section>

        {/* Section 2: Vector Layers */}
        <section className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Layers className="w-3.5 h-3.5 text-blue-700" />
              <span>Norsk Polarinstitutt Layers</span>
            </div>
            <span className="text-[11px] font-mono text-slate-500">7 layers</span>
          </div>

          <div className="space-y-1">
            {LAYER_META.map((item) => {
              const enabled = visibility[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onToggleLayer(item.key)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer ${
                    enabled
                      ? 'bg-slate-50 hover:bg-slate-100 text-slate-900'
                      : 'text-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-xs border border-slate-300 shrink-0"
                      style={{
                        backgroundColor: enabled ? getSwatchColor(item.key) : 'transparent',
                      }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{item.label}</div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">
                        {item.source}
                      </div>
                    </div>
                  </div>
                  {enabled ? (
                    <Eye className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* S0_Stedsnavn Priority Slider */}
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="priority-slider" className="text-slate-600">
                Place Name <span className="font-mono">prioritet</span>
              </label>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                1 – {styleConfig.maxPriorityLevel}
              </span>
            </div>
            <input
              id="priority-slider"
              type="range"
              min={1}
              max={5}
              value={styleConfig.maxPriorityLevel}
              onChange={(e) =>
                onStyleConfigChange({
                  ...styleConfig,
                  maxPriorityLevel: Number(e.target.value),
                })
              }
              className="w-full accent-blue-700 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-400">
              <span>1 Major</span>
              <span>3 Regions</span>
              <span>5 All Detail</span>
            </div>
          </div>
        </section>

        {/* Section 3: Repository Parameters */}
        <section className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <FolderGit2 className="w-3.5 h-3.5 text-blue-700" />
            <span>GitHub Repository Config</span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div>
              <label htmlFor="gh-owner" className="block text-slate-600 mb-1">
                GitHub Username / Org
              </label>
              <input
                id="gh-owner"
                type="text"
                value={repoConfig.githubOwner}
                onChange={(e) =>
                  onRepoConfigChange({ ...repoConfig, githubOwner: e.target.value })
                }
                placeholder="your-username"
                className="w-full px-2.5 py-1.5 font-mono text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="gh-repo" className="block text-slate-600 mb-1">
                  Repository Name
                </label>
                <input
                  id="gh-repo"
                  type="text"
                  value={repoConfig.repoName}
                  onChange={(e) =>
                    onRepoConfigChange({ ...repoConfig, repoName: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 font-mono text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label htmlFor="gh-tag" className="block text-slate-600 mb-1">
                  Release Tag
                </label>
                <input
                  id="gh-tag"
                  type="text"
                  value={repoConfig.releaseTag}
                  onChange={(e) =>
                    onRepoConfigChange({ ...repoConfig, releaseTag: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 font-mono text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="min-zoom" className="block text-slate-600 mb-1">
                  Min Zoom
                </label>
                <input
                  id="min-zoom"
                  type="number"
                  min={0}
                  max={10}
                  value={repoConfig.minZoom}
                  onChange={(e) =>
                    onRepoConfigChange({
                      ...repoConfig,
                      minZoom: Math.max(0, Math.min(Number(e.target.value) || 0, repoConfig.maxZoom)),
                    })
                  }
                  className="w-full px-2.5 py-1.5 font-mono tabular-nums text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label htmlFor="max-zoom" className="block text-slate-600 mb-1">
                  Max Zoom
                </label>
                <input
                  id="max-zoom"
                  type="number"
                  min={8}
                  max={16}
                  value={repoConfig.maxZoom}
                  onChange={(e) =>
                    onRepoConfigChange({
                      ...repoConfig,
                      maxZoom: Math.max(repoConfig.minZoom, Math.min(16, Number(e.target.value) || 14)),
                    })
                  }
                  className="w-full px-2.5 py-1.5 font-mono tabular-nums text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Test Live PMTiles URL with TopoSvalbard Style */}
        <section className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Link2 className="w-3.5 h-3.5 text-blue-700" />
              <span>Preview Live PMTiles Styled</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPmtilesDraft(getPmtilesReleaseUrl(repoConfig));
                setDemPmtilesDraft(getDemPmtilesReleaseUrl(repoConfig));
              }}
              className="text-[11px] font-medium text-blue-700 hover:text-blue-900 cursor-pointer"
            >
              Fill Release URLs
            </button>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Raw <code className="font-mono text-slate-700">.pmtiles</code> archives do not store
            colors. Paste your published Release URLs below to preview both your vector tiles and
            your Norsk Polarinstitutt <code className="font-mono text-slate-700">NP_S0_DTM20</code>{' '}
            hillshade archive with the TopoSvalbard style.
          </p>
          <div className="space-y-2">
            <input
              type="url"
              value={pmtilesDraft}
              onChange={(e) => setPmtilesDraft(e.target.value)}
              placeholder="https://github.com/.../svalbard.pmtiles"
              aria-label="Vector PMTiles URL"
              className="w-full px-2.5 py-1.5 font-mono text-[11px] bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
            <input
              type="url"
              value={demPmtilesDraft}
              onChange={(e) => setDemPmtilesDraft(e.target.value)}
              placeholder="https://github.com/.../svalbard-dem.pmtiles (NP DTM20)"
              aria-label="NP DTM20 Hillshade PMTiles URL"
              className="w-full px-2.5 py-1.5 font-mono text-[11px] bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onApplyCustomPmtilesUrl(
                  pmtilesDraft.trim() || null,
                  demPmtilesDraft.trim() || null
                )
              }
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Render with TopoSvalbard Style</span>
            </button>
            {(customPmtilesUrl || customDemPmtilesUrl) && (
              <button
                type="button"
                onClick={() => {
                  setPmtilesDraft('');
                  setDemPmtilesDraft('');
                  onApplyCustomPmtilesUrl(null, null);
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-300 rounded-md cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </section>
      </div>
    </aside>
  );
}
