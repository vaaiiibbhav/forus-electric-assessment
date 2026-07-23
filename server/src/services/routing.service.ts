/**
 * Tier 3 — Rate and Routing Engine. Resolves a destination pincode to a
 * costing zone and looks up the vehicle rate card, both backed by MongoDB
 * (self-seeding sensible defaults the first time either collection is
 * empty), plus the chargeable-weight formula shared by the shipping
 * estimator. There is no real geocoding/distance API in scope for this
 * assessment, so distance is approximated from the pincode zone rather than
 * looked up from a mapping service — see `resolveZone` below.
 */
import { DEFAULT_VEHICLE_RATES, VehicleRate, type IVehicleRate } from '../models/VehicleRate.js';
import { DEFAULT_ZONES, Zone, type ZoneCode } from '../models/Zone.js';

export interface ResolvedZone {
  code: ZoneCode;
  label: string;
  distanceKm: number;
}

async function ensureZonesSeeded(): Promise<void> {
  const count = await Zone.countDocuments();
  if (count === 0) {
    await Zone.insertMany(DEFAULT_ZONES);
  }
}

async function ensureVehicleRatesSeeded(): Promise<void> {
  const count = await VehicleRate.countDocuments();
  if (count === 0) {
    await VehicleRate.insertMany(DEFAULT_VEHICLE_RATES);
  }
}

/**
 * Buckets a destination into a zone relative to the warehouse origin, then
 * looks up that zone's costing rule from MongoDB. Same first-3-digits
 * (sorting district) → local; same first digit (postal region) but
 * different district → regional; otherwise national.
 */
export async function resolveZone(originPincode: string, destinationPincode: string): Promise<ResolvedZone> {
  await ensureZonesSeeded();

  const code: ZoneCode =
    destinationPincode.slice(0, 3) === originPincode.slice(0, 3)
      ? 'A'
      : destinationPincode[0] === originPincode[0]
        ? 'B'
        : 'C';

  const zone = await Zone.findOne({ code });
  if (!zone) {
    throw new Error(`Zone "${code}" is not configured`);
  }

  return { code: zone.code, label: zone.label, distanceKm: zone.distanceKm };
}

/** The vehicle fleet rate card, cheapest-capacity first. */
export async function getVehicleRates(): Promise<IVehicleRate[]> {
  await ensureVehicleRatesSeeded();
  return VehicleRate.find().sort({ sortOrder: 1 });
}

/** Volumetric (dimensional) weight divisor for cm-based dimensions → kg. */
const VOLUMETRIC_DIVISOR = 5000;
/** cm³ → m³. */
const CM3_PER_M3 = 1_000_000;

export interface Dimensions {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

/** Per-unit volumetric weight from L×W×H (cm), the standard courier formula. */
export function volumetricWeightKgPerUnit(dimensions: Dimensions): number {
  return (dimensions.lengthCm * dimensions.widthCm * dimensions.heightCm) / VOLUMETRIC_DIVISOR;
}

export function volumeM3PerUnit(dimensions: Dimensions): number {
  return (dimensions.lengthCm * dimensions.widthCm * dimensions.heightCm) / CM3_PER_M3;
}

/**
 * Chargeable (billable) weight: the greater of actual vs. volumetric weight.
 * A dense, compact part bills on its real weight; a large, light one bills
 * on the space it occupies.
 */
export function chargeableWeightKg(actualWeightKg: number, volumetricWeightKg: number): number {
  return Math.max(actualWeightKg, volumetricWeightKg);
}
