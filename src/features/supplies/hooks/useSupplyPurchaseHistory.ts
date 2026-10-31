import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import type { Expense } from '@/features/expenses/types'

interface UseSupplyPurchaseHistoryReturn {
  data: Expense[]
  isLoading: boolean
  error: string | null
}

// Match expense item against supply name in both directions so renamed
// supplies still find their older expense records.
// e.g. expense item "Cap Seal" matches supply "Cap Seal - small (for Slim)"
// because the new name contains the old item label.
// Skips generic 'Supplies' label (logged without a specific supply selected).
function matchesSupply(expenseItem: string, supplyName: string): boolean {
  const item  = expenseItem.trim().toLowerCase()
  const name  = supplyName.trim().toLowerCase()
  if (!item || item === 'supplies') return false
  return item.includes(name) || name.includes(item)
}

export function useSupplyPurchaseHistory(supplyName: string | null): UseSupplyPurchaseHistoryReturn {
  const stationId = useAuthStore((s) => s.stationId)
  const [data, setData] = useState<Expense[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    if (!stationId || !supplyName) { setData([]); return }
    setIsLoading(true)
    setError(null)
    try {
      // Phase 1 — count total supplies-category rows for this station.
      // Supabase silently caps unfiltered queries at 1 000 rows; a station
      // with many supply purchases over time can exceed that, so we batch.
      const { count, error: countErr } = await supabase
        .from('expenses')
        .select('*', { count: 'exact', head: true })
        .eq('station_id', stationId)
        .eq('category', 'supplies')
      if (countErr) throw new Error(countErr.message)

      const total = count ?? 0
      if (total === 0) { setData([]); return }

      // Phase 2 — fetch all rows in parallel 1 000-row batches, then
      // filter client-side so renamed supply items still match older records.
      const BATCH = 1000
      const batchResults = await Promise.all(
        Array.from({ length: Math.ceil(total / BATCH) }, (_, i) =>
          supabase
            .from('expenses')
            .select('*')
            .eq('station_id', stationId)
            .eq('category', 'supplies')
            .order('expense_date', { ascending: false })
            .order('created_at',   { ascending: false })
            .range(i * BATCH, i * BATCH + BATCH - 1)
        )
      )
      for (const res of batchResults) {
        if (res.error) throw new Error(res.error.message)
      }
      const rows: Expense[] = batchResults.flatMap((r) => (r.data ?? []) as Expense[])

      const matched = rows.filter((row) => matchesSupply(row.item, supplyName))
      setData(matched)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load history')
    } finally {
      setIsLoading(false)
    }
  }, [stationId, supplyName])

  useEffect(() => {
    void fetchData()
  }, [fetchData])

  return { data, isLoading, error }
}
