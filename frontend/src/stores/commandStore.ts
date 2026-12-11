import { create } from 'zustand'

interface CommandState {
  selectedFeature: Record<string, unknown> | null
  selectedIncidentId: string | undefined
  layerState: Record<string, boolean>
  sidebarOpen: boolean
  setSelectedFeature: (feature: Record<string, unknown> | null) => void
  setSelectedIncidentId: (id: string | undefined) => void
  setLayer: (layer: string, value: boolean) => void
  setSidebarOpen: (open: boolean) => void
}

export const useCommandStore = create<CommandState>((set) => ({
  selectedFeature: null,
  selectedIncidentId: undefined,
  layerState: { tactical: true, infrastructure: true },
  sidebarOpen: false,
  setSelectedFeature: (feature) => set({ selectedFeature: feature }),
  setSelectedIncidentId: (id) => set({ selectedIncidentId: id }),
  setLayer: (layer, value) => set((state) => ({ layerState: { ...state.layerState, [layer]: value } })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
}))
