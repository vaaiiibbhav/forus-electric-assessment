import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { toRequestError } from '../../lib/errors';
import type { Order, OrderLineInput } from '../../types';
import * as orderApi from './order.api';

interface UseOrdersResult {
  orders: Order[];
  loading: boolean;
  error: string | null;
  refresh: () => void;
  /** Places an order and refreshes history. Errors are re-thrown for the form. */
  placeOrder: (items: OrderLineInput[]) => Promise<Order>;
}

/**
 * Owns the order history and placement. Like useProducts, a successful mutation
 * re-fetches rather than patching local state, so the list always reflects the
 * server. Placement errors are re-thrown so the create form can surface them.
 */
export function useOrders(): UseOrdersResult {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);

    void (async () => {
      try {
        const result = await orderApi.listOrders(controller.signal);
        setOrders(result.orders);
        setError(null);
      } catch (caught) {
        if (axios.isCancel(caught)) return;
        setError(toRequestError(caught).message);
      } finally {
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [reloadToken]);

  const refresh = useCallback(() => setReloadToken((token) => token + 1), []);

  const placeOrder = useCallback(
    async (items: OrderLineInput[]) => {
      const order = await orderApi.createOrder(items);
      refresh();
      return order;
    },
    [refresh],
  );

  return { orders, loading, error, refresh, placeOrder };
}
