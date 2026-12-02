import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useBrineRegeneration } from '../hooks/useBrineRegeneration'
import { useBrineRegenerationHistory } from '../hooks/useBrineRegenerationHistory'
import { IntervalTrackerCard } from './IntervalTrackerCard'
import { IntervalTrackerSettingsModal } from './IntervalTrackerSettingsModal'
import { IntervalTrackerHistoryModal } from './IntervalTrackerHistoryModal'

export function BrineRegenerationCard() {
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
  } = useBrineRegeneration()

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [historyOpen,  setHistoryOpen]  = useState(false)

  const { data: historyData, isLoading: historyLoading, error: historyError } =
    useBrineRegenerationHistory(historyOpen)

  return (
    <>
      <IntervalTrackerCard
        title="Brine Regeneration"
        icon={RefreshCw}
        actionLabel="Mark as Done"
        countNoun="regeneration"
        lastEventLabel="Last regeneration"
        successToastTitle="Brine regeneration logged"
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
          title="Brine Regeneration"
          cadenceConfig={cadenceConfig}
          alertEnabled={alertEnabled}
          onSave={updateSettings}
        />
      )}

      <IntervalTrackerHistoryModal
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Brine Regeneration History"
        icon={RefreshCw}
        data={historyData}
        isLoading={historyLoading}
        error={historyError}
        emptyTitle="No regenerations yet"
        emptyDescription="History will appear here after the first brine regeneration is logged."
      />
    </>
  )
}
