import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { toRequestError } from '../../lib/errors';
import type { Product } from '../../types';

interface DeleteProductDialogProps {
  product: Product | null;
  onClose: () => void;
  onConfirm: (product: Product) => Promise<void>;
}

export function DeleteProductDialog({ product, onClose, onConfirm }: DeleteProductDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (product) setError(null);
  }, [product]);

  async function handleConfirm() {
    if (!product) return;

    setDeleting(true);
    try {
      await onConfirm(product);
      onClose();
    } catch (caught) {
      setError(toRequestError(caught).message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Modal
      open={product !== null}
      onClose={onClose}
      size="sm"
      title="Delete product"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={deleting}>
            Keep it
          </Button>
          <Button variant="danger" onClick={handleConfirm} loading={deleting}>
            Delete product
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-600">
        {/* Naming the exact record is what makes this dialog worth showing. */}
        <span className="tabular font-medium text-ink-900">{product?.sku}</span>{' '}
        <span className="font-medium text-ink-900">{product?.name}</span> will be removed from the
        catalogue. This cannot be undone.
      </p>

      {error && (
        <p role="alert" className="mt-3 rounded-md bg-stock-out-soft px-3 py-2 text-sm text-stock-out">
          {error}
        </p>
      )}
    </Modal>
  );
}
