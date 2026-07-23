import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Spinner } from '../../components/ui/Spinner';
import { cn } from '../../lib/cn';
import { toRequestError } from '../../lib/errors';
import type { Order, OrderLineInput, Product } from '../../types';
import { listProducts } from '../products/product.api';
import { OrderResult } from './OrderResult';

interface CreateOrderModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (items: OrderLineInput[]) => Promise<Order>;
}

interface Line {
  key: number;
  productId: string;
  quantity: string;
}

const emptyLine = (key: number): Line => ({ key, productId: '', quantity: '1' });

export function CreateOrderModal({ open, onClose, onSubmit }: CreateOrderModalProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [lines, setLines] = useState<Line[]>([emptyLine(0)]);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Order | null>(null);
  const nextKey = useRef(1);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  // Load the catalogue fresh each open — stock shifts as orders are placed.
  useEffect(() => {
    if (!open) return;

    resetForm();
    setLoadingProducts(true);
    const controller = new AbortController();

    void (async () => {
      try {
        const { products: list } = await listProducts({ sort: 'name' }, controller.signal);
        setProducts(list);
      } catch {
        setFormError('Could not load your products. Close and try again.');
      } finally {
        setLoadingProducts(false);
      }
    })();

    return () => controller.abort();
    // resetForm is stable for the modal's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function resetForm() {
    nextKey.current = 1;
    setLines([emptyLine(0)]);
    setErrors({});
    setFormError(null);
    setResult(null);
  }

  function updateLine(key: number, patch: Partial<Line>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
    setErrors((current) => {
      if (!current[key]) return current;
      const { [key]: _removed, ...rest } = current;
      return rest;
    });
  }

  function addLine() {
    setLines((current) => [...current, emptyLine(nextKey.current++)]);
  }

  function removeLine(key: number) {
    setLines((current) => (current.length === 1 ? current : current.filter((l) => l.key !== key)));
  }

  function validate(): { items: OrderLineInput[] } | null {
    const nextErrors: Record<number, string> = {};
    const seen = new Set<string>();
    const items: OrderLineInput[] = [];

    for (const line of lines) {
      const product = byId.get(line.productId);
      if (!product) {
        nextErrors[line.key] = 'Choose a product';
        continue;
      }
      if (seen.has(product.sku)) {
        nextErrors[line.key] = 'This product is already on the order';
        continue;
      }
      const quantity = Number(line.quantity);
      if (line.quantity.trim() === '' || !Number.isInteger(quantity) || quantity < 1) {
        nextErrors[line.key] = 'Enter a quantity of 1 or more';
        continue;
      }
      seen.add(product.sku);
      items.push({ sku: product.sku, quantity });
    }

    if (Object.keys(nextErrors).length > 0 || items.length === 0) {
      setErrors(nextErrors);
      return null;
    }
    return { items };
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const valid = validate();
    if (!valid) return;

    setSubmitting(true);
    setFormError(null);
    try {
      const order = await onSubmit(valid.items);
      setResult(order); // switch to the result view
    } catch (caught) {
      setFormError(toRequestError(caught).message);
    } finally {
      setSubmitting(false);
    }
  }

  const footer = result ? (
    <>
      <Button variant="secondary" onClick={resetForm}>
        Place another
      </Button>
      <Button onClick={onClose}>Done</Button>
    </>
  ) : (
    <>
      <Button variant="secondary" onClick={onClose} disabled={submitting}>
        Cancel
      </Button>
      <Button type="submit" form="order-form" loading={submitting} disabled={loadingProducts}>
        Place order
      </Button>
    </>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={result ? 'Order placed' : 'Place an order'}
      description={
        result
          ? 'Here’s how it was fulfilled against current stock.'
          : 'Add products and quantities. Short lines are fulfilled as far as stock allows and the rest is backordered.'
      }
      footer={footer}
    >
      {result ? (
        <OrderResult order={result} />
      ) : loadingProducts ? (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-ink-400">
          <Spinner className="h-4 w-4" />
          Loading products…
        </div>
      ) : products.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-400">
          You have no products yet. Add some on the dashboard first.
        </p>
      ) : (
        <form id="order-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
          {formError && (
            <p role="alert" className="rounded-md bg-stock-out-soft px-3 py-2 text-sm text-stock-out">
              {formError}
            </p>
          )}

          <div className="flex flex-col gap-2.5">
            {lines.map((line) => {
              const product = byId.get(line.productId);
              const requested = Number(line.quantity);
              const willBackorder =
                product && Number.isInteger(requested) && requested > product.quantity;

              return (
                <div key={line.key} className="flex flex-col gap-1">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <select
                        aria-label="Product"
                        value={line.productId}
                        onChange={(e) => updateLine(line.key, { productId: e.target.value })}
                        className={cn(
                          'h-10 w-full rounded-md border bg-surface px-3 text-sm text-ink-800 transition-colors',
                          errors[line.key]
                            ? 'border-stock-out'
                            : 'border-rule-strong hover:border-ink-400/60 focus:border-signal-500',
                        )}
                      >
                        <option value="">Select a product…</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.sku} — {p.name} ({p.quantity} in stock)
                          </option>
                        ))}
                      </select>
                    </div>

                    <input
                      type="number"
                      min={1}
                      step={1}
                      inputMode="numeric"
                      aria-label="Quantity"
                      value={line.quantity}
                      onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                      className={cn(
                        'tabular h-10 w-20 rounded-md border bg-surface px-2.5 text-right text-sm text-ink-800 transition-colors',
                        errors[line.key]
                          ? 'border-stock-out'
                          : 'border-rule-strong hover:border-ink-400/60 focus:border-signal-500',
                      )}
                    />

                    <button
                      type="button"
                      onClick={() => removeLine(line.key)}
                      disabled={lines.length === 1}
                      aria-label="Remove line"
                      className="grid h-10 w-9 place-items-center rounded-md text-ink-400 transition-colors hover:bg-ink-800/6 hover:text-ink-800 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
                        <path d="M3.5 8h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>

                  {errors[line.key] ? (
                    <p role="alert" className="pl-1 text-xs font-medium text-stock-out">
                      {errors[line.key]}
                    </p>
                  ) : willBackorder ? (
                    <p className="pl-1 text-xs text-stock-low">
                      Only {product?.quantity} in stock — {requested - (product?.quantity ?? 0)} will
                      backorder.
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div>
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-signal-500 transition-colors hover:text-signal-600"
            >
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
                <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              Add another product
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
