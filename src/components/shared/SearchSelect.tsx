import { useState, useEffect } from 'react'
import { X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

// ── Types ─────────────────────────────────────────────────────────────────────

interface NamedItem {
  id:   string
  name: string
}

interface SearchSelectProps {
  items:       NamedItem[]
  value:       string | null     // selected id, or null for empty
  onChange:    (id: string | null) => void
  placeholder?: string
  className?:  string
}

// ── Component ─────────────────────────────────────────────────────────────────
//
// Search-then-select picker for any list of {id, name} items.
// - Empty state: search input (triggers after 3 chars)
// - Selected state: name chip with X to clear
// - No "create new" affordance — selects existing items only
// - Query state is internal; resets automatically when value is cleared externally

export function SearchSelect({
  items,
  value,
  onChange,
  placeholder = 'Search…',
  className,
}: SearchSelectProps) {
  const [query, setQuery] = useState('')

  // Reset query whenever the selection is cleared externally (e.g. form reset)
  useEffect(() => {
    if (!value) setQuery('')
  }, [value])

  const selected = value ? (items.find((item) => item.id === value) ?? null) : null
  const filtered = query.length >= 3
    ? items.filter((item) => item.name.toLowerCase().includes(query.toLowerCase()))
    : []

  // ── Selected chip ──────────────────────────────────────────────────────────

  if (selected) {
    return (
      <div className={cn('flex items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-2', className)}>
        <span className="flex-1 min-w-0 text-sm truncate">{selected.name}</span>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="shrink-0 text-muted-foreground hover:text-foreground transition-colors duration-150"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    )
  }

  // ── Search input + dropdown ────────────────────────────────────────────────

  return (
    <div className={cn('relative', className)}>
      <Input
        placeholder={placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
      />
      {query.length >= 3 && (
        <div className="absolute z-20 mt-1 w-full rounded-md border border-border bg-card shadow-lg max-h-52 overflow-y-auto">
          {filtered.length > 0 ? (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                className="w-full flex items-center px-3 py-2 hover:bg-accent text-left"
                onClick={() => { onChange(item.id); setQuery('') }}
              >
                <span className="text-sm">{item.name}</span>
              </button>
            ))
          ) : (
            <p className="px-3 py-2 text-xs text-muted-foreground">No matches</p>
          )}
        </div>
      )}
    </div>
  )
}
