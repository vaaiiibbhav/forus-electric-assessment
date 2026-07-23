/**
 * Populates the database with a demo account and a realistic catalogue, so the
 * dashboard has something to show on a first run.
 *
 *   npm run seed            (from server/)   or   npm run seed  (from the root)
 *
 * Destructive: wipes the demo user and every product they own. Other accounts
 * are left untouched.
 */
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { Product } from './models/Product.js';
import { User } from './models/User.js';

const DEMO_USER = {
  name: 'Demo Manager',
  email: 'demo@forus.dev',
  password: 'Demo1234',
};

/**
 * `quantity <= lowStockThreshold` marks an item low; a few are seeded that way.
 *
 * Weight/dimensions are deliberately mixed: most small dense parts are
 * weight-bound (their real weight exceeds their dimensional weight, as real
 * electronics/metal parts are), while a couple of boxed/bulky items (the
 * boxed display, the tubing assortment kit) are volumetric-bound — so the
 * shipping estimator has a realistic mix to demonstrate on.
 */
const PRODUCTS = [
  { sku: 'ELC-1001', name: 'ESP32-WROOM Module', quantity: 142, category: 'Electronics', lowStockThreshold: 40, weightKg: 0.03, lengthCm: 5.5, widthCm: 2.8, heightCm: 1.2 },
  { sku: 'ELC-1002', name: '10kΩ Resistor (1%, 0805)', quantity: 8, category: 'Electronics', lowStockThreshold: 250, weightKg: 0.01, lengthCm: 2, widthCm: 1, heightCm: 0.5 },
  { sku: 'ELC-1003', name: '470µF Electrolytic Capacitor', quantity: 320, category: 'Electronics', lowStockThreshold: 100, weightKg: 0.002, lengthCm: 1, widthCm: 1, heightCm: 1.5 },
  { sku: 'ELC-1004', name: 'IRLZ44N MOSFET', quantity: 15, category: 'Electronics', lowStockThreshold: 25, weightKg: 0.002, lengthCm: 1.5, widthCm: 1, heightCm: 0.45 },
  // Boxed with padding for shipping — volumetric weight (48g) exceeds actual (40g).
  { sku: 'ELC-1005', name: '2.4" TFT Display', quantity: 47, category: 'Electronics', lowStockThreshold: 15, weightKg: 0.04, lengthCm: 10, widthCm: 8, heightCm: 3 },
  { sku: 'HDW-2001', name: 'M3×12 Socket Head Screw', quantity: 1_850, category: 'Hardware', lowStockThreshold: 500, weightKg: 0.001, lengthCm: 1.2, widthCm: 0.3, heightCm: 0.3 },
  { sku: 'HDW-2002', name: 'M3 Nylon Standoff, 10mm', quantity: 96, category: 'Hardware', lowStockThreshold: 120, weightKg: 0.0015, lengthCm: 1, widthCm: 0.6, heightCm: 0.6 },
  { sku: 'HDW-2003', name: 'Aluminium Heatsink 40×40', quantity: 63, category: 'Hardware', lowStockThreshold: 20, weightKg: 0.08, lengthCm: 4, widthCm: 4, heightCm: 2 },
  { sku: 'HDW-2004', name: 'DIN Rail Mount Clip', quantity: 210, category: 'Hardware', lowStockThreshold: 60, weightKg: 0.015, lengthCm: 4, widthCm: 2, heightCm: 1.5 },
  { sku: 'CON-3001', name: 'JST-XH 4-pin Connector', quantity: 0, category: 'Consumables', lowStockThreshold: 150, weightKg: 0.001, lengthCm: 1, widthCm: 0.5, heightCm: 0.5 },
  { sku: 'CON-3002', name: 'Leaded Solder 0.8mm, 250g', quantity: 12, category: 'Consumables', lowStockThreshold: 10, weightKg: 0.25, lengthCm: 6, widthCm: 6, heightCm: 2.5 },
  // A padded assortment kit box — volumetric weight (259g) exceeds actual (150g).
  { sku: 'CON-3003', name: 'Heat Shrink Tubing Assortment', quantity: 74, category: 'Consumables', lowStockThreshold: 20, weightKg: 0.15, lengthCm: 18, widthCm: 12, heightCm: 6 },
  { sku: 'CON-3004', name: 'Isopropyl Alcohol 1L', quantity: 5, category: 'Consumables', lowStockThreshold: 8, weightKg: 0.9, lengthCm: 6, widthCm: 6, heightCm: 20 },
  { sku: 'TLS-4001', name: 'Digital Calipers 150mm', quantity: 9, category: 'Tools', lowStockThreshold: 4, weightKg: 0.15, lengthCm: 20, widthCm: 6, heightCm: 3 },
  { sku: 'TLS-4002', name: 'ESD-Safe Tweezer Set', quantity: 3, category: 'Tools', lowStockThreshold: 6, weightKg: 0.05, lengthCm: 15, widthCm: 8, heightCm: 1.5 },
];

async function seed(): Promise<void> {
  await connectDB(env.MONGO_URI);

  // Re-runnable: clear the previous demo data rather than colliding on unique SKUs.
  const existing = await User.findOne({ email: DEMO_USER.email });
  if (existing) {
    await Product.deleteMany({ userId: existing._id });
    await User.deleteOne({ _id: existing._id });
    console.log('[seed] Removed the previous demo account and its products');
  }

  // User.create() (not insertMany) so the pre-save hook hashes the password.
  const user = await User.create(DEMO_USER);
  await Product.insertMany(PRODUCTS.map((product) => ({ ...product, userId: user._id })));

  const lowStock = PRODUCTS.filter((p) => p.quantity <= p.lowStockThreshold).length;

  console.log(
    [
      '',
      `[seed] Created ${PRODUCTS.length} products (${lowStock} below their low-stock threshold)`,
      '',
      '  Log in with:',
      `    Email:    ${DEMO_USER.email}`,
      `    Password: ${DEMO_USER.password}`,
      '',
    ].join('\n'),
  );
}

seed()
  .then(() => disconnectDB())
  .then(() => process.exit(0))
  .catch(async (error: unknown) => {
    console.error('[seed] Failed:', error);
    if (mongoose.connection.readyState !== 0) await disconnectDB();
    process.exit(1);
  });
