import {env} from 'cloudflare:workers';
import {getCallUserId} from '../../player-auth';
import {called,claimPaused,advanceWaitingRound,type Round} from '../../engine';

export const dynamic='force-dynamic';

export async function GET(request:Request){
 const requestReceivedAt=Date.now();
 const userId=await getCallUserId(request);
 if(!userId)return Response.json({error:'Sign in to play.'},{status:401});
 const id=new URL(request.url).searchParams.get('round')?.trim().toUpperCase()||'';
 if(!/^[A-Z0-9-]{4,16}$/.test(id))return Response.json({error:'Invalid round.'},{status:400});
 const db=env.DB;
 if(!db)return Response.json({error:'Game service is unavailable.'},{status:503});
 const row=await db.prepare(
  `SELECT r.data,m.player_id,json_extract(p.data,'$.restrictedAt') AS restricted_at
  FROM game_rounds r JOIN game_round_members m ON m.round_id=r.id
  JOIN game_players p ON p.id=m.player_id
  WHERE r.id=? AND m.player_id=COALESCE((SELECT player_id FROM game_auth_links WHERE social_id=?),?)`
 ).bind(id,userId,userId).first<{data:string;player_id:string;restricted_at:number|null}>();
 if(!row)return Response.json({error:'Round not found.'},{status:404});
 if(row.restricted_at)return Response.json({error:'This profile has been permanently restricted from playing.'},{status:403});
 const round=JSON.parse(row.data) as Round;
 const serverNow=Date.now();
 if(round.status==='waiting'&&round.eventId){const e=await db.prepare('SELECT data FROM game_events WHERE id=?').bind(round.eventId).first<{data:string}>();const event=e?JSON.parse(e.data):null;if(event&&event.end>serverNow&&!event.pausedAt&&!event.stoppedAt)advanceWaitingRound(round,serverNow);}else advanceWaitingRound(round,serverNow);
 const announced=called(round,serverNow);
 return Response.json({round:id,status:round.status,callLimit:round.order.length,starts:round.starts,called:announced,claimPaused:claimPaused(round,serverNow),progressNotice:round.progressNotice||null,winner:round.winner||null,winners:round.winners||null,xpEarned:round.xpEarned,xpSettled:round.xpSettled,tickets:round.status==='finished'?round.members[row.player_id]:undefined,ended:round.ended||null,requestReceivedAt,serverNow},{headers:{'Cache-Control':'private, no-store'}});
}
