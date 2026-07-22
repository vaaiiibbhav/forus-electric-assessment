import { User, toPublicUser, type PublicUser, type UserDocument } from '../models/User.js';
import type { LoginInput, SignupInput } from '../schemas/auth.schema.js';
import { ApiError } from '../utils/ApiError.js';
import { signToken } from '../utils/jwt.js';

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export async function signup({ name, email, password }: SignupInput): Promise<AuthResult> {
  const existing = await User.exists({ email });

  if (existing) {
    throw ApiError.conflict('An account with this email already exists', [
      { field: 'email', message: 'This email is already registered' },
    ]);
  }

  // The pre-save hook hashes the password; it is never stored in the clear.
  const user = await User.create({ name, email, password });

  return { user: toPublicUser(user), token: signToken(user.id as string) };
}

export async function login({ email, password }: LoginInput): Promise<AuthResult> {
  // `password` is select:false on the schema, so opt in explicitly.
  const user = (await User.findOne({ email }).select('+password')) as UserDocument | null;

  // Identical response whether the email is unknown or the password is wrong,
  // so the endpoint cannot be used to enumerate registered accounts.
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  return { user: toPublicUser(user), token: signToken(user.id as string) };
}
