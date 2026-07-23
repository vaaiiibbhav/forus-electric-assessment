import { useState, type FormEvent } from 'react';
import { Header } from '../components/layout/Header';
import { Button } from '../components/ui/Button';
import { InputField } from '../components/ui/Field';
import { Spinner } from '../components/ui/Spinner';
import { toRequestError } from '../lib/errors';
import type { ShippingQuote } from '../types';
import { useOrders } from '../features/orders/useOrders';
import { getShippingQuote } from '../features/shipping/shipping.api';
import { ShippingQuoteResult } from '../features/shipping/ShippingQuoteResult';

/** Mirrors the server's 6-digit Indian pincode rule so a bad value is caught before the request. */
function validatePincode(value: string): string | undefined {
  if (!value.trim()) return 'Destination pincode is required';
  if (!/^[1-9][0-9]{5}$/.test(value.trim())) return 'Enter a valid 6-digit pincode';
  return undefined;
}

export function ShippingPage() {
  const { orders, loading: ordersLoading } = useOrders();

  const [orderId, setOrderId] = useState('');
  const [pincode, setPincode] = useState('');
  const [errors, setErrors] = useState<{ orderId?: string; pincode?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [quote, setQuote] = useState<ShippingQuote | null>(null);

  // Orders with nothing fulfilled have nothing to ship — shown, but flagged.
  const shippableOrders = orders.filter((order) => order.totalItemsFulfilled > 0);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const nextErrors: typeof errors = {
      orderId: orderId ? undefined : 'Choose an order',
      pincode: validatePincode(pincode),
    };
    if (nextErrors.orderId || nextErrors.pincode) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setFormError(null);
    setSubmitting(true);
    setQuote(null);

    try {
      const result = await getShippingQuote({ orderId, destinationPincode: pincode.trim() });
      setQuote(result);
    } catch (caught) {
      setFormError(toRequestError(caught).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper">
      <Header />

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-5">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink-900">Shipping &amp; routing</h1>
            <p className="mt-1 text-sm text-ink-400">
              Estimate cost and vehicle assignment for a fulfilled order, by destination pincode.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col gap-4 rounded-card border border-rule bg-surface p-4 sm:p-5"
          >
            {formError && (
              <p role="alert" className="rounded-md bg-stock-out-soft px-3 py-2 text-sm text-stock-out">
                {formError}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="order-select" className="eyebrow">
                  Order
                </label>
                <select
                  id="order-select"
                  value={orderId}
                  onChange={(event) => {
                    setOrderId(event.target.value);
                    setErrors((current) => ({ ...current, orderId: undefined }));
                  }}
                  disabled={ordersLoading}
                  className="h-10 w-full rounded-md border border-rule-strong bg-surface px-3 text-sm text-ink-800 transition-colors hover:border-ink-400/60 focus:border-signal-500 disabled:cursor-not-allowed disabled:bg-paper"
                >
                  <option value="">
                    {ordersLoading ? 'Loading orders…' : 'Select an order…'}
                  </option>
                  {shippableOrders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.orderId} — {order.totalItemsFulfilled} unit
                      {order.totalItemsFulfilled === 1 ? '' : 's'} to ship
                    </option>
                  ))}
                </select>
                {errors.orderId && (
                  <p role="alert" className="text-xs font-medium text-stock-out">
                    {errors.orderId}
                  </p>
                )}
                {!ordersLoading && shippableOrders.length === 0 && (
                  <p className="text-xs text-ink-400">
                    No orders have fulfilled units yet — place one from the Orders tab first.
                  </p>
                )}
              </div>

              <div className="sm:w-40">
                <InputField
                  label="Destination pincode"
                  mono
                  inputMode="numeric"
                  placeholder="400001"
                  value={pincode}
                  onChange={(event) => {
                    setPincode(event.target.value);
                    setErrors((current) => ({ ...current, pincode: undefined }));
                  }}
                  error={errors.pincode}
                />
              </div>
            </div>

            <Button type="submit" loading={submitting} className="self-start">
              Get shipping estimate
            </Button>
          </form>

          {submitting ? (
            <div className="flex items-center justify-center gap-2 rounded-card border border-rule bg-surface py-10 text-sm text-ink-400">
              <Spinner className="h-4 w-4" />
              Calculating the cheapest route…
            </div>
          ) : quote ? (
            <div className="rounded-card border border-rule bg-surface p-4 sm:p-5">
              <ShippingQuoteResult quote={quote} />
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
