import 'server-only';

import { timingSafeEqual } from 'node:crypto';

export function isAuthorizedCron(request: Request, secret: string): boolean {
  const header = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret}`;
  const provided = Buffer.from(header);
  const wanted = Buffer.from(expected);
  return provided.length === wanted.length && timingSafeEqual(provided, wanted);
}