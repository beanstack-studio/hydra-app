import { create } from 'zustand'

export type BrineRegenerationZone = 'green' | 'yellow' | 'red'

interface BrineRegenerationStoreState {
  zone: BrineRegenerationZone
  isLoaded: boolean
  /** True only when brine_regeneration_interval_days is non-null on station_settings. */
  isConfigured: boolean
  /** When false, the login popup is suppressed even when zone is red. Badge still shows. */
  alertEnabled: boolean
  setZone: (zone: BrineRegenerationZone) => void
  setAlertEnabled: (enabled: boolean) => void
  setUnconfigured: () => void
}

export const useBrineRegenerationStore = create<BrineRegenerationStoreState>()((set) => ({
  zone:         'green',
  isLoaded:     false,
  isConfigured: false,
  alertEnabled: false,
  setZone:        (zone) => set({ zone, isLoaded: true, isConfigured: true }),
  setAlertEnabled:(enabled) => set({ alertEnabled: enabled }),
  setUnconfigured: () => set({ zone: 'green', isLoaded: true, isConfigured: false, alertEnabled: false }),
}))
