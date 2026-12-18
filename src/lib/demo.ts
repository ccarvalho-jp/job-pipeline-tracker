export type DemoAccount = {
  name: string;
  email: string;
  password: string;
};

export const DEFAULT_DEMO_ACCOUNT: DemoAccount = {
  name: 'Alex Morgan',
  email: 'demo@jobtracker.dev',
  password: 'demo-password-123',
};

type Env = Record<string, string | undefined>;

/** Demo credentials from the environment, with safe defaults matching the seed. */
export function resolveDemoAccount(env: Env = process.env): DemoAccount {
  return {
    name: env.DEMO_USER_NAME?.trim() || DEFAULT_DEMO_ACCOUNT.name,
    email: env.DEMO_USER_EMAIL?.trim().toLowerCase() || DEFAULT_DEMO_ACCOUNT.email,
    password: env.DEMO_USER_PASSWORD || DEFAULT_DEMO_ACCOUNT.password,
  };
}

/**
 * Demo mode is opt-in (DEMO_MODE=true). The same account is used by the seed
 * script, the one-click login route and the landing page button.
 */
export function getDemoAccount(env: Env = process.env): DemoAccount | null {
  if (env.DEMO_MODE !== 'true') return null;
  return resolveDemoAccount(env);
}