import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft, Building2, Package, Wrench, Users, CreditCard, User,
  ChevronRight, LogOut, X,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useSettings } from '@/features/settings/hooks/useSettings'
import { useSupplies } from '@/features/supplies/hooks/useSupplies'
import { useAuthStore } from '@/stores/authStore'
import { usePlan } from '@/hooks/usePlan'
import { BusinessSettings } from '@/features/settings/components/BusinessSettings'
import { ProductsTab } from '@/features/settings/components/ProductsTab'
import { TeamSettings } from '@/features/settings/components/TeamSettings'
import { MaintenanceTable } from '@/features/maintenance/components/MaintenanceTable'
import { BackwashCard } from '@/features/maintenance/components/BackwashCard'
import { FilterReplacementCard } from '@/features/maintenance/components/FilterReplacementCard'
import { BacteriologicalTestCard } from '@/features/maintenance/components/BacteriologicalTestCard'
import { PhysicalChemicalTestCard } from '@/features/maintenance/components/PhysicalChemicalTestCard'
import { BrineTankBackwashCard } from '@/features/maintenance/components/BrineTankBackwashCard'
import { BrineRegenerationCard } from '@/features/maintenance/components/BrineRegenerationCard'
import { PlanSettings } from '@/features/settings/components/PlanSettings'
import { AccountSettings } from '@/features/settings/components/AccountSettings'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { UpgradeWall } from '@/components/shared/UpgradeWall'
import { useBackwashStore } from '@/stores/backwashStore'
import { useFilterReplacementStore } from '@/stores/filterReplacementStore'
import { useBacteriologicalTestStore } from '@/stores/bacteriologicalTestStore'
import { usePhysicalChemicalTestStore } from '@/stores/physicalChemicalTestStore'
import { useBrineTankBackwashStore } from '@/stores/brineTankBackwashStore'
import { useBrineRegenerationStore } from '@/stores/brineRegenerationStore'

type Section = 'business' | 'products' | 'maintenance' | 'team' | 'plan' | 'account'

interface SectionDef {
  id: Section
  label: string
  description: string
  icon: React.ElementType
  ownerOnly?: boolean
}

const STORE_SECTIONS: SectionDef[] = [
  { id: 'business',    label: 'Business Info',     description: 'Name, address, hours, contacts', icon: Building2 },
  { id: 'products',    label: 'Products & Pricing', description: 'Water, ice, add-ons, container', icon: Package },
  { id: 'maintenance', label: 'Maintenance',         description: 'Backwash tracker & equipment log',  icon: Wrench },
]

const ACCOUNT_SECTIONS: SectionDef[] = [
  { id: 'account', label: 'My Account',   description: 'Email, password, display name', icon: User },
  { id: 'team',    label: 'Team Members',  description: 'Staff roster and pay rates',    icon: Users,      ownerOnly: true },
  { id: 'plan',    label: 'Plan & Billing', description: 'Your subscription and limits',  icon: CreditCard, ownerOnly: true },
]

const SECTION_LABELS: Record<Section, string> = {
  business:    'Business Info',
  products:    'Products & Pricing',
  maintenance: 'Maintenance',
  team:        'Team Members',
  plan:        'Plan & Billing',
  account:     'My Account',
}

const PLAN_LABELS: Record<string, string> = {
  free:  'Free',
  basic: 'Pro',   // legacy tier — treated as Pro
  pro:   'Pro',
}

export default function SettingsPage() {
  const navigate      = useNavigate()
  const [searchParams] = useSearchParams()
  const role     = useAuthStore((s) => s.role)
  const station  = useAuthStore((s) => s.station)
  const user     = useAuthStore((s) => s.user)
  const plan     = usePlan()
  const isOwner  = role === 'owner' || role === 'super_admin'
  const isFree   = plan === 'free'
  const userName    = (user?.user_metadata?.full_name as string | undefined) ?? user?.email ?? ''
  const userInitial = userName.charAt(0).toUpperCase()

  const [active, setActive] = useState<Section | null>(null)

  // On desktop, default to Business Info via URL if no section param present
  useEffect(() => {
    if (window.matchMedia('(min-width: 1024px)').matches && !searchParams.get('section')) {
      navigate('/settings?section=business', { replace: true })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Navigate to a specific section via ?section= URL param (e.g. from sidebar dropdown)
  useEffect(() => {
    const param = searchParams.get('section') as Section | null
    const VALID: Section[] = ['business', 'products', 'maintenance', 'team', 'plan', 'account']
    if (param && VALID.includes(param)) {
      setActive(param)
    }
  }, [searchParams])

  const {
    data, isLoading, error,
    addProduct, updateProduct, deleteProduct, reorderProducts,
    updateStationSettings, updateStationName, uploadStationPhoto,
    addContact, updateContact, deleteContact,
  } = useSettings()

  const { data: supplies } = useSupplies()
  const supplyProductMap = useMemo(() => {
    const map: Record<string, string[]> = {}
    for (const supply of supplies) {
      const productIds: string[] = []
      if (supply.supply_product_links && supply.supply_product_links.length > 0) {
        supply.supply_product_links.forEach((l) => { productIds.push(l.product_id) })
      } else if (supply.linked_product_id) {
        productIds.push(supply.linked_product_id)
      }
      for (const pid of productIds) {
        if (!map[pid]) map[pid] = []
        map[pid].push(supply.name)
      }
    }
    return map
  }, [supplies])

  const stationName     = station?.name ?? ''
  const stationPhotoUrl = (station as { photo_url?: string | null } | null)?.photo_url ?? null
  const planLabel       = PLAN_LABELS[station?.plan ?? 'free'] ?? 'Free'

  const visibleStore   = STORE_SECTIONS
  const visibleAccount = ACCOUNT_SECTIONS.filter((s) => !s.ownerOnly || isOwner)

  function renderDetail() {
    if (!active) return null
    switch (active) {
      case 'business':
        return (
          <BusinessSettings
            stationName={stationName}
            stationPhotoUrl={stationPhotoUrl}
            stationSettings={data?.stationSettings ?? null}
            contacts={data?.contacts ?? []}
            isLoading={isLoading}
            onUpdateName={updateStationName}
            onUpdateSettings={updateStationSettings}
            onUploadPhoto={uploadStationPhoto}
            onAddContact={addContact}
            onUpdateContact={updateContact}
            onDeleteContact={deleteContact}
          />
        )
      case 'products':
        return (
          <ProductsTab
            products={data?.products ?? []}
            stationSettings={data?.stationSettings ?? null}
            isLoading={isLoading}
            onAddProduct={addProduct}
            onUpdateProduct={updateProduct}
            onDeleteProduct={deleteProduct}
            onReorderProducts={reorderProducts}
            onUpdateStationSettings={updateStationSettings}
            supplyProductMap={supplyProductMap}
          />
        )
      case 'maintenance':
        if (isFree) return <UpgradeWall title="Maintenance" feature="Maintenance" showTitle={false} />
        return (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <BackwashCard />
              <FilterReplacementCard />
              <BacteriologicalTestCard />
              <PhysicalChemicalTestCard />
              <BrineTankBackwashCard />
              <BrineRegenerationCard />
            </div>
            <div>
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-4">
                Equipment Maintenance Log
              </h2>
              <MaintenanceTable />
            </div>
          </div>
        )
      case 'team':
        if (isFree) return <UpgradeWall title="Team Members" feature="Team Members" showTitle={false} />
        return <TeamSettings />
      case 'plan':
        return <PlanSettings />
      case 'account':
        return <AccountSettings />
    }
  }

  // ── Profile card — reused in both hub and desktop sidebar ──────────────────
  function ProfileCard({ compact = false, noMargin = false }: { compact?: boolean; noMargin?: boolean }) {
    return (
      <div className={cn('flex items-center gap-3', compact ? 'p-4' : (!noMargin && 'mb-8'))}>
        {stationPhotoUrl ? (
          <img
            src={stationPhotoUrl}
            alt={stationName}
            className={cn('rounded-full object-cover shrink-0', compact ? 'h-10 w-10' : 'h-14 w-14')}
          />
        ) : (
          <div className={cn('rounded-full bg-primary/15 flex items-center justify-center shrink-0', compact ? 'h-10 w-10' : 'h-14 w-14')}>
            <Building2 className={cn('text-primary', compact ? 'h-5 w-5' : 'h-7 w-7')} />
          </div>
        )}
        <div className="min-w-0">
          <p className={cn('font-bold text-foreground truncate', compact ? 'text-sm' : 'text-lg')}>{stationName || 'My Station'}</p>
          <Badge variant="outline" className="mt-0.5 text-[10px] font-medium">{planLabel} Plan</Badge>
        </div>
      </div>
    )
  }

  // ── Section card (used in mobile hub) ─────────────────────────────────────
  function SectionCard({ section }: { section: SectionDef }) {
    const Icon = section.icon
    const SECTION_FREE_LOCKED = new Set(['maintenance', 'team'])
    const isLocked = isFree && SECTION_FREE_LOCKED.has(section.id)

    // Maintenance badge — shown when any configured tracker needs attention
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
    const showMaintenanceBadge = section.id === 'maintenance' && !isLocked && (
      (backwashLoaded && backwashConfigured && backwashZone !== 'green') ||
      (filterConfigured       && filterZone       !== 'green') ||
      (bacteConfigured        && bacteZone        !== 'green') ||
      (physChemConfigured     && physChemZone     !== 'green') ||
      (brineBackwashConfigured && brineBackwashZone !== 'green') ||
      (brineRegenConfigured   && brineRegenZone   !== 'green')
    )
    const maintenanceBadgeClass =
      (backwashConfigured      && backwashZone      === 'red') ||
      (filterConfigured        && filterZone        === 'red') ||
      (bacteConfigured         && bacteZone         === 'red') ||
      (physChemConfigured      && physChemZone      === 'red') ||
      (brineBackwashConfigured && brineBackwashZone === 'red') ||
      (brineRegenConfigured    && brineRegenZone    === 'red')
        ? 'bg-red-500'
        : 'bg-yellow-400'

    return (
      <button
        type="button"
        onClick={() => setActive(section.id)}
        className="flex items-center gap-3 w-full rounded-xl border border-border bg-card px-4 py-3.5 hover:bg-accent/50 active:bg-accent transition-colors duration-150 text-left"
      >
        <div className={cn('h-9 w-9 rounded-lg flex items-center justify-center shrink-0', isLocked ? 'bg-muted/60' : 'bg-primary/10')}>
          <Icon className={cn('h-[18px] w-[18px]', isLocked ? 'text-muted-foreground' : 'text-primary')} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={cn('text-sm font-medium', isLocked ? 'text-muted-foreground' : 'text-foreground')}>{section.label}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{section.description}</p>
        </div>
        {isLocked ? (
          <span className="flex items-center gap-0.5 text-[9px] font-bold rounded px-1.5 py-0.5 bg-amber-100 text-amber-700 shrink-0">
            PRO
          </span>
        ) : showMaintenanceBadge ? (
          <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', maintenanceBadgeClass)} />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        )}
      </button>
    )
  }

  return (
    <>
      {error && (
        <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* ── Desktop: full-width content (nav lives in Sidebar) ───────────── */}
      <div className="hidden lg:block">
        {active && (
          <>
            <h1 className="text-2xl font-bold text-foreground mb-6">{SECTION_LABELS[active]}</h1>
            {renderDetail()}
          </>
        )}
      </div>

      {/* ── Mobile: hub → detail ──────────────────────────────────────────── */}
      <div className="lg:hidden">
        {active === null ? (
          /* Hub */
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <ProfileCard noMargin />
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="self-start flex items-center justify-center h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150 shrink-0"
                aria-label="Close settings"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground px-1">
                Store
              </p>
              <div className="space-y-2">
                {visibleStore.map((s) => <SectionCard key={s.id} section={s} />)}
              </div>
            </div>

            {visibleAccount.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground px-1">
                  Account
                </p>
                <div className="space-y-2">
                  {visibleAccount.map((s) => <SectionCard key={s.id} section={s} />)}
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-border">
              <div className="flex items-center gap-2.5 px-1">
                {user && (
                  <div className="h-7 w-7 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                    <span className="text-xs font-bold text-primary leading-none">
                      {(userName || user.email || 'U').charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground truncate leading-tight">
                    {userName || user?.email || 'Account'}
                  </p>
                  <p className="text-[10px] text-muted-foreground capitalize leading-tight">{role ?? 'staff'}</p>
                </div>
                <button
                  type="button"
                  title="Sign Out"
                  onClick={() => void supabase.auth.signOut()}
                  className="h-8 w-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-destructive transition-colors duration-150 shrink-0"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Detail */
          <div>
            <button
              type="button"
              onClick={() => setActive(null)}
              className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors duration-150 mb-5 -ml-1"
            >
              <ArrowLeft className="h-4 w-4" />
              Settings
            </button>
            <h1 className="text-2xl font-bold text-foreground mb-6">{SECTION_LABELS[active]}</h1>
            {renderDetail()}
          </div>
        )}
      </div>
    </>
  )
}
