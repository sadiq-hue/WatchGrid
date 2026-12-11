'use client'

import { useState } from 'react';
import { X, MapPin, Wifi, Activity, Clock, AlertTriangle, CheckCircle, XCircle, MinusCircle, ChevronRight, ChevronDown, Search, Filter } from 'lucide-react';
import { City, Incident, AlertZone, InfrastructureNode, NetworkRoute } from '@/types/map';
import { SEVERITY_COLORS, SEVERITY_LABELS, STATUS_LABELS } from '@/data/incidents';
import { ZONE_STATUS_LABELS } from '@/data/alertZones';
import { NODE_STATUS_COLORS, NODE_STATUS_LABELS } from '@/data/infrastructureNodes';
import { ROUTE_STATUS_COLORS, ROUTE_STATUS_LABELS } from '@/data/networkRoutes';
import { useMapSelection } from '@/hooks/useMapLayers';

interface IntelligenceSidebarProps {
  className?: string;
  onClose?: () => void;
}

export function IntelligenceSidebar({ className = '', onClose }: IntelligenceSidebarProps) {
  const { selection, clearSelection } = useMapSelection();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'city' | 'incident' | 'alertZone' | 'infrastructureNode' | 'networkRoute'>('all');

  if (!selection.type || !selection.data) {
    return (
      <aside className={`fixed inset-y-0 right-0 z-30 w-full md:w-80 bg-[#121E2A] border-l border-[#263746] flex flex-col ${className}`}>
        <div className="flex items-center justify-between p-4 border-b border-[#263746]">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#26C6DA]" />
            <span className="font-mono text-xs text-[#E6EDF3] tracking-wider">INTELLIGENCE</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#8B9BAA] hover:text-[#E6EDF3] hover:bg-[#1A2530] rounded transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B9BAA]" />
            <input
              type="text"
              placeholder="Search cities, incidents, nodes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-3 py-2 bg-[#080D14] border border-[#263746] rounded text-sm text-[#E6EDF3] placeholder-[#8B9BAA] focus:border-[#26C6DA] focus:outline-none transition-colors"
            />
          </div>

          {/* Filter */}
          <div className="flex gap-1 overflow-x-auto pb-2">
            {[
              { id: 'all', label: 'ALL' },
              { id: 'city', label: 'CITIES' },
              { id: 'incident', label: 'INCIDENTS' },
              { id: 'alertZone', label: 'ZONES' },
              { id: 'infrastructureNode', label: 'NODES' },
              { id: 'networkRoute', label: 'ROUTES' }
            ].map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setFilterType(id as typeof filterType)}
                className={`flex-shrink-0 px-3 py-1.5 rounded text-xs font-mono transition-colors ${
                  filterType === id
                    ? 'bg-[#26C6DA] text-[#080D14]'
                    : 'bg-[#1A2530] text-[#8B9BAA] hover:text-[#E6EDF3]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* No selection state */}
          <div className="text-center py-12 text-[#8B9BAA]">
            <div className="text-[#263746] text-6xl mb-4">🗺️</div>
            <p className="font-mono text-xs text-[#E6EDF3] mb-2">NO SELECTION</p>
            <p className="text-sm">Click a feature on the map to view details</p>
          </div>
        </div>

        {/* Status bar */}
        <div className="border-t border-[#263746] p-3 bg-[#080D14]">
          <div className="flex items-center justify-between text-xs font-mono text-[#8B9BAA]">
            <span>READY</span>
            <span>DEMO DATA</span>
          </div>
        </div>
      </aside>
    );
  }

  const { type, data } = selection;

  const renderCityDetails = (city: City) => (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-[#26C6DA]/20 flex items-center justify-center">
          <MapPin className="w-5 h-5 text-[#26C6DA]" />
        </div>
        <div>
          <h3 className="font-mono text-sm text-[#E6EDF3]">{city.name}</h3>
          <p className="font-mono text-xs text-[#8B9BAA]">{city.country}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
          <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">COORDINATES</p>
          <p className="font-mono text-sm text-[#E6EDF3]">{city.coordinates[1].toFixed(4)}°, {city.coordinates[0].toFixed(4)}°</p>
        </div>
        {city.population && (
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">POPULATION</p>
            <p className="font-mono text-sm text-[#E6EDF3]">{city.population.toLocaleString()}</p>
          </div>
        )}
      </div>

      {city.metadata && (
        <div className="space-y-1">
          <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">METADATA</p>
          {Object.entries(city.metadata).map(([key, value]) => (
            <div key={key} className="flex justify-between text-xs">
              <span className="text-[#8B9BAA] capitalize">{key.replace('_', ' ')}</span>
              <span className="font-mono text-[#E6EDF3]">{String(value)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderIncidentDetails = (incident: Incident) => {
    const severityColor = SEVERITY_COLORS[incident.severity];
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center`} style={{ backgroundColor: `${severityColor}20` }}>
            <AlertTriangle className="w-5 h-5" style={{ color: severityColor }} />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-xs px-2 py-0.5 rounded" style={{ backgroundColor: `${severityColor}20`, color: severityColor }}>
                {SEVERITY_LABELS[incident.severity]}
              </span>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#1A2530] text-[#8B9BAA]">
                {STATUS_LABELS[incident.status].replace('_', ' ')}
              </span>
            </div>
            <h3 className="font-mono text-sm text-[#E6EDF3]">{incident.title}</h3>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">LOCATION</p>
            <p className="font-mono text-sm text-[#E6EDF3]">{incident.location}</p>
          </div>
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">COORDINATES</p>
            <p className="font-mono text-sm text-[#E6EDF3]">{incident.coordinates[1].toFixed(4)}°, {incident.coordinates[0].toFixed(4)}°</p>
          </div>
        </div>

        <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
          <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">REPORTED</p>
          <p className="font-mono text-sm text-[#E6EDF3]">{new Date(incident.reportedTime).toLocaleString()}</p>
        </div>

        <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
          <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">ASSIGNED</p>
          <p className="font-mono text-sm text-[#E6EDF3]">{incident.assignedStatus}</p>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-[#E05252] px-2 py-0.5 rounded bg-[#E05252]/10">DEMO DATA</span>
          <span className="font-mono text-[10px] text-[#8B9BAA]">NOT LIVE INTELLIGENCE</span>
        </div>
      </div>
    );
  };

  const renderAlertZoneDetails = (zone: AlertZone) => (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center`} style={{ backgroundColor: `${zone.color}20` }}>
          <Activity className="w-5 h-5" style={{ color: zone.color }} />
        </div>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-xs px-2 py-0.5 rounded" style={{ backgroundColor: `${zone.color}20`, color: zone.color }}>
              {ZONE_STATUS_LABELS[zone.status]}
            </span>
          </div>
          <h3 className="font-mono text-sm text-[#E6EDF3]">{zone.name}</h3>
        </div>
      </div>

      <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
        <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">COVERAGE</p>
        <p className="font-mono text-sm text-[#E6EDF3]">{zone.coverageInfo}</p>
      </div>

      <div>
        <p className="font-mono text-[10px] text-[#8B9BAA] uppercase mb-2">ASSOCIATED INCIDENTS</p>
        <div className="flex flex-wrap gap-2">
          {zone.associatedIncidents.map(incId => (
            <span key={incId} className="font-mono text-xs px-2 py-1 bg-[#080D14] border border-[#263746] rounded text-[#E6EDF3]">
              {incId}
            </span>
          ))}
        </div>
      </div>

      <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
        <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">BOUNDARY POINTS</p>
        <p className="font-mono text-xs text-[#E6EDF3]">{zone.coordinates.length} coordinate pairs</p>
      </div>

      <div className="flex items-center gap-2">
        <span className="font-mono text-[10px] text-[#F0B44C] px-2 py-0.5 rounded bg-[#F0B44C]/10">DEMO DATA</span>
        <span className="font-mono text-[10px] text-[#8B9BAA]">NOT LIVE INTELLIGENCE</span>
      </div>
    </div>
  );

  const renderNodeDetails = (node: InfrastructureNode) => {
    const statusColor = NODE_STATUS_COLORS[node.status];
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center`} style={{ backgroundColor: `${statusColor}20` }}>
            <Wifi className="w-5 h-5" style={{ color: statusColor }} />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-xs px-2 py-0.5 rounded" style={{ backgroundColor: `${statusColor}20`, color: statusColor }}>
                {NODE_STATUS_LABELS[node.status]}
              </span>
            </div>
            <h3 className="font-mono text-sm text-[#E6EDF3]">{node.name}</h3>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">NODE ID</p>
            <p className="font-mono text-sm text-[#E6EDF3]">{node.id}</p>
          </div>
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">LOCATION</p>
            <p className="font-mono text-sm text-[#E6EDF3]">{node.location}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">CONNECTED FEEDS</p>
            <p className="font-mono text-xl text-[#E6EDF3]">{node.connectedFeeds}</p>
          </div>
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">UPTIME</p>
            <p className="font-mono text-xl text-[#E6EDF3]">{node.uptime}%</p>
          </div>
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">LATENCY</p>
            <p className="font-mono text-xl text-[#E6EDF3]">{node.latency}ms</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">LAST HEARTBEAT</p>
            <p className="font-mono text-sm text-[#E6EDF3]">{new Date(node.lastHeartbeat).toLocaleString()}</p>
          </div>
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">COORDINATES</p>
            <p className="font-mono text-sm text-[#E6EDF3]">{node.coordinates[1].toFixed(4)}°, {node.coordinates[0].toFixed(4)}°</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-[#F0B44C] px-2 py-0.5 rounded bg-[#F0B44C]/10">DEMO DATA</span>
          <span className="font-mono text-[10px] text-[#8B9BAA]">NOT LIVE INTELLIGENCE</span>
        </div>
      </div>
    );
  };

  const renderRouteDetails = (route: NetworkRoute) => {
    const statusColor = ROUTE_STATUS_COLORS[route.status];
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center`} style={{ backgroundColor: `${statusColor}20` }}>
            <Activity className="w-5 h-5" style={{ color: statusColor }} />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-xs px-2 py-0.5 rounded" style={{ backgroundColor: `${statusColor}20`, color: statusColor }}>
                {ROUTE_STATUS_LABELS[route.status]}
              </span>
            </div>
            <h3 className="font-mono text-sm text-[#E6EDF3]">{route.from} → {route.to}</h3>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">CONNECTED FEEDS</p>
            <p className="font-mono text-xl text-[#E6EDF3]">{route.connectedFeedCount}</p>
          </div>
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">LATENCY</p>
            <p className="font-mono text-xl text-[#E6EDF3]">{route.latency}ms</p>
          </div>
          <div className="bg-[#080D14] p-3 rounded border border-[#263746]">
            <p className="font-mono text-[10px] text-[#8B9BAA] uppercase">STATUS</p>
            <p className="font-mono text-xl text-[#E6EDF3]" style={{ color: statusColor }}>{ROUTE_STATUS_LABELS[route.status]}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-[#F0B44C] px-2 py-0.5 rounded bg-[#F0B44C]/10">DEMO DATA</span>
          <span className="font-mono text-[10px] text-[#8B9BAA]">ILLUSTRATIVE CONNECTIONS</span>
        </div>
      </div>
    );
  };

  const renderDetails = () => {
    switch (type) {
      case 'city': return renderCityDetails(data as City);
      case 'incident': return renderIncidentDetails(data as Incident);
      case 'alertZone': return renderAlertZoneDetails(data as AlertZone);
      case 'infrastructureNode': return renderNodeDetails(data as InfrastructureNode);
      case 'networkRoute': return renderRouteDetails(data as NetworkRoute);
      default: return null;
    }
  };

  return (
    <aside className={`fixed inset-y-0 right-0 z-30 w-full md:w-80 bg-[#121E2A] border-l border-[#263746] flex flex-col ${className}`}>
      <div className="flex items-center justify-between p-4 border-b border-[#263746]">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-[#26C6DA]" />
          <span className="font-mono text-xs text-[#E6EDF3] tracking-wider">INTELLIGENCE</span>
        </div>
        <button
          onClick={() => { clearSelection(); onClose?.(); }}
          className="p-1 text-[#8B9BAA] hover:text-[#E6EDF3] hover:bg-[#1A2530] rounded transition-colors"
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B9BAA]" />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-3 py-2 bg-[#080D14] border border-[#263746] rounded text-sm text-[#E6EDF3] placeholder-[#8B9BAA] focus:border-[#26C6DA] focus:outline-none transition-colors"
          />
        </div>

        {/* Filter */}
        <div className="flex gap-1 overflow-x-auto pb-2">
          {[
            { id: 'all', label: 'ALL' },
            { id: 'city', label: 'CITIES' },
            { id: 'incident', label: 'INCIDENTS' },
            { id: 'alertZone', label: 'ZONES' },
            { id: 'infrastructureNode', label: 'NODES' },
            { id: 'networkRoute', label: 'ROUTES' }
          ].map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setFilterType(id as typeof filterType)}
              className={`flex-shrink-0 px-3 py-1.5 rounded text-xs font-mono transition-colors ${
                filterType === id
                  ? 'bg-[#26C6DA] text-[#080D14]'
                  : 'bg-[#1A2530] text-[#8B9BAA] hover:text-[#E6EDF3]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Details */}
        {renderDetails()}
      </div>

      {/* Status bar */}
      <div className="border-t border-[#263746] p-3 bg-[#080D14]">
        <div className="flex items-center justify-between text-xs font-mono text-[#8B9BAA]">
          <span>{type?.toUpperCase()} SELECTED</span>
          <span>DEMO DATA</span>
        </div>
      </div>
    </aside>
  );
}