'use client'

import { Activity, Wifi, AlertTriangle, Server, Database, Clock, MapPin, Filter } from 'lucide-react';
import { useMapData } from '@/hooks/useMapLayers';
import { OperationalClock } from './OperationalClock';

export function OperationalStatusBar() {
  const { incidents, alertZones, infrastructureNodes, networkRoutes } = useMapData();

  const metrics = {
    activeIncidents: incidents.filter(i => i.status !== 'pending_review').length,
    totalIncidents: incidents.length,
    alertZones: alertZones.length,
    infrastructureNodes: infrastructureNodes.length,
    totalFeeds: infrastructureNodes.reduce((sum, n) => sum + n.connectedFeeds, 0),
    averageLatency: Math.round(networkRoutes.reduce((sum, r) => sum + r.latency, 0) / networkRoutes.length),
    mapRegion: 'East Africa'
  };

  const statusItems = [
    { icon: AlertTriangle, label: 'ACTIVE INCIDENTS', value: metrics.activeIncidents, color: '#E05252' },
    { icon: Activity, label: 'ALERT ZONES', value: metrics.alertZones, color: '#F0B44C' },
    { icon: Server, label: 'INFRASTRUCTURE NODES', value: metrics.infrastructureNodes, color: '#42B883' },
    { icon: Database, label: 'CONNECTED FEEDS', value: metrics.totalFeeds, color: '#26C6DA' },
    { icon: Clock, label: 'AVG LATENCY', value: `${metrics.averageLatency}ms`, color: '#F0B44C' },
    { icon: MapPin, label: 'REGION', value: metrics.mapRegion, color: '#8B9BAA' }
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 bg-[#101923] border-t border-[#263746]">
      <div className="max-w-full mx-auto px-4 py-2">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6 flex-wrap">
            {statusItems.map((item, index) => (
              <div key={index} className="flex items-center gap-2">
                <item.icon className="w-4 h-4" style={{ color: item.color }} />
                <div>
                  <p className="font-mono text-[10px] text-[#8B9BAA] uppercase tracking-wider">{item.label}</p>
                  <p className="font-mono text-sm text-[#E6EDF3]" style={{ color: item.color }}>{item.value}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-xs font-mono text-[#8B9BAA]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F0B44C]" />
              <span>DEMO DATA</span>
            </div>
            <div className="w-px h-4 bg-[#263746]" />
            <div className="text-right">
              <p className="font-mono text-xs text-[#8B9BAA]">LAST REFRESH</p>
              <OperationalClock />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}