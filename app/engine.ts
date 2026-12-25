import {avatarAllowed,avatarTitleAllowed,avatarTitleName} from './avatar-config';
export type Ticket={id:string; cells:(number|null)[][]; marks:number[]; powers:number[]; disqualified:boolean; disqualificationReason?:string; claimCalled?:number[]; claimAt?:number};
export type CoinEntry={id:string;at:number;amount:number;balance:number;reason:string;roundId?:string};
export type RoomReadiness='ready'|'wait';
export type RoomSignal={seq:number;type:'ready'|'wait'|'start-request'|'all-ready'|'removed';from:string;name:string;at:number;target?:string};
export type RoomRemoval={roundId:string;at:number;hostName:string;refund:number};
export type Player={publicId?:string;lastRoomRemoval?:RoomRemoval;id:string; restrictedAt?:number; joinedAt?:number; name:string; avatar:string; coins:number; playerXp:number; lifetimeXp?:number; giftPoints:number; seen:number; referral:string; referredBy?:string; email?:string; phone?:string; mobileNumber?:string; weeklyXp?:number; xpWeek?:string; activity?:Record<string,{online:number;play:number}>; streak?:number; lastStreakDay?:string; lastSpinDay?:string; lastSpinReward?:number; lastSpinPrize?:string; lastEventPassSpinWeek?:string; eventPasses?:number; xpPassAwards?:number; lastDailyClaimDay?:string; lastDailyClaimPrize?:string; dailyClaims?:Record<string,string>; verifiedAdsToday?:number; challengeWeek?:string; challengeClaims?:string[]; weeklyPassClaims?:{id:string;title:string;passes:number;at:number}[]; unlockedTitles?:string[]; selectedTitle?:string; coinHistory?:CoinEntry[]};
export type Round={claimHold?:{id:string;at:number;expires:number};eventMinPlayers?:number;eventMaxPlayers?:number;eventCountdownSeconds?:number;cancelledAt?:number;eventPassRefunds?:number;roomReady?:Record<string,RoomReadiness>;roomSignals?:RoomSignal[];roomSignalSeq?:number;roomRemoved?:Record<string,RoomRemoval>;roomLastStartRequest?:number;id:string; mode:string; price:number; prizeCoins?:number; limit:number; host:string; created:number; starts:number; status:string; order:number[]; members:Record<string,Ticket[]>; passMembers?:string[]; winner?:RoundWinner; winners?:RoundWinner[]; ended?:number; returned:string[]; eventId?:string; nearWinNotices?:{id:string;remaining:number}[]; progressNotice?:{id:string;name:string;cleared:number;at:number}; xpPolicy?:'finish-with-opponent'; xpSettled?:boolean;xpEarned?:Record<string,number>};
export type RoundWinner={id:string;name:string;avatar:string;title?:string;ticket:Ticket;payout:number;ticketNumber?:number};
export type Event={id:string;name:string;start:number;end:number;price:number;prizeCoins?:number;mode:'normal'|'power';maxTickets:number;posterUrl?:string;description?:string;minPlayers?:number;maxPlayers?:number;countdownSeconds?:number;breakSeconds?:number;roundLimit?:number;pausedAt?:number;stoppedAt?:number};
export type WalletAudit={id:string;at:number;adminId:string;playerId:string;wallet:'coins'|'giftPoints';amount:number;reason:string};
export type State={eventProgress?:Record<string,{completed:number;lastEnded:number}>;players:Record<string,Player>;rounds:Round[];events:Event[];walletAudit:WalletAudit[];authLinks?:Record<string,string>;weeklyRoundHistory?:{id:string;playerId:string;week:string;mode:string;isPower:boolean;won:boolean}[]};
export const emptyState=():State=>({players:{},rounds:[],events:[],walletAudit:[],authLinks:{}});
export function linkLegacyPlayer(s:State,socialId:string,legacyId:string){
 s.authLinks??={};
 if(s.authLinks[socialId])return s.authLinks[socialId];
 if(s.players[legacyId]&&!Object.values(s.authLinks).includes(legacyId)){
  s.authLinks[socialId]=legacyId;
  return legacyId;
 }
 return socialId;
}
export function shuffle<T>(a:T[]):T[]{a=[...a];for(let i=a.length-1;i>0;i--){const b=new Uint32Array(1);crypto.getRandomValues(b);const j=b[0]%(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
export function makeTicket(existing:Set<string>=new Set()):Ticket{for(let attempt=0;attempt<10000;attempt++){const occupied=[0,1,2].map(()=>new Set(shuffle([0,1,2,3,4,5,6,7,8]).slice(0,5)));if(Array.from({length:9},(_,c)=>occupied.some(r=>r.has(c))).some(x=>!x))continue;const cells:(number|null)[][]=Array.from({length:3},()=>Array(9).fill(null));for(let c=0;c<9;c++){const rows=[0,1,2].filter(r=>occupied[r].has(c));const nums=shuffle(Array.from({length:10},(_,i)=>c*10+i+1)).slice(0,rows.length).sort((a,b)=>a-b);rows.forEach((r,i)=>cells[r][c]=nums[i]);}const key=JSON.stringify(cells);if(existing.has(key))continue;existing.add(key);return{id:crypto.randomUUID(),cells,marks:[],powers:[],disqualified:false};}throw Error('Please try creating tickets again.');}
export function startRound(round:Round) {
 if(round.status!=='waiting'||Object.keys(round.members).length<(round.eventMinPlayers||2))return false;
 const ticketCounts = new Map<number, number>();
 for (const tickets of Object.values(round.members)) {
  for (const ticket of tickets) {
   const numbers = new Set(ticket.cells.flat());
   for (const number of numbers) {
    if (number === null) continue;
    ticketCounts.set(number, (ticketCounts.get(number) ?? 0) + 1);
   }
  }
 }

 // Keep the existing shuffle within each group so concurrent requests agree on the order.
 const shared: number[] = [];
 const unique: number[] = [];
 const unused: number[] = [];
 const numbers = new Set([...round.order, ...Array.from({ length: 90 }, (_, index) => index + 1)]);
 for (const number of numbers) {
  if (!Number.isInteger(number) || number < 1 || number > 90) continue;
  const count = ticketCounts.get(number) ?? 0;
  if (count >= 2) shared.push(number);
  else if (count === 1) unique.push(number);
  else unused.push(number);
 }
 round.order = [...shared, ...unique, ...unused];
 round.status='playing';
 return true;
}
export function claimPaused(r:Round,now=Date.now()){return r.status!=='finished'&&!!r.claimHold&&now<r.claimHold.expires;}
export function releaseClaimHold(r:Round,id:string,now=Date.now()){
 const hold=r.claimHold;
 if(!hold||hold.id!==id)return;
 if(r.status==='playing')r.starts+=Math.max(0,now-hold.at);
 delete r.claimHold;
}
export function called(r:Round,now=Date.now()){if(r.status==='waiting'||r.cancelledAt)return[];const end=r.ended??(claimPaused(r,now)?r.claimHold!.at:now);return r.order.slice(0,Math.max(0,Math.floor((end-r.starts)/4500)));}
function validMarkedCount(t:Ticket,calledSet:Set<number>){return t.cells.flat().filter((n):n is number=>n!==null&&t.marks.includes(n)&&(calledSet.has(n)||t.powers.includes(n))).length;}
export function recordNearWinMilestone(r:Round,uid:string,now=Date.now()){if(r.status!=='playing')return;const calledSet=new Set(called(r,now));const remaining=Math.min(...(r.members[uid]||[]).filter(t=>!t.disqualified).map(t=>15-validMarkedCount(t,calledSet)).filter(left=>left>=1&&left<=3));if(!Number.isFinite(remaining))return;r.nearWinNotices??=[];if(r.nearWinNotices.some(notice=>notice.id===uid&&notice.remaining===remaining))return;r.nearWinNotices.push({id:uid,remaining});}
export function recordProgressNotice(r:Round,uid:string,name:string,before:number,now=Date.now()){if(r.status!=='playing')return;const calledSet=new Set(called(r,now));const cleared=Math.max(0,...(r.members[uid]||[]).filter(t=>!t.disqualified).map(t=>validMarkedCount(t,calledSet)));if(cleared<=before||cleared<1)return;const stage=(n:number)=>n>=14?3:n>=13?2:n>=12?1:0;if(r.progressNotice&&stage(r.progressNotice.cleared)>stage(cleared))return;r.progressNotice={id:uid,name,cleared,at:now};}
export function playerClearedCount(r:Round,uid:string,now=Date.now()){const calledSet=new Set(called(r,now));return Math.max(0,...(r.members[uid]||[]).filter(t=>!t.disqualified).map(t=>validMarkedCount(t,calledSet)));}
export function nearWinAlerts(s:State,r:Round,uid:string){if(r.status!=='playing')return[];const notices=(r.nearWinNotices||[]).filter(notice=>notice.id!==uid);if(!notices.length)return[];const best=Math.min(...notices.map(notice=>notice.remaining));const latest=notices.findLast(notice=>notice.remaining===best)!;return[{id:latest.id,name:s.players[latest.id]?.name||'Player',remaining:latest.remaining}];}
export function callProgress(starts:number,shownCount:number,now:number,callLimit=90){if(shownCount>=callLimit)return 100;return Math.min(100,Math.max(0,(now-starts-shownCount*4500)/4500*100));}
export function recordCoin(p:Player,amount:number,reason:string,now=Date.now(),roundId?:string){if(!amount)return;p.joinedAt??=p.coinHistory?.find(entry=>entry.reason==='Welcome bonus')?.at;p.coins+=amount;p.coinHistory??=[];p.coinHistory.unshift({id:crypto.randomUUID(),at:now,amount,balance:p.coins,reason,roundId});p.coinHistory=p.coinHistory.slice(0,200);}
export function finishRound(s:State,r:Round,now=Date.now()){
 if(r.xpSettled)return;
 r.status='finished';
 r.ended=now;
 if(r.eventId&&s.eventProgress?.[r.eventId]){const progress=s.eventProgress[r.eventId];progress.completed++;progress.lastEnded=Math.max(progress.lastEnded,now);}
 if(r.xpPolicy!=='finish-with-opponent')return;
 r.xpSettled=true;
 r.xpEarned={};
 const hasOpponent=Object.keys(r.members).length>=2;
 const payouts=new Map<string,number>();
 for(const winner of r.winners?.length?r.winners:r.winner?[r.winner]:[]){
  payouts.set(winner.id,(payouts.get(winner.id)||0)+winner.payout);
 }
 for(const [id,tickets] of Object.entries(r.members)){
  const player=s.players[id];
  if(!player)continue;
  const entry=player.coinHistory?.find(x=>x.roundId===r.id&&x.reason==='Ticket entry');
  if(entry&&!payouts.has(id))entry.reason='Round loss';
  r.xpEarned[id]=0;
  if(!hasOpponent||tickets.every(t=>t.disqualified))continue;
  normalizePlayer(player,now);
  const passCount=(r.passMembers||[]).filter(member=>member===id).length;
  const spent=r.mode==='event'?0:r.price*Math.max(0,tickets.length-passCount);
  // The payout already includes coins from the same round pool.
  const xp=Math.max(spent,payouts.get(id)||0);
  r.xpEarned[id]=xp;
  player.playerXp+=xp;
  player.lifetimeXp=(player.lifetimeXp||0)+xp;
  player.weeklyXp=(player.weeklyXp||0)+xp;
  awardXpPasses(player);
 }
}
export function advanceWaitingRound(r:Round,now=Date.now()){
 if(r.status!=='waiting')return;
 if(Object.keys(r.members).length<(r.eventMinPlayers||2)){r.starts=0;return;}
 if(!r.mode.startsWith('room')&&!r.starts)r.starts=now+(r.eventCountdownSeconds||30)*1000;
 if(r.starts>0&&r.starts<=now)startRound(r);
}
export function cancelWaitingEventRound(s:State,r:Round,now=Date.now()){
 if(r.mode!=='event'||r.status!=='waiting')return;
 for(const id of Object.keys(r.members)){const p=s.players[id];if(!p)return;}
 for(const id of Object.keys(r.members)){const p=s.players[id];const passes=(r.passMembers||[]).filter(member=>member===id).length;p.eventPasses=(p.eventPasses||0)+passes;r.eventPassRefunds=(r.eventPassRefunds||0)+passes;}
 r.status='finished';r.cancelledAt=now;r.ended=now;r.starts=0;r.xpSettled=true;r.xpEarned={};
}
export function tick(s:State,now=Date.now()){for(const r of s.rounds){if(r.mode==='event'&&r.status==='waiting'){const event=s.events.find(e=>e.id===r.eventId);if(!event||event.end<=now||event.pausedAt||event.stoppedAt){cancelWaitingEventRound(s,r,now);continue;}}advanceWaitingRound(r,now);if(r.status==='playing'&&(!r.claimHold||r.claimHold.expires<=now)&&r.starts+r.order.length*4500+15000<=now)finishRound(s,r,now);}}
export function activeEvent(s:State,now=Date.now()){return s.events.find(e=>e.start<=now&&((e.end>now&&!e.stoppedAt&&(!e.roundLimit||(s.eventProgress?.[e.id]?.completed||0)<e.roundLimit))||!!e.stoppedAt&&s.rounds.some(r=>r.eventId===e.id&&r.status==='playing')));}

const dayKey=(now:number)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
const spinPrizes=[{key:'5-coins',coins:5},{key:'5-xp',xp:5},{key:'10-coins',coins:10},{key:'10-xp',xp:10},{key:'50-coins',coins:50},{key:'50-xp',xp:50},{key:'100-coins',coins:100},{key:'100-xp',xp:100},{key:'event-pass',passes:1},{key:'no-reward'}];
export function calendarPrize(now=Date.now()){const day=Math.floor(Date.parse(dayKey(now)+'T00:00:00Z')/86400000);return day%2===0?'10-coins':'10-xp';}
export const weekKey=(now:number)=>{const d=new Date(now+19800000);const day=(d.getUTCDay()+6)%7;return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-day)).toISOString().slice(0,10);};
export const weeklyChallengeDefinitions=[
 {id:'three-rounds',title:'Play 3 rounds',target:3,coins:30,passes:0,unlock:'Table Regular'},
 {id:'ten-rounds',title:'Play 10 rounds',target:10,coins:50,passes:0,unlock:''},
 {id:'twenty-rounds',title:'Play 20 rounds',target:20,coins:100,passes:0,unlock:''},
 {id:'three-wins',title:'Win 3 rounds',target:3,coins:50,passes:0,unlock:''},
 {id:'room-round',title:'Play 1 private room round',target:1,coins:20,passes:0,unlock:'Room Explorer'},
 {id:'five-room-rounds',title:'Play 5 private room rounds',target:5,coins:50,passes:0,unlock:''},
 {id:'power-round',title:'Play 1 power round',target:1,coins:20,passes:0,unlock:'Power Player'},
 {id:'five-power-rounds',title:'Play 5 power rounds',target:5,coins:50,passes:0,unlock:''},
 {id:'xp-250',title:'Earn 250 XP',target:250,coins:0,passes:1,unlock:''},
 {id:'xp-500',title:'Earn 500 XP',target:500,coins:0,passes:2,unlock:''},
 {id:'seven-daily-rewards',title:'Claim 7 daily rewards',target:7,coins:100,passes:0,unlock:''},
] as const;
const weeklyMilestoneDefinitions=[
 {id:'milestone-five',title:'Complete 5 challenges',target:5,coins:50,passes:0,unlock:''},
 {id:'milestone-eight',title:'Complete 8 challenges',target:8,coins:0,passes:1,unlock:''},
 {id:'milestone-all',title:'Complete all challenges',target:weeklyChallengeDefinitions.length,coins:0,passes:2,unlock:''},
] as const;
export function weeklyChallenges(s:State,uid:string,now=Date.now()){
 const player=s.players[uid],week=weekKey(now);
 const rounds=s.rounds.filter(r=>r.status==='finished'&&!r.cancelledAt&&!!r.ended&&weekKey(r.ended)===week&&!!r.members[uid]&&Object.keys(r.members).length>=2);
 const loadedIds=new Set(s.rounds.map(round=>round.id));
 const older=(s.weeklyRoundHistory||[]).filter(round=>round.playerId===uid&&round.week===week&&!loadedIds.has(round.id));
 const count=rounds.length+older.length;
 const rooms=rounds.filter(r=>r.mode.startsWith('room')).length+older.filter(r=>r.mode.startsWith('room')).length;
 const powers=rounds.filter(r=>r.mode==='power'||r.mode==='room-power'||r.mode==='event'&&s.events.find(e=>e.id===r.eventId)?.mode==='power').length+older.filter(r=>r.isPower).length;
 const wins=rounds.filter(r=>r.winners?.length?r.winners.some(w=>w.id===uid):r.winner?.id===uid).length+older.filter(r=>r.won).length;
 const xp=player?.xpWeek===week?player.weeklyXp||0:0;
 const days=Object.keys(player?.dailyClaims||{}).filter(day=>weekKey(Date.parse(day+'T00:00:00+05:30'))===week).length;
 const progress:Record<string,number>={'three-rounds':count,'ten-rounds':count,'twenty-rounds':count,'three-wins':wins,'room-round':rooms,'five-room-rounds':rooms,'power-round':powers,'five-power-rounds':powers,'xp-250':xp,'xp-500':xp,'seven-daily-rewards':days};
 const claimed=(id:string)=>player?.challengeWeek===week&&!!player.challengeClaims?.includes(id);
 const challenges=weeklyChallengeDefinitions.map(challenge=>({...challenge,progress:claimed(challenge.id)?challenge.target:Math.min(challenge.target,progress[challenge.id]),claimed:claimed(challenge.id),milestone:false}));
 const completed=challenges.filter(challenge=>challenge.progress>=challenge.target).length;
 return [...challenges,...weeklyMilestoneDefinitions.map(challenge=>({...challenge,progress:claimed(challenge.id)?challenge.target:Math.min(challenge.target,completed),claimed:claimed(challenge.id),milestone:true}))];
}
export function normalizePlayer(p:Player,now=Date.now()){if(!Number.isFinite(p.playerXp))p.playerXp=0;if(!Number.isFinite(p.lifetimeXp))p.lifetimeXp=Math.max(0,p.playerXp||0);if(!Number.isFinite(p.giftPoints))p.giftPoints=0;if(p.xpWeek!==weekKey(now)){if(p.xpWeek)p.playerXp=0;p.xpWeek=weekKey(now);p.weeklyXp=0;p.xpPassAwards=0;}if(p.challengeWeek!==weekKey(now)){p.challengeWeek=weekKey(now);p.challengeClaims=[];}p.unlockedTitles??=[];p.activity??={};p.streak??=0;p.dailyClaims??={};if(p.lastDailyClaimDay&&p.lastDailyClaimPrize)p.dailyClaims[p.lastDailyClaimDay]??=p.lastDailyClaimPrize;awardXpPasses(p);}
export function awardXpPasses(p:Player){const earned=Math.floor(Math.max(0,p.playerXp||0)/100);const credited=p.xpPassAwards||0;if(earned>credited)p.eventPasses=(p.eventPasses||0)+earned-credited;p.xpPassAwards=Math.max(credited,earned);}
export function recordActivity(s:State,uid:string,now=Date.now()){const p=s.players[uid];if(!p)return;normalizePlayer(p,now);const elapsed=Math.max(0,Math.min(15000,now-p.seen));const key=dayKey(now);const bucket=p.activity![key]??={online:0,play:0};bucket.online+=elapsed;if(s.rounds.some(r=>r.members[uid]&&r.status==='playing'&&!r.returned.includes(uid)))bucket.play+=elapsed;p.activity![key]=bucket;const cutoff=dayKey(now-8*86400000);for(const date of Object.keys(p.activity!))if(date<cutoff)delete p.activity![date];p.seen=now;}
export function eventEligibility(p:Player,now=Date.now()){const activity=p.activity||{};const today=activity[dayKey(now)]?.play||0;const cutoff=dayKey(now-7*86400000);const weekly=Object.entries(activity).filter(([date])=>date>cutoff&&date<=dayKey(now)).reduce((sum,[,value])=>sum+value.online,0);return{todayPlay:today,weekOnline:weekly,eligible:today>=7200000||weekly>=36000000};}
function grantDailyStreak(p:Player,now:number){const today=dayKey(now),yesterday=dayKey(now-86400000);if(p.lastStreakDay===today)return;p.streak=p.lastStreakDay===yesterday?(p.streak||0)+1:1;p.lastStreakDay=today;recordCoin(p,Math.min(50,5*p.streak),'Daily streak',now);}
export function validClaimMarks(ticket:Ticket,marks:unknown[]){
 const allowed=new Set(ticket.cells.flat());
 return marks.length<=15&&marks.every(n=>typeof n==='number'&&Number.isInteger(n)&&allowed.has(n));
}

export function validClaim(t:Ticket,nums:number[]){const values=t.cells.flat().filter((n):n is number=>n!==null);return !t.disqualified&&values.every(n=>t.marks.includes(n)&&(nums.includes(n)||t.powers.includes(n)));}
function completionCallIndex(t:Ticket,order:number[],calledCount:number){
 if(t.disqualified)return -1;
 let last=0;
 for(const n of t.cells.flat()){
  if(n===null||t.powers.includes(n))continue;
  const index=order.indexOf(n)+1;
  if(index<1||index>calledCount)return -1;
  last=Math.max(last,index);
 }
 return last;
}
function settleSameCallWinners(s:State,r:Round,claimed:Ticket,claimantId:string,now:number){
 const calledCount=called(r,now).length;
 const winningIndex=completionCallIndex(claimed,r.order,calledCount);
 if(winningIndex<0)throw Error('This ticket is not complete yet.');
 const tied=Object.entries(r.members).flatMap(([id,tickets])=>tickets.filter(t=>completionCallIndex(t,r.order,calledCount)===winningIndex).map(ticket=>({id,ticket}))).sort((a,b)=>Number(b.id===claimantId&&b.ticket.id===claimed.id)-Number(a.id===claimantId&&a.ticket.id===claimed.id)||a.ticket.id.localeCompare(b.ticket.id));
 const pool=r.mode==='event'&&r.prizeCoins!==undefined?r.prizeCoins:Object.values(r.members).flat().length*r.price;
 r.winners=tied.map(({id,ticket},index)=>{
  const player=s.players[id];
  const payout=Math.floor(pool/tied.length)+(index<pool%tied.length?1:0);
  const numbers=ticket.cells.flat().filter((n):n is number=>n!==null);
  ticket.marks=[...numbers];
  if(payout&&player)recordCoin(player,payout,'Shared round win',now,r.id);
  return{id,name:player?.name||'Player',avatar:player?.avatar||'🌟',title:avatarTitleName(player?.avatar,player?.selectedTitle),ticket:structuredClone(ticket),payout};
 });
 r.winner=r.winners[0];
 finishRound(s,r,now);
}
export function allRoomPlayersReady(r:Round){const ids=Object.keys(r.members);return ids.length>=2&&ids.every(id=>r.roomReady?.[id]==='ready');}
export function visibleRoomSignals(r:Round,uid:string,admin=false){return (r.roomSignals||[]).filter(n=>admin||((n.type==='ready'||n.type==='wait')?r.host===uid:n.type==='removed'?(r.host===uid||n.target===uid):true));}
function addRoomSignal(r:Round,type:RoomSignal['type'],from:string,name:string,at:number,target?:string){
 r.roomSignalSeq=(r.roomSignalSeq||0)+1;
 r.roomSignals=[...(r.roomSignals||[]),{seq:r.roomSignalSeq,type,from,name,at,target}].slice(-40);
}
function announceAllReady(r:Round,wasReady:boolean,now:number){if(!wasReady&&allRoomPlayersReady(r))addRoomSignal(r,'all-ready',r.host,'Room',now);}
function requireWaitingRoom(r:Round,now:number){if(!r.mode.startsWith('room')||r.status!=='waiting'||(r.starts&&r.starts<=now))throw Error('This action is available only before a private room starts.');}
export function apply(s:State,uid:string,a:Record<string,unknown> & {action:string},admin=false,receivedAt=Date.now(),profileWins?:number){const now=receivedAt;tick(s,now);if(!Array.isArray(s.walletAudit))s.walletAudit=[];let p=s.players[uid];
if(a.action==='restrictPlayer'){
 if(!admin)throw Error('Admin access is required.');
 const target=s.players[String(a.playerId||'')];
 if(!target||target.id===uid)throw Error('Select another player profile.');
 target.restrictedAt??=now;
 return;
}
if(p?.restrictedAt&&a.action!=='return'&&a.action!=='leave')throw Error('This profile has been permanently restricted from playing.');
if(p)normalizePlayer(p,now);if(a.action==='profile'){const name=String(a.name||'').trim().slice(0,30);if(!name)throw Error('Enter your player name.');if(!p){const referralCode=String(a.referralCode||'').trim().toUpperCase();const inviter=referralCode?Object.values(s.players).find(x=>x.id!==uid&&x.referral===referralCode):undefined;s.players[uid]=p={id:uid,joinedAt:now,name,avatar:'mh2:0',coins:0,playerXp:0,giftPoints:0,seen:now,referral:crypto.randomUUID().replaceAll('-','').slice(0,16).toUpperCase(),referredBy:inviter?.id};if(inviter){if(!Number.isFinite(inviter.playerXp))inviter.playerXp=0;if(!Number.isFinite(inviter.giftPoints))inviter.giftPoints=0;recordCoin(inviter,500,'Referral bonus',now);}recordCoin(p,500,'Welcome bonus',now);if(inviter)recordCoin(p,500,'Referral bonus',now);}const wins=profileWins??s.rounds.filter(r=>r.status==='finished'&&(r.winners?.length?r.winners.some(w=>w.id===uid):r.winner?.id===uid)).length;if(a.avatar!==undefined&&a.avatar!==p.avatar&&!avatarAllowed(a.avatar,{xp:p.lifetimeXp??p.playerXp??0,wins}))throw Error('Choose an available avatar or unlock its rewards first.');const mobile=a.mobileNumber===undefined?undefined:String(a.mobileNumber||'').trim().replace(/\s|-/g,'');if(mobile!==undefined&&mobile&&!/^[6-9][0-9]{9}$/.test(mobile))throw Error('Enter a valid 10-digit Indian mobile number.');const title=a.title===undefined?undefined:String(a.title||'');if(title&&!avatarTitleAllowed(title,{xp:p.lifetimeXp??p.playerXp??0,wins})&&!p.unlockedTitles?.includes(title))throw Error('Unlock this character title before equipping it.');p.name=name;if(typeof a.avatar==='string'&&avatarAllowed(a.avatar,{xp:p.lifetimeXp??p.playerXp??0,wins}))p.avatar=a.avatar;if(mobile!==undefined)p.mobileNumber=mobile;if(title!==undefined)p.selectedTitle=title;else if(!p.selectedTitle)p.selectedTitle=avatarTitleName(p.avatar);return;}if(!p)throw Error('Create your player profile first.');recordActivity(s,uid,now);
if(a.action==='upi')throw Error('UPI IDs are no longer collected. Events award virtual Game Coins only.');
if(a.action==='mobile'){const mobile=String(a.mobileNumber||'').trim().replace(/\s|-/g,'');if(mobile&&!/^[6-9][0-9]{9}$/.test(mobile))throw Error('Enter a valid 10-digit Indian mobile number.');p.mobileNumber=mobile;return;}
if(a.action==='wallet'){if(!admin)throw Error('Admin access is required.');const target=s.players[String(a.playerId||'')];const wallet=a.wallet==='giftPoints'?'giftPoints':'coins';const amount=Number(a.amount);const reason=String(a.reason||'').trim().slice(0,120);if(!target||!Number.isInteger(amount)||amount===0||Math.abs(amount)>100000||!reason)throw Error('Choose a player, whole-number amount, and reason.');if(!Number.isFinite(target.giftPoints))target.giftPoints=0;if(!Number.isFinite(target.playerXp))target.playerXp=0;if(target[wallet]+amount<0)throw Error('Wallet balance cannot be negative.');if(wallet==='coins')recordCoin(target,amount,'Admin adjustment: '+reason,now);else target.giftPoints+=amount;s.walletAudit.unshift({id:crypto.randomUUID(),at:now,adminId:uid,playerId:target.id,wallet,amount,reason});s.walletAudit=s.walletAudit.slice(0,500);return;}
if(a.action==='spin'){if(p.lastSpinDay===dayKey(now))throw Error('Your daily spin is already used. Come back tomorrow.');const priorPassThisWeek=p.lastSpinPrize==='event-pass'&&!!p.lastSpinDay&&weekKey(Date.parse(`${p.lastSpinDay}T00:00:00+05:30`))===weekKey(now);const eligiblePrizes=p.lastEventPassSpinWeek===weekKey(now)||priorPassThisWeek?spinPrizes.filter(prize=>prize.key!=='event-pass'):spinPrizes;const random=new Uint32Array(1);crypto.getRandomValues(random);const prize=eligiblePrizes[random[0]%eligiblePrizes.length];recordCoin(p,prize.coins||0,'Daily spin',now);p.playerXp+=prize.xp||0;p.lifetimeXp=(p.lifetimeXp||0)+(prize.xp||0);p.weeklyXp=(p.weeklyXp||0)+(prize.xp||0);awardXpPasses(p);p.eventPasses=(p.eventPasses||0)+(prize.passes||0);if(prize.key==='event-pass')p.lastEventPassSpinWeek=weekKey(now);p.lastSpinDay=dayKey(now);p.lastSpinPrize=prize.key;p.lastSpinReward=prize.coins||0;return;}
if(a.action==='redeemPass'){
  const quantity=a.quantity??1;
  if(typeof quantity!=='number'||!Number.isSafeInteger(quantity)||quantity<1||quantity>Math.floor(Number.MAX_SAFE_INTEGER/100))throw Error('Choose a valid number of Event Passes.');
  const cost=quantity*100;
  if(p.coins<cost)throw Error('Not enough Game Coins for the selected Event Passes.');
  recordCoin(p,-cost,'Redeemed '+quantity+' Event '+(quantity===1?'Pass':'Passes'),now);
  p.eventPasses=(p.eventPasses||0)+quantity;
  return;
 }
 if(a.action==='dailyClaim'){const today=dayKey(now);if(p.dailyClaims?.[today]||p.lastDailyClaimDay===today)throw Error('Today’s calendar reward has already been claimed.');const prize=calendarPrize(now);if(prize==='10-coins')recordCoin(p,10,'Daily calendar task',now);else{p.playerXp+=10;p.lifetimeXp=(p.lifetimeXp||0)+10;p.weeklyXp=(p.weeklyXp||0)+10;awardXpPasses(p);}p.lastDailyClaimDay=today;p.lastDailyClaimPrize=prize;p.dailyClaims??={};p.dailyClaims[today]=prize;return;}
if(a.action==='claimWeeklyChallenge'){const challenge=weeklyChallenges(s,uid,now).find(item=>item.id===a.challengeId);if(!challenge)throw Error('Unknown weekly challenge.');if(challenge.claimed)throw Error('This weekly reward is already claimed.');if(challenge.progress<challenge.target)throw Error('Complete the challenge before claiming.');p.challengeWeek=weekKey(now);p.challengeClaims??=[];p.challengeClaims.push(challenge.id);recordCoin(p,challenge.coins,'Weekly task: '+challenge.title,now);p.eventPasses=(p.eventPasses||0)+challenge.passes;if(challenge.passes){p.weeklyPassClaims??=[];p.weeklyPassClaims.unshift({id:crypto.randomUUID(),title:challenge.title,passes:challenge.passes,at:now});p.weeklyPassClaims=p.weeklyPassClaims.slice(0,200);}if(challenge.unlock){p.unlockedTitles??=[];if(!p.unlockedTitles.includes(challenge.unlock))p.unlockedTitles.push(challenge.unlock);p.selectedTitle??=challenge.unlock;}return;}
if(a.action==='equipTitle'){const title=String(a.title||'');if(title&&!p.unlockedTitles?.includes(title))throw Error('Earn this title before equipping it.');p.selectedTitle=title;return;}
if(a.action==='event'||a.action==='updateEvent'){if(!admin)throw Error('Admin access is required.');const existing=a.action==='updateEvent'?s.events.find(e=>e.id===a.id):undefined;if(a.action==='updateEvent'&&!existing)throw Error('Event not found.');if(existing&&existing.start<=now)throw Error('An event that has started cannot be edited.');const start=a.startNow===true?now:Number(a.start),end=Number(a.end),prizeCoins=Number(a.prizeCoins??a.price),maxTickets=Number(a.maxTickets),minPlayers=Number(a.minPlayers??2),maxPlayers=Number(a.maxPlayers??existing?.maxPlayers??100),countdownSeconds=Number(a.countdownSeconds??30),breakSeconds=Number(a.breakSeconds??0),roundLimit=Number(a.roundLimit??0);const mode=a.mode;const posterUrl=String(a.posterUrl||'').trim();if(posterUrl&&!/^\/api\/event-poster\?id=[0-9a-f-]{36}$/i.test(posterUrl)){try{const url=new URL(posterUrl);if(url.protocol!=='https:'||url.username||url.password||posterUrl.length>500)throw Error();}catch{throw Error('Choose or paste a valid poster image.');}}if(!String(a.name||'').trim()||!Number.isFinite(start)||!Number.isFinite(end)||start<now||end<=start||!Number.isInteger(prizeCoins)||prizeCoins<1||prizeCoins>10000||!Number.isInteger(maxTickets)||maxTickets<1||maxTickets>5||(mode!=='normal'&&mode!=='power'))throw Error('Enter a valid event name, time, mode, round prize, and maximum tickets (1–5).');if(![minPlayers,maxPlayers,countdownSeconds,breakSeconds,roundLimit].every(Number.isSafeInteger)||minPlayers<2||maxPlayers<minPlayers||countdownSeconds<10||countdownSeconds>180||breakSeconds<0||breakSeconds>600||roundLimit<0||roundLimit>1000)throw Error('Choose valid player limits, countdown, break and round limit.');if(s.events.some(e=>e.id!==existing?.id&&start<e.end&&end>e.start))throw Error('This time overlaps another event.');const updated:Event={id:existing?.id||crypto.randomUUID(),name:String(a.name).trim().slice(0,60),description:String(a.description||'').trim().slice(0,300),start,end,price:0,prizeCoins,mode,maxTickets,posterUrl:posterUrl||undefined,minPlayers,maxPlayers,countdownSeconds,breakSeconds,roundLimit};if(existing)Object.assign(existing,updated);else s.events.push(updated);return;}
if(a.action==='pauseEvent'||a.action==='resumeEvent'||a.action==='stopEvent'||a.action==='deleteEvent'){if(!admin)throw Error('Admin access is required.');const event=s.events.find(e=>e.id===a.id);if(!event)throw Error('Event not found.');if(a.action==='deleteEvent'&&event.start>now){s.events=s.events.filter(e=>e.id!==a.id);return;}if(event.end<=now||event.stoppedAt)throw Error('This event has ended.');if(a.action==='resumeEvent'){if(event.start>now)throw Error('Event has not started.');delete event.pausedAt;return;}if(a.action==='pauseEvent'){if(event.start>now)throw Error('Event has not started.');event.pausedAt=now;}else{event.stoppedAt=now;event.end=Math.min(event.end,now);delete event.pausedAt;}for(const r of s.rounds)if(r.eventId===event.id&&r.status==='waiting')cancelWaitingEventRound(s,r,now);return;}
if(a.action==='join'){const price=Number(a.price),count=Number(a.count);if(!Number.isInteger(count)||count<1||count>5)throw Error('Choose 1–5 tickets.');const event=activeEvent(s);let r=a.room?s.rounds.find(r=>r.id===String(a.room).toUpperCase()):undefined;if(a.room&&!r)throw Error('Room not found. Check the game ID.');const mode=String(r?.mode||a.mode);if(!['online','power','room','room-power','event'].includes(mode))throw Error('Choose a game mode.');const current=s.rounds.find(x=>x.members[uid]&&!x.returned.includes(uid)&&x.status!=='finished');if(r?.members[uid]&&!r.returned.includes(uid))return;if(current){if(!a.room&&current.mode===mode)return;throw Error('You are already in another round. Return to that round before joining this room.');}if(mode!=='event'&&![5,10,20,50].includes(price)&&!r)throw Error('Choose a valid ticket price.');if(event&&mode!=='event')throw Error('An event is live. New normal and room rounds are paused until it ends.');if(mode==='event'&&!event)throw Error('There is no live event right now.');if(mode==='event'&&event?.stoppedAt)throw Error('The event is ending after the current round.');if(mode==='event'&&event?.pausedAt)throw Error('This event is paused. Please wait for the host to resume.');if(mode==='event'&&event&&s.eventProgress?.[event.id]?.lastEnded&&now<s.eventProgress[event.id].lastEnded+(event.breakSeconds||0)*1000)throw Error('The next event round opens after the scheduled break. Please try again shortly.');if(mode==='event'&&(p.eventPasses||0)<count)throw Error('You need one Event Pass for each event ticket.');if(mode==='event'&&s.rounds.some(x=>x.eventId===event!.id&&x.status!=='finished'&&x.status!=='waiting'))throw Error('The current event round is still playing. Join after it finishes.');if(!r&&!mode.startsWith('room'))r=s.rounds.find(x=>x.mode===mode&&(mode==='event'||x.price===price)&&x.status==='waiting'&&(!x.starts||x.starts>now)&&Object.keys(x.members).length<(mode==='event'?(x.eventMaxPlayers||event!.maxPlayers||100):100)&&x.eventId===(mode==='event'?event!.id:undefined));if(mode==='event'&&r&&Object.keys(r.members).length>=(event!.maxPlayers||100))throw Error('This event round is full. Please wait for the next round.');if(!r&&mode==='event'&&s.rounds.some(x=>x.eventId===event!.id&&x.status==='waiting'))throw Error('The current event round is full. Please wait for the next round.');if(r&&mode==='event'&&r.prizeCoins===undefined){r.prizeCoins=event!.prizeCoins??event!.price;r.price=0;}if(!r){r={id:crypto.randomUUID().replaceAll('-','').slice(0,16).toUpperCase(),mode,price:mode==='event'?0:price,prizeCoins:mode==='event'?event!.prizeCoins??event!.price:undefined,limit:mode==='event'?event!.maxTickets||5:Math.max(1,Math.min(5,Number(a.limit)||5)),host:uid,created:now,starts:0,status:'waiting',order:shuffle(Array.from({length:90},(_,i)=>i+1)),members:{},passMembers:[],returned:[],eventId:mode==='event'?event!.id:undefined,eventMinPlayers:mode==='event'?event!.minPlayers||2:undefined,eventMaxPlayers:mode==='event'?event!.maxPlayers||100:undefined,eventCountdownSeconds:mode==='event'?event!.countdownSeconds||30:undefined,xpPolicy:'finish-with-opponent'};s.rounds.push(r);}if(r.status!=='waiting'||(r.starts&&r.starts<=now))throw Error('This round has already started.');if(count>r.limit)throw Error(`This round allows ${r.limit} tickets per player.`);if(r.members[uid])throw Error('You have already joined this round.');const spend=mode==='event'?0:r.price*count;if(p.coins<spend)throw Error('Not enough virtual coins.');if(Object.keys(r.members).length>=(r.mode==='event'?(r.eventMaxPlayers||event?.maxPlayers||100):100))throw Error("This round is full. Please join another table.");const used=new Set(Object.values(r.members).flat().map(t=>JSON.stringify(t.cells)));r.members[uid]=Array.from({length:count},()=>makeTicket(used));if(mode==='event'){r.passMembers??=[];for(let i=0;i<count;i++)r.passMembers.push(uid);p.eventPasses=(p.eventPasses||0)-count;}recordCoin(p,-spend,'Ticket entry',now,r.id);if(r.mode.startsWith('room')){r.roomReady??={};if(r.host===uid)r.roomReady[uid]='ready';else delete r.roomReady[uid];if(r.roomRemoved)delete r.roomRemoved[uid];if(p.lastRoomRemoval?.roundId===r.id)delete p.lastRoomRemoval;}advanceWaitingRound(r,now);return;}
const r=s.rounds.find(r=>r.id===a.round);if(a.action==='heartbeat')return;if(!r||!r.members[uid])throw Error('Round not found.');
 if(a.action==='roomReady'){requireWaitingRoom(r,now);const status=a.status;if(status!=='ready'&&status!=='wait')throw Error('Select Ready or Wait.');r.roomReady??={};if(r.roomReady[uid]===status)return;const was=allRoomPlayersReady(r);r.roomReady[uid]=status;addRoomSignal(r,status,uid,p.name,now);announceAllReady(r,was,now);return;}
 if(a.action==='roomStartRequest'){requireWaitingRoom(r,now);if(r.host!==uid)throw Error('Only the host can send a start request.');if(Object.keys(r.members).length<2)throw Error('Wait for another player to join.');if(r.roomLastStartRequest&&now-r.roomLastStartRequest<3000)throw Error('Please wait a moment before sending another request.');const was=allRoomPlayersReady(r);r.roomReady??={};r.roomReady[uid]='ready';r.roomLastStartRequest=now;addRoomSignal(r,'start-request',uid,p.name,now);announceAllReady(r,was,now);return;}
 if(a.action==='roomRemove'){requireWaitingRoom(r,now);if(r.host!==uid)throw Error('Only the host can remove a player.');const id=String(a.playerId||'');if(id===uid||!r.members[id])throw Error('Select another joined player.');const target=s.players[id];if(!target)throw Error('Player profile not found.');const was=allRoomPlayersReady(r);const refund=r.price*r.members[id].length;recordCoin(target,refund,'Room removal refund',now,r.id);if(r.xpPolicy!=='finish-with-opponent'&&weekKey(r.created)===target.xpWeek){target.playerXp=Math.max(0,target.playerXp-refund);target.weeklyXp=Math.max(0,(target.weeklyXp||0)-refund);}const removal={roundId:r.id,at:now,hostName:p.name,refund};target.lastRoomRemoval=removal;r.roomRemoved??={};r.roomRemoved[id]=removal;delete r.members[id];if(r.roomReady)delete r.roomReady[id];r.returned=r.returned.filter(member=>member!==id);addRoomSignal(r,'removed',uid,target.name,now,id);announceAllReady(r,was,now);return;}
 if(a.action==='leave'){if(r.status!=='waiting'||(r.starts&&r.starts<=now))throw Error('This round has started. Tickets cannot be refunded.');const usedPasses=(r.passMembers||[]).filter(id=>id===uid).length;const refund=r.price*(r.members[uid].length-usedPasses);recordCoin(p,refund,'Ticket refund',now,r.id);if(usedPasses){p.eventPasses=(p.eventPasses||0)+usedPasses;r.passMembers=r.passMembers!.filter(id=>id!==uid);}if(r.xpPolicy!=='finish-with-opponent'&&weekKey(r.created)===p.xpWeek){p.playerXp=Math.max(0,p.playerXp-refund);p.weeklyXp=Math.max(0,(p.weeklyXp||0)-refund);}const wasReady=allRoomPlayersReady(r);delete r.members[uid];if(r.roomReady)delete r.roomReady[uid];r.returned=r.returned.filter(id=>id!==uid);const remaining=Object.keys(r.members);if(!remaining.length)s.rounds=s.rounds.filter(x=>x.id!==r.id);else {if(r.host===uid){r.host=remaining[0];if(r.mode.startsWith('room')){r.roomReady??={};r.roomReady[r.host]='ready';}}if(r.mode.startsWith('room'))announceAllReady(r,wasReady,now);advanceWaitingRound(r,now);}return;}if(a.action==='return'){const allWrong=r.status==='playing'&&r.members[uid].every(t=>t.disqualified);if(r.status!=='finished'&&!allWrong)throw Error('The round is still active.');if(!r.returned.includes(uid)){r.returned.push(uid);grantDailyStreak(p,now);}return;}if(a.action==='start'){if(r.host!==uid||!r.mode.startsWith('room')||r.status!=='waiting')throw Error('Only the room host can start this game.');if(Object.keys(r.members).length<2)throw Error('At least one opponent is required. Wait for players or return home.');if(!allRoomPlayersReady(r))throw Error('Wait until every player is ready.');r.starts=now;startRound(r);return;}
if(r.status!=='playing')throw Error('This round is not playing.');if(a.action==='marks'){const changes=Array.isArray(a.changes)?a.changes:[];if(!changes.length||changes.length>45)throw Error('Choose up to 45 ticket numbers.');const before=playerClearedCount(r,uid,now);const valid=changes.map((change:unknown)=>{if(!change||typeof change!=='object'||!('ticket' in change)||!('number' in change))throw Error('Invalid ticket mark.');const ticket=r.members[uid].find(t=>t.id===change.ticket);const number=Number(change.number);if(!ticket||ticket.disqualified||!Number.isInteger(number)||!ticket.cells.flat().includes(number))throw Error('A ticket number is unavailable.');return{ticket,number};});for(const {ticket,number} of valid)ticket.marks=ticket.marks.includes(number)?ticket.marks.filter((v:number)=>v!==number):[...ticket.marks,number];recordProgressNotice(r,uid,p.name,before,now);return;}const t=r.members[uid].find(t=>t.id===a.ticket);if(!t||t.disqualified)throw Error('This ticket is disqualified or unavailable.');const nums=called(r,now);if(a.action==='mark'){const n=Number(a.number);if(!t.cells.flat().includes(n))throw Error('Number is not on this ticket.');const before=playerClearedCount(r,uid,now);t.marks=t.marks.includes(n)?t.marks.filter(v=>v!==n):[...t.marks,n];recordProgressNotice(r,uid,p.name,before,now);return;}
if(a.action==='power'){if(!r.mode.includes('power')&&!(r.mode==='event'&&s.events.find(e=>e.id===r.eventId)?.mode==='power'))throw Error('Powers are unavailable in this game.');const left=t.cells.flat().filter((n):n is number=>n!==null&&!nums.includes(n)&&!t.powers.includes(n));const completed=t.cells.flat().filter((n):n is number=>n!==null&&!left.includes(n)).every(n=>t.marks.includes(n));if(t.powers.length>=1||left.length<1||left.length>2||!completed)throw Error('Mark your called numbers first. Powers unlock with only 1 or 2 numbers remaining.');const before=playerClearedCount(r,uid,now);const n=left[0];t.powers.push(n);if(!t.marks.includes(n))t.marks.push(n);recordProgressNotice(r,uid,p.name,before,now);return;}
if(a.action==='claim'){if(Array.isArray(a.marks)){if(!validClaimMarks(t,a.marks))throw Error('Invalid ticket marks.');t.marks=[...new Set(a.marks as number[])];}const powerRound=r.mode.includes('power')||r.mode==='event'&&s.events.find(e=>e.id===r.eventId)?.mode==='power';const uncalled=t.cells.flat().filter((n):n is number=>n!==null&&!nums.includes(n)&&!t.powers.includes(n));const completeExceptPower=t.cells.flat().filter((n):n is number=>n!==null).every(n=>t.marks.includes(n)&&(nums.includes(n)||t.powers.includes(n)||n===uncalled[0]));if(powerRound&&uncalled.length===1&&completeExceptPower&&t.powers.length<1)t.powers.push(uncalled[0]);if(!validClaim(t,nums)){const values=t.cells.flat().filter((value):value is number=>value!==null);const unmarked=values.filter(value=>!t.marks.includes(value));const uncalled=values.filter(value=>t.marks.includes(value)&&!nums.includes(value)&&!t.powers.includes(value));t.claimCalled=[...nums];t.claimAt=now;t.disqualificationReason=unmarked.length?('Claim made before all 15 ticket numbers were marked ('+unmarked.length+' unmarked).'):uncalled.length?('Claim included numbers not called: '+uncalled.join(', ')+'.'):'Invalid claim.';t.disqualified=true;if(Object.values(r.members).flat().every(t=>t.disqualified))finishRound(s,r,now);return;}settleSameCallWinners(s,r,t,uid,now);return;}throw Error('Unknown action.');}
export function view(s:State,uid:string,admin:boolean,roomCode?:string){const now=Date.now();tick(s,now);if(!Array.isArray(s.walletAudit))s.walletAudit=[];const player=s.players[uid];if(admin){for(const entry of Object.values(s.players))normalizePlayer(entry,now);}else if(player)normalizePlayer(player,now);const ranking=Object.values(s.players).filter(p=>p.xpWeek===weekKey(now)&&(p.weeklyXp||0)>0).sort((a,b)=>(b.weeklyXp||0)-(a.weeklyXp||0)).slice(0,20).map(p=>({id:p.id,name:p.name,avatar:p.avatar,xp:p.weeklyXp||0,title:p.selectedTitle||""}));const r=[...s.rounds].reverse().find(r=>r.members[uid]&&!r.returned.includes(uid));const numberWinner=(r:Round,w:RoundWinner)=>{const index=(r.members[w.id]||[]).findIndex(t=>t.id===w.ticket.id);return {...w,ticketNumber:index>=0?index+1:w.ticketNumber};};const sanitize=(r:Round)=>({...r,winner:r.winner?numberWinner(r,r.winner):undefined,winners:r.winners?.map(w=>numberWinner(r,w)),order:undefined,claimHold:undefined,claimPaused:claimPaused(r,now),roomRemoved:undefined,roomSignals:visibleRoomSignals(r,uid,admin),callLimit:r.order.length,called:called(r,now),members:Object.entries(r.members).map(([id,t])=>({id,name:s.players[id]?.name,avatar:s.players[id]?.avatar,count:t.length})),tickets:r.members[uid]||[],progressNotice:r.progressNotice||null});const preview=roomCode?s.rounds.find(x=>x.id===roomCode.toUpperCase()&&x.mode.startsWith('room')&&x.status==='waiting'&&(!x.starts||x.starts>now)):undefined;return{serverNow:now,roomPreview:preview?{id:preview.id,mode:preview.mode,price:preview.price,limit:preview.limit,hostName:s.players[preview.host]?.name||'Room host',players:Object.keys(preview.members).length}:null,player:player||null,eligibility:player?eventEligibility(player,now):null,weeklyChallenges:player?weeklyChallenges(s,uid,now):[],ranking,online:Object.values(s.players).filter(p=>p.seen>now-25000).length,round:r?sanitize(r):null,events:s.events.map(e=>({...e,completedRounds:s.eventProgress?.[e.id]?.completed,limitReached:!!e.roundLimit&&(s.eventProgress?.[e.id]?.completed||0)>=e.roundLimit,nextRoundAt:(s.eventProgress?.[e.id]?.lastEnded||0)+(e.breakSeconds||0)*1000})),activeEvent:activeEvent(s,now)||null,history:s.rounds.filter(r=>r.members[uid]&&r.status==='finished').map(r=>({id:r.id,date:r.ended,mode:r.mode,price:r.price,tickets:r.members[uid].length,purchasedTickets:r.members[uid],called:called(r,now),prizeCoins:r.prizeCoins,winner:r.winner?.name,winners:r.winners||null,winnerTicket:r.winner?.ticket||null,payout:r.winners?.filter(w=>w.id===uid).reduce((sum,w)=>sum+w.payout,0)??(r.winner?.id===uid?r.winner.payout:0)})),admin,stats:admin?{players:Object.values(s.players),rounds:s.rounds.map(r=>({...sanitize(r),memberTickets:Object.entries(r.members).map(([id,tickets])=>({id,name:s.players[id]?.name||'Player',tickets}))})),walletAudit:s.walletAudit}:null};}
