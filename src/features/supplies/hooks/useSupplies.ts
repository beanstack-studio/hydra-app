import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import type { Supply, SupplyInput, SupplyStatus, SupplyProductLink } from '../types'

function computeStatus(qty: number, threshold: number): SupplyStatus {
  if (qty <= 0) return 'out_of_stock'
  if (qty <= threshold) return 'low_stock'
  return 'in_stock'
}

interface UseSuppliesReturn {
  data: Supply[]
  isLoading: boolean
  error: string | null
  addSupply: (input: SupplyInput) => Promise<void>
  updateSupply: (id: string, input: Partial<SupplyInput>) => Promise<void>
  deleteSupply: (id: string) => Promise<void>
  adjustQty: (id: string, newQty: number) => Promise<void>
}

export function useSupplies(): UseSuppliesReturn {
  const stationId = useAuthStore((s) => s.stationId)
  const [data, setData] = useState<Supply[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    if (!stationId) { setIsLoading(false); return }
    setError(null)
    try {
      const { data: rows, error: e } = await supabase
        .from('supplies')
        .select('*')
        .eq('station_id', stationId)
        .order('name')
      if (e) throw new Error(e.message)

      // Fetch product links separately — table may not exist yet (ignore errors)
      const { data: linksData } = await supabase
        .from('supply_product_links')
        .select('supply_id, product_id, units_per_sale')
        .eq('station_id', stationId)

      const linksMap = new Map<string, SupplyProductLink[]>()
      for (const link of (linksData ?? []) as { supply_id: string; product_id: string; units_per_sale: number }[]) {
        const existing = linksMap.get(link.supply_id) ?? []
        linksMap.set(link.supply_id, [...existing, { product_id: link.product_id, units_per_sale: link.units_per_sale }])
      }

      setData((rows ?? []).map((row) => ({
        ...row,
        supply_product_links: linksMap.get((row as { id: string }).id) ?? [],
      })) as Supply[])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load supplies')
    } finally {
      setIsLoading(false)
    }
  }, [stationId])

  useEffect(() => {
    void fetchData()
    if (!stationId) return
    const channel = supabase
      .channel(`supplies:${stationId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'supplies', filter: `station_id=eq.${stationId}` }, () => { void fetchData() })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [fetchData, stationId])

  const saveProductLinks = useCallback(async (supplyId: string, links: SupplyProductLink[]) => {
    if (!stationId) return
    const validLinks = links.filter((l) => l.product_id)

    // Always delete existing links first — including when clearing all links.
    // The early-return guard that previously blocked this was added before the
    // supply_product_links RLS policy existed (migration 20260617000000 added a
    // FOR ALL policy that covers DELETE). Skipping DELETE when validLinks is empty
    // left stale junction-table rows that caused continued stock deductions and
    // incorrect "Used For" / modal state after a supply was unlinked.
    const { error: deleteErr } = await supabase
      .from('supply_product_links')
      .delete()
      .eq('supply_id', supplyId)
      .eq('station_id', stationId)
    if (deleteErr) throw new Error(deleteErr.message)

    if (validLinks.length === 0) return

    const { error: insertErr } = await supabase.from('supply_product_links').insert(
      validLinks.map((l) => ({
        station_id: stationId,
        supply_id:  supplyId,
        product_id: l.product_id,
        units_per_sale: l.units_per_sale,
      }))
    )
    // Silently ignore RLS 42501 — single link via linked_product_id column still works
    if (insertErr && insertErr.code !== '42501') throw new Error(insertErr.message)
  }, [stationId])

  const addSupply = useCallback(async (input: SupplyInput) => {
    if (!stationId) return
    const { name, type, qty, price_per_unit, store, last_purchased_at, threshold, linked_product_id, units_per_sale } = input
    const { data: newRow, error: e } = await supabase.from('supplies').insert({
      station_id: stationId,
      name, type, qty, price_per_unit, store, last_purchased_at, threshold, linked_product_id, units_per_sale,
    }).select('id').single()
    if (e) throw new Error(e.message)
    if (newRow && input.product_links) {
      await saveProductLinks((newRow as { id: string }).id, input.product_links)
    }
    await fetchData()
  }, [stationId, fetchData, saveProductLinks])

  const updateSupply = useCallback(async (id: string, input: Partial<SupplyInput>) => {
    // Build only DB-safe fields (exclude product_links which is not a DB column)
    const dbFields: Record<string, unknown> = {}
    if (input.name              !== undefined) dbFields.name              = input.name
    if (input.threshold         !== undefined) dbFields.threshold         = input.threshold
    if (input.linked_product_id !== undefined) dbFields.linked_product_id = input.linked_product_id
    if (input.units_per_sale    !== undefined) dbFields.units_per_sale    = input.units_per_sale
    if (input.qty               !== undefined) dbFields.qty               = input.qty
    if (input.price_per_unit    !== undefined) dbFields.price_per_unit    = input.price_per_unit
    if (input.store             !== undefined) dbFields.store             = input.store
    if (input.last_purchased_at !== undefined) dbFields.last_purchased_at = input.last_purchased_at

    if (Object.keys(dbFields).length > 0) {
      const { error: e } = await supabase.from('supplies').update(dbFields).eq('id', id)
      if (e) throw new Error(e.message)
    }

    if (input.product_links !== undefined) {
      await saveProductLinks(id, input.product_links)
    }

    await fetchData()
  }, [fetchData, saveProductLinks])

  const deleteSupply = useCallback(async (id: string) => {
    const { error: e } = await supabase.from('supplies').delete().eq('id', id)
    if (e) throw new Error(e.message)
    await fetchData()
  }, [fetchData])

  const adjustQty = useCallback(async (id: string, newQty: number) => {
    const { error: e } = await supabase
      .from('supplies')
      .update({ qty: Math.max(0, newQty) })
      .eq('id', id)
    if (e) throw new Error(e.message)
    await fetchData()
  }, [fetchData])

  return { data, isLoading, error, addSupply, updateSupply, deleteSupply, adjustQty }
}

export { computeStatus }
