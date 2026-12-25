type Env = { BACKEND_ORIGIN?: string; APPROVED_WEB_ORIGINS?: string };
const productionOrigins = ['https://magicalhousee.com','https://www.magicalhousee.com'];

function response(message:string,status:number){
 return Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});
}

export const onRequest:PagesFunction<Env> = async ({request,env,next})=>{
 const url=new URL(request.url);
 const configured=(env.APPROVED_WEB_ORIGINS||'').split(',').map(value=>value.trim()).filter(Boolean);
 const approved=new Set([...productionOrigins,...configured]);
 if(!approved.has(url.origin))return response('This site origin is not configured.',403);
 const origin=request.headers.get('origin');
 if(origin&&origin!==url.origin)return response('Request origin is not allowed.',403);
 if(!['GET','HEAD','POST','PATCH'].includes(request.method))return response('Method not allowed.',405);
 if(!url.pathname.startsWith('/api/')&&!['GET','HEAD'].includes(request.method))return response('Method not allowed.',405);
 // Static public files can be served by Pages; all versioned framework files and HTML stay on
 // the same Worker version to avoid hydration mismatches.
 if(!url.pathname.startsWith('/api/')&&!url.pathname.startsWith('/_next/')&&
    (url.pathname.startsWith('/.well-known/')||/\.(png|jpg|jpeg|webp|svg|wav|mpeg|ico|txt|xml|webmanifest)$/.test(url.pathname))){
  const asset=await next();
  if(asset.ok&&!(asset.headers.get('content-type')||'').includes('text/html'))return asset;
 }
 let backend:URL;
 try{backend=new URL(env.BACKEND_ORIGIN||'');}catch{return response('Backend is unavailable.',503);}
 if(backend.protocol!=='https:'||backend.origin===url.origin||backend.username||backend.password||backend.pathname!=='/'||backend.search||backend.hash)return response('Backend is unavailable.',503);
 const target=new URL(backend.origin);
 target.pathname=url.pathname;target.search=url.search;
 const headers=new Headers(request.headers);
 for(const key of [...headers.keys()]){
  if(key.toLowerCase().startsWith('oai-authenticated-')||key.toLowerCase().startsWith('x-forwarded-')||key.toLowerCase().startsWith('cf-')||
     ['host','cookie','forwarded','connection','content-length'].includes(key.toLowerCase()))headers.delete(key);
 }
 if(origin)headers.set('origin',backend.origin);
 // The public site uses Supabase bearer tokens. Do not forward hosting-session cookies.
 let upstream:Response;
 try{upstream=await fetch(target,{method:request.method,headers,body:['GET','HEAD'].includes(request.method)?undefined:request.body,redirect:'manual'});}
 catch{return response('Backend is temporarily unavailable.',503);}
 const outgoing=new Headers(upstream.headers);
 outgoing.delete('set-cookie');
 outgoing.delete('access-control-allow-origin');
 outgoing.delete('access-control-allow-credentials');
 outgoing.set('Strict-Transport-Security','max-age=31536000');
 outgoing.set('X-Content-Type-Options','nosniff');
 outgoing.set('X-Frame-Options','DENY');
 outgoing.set('Referrer-Policy','strict-origin-when-cross-origin');
 if(!outgoing.has('Content-Security-Policy'))outgoing.set('Content-Security-Policy',"object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
 if(url.pathname.startsWith('/api/')||outgoing.get('content-type')?.includes('text/html'))outgoing.set('Cache-Control','private, no-store');
 const location=outgoing.get('location');
 if(location){
  const redirect=new URL(location,target);
  if(redirect.origin===backend.origin)outgoing.set('location',url.origin+redirect.pathname+redirect.search+redirect.hash);
 }
 return new Response(upstream.body,{status:upstream.status,headers:outgoing});
};
