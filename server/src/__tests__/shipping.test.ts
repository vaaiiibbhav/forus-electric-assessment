import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestUser, setupTestDb, testApp, type TestUser } from './helpers/setup.js';

setupTestDb();

let app: Express;
let user: TestUser;

beforeAll(() => {
  app = testApp();
});

beforeEach(async () => {
  user = await createTestUser(app);
});

interface ProductSeed {
  sku: string;
  name?: string;
  quantity: number;
  category?: string;
  lowStockThreshold?: number;
  weightKg?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
}

/** Seeds a product owned by `as`, defaulting to a small, light 10×10×10cm parcel. */
async function addProduct(as: TestUser, seed: ProductSeed) {
  const res = await request(app)
    .post('/api/products')
    .set(...as.authHeader)
    .send({
      name: seed.name ?? `Product ${seed.sku}`,
      category: seed.category ?? 'Electronics',
      lowStockThreshold: seed.lowStockThreshold ?? 10,
      ...seed,
    })
    .expect(201);

  return res.body.data.product as { id: string; sku: string };
}

/** Places an order for `as` and returns the created order (with fulfillment applied). */
async function placeOrder(as: TestUser, items: { sku: string; quantity: number }[]) {
  const res = await request(app)
    .post('/api/orders')
    .set(...as.authHeader)
    .send({ items })
    .expect(201);

  return res.body.data.order as { id: string; orderId: string };
}

function requestQuote(as: TestUser, orderId: string, destinationPincode: string) {
  return request(app)
    .post('/api/shipping/quote')
    .set(...as.authHeader)
    .send({ orderId, destinationPincode });
}

// Default warehouse origin (server/src/config/env.ts default) is '110001'.
const ZONE_A_PINCODE = '110034'; // same 3-digit sorting district → Zone A
const ZONE_B_PINCODE = '122001'; // same first digit, different district → Zone B
const ZONE_C_PINCODE = '400001'; // different first digit → Zone C

describe('authentication guard', () => {
  it('rejects a quote request without a token', async () => {
    await request(app)
      .post('/api/shipping/quote')
      .send({ orderId: '650c1f1f1f1f1f1f1f1f1f1f', destinationPincode: '400001' })
      .expect(401);
  });
});

describe('POST /api/shipping/quote — validation', () => {
  it('rejects a missing orderId', async () => {
    const res = await request(app)
      .post('/api/shipping/quote')
      .set(...user.authHeader)
      .send({ destinationPincode: '400001' })
      .expect(400);
    expect(res.body.message).toBe('Validation failed');
  });

  it('rejects a malformed order id', async () => {
    await requestQuote(user, 'not-an-object-id', '400001').expect(400);
  });

  it('rejects a pincode that is not 6 digits', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 10 });
    const order = await placeOrder(user, [{ sku: 'A-1', quantity: 1 }]);
    const res = await requestQuote(user, order.id, '12345').expect(400);
    expect(res.body.errors[0].message).toContain('6-digit');
  });

  it('rejects a pincode starting with 0 (not a real Indian pincode)', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 10 });
    const order = await placeOrder(user, [{ sku: 'A-1', quantity: 1 }]);
    await requestQuote(user, order.id, '012345').expect(400);
  });
});

describe('POST /api/shipping/quote — order resolution', () => {
  it('returns 404 for an order that does not exist', async () => {
    await requestQuote(user, '650c1f1f1f1f1f1f1f1f1f1f', '400001').expect(404);
  });

  it('returns 404 for another user’s order', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 10 });
    const order = await placeOrder(user, [{ sku: 'A-1', quantity: 1 }]);

    const other = await createTestUser(app);
    await requestQuote(other, order.id, '400001').expect(404);
  });

  it('rejects a fully-backordered order with 400', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 0 });
    const order = await placeOrder(user, [{ sku: 'A-1', quantity: 5 }]);

    const res = await requestQuote(user, order.id, '400001').expect(400);
    expect(res.body.message).toContain('backordered');
  });
});

describe('billable weight — actual vs. volumetric', () => {
  it('bills the volumetric weight when it exceeds actual weight', async () => {
    // 30x20x10cm → 6000cm³ → 1.2kg volumetric/unit; actual only 0.3kg/unit.
    await addProduct(user, {
      sku: 'LIGHT-BULKY',
      quantity: 10,
      weightKg: 0.3,
      lengthCm: 30,
      widthCm: 20,
      heightCm: 10,
    });
    const order = await placeOrder(user, [{ sku: 'LIGHT-BULKY', quantity: 2 }]);

    const res = await requestQuote(user, order.id, ZONE_A_PINCODE).expect(200);
    const { quote } = res.body.data;

    expect(quote.totalActualWeightKg).toBeCloseTo(0.6, 2);
    expect(quote.totalVolumetricWeightKg).toBeCloseTo(2.4, 2);
    expect(quote.billableWeightKg).toBeCloseTo(2.4, 2);
    expect(quote.billableWeightKg).toBe(quote.totalVolumetricWeightKg);
  });

  it('bills the actual weight when it exceeds volumetric weight', async () => {
    // 10x10x10cm → 1000cm³ → 0.2kg volumetric/unit; actual 5kg/unit (dense part).
    await addProduct(user, {
      sku: 'HEAVY-DENSE',
      quantity: 10,
      weightKg: 5,
      lengthCm: 10,
      widthCm: 10,
      heightCm: 10,
    });
    const order = await placeOrder(user, [{ sku: 'HEAVY-DENSE', quantity: 3 }]);

    const res = await requestQuote(user, order.id, ZONE_A_PINCODE).expect(200);
    const { quote } = res.body.data;

    expect(quote.totalActualWeightKg).toBeCloseTo(15, 2);
    expect(quote.totalVolumetricWeightKg).toBeCloseTo(0.6, 2);
    expect(quote.billableWeightKg).toBe(quote.totalActualWeightKg);
  });

  it('only counts fulfilled quantities, never backordered ones', async () => {
    // Stock 2, order 5 → 2 fulfilled, 3 backordered. Only the 2 should ship.
    await addProduct(user, { sku: 'SHORT', quantity: 2, weightKg: 1, lengthCm: 10, widthCm: 10, heightCm: 10 });
    const order = await placeOrder(user, [{ sku: 'SHORT', quantity: 5 }]);

    const res = await requestQuote(user, order.id, ZONE_A_PINCODE).expect(200);
    const { quote } = res.body.data;

    expect(quote.lines).toHaveLength(1);
    expect(quote.lines[0].quantity).toBe(2);
    expect(quote.totalActualWeightKg).toBeCloseTo(2, 2);
  });
});

describe('zone resolution', () => {
  const scenarios: [string, string, number][] = [
    [ZONE_A_PINCODE, 'A', 25],
    [ZONE_B_PINCODE, 'B', 300],
    [ZONE_C_PINCODE, 'C', 1500],
  ];

  it.each(scenarios)('resolves %s to Zone %s at %d km', async (pincode, zone, distanceKm) => {
    await addProduct(user, { sku: 'A-1', quantity: 10 });
    const order = await placeOrder(user, [{ sku: 'A-1', quantity: 1 }]);

    const res = await requestQuote(user, order.id, pincode).expect(200);
    expect(res.body.data.quote.zone).toBe(zone);
    expect(res.body.data.quote.distanceKm).toBe(distanceKm);
  });
});

describe('vehicle selection — single vehicle', () => {
  it('picks the cheapest vehicle that fits a small shipment, with no split', async () => {
    await addProduct(user, {
      sku: 'LIGHT-BULKY',
      quantity: 10,
      weightKg: 0.3,
      lengthCm: 30,
      widthCm: 20,
      heightCm: 10,
    });
    const order = await placeOrder(user, [{ sku: 'LIGHT-BULKY', quantity: 2 }]);

    const res = await requestQuote(user, order.id, ZONE_A_PINCODE).expect(200);
    const { quote } = res.body.data;

    expect(quote.strategy).toBe('single');
    expect(quote.vehicles).toHaveLength(1);
    expect(quote.vehicles[0].vehicleType).toBe('TWO_WHEELER');
    expect(quote.vehicles[0].count).toBe(1);
    // base 30 + distance(25km * 4/km = 100) + weight surcharge(2.4kg * 2/kg = 4.8) = 134.8
    expect(quote.totalCost).toBeCloseTo(134.8, 1);
  });
});

describe('vehicle selection — split across multiple vehicles', () => {
  it('splits a shipment that exceeds every single vehicle’s weight capacity, picking the cheapest fleet', async () => {
    // 1000kg/unit, compact 40x40x40cm (small volume, so weight is the binding
    // constraint) — 4 units fulfilled = 4000kg, over even the Large Truck's
    // 3000kg single-trip limit.
    await addProduct(user, {
      sku: 'HEAVY-BULK',
      quantity: 10,
      weightKg: 1000,
      lengthCm: 40,
      widthCm: 40,
      heightCm: 40,
    });
    const order = await placeOrder(user, [{ sku: 'HEAVY-BULK', quantity: 4 }]);

    const res = await requestQuote(user, order.id, ZONE_A_PINCODE).expect(200);
    const { quote } = res.body.data;

    expect(quote.totalActualWeightKg).toBe(4000);
    expect(quote.strategy).toBe('split');

    // Every candidate is evaluated; the cheapest overall wins even though it
    // isn't the "biggest" vehicle — Mini Truck x8 (rate: base 150, 12/km,
    // 3/kg) beats Large Truck x2 (rate: base 500, 25/km, 4/kg) at this scale.
    expect(quote.vehicles[0].vehicleType).toBe('MINI_TRUCK');
    expect(quote.vehicles[0].count).toBe(8);
    expect(quote.totalCost).toBeCloseTo(15_600, 0);

    // A Large Truck candidate exists and lost on cost, proving this was a
    // genuine comparison rather than "biggest vehicle wins by default".
    const largeTruck = quote.candidatesConsidered.find(
      (c: { vehicleType: string }) => c.vehicleType === 'LARGE_TRUCK',
    );
    expect(largeTruck.count).toBe(2);
    expect(largeTruck.totalCost).toBeGreaterThan(quote.totalCost);
  });

  it('reports a per-vehicle capacity that fits within the selected vehicle’s limits', async () => {
    await addProduct(user, {
      sku: 'HEAVY-BULK',
      quantity: 10,
      weightKg: 1000,
      lengthCm: 40,
      widthCm: 40,
      heightCm: 40,
    });
    const order = await placeOrder(user, [{ sku: 'HEAVY-BULK', quantity: 4 }]);

    const res = await requestQuote(user, order.id, ZONE_A_PINCODE).expect(200);
    const vehicle = res.body.data.quote.vehicles[0];

    // 4000kg / 8 Mini Trucks = 500kg each — exactly the Mini Truck's limit.
    expect(vehicle.weightKgPerVehicle).toBeLessThanOrEqual(500);
  });
});

describe('cost optimization — cheapest option is always selected', () => {
  it('never selects a candidate that costs more than another feasible one', async () => {
    await addProduct(user, {
      sku: 'MED',
      quantity: 10,
      weightKg: 50,
      lengthCm: 60,
      widthCm: 60,
      heightCm: 60,
    });
    const order = await placeOrder(user, [{ sku: 'MED', quantity: 3 }]);

    const res = await requestQuote(user, order.id, ZONE_B_PINCODE).expect(200);
    const { quote } = res.body.data;

    expect(quote.candidatesConsidered.length).toBeGreaterThanOrEqual(2);
    const cheapest = Math.min(...quote.candidatesConsidered.map((c: { totalCost: number }) => c.totalCost));
    expect(quote.totalCost).toBe(cheapest);
    // Sorted ascending, so the winner leads the list.
    expect(quote.candidatesConsidered[0].vehicleType).toBe(quote.vehicles[0].vehicleType);
  });
});

describe('response shape', () => {
  it('includes a non-empty, human-readable justification', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 10 });
    const order = await placeOrder(user, [{ sku: 'A-1', quantity: 1 }]);

    const res = await requestQuote(user, order.id, ZONE_A_PINCODE).expect(200);
    const { quote } = res.body.data;

    expect(quote.orderId).toBe(order.orderId);
    expect(Array.isArray(quote.breakdown)).toBe(true);
    expect(quote.breakdown.length).toBeGreaterThan(0);
    expect(quote.breakdown.every((line: string) => typeof line === 'string' && line.length > 0)).toBe(true);
  });
});
