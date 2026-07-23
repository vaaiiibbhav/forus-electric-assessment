import { Schema, model, type HydratedDocument, type Model } from 'mongoose';

/** A vehicle's capacity and rate-card entry for the routing engine's costing pass. */
export interface IVehicleRate {
  type: string;
  label: string;
  maxWeightKg: number;
  maxVolumeM3: number;
  baseCost: number;
  perKmCost: number;
  perKgCost: number;
  /** Fleet order — cheapest-capacity first. Also breaks ties: equal-cost candidates keep the lowest sortOrder. */
  sortOrder: number;
}

export type VehicleRateDocument = HydratedDocument<IVehicleRate>;
type VehicleRateModel = Model<IVehicleRate>;

const vehicleRateSchema = new Schema<IVehicleRate, VehicleRateModel>({
  type: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    unique: true,
  },
  label: {
    type: String,
    required: true,
    trim: true,
  },
  maxWeightKg: {
    type: Number,
    required: true,
    min: [0, 'Max weight cannot be negative'],
  },
  maxVolumeM3: {
    type: Number,
    required: true,
    min: [0, 'Max volume cannot be negative'],
  },
  baseCost: {
    type: Number,
    required: true,
    min: [0, 'Base cost cannot be negative'],
  },
  perKmCost: {
    type: Number,
    required: true,
    min: [0, 'Per-km cost cannot be negative'],
  },
  perKgCost: {
    type: Number,
    required: true,
    min: [0, 'Per-kg cost cannot be negative'],
  },
  sortOrder: {
    type: Number,
    required: true,
  },
});

export const VehicleRate = model<IVehicleRate, VehicleRateModel>('VehicleRate', vehicleRateSchema);

/**
 * The default fleet, cheapest-capacity first. Costing is base + distance + a
 * weight surcharge — a standard courier rate-card shape. Seeded into MongoDB
 * lazily the first time `getVehicleRates` runs against an empty collection.
 */
export const DEFAULT_VEHICLE_RATES: IVehicleRate[] = [
  {
    type: 'TWO_WHEELER',
    label: 'Two-Wheeler Courier',
    maxWeightKg: 15,
    maxVolumeM3: 0.05,
    baseCost: 30,
    perKmCost: 4,
    perKgCost: 2,
    sortOrder: 1,
  },
  {
    type: 'MINI_TRUCK',
    label: 'Mini Truck',
    maxWeightKg: 500,
    maxVolumeM3: 3,
    baseCost: 150,
    perKmCost: 12,
    perKgCost: 3,
    sortOrder: 2,
  },
  {
    type: 'LARGE_TRUCK',
    label: 'Large Truck',
    maxWeightKg: 3000,
    maxVolumeM3: 15,
    baseCost: 500,
    perKmCost: 25,
    perKgCost: 4,
    sortOrder: 3,
  },
];
