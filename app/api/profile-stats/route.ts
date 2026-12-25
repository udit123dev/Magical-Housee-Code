import {env} from 'cloudflare:workers';
import {getCallUserId} from '../../player-auth';

export const dynamic='force-dynamic';

export async function GET(request:Request){
 const headers={'Cache-Control':'private, no-store'};
 const socialId=await getCallUserId(request);
 if(!socialId)return Response.json({error:'Sign in to see your statistics.'},{status:401,headers});
 const db=env.DB;
 if(!db)return Response.json({error:'Game service unavailable.'},{status:503,headers});
 const stats=await db.prepare(`
  WITH player AS (
   SELECT COALESCE((SELECT player_id FROM game_auth_links WHERE social_id=?),?) AS id
  ), results AS (
   SELECT r.mode,
    json_array_length(member.value) AS tickets,
    (r.mode IN ('power','room-power') OR (r.mode='event' AND json_extract(e.data,'$.mode')='power')) AS is_power,
    CASE WHEN json_array_length(json_extract(r.data,'$.winners'))>0
     THEN COALESCE((SELECT SUM(json_extract(w.value,'$.payout')) FROM json_each(r.data,'$.winners') w WHERE json_extract(w.value,'$.id')=player.id),0)
     WHEN json_extract(r.data,'$.winner.id')=player.id THEN COALESCE(json_extract(r.data,'$.winner.payout'),0)
     ELSE 0 END AS payout,
    CASE WHEN json_array_length(json_extract(r.data,'$.winners'))>0
     THEN EXISTS(SELECT 1 FROM json_each(r.data,'$.winners') w WHERE json_extract(w.value,'$.id')=player.id)
     ELSE json_extract(r.data,'$.winner.id')=player.id END AS won
   FROM player
   JOIN game_round_members m ON m.player_id=player.id
   JOIN game_rounds r ON r.id=m.round_id AND r.status='finished' AND json_extract(r.data,'$.cancelledAt') IS NULL
   JOIN json_each(r.data,'$.members') member ON member.key=player.id
   LEFT JOIN game_events e ON e.id=json_extract(r.data,'$.eventId')
  )
  SELECT COUNT(*) AS matches,COALESCE(SUM(won),0) AS wins,
   COALESCE(SUM(tickets),0) AS tickets,COALESCE(MAX(payout),0) AS highestReward,
   COALESCE(SUM(CASE WHEN is_power AND won THEN 1 ELSE 0 END),0) AS powerWins
  FROM results
 `).bind(socialId,socialId).first();
 return Response.json(stats,{headers});
}
