import {env} from 'cloudflare:workers';
import {getPlayerUser} from '../../player-auth';
import {isAdminUser} from '../../admin-access';
import {ensureGameStorage} from '../../game-store';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
const DAY=86400000,IST=19800000;
export async function GET(request:Request){try{
 const user=await getPlayerUser(request);if(!user)return Response.json({error:'Sign in required.'},{status:401,headers:{'Cache-Control':'no-store'}});if(!isAdminUser(user))return Response.json({error:'Admin access required.'},{status:403,headers});const db=env.DB;if(!db)return Response.json({error:'Game service unavailable.'},{status:503,headers});await ensureGameStorage(db);
 const now=Date.now(),today=Math.floor((now+IST)/DAY)*DAY-IST,start=today-6*DAY;
 const result=await db.batch([
 db.prepare(`SELECT COUNT(*) AS registered,COALESCE(SUM(CAST(json_extract(data,'$.coins') AS INTEGER)),0) AS coins,COALESCE(SUM(CAST(json_extract(data,'$.eventPasses') AS INTEGER)),0) AS passes,COALESCE(SUM(CAST(COALESCE(json_extract(data,'$.lifetimeXp'),json_extract(data,'$.playerXp'),0) AS INTEGER)),0) AS xp,SUM(CASE WHEN seen>? THEN 1 ELSE 0 END) AS online,SUM(CASE WHEN COALESCE(CAST(json_extract(data,'$.joinedAt') AS INTEGER),(SELECT joined_at FROM game_player_public_ids WHERE player_id=game_players.id),0)>=? THEN 1 ELSE 0 END) AS newToday FROM game_players`).bind(now-45000,today),
 db.prepare("SELECT COUNT(*) AS live FROM game_rounds WHERE status='playing'"),
 db.prepare("SELECT COUNT(*) AS upcoming FROM game_events WHERE start>? AND end>?").bind(now,now),
 db.prepare("SELECT strftime('%Y-%m-%d',(COALESCE(ended,created)+19800000)/1000,'unixepoch') AS date, SUM(CASE WHEN mode='event' THEN 1 ELSE 0 END) AS events, SUM(CASE WHEN mode<>'event' THEN 1 ELSE 0 END) AS regular FROM game_rounds WHERE status='finished' AND json_extract(data,'$.cancelledAt') IS NULL AND COALESCE(ended,created)>=? AND COALESCE(ended,created)<? GROUP BY date ORDER BY date").bind(start,today+DAY)
 ]);
 const rows=result[3].results as {date:string;events:number;regular:number}[];const trend=Array.from({length:7},(_,i)=>{const date=new Date(start+i*DAY+IST).toISOString().slice(0,10);const row=rows.find(r=>r.date===date);return {date,regular:row?.regular||0,events:row?.events||0};});const last=trend[trend.length-1];return Response.json({...(result[0].results[0] as object),...(result[1].results[0] as object),...(result[2].results[0] as object),completedToday:last.regular+last.events,trend,updatedAt:now},{headers});
 }catch{return Response.json({error:'Overview statistics unavailable.'},{status:503,headers});}}

