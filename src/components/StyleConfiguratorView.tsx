import { useMemo, useState } from 'react';
import { Check, Compass, Copy, Download } from 'lucide-react';
import type { RepoConfig, StyleConfig, StyleTheme } from '../types/svalbard';
import { buildProductionStyleJson, THEME_PALETTES } from '../utils/mapStyleBuilder';

interface StyleConfiguratorViewProps {
  repoConfig: RepoConfig;
  styleConfig: StyleConfig;
  onStyleConfigChange: (next: StyleConfig) => void;
  onTestOnMap: () => void;
}

const THEME_KEYS: StyleTheme[] = ['arctic-daylight', 'polar-night', 'nautical-chart'];

export function StyleConfiguratorView({
  repoConfig,
  styleConfig,
  onStyleConfigChange,
  onTestOnMap,
}: StyleConfiguratorViewProps) {
  const [copied, setCopied] = useState(false);

  const generatedStyleJson = useMemo(
    () => JSON.stringify(buildProductionStyleJson(repoConfig, styleConfig), null, 2),
    [repoConfig, styleConfig]
  );

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(generatedStyleJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadStyle = () => {
    const blob = new Blob([generatedStyleJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'style.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 lg:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-mono text-slate-500">MapLibre GL v8 · style/style.json</p>
            <h1 className="text-2xl font-semibold text-slate-900 mt-1">
              Course-Up MapLibre Style Configurator
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Configure cartographic palette, priority filtering, and viewport label rotation
              alignment. Changes update both the live Svalbard map and the exported Release{' '}
              <code className="font-mono text-xs bg-slate-200/70 px-1.5 py-0.5 rounded">
                style.json
              </code>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={onTestOnMap}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            <span>Test Course-Up on Map</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Controls */}
          <div className="lg:col-span-5 space-y-5">
            {/* Theme Picker */}
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">Cartographic Theme</h2>
              <div className="space-y-2">
                {THEME_KEYS.map((key) => {
                  const palette = THEME_PALETTES[key];
                  const active = styleConfig.theme === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onStyleConfigChange({ ...styleConfig, theme: key })}
                      className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'border-blue-600 bg-blue-50/60'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">{palette.name}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className="w-3.5 h-3.5 rounded-sm border border-slate-300"
                            style={{ backgroundColor: palette.ocean }}
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-sm border border-slate-300"
                            style={{ backgroundColor: palette.land }}
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-sm border border-slate-300"
                            style={{ backgroundColor: palette.glacierFill }}
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-sm border border-slate-300"
                            style={{ backgroundColor: palette.cabinFill }}
                          />
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                        {palette.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Official TopoSvalbard Swatch Reference */}
              {styleConfig.theme === 'arctic-daylight' && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-700">
                    Official TopoSvalbard Palette (toposvalbard.npolar.no)
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] font-mono text-slate-600">
                    {[
                      { hex: '#BFE5FB', label: 'Ocean' },
                      { hex: '#E6D8BE', label: 'Land' },
                      { hex: '#F2FAFF', label: 'Glaciers' },
                      { hex: '#5BBBF5', label: 'Coast / Lakes' },
                      { hex: '#58B9F5', label: 'Rivers' },
                      { hex: '#7D6750', label: 'Moraine Stipple' },
                      { hex: '#8F6B49', label: 'Land Contour' },
                      { hex: '#3DA0DE', label: 'Ice Contour' },
                      { hex: '#F4CBCB', label: 'Built-Up' },
                      { hex: '#E63B32', label: 'Roads' },
                      { hex: '#2E2E2E', label: 'Cabin / Peak' },
                      { hex: '#1B82C9', label: 'River / Ice Text' },
                    ].map((s) => (
                      <div key={s.label} className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-xs border border-slate-300 shrink-0"
                          style={{ backgroundColor: s.hex }}
                        />
                        <span className="truncate text-slate-700">{s.label}</span>
                        <span className="ml-auto text-[10px] text-slate-400">{s.hex}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Course-Up Alignment Settings */}
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Course-Up Label Orientation
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Keep official <code className="font-mono">skrivemaate</code> labels readable while
                  the map rotates with vessel or snowmobile heading.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700 font-mono">
                  text-rotation-alignment
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['viewport', 'map'] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onStyleConfigChange({ ...styleConfig, textRotationAlignment: val })
                      }
                      className={`py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
                        styleConfig.textRotationAlignment === val
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700 font-mono">
                  text-pitch-alignment
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['viewport', 'map'] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onStyleConfigChange({ ...styleConfig, textPitchAlignment: val })
                      }
                      className={`py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
                        styleConfig.textPitchAlignment === val
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-800">Contour Elevation Labels</div>
                  <div className="text-[11px] text-slate-500">
                    Label 250 m index contours on zoomed views
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onStyleConfigChange({
                      ...styleConfig,
                      showContourLabels: !styleConfig.showContourLabels,
                    })
                  }
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    styleConfig.showContourLabels
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {styleConfig.showContourLabels ? 'Enabled' : 'Hidden'}
                </button>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-medium text-slate-800">Terrain Hillshade</div>
                    <div className="text-[11px] text-slate-500">
                      NW 315° relief shading from Norsk Polarinstitutt NP_S0_DTM20
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onStyleConfigChange({
                        ...styleConfig,
                        showHillshade: !styleConfig.showHillshade,
                      })
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      styleConfig.showHillshade
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {styleConfig.showHillshade ? 'Enabled' : 'Hidden'}
                  </button>
                </div>

                {styleConfig.showHillshade && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="hillshade-exag" className="text-slate-600 font-mono text-[11px]">
                        hillshade-exaggeration
                      </label>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {styleConfig.hillshadeExaggeration.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id="hillshade-exag"
                      type="range"
                      min={0.1}
                      max={0.9}
                      step={0.05}
                      value={styleConfig.hillshadeExaggeration}
                      onChange={(e) =>
                        onStyleConfigChange({
                          ...styleConfig,
                          hillshadeExaggeration: Number(e.target.value),
                        })
                      }
                      className="w-full accent-blue-700 cursor-pointer"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Live style.json Preview */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50">
              <div>
                <div className="text-xs font-mono font-semibold text-slate-900">
                  style/style.json
                </div>
                <div className="text-[11px] text-slate-500">
                  Ready for MapLibre GL JS, MapLibre Native iOS/Android & QGIS
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy JSON</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadStyle}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save style.json</span>
                </button>
              </div>
            </div>

            <pre className="p-4 text-xs font-mono leading-relaxed bg-slate-950 text-slate-100 max-h-[600px] overflow-auto">
              {generatedStyleJson}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
