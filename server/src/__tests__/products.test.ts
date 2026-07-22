import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestUser, sampleProduct, setupTestDb, testApp, type TestUser } from './helpers/setup.js';

setupTestDb();

let app: Express;
let user: TestUser;

beforeAll(() => {
  app = testApp();
});

beforeEach(async () => {
  user = await createTestUser(app);
});

function fieldError(body: { errors?: { field: string; message: string }[] }, field: string) {
  return body.errors?.find((e) => e.field === field)?.message;
}

/** Creates a product owned by `as`, returning the created resource. */
async function createProduct(as: TestUser, overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/products')
    .set(...as.authHeader)
    .send({ ...sampleProduct, ...overrides })
    .expect(201);

  return res.body.data.product as { id: string; sku: string; quantity: number };
}

describe('authentication guard', () => {
  const anonymousRequests = [
    ['GET', '/api/products'],
    ['POST', '/api/products'],
    ['GET', '/api/products/650c1f1f1f1f1f1f1f1f1f1f'],
    ['PUT', '/api/products/650c1f1f1f1f1f1f1f1f1f1f'],
    ['DELETE', '/api/products/650c1f1f1f1f1f1f1f1f1f1f'],
  ] as const;

  it.each(anonymousRequests)('rejects anonymous %s %s with 401', async (method, path) => {
    const res = await request(app)[method.toLowerCase() as 'get'](path).send({});
    expect(res.status).toBe(401);
  });
});

describe('POST /api/products', () => {
  it('creates a product owned by the caller', async () => {
    const res = await request(app)
      .post('/api/products')
      .set(...user.authHeader)
      .send(sampleProduct)
      .expect(201);

    expect(res.body.data.product).toMatchObject({
      sku: 'SKU-001',
      name: 'Widget',
      quantity: 25,
      category: 'Hardware',
      lowStockThreshold: 10,
    });
    expect(res.body.data.product.id).toEqual(expect.any(String));
  });

  it('defaults lowStockThreshold to 10 when omitted', async () => {
    const { lowStockThreshold, ...withoutThreshold } = sampleProduct;
    void lowStockThreshold;

    const res = await request(app)
      .post('/api/products')
      .set(...user.authHeader)
      .send(withoutThreshold)
      .expect(201);

    expect(res.body.data.product.lowStockThreshold).toBe(10);
  });

  it('uppercases and trims the SKU', async () => {
    const res = await request(app)
      .post('/api/products')
      .set(...user.authHeader)
      .send({ ...sampleProduct, sku: '  sku-lower  ' })
      .expect(201);

    expect(res.body.data.product.sku).toBe('SKU-LOWER');
  });

  it('rejects a negative quantity with a field-level message', async () => {
    const res = await request(app)
      .post('/api/products')
      .set(...user.authHeader)
      .send({ ...sampleProduct, quantity: -5 })
      .expect(400);

    expect(fieldError(res.body, 'quantity')).toBe('Quantity cannot be negative');
  });

  it('rejects a fractional quantity', async () => {
    const res = await request(app)
      .post('/api/products')
      .set(...user.authHeader)
      .send({ ...sampleProduct, quantity: 1.5 })
      .expect(400);

    expect(fieldError(res.body, 'quantity')).toBe('Quantity must be a whole number');
  });

  it('lists every missing required field', async () => {
    const res = await request(app)
      .post('/api/products')
      .set(...user.authHeader)
      .send({})
      .expect(400);

    expect(res.body.errors.map((e: { field: string }) => e.field).sort()).toEqual([
      'category',
      'name',
      'quantity',
      'sku',
    ]);
  });

  it('rejects a duplicate SKU for the same user with 409', async () => {
    await createProduct(user);

    const res = await request(app)
      .post('/api/products')
      .set(...user.authHeader)
      .send(sampleProduct)
      .expect(409);

    expect(fieldError(res.body, 'sku')).toBe('A product with this SKU already exists');
  });

  it('allows a different user to reuse the same SKU', async () => {
    await createProduct(user);
    const other = await createTestUser(app);

    await request(app)
      .post('/api/products')
      .set(...other.authHeader)
      .send(sampleProduct)
      .expect(201);
  });
});

describe('GET /api/products', () => {
  beforeEach(async () => {
    await createProduct(user, { sku: 'ELEC-1', name: 'Resistor', category: 'Electronics', quantity: 5 });
    await createProduct(user, { sku: 'ELEC-2', name: 'Capacitor', category: 'Electronics', quantity: 80 });
    await createProduct(user, { sku: 'HW-1', name: 'M3 Bolt', category: 'Hardware', quantity: 200 });
  });

  it('returns only the caller’s products', async () => {
    const other = await createTestUser(app);
    await createProduct(other, { sku: 'OTHER-1', name: 'Not Yours' });

    const res = await request(app).get('/api/products').set(...user.authHeader).expect(200);

    expect(res.body.data.count).toBe(3);
    expect(res.body.data.products.map((p: { sku: string }) => p.sku)).not.toContain('OTHER-1');
  });

  it('filters by name with a case-insensitive search', async () => {
    const res = await request(app)
      .get('/api/products?search=capac')
      .set(...user.authHeader)
      .expect(200);

    expect(res.body.data.products).toHaveLength(1);
    expect(res.body.data.products[0].name).toBe('Capacitor');
  });

  it('searches SKU as well as name', async () => {
    const res = await request(app)
      .get('/api/products?search=HW-')
      .set(...user.authHeader)
      .expect(200);

    expect(res.body.data.products).toHaveLength(1);
    expect(res.body.data.products[0].sku).toBe('HW-1');
  });

  it('treats regex metacharacters in search as literals', async () => {
    const res = await request(app)
      .get('/api/products?search=.*')
      .set(...user.authHeader)
      .expect(200);

    // ".*" matches everything only if it is interpreted as a pattern.
    expect(res.body.data.products).toHaveLength(0);
  });

  it('filters by category', async () => {
    const res = await request(app)
      .get('/api/products?category=Electronics')
      .set(...user.authHeader)
      .expect(200);

    expect(res.body.data.products).toHaveLength(2);
  });

  it('filters to items at or below their low-stock threshold', async () => {
    const res = await request(app)
      .get('/api/products?lowStock=true')
      .set(...user.authHeader)
      .expect(200);

    expect(res.body.data.products.map((p: { sku: string }) => p.sku)).toEqual(['ELEC-1']);
  });

  it('sorts by quantity ascending on request', async () => {
    const res = await request(app)
      .get('/api/products?sort=quantity')
      .set(...user.authHeader)
      .expect(200);

    expect(res.body.data.products.map((p: { quantity: number }) => p.quantity)).toEqual([5, 80, 200]);
  });

  it('rejects an unsupported sort field with 400', async () => {
    await request(app).get('/api/products?sort=price').set(...user.authHeader).expect(400);
  });
});

describe('PUT /api/products/:id', () => {
  it('updates the stock quantity on its own', async () => {
    const product = await createProduct(user);

    const res = await request(app)
      .put(`/api/products/${product.id}`)
      .set(...user.authHeader)
      .send({ quantity: 3 })
      .expect(200);

    expect(res.body.data.product.quantity).toBe(3);
    expect(res.body.data.product.name).toBe('Widget'); // untouched
  });

  it('leaves omitted fields alone, including ones with a schema default', async () => {
    // Regression guard: zod's .partial() keeps .default(), so deriving the
    // update schema from the create schema silently reset this to 10.
    const product = await createProduct(user, { lowStockThreshold: 42 });

    const res = await request(app)
      .put(`/api/products/${product.id}`)
      .set(...user.authHeader)
      .send({ quantity: 7 })
      .expect(200);

    expect(res.body.data.product.lowStockThreshold).toBe(42);
  });

  it('rejects an empty body', async () => {
    const product = await createProduct(user);

    await request(app)
      .put(`/api/products/${product.id}`)
      .set(...user.authHeader)
      .send({})
      .expect(400);
  });

  it('rejects a negative quantity', async () => {
    const product = await createProduct(user);

    const res = await request(app)
      .put(`/api/products/${product.id}`)
      .set(...user.authHeader)
      .send({ quantity: -1 })
      .expect(400);

    expect(fieldError(res.body, 'quantity')).toBe('Quantity cannot be negative');
  });

  it('rejects a rename onto an existing SKU with 409', async () => {
    await createProduct(user, { sku: 'TAKEN' });
    const product = await createProduct(user, { sku: 'FREE' });

    await request(app)
      .put(`/api/products/${product.id}`)
      .set(...user.authHeader)
      .send({ sku: 'TAKEN' })
      .expect(409);
  });

  it('returns 400 for a malformed id', async () => {
    await request(app)
      .put('/api/products/not-an-object-id')
      .set(...user.authHeader)
      .send({ quantity: 1 })
      .expect(400);
  });

  it('returns 404 for an id that does not exist', async () => {
    await request(app)
      .put('/api/products/650c1f1f1f1f1f1f1f1f1f1f')
      .set(...user.authHeader)
      .send({ quantity: 1 })
      .expect(404);
  });
});

describe('cross-user isolation', () => {
  it('hides another user’s product behind a 404 on read, update and delete', async () => {
    const product = await createProduct(user);
    const attacker = await createTestUser(app);

    await request(app).get(`/api/products/${product.id}`).set(...attacker.authHeader).expect(404);

    await request(app)
      .put(`/api/products/${product.id}`)
      .set(...attacker.authHeader)
      .send({ quantity: 999 })
      .expect(404);

    await request(app).delete(`/api/products/${product.id}`).set(...attacker.authHeader).expect(404);

    // ...and the original is untouched.
    const res = await request(app).get(`/api/products/${product.id}`).set(...user.authHeader).expect(200);
    expect(res.body.data.product.quantity).toBe(25);
  });
});

describe('DELETE /api/products/:id', () => {
  it('deletes the product and returns 204', async () => {
    const product = await createProduct(user);

    await request(app).delete(`/api/products/${product.id}`).set(...user.authHeader).expect(204);
    await request(app).get(`/api/products/${product.id}`).set(...user.authHeader).expect(404);
  });

  it('returns 404 when the product is already gone', async () => {
    await request(app)
      .delete('/api/products/650c1f1f1f1f1f1f1f1f1f1f')
      .set(...user.authHeader)
      .expect(404);
  });
});

describe('unmatched routes', () => {
  it('returns a 404 envelope rather than HTML', async () => {
    const res = await request(app).get('/api/nope').expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Route not found');
  });
});
