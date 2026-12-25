import {env} from 'cloudflare:workers';

export const dynamic='force-dynamic';

export function GET(){
 const path=String((env as unknown as {GAM_REWARDED_AD_UNIT?:string}).GAM_REWARDED_AD_UNIT||'').trim();
 return Response.json({unit:/^\/\d+\/[A-Za-z0-9_/-]+$/.test(path)?path:null},{headers:{'Cache-Control':'no-store'}});
}
