import {env} from 'cloudflare:workers';
import {getCallUserId} from '../../player-auth';
import {visibleRoomSignals,type Round} from '../../engine';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
export async function GET(request:Request){
 const user=await getCallUserId(request);
 if(!user)return Response.json({error:'Sign in to play.'},{status:401,headers});
 const id=new URL(request.url).searchParams.get('round')?.trim().toUpperCase()||'';
 if(!/^[A-Z0-9]{16}$/.test(id))return Response.json({error:'Invalid room.'},{status:400,headers});
 const db=env.DB;if(!db)return Response.json({error:'Room service unavailable.'},{status:503,headers});
 const row=await db.prepare('SELECT data,COALESCE((SELECT player_id FROM game_auth_links WHERE social_id=?),?) AS player_id FROM game_rounds WHERE id=?').bind(user,user,id).first<{data:string;player_id:string}>();
 if(!row)return Response.json({error:'Room not found.'},{status:404,headers});
 const r=JSON.parse(row.data) as Round,uid=row.player_id;
 if(!r.mode.startsWith('room'))return Response.json({error:'Room not found.'},{status:404,headers});
 if(!r.members[uid]){
  const removal=r.roomRemoved?.[uid];
  if(removal)return Response.json({round:id,removed:removal},{headers});
  return Response.json({error:'Room not found.'},{status:404,headers});
 }
 return Response.json({round:id,status:r.status,host:r.host,memberIds:Object.keys(r.members),roomReady:r.roomReady||{},roomSignalSeq:r.roomSignalSeq||0,roomSignals:visibleRoomSignals(r,uid)},{headers});
}
