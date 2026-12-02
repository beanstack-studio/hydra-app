import { useState, useEffect, useCallback } from 'react'
import { toZonedTime } from 'date-fns-tz'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { useBrineTankBackwashStore } from '@/stores/brineTankBackwashStore'
import { PH_TZ } from '@/lib/utils'
import {
  computePeriodBasedTrackerState,
  makeCadenceConfig,
} from '../lib/cadenceUtils'
import type { CadenceConfig, ScheduleType, FrequencyCadence } from '../lib/cadenceUtils'
import { computeLabTestZone } from './useBacteriologicalTest'

export { makeCadenceConfig }
export type { CadenceConfig }

export type BrineTankBackwashZone = 'green' | 'yellow' | 'red'

export const DEFAULT_BRINE_TANK_BACKWASH_INTERVAL_DAYS = 3
const DEFAULT_ALERT_ENABLED = true

export interface UseBrineTankBackwashReturn {
  lastTestedAt:    string | null
  daysRemaining:   number
  cycleDays:       number
  cadenceConfig:   CadenceConfig
  alertEnabled:    boolean
  isConfigured:    boolean
  eventsTotal:     number
  zone:            BrineTankBackwashZone
  isLoading:       boolean
  error:           string | null
  markAsCompleted: (notes?: string, date?: string) => Promise<void>
  updateSettings:  (cadenceConfig: CadenceConfig, alertEnabled: boolean) => Promise<void>
}

export function useBrineTankBackwash(): UseBrineTankBackwashReturn {
  const stationId = useAuthStore((s) => s.stationId)

  const [lastTestedAt,  setLastTestedAt]  = useState<string | null>(null)
  const [daysRemaining, setDaysRemaining] = useState(0)
  const [cycleDays,     setCycleDays]     = useState(DEFAULT_BRINE_TANK_BACKWASH_INTERVAL_DAYS)
  const [cadenceConfig, setCadenceConfig] = useState<CadenceConfig>(makeCadenceConfig(DEFAULT_BRINE_TANK_BACKWASH_INTERVAL_DAYS))
  const [alertEnabled,  setAlertEnabledState] = useState(DEFAULT_ALERT_ENABLED)
  const [isConfigured,  setIsConfiguredState] = useState(false)
  const [eventsTotal,   setEventsTotal]   = useState(0)
  const [zone,          setZone]          = useState<BrineTankBackwashZone>('red')
  const [isLoading,     setIsLoading]     = useState(true)
  const [error,         setError]         = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    if (!stationId) { setIsLoading(false); return }
    setError(null)
    try {
      const phNow         = toZonedTime(new Date(), PH_TZ)
      const todayMidnight = new Date(phNow.getFullYear(), phNow.getMonth(), phNow.getDate())

      const thirteenMonthsAgo = new Date()
      thirteenMonthsAgo.setMonth(thirteenMonthsAgo.getMonth() - 13)

      const [logsRes, earliestRes, recentRes, totalRes, settingsRes] = await Promise.all([
        supabase
          .from('brine_tank_backwash_logs')
          .select('tested_at')
          .eq('station_id', stationId)
          .order('tested_at', { ascending: false })
          .limit(1),
        supabase
          .from('brine_tank_backwash_logs')
          .select('tested_at')
          .eq('station_id', stationId)
          .order('tested_at', { ascending: true })
          .limit(1),
        supabase
          .from('brine_tank_backwash_logs')
          .select('tested_at')
          .eq('station_id', stationId)
          .gte('tested_at', thirteenMonthsAgo.toISOString()),
        supabase
          .from('brine_tank_backwash_logs')
          .select('*', { count: 'exact', head: true })
          .eq('station_id', stationId),
        supabase
          .from('station_settings')
          .select(`
            brine_tank_backwash_interval_days,
            brine_tank_backwash_alert_enabled,
            brine_tank_backwash_schedule_type,
            brine_tank_backwash_due_day,
            brine_tank_backwash_due_week_number,
            brine_tank_backwash_due_weekday,
            brine_tank_backwash_frequency_cadence,
            brine_tank_backwash_frequency_interval_months
          `)
          .eq('station_id', stationId)
          .maybeSingle(),
      ])

      if (logsRes.error) throw new Error(logsRes.error.message)

      const scheduleType: ScheduleType =
        (settingsRes.data?.brine_tank_backwash_schedule_type as ScheduleType | null | undefined) ?? 'day_count'
      const configured =
        settingsRes.data?.brine_tank_backwash_interval_days != null ||
        scheduleType !== 'day_count'

      if (!configured) {
        setIsConfiguredState(false)
        setCadenceConfig(makeCadenceConfig(DEFAULT_BRINE_TANK_BACKWASH_INTERVAL_DAYS))
        setAlertEnabledState(DEFAULT_ALERT_ENABLED)
        useBrineTankBackwashStore.getState().setUnconfigured()
        return
      }

      const fetchedAlertEnabled = (settingsRes.data?.brine_tank_backwash_alert_enabled as boolean | null | undefined)
        ?? DEFAULT_ALERT_ENABLED
      const fetchedLastAt     = (logsRes.data?.[0]?.tested_at as string | undefined) ?? null
      const fetchedEarliestAt = (earliestRes.data?.[0]?.tested_at as string | undefined) ?? null
      const fetchedRecentTs   = ((recentRes.data ?? []) as { tested_at: string }[]).map((r) => r.tested_at)

      const conf: CadenceConfig = {
        scheduleType,
        intervalDays:            (settingsRes.data?.brine_tank_backwash_interval_days as number | null | undefined) ?? DEFAULT_BRINE_TANK_BACKWASH_INTERVAL_DAYS,
        dueDayOfMonth:           (settingsRes.data?.brine_tank_backwash_due_day as number | null | undefined) ?? 1,
        dueWeekNumber:           (settingsRes.data?.brine_tank_backwash_due_week_number as number | null | undefined) ?? 1,
        dueWeekday:              (settingsRes.data?.brine_tank_backwash_due_weekday as number | null | undefined) ?? 1,
        frequencyCadence:        (settingsRes.data?.brine_tank_backwash_frequency_cadence as FrequencyCadence | null | undefined) ?? 'monthly',
        frequencyIntervalMonths: (settingsRes.data?.brine_tank_backwash_frequency_interval_months as number | null | undefined) ?? 2,
      }

      const MS_PER_DAY = 86_400_000
      let daysRem: number
      let computedCycleDays: number
      let computedZone: BrineTankBackwashZone

      if (scheduleType !== 'day_count') {
        const result = computePeriodBasedTrackerState({
          config:           conf,
          lastEventAt:      fetchedLastAt,
          earliestEventAt:  fetchedEarliestAt,
          recentTimestamps: fetchedRecentTs,
          todayPH:          phNow,
          phTz:             PH_TZ,
        })
        daysRem           = result.daysRemaining
        computedCycleDays = result.cycleDays
        computedZone      = result.zone
      } else {
        const fetchedInterval = conf.intervalDays
        if (fetchedLastAt === null) {
          daysRem           = 0
          computedCycleDays = fetchedInterval
          computedZone      = 'red'
        } else {
          const lastPH       = toZonedTime(new Date(fetchedLastAt), PH_TZ)
          const lastMidnight = new Date(lastPH.getFullYear(), lastPH.getMonth(), lastPH.getDate())
          const nextDue      = new Date(lastMidnight.getTime() + fetchedInterval * MS_PER_DAY)
          daysRem            = Math.round((nextDue.getTime() - todayMidnight.getTime()) / MS_PER_DAY)
          computedCycleDays  = fetchedInterval
          computedZone       = computeLabTestZone(daysRem)
        }
      }

      setLastTestedAt(fetchedLastAt)
      setDaysRemaining(daysRem)
      setCycleDays(computedCycleDays)
      setCadenceConfig(conf)
      setAlertEnabledState(fetchedAlertEnabled)
      setIsConfiguredState(true)
      setEventsTotal(totalRes.count ?? 0)
      setZone(computedZone)

      const store = useBrineTankBackwashStore.getState()
      store.setZone(computedZone)
      store.setAlertEnabled(fetchedAlertEnabled)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load brine tank backwash data')
    } finally {
      setIsLoading(false)
    }
  }, [stationId])

  useEffect(() => { void fetchData() }, [fetchData])

  const markAsCompleted = useCallback(async (notes?: string, date?: string) => {
    if (!stationId) return
    const ts = date
      ? new Date(`${date}T00:00:00+08:00`).toISOString()
      : new Date().toISOString()
    const { error: e } = await supabase
      .from('brine_tank_backwash_logs')
      .insert({
        station_id: stationId,
        tested_at:  ts,
        ...(notes ? { notes } : {}),
      })
    if (e) throw new Error(e.message)
    await fetchData()
  }, [stationId, fetchData])

  const updateSettings = useCallback(async (
    newCadence:      CadenceConfig,
    newAlertEnabled: boolean,
  ) => {
    if (!stationId) return
    const { error: e } = await supabase
      .from('station_settings')
      .upsert(
        {
          station_id:                                       stationId,
          brine_tank_backwash_schedule_type:                newCadence.scheduleType,
          brine_tank_backwash_interval_days:                newCadence.scheduleType === 'day_count' ? newCadence.intervalDays : null,
          brine_tank_backwash_due_day:                      newCadence.scheduleType === 'date'      ? newCadence.dueDayOfMonth : null,
          brine_tank_backwash_due_week_number:              newCadence.scheduleType === 'weekday'   ? newCadence.dueWeekNumber : null,
          brine_tank_backwash_due_weekday:                  newCadence.scheduleType === 'weekday'   ? newCadence.dueWeekday    : null,
          brine_tank_backwash_frequency_cadence:            newCadence.scheduleType !== 'day_count' ? newCadence.frequencyCadence : null,
          brine_tank_backwash_frequency_interval_months:    newCadence.scheduleType !== 'day_count' && newCadence.frequencyCadence === 'custom' ? newCadence.frequencyIntervalMonths : null,
          brine_tank_backwash_alert_enabled:                newAlertEnabled,
          updated_at:                                       new Date().toISOString(),
        },
        { onConflict: 'station_id' },
      )
    if (e) throw new Error(e.message)
    await fetchData()
  }, [stationId, fetchData])

  return {
    lastTestedAt,
    daysRemaining,
    cycleDays,
    cadenceConfig,
    alertEnabled,
    isConfigured,
    eventsTotal,
    zone,
    isLoading,
    error,
    markAsCompleted,
    updateSettings,
  }
}
