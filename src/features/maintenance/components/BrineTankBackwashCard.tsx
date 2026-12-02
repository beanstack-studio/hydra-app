import { useState } from 'react'
import { Waves } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useBrineTankBackwash } from '../hooks/useBrineTankBackwash'
import { useBrineTankBackwashHistory } from '../hooks/useBrineTankBackwashHistory'
import { IntervalTrackerCard } from './IntervalTrackerCard'
import { IntervalTrackerSettingsModal } from './IntervalTrackerSettingsModal'
import { IntervalTrackerHistoryModal } from './IntervalTrackerHistoryModal'

export function BrineTankBackwashCard() {
  const role    = useAuthStore((s) => s.role)
  const isOwner = role === 'owner' || role === 'super_admin'

  const {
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
  } = useBrineTankBackwash()

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [historyOpen,  setHistoryOpen]  = useState(false)

  const { data: historyData, isLoading: historyLoading, error: historyError } =
    useBrineTankBackwashHistory(historyOpen)

  return (
    <>
      <IntervalTrackerCard
        title="Brine Tank Backwash"
        icon={Waves}
        actionLabel="Mark as Done"
        countNoun="backwash"
        lastEventLabel="Last backwash"
        successToastTitle="Brine tank backwash logged"
        lastEventAt={lastTestedAt}
        daysRemaining={daysRemaining}
        cycleDays={cycleDays}
        isConfigured={isConfigured}
        eventsTotal={eventsTotal}
        zone={zone}
        isLoading={isLoading}
        error={error}
        onMarkCompleted={markAsCompleted}
        onSettingsOpen={() => setSettingsOpen(true)}
        onHistoryOpen={() => setHistoryOpen(true)}
        isOwner={isOwner}
      />

      {isOwner && (
        <IntervalTrackerSettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          title="Brine Tank Backwash"
          cadenceConfig={cadenceConfig}
          alertEnabled={alertEnabled}
          onSave={updateSettings}
        />
      )}

      <IntervalTrackerHistoryModal
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Brine Tank Backwash History"
        icon={Waves}
        data={historyData}
        isLoading={historyLoading}
        error={historyError}
        emptyTitle="No backwashes yet"
        emptyDescription="History will appear here after the first brine tank backwash is logged."
      />
    </>
  )
}
