import type { Express } from 'express';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { createApp } from '../../app.js';
import { AuditLog } from '../../models/AuditLog.js';
import { Order } from '../../models/Order.js';
import { Product } from '../../models/Product.js';
import { User } from '../../models/User.js';
import { VehicleRate } from '../../models/VehicleRate.js';
import { Zone } from '../../models/Zone.js';

/**
 * Boots an in-memory MongoDB for the calling suite and wipes data between
 * tests. No Atlas connection or network access required, so `npm test` works
 * on a clean checkout.
 */
export function setupTestDb(): void {
  let mongo: MongoMemoryServer;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());

    // Unique indexes are built asynchronously. Without this, the very first
    // duplicate-SKU test can race index creation and see a 201 instead of 409.
    await Promise.all([User.init(), Product.init(), Order.init()]);
  });

  afterEach(async () => {
    // deleteMany rather than dropDatabase: it clears rows but keeps the indexes
    // built above, so uniqueness still holds in every test.
    await Promise.all([
      User.deleteMany({}),
      Product.deleteMany({}),
      Order.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });
}

export function testApp(): Express {
  return createApp();
}

export interface TestUser {
  token: string;
  userId: string;
  email: string;
  password: string;
  authHeader: [string, string];
}

let userCounter = 0;

/** Signs up a fresh user and returns the credentials plus a ready auth header. */
export async function createTestUser(
  app: Express,
  overrides: Partial<{ name: string; email: string; password: string }> = {},
): Promise<TestUser> {
  userCounter += 1;

  const payload = {
    name: overrides.name ?? `Test User ${userCounter}`,
    email: overrides.email ?? `user${userCounter}@example.com`,
    password: overrides.password ?? 'Password123',
  };

  const res = await request(app).post('/api/auth/signup').send(payload).expect(201);

  return {
    token: res.body.data.token,
    userId: res.body.data.user.id,
    email: payload.email,
    password: payload.password,
    authHeader: ['Authorization', `Bearer ${res.body.data.token}`],
  };
}

export const sampleProduct = {
  sku: 'SKU-001',
  name: 'Widget',
  quantity: 25,
  category: 'Hardware',
  lowStockThreshold: 10,
};
