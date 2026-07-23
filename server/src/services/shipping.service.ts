import { env } from '../config/env.js';
import { resolveZone, VEHICLE_PROFILES, type VehicleProfile, type ZoneCode } from '../config/shipping.config.js';
import { Order } from '../models/Order.js';
import { Product, type IProduct } from '../models/Product.js';
import type { CreateQuoteInput } from '../schemas/shipping.schema.js';
import { ApiError } from '../utils/ApiError.js';

/** Volumetric (dimensional) weight divisor for cm-based dimensions → kg. */
const VOLUMETRIC_DIVISOR = 5000;
/** cm³ → m³. */
const CM3_PER_M3 = 1_000_000;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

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
  /** Average load per vehicle — the split is reported evenly, see the service doc comment. */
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

/**
 * Per-unit volumetric weight from L×W×H (cm), the standard courier formula.
 * Billable weight is the greater of actual vs. volumetric — a dense, compact
 * part bills on its real weight; a large, light one bills on the space it
 * occupies.
 */
function volumetricWeightKgPerUnit(product: Pick<IProduct, 'lengthCm' | 'widthCm' | 'heightCm'>): number {
  return (product.lengthCm * product.widthCm * product.heightCm) / VOLUMETRIC_DIVISOR;
}

function volumeM3PerUnit(product: Pick<IProduct, 'lengthCm' | 'widthCm' | 'heightCm'>): number {
  return (product.lengthCm * product.widthCm * product.heightCm) / CM3_PER_M3;
}

/**
 * Builds one candidate route for a single vehicle type: how many of that
 * vehicle are needed to carry the shipment, and what it costs.
 *
 * Capacity is checked against *actual* physical weight and volume — a truck's
 * payload limit doesn't care that a package bills heavier for being bulky.
 * Billable (chargeable) weight only enters the *cost* formula, mirroring how
 * couriers actually price a shipment: dimensional weight affects the bill,
 * not what physically fits.
 */
function buildCandidate(
  vehicle: VehicleProfile,
  totalActualWeightKg: number,
  totalVolumeM3: number,
  billableWeightKg: number,
  distanceKm: number,
): ShippingCandidate & { assignment: VehicleAssignment } {
  const countByWeight = Math.ceil(totalActualWeightKg / vehicle.maxWeightKg);
  const countByVolume = Math.ceil(totalVolumeM3 / vehicle.maxVolumeM3);
  const count = Math.max(countByWeight, countByVolume, 1);

  // Base + distance cost is a per-trip cost and scales with vehicle count;
  // the weight surcharge bills the shipment's total billable weight once,
  // regardless of how many vehicles carry it.
  const baseCost = vehicle.baseCost;
  const distanceCost = vehicle.perKmCost * distanceKm;
  const weightSurcharge = vehicle.perKgCost * billableWeightKg;
  const totalCost = count * (baseCost + distanceCost) + weightSurcharge;

  return {
    vehicleType: vehicle.type,
    vehicleLabel: vehicle.label,
    strategy: count > 1 ? 'split' : 'single',
    count,
    totalCost,
    assignment: {
      vehicleType: vehicle.type,
      vehicleLabel: vehicle.label,
      count,
      // Reported as an even split across vehicles for transparency. Real
      // dispatch would fill vehicles to capacity rather than splitting
      // evenly, which is a natural next refinement — see the README.
      weightKgPerVehicle: round2(totalActualWeightKg / count),
      volumeM3PerVehicle: round2(totalVolumeM3 / count),
      baseCost: round2(baseCost),
      distanceCost: round2(distanceCost),
      weightSurcharge: round2(weightSurcharge),
      subtotal: round2(totalCost),
    },
  };
}

function buildBreakdown(
  quote: Omit<ShippingQuote, 'breakdown'>,
  selected: ReturnType<typeof buildCandidate>,
): string[] {
  const lines: string[] = [];

  lines.push(
    `Order ${quote.orderId} ships to pincode ${quote.destinationPincode}, ${quote.zoneLabel} ` +
      `(Zone ${quote.zone}) — an estimated ${quote.distanceKm} km from the warehouse (${quote.originPincode}).`,
  );

  if (quote.billableWeightKg === quote.totalVolumetricWeightKg && quote.totalVolumetricWeightKg > quote.totalActualWeightKg) {
    lines.push(
      `Billable weight is ${quote.billableWeightKg} kg — the volumetric (dimensional) weight ` +
        `(${quote.totalVolumetricWeightKg} kg) exceeds the actual weight (${quote.totalActualWeightKg} kg), ` +
        `so volumetric weight is billed.`,
    );
  } else {
    lines.push(
      `Billable weight is ${quote.billableWeightKg} kg — the actual weight ` +
        `(${quote.totalActualWeightKg} kg) meets or exceeds the volumetric weight ` +
        `(${quote.totalVolumetricWeightKg} kg), so actual weight is billed.`,
    );
  }

  if (selected.count === 1) {
    lines.push(
      `Total volume ${quote.totalVolumeM3} m³ and weight ${quote.totalActualWeightKg} kg fit within a single ` +
        `${selected.vehicleLabel} (max ${VEHICLE_PROFILES.find((v) => v.type === selected.vehicleType)?.maxWeightKg} kg / ` +
        `${VEHICLE_PROFILES.find((v) => v.type === selected.vehicleType)?.maxVolumeM3} m³) — no split needed.`,
    );
  } else {
    lines.push(
      `The shipment (${quote.totalActualWeightKg} kg / ${quote.totalVolumeM3} m³) exceeds a single vehicle's ` +
        `capacity, so it is split across ${selected.count} × ${selected.vehicleLabel} ` +
        `(~${selected.assignment.weightKgPerVehicle} kg each).`,
    );
  }

  lines.push(
    `Selected ${selected.vehicleLabel}${selected.count > 1 ? ` × ${selected.count}` : ''}: cost = ` +
      `${selected.count > 1 ? `${selected.count} × ` : ''}(base ${selected.assignment.baseCost} + ` +
      `distance ${quote.distanceKm}km × rate = ${selected.assignment.distanceCost}) + ` +
      `weight surcharge ${quote.billableWeightKg}kg = ${selected.assignment.weightSurcharge} → total ${round2(selected.totalCost)}.`,
  );

  const others = quote.candidatesConsidered.filter((c) => c.vehicleType !== selected.vehicleType);
  if (others.length > 0) {
    const comparison = others
      .map((c) => `${c.vehicleLabel}${c.count > 1 ? ` × ${c.count}` : ''} (${round2(c.totalCost)})`)
      .join(', ');
    lines.push(
      `This was the cheapest of ${quote.candidatesConsidered.length} evaluated options. Others considered: ${comparison}.`,
    );
  }

  return lines;
}

/**
 * Computes a shipping quote for an order: what it costs to ship, in how many
 * vehicles, and why. Only *fulfilled* quantities are shipped — a backordered
 * line has nothing to send yet.
 */
export async function createShippingQuote(userId: string, input: CreateQuoteInput): Promise<ShippingQuote> {
  const order = await Order.findOne({ _id: input.orderId, userId });
  if (!order) {
    throw ApiError.notFound('Order not found');
  }

  const shippableItems = order.items.filter((item) => item.fulfilledQty > 0);
  if (shippableItems.length === 0) {
    throw ApiError.badRequest('Nothing to ship — every item on this order is backordered');
  }

  const productIds = shippableItems.map((item) => item.productId);
  const products = await Product.find({ _id: { $in: productIds }, userId });
  const byId = new Map(products.map((product) => [product.id as string, product]));

  const missing = shippableItems
    .filter((item) => !byId.has(item.productId.toString()))
    .map((item) => item.sku);
  if (missing.length > 0) {
    throw ApiError.badRequest(
      `Cannot compute shipping — product record missing for SKU: ${missing.join(', ')}`,
    );
  }

  const lines: ShipmentLine[] = shippableItems.map((item) => {
    // Guarded by the `missing` check above.
    const product = byId.get(item.productId.toString()) as NonNullable<ReturnType<typeof byId.get>>;
    return {
      sku: item.sku,
      productName: product.name,
      quantity: item.fulfilledQty,
      actualWeightKg: round2(product.weightKg * item.fulfilledQty),
      volumetricWeightKg: round2(volumetricWeightKgPerUnit(product) * item.fulfilledQty),
      volumeM3: round2(volumeM3PerUnit(product) * item.fulfilledQty),
    };
  });

  const totalActualWeightKg = round2(lines.reduce((sum, l) => sum + l.actualWeightKg, 0));
  const totalVolumetricWeightKg = round2(lines.reduce((sum, l) => sum + l.volumetricWeightKg, 0));
  const totalVolumeM3 = round2(lines.reduce((sum, l) => sum + l.volumeM3, 0));
  const billableWeightKg = Math.max(totalActualWeightKg, totalVolumetricWeightKg);

  const zone = resolveZone(env.WAREHOUSE_PINCODE, input.destinationPincode);

  const built = VEHICLE_PROFILES.map((vehicle) =>
    buildCandidate(vehicle, totalActualWeightKg, totalVolumeM3, billableWeightKg, zone.distanceKm),
  );

  // Cheapest wins; ties keep the first (fleet-order) candidate for determinism.
  const selected = built.reduce((best, candidate) => (candidate.totalCost < best.totalCost ? candidate : best));

  const candidatesConsidered: ShippingCandidate[] = [...built]
    .sort((a, b) => a.totalCost - b.totalCost)
    .map(({ vehicleType, vehicleLabel, strategy, count, totalCost }) => ({
      vehicleType,
      vehicleLabel,
      strategy,
      count,
      totalCost: round2(totalCost),
    }));

  const base: Omit<ShippingQuote, 'breakdown'> = {
    orderId: order.orderId,
    destinationPincode: input.destinationPincode,
    originPincode: env.WAREHOUSE_PINCODE,
    zone: zone.code,
    zoneLabel: zone.label,
    distanceKm: zone.distanceKm,
    lines,
    totalActualWeightKg,
    totalVolumetricWeightKg,
    billableWeightKg,
    totalVolumeM3,
    strategy: selected.strategy,
    vehicles: [selected.assignment],
    totalCost: round2(selected.totalCost),
    candidatesConsidered,
  };

  return { ...base, breakdown: buildBreakdown(base, selected) };
}
