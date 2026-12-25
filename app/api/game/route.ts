import {limitGameAction} from '../../game-rate-limit';
import {env} from 'cloudflare:workers';
import {getPlayerUser} from '../../player-auth';
import {isAdminOnlyEmail,isAdminUser} from '../../admin-access';
import {getChatGPTUser} from '../../chatgpt-auth';
import {apply,linkLegacyPlayer,recordActivity,type Round} from '../../engine';
import {storedMatchEntry} from '../../stored-match-history';
import {avatarNeedsWinCheck,avatarTitleNeedsWinCheck} from '../../avatar-config';
import {lifetimeMatchCounts} from '../../lifetime-match-count';
import {attachPublicPlayerIds} from '../../player-public-id';
import {ensureGameStorage,gameView,loadGameState,saveGameState,serializeEventJoin} from '../../game-store';
import {handleFastRoundAction} from '../../round-fast';
import {readGameAction,RequestInputError} from '../../api-request';

export const dynamic='force-dynamic';
const PRESENCE_WRITE_INTERVAL_MS=15000;

async function handle(request:Request){
 const requestReceivedAt=Date.now();
 try{
  const db=env.DB;
  if(!db)throw Error('Game service is unavailable. Please retry.');
  const action=request.method==='POST'?await readGameAction(request):null;
  if(action){const fast=await handleFastRoundAction(request,db,action,requestReceivedAt);if(fast)return fast;}
  const user=await getPlayerUser(request);
  if(!user)return Response.json({error:'Sign in to save your profile and play.'},{status:401});
  if(action){const limited=await limitGameAction(db,user.userId,action.action);if(limited)return limited;}
  await ensureGameStorage(db);
  const roomCode=action?undefined:new URL(request.url).searchParams.get('room')?.trim().toUpperCase().slice(0,16);
  const search=action?undefined:new URL(request.url).searchParams.get('search')?.trim().slice(0,40);
  const admin=request.headers.get('X-Housee-App')==='admin'&&isAdminUser(user);
  const scope=admin&&!action?new URL(request.url).searchParams.get('scope')?.slice(0,32):undefined;
  const compact=!admin&&!action&&new URL(request.url).searchParams.get('compact')==='1';
  if(isAdminOnlyEmail(user.email)){
   if(request.headers.get('X-Housee-App')!=='admin'){
    return Response.json({adminRedirect:true},{headers:{'Cache-Control':'no-store'}});
   }
   if(action){
    const name=typeof action==='object'&&'action' in action?action.action:null;
    const adminActions=new Set(['adminPlayerHistory','restrictPlayer','wallet','event','updateEvent','deleteEvent','pauseEvent','resumeEvent','stopEvent','profile']);
    if(!admin||typeof name!=='string'||!adminActions.has(name)){
     return Response.json({error:'Use this account for administration only.'},{status:403});
    }
   }
  }
  if(action && typeof action==='object' && 'action' in action && action.action==='adminPlayerHistory'){
   if(!admin)return Response.json({error:'Admin access is required.'},{status:403});
   const playerId=String('playerId' in action ? action.playerId ?? '' : '').trim();
   if(!playerId)return Response.json({error:'Choose a player.'},{status:400});
   const rows=await db.prepare("SELECT r.data FROM game_round_members m JOIN game_rounds r ON r.id=m.round_id WHERE m.player_id=? AND r.status='finished' ORDER BY COALESCE(r.ended,r.created) ASC,r.id ASC").bind(playerId).all<{data:string}>();
   return Response.json({history:(rows.results||[]).map(row=>storedMatchEntry(JSON.parse(row.data) as Round,playerId))},{headers:{'Cache-Control':'no-store'}});
  }
  const legacyUser=(env as unknown as {TRUST_SITES_IDENTITY_HEADERS?:string}).TRUST_SITES_IDENTITY_HEADERS==='false'?null:await getChatGPTUser();
  const eventJoin=action?.action==='join'&&action.mode==='event';
  const run=async()=>{
  for(let attempt=0;attempt<(eventJoin?24:8);attempt++){
   const existingLink=await db.prepare('SELECT player_id FROM game_auth_links WHERE social_id=?').bind(user.userId).first<{player_id:string}>();
   const legacyId=existingLink?.player_id||legacyUser?.userId;
   const loaded=await loadGameState(db,user.userId,{admin,action,roomCode,legacyId,search,compact,scope});
   const state=loaded.state;
   let uid=state.authLinks?.[user.userId]||user.userId;
   if(uid===user.userId&&user.provider==='google'&&user.emailVerified&&legacyUser&&legacyUser.email.trim().toLowerCase()===user.email.trim().toLowerCase())uid=linkLegacyPlayer(state,user.userId,legacyUser.userId);
   const player=state.players[uid];
   const verifiedEmail=user.emailVerified?user.email.trim().toLowerCase():'';
   const verifiedPhone=user.phone?.trim()||'';
   if(player&&verifiedEmail)player.email=verifiedEmail;
   if(player&&verifiedPhone)player.phone=verifiedPhone;
   if(action){try{let avatarWins:number|undefined;if(action.action==='profile'&&(avatarNeedsWinCheck(action.avatar)||avatarTitleNeedsWinCheck(action.title))){const row=await db.prepare("SELECT COUNT(*) AS wins FROM game_round_members m JOIN game_rounds r ON r.id=m.round_id WHERE m.player_id=? AND r.status='finished' AND (CASE WHEN json_array_length(json_extract(r.data,'$.winners'))>0 THEN EXISTS(SELECT 1 FROM json_each(r.data,'$.winners') w WHERE json_extract(w.value,'$.id')=m.player_id) ELSE json_extract(r.data,'$.winner.id')=m.player_id END)").bind(uid).first<{wins:number}>();avatarWins=row?.wins||0;}apply(state,uid,action,admin,Date.now(),avatarWins);}catch(error){return Response.json({error:error instanceof Error?error.message:'Invalid game action.'},{status:400,headers:{'Cache-Control':'no-store'}});}if(state.players[uid]){if(verifiedEmail)state.players[uid].email=verifiedEmail;if(verifiedPhone)state.players[uid].phone=verifiedPhone;}}
   else if(player&&Date.now()-player.seen>=PRESENCE_WRITE_INTERVAL_MS)recordActivity(state,uid,Date.now());
   const response=gameView(loaded,uid,admin,roomCode);
   const saved=await saveGameState(db,loaded);
   if(saved===null){
    if(eventJoin)await new Promise(resolve=>setTimeout(resolve,Math.random()*Math.min(150,10*(attempt+1))));
    continue;
   }
   try{await attachPublicPlayerIds(db,[...(response.player?[response.player]:[]),...(admin?response.stats?.players||[]:[])]);}catch(error){console.warn('Player-facing ID lookup failed',String(error));}
   if(admin&&response.stats?.players){try{const counts=await lifetimeMatchCounts(db,response.stats.players.map(p=>p.id));for(const p of response.stats.players)Object.assign(p,{lifetimeMatchesPlayed:counts.get(p.id)?.total??0});}catch{console.warn('Lifetime player match counts unavailable');}}
   return Response.json({...response,...(!admin?{history:undefined}:{}),...(compact?{compact:true,weeklyChallenges:undefined}:{}),requestReceivedAt},{headers:{'Cache-Control':'no-store'}});
  }
  return Response.json({error:'The game is busy. Please retry.'},{status:409});
  };
  return await (eventJoin?serializeEventJoin(run):run());
 }catch(error){return Response.json({error:error instanceof RequestInputError?error.message:'Game service is temporarily unavailable. Please retry.'},{status:error instanceof RequestInputError?error.status:503,headers:{'Cache-Control':'no-store'}});}
}

export const GET=handle;
export const POST=handle;
