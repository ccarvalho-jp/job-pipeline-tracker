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

/**
 * Demo mode is opt-in (DEMO_MODE=true). The same values are used by the seed
 * script, the one-click login route and the landing page button.
 */
export function getDemoAccount(): DemoAccount | null {
  if (process.env.DEMO_MODE !== 'true') return null;

  return {
    name: process.env.DEMO_USER_NAME?.trim() || DEFAULT_DEMO_ACCOUNT.name,
    email: (process.env.DEMO_USER_EMAIL?.trim().toLowerCase() || DEFAULT_DEMO_ACCOUNT.email),
    password: process.env.DEMO_USER_PASSWORD || DEFAULT_DEMO_ACCOUNT.password,
  };
}