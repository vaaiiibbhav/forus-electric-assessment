import { Button } from '../../components/ui/Button';
import { cn } from '../../lib/cn';

interface ProductFiltersProps {
  search: string;
  onSearchChange: (search: string) => void;
  category: string;
  onCategoryChange: (category: string) => void;
  categories: string[];
  lowStockOnly: boolean;
  onLowStockChange: (lowStockOnly: boolean) => void;
  onAdd: () => void;
}

export function ProductFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  categories,
  lowStockOnly,
  onLowStockChange,
  onAdd,
}: ProductFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Full width on its own row below sm, where sharing a line squashes it. */}
      <div className="relative w-full min-w-0 sm:w-auto sm:flex-1 sm:max-w-xs">
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-400"
        >
          <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
          <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search name or SKU"
          aria-label="Search products by name or SKU"
          className="h-9 w-full rounded-md border border-rule-strong bg-surface pr-3 pl-9 text-sm text-ink-800 transition-colors placeholder:text-ink-400/70 hover:border-ink-400/60 focus:border-signal-500"
        />
      </div>

      <select
        value={category}
        onChange={(event) => onCategoryChange(event.target.value)}
        aria-label="Filter by category"
        className="h-9 cursor-pointer rounded-md border border-rule-strong bg-surface px-2.5 text-sm text-ink-800 transition-colors hover:border-ink-400/60 focus:border-signal-500"
      >
        <option value="">All categories</option>
        {categories.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={() => onLowStockChange(!lowStockOnly)}
        aria-pressed={lowStockOnly}
        className={cn(
          'h-9 rounded-md border px-3 text-sm font-medium transition-colors',
          lowStockOnly
            ? 'border-stock-low bg-stock-low-soft text-stock-low'
            : 'border-rule-strong bg-surface text-ink-600 hover:border-ink-400/60',
        )}
      >
        Needs reorder
      </button>

      <div className="ml-auto">
        <Button onClick={onAdd} size="sm" className="h-9">
          <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5">
            <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          Add product
        </Button>
      </div>
    </div>
  );
}
