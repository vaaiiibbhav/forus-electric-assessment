/**
 * Static reference data for the shipping engine: the zone matrix and the
 * vehicle fleet. There is no real geocoding/distance API in scope for this
 * assessment, so distance is approximated from the pincode zone — documented
 * below — rather than looked up from a mapping service.
 */

export type ZoneCode = 'A' | 'B' | 'C';

export interface ZoneRule {
  code: ZoneCode;
  label: string;
  /**
   * A representative distance (km) for costing purposes, standing in for a
   * real distance/geocoding lookup. Indian PIN codes encode geography in
   * their digit prefix — digit 1 is the postal region, digits 1-3 are the
   * sorting district — so bucketing by shared-prefix length is a reasonable,
   * deterministic proxy for "how far apart are these two places" without
   * calling an external API.
   */
  distanceKm: number;
}

export const ZONES: Record<ZoneCode, ZoneRule> = {
  A: { code: 'A', label: 'Local (same sorting district)', distanceKm: 25 },
  B: { code: 'B', label: 'Regional (same postal region)', distanceKm: 300 },
  C: { code: 'C', label: 'National', distanceKm: 1500 },
};

/**
 * Buckets a destination into a zone relative to the warehouse origin.
 * Same first-3-digits (sorting district) → local; same first digit (postal
 * region) but different district → regional; otherwise national.
 */
export function resolveZone(originPincode: string, destinationPincode: string): ZoneRule {
  if (destinationPincode.slice(0, 3) === originPincode.slice(0, 3)) return ZONES.A;
  if (destinationPincode[0] === originPincode[0]) return ZONES.B;
  return ZONES.C;
}

export interface VehicleProfile {
  type: string;
  label: string;
  maxWeightKg: number;
  maxVolumeM3: number;
  baseCost: number;
  perKmCost: number;
  perKgCost: number;
}

/**
 * The available fleet, cheapest-capacity first. Costing is base + distance +
 * a weight surcharge — a standard courier rate-card shape.
 */
export const VEHICLE_PROFILES: VehicleProfile[] = [
  {
    type: 'TWO_WHEELER',
    label: 'Two-Wheeler Courier',
    maxWeightKg: 15,
    maxVolumeM3: 0.05,
    baseCost: 30,
    perKmCost: 4,
    perKgCost: 2,
  },
  {
    type: 'MINI_TRUCK',
    label: 'Mini Truck',
    maxWeightKg: 500,
    maxVolumeM3: 3,
    baseCost: 150,
    perKmCost: 12,
    perKgCost: 3,
  },
  {
    type: 'LARGE_TRUCK',
    label: 'Large Truck',
    maxWeightKg: 3000,
    maxVolumeM3: 15,
    baseCost: 500,
    perKmCost: 25,
    perKgCost: 4,
  },
];
