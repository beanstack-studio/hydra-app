import { Link } from 'react-router-dom'
import { Building2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { useBackwashStore } from '@/stores/backwashStore'
import { useFilterReplacementStore } from '@/stores/filterReplacementStore'
import { useBacteriologicalTestStore } from '@/stores/bacteriologicalTestStore'
import { usePhysicalChemicalTestStore } from '@/stores/physicalChemicalTestStore'
import { useBrineTankBackwashStore } from '@/stores/brineTankBackwashStore'
import { useBrineRegenerationStore } from '@/stores/brineRegenerationStore'
import { cn } from '@/lib/utils'

interface PageHeaderProps {
  title: string
  children?: ReactNode
}

export function PageHeader({ title, children }: PageHeaderProps) {
  const role            = useAuthStore((s) => s.role)
  const station         = useAuthStore((s) => s.station)
  const isOwner         = role === 'owner' || role === 'super_admin'
  const stationPhotoUrl = (station as { photo_url?: string | null } | null)?.photo_url ?? null
  const stationName     = station?.name ?? ''

  const backwashZone             = useBackwashStore((s) => s.zone)
  const backwashLoaded           = useBackwashStore((s) => s.isLoaded)
  const backwashConfigured       = useBackwashStore((s) => s.isConfigured)
  const filterZone               = useFilterReplacementStore((s) => s.zone)
  const filterConfigured         = useFilterReplacementStore((s) => s.isConfigured)
  const bacteZone                = useBacteriologicalTestStore((s) => s.zone)
  const bacteConfigured          = useBacteriologicalTestStore((s) => s.isConfigured)
  const physChemZone             = usePhysicalChemicalTestStore((s) => s.zone)
  const physChemConfigured       = usePhysicalChemicalTestStore((s) => s.isConfigured)
  const brineBackwashZone        = useBrineTankBackwashStore((s) => s.zone)
  const brineBackwashConfigured  = useBrineTankBackwashStore((s) => s.isConfigured)
  const brineRegenZone           = useBrineRegenerationStore((s) => s.zone)
  const brineRegenConfigured     = useBrineRegenerationStore((s) => s.isConfigured)
  const showBadge =
    (backwashLoaded && backwashConfigured && backwashZone !== 'green') ||
    (filterConfigured        && filterZone        !== 'green') ||
    (bacteConfigured         && bacteZone         !== 'green') ||
    (physChemConfigured      && physChemZone      !== 'green') ||
    (brineBackwashConfigured && brineBackwashZone !== 'green') ||
    (brineRegenConfigured    && brineRegenZone    !== 'green')
  const badgeClass =
    (backwashConfigured      && backwashZone      === 'red') ||
    (filterConfigured        && filterZone        === 'red') ||
    (bacteConfigured         && bacteZone         === 'red') ||
    (physChemConfigured      && physChemZone      === 'red') ||
    (brineBackwashConfigured && brineBackwashZone === 'red') ||
    (brineRegenConfigured    && brineRegenZone    === 'red')
      ? 'bg-red-500'
      : 'bg-yellow-400'

  return (
    <div className="flex items-center justify-between mb-6">
      <h1 className="text-2xl font-bold text-foreground">{title}</h1>
      <div className="flex items-center gap-3">
        {children && <div className="flex items-center gap-2">{children}</div>}
        {isOwner && (
          <Link
            to="/settings"
            className="lg:hidden relative h-10 w-10 rounded-full overflow-visible border border-border shadow-sm shrink-0 block"
            title="Settings"
          >
            <div className="h-10 w-10 rounded-full overflow-hidden">
              {stationPhotoUrl ? (
                <img key={stationPhotoUrl} src={stationPhotoUrl} alt={stationName} className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full bg-primary/15 flex items-center justify-center">
                  <Building2 className="h-5 w-5 text-primary" />
                </div>
              )}
            </div>
            {showBadge && (
              <span className={cn(
                'absolute top-0 right-0 h-3 w-3 rounded-full ring-2 ring-background z-10',
                badgeClass,
              )} />
            )}
          </Link>
        )}
      </div>
    </div>
  )
}
