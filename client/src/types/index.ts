export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  quantity: number;
  category: string;
  lowStockThreshold: number;
  createdAt: string;
  updatedAt: string;
}

/** Payload for creating a product. `lowStockThreshold` defaults to 10 server-side. */
export interface ProductInput {
  sku: string;
  name: string;
  quantity: number;
  category: string;
  lowStockThreshold: number;
}

export type ProductUpdate = Partial<ProductInput>;

export interface ProductFilters {
  search?: string;
  category?: string;
  lowStock?: boolean;
  sort?: ProductSort;
}

export type ProductSort =
  | 'name'
  | '-name'
  | 'quantity'
  | '-quantity'
  | 'createdAt'
  | '-createdAt';

export type OrderStatus = 'FULFILLED' | 'PARTIALLY_FULFILLED' | 'BACKORDERED';

export interface OrderItem {
  productId: string;
  sku: string;
  requestedQty: number;
  fulfilledQty: number;
  backorderedQty: number;
}

export interface Order {
  id: string;
  orderId: string;
  status: OrderStatus;
  items: OrderItem[];
  totalItemsRequested: number;
  totalItemsFulfilled: number;
  totalItemsBackordered: number;
  createdAt: string;
}

export type AuditAction = 'ORDER_CREATED' | 'STOCK_DEDUCTED' | 'ITEM_BACKORDERED';

export interface AuditLogEntry {
  id: string;
  action: AuditAction;
  details: {
    sku?: string;
    requestedQty?: number;
    stockBefore?: number;
    stockAfter?: number;
    deductedQty?: number;
    backorderedQty?: number;
    status?: string;
    totalItemsRequested?: number;
    totalItemsFulfilled?: number;
  };
  timestamp: string;
}

/** A single line of a new order request. */
export interface OrderLineInput {
  sku: string;
  quantity: number;
}

export interface AuthPayload {
  user: User;
  token: string;
}

export interface SignupCredentials {
  name: string;
  email: string;
  password: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

/** Every server response is wrapped in this envelope. */
export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiErrorBody {
  success: false;
  message: string;
  errors?: { field: string; message: string }[];
}

/** A request failure, flattened for direct use by forms. */
export interface RequestError {
  message: string;
  /** Field name → message, ready to render beside the matching input. */
  fieldErrors: Record<string, string>;
  status?: number;
}
