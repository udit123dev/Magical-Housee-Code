import {env} from 'cloudflare:workers';
import {getCallUserId} from '../../player-auth';
import {storedMatchEntry,matchSummary} from '../../stored-match-history';
import type {Round} from '../../engine';

export const dynamic='force-dynamic';
const DAY=86400000;
export async function GET(request:Request){
 const headers={'Cache-Control':'private, no-store'};
 try{
  const socialId=await getCallUserId(request);
  if(!socialId)return Response.json({error:'Sign in to view your history.'},{status:401,headers});
  const db=env.DB;
  if(!db)return Response.json({error:'Game service unavailable.'},{status:503,headers});
  const link=await db.prepare('SELECT player_id FROM game_auth_links WHERE social_id=?').bind(socialId).first<{player_id:string}>();
  const playerId=link?.player_id||socialId;
  const params=new URL(request.url).searchParams;
  const days=params.get('days')==='30'?30:7;
  const cutoff=Date.now()-days*DAY;
  const id=params.get('id')?.trim().toUpperCase().slice(0,40);
  if(id){
   const row=await db.prepare("SELECT r.data FROM game_round_members m JOIN game_rounds r ON r.id=m.round_id WHERE m.player_id=? AND r.id=? AND r.status='finished' AND json_extract(r.data,'$.cancelledAt') IS NULL AND COALESCE(r.ended,r.created)>=?").bind(playerId,id,Date.now()-30*DAY).first<{data:string}>();
   if(!row)return Response.json({error:'Match not found in your last 30 days.'},{status:404,headers});
   return Response.json({round:storedMatchEntry(JSON.parse(row.data) as Round,playerId)},{headers});
  }
  const offset=Math.max(0,Math.min(100000,Math.floor(Number(params.get('offset'))||0)));
  const search=(params.get('search')||'').trim().toUpperCase().slice(0,40);
  const outcome=params.get('outcome')||'all';
  const result=await db.prepare("SELECT r.data FROM game_round_members m JOIN game_rounds r ON r.id=m.round_id WHERE m.player_id=? AND r.status='finished' AND json_extract(r.data,'$.cancelledAt') IS NULL AND COALESCE(r.ended,r.created)>=? ORDER BY COALESCE(r.ended,r.created) DESC,r.id DESC").bind(playerId,cutoff).all<{data:string}>();
  const recent=(result.results||[]).map(row=>matchSummary(storedMatchEntry(JSON.parse(row.data) as Round,playerId)));
  const stats={played:recent.length,won:recent.filter(r=>r.outcome==='won').length,lost:recent.filter(r=>r.outcome==='lost').length,coinsWon:recent.reduce((sum,r)=>sum+r.payout,0)};
  const filtered=recent.filter(r=>(outcome==='all'||r.outcome===outcome)&&(!search||r.id.toUpperCase().includes(search)));
  return Response.json({matches:filtered.slice(offset,offset+10),stats,total:filtered.length,hasMore:offset+10<filtered.length},{headers});
 }catch{return Response.json({error:'Could not load game history. Please retry.'},{status:503,headers});}
}
