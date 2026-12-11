'use client'

import { useState, useEffect } from 'react'
import { Info, X, ChevronDown, ChevronUp, MapPin, AlertTriangle, Shield, Building2, Radio, Eye } from 'lucide-react'

interface MapLegendProps {
  isDemoMode: boolean
  streamConnected: boolean
  lastUpdated: string | null
  featureCount: number
}

export function MapLegend({ isDemoMode, streamConnected, lastUpdated, featureCount }: MapLegendProps) {
  const [expanded, setExpanded] = useState(false)
  const [showHelp, setShowHelp] = useState(false)

  // Close on click outside
  useEffect(() => {
    if (!expanded) return
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (!target.closest('[data-map-legend]')) {
        setExpanded(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [expanded])

  return (
    <div className="absolute bottom-16 right-4 z-20 max-w-xs" data-map-legend>
      {/* Compact legend toggle */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 bg-[#121E2A]/90 border border-[#263746] rounded-lg px-3 py-2 text-xs font-mono text-[#E6EDF3] hover:bg-[#1A2530] transition-colors backdrop-blur-sm"
      >
        <Info size={14} className="text-[#26C6DA]" />
        <span>MAP LEGEND</span>
        {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </button>

      {expanded && (
        <div className="mt-2 bg-[#121E2A]/95 border border-[#263746] rounded-lg p-4 backdrop-blur-sm space-y-4 relative">
          {/* Close button */}
          <button
            onClick={() => setExpanded(false)}
            className="absolute top-2 right-2 text-[#8B9BAA] hover:text-[#E6EDF3] transition-colors"
            aria-label="Close legend"
          >
            <X size={14} />
          </button>
          {/* Data source status */}
          <div className="flex items-center gap-2 text-xs">
            <span className={`w-2 h-2 rounded-full ${streamConnected ? 'bg-[#42B883]' : 'bg-[#F0B44C]'}`} />
            <span className="text-[#E6EDF3]">
              {streamConnected ? 'LIVE DATA' : 'CONNECTING'}
            </span>
            {isDemoMode && (
              <span className="ml-auto text-[#F0B44C] font-bold">DEMO MODE</span>
            )}
          </div>
          {lastUpdated && (
            <p className="text-[10px] text-[#8B9BAA]">
              Last update: {new Date(lastUpdated).toLocaleTimeString()} EAT
            </p>
          )}
          <p className="text-[10px] text-[#8B9BAA]">
            {featureCount} operational features loaded
          </p>

          {/* Marker legend */}
          <div className="space-y-2">
            <p className="font-mono text-[10px] text-[#8B9BAA] tracking-wider">MARKERS</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#E05252] border border-white/50" />
                <span className="text-[#E6EDF3]">Critical incident</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#F0B44C] border border-white/50" />
                <span className="text-[#E6EDF3]">High incident</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#26C6DA] border border-white/50" />
                <span className="text-[#E6EDF3]">Medium incident</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#8B9BAA] border border-white/50" />
                <span className="text-[#E6EDF3]">Low incident</span>
              </div>
            </div>
          </div>

          {/* Asset legend */}
          <div className="space-y-2">
            <p className="font-mono text-[10px] text-[#8B9BAA] tracking-wider">ASSETS</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#E05252] border-2 border-white" />
                <span className="text-[#E6EDF3]">Critical asset</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#E5A93B] border-2 border-white" />
                <span className="text-[#E6EDF3]">High asset</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#26C6DA] border-2 border-white" />
                <span className="text-[#E6EDF3]">Medium asset</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#42B883] border-2 border-white" />
                <span className="text-[#E6EDF3]">Low asset</span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="w-6 h-0.5 bg-[#26C6DA]" />
              <span className="text-[#E6EDF3]">Asset route / line</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="w-4 h-4 rounded-full bg-[#26C6DA]/20 border border-[#26C6DA]" />
              <span className="text-[#E6EDF3]">Asset influence zone</span>
            </div>
          </div>

          {/* Watch area legend */}
          <div className="space-y-2">
            <p className="font-mono text-[10px] text-[#8B9BAA] tracking-wider">WATCH AREAS</p>
            <div className="flex items-center gap-2 text-xs">
              <span className="w-4 h-3 border-2 border-dashed border-[#E5A93B] bg-[#E5A93B]/10" />
              <span className="text-[#E6EDF3]">Monitored zone (polygon)</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="w-3 h-3 rounded-full bg-[#E5A93B] border border-white" />
              <span className="text-[#E6EDF3]">Watch area center point</span>
            </div>
          </div>

          {/* Other elements */}
          <div className="space-y-2">
            <p className="font-mono text-[10px] text-[#8B9BAA] tracking-wider">OTHER</p>
            <div className="flex items-center gap-2 text-xs">
              <span className="w-3 h-3 rounded-full bg-[#26C6DA] border border-[#080D14]" />
              <span className="text-[#E6EDF3]">City reference point</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="w-6 h-0.5 bg-[#263746] border-dashed" />
              <span className="text-[#E6EDF3]">Country boundary</span>
            </div>
          </div>

          {/* Help toggle */}
          <button
            onClick={() => setShowHelp(!showHelp)}
            className="w-full text-left text-xs text-[#26C6DA] hover:text-[#E6EDF3] transition-colors pt-2 border-t border-[#263746]"
          >
            {showHelp ? '▾ Hide help' : '▸ How to use this map'}
          </button>

          {showHelp && (
            <div className="space-y-2 text-xs text-[#8B9BAA]">
              <p><strong className="text-[#E6EDF3]">Click</strong> any marker to see details and open the incident dossier.</p>
              <p><strong className="text-[#E6EDF3]">Layers</strong> — toggle satellite, tactical, and infrastructure layers using the LAYERS panel (top-left).</p>
              <p><strong className="text-[#E6EDF3]">Zoom</strong> — use scroll wheel or the +/- controls (top-right).</p>
              <p><strong className="text-[#E6EDF3]">Live data</strong> — incidents and assets refresh automatically via the event stream. Public observations refresh every 30 seconds.</p>
              <p><strong className="text-[#E6EDF3]">Demo mode</strong> — sample data is shown only when NEXT_PUBLIC_COMMAND_DEMO_FALLBACK is enabled. In production, only real API data appears.</p>
              <p><strong className="text-[#E6EDF3]">Colors</strong> — red = critical, amber = high, blue = medium, green = low. Severity determines marker size.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
