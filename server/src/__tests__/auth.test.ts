import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { User } from '../models/User.js';
import { createTestUser, setupTestDb, testApp } from './helpers/setup.js';

setupTestDb();

let app: Express;

beforeAll(() => {
  app = testApp();
});

const validSignup = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'Password123',
};

/** Pulls the message attached to a specific field out of an error envelope. */
function fieldError(body: { errors?: { field: string; message: string }[] }, field: string) {
  return body.errors?.find((e) => e.field === field)?.message;
}

describe('POST /api/auth/signup', () => {
  it('creates a user and returns a token', async () => {
    const res = await request(app).post('/api/auth/signup').send(validSignup).expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
    });
    expect(res.body.data.user.id).toEqual(expect.any(String));
  });

  it('never returns the password, hashed or otherwise', async () => {
    const res = await request(app).post('/api/auth/signup').send(validSignup).expect(201);

    expect(res.body.data.user).not.toHaveProperty('password');
    expect(JSON.stringify(res.body)).not.toContain(validSignup.password);
  });

  it('stores the password hashed, not in plain text', async () => {
    await request(app).post('/api/auth/signup').send(validSignup).expect(201);

    const stored = await User.findOne({ email: validSignup.email }).select('+password');

    expect(stored?.password).toBeDefined();
    expect(stored?.password).not.toBe(validSignup.password);
    expect(stored?.password).toMatch(/^\$2[aby]\$/); // bcrypt hash prefix
  });

  it('normalises the email to lowercase', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...validSignup, email: '  ADA@Example.COM  ' })
      .expect(201);

    expect(res.body.data.user.email).toBe('ada@example.com');
  });

  it('rejects a duplicate email with 409 and a field error', async () => {
    await request(app).post('/api/auth/signup').send(validSignup).expect(201);

    const res = await request(app).post('/api/auth/signup').send(validSignup).expect(409);

    expect(res.body.success).toBe(false);
    expect(fieldError(res.body, 'email')).toBe('This email is already registered');
  });

  it('rejects a short password with 400 and names the field', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...validSignup, password: 'short1' })
      .expect(400);

    expect(res.body.message).toBe('Validation failed');
    expect(fieldError(res.body, 'password')).toBe('Password must be at least 8 characters');
  });

  it('rejects a malformed email with 400', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...validSignup, email: 'not-an-email' })
      .expect(400);

    expect(fieldError(res.body, 'email')).toBe('Enter a valid email address');
  });

  it('reports every invalid field at once', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'A', email: 'nope', password: 'x' })
      .expect(400);

    expect(res.body.errors.map((e: { field: string }) => e.field).sort()).toEqual([
      'email',
      'name',
      'password',
    ]);
  });
});

describe('POST /api/auth/login', () => {
  it('returns a token for valid credentials', async () => {
    await request(app).post('/api/auth/signup').send(validSignup).expect(201);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: validSignup.email, password: validSignup.password })
      .expect(200);

    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.email).toBe(validSignup.email);
  });

  it('rejects a wrong password with 401', async () => {
    await request(app).post('/api/auth/signup').send(validSignup).expect(201);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: validSignup.email, password: 'WrongPassword1' })
      .expect(401);

    expect(res.body.message).toBe('Invalid email or password');
  });

  it('gives an identical response for an unknown email, so accounts cannot be enumerated', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'Password123' })
      .expect(401);

    expect(res.body.message).toBe('Invalid email or password');
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const user = await createTestUser(app, validSignup);

    const res = await request(app).get('/api/auth/me').set(...user.authHeader).expect(200);

    expect(res.body.data.user.id).toBe(user.userId);
    expect(res.body.data.user.email).toBe(validSignup.email);
  });

  it('rejects a request with no token', async () => {
    const res = await request(app).get('/api/auth/me').expect(401);

    expect(res.body.message).toBe('Not authorized, no token provided');
  });

  it('rejects a malformed token', async () => {
    await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not.a.real.token')
      .expect(401);
  });

  it('rejects a token signed with a different secret', async () => {
    // Header/payload are valid base64 but the signature will not verify.
    const forged =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2NTBjMWYxZjFmMWYxZjFmMWYxZjFmMWYifQ.bad';

    await request(app).get('/api/auth/me').set('Authorization', forged.replace(/^/, 'Bearer ')).expect(401);
  });

  it('rejects a token whose user has since been deleted', async () => {
    const user = await createTestUser(app);
    await User.findByIdAndDelete(user.userId);

    const res = await request(app).get('/api/auth/me').set(...user.authHeader).expect(401);

    expect(res.body.message).toBe('The user for this token no longer exists');
  });
});
