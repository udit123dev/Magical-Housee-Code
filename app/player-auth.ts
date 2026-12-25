import { env } from 'cloudflare:workers';
import { createClient } from '@supabase/supabase-js';
import {isAdminOnlyEmail} from './admin-access';
import { type ChatGPTUser } from './chatgpt-auth';

const stagingTestEmails=new Set(['test-player-one@example.com','test-player-two@example.com']);
function stagingEmailAllowed(settings:Record<string,string|undefined>,email:unknown){
 return settings.STAGING_EMAIL_AUTH_ENABLED==='true'&&settings.SUPABASE_URL==='https://zvtqsqcklgaypuhybvec.supabase.co'&&typeof email==='string'&&stagingTestEmails.has(email.toLowerCase());
}

// A Supabase access token is verified by Auth; client-supplied identity is ignored.
export async function getPlayerUser(request: Request): Promise<ChatGPTUser | null> {
  const settings = env as unknown as Record<string, string | undefined>;
  if (settings.SUPABASE_PLAYER_AUTH_ENABLED !== 'true') return null;
  const url = settings.SUPABASE_URL;
  const publishableKey = settings.SUPABASE_PUBLISHABLE_KEY;
  const authorization = request.headers.get('authorization');
  const match = /^Bearer ([A-Za-z0-9._~-]+)$/.exec(authorization ?? '');
  if (!url || !publishableKey || !match || match[1].length>8192) return null;

  try {
    const client = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.getUser(match[1]);
    if (error || !data.user || data.user.is_anonymous) return null;
    const provider = data.user.app_metadata?.provider;
    const email = data.user.email ?? '';
    if (provider !== 'google' && !(provider === 'facebook' && settings.FACEBOOK_LOGIN_ENABLED === 'true') && !(provider==='email'&&data.user.email_confirmed_at&&stagingEmailAllowed(settings,email))) return null;
    return {
      userId: `supabase:${data.user.id}`,
      displayName: email || 'Player',
      email,
      fullName: null,
      provider,
      emailVerified: !!data.user.email_confirmed_at,
      phone: data.user.phone_confirmed_at ? data.user.phone : null,
    };
  } catch {
    return null;
  }
}

// Call updates need only a verified user ID. Asymmetric Supabase tokens are
// verified locally through cached public signing keys; legacy tokens fall
// back to Supabase Auth verification.
async function getPlayableUserId(request:Request):Promise<string|null>{
  const user=await getPlayerUser(request);
  return user&&!isAdminOnlyEmail(user.email)?user.userId:null;
}

export async function getCallUserId(request: Request): Promise<string | null> {
  const settings = env as unknown as Record<string, string | undefined>;
  const match = /^Bearer ([A-Za-z0-9._~-]+)$/.exec(request.headers.get('authorization') ?? '');
  if (settings.SUPABASE_PLAYER_AUTH_ENABLED !== 'true' || !settings.SUPABASE_URL || !settings.SUPABASE_PUBLISHABLE_KEY || !match || match[1].length>8192) return null;
  try {
    const client = createClient(settings.SUPABASE_URL, settings.SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const {data,error} = await client.auth.getClaims(match[1]);
    const claims = data?.claims;
    if (error || !claims) return await getPlayableUserId(request);
    if(claims.role!=='authenticated'||claims.is_anonymous===true||typeof claims.sub!=='string')return null;
    const audience=claims.aud;
    if(claims.iss!==settings.SUPABASE_URL.replace(/\/$/,'')+'/auth/v1'||!(audience==='authenticated'||Array.isArray(audience)&&audience.includes('authenticated')))return null;
    const provider=claims.app_metadata?.provider;
    if(!provider)return await getPlayableUserId(request);
    if(provider==='email')return await getPlayableUserId(request);
    if(provider!=='google'&&!(provider==='facebook'&&settings.FACEBOOK_LOGIN_ENABLED==='true'))return null;
    return isAdminOnlyEmail(claims.email)?null:`supabase:${claims.sub}`;
  } catch {
    return await getPlayableUserId(request);
  }
}
