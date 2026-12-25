import {env} from 'cloudflare:workers';

export const dynamic='force-dynamic';

export async function GET(request:Request){
 const code=new URL(request.url).searchParams.get('code')?.trim().toUpperCase()||'';
 if(!/^[A-Z0-9]{16}$/.test(code))return Response.json({error:'This room link is invalid.'},{status:400});
 const db=env.DB;
 if(!db)return Response.json({error:'Room service is unavailable. Please try again.'},{status:503});
 const row=await db.prepare('SELECT data FROM game_rounds WHERE id=?').bind(code).first<{data:string}>();
 if(!row)return Response.json({error:'This room is no longer available. Ask the host for a new link.'},{status:404});
 const room=JSON.parse(row.data);
 if(!String(room.mode||'').startsWith('room')||room.status!=='waiting'||room.starts&&room.starts<=Date.now())return Response.json({error:'This room has already started or ended. Ask the host for a new link.'},{status:410});
 const host=await db.prepare('SELECT data FROM game_players WHERE id=?').bind(room.host).first<{data:string}>();
 const hostName=host?JSON.parse(host.data).name:'Room host';
 return Response.json({room:{id:room.id,mode:room.mode,price:room.price,limit:room.limit,hostName,players:Object.keys(room.members||{}).length}},{headers:{'Cache-Control':'no-store'}});
}
