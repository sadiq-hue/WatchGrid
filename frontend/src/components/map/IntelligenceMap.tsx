'use client'

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { Feature, FeatureCollection, Geometry, LineString, Polygon } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import { City, Incident, AlertZone, InfrastructureNode, NetworkRoute } from '@/types/map';
import { CITIES } from '@/data/cities';
import { INCIDENTS, SEVERITY_COLORS } from '@/data/incidents';
import { ALERT_ZONES, ZONE_STATUS_LABELS } from '@/data/alertZones';
import { INFRASTRUCTURE_NODES, NODE_STATUS_COLORS } from '@/data/infrastructureNodes';
import { NETWORK_ROUTES, ROUTE_STATUS_COLORS } from '@/data/networkRoutes';
import { useMapLayers, useMapSelection, useMapData } from '@/hooks/useMapLayers';

// Configure MapLibre worker for CSP compliance before any map initialization
if (typeof window !== 'undefined') {
  try {
    // Use the CSP-compliant worker bundled with maplibre-gl
    maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');
  } catch (e) {
    console.warn('[WATCHGRID MAP] Failed to set CSP worker URL:', e);
  }
}

interface IntelligenceMapProps {
  className?: string;
  onFeatureSelect?: (type: string, data: any) => void;
  onFeatureDeselect?: () => void;
  operationalFeatures?: FeatureCollection<Geometry>;
  focusedFeatureId?: string;
  layerState?: ReturnType<typeof useMapLayers>['layers'];
}

const MAP_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    'osm-raster': {
      type: 'raster',
      tiles: [
        'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png',
        'https://b.tile.openstreetmap.org/{z}/{x}/{y}.png',
        'https://c.tile.openstreetmap.org/{z}/{x}/{y}.png'
      ],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap contributors',
      maxzoom: 19
    }
  },
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#080D14' }
    },
    {
      id: 'osm-raster',
      type: 'raster',
      source: 'osm-raster',
      minzoom: 0,
      maxzoom: 19
    }
  ]
};

const CENTER: [number, number] = [36.8219, -1.2921];
const ZOOM = 5.5;

export function IntelligenceMap({ className = '', onFeatureSelect, onFeatureDeselect, operationalFeatures, focusedFeatureId, layerState }: IntelligenceMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const popup = useRef<maplibregl.Popup | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<{ message: string; type: string; recoverable: boolean } | null>(null);

  const localLayers = useMapLayers();
  const layers = layerState ?? localLayers.layers;

  const operationalFeaturesRef = useRef(operationalFeatures);
  useEffect(() => {
    operationalFeaturesRef.current = operationalFeatures;
  }, [operationalFeatures]);
  const { selection, selectFeature, clearSelection } = useMapSelection();
  const { cities, incidents, alertZones, infrastructureNodes, networkRoutes } = useMapData();

  useEffect(() => {
    if (!mapLoaded || !focusedFeatureId) return;
    const feature = operationalFeatures?.features.find((item) => item.id === focusedFeatureId);
    if (feature?.geometry.type === 'Point') map.current?.flyTo({ center: feature.geometry.coordinates.slice(0, 2) as [number, number], zoom: 12 });
  }, [mapLoaded, focusedFeatureId, operationalFeatures]);

  useEffect(() => {
    if (!mapLoaded || !operationalFeatures) return;
    const source = map.current?.getSource('operational-intelligence') as maplibregl.GeoJSONSource | undefined;
    if (source) {
      source.setData(operationalFeatures);
    }
  }, [mapLoaded, operationalFeatures]);

  // Dynamically add/remove Mapbox satellite raster layer when toggled
  useEffect(() => {
    if (!mapLoaded || !map.current) return;
    const mapInstance = map.current;
    // No token needed - satellite tiles are proxied through the API

      if (layers.satellite) {
        if (!mapInstance.getSource('satellite-raster')) {
          mapInstance.addSource('satellite-raster', {
            type: 'raster',
            tiles: [`http://127.0.0.1:4000/api/v1/satellite/tile/{z}/{x}/{y}`],
            tileSize: 256,
            attribution: '&copy; Mapbox',
            maxzoom: 22
          });
        }
      if (!mapInstance.getLayer('satellite-raster')) {
        mapInstance.addLayer({
          id: 'satellite-raster',
          type: 'raster',
          source: 'satellite-raster',
          minzoom: 0,
          maxzoom: 22
        }, 'osm-raster');
      }
      mapInstance.setLayoutProperty('satellite-raster', 'visibility', 'visible');
      if (mapInstance.getLayer('osm-raster')) {
        mapInstance.setLayoutProperty('osm-raster', 'visibility', 'none');
      }
    } else {
      if (mapInstance.getLayer('satellite-raster')) {
        mapInstance.setLayoutProperty('satellite-raster', 'visibility', 'none');
      }
      if (mapInstance.getLayer('osm-raster')) {
        mapInstance.setLayoutProperty('osm-raster', 'visibility', 'visible');
      }
    }
  }, [mapLoaded, layers.satellite]);

  const initializeMap = useCallback(() => {
    if (map.current || !mapContainer.current) return;

    const container = mapContainer.current;
    if (container.offsetWidth === 0 || container.offsetHeight === 0) {
      console.warn('[WATCHGRID MAP] Container has zero dimensions, retrying...');
      setTimeout(initializeMap, 100);
      return;
    }

    // Check WebGL support
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) {
      console.error('[WATCHGRID MAP] WebGL not supported');
      setMapError({ message: 'WebGL is not supported in this browser', type: 'MAP_WEBGL_ERROR', recoverable: false });
      return;
    }

    try {
      const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
      const newMap = new maplibregl.Map({
        container: mapContainer.current,
        style: MAP_STYLE,
        center: CENTER,
        zoom: ZOOM,
        attributionControl: false,
        canvasContextAttributes: { preserveDrawingBuffer: true },
        transformRequest: (url: string) => {
          if (url.startsWith('mapbox://')) {
            const path = url.replace('mapbox://', '');
            if (path.startsWith('sprites/')) {
              return { url: `https://api.mapbox.com/styles/v1/${path.replace('sprites/', '')}/sprite?access_token=${token}` };
            }
            if (path.startsWith('fonts/')) {
              return { url: `https://api.mapbox.com/fonts/v1/${path.replace('fonts/', '')}?access_token=${token}` };
            }
            if (path.startsWith('tiles/')) {
              return { url: `https://api.mapbox.com/${path}?access_token=${token}` };
            }
          }
          return { url };
        }
      });

      newMap.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      newMap.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');

      newMap.on('load', () => {
        console.log('[WATCHGRID MAP] Map loaded successfully');
        setMapLoaded(true);
        addMapLayers(newMap);
        updateLayerVisibility(newMap);
      });

      // Style load handler removed - not needed with raster tile approach

      newMap.on('error', (e: any) => {
        const error = e?.error ?? e;
        const errorMessage = error?.message ?? 'Unknown map error';
        console.error('[WATCHGRID MAP ERROR]', errorMessage);
        const errorMsg = errorMessage.toLowerCase();
        if (errorMsg.includes('satellite') || errorMsg.includes('mapbox')) {
          // Satellite tile failure - fall back to OSM silently
          console.warn('[WATCHGRID MAP] Satellite tiles unavailable, falling back to OSM');
          if (map.current?.getLayer('osm-raster')) {
            map.current.setLayoutProperty('osm-raster', 'visibility', 'visible');
          }
          if (map.current?.getLayer('satellite-raster')) {
            map.current.setLayoutProperty('satellite-raster', 'visibility', 'none');
          }
        } else if (errorMsg.includes('tile') || errorMsg.includes('source')) {
          console.warn('[WATCHGRID MAP WARNING] Tile loading issue:', errorMessage);
        } else if (errorMsg.includes('webgl') || errorMsg.includes('context')) {
          setMapError({ message: errorMessage, type: 'MAP_WEBGL_ERROR', recoverable: false });
        } else {
          console.warn('[WATCHGRID MAP WARNING] Unhandled map error:', errorMessage);
        }
      });

      newMap.on('styledata', (e) => {
        // Handle style data loading errors
        const styleError = 'error' in e ? e.error : undefined;
        if (e.dataType === 'style' && styleError) {
          console.error('[WATCHGRID MAP STYLE ERROR]', styleError);
        }
      });
      newMap.on('sourcedata', (e) => {
        // Handle source data loading errors
        const sourceError = 'error' in e ? e.error : undefined;
        if (e.dataType === 'source' && sourceError) {
          console.error('[WATCHGRID MAP SOURCE ERROR]', {
            sourceId: e.sourceId,
            error: sourceError,
          });
        }
      });

      map.current = newMap;
    } catch (error) {
      console.error('[WATCHGRID MAP] Failed to initialize map:', error);
      setMapError({ message: error instanceof Error ? error.message : 'Map initialization failed', type: 'MAP_INITIALIZATION_ERROR', recoverable: true });
    }
  }, []);

  const addMapLayers = useCallback((mapInstance: maplibregl.Map) => {
    if (mapInstance.getSource('operational-intelligence')) return;
    // Add city markers
    mapInstance.addSource('operational-intelligence', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] }
    });
    mapInstance.addLayer({
      id: 'operational-intelligence',
      type: 'circle',
      source: 'operational-intelligence',
      filter: ['all', ['==', ['geometry-type'], 'Point'], ['==', ['get', 'kind'], 'observation']],
      paint: {
        'circle-radius': 7,
        'circle-color': ['match', ['get', 'severity'], 'critical', '#E05252', 'high', '#F0B44C', 'medium', '#26C6DA', '#42B883'],
        'circle-stroke-color': '#E6EDF3',
        'circle-stroke-width': 1
      }
    });
    mapInstance.addLayer({
      id: 'tenant-watch-areas-fill',
      type: 'fill',
      source: 'operational-intelligence',
      filter: ['all', ['==', ['get', 'kind'], 'watch_area'], ['in', ['geometry-type'], ['literal', ['Polygon', 'MultiPolygon']]]],
      paint: { 'fill-color': '#E5A93B', 'fill-opacity': 0.13 }
    });
    mapInstance.addLayer({
      id: 'tenant-watch-areas-border',
      type: 'line',
      source: 'operational-intelligence',
      filter: ['==', ['get', 'kind'], 'watch_area'],
      paint: { 'line-color': '#E5A93B', 'line-width': 2, 'line-dasharray': [3, 2] }
    });
    mapInstance.addLayer({
      id: 'tenant-asset-routes',
      type: 'line',
      source: 'operational-intelligence',
      filter: ['all', ['==', ['get', 'kind'], 'asset'], ['in', ['geometry-type'], ['literal', ['LineString', 'MultiLineString']]]],
      paint: { 'line-color': '#26C6DA', 'line-width': 3, 'line-opacity': 0.85 }
    });
    mapInstance.addLayer({
      id: 'tenant-assets',
      type: 'circle',
      source: 'operational-intelligence',
      filter: ['all', ['==', ['get', 'kind'], 'asset'], ['==', ['geometry-type'], 'Point']],
      paint: {
        'circle-radius': ['match', ['get', 'criticality'], 'critical', 10, 'high', 8, 7],
        'circle-color': ['match', ['get', 'criticality'], 'critical', '#E05252', 'high', '#E5A93B', 'medium', '#26C6DA', '#42B883'],
        'circle-stroke-color': '#F0F4F8',
        'circle-stroke-width': 2
      }
    });
    // Asset influence circle (larger, semi-transparent)
    mapInstance.addLayer({
      id: 'tenant-asset-influence',
      type: 'circle',
      source: 'operational-intelligence',
      filter: ['all', ['==', ['get', 'kind'], 'asset'], ['==', ['geometry-type'], 'Point']],
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 15, 14, 25, 16, 40, 18, 60],
        'circle-color': ['match', ['get', 'criticality'], 'critical', '#E05252', 'high', '#E5A93B', 'medium', '#26C6DA', '#42B883'],
        'circle-opacity': 0.25,
        'circle-stroke-color': ['match', ['get', 'criticality'], 'critical', '#E05252', 'high', '#E5A93B', 'medium', '#26C6DA', '#42B883'],
        'circle-stroke-width': 2,
        'circle-stroke-opacity': 0.6
      }
    }, 'tenant-assets');

    // Add city markers
    mapInstance.addLayer({ id: 'tenant-incidents', type: 'circle', source: 'operational-intelligence',
      filter: ['all', ['==', ['get', 'kind'], 'incident'], ['==', ['geometry-type'], 'Point']],
      paint: { 'circle-radius': 10, 'circle-color': ['match', ['get', 'severity'], 'critical', '#E05252', 'high', '#F0B44C', '#26C6DA'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
    mapInstance.addLayer({ id: 'tenant-area-points', type: 'circle', source: 'operational-intelligence',
      filter: ['all', ['==', ['get', 'kind'], 'watch_area'], ['==', ['geometry-type'], 'Point']],
      paint: { 'circle-radius': 8, 'circle-color': '#E5A93B', 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' } });
    mapInstance.addLayer({ id: 'tenant-asset-polygons', type: 'fill', source: 'operational-intelligence',
      filter: ['all', ['==', ['get', 'kind'], 'asset'], ['==', ['geometry-type'], 'Polygon']],
      paint: { 'fill-color': '#26C6DA', 'fill-opacity': 0.3, 'fill-outline-color': '#fff' } });
    mapInstance.addSource('cities', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: CITIES.map(city => ({
          type: 'Feature',
          properties: { ...city },
          geometry: { type: 'Point', coordinates: city.coordinates }
        }))
      }
    });

    mapInstance.addLayer({
      id: 'city-markers',
      type: 'circle',
      source: 'cities',
      filter: ['==', '$type', 'Point'],
      paint: {
        'circle-radius': 6,
        'circle-color': '#26C6DA',
        'circle-stroke-width': 2,
        'circle-stroke-color': '#080D14'
      }
    });

    mapInstance.addLayer({
      id: 'city-labels',
      type: 'symbol',
      source: 'cities',
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Open Sans SemiBold', 'Arial Unicode MS Bold'],
        'text-size': 11,
        'text-offset': [0, 1.5],
        'text-anchor': 'top'
      },
      paint: {
        'text-color': '#E6EDF3',
        'text-halo-color': '#080D14',
        'text-halo-width': 2
      }
    });

    // Add incident markers
    mapInstance.addSource('incidents', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: (process.env.NEXT_PUBLIC_COMMAND_DEMO_FALLBACK === 'true' ? INCIDENTS : []).map(incident => ({
          type: 'Feature',
          properties: { ...incident },
          geometry: { type: 'Point', coordinates: incident.coordinates }
        }))
      }
    });

    mapInstance.addLayer({
      id: 'incident-markers',
      type: 'circle',
      source: 'incidents',
      filter: ['==', '$type', 'Point'],
      paint: {
        'circle-radius': 10,
        'circle-color': ['match', ['get', 'severity'], 'critical', '#E05252', 'high', '#F0B44C', 'medium', '#F0B44C', 'low', '#26C6DA', '#8B9BAA'],
        'circle-stroke-width': 2,
        'circle-stroke-color': '#080D14'
      }
    });

    mapInstance.addLayer({
      id: 'incident-severity-rings',
      type: 'circle',
      source: 'incidents',
      filter: ['==', '$type', 'Point'],
      paint: {
        'circle-radius': 18,
        'circle-color': ['match', ['get', 'severity'], 'critical', '#E05252', 'high', '#F0B44C', 'medium', '#F0B44C', 'low', '#26C6DA', '#8B9BAA'],
        'circle-opacity': 0.15,
        'circle-stroke-width': 1,
        'circle-stroke-color': ['match', ['get', 'severity'], 'critical', '#E05252', 'high', '#F0B44C', 'medium', '#F0B44C', 'low', '#26C6DA', '#8B9BAA'],
        'circle-stroke-opacity': 0.4
      }
    });

    // Add alert zones
    mapInstance.addSource('alert-zones', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: (process.env.NEXT_PUBLIC_COMMAND_DEMO_FALLBACK === 'true' ? ALERT_ZONES : []).map(zone => ({
          type: 'Feature',
          properties: { ...zone },
          geometry: { type: 'Polygon', coordinates: [zone.coordinates] }
        }))
      }
    });

    mapInstance.addLayer({
      id: 'alert-zones-fill',
      type: 'fill',
      source: 'alert-zones',
      paint: {
        'fill-color': ['get', 'color'],
        'fill-opacity': 0.15
      }
    });

    mapInstance.addLayer({
      id: 'alert-zones-border',
      type: 'line',
      source: 'alert-zones',
      paint: {
        'line-color': ['get', 'color'],
        'line-width': 2,
        'line-dasharray': [4, 4]
      }
    });

    // Add infrastructure nodes
    mapInstance.addSource('infrastructure-nodes', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: (process.env.NEXT_PUBLIC_COMMAND_DEMO_FALLBACK === 'true' ? INFRASTRUCTURE_NODES : []).map(node => ({
          type: 'Feature',
          properties: { ...node },
          geometry: { type: 'Point', coordinates: node.coordinates }
        }))
      }
    });

    mapInstance.addLayer({
      id: 'infrastructure-nodes',
      type: 'circle',
      source: 'infrastructure-nodes',
      filter: ['==', '$type', 'Point'],
      paint: {
        'circle-radius': 8,
        'circle-color': ['match', ['get', 'status'], 'operational', '#42B883', 'degraded', '#F0B44C', 'offline', '#E05252', '#8B9BAA'],
        'circle-stroke-width': 2,
        'circle-stroke-color': '#080D14'
      }
    });

    // Add network routes
    const routeFeatures: Feature<LineString, NetworkRoute>[] = NETWORK_ROUTES.flatMap(route => {
      const fromNode = INFRASTRUCTURE_NODES.find(n => n.id === route.from);
      const toNode = INFRASTRUCTURE_NODES.find(n => n.id === route.to);
      if (!fromNode || !toNode) return [];
      return [{
        type: 'Feature',
        properties: route,
        geometry: {
          type: 'LineString',
          coordinates: [fromNode.coordinates, toNode.coordinates]
        }
      }];
    });

    mapInstance.addSource('network-routes', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: process.env.NEXT_PUBLIC_COMMAND_DEMO_FALLBACK === 'true' ? routeFeatures : []
      }
    });

    mapInstance.addLayer({
      id: 'network-routes',
      type: 'line',
      source: 'network-routes',
      paint: {
        'line-color': ['match', ['get', 'status'], 'healthy', '#42B883', 'degraded', '#F0B44C', 'offline', '#E05252', '#8B9BAA'],
        'line-width': 2,
        'line-dasharray': ['case', ['==', ['get', 'status'], 'degraded'], ['literal', [8, 4]], ['literal', [0, 0]]]
      }
    });

    // Add country boundaries (simplified)
    addCountryBoundaries(mapInstance);

    // Add click handlers
    addClickHandlers(mapInstance);
  }, []);

  const addCountryBoundaries = useCallback((mapInstance: maplibregl.Map) => {
    // Simplified country boundaries for Kenya, Uganda, Tanzania, Rwanda
    const countries: FeatureCollection<Polygon, { name: string; iso: string }> = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: 'Kenya', iso: 'KE' },
          geometry: {
            type: 'Polygon',
            coordinates: [[
              [33.9, -4.7], [41.9, -4.7], [41.9, 4.7], [33.9, 4.7], [33.9, -4.7]
            ]]
          }
        },
        {
          type: 'Feature',
          properties: { name: 'Uganda', iso: 'UG' },
          geometry: {
            type: 'Polygon',
            coordinates: [[
              [29.5, -1.5], [35.0, -1.5], [35.0, 4.2], [29.5, 4.2], [29.5, -1.5]
            ]]
          }
        },
        {
          type: 'Feature',
          properties: { name: 'Tanzania', iso: 'TZ' },
          geometry: {
            type: 'Polygon',
            coordinates: [[
              [29.5, -11.7], [40.5, -11.7], [40.5, -1.0], [29.5, -1.0], [29.5, -11.7]
            ]]
          }
        },
        {
          type: 'Feature',
          properties: { name: 'Rwanda', iso: 'RW' },
          geometry: {
            type: 'Polygon',
            coordinates: [[
              [28.8, -2.8], [30.9, -2.8], [30.9, -1.0], [28.8, -1.0], [28.8, -2.8]
            ]]
          }
        }
      ]
    };

    mapInstance.addSource('countries', { type: 'geojson', data: countries });

    mapInstance.addLayer({
      id: 'country-borders',
      type: 'line',
      source: 'countries',
      paint: {
        'line-color': '#263746',
        'line-width': 1.5,
        'line-dasharray': [4, 4]
      }
    });

    mapInstance.addLayer({
      id: 'country-labels',
      type: 'symbol',
      source: 'countries',
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
        'text-size': 14,
        'text-anchor': 'center'
      },
      paint: {
        'text-color': '#8B9BAA',
        'text-halo-color': '#080D14',
        'text-halo-width': 2
      }
    });
  }, []);

  const addClickHandlers = useCallback((mapInstance: maplibregl.Map) => {
    const handleClick = (e: maplibregl.MapMouseEvent) => {
      const features = mapInstance.queryRenderedFeatures(e.point, {
        layers: ['tenant-asset-influence', 'tenant-incidents', 'tenant-area-points', 'tenant-asset-polygons', 'tenant-assets', 'tenant-asset-routes', 'tenant-watch-areas-fill', 'tenant-watch-areas-border', 'operational-intelligence', 'city-markers', 'incident-markers', 'infrastructure-nodes', 'alert-zones-fill', 'network-routes']
      });

      if (features.length > 0) {
        const feature = features.find((item) => item.layer.id.startsWith('tenant-')) ?? features[0];
        const props = feature.properties ?? {};

        if (feature.layer.id === 'operational-intelligence' || feature.layer.id.startsWith('tenant-')) {
          onFeatureSelect?.(String(props.kind ?? 'observation'), props);
        } else if (feature.layer.id === 'city-markers' || feature.layer.id === 'city-labels') {
          const city = CITIES.find(item => item.id === props.id);
          if (!city) return;
          selectFeature('city', city);
          onFeatureSelect?.('city', city);
        } else if (feature.layer.id === 'incident-markers' || feature.layer.id === 'incident-severity-rings') {
          const incident = INCIDENTS.find(item => item.id === props.id);
          if (!incident) return;
          selectFeature('incident', incident);
          onFeatureSelect?.('incident', incident);
        } else if (feature.layer.id === 'infrastructure-nodes') {
          const node = INFRASTRUCTURE_NODES.find(item => item.id === props.id);
          if (!node) return;
          selectFeature('infrastructureNode', node);
          onFeatureSelect?.('infrastructureNode', node);
        } else if (feature.layer.id === 'alert-zones-fill' || feature.layer.id === 'alert-zones-border') {
          const zone = ALERT_ZONES.find(item => item.id === props.id);
          if (!zone) return;
          selectFeature('alertZone', zone);
          onFeatureSelect?.('alertZone', zone);
        } else if (feature.layer.id === 'network-routes') {
          const route = NETWORK_ROUTES.find(item => item.from === props.from && item.to === props.to);
          if (!route) return;
          selectFeature('networkRoute', route);
          onFeatureSelect?.('networkRoute', route);
        }
      } else {
        clearSelection();
        onFeatureDeselect?.();
      }
    };

    mapInstance.on('click', handleClick);

    // Hover effects
    mapInstance.on('mouseenter', 'city-markers', () => mapInstance.getCanvas().style.cursor = 'pointer');
    mapInstance.on('mouseleave', 'city-markers', () => mapInstance.getCanvas().style.cursor = '');
    mapInstance.on('mouseenter', 'incident-markers', () => mapInstance.getCanvas().style.cursor = 'pointer');
    mapInstance.on('mouseleave', 'incident-markers', () => mapInstance.getCanvas().style.cursor = '');
    mapInstance.on('mouseenter', 'infrastructure-nodes', () => mapInstance.getCanvas().style.cursor = 'pointer');
    mapInstance.on('mouseleave', 'infrastructure-nodes', () => mapInstance.getCanvas().style.cursor = '');
    mapInstance.on('mouseenter', 'alert-zones-fill', () => mapInstance.getCanvas().style.cursor = 'pointer');
    mapInstance.on('mouseleave', 'alert-zones-fill', () => mapInstance.getCanvas().style.cursor = '');
    mapInstance.on('mouseenter', 'network-routes', () => mapInstance.getCanvas().style.cursor = 'pointer');
    mapInstance.on('mouseleave', 'network-routes', () => mapInstance.getCanvas().style.cursor = '');
    for (const layer of ['tenant-assets', 'tenant-asset-routes', 'tenant-watch-areas-fill']) {
      mapInstance.on('mouseenter', layer, () => mapInstance.getCanvas().style.cursor = 'pointer');
      mapInstance.on('mouseleave', layer, () => mapInstance.getCanvas().style.cursor = '');
    }
  }, [selectFeature, clearSelection, onFeatureSelect, onFeatureDeselect]);

  const updateLayerVisibility = useCallback((mapInstance: maplibregl.Map) => {
    if (!mapInstance) return;

    const layerGroups = {
      satellite: ['city-markers', 'city-labels', 'country-borders', 'country-labels'],
      tactical: ['incident-markers', 'incident-severity-rings', 'alert-zones-fill', 'alert-zones-border', 'tenant-incidents', 'operational-intelligence'],
      infrastructure: ['infrastructure-nodes', 'network-routes', 'tenant-assets', 'tenant-asset-influence', 'tenant-asset-routes', 'tenant-watch-areas-fill', 'tenant-watch-areas-border', 'tenant-area-points', 'tenant-asset-polygons']
    };

    Object.entries(layerGroups).forEach(([layerName, layerIds]) => {
      const visible = layers[layerName as keyof typeof layers] ? 'visible' : 'none';
      layerIds.forEach(id => {
        if (mapInstance.getLayer(id)) {
          mapInstance.setLayoutProperty(id, 'visibility', visible);
        }
      });
    });
    // OSM basemap always visible
    if (mapInstance.getLayer('osm-raster')) {
      mapInstance.setLayoutProperty('osm-raster', 'visibility', 'visible');
    }
  }, [layers]);

  useEffect(() => {
    initializeMap();
    return () => {
      map.current?.remove();
      map.current = null;
      popup.current?.remove();
      popup.current = null;
    };
  }, [initializeMap]);

  useEffect(() => {
    if (mapLoaded) {
      updateLayerVisibility(map.current!);
    }
  }, [layers, mapLoaded, updateLayerVisibility]);

  if (mapError) {
    const getErrorTitle = () => {
      switch (mapError.type) {
        case 'MAP_CSP_ERROR': return 'MAP CSP ERROR';
        case 'MAP_WEBGL_ERROR': return 'MAP WEBGL ERROR';
        case 'MAP_AUTHENTICATION_ERROR': return 'MAP AUTHENTICATION ERROR';
        case 'MAP_TILE_ERROR': return 'MAP TILE ERROR';
        case 'MAP_STYLE_ERROR': return 'MAP STYLE ERROR';
        case 'MAP_NETWORK_ERROR': return 'MAP NETWORK ERROR';
        case 'MAP_INITIALIZATION_ERROR': return 'MAP INITIALIZATION ERROR';
        default: return 'MAP ERROR';
      }
    };

    const getErrorDescription = () => {
      switch (mapError.type) {
        case 'MAP_CSP_ERROR': return 'Content Security Policy is blocking map resources. Check browser console for blocked domains.';
        case 'MAP_WEBGL_ERROR': return 'WebGL context creation failed. Your browser or graphics driver may not support WebGL.';
        case 'MAP_AUTHENTICATION_ERROR': return 'Map service authentication failed. API token may be invalid or missing.';
        case 'MAP_TILE_ERROR': return 'Failed to load map tiles. Network connectivity or tile provider issue.';
        case 'MAP_STYLE_ERROR': return 'Map style failed to load. Style URL may be invalid or inaccessible.';
        case 'MAP_NETWORK_ERROR': return 'Network error preventing map resource loading.';
        default: return 'An unexpected error occurred while loading the map.';
      }
    };

    return (
      <div className={`w-full h-full min-h-[calc(100vh-74px)] flex items-center justify-center bg-[#080D14] ${className}`}>
        <div className="text-center p-8 max-w-md mx-auto">
          <div className="text-[#E05252] text-lg font-mono mb-2">{getErrorTitle()}</div>
          <div className="text-[#8B9BAA] text-sm mb-4">{mapError.message}</div>
          <div className="text-[#8B9BAA] text-xs mb-6">{getErrorDescription()}</div>
          {mapError.recoverable && (
            <button
              onClick={() => {
                setMapError(null);
                setMapLoaded(false);
                initializeMap();
              }}
              className="px-4 py-2 bg-[#26C6DA] text-[#080D14] font-mono text-xs rounded hover:bg-[#26C6DA]/80 transition-colors"
            >
              RETRY
            </button>
          )}
          <div className="mt-6 text-xs text-[#8B9BAA]">
            <details className="text-left">
              <summary className="cursor-pointer mb-2">Technical Details</summary>
              <pre className="bg-[#080D14] p-3 rounded text-left overflow-auto max-h-48 text-[#8B9BAA]">
                Type: {mapError.type}
                Message: {mapError.message}
                Recoverable: {mapError.recoverable ? 'Yes' : 'No'}
              </pre>
            </details>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full min-h-[calc(100vh-74px)] ${className}`}>
      <div
        ref={mapContainer}
        className="w-full h-full min-h-[calc(100vh-74px)]"
        style={{ backgroundColor: '#080D14' }}
      />
      {!mapLoaded && !mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#080D14] z-10">
          <div className="text-center">
            <div className="text-[#26C6DA] text-lg font-mono mb-2">INITIALIZING MAP</div>
            <div className="text-[#8B9BAA] text-sm">Loading geospatial intelligence...</div>
          </div>
        </div>
      )}
    </div>
  );
}
