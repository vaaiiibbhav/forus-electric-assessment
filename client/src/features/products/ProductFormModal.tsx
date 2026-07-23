import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { InputField } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Modal';
import { toRequestError } from '../../lib/errors';
import type { Product, ProductInput } from '../../types';

interface ProductFormModalProps {
  open: boolean;
  /** The product being edited, or null when adding a new one. */
  product: Product | null;
  onClose: () => void;
  onSubmit: (input: ProductInput) => Promise<unknown>;
}

/** Form values are strings: number inputs report "" while being cleared. */
interface FormValues {
  sku: string;
  name: string;
  quantity: string;
  category: string;
  lowStockThreshold: string;
}

const EMPTY: FormValues = {
  sku: '',
  name: '',
  quantity: '',
  category: '',
  lowStockThreshold: '10',
};

function toFormValues(product: Product | null): FormValues {
  if (!product) return EMPTY;

  return {
    sku: product.sku,
    name: product.name,
    quantity: String(product.quantity),
    category: product.category,
    lowStockThreshold: String(product.lowStockThreshold),
  };
}

/**
 * Mirrors the server's Zod rules so an obvious mistake is caught without a
 * round trip. The server stays the authority — anything that slips past here
 * comes back as a field error and is merged into the same display.
 */
function validate(values: FormValues): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!values.sku.trim()) errors.sku = 'SKU is required';
  if (!values.name.trim()) errors.name = 'Product name is required';
  if (!values.category.trim()) errors.category = 'Category is required';

  const quantity = Number(values.quantity);
  if (values.quantity.trim() === '') {
    errors.quantity = 'Quantity is required';
  } else if (!Number.isInteger(quantity)) {
    errors.quantity = 'Quantity must be a whole number';
  } else if (quantity < 0) {
    errors.quantity = 'Quantity cannot be negative';
  }

  const threshold = Number(values.lowStockThreshold);
  if (values.lowStockThreshold.trim() === '') {
    errors.lowStockThreshold = 'Reorder point is required';
  } else if (!Number.isInteger(threshold)) {
    errors.lowStockThreshold = 'Reorder point must be a whole number';
  } else if (threshold < 0) {
    errors.lowStockThreshold = 'Reorder point cannot be negative';
  }

  return errors;
}

export function ProductFormModal({ open, product, onClose, onSubmit }: ProductFormModalProps) {
  const [values, setValues] = useState<FormValues>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isEdit = product !== null;

  // Reset when the modal opens so a previous edit never bleeds into the next.
  useEffect(() => {
    if (!open) return;
    setValues(toFormValues(product));
    setErrors({});
    setFormError(null);
  }, [open, product]);

  const setField = (field: keyof FormValues) => (event: { target: { value: string } }) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    // Clear the message as soon as the field is touched; re-validated on submit.
    setErrors((current) => {
      if (!current[field]) return current;
      const { [field]: _removed, ...rest } = current;
      return rest;
    });
  };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const clientErrors = validate(values);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setFormError(null);
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      await onSubmit({
        sku: values.sku.trim(),
        name: values.name.trim(),
        category: values.category.trim(),
        quantity: Number(values.quantity),
        lowStockThreshold: Number(values.lowStockThreshold),
      });
      onClose();
    } catch (caught) {
      const requestError = toRequestError(caught);
      // A duplicate SKU comes back as a 409 naming the field; it lands on the
      // input rather than in a banner, and the modal stays open with the values.
      setErrors(requestError.fieldErrors);
      setFormError(
        Object.keys(requestError.fieldErrors).length > 0 ? null : requestError.message,
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit product' : 'Add product'}
      description={
        isEdit ? `Update the record for ${product.sku}.` : 'Add a part to the stockroom catalogue.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="product-form" loading={saving}>
            {isEdit ? 'Save changes' : 'Add product'}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {formError && (
          <p role="alert" className="rounded-md bg-stock-out-soft px-3 py-2 text-sm text-stock-out">
            {formError}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label="SKU"
            name="sku"
            mono
            autoComplete="off"
            placeholder="ELC-1001"
            value={values.sku}
            onChange={setField('sku')}
            error={errors.sku}
          />
          <InputField
            label="Category"
            name="category"
            autoComplete="off"
            placeholder="Electronics"
            value={values.category}
            onChange={setField('category')}
            error={errors.category}
          />
        </div>

        <InputField
          label="Product name"
          name="name"
          autoComplete="off"
          placeholder="ESP32-WROOM Module"
          value={values.name}
          onChange={setField('name')}
          error={errors.name}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label="Quantity on hand"
            name="quantity"
            type="number"
            min={0}
            step={1}
            mono
            inputMode="numeric"
            value={values.quantity}
            onChange={setField('quantity')}
            error={errors.quantity}
          />
          <InputField
            label="Reorder point"
            name="lowStockThreshold"
            type="number"
            min={0}
            step={1}
            mono
            inputMode="numeric"
            value={values.lowStockThreshold}
            onChange={setField('lowStockThreshold')}
            error={errors.lowStockThreshold}
            hint="Flagged for reorder at or below this level."
          />
        </div>
      </form>
    </Modal>
  );
}
