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
