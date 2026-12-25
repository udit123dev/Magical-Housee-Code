import {env} from 'cloudflare:workers';
import {getPlayerUser} from '../../player-auth';
import {isAdminUser} from '../../admin-access';
import {ensureGameStorage} from '../../game-store';
import {makeWorkbook} from '../../match-export-xlsx';
import {allocatePublicIdsSql} from '../../player-public-id';
import {called,type Round,type Player,type Ticket} from '../../engine';
import {playerLevel} from '../../player-level';
export const dynamic='force-dynamic';
const DAY=86400000,IST=19800000;
const headers={'Cache-Control':'private, no-store'};
const fail=(error:string,status:number)=>Response.json({error},{status,headers});
const sheetNames=['Daily Summary','Regular Matches','Event Matches','Player Performance','Ticket Verification','Wallet Transactions','Player Growth & Rewards'];
type Cell=string|number;type Sheet={name:string;rows:Cell[][];widths:number[]};
type PlayerRow={id:string;public_id:string|null;data:string;joined_at:number|null};
type WalletRow={player_id:string;entry:string};
type EventRow={id:string;name:string|null};
function day(value:string|null){if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;const t=Date.parse(value+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===value?t-IST:NaN;}
const local=(t:number)=>new Date(t+IST).toISOString().slice(0,19).replace('T',' ');
const date=(t:number)=>local(t).slice(0,10);
const numeric=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:0;
const numOrBlank=(v:unknown):Cell=>typeof v==='number'&&Number.isFinite(v)?v:'';
const when=(t?:number|null)=>t&&Number.isFinite(t)?local(t):'';
const list=(values:number[])=>values.join(', ');
const ticketNumbers=(t:Ticket)=>t.cells.flat().filter((n):n is number=>n!==null);
function worksheet(name:string,columns:string[],widths:number[]):Sheet{return {name,rows:[columns],widths};}
export async function GET(request:Request){try{
 const user=await getPlayerUser(request);if(!user)return Response.json({error:'Sign in required.'},{status:401,headers:{'Cache-Control':'no-store'}});if(!isAdminUser(user))return fail('Admin access is required.',403);
 const p=new URL(request.url).searchParams,from=p.get('from'),to=p.get('to'),a=day(from),b=day(to);
 if(!Number.isFinite(a)||!Number.isFinite(b)||a>b||b-a>365*DAY)return fail('Select a valid date range of up to 366 days.',400);
 const eventId=(p.get('eventId')||'').trim();if(eventId&&!/^[0-9a-f-]{36}$/i.test(eventId))return fail('Invalid event ID.',400);
 const mode=p.get('mode')||'all',playerId=(p.get('player')||'').trim(),selected=p.get('sheets')?.split(',').filter(Boolean)||sheetNames.map((_,i)=>String(i));
 if(!['all','regular','event'].includes(mode)||playerId&&!/^\d{12,16}$/.test(playerId)||!selected.length||selected.some(key=>!/^([0-6])$/.test(key)))return fail('Select valid report filters.',400);
 const db=env.DB;if(!db)return fail('Game service unavailable.',503);await ensureGameStorage(db);await db.prepare(allocatePublicIdsSql).run();
 let target='';if(playerId){const found=await db.prepare('SELECT player_id FROM game_player_public_ids WHERE public_id=?').bind(playerId).first<{player_id:string}>();if(!found)return fail('Player ID not found.',404);target=found.player_id;}
 const matchFilter=`WHERE r.created>=? AND r.created<? AND (?='all' OR (?='event' AND r.mode='event') OR (?='regular' AND r.mode<>'event')) AND (?='' OR EXISTS(SELECT 1 FROM json_each(r.data,'$.members') m WHERE m.key=?)) AND (?='' OR json_extract(r.data,'$.eventId')=?)`;
 const result=await db.prepare(`SELECT r.data FROM game_rounds r ${matchFilter} ORDER BY r.created DESC,r.id DESC LIMIT 1001`).bind(a,b+DAY,mode,mode,mode,target,target,eventId,eventId).all<{data:string}>();
 if((result.results||[]).length>1000)return fail('More than 1,000 matches. Select a shorter period to export all detailed records.',413);
 const rounds=(result.results||[]).map(r=>JSON.parse(r.data) as Round);
 const ticketCount=rounds.reduce((n,r)=>n+Object.values(r.members||{}).reduce((sum,t)=>sum+t.length,0),0);if(ticketCount>20000)return fail('Too many tickets for one detailed export. Select a shorter period.',413);
 const playerResults=await db.prepare(`SELECT p.id,pid.public_id,pid.joined_at,json_object('name',json_extract(p.data,'$.name'),'coins',json_extract(p.data,'$.coins'),'lifetimeXp',json_extract(p.data,'$.lifetimeXp'),'playerXp',json_extract(p.data,'$.playerXp'),'eventPasses',json_extract(p.data,'$.eventPasses'),'restrictedAt',json_extract(p.data,'$.restrictedAt'),'joinedAt',json_extract(p.data,'$.joinedAt')) AS data FROM game_players p LEFT JOIN game_player_public_ids pid ON pid.player_id=p.id ORDER BY p.id LIMIT 10001`).all<PlayerRow>();
 if((playerResults.results||[]).length>10000)return fail('Player directory is too large for this report.',413);
 const players=new Map((playerResults.results||[]).map(row=>[row.id,{id:row.public_id||'Unavailable',joined:row.joined_at,profile:JSON.parse(row.data) as Player}]));
 const publicId=(id:string)=>players.get(id)?.id||'Unavailable',name=(id:string)=>players.get(id)?.profile.name||'Unavailable';
 const eventResults=await db.prepare("SELECT id,json_extract(data,'$.name') AS name FROM game_events").all<EventRow>();const eventNames=new Map((eventResults.results||[]).map(e=>[e.id,e.name||'']));
 const walletResults=await db.prepare(`SELECT player_id,entry FROM game_coin_ledger WHERE at>=? AND at<? AND (?='' OR player_id=?) ORDER BY at DESC,entry_id LIMIT 20001`).bind(a,b+DAY,target,target).all<WalletRow>();
 if((walletResults.results||[]).length>20000)return fail('Too many wallet transactions. Choose a shorter period.',413);
 const matchColumns=['Match ID','Created date (IST)','Start time (IST)','End time (IST)','Duration seconds','Game mode','Status','Host name','Host Player ID','Players','Participant Player IDs','Tickets','Coins per ticket','Calculated entry coins (retained tickets)','Event passes used','Event ID','Event name','Configured event prize coins','Winner name(s)','Winner Player IDs','Winning ticket number(s)','Coins awarded','Recorded XP awarded','Numbers called','Recall order'];
 const matchWidths=[24,23,23,23,20,20,15,24,22,12,42,12,18,28,20,24,28,26,32,42,26,18,22,18,65];
 const regular=worksheet(sheetNames[1],matchColumns,matchWidths),events=worksheet(sheetNames[2],matchColumns,matchWidths);
 const performance=worksheet(sheetNames[3],['Match ID','Match date (IST)','Game mode','Match status','Player ID','Player name (current)','Tickets','Event passes used','Calculated coins spent','Coins won','Recorded XP earned','Result'],[25,23,21,15,22,26,12,20,25,18,22,20]);
 const tickets=worksheet(sheetNames[4],['Match ID','Match date (IST)','Game mode','Player ID','Player name (current)','Ticket number','Ticket ID','Ticket numbers','Marked numbers (recorded)','Unmarked numbers (recorded)','Incorrect marks at claim','Claim time (IST)','Called number at claim','Call order at claim','Power numbers','Ticket result','Disqualification reason','Winning ticket'],[24,23,18,22,25,15,39,55,55,45,45,23,24,70,25,29,60,18]);
 const wallet=worksheet(sheetNames[5],['Transaction date (IST)','Player ID','Player name (current)','Transaction ID','Transaction type / reason','Coins credited','Coins debited','Balance after','Match ID'],[24,22,25,40,40,18,18,18,25]);
 const growth=worksheet(sheetNames[6],['Player ID','Player name (current)','Date joined (IST)','Current level','Lifetime XP (current)','Matches played in selected dates','Wins in period','Win % in period','Event passes (current)','Game Coins (current)','Account status'],[22,28,22,18,23,25,18,18,22,22,21]);
 type Daily={regular:number;event:number;players:number;active:Set<string>;tickets:number;passes:number;coins:number;payout:number;xp:number;noWinner:number;cancelled:number;registered:number;credits:number;debits:number;refunds:number;walletCount:number};
 const fresh=():Daily=>({regular:0,event:0,players:0,active:new Set(),tickets:0,passes:0,coins:0,payout:0,xp:0,noWinner:0,cancelled:0,registered:0,credits:0,debits:0,refunds:0,walletCount:0});
 const summary=new Map<string,Daily>();for(let t=a;t<=b;t+=DAY)summary.set(date(t),fresh());
 const playerStats=new Map<string,{matches:number;wins:number}>();
 for(const r of rounds){const allWinners=r.winners?.length?r.winners:r.winner?[r.winner]:[];const uniqueWinners=Array.from(new Map(allWinners.map(w=>[w.id,w])).values());const memberIds=Object.keys(r.members||{});const isEvent=r.mode==='event';const currentCalled=called(r);const ticketsTotal=Object.values(r.members||{}).reduce((n,t)=>n+t.length,0);const passesUsed=isEvent?Math.max(0,ticketsTotal-(r.eventPassRefunds||0)):(r.passMembers||[]).length;const entryCoins=isEvent?0:r.price*Math.max(0,ticketsTotal-passesUsed);const allPayout=allWinners.reduce((n,w)=>n+numeric(w.payout),0);const winningNumbers=allWinners.map(w=>{const i=(r.members[w.id]||[]).findIndex(t=>t.id===w.ticket?.id);return i>=0?String(i+1):w.ticketNumber?String(w.ticketNumber):'Unavailable';});
 const row:Cell[]=[r.id,local(r.created),when(r.starts),when(r.ended),r.ended&&r.starts>0?Math.max(0,Math.round((r.ended-r.starts)/1000)):'',r.mode,r.status,r.mode.startsWith('room')?name(r.host):'',r.mode.startsWith('room')?publicId(r.host):'',memberIds.length,memberIds.map(publicId).join(', '),ticketsTotal,isEvent?'':r.price,entryCoins,passesUsed,r.eventId||'',r.eventId?eventNames.get(r.eventId)||'Unavailable':'',isEvent?numOrBlank(r.prizeCoins):'',uniqueWinners.map(w=>w.name||name(w.id)).join(', ')||'None',uniqueWinners.map(w=>publicId(w.id)).join(', '),winningNumbers.join(', '),allPayout,r.xpEarned?Object.values(r.xpEarned).reduce((n,x)=>n+numeric(x),0):'',currentCalled.length,list(currentCalled)];(isEvent?events:regular).rows.push(row);
 const d=summary.get(date(r.created))!;d[isEvent?'event':'regular']++;if(r.cancelledAt||r.status==='cancelled')d.cancelled++;else if(r.status==='finished'&&!allWinners.length)d.noWinner++;
 for(const id of memberIds){if(target&&target!==id)continue;const entries=r.members[id]||[],wins=allWinners.filter(w=>w.id===id),payout=wins.reduce((n,w)=>n+numeric(w.payout),0),passes=isEvent?(r.cancelledAt?0:entries.length):(r.passMembers||[]).filter(x=>x===id).length,spent=isEvent?0:r.price*Math.max(0,entries.length-passes);const result=wins.length?'Won':r.status==='finished'?r.cancelledAt?'Cancelled':allWinners.length?'Lost':'No winner':r.status;
 performance.rows.push([r.id,local(r.created),r.mode,r.status,publicId(id),name(id),entries.length,passes,spent,payout,numOrBlank(r.xpEarned?.[id]),result]);
 d.players++;d.active.add(id);d.tickets+=entries.length;d.passes+=passes;d.coins+=spent;d.payout+=payout;d.xp+=numeric(r.xpEarned?.[id]);
 const stat=playerStats.get(id)||{matches:0,wins:0};if(r.status==='finished'&&!r.cancelledAt){stat.matches++;if(wins.length)stat.wins++;}playerStats.set(id,stat);
 entries.forEach((t,i)=>{const numbers=ticketNumbers(t),marks=t.marks||[],powers=t.powers||[],claim=t.claimCalled,winning=wins.some(w=>w.ticket?.id===t.id);const wrong=claim?marks.filter(n=>!claim.includes(n)&&!powers.includes(n)):[];tickets.rows.push([r.id,local(r.created),r.mode,publicId(id),name(id),i+1,t.id,list(numbers),list(marks),list(numbers.filter(n=>!marks.includes(n))),claim?list(wrong):'',when(t.claimAt),claim?.length?claim[claim.length-1]:'',claim?list(claim):'',list(powers),winning?'Winning ticket':t.disqualified?'Rejected':t.claimAt?'Claim recorded':r.status==='finished'?'Not winning':'In progress',t.disqualificationReason||'',winning?'Yes':'No']);});
 }}
 for(const row of walletResults.results||[]){const e=JSON.parse(row.entry) as {id?:string;at:number;reason?:string;amount:number;balance?:number;roundId?:string};if(!Number.isFinite(e.at))continue;const amount=numeric(e.amount),reason=e.reason||'Unspecified';wallet.rows.push([local(e.at),publicId(row.player_id),name(row.player_id),e.id||'',reason,Math.max(0,amount),Math.max(0,-amount),numOrBlank(e.balance),e.roundId||'']);const d=summary.get(date(e.at));if(d){d.credits+=Math.max(0,amount);d.debits+=Math.max(0,-amount);if(/refund/i.test(reason))d.refunds+=Math.max(0,amount);d.walletCount++;}}
 for(const [id,p] of players){if(target&&id!==target)continue;const joined=p.joined||p.profile.joinedAt||0,stat=playerStats.get(id)||{matches:0,wins:0},xp=p.profile.lifetimeXp??p.profile.playerXp??0;if(joined&&summary.has(date(joined)))summary.get(date(joined))!.registered++;growth.rows.push([p.id,p.profile.name||'Unavailable',joined?date(joined):'',playerLevel(xp),xp,stat.matches,stat.wins,stat.matches?Number((stat.wins/stat.matches*100).toFixed(2)):0,numeric(p.profile.eventPasses),numeric(p.profile.coins),p.profile.restrictedAt?'Restricted':'Active']);}
 const daily=worksheet(sheetNames[0],['Date (IST)','New registered players','Unique match participants','Regular matches','Event matches','Total matches','Player entries','Tickets','Calculated entry coins','Recorded refund credits','Coins awarded','Recorded XP awarded','Event passes used','Finished without winner','Recorded cancelled matches','Recorded wallet credits','Recorded wallet debits','Wallet transaction count'],[22,23,25,19,18,18,17,13,24,24,18,24,20,24,26,24,24,25]);
 const combined=fresh();const dailyRow=(day:string,d:Daily):Cell[]=>[day,d.registered,d.active.size,d.regular,d.event,d.regular+d.event,d.players,d.tickets,d.coins,d.refunds,d.payout,d.xp,d.passes,d.noWinner,d.cancelled,d.credits,d.debits,d.walletCount];
 for(const [day,d] of summary){daily.rows.push(dailyRow(day,d));for(const id of d.active)combined.active.add(id);for(const key of Object.keys(d) as (keyof Daily)[]){if(key!=='active')combined[key]+=d[key];}}
 daily.rows.push(dailyRow('TOTAL',combined));daily.rows.push(['REPORT NOTES','Match dates use creation time in IST. Player counts reflect selected participants. Wallet and registrations use transaction / joining dates; match type filter applies only to match data.']);daily.rows.push(['DATA LIMITS','The wallet ledger includes all transactions captured since activation and any older entries still retained at activation. Older entries previously removed from player histories cannot be recovered. Older removed/cancelled rounds and missing claim timestamps cannot be reconstructed. Blank values mean not recorded. Current balances and lifetime XP are snapshots at export time.']);
 const all=[daily,regular,events,performance,tickets,wallet,growth];const bytes=makeWorkbook(all.filter((_,i)=>selected.includes(String(i))));
 return new Response(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,{headers:{...headers,'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':`attachment; filename="Magical-Housee-Report-${from}-to-${to}.xlsx"`}});
 }catch(error){console.error('Admin report generation failed',error instanceof Error?error.message:'Unknown error');return fail('Could not generate the Excel report. Please retry.',503);}}
