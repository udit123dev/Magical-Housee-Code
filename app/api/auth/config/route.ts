import { env } from 'cloudflare:workers';

export const dynamic = 'force-dynamic';

export function GET() {
  const settings = env as unknown as Record<string, string | undefined>;
  const url = settings.SUPABASE_URL;
  const key = settings.SUPABASE_PUBLISHABLE_KEY;
  // This endpoint is called by the browser. Only allow the dedicated public key format.
  const enabled = settings.SUPABASE_PLAYER_AUTH_ENABLED === 'true' && !!url && !!key && /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
  return Response.json(
    enabled ? { enabled: true, url, publishableKey: key, facebookEnabled: settings.FACEBOOK_LOGIN_ENABLED === 'true', stagingEmailEnabled: settings.STAGING_EMAIL_AUTH_ENABLED === 'true' && url === 'https://zvtqsqcklgaypuhybvec.supabase.co' } : { enabled: false },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
