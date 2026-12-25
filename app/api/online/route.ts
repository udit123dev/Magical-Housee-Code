import {env} from 'cloudflare:workers';
import {getCallUserId} from '../../player-auth';

export const dynamic='force-dynamic';

export async function GET(request:Request){
 const headers={'Cache-Control':'private, no-store'};
 if(!await getCallUserId(request))return Response.json({error:'Sign in to see online players.'},{status:401,headers});
 const db=env.DB;
 if(!db)return Response.json({error:'Game service unavailable.'},{status:503,headers});
 const {results}=await db.prepare(
  "SELECT json_extract(data,'$.name') AS name, json_extract(data,'$.avatar') AS avatar, count(*) OVER () AS total FROM game_players WHERE seen>? ORDER BY seen DESC LIMIT 100"
 ).bind(Date.now()-45000).all<{name:string;avatar:string;total:number}>();
 return Response.json({players:results.map(({name,avatar})=>({name,avatar})),total:results[0]?.total??0},{headers});
}
