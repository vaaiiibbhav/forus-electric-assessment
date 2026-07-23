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
  /** Physical attributes used by the shipping estimator. */
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  createdAt: string;
  updatedAt: string;
}

/** Payload for creating a product. `lowStockThreshold` etc. default server-side. */
export interface ProductInput {
  sku: string;
  name: string;
  quantity: number;
  category: string;
  lowStockThreshold: number;
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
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

export type ZoneCode = 'A' | 'B' | 'C';

export interface ShipmentLine {
  sku: string;
  productName: string;
  quantity: number;
  actualWeightKg: number;
  volumetricWeightKg: number;
  volumeM3: number;
}

export interface VehicleAssignment {
  vehicleType: string;
  vehicleLabel: string;
  count: number;
  weightKgPerVehicle: number;
  volumeM3PerVehicle: number;
  baseCost: number;
  distanceCost: number;
  weightSurcharge: number;
  subtotal: number;
}

export interface ShippingCandidate {
  vehicleType: string;
  vehicleLabel: string;
  strategy: 'single' | 'split';
  count: number;
  totalCost: number;
}

export interface ShippingQuote {
  orderId: string;
  destinationPincode: string;
  originPincode: string;
  zone: ZoneCode;
  zoneLabel: string;
  distanceKm: number;
  lines: ShipmentLine[];
  totalActualWeightKg: number;
  totalVolumetricWeightKg: number;
  billableWeightKg: number;
  totalVolumeM3: number;
  strategy: 'single' | 'split';
  vehicles: VehicleAssignment[];
  totalCost: number;
  candidatesConsidered: ShippingCandidate[];
  breakdown: string[];
}

export interface ShippingQuoteInput {
  orderId: string;
  destinationPincode: string;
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
