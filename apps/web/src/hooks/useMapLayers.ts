import { useState, useCallback, useMemo } from 'react';
import { City, Incident, AlertZone, InfrastructureNode, NetworkRoute } from '@/types/map';
import { CITIES } from '@/data/cities';
import { INCIDENTS } from '@/data/incidents';
import { ALERT_ZONES } from '@/data/alertZones';
import { INFRASTRUCTURE_NODES } from '@/data/infrastructureNodes';
import { NETWORK_ROUTES } from '@/data/networkRoutes';

export interface MapLayers {
  satellite: boolean;
  tactical: boolean;
  infrastructure: boolean;
}

interface MapSelection {
  type: 'city' | 'incident' | 'alertZone' | 'infrastructureNode' | 'networkRoute' | null;
  data: City | Incident | AlertZone | InfrastructureNode | NetworkRoute | null;
}

export function useMapLayers() {
  const [layers, setLayers] = useState<MapLayers>({
    satellite: false,
    tactical: true,
    infrastructure: true
  });

  const toggleLayer = useCallback((layer: keyof MapLayers) => {
    setLayers(prev => ({ ...prev, [layer]: !prev[layer] }));
  }, []);

  const setLayer = useCallback((layer: keyof MapLayers, value: boolean) => {
    setLayers(prev => ({ ...prev, [layer]: value }));
  }, []);

  const resetLayers = useCallback(() => {
    setLayers({ satellite: false, tactical: true, infrastructure: true });
  }, []);

  return { layers, toggleLayer, setLayer, resetLayers };
}

export function useMapSelection() {
  const [selection, setSelection] = useState<MapSelection>({ type: null, data: null });

  const selectFeature = useCallback((type: MapSelection['type'], data: MapSelection['data']) => {
    setSelection({ type, data });
  }, []);

  const clearSelection = useCallback(() => {
    setSelection({ type: null, data: null });
  }, []);

  return { selection, selectFeature, clearSelection };
}

export function useMapData() {
  const cities = useMemo(() => CITIES, []);
  const incidents = useMemo(() => INCIDENTS, []);
  const alertZones = useMemo(() => ALERT_ZONES, []);
  const infrastructureNodes = useMemo(() => INFRASTRUCTURE_NODES, []);
  const networkRoutes = useMemo(() => NETWORK_ROUTES, []);

  const allCities = cities;
  const allIncidents = incidents;
  const allAlertZones = alertZones;
  const allInfrastructureNodes = infrastructureNodes;
  const allNetworkRoutes = networkRoutes;

  return {
    cities: allCities,
    incidents: allIncidents,
    alertZones: allAlertZones,
    infrastructureNodes: allInfrastructureNodes,
    networkRoutes: allNetworkRoutes
  };
}

export function useMapMetrics() {
  const { incidents, alertZones, infrastructureNodes, networkRoutes } = useMapData();

  const metrics = useMemo(() => ({
    activeIncidents: incidents.filter(i => i.status !== 'pending_review').length,
    totalIncidents: incidents.length,
    alertZones: alertZones.length,
    infrastructureNodes: infrastructureNodes.length,
    totalFeeds: infrastructureNodes.reduce((sum, n) => sum + n.connectedFeeds, 0),
    averageLatency: Math.round(networkRoutes.reduce((sum, r) => sum + r.latency, 0) / networkRoutes.length),
    lastRefresh: new Date().toISOString(),
    mapRegion: 'East Africa'
  }), [incidents, alertZones, infrastructureNodes, networkRoutes]);

  return metrics;
}
