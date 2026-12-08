import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Protocol } from 'pmtiles';
import { Compass, Crosshair, Layers, LocateFixed, Minus, Plus, X } from 'lucide-react';
import type {
  CameraPreset,
  GeoJsonFeatureCollection,
  LayerVisibility,
  MapLayerKey,
  NavigationMode,
  SelectedMapFeature,
  StyleConfig,
} from '../types/svalbard';
import {
  EXPEDITION_ROUTE_COORDS,
  SVALBARD_CAMERA_PRESETS,
  SVALBARD_PLACES_GEOJSON,
  wgs84ToUtm33N,
} from '../data/svalbardGeoData';
import { buildInteractivePreviewStyle, THEME_PALETTES } from '../utils/mapStyleBuilder';

interface SvalbardMapExplorerProps {
  styleConfig: StyleConfig;
  visibility: LayerVisibility;
  bearing: number;
  pitch: number;
  navigationMode: NavigationMode;
  isSimulatingTrack: boolean;
  customPmtilesUrl: string | null;
  customDemPmtilesUrl: string | null;
  onBearingChange: (bearing: number) => void;
  onPitchChange: (pitch: number) => void;
  onResetNorth: () => void;
  onStopSimulation: () => void;
}

interface ProjectedLabel {
  id: string;
  text: string;
  prioritet: number;
  etikett: number;
  navnetype: string;
  x: number;
  y: number;
  coordinates: [number, number];
}

let pmtilesProtocolRegistered = false;
maplibregl.setWorkerUrl(maplibreWorkerUrl);

/**
 * Draws crisp 2x retina TopoSvalbard map symbols & seamless stipple fill patterns
 * onto offscreen canvases and registers them into MapLibre (`toposvalbard-cabin`,
 * `toposvalbard-settlement-major`, `toposvalbard-settlement-minor`,
 * `toposvalbard-moraine-pattern`, `toposvalbard-riverplain-pattern`).
 */
function registerTopoSvalbardSymbols(map: maplibregl.Map, cabinFill: string, cabinStroke: string) {
  const register = (id: string, size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    draw(ctx, size);
    const imgData = ctx.getImageData(0, 0, size, size);
    if (map.hasImage(id)) {
      map.removeImage(id);
    }
    map.addImage(id, imgData, { pixelRatio: 2 });
  };

  // Official TopoSvalbard S100_TekniskSituasjon_p crisp dark square building/cabin marker (20x20 @2x = 10x10 logical)
  register('toposvalbard-cabin', 32, (ctx) => {
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.fillRect(4, 4, 24, 24);
    ctx.fillStyle = cabinStroke;
    ctx.fillRect(6, 6, 20, 20);
    ctx.fillStyle = cabinFill;
    ctx.fillRect(7, 7, 18, 18);
  });

  // Official TopoSvalbard ARC=Ruin gray square with dark outline
  register('toposvalbard-ruin', 32, (ctx) => {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(4, 4, 24, 24);
    ctx.fillStyle = '#4E4E4E';
    ctx.fillRect(6, 6, 20, 20);
    ctx.fillStyle = '#A4A4A4';
    ctx.fillRect(8, 8, 16, 16);
  });

  // Official TopoSvalbard ARC=Tank dark circle
  register('toposvalbard-tank', 32, (ctx) => {
    ctx.beginPath();
    ctx.arc(16, 16, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(16, 16, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#343434';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(16, 16, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#787878';
    ctx.fill();
  });

  // Official TopoSvalbard technical/mine/mast x cross
  register('toposvalbard-tech-x', 32, (ctx) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.lineTo(24, 24);
    ctx.moveTo(24, 8);
    ctx.lineTo(8, 24);
    ctx.stroke();

    ctx.strokeStyle = '#545454';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.lineTo(24, 24);
    ctx.moveTo(24, 8);
    ctx.lineTo(8, 24);
    ctx.stroke();
  });

  // Official TopoSvalbard coastal navigation beacon (ARC=Navigasjonslys/Båke)
  register('toposvalbard-beacon', 32, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(16, 4);
    ctx.lineTo(28, 16);
    ctx.lineTo(16, 28);
    ctx.lineTo(4, 16);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(16, 6);
    ctx.lineTo(26, 16);
    ctx.lineTo(16, 26);
    ctx.lineTo(6, 16);
    ctx.closePath();
    ctx.fillStyle = '#262626';
    ctx.fill();

    ctx.fillStyle = '#E63B32';
    ctx.fillRect(14, 14, 4, 4);
  });

  // Official TopoSvalbard helipad (ARC=Helikopterlandingsplass)
  register('toposvalbard-helipad', 32, (ctx) => {
    ctx.beginPath();
    ctx.arc(16, 16, 12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#2E2E2E';
    ctx.stroke();
    ctx.fillStyle = '#2E2E2E';
    ctx.fillRect(11, 10, 2.5, 12);
    ctx.fillRect(18.5, 10, 2.5, 12);
    ctx.fillRect(11, 15, 10, 2.2);
  });

  // Official TopoSvalbard major settlement marker (Longyearbyen — ringed circle)
  register('toposvalbard-settlement-major', 20, (ctx) => {
    ctx.beginPath();
    ctx.arc(10, 10, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#3C3C3C';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(10, 10, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#C83232';
    ctx.fill();
  });

  // Official TopoSvalbard secondary settlement marker (Ny-Ålesund, Barentsburg, Pyramiden)
  register('toposvalbard-settlement-minor', 16, (ctx) => {
    ctx.beginPath();
    ctx.arc(8, 8, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#3C3C3C';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(8, 8, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#3C3C3C';
    ctx.fill();
  });

  // Seamless 32x32 @2x (16x16 logical) brown stipple pattern for TopoSvalbard moraines
  register('toposvalbard-moraine-pattern', 32, (ctx) => {
    ctx.fillStyle = 'rgba(224, 211, 188, 0.88)';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = 'rgba(120, 98, 74, 0.94)';
    const dots = [
      [4, 4], [14, 2], [24, 6], [8, 12], [20, 12], [28, 16],
      [2, 20], [14, 22], [24, 26], [8, 28], [30, 4], [18, 30],
    ];
    for (const [x, y] of dots) {
      ctx.fillRect(x, y, 2, 2);
    }
  });

  // Seamless 32x32 @2x (16x16 logical) light-blue stipple pattern for braided river plains
  register('toposvalbard-riverplain-pattern', 32, (ctx) => {
    ctx.fillStyle = 'rgba(220, 238, 248, 0.92)';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = 'rgba(88, 185, 245, 0.9)';
    const dots = [
      [4, 6], [16, 4], [26, 8], [10, 16], [22, 18], [4, 26], [18, 28], [28, 24],
    ];
    for (const [x, y] of dots) {
      ctx.fillRect(x, y, 2, 2);
    }
  });
}

function computeSegmentBearing(from: [number, number], to: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from[1]);
  const lat2 = toRad(to[1]);
  const dLon = toRad(to[0] - from[0]);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function SvalbardMapExplorer({
  styleConfig,
  visibility,
  bearing,
  pitch,
  navigationMode,
  isSimulatingTrack,
  customPmtilesUrl,
  customDemPmtilesUrl,
  onBearingChange,
  onPitchChange,
  onResetNorth,
  onStopSimulation,
}: SvalbardMapExplorerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const isExternalSyncRef = useRef(false);

  const [useNativeGlyphs, setUseNativeGlyphs] = useState<boolean>(false);
  const [glyphCheckDone, setGlyphCheckDone] = useState<boolean>(false);
  const [mapReady, setMapReady] = useState<boolean>(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const [zoomReadout, setZoomReadout] = useState<number>(5.4);
  const [cursorCoords, setCursorCoords] = useState<[number, number]>([15.635, 78.223]);
  const [selectedFeature, setSelectedFeature] = useState<SelectedMapFeature | null>(null);
  const [activePresetId, setActivePresetId] = useState<string>('overview');
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);
  const [vesselIndex, setVesselIndex] = useState<number>(0);

  // Check if MapLibre glyph PBF endpoint is reachable; fallback cleanly to projected viewport labels if blocked
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2400);

    fetch('https://demotiles.maplibre.org/font/Noto%20Sans%20Regular/0-255.pbf', {
      method: 'GET',
      signal: controller.signal,
    })
      .then((res) => {
        if (!active) return;
        setUseNativeGlyphs(res.ok);
        setGlyphCheckDone(true);
      })
      .catch(() => {
        if (!active) return;
        setUseNativeGlyphs(false);
        setGlyphCheckDone(true);
      })
      .finally(() => {
        window.clearTimeout(timer);
      });

    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, []);

  const routeGeoJson = useMemo<GeoJsonFeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: 'Isfjorden–Nordenskiöldbreen Navigation Track' },
          geometry: {
            type: 'LineString',
            coordinates: EXPEDITION_ROUTE_COORDS,
          },
        },
      ],
    }),
    []
  );

  const vesselGeoJson = useMemo<GeoJsonFeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: 'Expedition Craft' },
          geometry: {
            type: 'Point',
            coordinates: EXPEDITION_ROUTE_COORDS[vesselIndex] ?? EXPEDITION_ROUTE_COORDS[0],
          },
        },
      ],
    }),
    [vesselIndex]
  );

  const mapStyle = useMemo(
    () =>
      buildInteractivePreviewStyle(styleConfig, visibility, {
        customPmtilesUrl,
        customDemPmtilesUrl,
        useNativeGlyphs,
        routeGeoJson,
        vesselGeoJson,
      }),
    [
      styleConfig,
      visibility,
      customPmtilesUrl,
      customDemPmtilesUrl,
      useNativeGlyphs,
      routeGeoJson,
      vesselGeoJson,
    ]
  );

  // Project S0_Stedsnavn fallback labels when remote glyph PBFs are unavailable
  const updateProjectedLabels = (map: maplibregl.Map) => {
    if (useNativeGlyphs || customPmtilesUrl || !visibility.places) {
      setProjectedLabels([]);
      return;
    }

    const z = map.getZoom();
    const width = map.getContainer().clientWidth;
    const height = map.getContainer().clientHeight;
    const items: ProjectedLabel[] = [];

    for (const f of SVALBARD_PLACES_GEOJSON.features) {
      if (f.geometry.type !== 'Point' || !f.properties) continue;
      const prioritet = Number(f.properties.prioritet ?? 5);
      if (prioritet > styleConfig.maxPriorityLevel) continue;
      // Progressive zoom disclosure mirroring MapLibre vector style rules
      if (prioritet === 3 && z < 5.2) continue;
      if (prioritet === 4 && z < 6.4) continue;
      if (prioritet === 5 && z < 7.4) continue;

      const coords = f.geometry.coordinates as [number, number];
      const pt = map.project(coords);
      if (pt.x < -60 || pt.y < -30 || pt.x > width + 60 || pt.y > height + 30) continue;

      items.push({
        id: `${f.properties.skrivemaate}-${coords[0]}`,
        text: String(f.properties.skrivemaate),
        prioritet,
        etikett: Number(f.properties.etikett ?? 131),
        navnetype: String(f.properties.navnetype ?? 'Stedsnavn'),
        x: pt.x,
        y: pt.y,
        coordinates: coords,
      });
    }

    setProjectedLabels(items);
  };

  // Initialize MapLibre GL map instance once glyph check completes
  useEffect(() => {
    if (!glyphCheckDone || !containerRef.current || mapRef.current) return;

    if (!pmtilesProtocolRegistered) {
      const protocol = new Protocol();
      maplibregl.addProtocol('pmtiles', protocol.tile);
      pmtilesProtocolRegistered = true;
    }

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: mapStyle,
      center: [18.5, 78.55],
      zoom: 5.4,
      bearing,
      pitch,
      minZoom: 3.5,
      maxZoom: 14,
      attributionControl: false,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

    map.on('load', () => {
      const pal = THEME_PALETTES[styleConfig.theme];
      registerTopoSvalbardSymbols(map, pal.cabinFill, pal.cabinStroke);
      setMapReady(true);
      setMapError(null);
      updateProjectedLabels(map);
    });

    map.on('styleimagemissing', () => {
      const pal = THEME_PALETTES[styleConfig.theme];
      registerTopoSvalbardSymbols(map, pal.cabinFill, pal.cabinStroke);
    });

    map.on('error', (ev: maplibregl.ErrorEvent) => {
      if ((customPmtilesUrl || customDemPmtilesUrl) && ev.error?.message) {
        setMapError(`Unable to load PMTiles archive: ${ev.error.message}`);
      }
    });

    map.on('move', () => {
      setZoomReadout(Number(map.getZoom().toFixed(2)));
      updateProjectedLabels(map);
      if (!isExternalSyncRef.current) {
        const nextBearing = ((Math.round(map.getBearing()) % 360) + 360) % 360;
        onBearingChange(nextBearing);
        onPitchChange(Math.round(map.getPitch()));
      }
    });

    map.on('mousemove', (ev: maplibregl.MapMouseEvent) => {
      setCursorCoords([ev.lngLat.lng, ev.lngLat.lat]);
    });

    const clickableLayers = [
      'svalbard-cabins-points',
      'svalbard-tech-symbols',
      'svalbard-spot-heights-label',
      'svalbard-spot-heights-dot',
      'svalbard-places-dots',
      'svalbard-places-major',
      'svalbard-places-secondary',
      'svalbard-place-lines',
      'svalbard-roads-line',
      'svalbard-rivers-line',
      'svalbard-lakes-fill',
      'svalbard-glaciers-fill',
      'svalbard-moraines-fill',
      'svalbard-builtup-fill',
      'svalbard-contours-line',
      'svalbard-land-fill',
    ];

    map.on('click', (ev: maplibregl.MapMouseEvent) => {
      const available = clickableLayers.filter((id) => Boolean(map.getLayer(id)));
      const hits = map.queryRenderedFeatures(ev.point, { layers: available });
      if (!hits.length) {
        setSelectedFeature(null);
        return;
      }

      const top = hits[0];
      const props = (top.properties ?? {}) as Record<string, string | number | boolean | null>;
      const layerId = top.layer.id;

      let layerKey: MapLayerKey = 'land';
      let title = String(props.skrivemaate || props.name || props.ARC || 'Svalbard Feature');
      let subtitle = 'NP_S100_Kartdata';

      if (layerId.includes('place-lines')) {
        layerKey = 'places';
        title = String(props.skrivemaate || 'Stedsnavn');
        subtitle = `NP_S0_Stedsnavn Line · ${props.terrengform || 'River / Glacier / Valley'}`;
      } else if (layerId.includes('places')) {
        layerKey = 'places';
        title = String(props.skrivemaate || 'Stedsnavn');
        subtitle = `NP_S0_Stedsnavn · Prioritet ${props.prioritet ?? '—'}`;
      } else if (layerId.includes('spot-heights')) {
        layerKey = 'contours';
        title = `${props.HOEYDE ?? props.hoyde ?? '—'} m Peak`;
        subtitle = 'NP_S100_SHP · Spot Elevation (S100_Høydepunkt_p)';
      } else if (layerId.includes('cabins') || layerId.includes('tech-symbols')) {
        layerKey = 'cabins';
        title = String(props.name || props.ARC || props.OBJTYPE || 'Building / Cabin');
        subtitle = `NP_S100_SHP · ${props.ARC || props.OBJTYPE || props.type || 'S100_TekniskSituasjon_p'}`;
      } else if (layerId.includes('roads')) {
        layerKey = 'cabins';
        title = String(props.OBJTYPE || 'Road / Track');
        subtitle = 'NP_S100_SHP · Technical Line (S100_TekniskSituasjon_l)';
      } else if (layerId.includes('rivers')) {
        layerKey = 'lakes';
        title = 'River / Stream';
        subtitle = 'NP_S100_SHP · Hydrography (S100_Vann_l)';
      } else if (layerId.includes('glaciers')) {
        layerKey = 'glaciers';
        subtitle = 'NP_S100_SHP · Glacier (S100_Isbreer_f)';
      } else if (layerId.includes('moraines')) {
        layerKey = 'glaciers';
        title = 'Glacial Moraine';
        subtitle = 'NP_S100_SHP · Moraine (S100_Morener_f)';
      } else if (layerId.includes('builtup')) {
        layerKey = 'land';
        title = String(props.KAT || 'Built-Up Area');
        subtitle = 'NP_S100_SHP · Settlement Area (S100_TekniskSituasjon_f)';
      } else if (layerId.includes('lakes')) {
        layerKey = 'lakes';
        subtitle = 'NP_S100_SHP · Freshwater Lake (S100_Vann_f)';
      } else if (layerId.includes('contours')) {
        layerKey = 'contours';
        title = `${props.HOEYDE ?? props.hoyde ?? '—'} m Contour`;
        subtitle = 'NP_S100_SHP · Elevation Line (S100_Koter_l)';
      } else {
        layerKey = 'land';
        subtitle = 'NP_S100_SHP · Land Polygon (S100_Land_f)';
      }

      setSelectedFeature({
        layer: layerKey,
        title,
        subtitle,
        coordinates: [ev.lngLat.lng, ev.lngLat.lat],
        properties: props,
      });
    });

    map.on('mouseenter', 'svalbard-cabins-points', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'svalbard-cabins-points', () => {
      map.getCanvas().style.cursor = 'crosshair';
    });
    map.getCanvas().style.cursor = 'crosshair';

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glyphCheckDone]);

  // Apply style/theme/layer/PMTiles updates cleanly without recreating WebGL context
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    setMapError(null);
    map.setStyle(mapStyle);
    const onStyleReady = () => {
      const pal = THEME_PALETTES[styleConfig.theme];
      registerTopoSvalbardSymbols(map, pal.cabinFill, pal.cabinStroke);
      updateProjectedLabels(map);
    };
    map.once('styledata', onStyleReady);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapStyle]);

  // Auto-fly to Longyearbyen detail view when loading a live PMTiles archive
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !customPmtilesUrl) return;
    map.flyTo({
      center: [15.635, 78.21],
      zoom: 11,
      bearing: 0,
      pitch: 0,
      duration: 900,
    });
  }, [customPmtilesUrl]);

  // Update fallback projected labels when visibility / priority / bearing changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    updateProjectedLabels(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibility.places, styleConfig.maxPriorityLevel, useNativeGlyphs, customPmtilesUrl, mapReady]);

  // Sync external bearing & pitch controls into MapLibre
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const currentBearing = ((Math.round(map.getBearing()) % 360) + 360) % 360;
    const currentPitch = Math.round(map.getPitch());
    if (Math.abs(currentBearing - bearing) < 1 && Math.abs(currentPitch - pitch) < 1) return;

    isExternalSyncRef.current = true;
    map.jumpTo({ bearing, pitch });
    updateProjectedLabels(map);
    window.requestAnimationFrame(() => {
      isExternalSyncRef.current = false;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bearing, pitch]);

  // Update vessel GeoJSON source smoothly during track simulation
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource('expeditionVessel') as maplibregl.GeoJSONSource | undefined;
    if (source) {
      source.setData(vesselGeoJson);
    }
  }, [vesselGeoJson, mapReady]);

  // Course-Up automated polar navigation track simulation
  useEffect(() => {
    if (!isSimulatingTrack) return;

    const map = mapRef.current;
    if (!map) return;

    let step = vesselIndex;
    const advance = () => {
      const nextStep = (step + 1) % EXPEDITION_ROUTE_COORDS.length;
      const from = EXPEDITION_ROUTE_COORDS[step];
      const to = EXPEDITION_ROUTE_COORDS[nextStep];
      const heading = Math.round(computeSegmentBearing(from, to));

      step = nextStep;
      setVesselIndex(nextStep);

      const targetBearing = navigationMode === 'course-up' ? heading : 0;
      const targetPitch = navigationMode === 'course-up' ? 38 : 0;

      isExternalSyncRef.current = true;
      onBearingChange(targetBearing);
      onPitchChange(targetPitch);

      map.easeTo({
        center: to,
        zoom: 8.6,
        bearing: targetBearing,
        pitch: targetPitch,
        duration: 1450,
        easing: (t: number) => t,
      });

      window.setTimeout(() => {
        isExternalSyncRef.current = false;
      }, 1500);
    };

    advance();
    const interval = window.setInterval(advance, 1750);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSimulatingTrack, navigationMode]);

  const handleSelectPreset = (preset: CameraPreset) => {
    onStopSimulation();
    setActivePresetId(preset.id);
    const map = mapRef.current;
    if (!map) return;

    isExternalSyncRef.current = true;
    onBearingChange(preset.bearing);
    onPitchChange(preset.pitch);
    map.flyTo({
      center: preset.center,
      zoom: preset.zoom,
      bearing: preset.bearing,
      pitch: preset.pitch,
      duration: 900,
    });
    window.setTimeout(() => {
      isExternalSyncRef.current = false;
    }, 950);
  };

  const utm = useMemo(() => wgs84ToUtm33N(cursorCoords[0], cursorCoords[1]), [cursorCoords]);
  const palette = THEME_PALETTES[styleConfig.theme];
  const isDarkTheme = styleConfig.theme === 'polar-night';

  return (
    <div className="relative flex-1 flex flex-col min-h-[560px] h-full bg-slate-100 overflow-hidden">
      {/* Top Camera Preset Bar */}
      <div className="flex items-center justify-between gap-4 px-4 py-2.5 bg-white border-b border-slate-200 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          {SVALBARD_CAMERA_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
          <span>
            {customPmtilesUrl && customDemPmtilesUrl
              ? 'Live Vector + NP DTM20 PMTiles'
              : customPmtilesUrl
              ? 'Live PMTiles Source'
              : customDemPmtilesUrl
              ? 'Preview + NP DTM20 PMTiles'
              : 'Embedded S100 + S0 Preview'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Align: {styleConfig.textRotationAlignment}</span>
        </div>
      </div>

      {/* MapLibre Canvas Stage */}
      <div className="relative flex-1 w-full min-h-[480px]">
        <div ref={containerRef} className="absolute inset-0 w-full h-full" />

        {/* Projected upright/map-aligned label fallback layer when remote glyph PBFs are offline */}
        {!useNativeGlyphs && !customPmtilesUrl && visibility.places && projectedLabels.length > 0 && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-[5]">
            {projectedLabels.map((lbl) => {
              const rotateDeg =
                styleConfig.textRotationAlignment === 'viewport' ? 0 : -bearing;
              const isMajor = lbl.prioritet <= 2;
              const isWaterOrGlacier = lbl.etikett >= 200;
              const textColor = isWaterOrGlacier
                ? palette.textWater
                : isMajor
                ? palette.textPrimary
                : palette.textSecondary;
              const haloColor = isWaterOrGlacier ? palette.textWaterHalo : palette.textHalo;
              return (
                <button
                  key={lbl.id}
                  type="button"
                  onClick={() =>
                    setSelectedFeature({
                      layer: 'places',
                      title: lbl.text,
                      subtitle: `NP_S0_Stedsnavn · Prioritet ${lbl.prioritet}`,
                      coordinates: lbl.coordinates,
                      properties: {
                        skrivemaate: lbl.text,
                        prioritet: lbl.prioritet,
                        etikett: lbl.etikett,
                        navnetype: lbl.navnetype,
                        source: 'S0_Stedsnavn',
                      },
                    })
                  }
                  style={{
                    transform: `translate(${lbl.x}px, ${lbl.y}px) translate(-50%, -115%) rotate(${rotateDeg}deg)`,
                    color: textColor,
                    textShadow: isDarkTheme
                      ? `0 0 4px ${haloColor}, 0 0 2px ${haloColor}`
                      : `0 0 3px ${haloColor}, 0 0 2px ${haloColor}, 0 1px 0 ${haloColor}`,
                  }}
                  className={`pointer-events-auto absolute top-0 left-0 whitespace-nowrap select-none cursor-pointer transition-opacity hover:underline ${
                    isMajor
                      ? 'text-[12px] font-semibold tracking-wide'
                      : 'text-[11px] font-medium'
                  }`}
                >
                  {lbl.text}
                </button>
              );
            })}
          </div>
        )}

        {/* Map Error Banner (if invalid custom PMTiles URL) */}
        {mapError && (
          <div className="absolute top-4 left-4 right-16 z-20 max-w-xl bg-rose-50 border border-rose-200 text-rose-900 px-4 py-3 rounded-lg text-xs flex items-center justify-between gap-3">
            <span>{mapError}</span>
            <button
              type="button"
              onClick={() => setMapError(null)}
              className="text-rose-700 hover:text-rose-950 font-medium cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Top-Right Compass & Zoom Instrument Cluster */}
        <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
          <button
            type="button"
            onClick={onResetNorth}
            title="Reset heading to North-Up (0°)"
            className="w-11 h-11 bg-white/95 hover:bg-white border border-slate-300 rounded-lg flex flex-col items-center justify-center text-slate-900 transition-colors cursor-pointer"
          >
            <Compass
              className="w-5 h-5 text-blue-700 transition-transform duration-150"
              style={{ transform: `rotate(${-bearing}deg)` }}
            />
            <span className="text-[10px] font-mono tabular-nums leading-none mt-0.5 text-slate-600">
              {String(bearing).padStart(3, '0')}°
            </span>
          </button>

          <div className="bg-white/95 border border-slate-300 rounded-lg overflow-hidden flex flex-col">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn({ duration: 200 })}
              aria-label="Zoom in"
              className="w-11 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 border-b border-slate-200 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut({ duration: 200 })}
              aria-label="Zoom out"
              className="w-11 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 border-b border-slate-200 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleSelectPreset(SVALBARD_CAMERA_PRESETS[0])}
              aria-label="Reset Svalbard extent"
              title="Fit Svalbard archipelago"
              className="w-11 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom-Left Coordinate & CRS Readout HUD */}
        <div className="absolute bottom-4 left-4 z-10 bg-white/95 border border-slate-300 rounded-lg px-3.5 py-2.5 text-xs text-slate-700 max-w-full">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
            <div className="flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              <span className="text-slate-500">EPSG:4326</span>
              <span className="font-medium text-slate-900">
                {cursorCoords[1].toFixed(4)}° N, {cursorCoords[0].toFixed(4)}° E
              </span>
            </div>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              |
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">EPSG:25833</span>
              <span className="font-medium text-slate-900">
                {utm.easting.toLocaleString('en-US')} E · {utm.northing.toLocaleString('en-US')} N
              </span>
            </div>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              |
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Zoom</span>
              <span className="font-medium text-slate-900">z{zoomReadout.toFixed(1)}</span>
            </div>
          </div>
        </div>

        {/* Interactive Feature Inspector Drawer (when user clicks any place, cabin, glacier, lake, or contour) */}
        {selectedFeature && (
          <div className="absolute top-4 left-4 z-20 w-80 bg-white border border-slate-300 rounded-lg overflow-hidden">
            <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 truncate">{selectedFeature.subtitle}</p>
                <h3 className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                  {selectedFeature.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFeature(null)}
                aria-label="Close feature inspector"
                className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 font-mono tabular-nums text-[11px] bg-slate-50 border border-slate-200 rounded-md p-2.5">
                <div>
                  <div className="text-slate-500">WGS84 (4326)</div>
                  <div className="text-slate-900 mt-0.5">
                    {selectedFeature.coordinates[1].toFixed(4)}°N, {selectedFeature.coordinates[0].toFixed(4)}°E
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">UTM33N (25833)</div>
                  <div className="text-slate-900 mt-0.5">
                    {(() => {
                      const ptUtm = wgs84ToUtm33N(
                        selectedFeature.coordinates[0],
                        selectedFeature.coordinates[1]
                      );
                      return `${ptUtm.easting}E, ${ptUtm.northing}N`;
                    })()}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-slate-500 font-medium mb-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Vector Tile Attributes</span>
                </div>
                <dl className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                  {Object.entries(selectedFeature.properties).map(([key, value]) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-3 px-2.5 py-1.5"
                    >
                      <dt className="font-mono text-slate-500">{key}</dt>
                      <dd className="font-mono text-slate-900 font-medium truncate">
                        {String(value ?? '—')}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
