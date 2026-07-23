import { useCallback, useMemo, useState } from 'react';
import { Header } from '../components/layout/Header';
import { useToast } from '../hooks/useToast';
import type { Product, ProductInput, ProductSort } from '../types';
import { DeleteProductDialog } from '../features/products/DeleteProductDialog';
import { ProductFilters } from '../features/products/ProductFilters';
import { ProductFormModal } from '../features/products/ProductFormModal';
import {
  EmptyCatalogue,
  LoadFailed,
  NoMatches,
  ProductTableSkeleton,
} from '../features/products/ProductStates';
import { ProductTable } from '../features/products/ProductTable';
import { ReorderPanel } from '../features/products/ReorderPanel';
import { collectCategories, isLowStock } from '../features/products/stock';
import { useDebounced, useProducts } from '../features/products/useProducts';

export function DashboardPage() {
  const { notify } = useToast();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [sort, setSort] = useState<ProductSort>('-createdAt');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  // Debounced so typing doesn't fire a request per keystroke.
  const debouncedSearch = useDebounced(search);

  const filters = useMemo(
    () => ({ search: debouncedSearch, category, lowStock: lowStockOnly, sort }),
    [debouncedSearch, category, lowStockOnly, sort],
  );

  const {
    products,
    catalogue,
    loading,
    error,
    refresh,
    createProduct,
    updateProduct,
    deleteProduct,
  } = useProducts(filters);

  const filtersActive = Boolean(debouncedSearch || category || lowStockOnly);

  // Both read the whole catalogue, not the filtered view: a shortage warning
  // that respects the current filter would hide the shortage you need to see,
  // and a category list built from filtered rows drops the ones you'd switch to.
  const needsReorder = useMemo(() => catalogue.filter(isLowStock), [catalogue]);
  const categories = useMemo(() => collectCategories(catalogue), [catalogue]);

  const openAdd = useCallback(() => {
    setEditing(null);
    setFormOpen(true);
  }, []);

  const openEdit = useCallback((product: Product) => {
    setEditing(product);
    setFormOpen(true);
  }, []);

  const clearFilters = useCallback(() => {
    setSearch('');
    setCategory('');
    setLowStockOnly(false);
  }, []);

  /**
   * Scrolls the chosen part into view and marks its row briefly. The warning
   * panel covers the whole catalogue, so the part may be filtered out of the
   * table — in that case clear the filters first, or the click does nothing.
   */
  const jumpToProduct = useCallback(
    (product: Product) => {
      setHighlightedId(product.id);

      const visible = products.some((candidate) => candidate.id === product.id);
      if (!visible) {
        clearFilters();
      }

      // Waits for the row to exist: either the next paint, or the re-fetch
      // triggered by clearing the filters.
      const scrollWhenReady = (attemptsLeft: number) => {
        const row =
          document.getElementById(`product-${product.id}`) ??
          document.getElementById(`product-mobile-${product.id}`);

        if (row) {
          row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (attemptsLeft > 0) {
          setTimeout(() => scrollWhenReady(attemptsLeft - 1), 100);
        }
      };

      scrollWhenReady(10);
      setTimeout(() => setHighlightedId(null), 2500);
    },
    [products, clearFilters],
  );

  // Errors propagate so the modal can attach them to the right input.
  const handleSubmit = useCallback(
    async (input: ProductInput) => {
      if (editing) {
        await updateProduct(editing.id, input);
        notify(`Saved changes to ${input.sku}`);
      } else {
        await createProduct(input);
        notify(`Added ${input.sku} to the catalogue`);
      }
    },
    [editing, updateProduct, createProduct, notify],
  );

  const handleDelete = useCallback(
    async (product: Product) => {
      await deleteProduct(product.id);
      notify(`Deleted ${product.sku}`);
    },
    [deleteProduct, notify],
  );

  return (
    <div className="min-h-screen bg-paper">
      <Header />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-5">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink-900">Stock on hand</h1>
            <p className="mt-1 text-sm text-ink-400">
              {loading && products.length === 0
                ? 'Loading your catalogue…'
                : `${products.length} ${products.length === 1 ? 'part' : 'parts'}${
                    filtersActive ? ' matching your filters' : ' in the catalogue'
                  }`}
            </p>
          </div>

          {!loading && !error && <ReorderPanel products={needsReorder} onSelect={jumpToProduct} />}

          <ProductFilters
            search={search}
            onSearchChange={setSearch}
            category={category}
            onCategoryChange={setCategory}
            categories={categories}
            lowStockOnly={lowStockOnly}
            onLowStockChange={setLowStockOnly}
            onAdd={openAdd}
          />

          {error ? (
            <LoadFailed message={error} onRetry={refresh} />
          ) : loading && products.length === 0 ? (
            <ProductTableSkeleton />
          ) : products.length === 0 ? (
            filtersActive ? (
              <NoMatches onClear={clearFilters} />
            ) : (
              <EmptyCatalogue onAdd={openAdd} />
            )
          ) : (
            <ProductTable
              products={products}
              sort={sort}
              onSortChange={setSort}
              onEdit={openEdit}
              onDelete={setDeleting}
              highlightedId={highlightedId}
            />
          )}
        </div>
      </main>

      <ProductFormModal
        open={formOpen}
        product={editing}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <DeleteProductDialog
        product={deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
