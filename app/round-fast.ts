import {limitGameAction} from './game-rate-limit';
import {readStoredPlayer,writeStoredPlayer} from './player-storage';
import {apply,called,claimPaused,releaseClaimHold,validClaimMarks,emptyState,type Event,type Round} from './engine';
import {getCallUserId} from './player-auth';

type Db=D1Database;
const fastActions=new Set(['marks','mark','power','claim']);
const rows=(result:D1Result<{data:string}>|undefined)=>result?.results||[];
const playableAccount="EXISTS (SELECT 1 FROM game_players WHERE id=? AND COALESCE(json_extract(data,'$.restrictedAt'),0)=0)";

export async function handleFastRoundAction(request:Request,db:Db,action:Record<string,unknown> & {action:string},requestReceivedAt:number):Promise<Response|null>{
 if(!fastActions.has(action?.action))return null;
 const isClaim=action.action==='claim';
 const claimId=isClaim?crypto.randomUUID():undefined;
 const socialId=await getCallUserId(request);
 if(!socialId)return Response.json({error:'Sign in to play.'},{status:401});
 const roundId=String(action.round||'').trim().toUpperCase();
 if(!/^[A-Z0-9-]{4,16}$/.test(roundId))return Response.json({error:'Invalid round.'},{status:400});
 const limited=await limitGameAction(db,socialId,action.action);
 if(limited)return limited;
 for(let attempt=0;attempt<8;attempt++){
  const roundRow=await db.prepare(
   `SELECT r.data, p.id AS player_id, json_extract(p.data,'$.restrictedAt') AS restricted_at
    FROM game_rounds r
    JOIN game_players p ON p.id=COALESCE((SELECT player_id FROM game_auth_links WHERE social_id=?),?)
    WHERE r.id=?`
  ).bind(socialId,socialId,roundId).first() as {data:string;player_id:string;restricted_at:number|null}|null;
  if(!roundRow)return Response.json({error:'Round not found.'},{status:404});
  if(roundRow.restricted_at)return Response.json({error:'This profile has been permanently restricted from playing.'},{status:403});
  const uid=roundRow.player_id;
  const round=JSON.parse(roundRow.data) as Round;
  if(!round.members[uid])return Response.json({error:'Round not found.'},{status:404});
  const now=Date.now();
  if(round.status!=='finished'&&round.claimHold&&round.claimHold.expires>now&&round.claimHold.id!==claimId&&isClaim){
   await new Promise(resolve=>setTimeout(resolve,120));
   continue;
  }
  if(isClaim&&round.status!=='finished'&&(!round.claimHold||round.claimHold.id!==claimId||round.claimHold.expires<=now)){
   if(!round.starts||round.starts>requestReceivedAt)return Response.json({error:'Wait for the round to start.'},{status:409});
   const ticket=round.members[uid].find(ticket=>ticket.id===action.ticket);
   if(!ticket||ticket.disqualified)return Response.json({error:'This ticket is disqualified or unavailable.'},{status:400});
   if(action.marks!==undefined&&(!Array.isArray(action.marks)||!validClaimMarks(ticket,action.marks)))return Response.json({error:'Invalid ticket marks.'},{status:400});
   round.claimHold={id:claimId!,at:requestReceivedAt,expires:now+12000};
   const data=JSON.stringify(round);
   const acquired=await db.prepare(`UPDATE game_rounds SET data=? WHERE id=? AND data=? AND ${playableAccount}`)
    .bind(data,roundId,roundRow.data,uid).run();
   if(!acquired.meta?.changes)continue;
   roundRow.data=data;
  }
  const memberIds=isClaim&&round.status!=='finished'?Object.keys(round.members):[uid];
  const state=emptyState();state.rounds=[round];
  const before=new Map<string,string>(),plain=new Map<string,string>();
  const reads=[];
  for(let offset=0;offset<memberIds.length;offset+=80){
   const part=memberIds.slice(offset,offset+80);
   reads.push(db.prepare(`SELECT data FROM game_players WHERE id IN (${part.map(()=>'?').join(',')})`).bind(...part));
  }
  if(round.eventId)reads.push(db.prepare('SELECT data FROM game_events WHERE id=?').bind(round.eventId));
  const results=reads.length===1?[await reads[0].all<{data:string}>()]:await db.batch<{data:string}>(reads);
  if(round.eventId){
   const eventRow=rows(results.pop())[0];
   if(eventRow)state.events=[JSON.parse(eventRow.data) as Event];
  }
  for(const result of results)for(const row of rows(result)){
   const player=await readStoredPlayer(row.data);
   state.players[player.id]=player;
   before.set(player.id,row.data);plain.set(player.id,JSON.stringify(player));
  }
  if(!state.players[uid])return Response.json({error:'Create your player profile first.'},{status:400});
  const result=(now:number)=>Response.json({fastRound:true,round:{id:round.id,status:round.status,starts:round.starts,callLimit:round.order.length,called:called(round,now),claimPaused:claimPaused(round,now),progressNotice:round.progressNotice||null,winner:round.winner||null,winners:round.winners||null,xpEarned:round.xpEarned,xpSettled:round.xpSettled,ended:round.ended||null,tickets:round.members[uid]},player:action.action==='claim'?state.players[uid]:undefined,serverNow:now,requestReceivedAt},{headers:{'Cache-Control':'no-store'}});
  // A concurrent claim can finish the round before this request reaches storage.
  // Send the settled result immediately instead of forcing another full refresh.
  if(round.status==='finished')return result(Date.now());if(round.status==='waiting'&&(!round.starts||round.starts>requestReceivedAt))return Response.json({error:'Wait for the round to start.'},{status:409});
  let actionError:string|undefined;
  try{apply(state,uid,action,false,requestReceivedAt);}catch(error){
   actionError=error instanceof Error?error.message:'Invalid round action.';
   if(!isClaim)return Response.json({error:actionError},{status:400,headers:{'Cache-Control':'no-store'}});
  }
  if(claimId)releaseClaimHold(round,claimId);
  const commands=[
   db.prepare(`UPDATE game_rounds SET data=?,status=?,ended=? WHERE id=? AND data=? AND ${playableAccount}`).bind(JSON.stringify(round),round.status,round.ended||null,roundId,roundRow.data,uid),
   db.prepare('INSERT OR REPLACE INTO game_cas_check(id,value) VALUES(1,changes())')
  ];
  if(action.action==='claim')for(const player of Object.values(state.players)){
   const old=before.get(player.id);if(!old||plain.get(player.id)===JSON.stringify(player))continue;
   commands.push(db.prepare('UPDATE game_players SET data=?,weekly_xp=?,xp_week=?,seen=? WHERE id=? AND data=?').bind(await writeStoredPlayer(player,old,plain.get(player.id)),player.weeklyXp||0,player.xpWeek||null,player.seen||0,player.id,old));
   commands.push(db.prepare('INSERT OR REPLACE INTO game_cas_check(id,value) VALUES(1,changes())'));
  }
  try{
   await db.batch(commands);
   if(actionError)return Response.json({error:actionError},{status:400,headers:{'Cache-Control':'no-store'}});
   return result(Date.now());
  }catch(error){
   if(/game_cas_check|CHECK constraint/i.test(String(error))){
    await new Promise(resolve=>setTimeout(resolve,10+Math.random()*Math.min(70,attempt*15)));
    continue;
   }
   throw error;
  }
 }
 return Response.json({error:'The round is busy. Please retry.'},{status:409});
}
