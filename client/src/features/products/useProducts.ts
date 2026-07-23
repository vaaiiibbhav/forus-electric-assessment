import axios from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toRequestError } from '../../lib/errors';
import type { Product, ProductFilters, ProductInput, ProductUpdate } from '../../types';
import * as productApi from './product.api';

interface UseProductsResult {
  /** The filtered list, as shown in the table. */
  products: Product[];
  /**
   * The whole catalogue, ignoring filters.
   *
   * The reorder warning and the category dropdown read from this: a warning
   * that only covers the current filter would hide the very shortage you need
   * to know about, and a category list built from filtered results drops the
   * options you'd want to switch to.
   */
  catalogue: Product[];
  loading: boolean;
  /** Set only when the list itself failed to load. Mutation errors are thrown. */
  error: string | null;
  refresh: () => void;
  createProduct: (input: ProductInput) => Promise<Product>;
  updateProduct: (id: string, input: ProductUpdate) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>;
}

/**
 * Owns the product list and its mutations.
 *
 * Mutations re-fetch rather than patching local state, so filters and sorting
 * stay authoritative on the server — editing an item out of the current filter
 * makes it leave the table, which is the honest result.
 *
 * Mutation errors are re-thrown for the caller to handle, because the form
 * needs them to attach field-level messages to its inputs.
 */
export function useProducts(filters: ProductFilters): UseProductsResult {
  const [products, setProducts] = useState<Product[]>([]);
  const [unfiltered, setUnfiltered] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const { search, category, lowStock, sort } = filters;

  const filtersActive = Boolean(search || category || lowStock);

  // Guards against a slow early request resolving after a newer one.
  const requestId = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    const currentRequest = ++requestId.current;

    setLoading(true);

    void (async () => {
      try {
        const result = await productApi.listProducts(
          { search, category, lowStock, sort },
          controller.signal,
        );
        if (currentRequest !== requestId.current) return;
        setProducts(result.products);
        setError(null);
      } catch (caught) {
        // A cancelled request is a superseded one, not a failure to report.
        if (axios.isCancel(caught) || currentRequest !== requestId.current) return;
        setError(toRequestError(caught).message);
      } finally {
        if (currentRequest === requestId.current) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [search, category, lowStock, sort, reloadToken]);

  /**
   * Second, unfiltered fetch backing the reorder warning and category list.
   * Skipped entirely while no filter is active, since the filtered list is then
   * already the whole catalogue.
   */
  useEffect(() => {
    if (!filtersActive) {
      setUnfiltered([]);
      return;
    }

    const controller = new AbortController();

    void (async () => {
      try {
        const result = await productApi.listProducts({}, controller.signal);
        setUnfiltered(result.products);
      } catch {
        // The table's own error state already covers a failing API; the
        // warning panel simply stays as it was rather than showing a second one.
      }
    })();

    return () => controller.abort();
  }, [filtersActive, reloadToken]);

  const catalogue = filtersActive ? unfiltered : products;

  const refresh = useCallback(() => setReloadToken((token) => token + 1), []);

  const createProduct = useCallback(
    async (input: ProductInput) => {
      const created = await productApi.createProduct(input);
      refresh();
      return created;
    },
    [refresh],
  );

  const updateProduct = useCallback(
    async (id: string, input: ProductUpdate) => {
      const updated = await productApi.updateProduct(id, input);
      refresh();
      return updated;
    },
    [refresh],
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      await productApi.deleteProduct(id);
      refresh();
    },
    [refresh],
  );

  return {
    products,
    catalogue,
    loading,
    error,
    refresh,
    createProduct,
    updateProduct,
    deleteProduct,
  };
}

/** Delays a rapidly-changing value, so typing in search doesn't fire per keystroke. */
export function useDebounced<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
