import bcrypt from "bcryptjs";

/**
 * Password hashing helpers. We use bcrypt (via the pure-JS `bcryptjs`, so it
 * builds cleanly on every platform including Windows) with a work factor of
 * 12 — a sensible balance between resistance to offline cracking and login
 * latency. The plaintext password is never stored, logged, or returned.
 */
const BCRYPT_ROUNDS = 12;

export function hashPassword(plaintext: string): Promise<string> {
  return bcrypt.hash(plaintext, BCRYPT_ROUNDS);
}

export function verifyPassword(
  plaintext: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(plaintext, hash);
}
