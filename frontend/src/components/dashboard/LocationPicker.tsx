'use client'

import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

interface LocationPickerProps {
  latitude: number
  longitude: number
  onLocationChange: (lat: number, lon: number) => void
  onClose: () => void
}

export function LocationPicker({ latitude, longitude, onLocationChange, onClose }: LocationPickerProps) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const marker = useRef<maplibregl.Marker | null>(null)
  const [coords, setCoords] = useState({ lat: latitude, lon: longitude })
  const [address, setAddress] = useState<string>('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!mapContainer.current) return
    const newMap = new maplibregl.Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          'osm': {
            type: 'raster',
            tiles: ['https://a.tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '&copy; OpenStreetMap contributors',
          }
        },
        layers: [{ id: 'osm', type: 'raster', source: 'osm' }]
      },
      center: [longitude, latitude],
      zoom: 15,
    })

    const newMarker = new maplibregl.Marker({ draggable: true, color: '#E05252' })
      .setLngLat([longitude, latitude])
      .addTo(newMap)

    newMarker.on('dragend', () => {
      const lngLat = newMarker.getLngLat()
      setCoords({ lat: lngLat.lat, lon: lngLat.lng })
      reverseGeocode(lngLat.lat, lngLat.lng)
    })

    newMap.on('click', (e) => {
      newMarker.setLngLat(e.lngLat)
      setCoords({ lat: e.lngLat.lat, lon: e.lngLat.lng })
      reverseGeocode(e.lngLat.lat, e.lngLat.lng)
    })

    map.current = newMap
    marker.current = newMarker
    reverseGeocode(latitude, longitude)

    return () => {
      newMap.remove()
    }
  }, [])

  async function reverseGeocode(lat: number, lon: number) {
    setLoading(true)
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`, {
        headers: { 'User-Agent': 'WatchGrid-CommandRoom/1.0', 'Accept': 'application/json' },
      })
      if (response.ok) {
        const data = await response.json()
        setAddress(data.display_name ?? `${lat.toFixed(6)}, ${lon.toFixed(6)}`)
      }
    } catch {
      setAddress(`${lat.toFixed(6)}, ${lon.toFixed(6)}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-2xl bg-[#121E2A] border border-[#263746] rounded-lg overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-[#263746]">
          <h3 className="font-bold text-white">Pick Location on Map</h3>
          <button onClick={onClose} className="text-[#8B9BAA] hover:text-white">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div ref={mapContainer} className="w-full h-80" />
        <div className="p-4 space-y-3 border-t border-[#263746]">
          <div className="flex items-center gap-4 text-sm">
            <span className="text-[#8B9BAA]">Latitude:</span>
            <span className="font-mono text-white">{coords.lat.toFixed(6)}</span>
            <span className="text-[#8B9BAA]">Longitude:</span>
            <span className="font-mono text-white">{coords.lon.toFixed(6)}</span>
          </div>
          <p className="text-xs text-slate-400">
            {loading ? 'Looking up address...' : address || 'Click or drag the marker to set the location'}
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => onLocationChange(coords.lat, coords.lon)}
              className="px-4 py-2 bg-[#26C6DA] text-[#080D14] font-mono text-xs rounded hover:bg-[#1FA8B8]"
            >
              Use this location
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 border border-[#263746] text-[#8B9BAA] font-mono text-xs rounded hover:bg-[#1A2530]"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
