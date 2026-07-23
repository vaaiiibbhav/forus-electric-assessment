import { Schema, model, type HydratedDocument, type Model } from 'mongoose';

export type ZoneCode = 'A' | 'B' | 'C';

/**
 * A zone's costing rule: a representative distance (km) standing in for a
 * real distance/geocoding lookup — see routing.service.ts's `resolveZone` for
 * how a pincode pair is bucketed into a code.
 */
export interface IZone {
  code: ZoneCode;
  label: string;
  distanceKm: number;
}

export type ZoneDocument = HydratedDocument<IZone>;
type ZoneModel = Model<IZone>;

const zoneSchema = new Schema<IZone, ZoneModel>({
  code: {
    type: String,
    required: true,
    enum: ['A', 'B', 'C'],
    unique: true,
  },
  label: {
    type: String,
    required: true,
    trim: true,
  },
  distanceKm: {
    type: Number,
    required: true,
    min: [0, 'Distance cannot be negative'],
  },
});

export const Zone = model<IZone, ZoneModel>('Zone', zoneSchema);

/**
 * Indian PIN codes encode geography in their digit prefix — digit 1 is the
 * postal region, digits 1-3 are the sorting district — so bucketing by
 * shared-prefix length is a reasonable, deterministic proxy for "how far
 * apart are these two places" without calling an external API. Seeded into
 * MongoDB lazily the first time `resolveZone` runs against an empty
 * collection, so an operator can retune distances/labels without a deploy.
 */
export const DEFAULT_ZONES: IZone[] = [
  { code: 'A', label: 'Local (same sorting district)', distanceKm: 25 },
  { code: 'B', label: 'Regional (same postal region)', distanceKm: 300 },
  { code: 'C', label: 'National', distanceKm: 1500 },
];
