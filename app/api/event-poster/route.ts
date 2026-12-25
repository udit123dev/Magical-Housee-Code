import {env} from 'cloudflare:workers';
import {getPlayerUser} from '../../player-auth';
import {isAdminUser} from '../../admin-access';
import {readLimitedBody,RequestInputError} from '../../api-request';

export const dynamic='force-dynamic';
const table='CREATE TABLE IF NOT EXISTS event_posters (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL, created INTEGER NOT NULL)';

export async function POST(request:Request){
 const user=await getPlayerUser(request);if(!user)return Response.json({error:'Sign in required.'},{status:401,headers:{'Cache-Control':'no-store'}});
 if(!isAdminUser(user))return Response.json({error:'Admin access is required.'},{status:403});
 if(!env.DB)return Response.json({error:'Poster storage is unavailable.'},{status:503});
 if(request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'Request origin is not allowed.'},{status:403});
 const mime=request.headers.get('content-type')?.split(';')[0]||'';
 if(!['image/jpeg','image/png','image/webp'].includes(mime))return Response.json({error:'Choose a JPEG, PNG or WebP image.'},{status:415});
 let buffer:ArrayBuffer;
 try{const bytes=await readLimitedBody(request,900_000);buffer=bytes.buffer as ArrayBuffer;}catch(error){return Response.json({error:'Poster must be smaller than 900 KB.'},{status:error instanceof RequestInputError?error.status:400});}
 if(!buffer.byteLength||buffer.byteLength>900_000)return Response.json({error:'Poster must be smaller than 900 KB.'},{status:413});
 const bytes=new Uint8Array(buffer);
 const valid=mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:mime==='image/png'?bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71:bytes[0]===82&&bytes[1]===73&&bytes[2]===70&&bytes[3]===70&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
 if(!valid)return Response.json({error:'The selected file is not a valid image.'},{status:415});
 try{
  await env.DB.prepare(table).run();
  const id=crypto.randomUUID();
  await env.DB.prepare('INSERT INTO event_posters (id,mime,data,created) VALUES (?,?,?,?)').bind(id,mime,buffer,Date.now()).run();
  return Response.json({url:`/api/event-poster?id=${id}`});
 }catch{return Response.json({error:'Poster upload failed. Please try again.'},{status:500});}
}

export async function GET(request:Request){
 if(!env.DB)return new Response('Poster unavailable',{status:503});
 const id=new URL(request.url).searchParams.get('id')||'';
 if(!/^[0-9a-f-]{36}$/i.test(id))return new Response('Not found',{status:404});
 try{
  await env.DB.prepare(table).run();
  const row=await env.DB.prepare('SELECT mime,data FROM event_posters WHERE id=?').bind(id).first<{mime:string;data:number[]|ArrayBuffer}>();
  if(!row)return new Response('Not found',{status:404});
  return new Response(new Uint8Array(row.data),{headers:{'Content-Type':row.mime,'Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}});
 }catch{return new Response('Poster unavailable',{status:503});}
}
