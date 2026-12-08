import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import type {
  LayerVisibility,
  MapLayerKey,
  NavigationMode,
  RepoConfig,
  StyleConfig,
  WorkspaceTab,
} from './types/svalbard';
import { downloadRepoZip, generateRepositoryFiles } from './utils/repoGenerator';
import { ControlSidebar } from './components/ControlSidebar';
import { SvalbardMapExplorer } from './components/SvalbardMapExplorer';
import { RepositoryWorkbench } from './components/RepositoryWorkbench';
import { PipelineSpecView } from './components/PipelineSpecView';
import { StyleConfiguratorView } from './components/StyleConfiguratorView';

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'map', label: 'Map Explorer' },
  { id: 'repo', label: 'Repository Files' },
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'style', label: 'Style Config' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('map');
  const [isDownloading, setIsDownloading] = useState(false);

  const [repoConfig, setRepoConfig] = useState<RepoConfig>({
    githubOwner: 'your-username',
    repoName: 'svalbard-vector-tiles',
    releaseTag: 'v1.0.0',
    minZoom: 4,
    maxZoom: 14,
    s100DatasetUrl: 'https://publicdatasets.data.npolar.no/kartdata/NP_S100_SHP.zip',
    s0StedsnavnUrl: 'https://publicdatasets.data.npolar.no/kartdata/NP_S0_Stedsnavn_FileGDB.zip',
    dtmDatasetUrl: 'https://publicdatasets.data.npolar.no/kartdata/S0_Terrengmodell/Mosaikk/NP_S0_DTM20.zip',
  });

  const [styleConfig, setStyleConfig] = useState<StyleConfig>({
    theme: 'arctic-daylight',
    textRotationAlignment: 'viewport',
    textPitchAlignment: 'viewport',
    maxPriorityLevel: 5,
    showContourLabels: true,
    contourIntervalMeters: 250,
    showHillshade: true,
    hillshadeExaggeration: 0.45,
  });

  const [visibility, setVisibility] = useState<LayerVisibility>({
    land: true,
    glaciers: true,
    hillshade: true,
    contours: true,
    lakes: true,
    cabins: true,
    places: true,
  });

  const [bearing, setBearing] = useState<number>(0);
  const [pitch, setPitch] = useState<number>(0);
  const [navigationMode, setNavigationMode] = useState<NavigationMode>('course-up');
  const [isSimulatingTrack, setIsSimulatingTrack] = useState<boolean>(false);
  const [customPmtilesUrl, setCustomPmtilesUrl] = useState<string | null>(null);
  const [customDemPmtilesUrl, setCustomDemPmtilesUrl] = useState<string | null>(null);

  const repoFiles = useMemo(
    () => generateRepositoryFiles(repoConfig, styleConfig),
    [repoConfig, styleConfig]
  );

  const handleToggleLayer = (layer: MapLayerKey) => {
    setVisibility((prev) => ({ ...prev, [layer]: !prev[layer] }));
  };

  const handleResetNorth = () => {
    setIsSimulatingTrack(false);
    setBearing(0);
    setPitch(0);
  };

  const handleNavigationModeChange = (mode: NavigationMode) => {
    setNavigationMode(mode);
    if (mode === 'north-up') {
      setBearing(0);
      setPitch(0);
    } else if (bearing === 0) {
      setBearing(42);
      setPitch(30);
    }
  };

  const handleDownloadZip = async () => {
    setIsDownloading(true);
    try {
      await downloadRepoZip(repoConfig, styleConfig);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones (Brand — 4 Single-Line Nav Links — 1 Primary Action) */}
      <header className="h-14 shrink-0 flex items-center justify-between gap-8 px-6 bg-white border-b border-slate-200 z-30">
        <a
          href="#map"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('map');
          }}
          className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Svalbard Vector Tiles
        </a>

        <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-blue-700'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[17px] h-0.5 bg-blue-700" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={isDownloading}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isDownloading ? 'Exporting…' : 'Download Repo (.zip)'}</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <ControlSidebar
          repoConfig={repoConfig}
          styleConfig={styleConfig}
          visibility={visibility}
          bearing={bearing}
          pitch={pitch}
          navigationMode={navigationMode}
          isSimulatingTrack={isSimulatingTrack}
          customPmtilesUrl={customPmtilesUrl}
          customDemPmtilesUrl={customDemPmtilesUrl}
          onRepoConfigChange={setRepoConfig}
          onStyleConfigChange={setStyleConfig}
          onToggleLayer={handleToggleLayer}
          onBearingChange={setBearing}
          onPitchChange={setPitch}
          onNavigationModeChange={handleNavigationModeChange}
          onToggleSimulation={() => {
            if (!isSimulatingTrack) {
              setActiveTab('map');
            }
            setIsSimulatingTrack((prev) => !prev);
          }}
          onResetNorth={handleResetNorth}
          onApplyCustomPmtilesUrl={(url, demUrl) => {
            setCustomPmtilesUrl(url);
            setCustomDemPmtilesUrl(demUrl ?? null);
            setActiveTab('map');
          }}
        />

        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {activeTab === 'map' && (
            <SvalbardMapExplorer
              styleConfig={styleConfig}
              visibility={visibility}
              bearing={bearing}
              pitch={pitch}
              navigationMode={navigationMode}
              isSimulatingTrack={isSimulatingTrack}
              customPmtilesUrl={customPmtilesUrl}
              customDemPmtilesUrl={customDemPmtilesUrl}
              onBearingChange={setBearing}
              onPitchChange={setPitch}
              onResetNorth={handleResetNorth}
              onStopSimulation={() => setIsSimulatingTrack(false)}
            />
          )}

          {activeTab === 'repo' && (
            <RepositoryWorkbench
              files={repoFiles}
              repoConfig={repoConfig}
              styleConfig={styleConfig}
            />
          )}

          {activeTab === 'pipeline' && (
            <PipelineSpecView
              repoConfig={repoConfig}
              styleConfig={styleConfig}
              onOpenRepoFiles={() => setActiveTab('repo')}
            />
          )}

          {activeTab === 'style' && (
            <StyleConfiguratorView
              repoConfig={repoConfig}
              styleConfig={styleConfig}
              onStyleConfigChange={setStyleConfig}
              onTestOnMap={() => setActiveTab('map')}
            />
          )}
        </div>
      </main>
    </div>
  );
}
