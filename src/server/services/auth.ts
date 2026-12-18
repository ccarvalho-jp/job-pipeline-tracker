import 'server-only';

import { Prisma } from '@prisma/client';
import { compare, hash, hashSync } from 'bcryptjs';

import type { RegisterInput } from '@/lib/validation/auth';
import { prisma } from '@/server/db';

const BCRYPT_COST = Number(process.env.BCRYPT_COST ?? 10);

// Compared against when the email is unknown, so a failed login takes roughly
// the same time whether or not the account exists.
const DUMMY_HASH = hashSync('not-a-real-password-placeholder', BCRYPT_COST);

export type PublicUser = {
  id: string;
  name: string;
  email: string;
};

export type RegisterResult =
  | { ok: true; user: PublicUser & { createdAt: Date } }
  | { ok: false; reason: 'EMAIL_IN_USE' };

export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  const passwordHash = await hash(input.password, BCRYPT_COST);

  try {
    const user = await prisma.user.create({
      data: { name: input.name, email: input.email, passwordHash },
      select: { id: true, name: true, email: true, createdAt: true },
    });
    return { ok: true, user };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { ok: false, reason: 'EMAIL_IN_USE' };
    }
    throw error;
  }
}

export async function verifyCredentials(
  email: string,
  password: string,
): Promise<PublicUser | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, passwordHash: true },
  });

  if (!user) {
    await compare(password, DUMMY_HASH);
    return null;
  }

  const valid = await compare(password, user.passwordHash);
  if (!valid) return null;

  return { id: user.id, name: user.name, email: user.email };
}
