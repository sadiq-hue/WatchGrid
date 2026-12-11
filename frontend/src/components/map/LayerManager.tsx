'use client'

import { useState } from 'react';
import { Globe, AlertTriangle, Cpu, X, Check, ChevronRight } from 'lucide-react';
import { useMapLayers, type MapLayers } from '@/hooks/useMapLayers';

interface LayerManagerProps {
  className?: string;
  onReset?: () => void;
  controller?: ReturnType<typeof useMapLayers>;
}

export function LayerManager({ className = '', onReset, controller }: LayerManagerProps) {
  const local = useMapLayers();
  const { layers, toggleLayer, setLayer, resetLayers } = controller ?? local;
  const [expanded, setExpanded] = useState(true);

  const layerConfig: Array<{
    id: keyof MapLayers;
    label: string;
    icon: typeof Globe;
    description: string;
    color: string;
  }> = [
    {
      id: 'satellite',
      label: 'Satellite',
      icon: Globe,
      description: 'Aerial/satellite imagery (Mapbox)',
      color: '#26C6DA'
    },
    {
      id: 'tactical',
      label: 'Tactical',
      icon: AlertTriangle,
      description: 'Incidents, threat zones, alert areas',
      color: '#E05252'
    },
    {
      id: 'infrastructure',
      label: 'Infrastructure',
      icon: Cpu,
      description: 'Assets, routes, watch areas, nodes',
      color: '#42B883'
    }
  ];

  const activeCount = Object.values(layers).filter(Boolean).length;

  return (
    <div className={`absolute top-[90px] left-4 z-20 ${className}`}>
      <div className={`bg-[#121E2A] border border-[#263746] rounded-lg overflow-hidden transition-all duration-200 ${
        expanded ? 'w-64' : 'w-12'
      }`}>
        {/* Header */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full flex items-center justify-between p-3 hover:bg-[#1A2530] transition-colors"
        >
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#26C6DA]" />
            <span className="font-mono text-xs text-[#E6EDF3] tracking-wider">LAYERS</span>
            <span className={`font-mono text-xs px-1.5 py-0.5 rounded text-[#080D14] ${
              activeCount > 0 ? 'bg-[#26C6DA]' : 'bg-[#8B9BAA]'
            }`}>
              {activeCount}/3
            </span>
          </div>
          <ChevronRight
            className={`text-[#8B9BAA] transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}
            size={14}
          />
        </button>

        {expanded && (
          <div className="border-t border-[#263746] p-3 space-y-3">
            {layerConfig.map(({ id, label, icon: Icon, description, color }) => {
              const isActive = layers[id];
              return (
                <label
                  key={id}
                  className={`flex items-center gap-3 cursor-pointer group p-2 rounded-lg transition-colors ${
                    isActive ? 'bg-[#1A2530]' : 'hover:bg-[#1A2530]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={() => toggleLayer(id)}
                    className={`w-4 h-4 accent-custom rounded appearance-none border-2 transition-colors ${
                      isActive ? `border-[${color}] bg-[${color}]` : 'border-[#263746] bg-transparent'
                    }`}
                  />
                  <div className="flex items-center gap-2">
                    <Icon
                      className={`w-4 h-4 flex-shrink-0 transition-colors ${
                        isActive ? `text-[${color}]` : 'text-[#8B9BAA] group-hover:text-[#E6EDF3]'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-mono text-xs text-[#E6EDF3] truncate">{label}</div>
                      <div className="font-mono text-[10px] text-[#8B9BAA] truncate">{description}</div>
                    </div>
                  </div>
                  {isActive && (
                    <Check className={`w-3 h-3 text-[${color}] flex-shrink-0`} />
                  )}
                </label>
              );
            })}

            <div className="pt-2 border-t border-[#263746] flex items-center gap-2">
              <button
                onClick={() => { resetLayers(); onReset?.(); }}
                className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs font-mono text-[#8B9BAA] border border-[#263746] rounded hover:bg-[#1A2530] hover:text-[#E6EDF3] hover:border-[#8B9BAA] transition-colors"
              >
                <X size={12} />
                <span>RESET</span>
              </button>
              <button
                onClick={() => { Object.keys(layers).forEach(k => setLayer(k as keyof typeof layers, true)); }}
                className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs font-mono text-[#8B9BAA] border border-[#263746] rounded hover:bg-[#1A2530] hover:text-[#E6EDF3] hover:border-[#8B9BAA] transition-colors"
              >
                <Check size={12} />
                <span>ALL</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
