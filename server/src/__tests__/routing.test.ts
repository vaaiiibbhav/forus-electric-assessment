import { describe, expect, it } from 'vitest';
import { Zone } from '../models/Zone.js';
import { VehicleRate } from '../models/VehicleRate.js';
import {
  chargeableWeightKg,
  getVehicleRates,
  resolveZone,
  volumeM3PerUnit,
  volumetricWeightKgPerUnit,
} from '../services/routing.service.js';
import { setupTestDb } from './helpers/setup.js';

setupTestDb();

// Matches server/src/config/env.ts's default WAREHOUSE_PINCODE.
const ORIGIN = '110001';

describe('chargeable weight — max(actual, volumetric)', () => {
  it('bills actual weight when it exceeds volumetric weight', () => {
    expect(chargeableWeightKg(5, 0.6)).toBe(5);
  });

  it('bills volumetric weight when it exceeds actual weight', () => {
    expect(chargeableWeightKg(0.3, 1.2)).toBe(1.2);
  });

  it('returns the shared value when actual equals volumetric', () => {
    expect(chargeableWeightKg(2, 2)).toBe(2);
  });
});

describe('volumetric weight formula', () => {
  it('computes L x W x H / 5000 per unit', () => {
    expect(volumetricWeightKgPerUnit({ lengthCm: 30, widthCm: 20, heightCm: 10 })).toBeCloseTo(1.2, 5);
  });

  it('computes volume in cubic meters from cm dimensions', () => {
    expect(volumeM3PerUnit({ lengthCm: 100, widthCm: 100, heightCm: 100 })).toBeCloseTo(1, 5);
  });
});

describe('zone resolution — pincode lookups', () => {
  it('self-seeds the default zone matrix into MongoDB on first use', async () => {
    await expect(Zone.countDocuments()).resolves.toBe(0);
    await resolveZone(ORIGIN, '110034');
    await expect(Zone.countDocuments()).resolves.toBe(3);
  });

  it('resolves a same-sorting-district destination to Zone A', async () => {
    const zone = await resolveZone(ORIGIN, '110034');
    expect(zone.code).toBe('A');
    expect(zone.distanceKm).toBe(25);
  });

  it('resolves a same-postal-region, different-district destination to Zone B', async () => {
    const zone = await resolveZone(ORIGIN, '122001');
    expect(zone.code).toBe('B');
    expect(zone.distanceKm).toBe(300);
  });

  it('resolves a different-postal-region destination to Zone C', async () => {
    const zone = await resolveZone(ORIGIN, '400001');
    expect(zone.code).toBe('C');
    expect(zone.distanceKm).toBe(1500);
  });

  it('reads a customized zone distance from MongoDB rather than a hardcoded default', async () => {
    await Zone.deleteMany({}); // <-- Clear existing seeded zones to avoid E11000 duplicate key error

    await Zone.create([
      { code: 'A', label: 'Local', distanceKm: 25 },
      { code: 'B', label: 'Regional', distanceKm: 300 },
      { code: 'C', label: 'National (custom)', distanceKm: 2000 },
    ]);

    const zone = await resolveZone(ORIGIN, '400001');
    expect(zone.distanceKm).toBe(2000);
    expect(zone.label).toBe('National (custom)');
  });
});

describe('vehicle rate lookup', () => {
  it('self-seeds the default fleet into MongoDB on first use', async () => {
    await expect(VehicleRate.countDocuments()).resolves.toBe(0);
    const rates = await getVehicleRates();
    expect(rates).toHaveLength(3);
    await expect(VehicleRate.countDocuments()).resolves.toBe(3);
  });

  it('returns rates ordered cheapest-capacity-first', async () => {
    const rates = await getVehicleRates();
    expect(rates.map((r) => r.type)).toEqual(['TWO_WHEELER', 'MINI_TRUCK', 'LARGE_TRUCK']);
  });

  it('reads a customized rate from MongoDB rather than a hardcoded default', async () => {
    await VehicleRate.create({
      type: 'DRONE',
      label: 'Delivery Drone',
      maxWeightKg: 2,
      maxVolumeM3: 0.01,
      baseCost: 20,
      perKmCost: 1,
      perKgCost: 5,
      sortOrder: 0,
    });

    const rates = await getVehicleRates();
    expect(rates[0]!.type).toBe('DRONE');
  });
});

describe('Zone model validation', () => {
  it('rejects an unrecognized zone code', async () => {
    await expect(Zone.create({ code: 'D', label: 'Invalid', distanceKm: 10 })).rejects.toThrow();
  });

  it('rejects a negative distance', async () => {
    await expect(Zone.create({ code: 'A', label: 'Local', distanceKm: -5 })).rejects.toThrow();
  });
});

describe('VehicleRate model validation', () => {
  it('rejects a negative per-km rate', async () => {
    await expect(
      VehicleRate.create({
        type: 'BAD',
        label: 'Bad Vehicle',
        maxWeightKg: 10,
        maxVolumeM3: 1,
        baseCost: 10,
        perKmCost: -1,
        perKgCost: 1,
        sortOrder: 1,
      }),
    ).rejects.toThrow();
  });
});