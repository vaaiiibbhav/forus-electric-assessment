import { api, unwrap } from '../../lib/api';
import type { AuditLogEntry, Order, OrderLineInput } from '../../types';

export function listOrders(signal?: AbortSignal): Promise<{ orders: Order[]; count: number }> {
  return unwrap(api.get('/orders', { signal }));
}

export async function createOrder(items: OrderLineInput[]): Promise<Order> {
  const { order } = await unwrap<{ order: Order }>(api.post('/orders', { items }));
  return order;
}

export function getOrder(id: string): Promise<{ order: Order; auditLog: AuditLogEntry[] }> {
  return unwrap(api.get(`/orders/${id}`));
}
