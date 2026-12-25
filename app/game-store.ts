import {hasUnencryptedContact,readStoredPlayer,writeStoredPlayer} from './player-storage';
import {emptyState,tick,view,weekKey,type State,type Player,type Round,type Event,type WalletAudit} from './engine';

// The old row is retained as a small compare-and-swap clock after migration.
// Its JSON payload is never allowed to grow again.
type Db=D1Database;
type Row={data:string};
type Loaded={state:State;version:number;before:{players:Map<string,string>;playerPlain:Map<string,string>;rounds:Map<string,string>;events:Map<string,string>;audit:Map<string,string>;links:Map<string,string>};online:number;playerCount:number;liveRounds:number};
const json=(value:unknown)=>JSON.stringify(value);
const snapshot=(state:State,playerRows:Map<string,string>)=>({players:playerRows,playerPlain:new Map(Object.values(state.players).map(x=>[x.id,json(x)])),rounds:new Map(state.rounds.map(x=>[x.id,json(x)])),events:new Map(state.events.map(x=>[x.id,json(x)])),audit:new Map(state.walletAudit.map(x=>[x.id,json(x)])),links:new Map(Object.entries(state.authLinks||{}))});
const rows=<T>(result:{results:unknown[]}):T[]=>result.results as T[];

async function ensureCoinLedger(db: Db) {
 const ready = await db.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND name='game_coin_ledger_update'").first();
 if (ready) return;
 const capture = `INSERT INTO game_coin_ledger(player_id,entry_id,at,entry)
 SELECT NEW.id,json_extract(j.value,'$.id'),json_extract(j.value,'$.at'),j.value
 FROM json_each(NEW.data,'$.coinHistory') j
 WHERE json_extract(j.value,'$.id') IS NOT NULL AND json_extract(j.value,'$.at') IS NOT NULL
 ON CONFLICT(player_id,entry_id) DO UPDATE SET entry=excluded.entry WHERE entry<>excluded.entry;`;
 await db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS game_coin_ledger (player_id TEXT NOT NULL, entry_id TEXT NOT NULL, at INTEGER NOT NULL, entry TEXT NOT NULL, PRIMARY KEY(player_id,entry_id))'),
  db.prepare('CREATE INDEX IF NOT EXISTS game_coin_ledger_at ON game_coin_ledger(at)'),
  db.prepare(`INSERT OR IGNORE INTO game_coin_ledger(player_id,entry_id,at,entry)
   SELECT p.id,json_extract(j.value,'$.id'),json_extract(j.value,'$.at'),j.value
   FROM game_players p JOIN json_each(p.data,'$.coinHistory') j
   WHERE json_extract(j.value,'$.id') IS NOT NULL AND json_extract(j.value,'$.at') IS NOT NULL`),
  db.prepare(`CREATE TRIGGER IF NOT EXISTS game_coin_ledger_insert AFTER INSERT ON game_players BEGIN ${capture} END`),
  db.prepare(`CREATE TRIGGER IF NOT EXISTS game_coin_ledger_update AFTER UPDATE OF data ON game_players
   WHEN json_extract(NEW.data,'$.coinHistory') IS NOT json_extract(OLD.data,'$.coinHistory')
   BEGIN ${capture} END`),
  db.prepare('CREATE TRIGGER IF NOT EXISTS game_coin_ledger_delete AFTER DELETE ON game_players BEGIN DELETE FROM game_coin_ledger WHERE player_id=OLD.id; END'),
 ]);
}

export async function ensureGameStorage(db:Db){
 await ensureCoinLedger(db);
 let row=await db.prepare('SELECT version,data FROM game_state WHERE id=?').bind('main').first() as {version:number;data:string}|null;
 if(!row){await db.prepare('INSERT OR IGNORE INTO game_state(id,version,data) VALUES(?,?,?)').bind('main',0,'{}').run();return;}
 if(row.data==='{}')return;
 const legacy=JSON.parse(row.data) as State;
 const commands=[
  db.prepare('UPDATE game_state SET version=version+1 WHERE id=? AND version=?').bind('main',row.version),
  db.prepare('INSERT OR REPLACE INTO game_cas_check(id,value) VALUES(1,changes())')
 ];
 for(const player of Object.values(legacy.players||{}))commands.push(db.prepare('INSERT INTO game_players(id,data,referral,name_key,weekly_xp,xp_week,seen) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,referral=excluded.referral,name_key=excluded.name_key,weekly_xp=excluded.weekly_xp,xp_week=excluded.xp_week,seen=excluded.seen').bind(player.id,await writeStoredPlayer(player),player.referral||null,player.name?.trim().toLowerCase()||null,player.weeklyXp||0,player.xpWeek||null,player.seen||0));
 for(const round of legacy.rounds||[]){commands.push(db.prepare('INSERT INTO game_rounds(id,data,status,mode,price,starts,created,ended) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,status=excluded.status,mode=excluded.mode,price=excluded.price,starts=excluded.starts,created=excluded.created,ended=excluded.ended').bind(round.id,json(round),round.status,round.mode,round.price,round.starts,round.created,round.ended||null));for(const id of Object.keys(round.members||{}))commands.push(db.prepare('INSERT OR IGNORE INTO game_round_members(round_id,player_id) VALUES(?,?)').bind(round.id,id));}
 for(const event of legacy.events||[])commands.push(db.prepare('INSERT OR REPLACE INTO game_events(id,data,start,end) VALUES(?,?,?,?)').bind(event.id,json(event),event.start,event.end));
 for(const item of legacy.walletAudit||[])commands.push(db.prepare('INSERT OR REPLACE INTO game_wallet_audit(id,data,at) VALUES(?,?,?)').bind(item.id,json(item),item.at));
 for(const [social,player] of Object.entries(legacy.authLinks||{}))commands.push(db.prepare('INSERT OR REPLACE INTO game_auth_links(social_id,player_id) VALUES(?,?)').bind(social,player));
 commands.push(db.prepare("UPDATE game_state SET data='{}' WHERE id='main'"));
 try{await db.batch(commands);}catch(error){row=await db.prepare('SELECT version,data FROM game_state WHERE id=?').bind('main').first() as {version:number;data:string}|null;if(row?.data==='{}')return;throw error;}
}

export async function loadGameState(db:Db,uid:string,options:{admin:boolean;action?:Record<string,unknown>|null;roomCode?:string;legacyId?:string;search?:string;compact?:boolean;scope?:string}):Promise<Loaded>{
 const now=Date.now(),week=weekKey(now),action=options.action||{};
 const search=options.admin?String(options.search||'').trim().toLowerCase().slice(0,40):'';
 const searchLimit=search?50:0;
 const today=Math.floor((now+19800000)/86400000)*86400000-19800000;
 const scope=options.admin?options.scope:'';
 const adminPlayers=scope==='players-today'?db.prepare(`SELECT p.data FROM game_players p LEFT JOIN game_player_public_ids pid ON pid.player_id=p.id WHERE COALESCE(CAST(json_extract(p.data,'$.joinedAt') AS INTEGER),pid.joined_at,0)>=? AND COALESCE(CAST(json_extract(p.data,'$.joinedAt') AS INTEGER),pid.joined_at,0)<? ORDER BY p.seen DESC LIMIT 100`).bind(today,today+86400000):scope==='players-online'?db.prepare('SELECT data FROM game_players WHERE seen>? ORDER BY seen DESC LIMIT 100').bind(now-45000):scope==='players-restricted'?db.prepare("SELECT data FROM game_players WHERE json_extract(data,'$.restrictedAt') IS NOT NULL ORDER BY seen DESC LIMIT 100"):scope==='players-active'?db.prepare("SELECT data FROM game_players WHERE COALESCE(json_extract(data,'$.restrictedAt'),0)=0 ORDER BY seen DESC LIMIT 100"):db.prepare('SELECT data FROM game_players ORDER BY seen DESC LIMIT ?').bind(options.admin?100:0);
 const adminRounds=scope==='matches-live'?db.prepare("SELECT data FROM game_rounds WHERE status='playing' ORDER BY created DESC LIMIT 100"):scope==='matches-completed-today'?db.prepare("SELECT data FROM game_rounds WHERE status='finished' AND json_extract(data,'$.cancelledAt') IS NULL AND COALESCE(ended,created)>=? AND COALESCE(ended,created)<? ORDER BY created DESC LIMIT 100").bind(today,today+86400000):scope==='matches-regular'?db.prepare("SELECT data FROM game_rounds WHERE mode<>'event' ORDER BY created DESC LIMIT 100"):scope==='matches-event'?db.prepare("SELECT data FROM game_rounds WHERE mode='event' ORDER BY created DESC LIMIT 100"):db.prepare('SELECT data FROM game_rounds ORDER BY created DESC LIMIT ?').bind(options.admin?100:0);

 const requests=[
  db.prepare('SELECT version FROM game_state WHERE id=?').bind('main'),
  db.prepare('SELECT social_id,player_id FROM game_auth_links WHERE social_id=? OR player_id=?').bind(uid,options.legacyId||''),
  db.prepare('SELECT data FROM game_players WHERE id IN (?,?)').bind(uid,options.legacyId||uid),
  db.prepare('SELECT data FROM game_events ORDER BY start DESC LIMIT 500'),
  options.compact
   ? db.prepare("SELECT r.data FROM game_rounds r JOIN game_round_members m ON m.round_id=r.id WHERE m.player_id IN (?,?) AND (r.status<>'finished' OR r.id=(SELECT recent.id FROM game_rounds recent JOIN game_round_members member ON member.round_id=recent.id WHERE member.player_id IN (?,?) ORDER BY recent.created DESC LIMIT 1)) ORDER BY r.created DESC LIMIT 20").bind(uid,options.legacyId||uid,uid,options.legacyId||uid)
   : db.prepare('SELECT r.data FROM game_rounds r JOIN game_round_members m ON m.round_id=r.id WHERE m.player_id IN (?,?) ORDER BY r.created DESC LIMIT 150').bind(uid,options.legacyId||uid),
  db.prepare("SELECT data FROM game_rounds WHERE status='waiting' ORDER BY created DESC LIMIT 100"),
  db.prepare('SELECT data FROM game_rounds WHERE id=?').bind(options.roomCode||String(action.room||action.round||'').toUpperCase()),
  db.prepare('SELECT data FROM game_players WHERE referral=? LIMIT 1').bind(String(action.referralCode||'').trim().toUpperCase()),
  db.prepare('SELECT data FROM game_players WHERE id=?').bind(String(action.playerId||'')),
  db.prepare('SELECT data FROM game_players WHERE xp_week=? AND weekly_xp>0 ORDER BY weekly_xp DESC LIMIT 20').bind(week),
  db.prepare('SELECT count(*) AS count FROM game_players WHERE seen>?').bind(now-45000),
  db.prepare('SELECT count(*) AS count FROM game_players'),
  db.prepare("SELECT count(*) AS count FROM game_rounds WHERE status='playing'"),
  adminPlayers,
  adminRounds,
  db.prepare('SELECT data FROM game_wallet_audit ORDER BY at DESC LIMIT ?').bind(options.admin?100:0),
  db.prepare("SELECT data FROM game_rounds WHERE mode='event' AND status='playing' ORDER BY created DESC LIMIT 10"),
  db.prepare('SELECT p.data FROM game_players p LEFT JOIN game_player_public_ids pid ON pid.player_id=p.id WHERE (p.name_key>=? AND p.name_key<?) OR (pid.public_id>=? AND pid.public_id<?) ORDER BY p.name_key LIMIT ?').bind(search,search+'\uffff',search,search+'\uffff',searchLimit),
  db.prepare('SELECT data FROM game_rounds WHERE id>=? AND id<? ORDER BY id LIMIT ?').bind(search.toUpperCase(),search.toUpperCase()+'\uffff',searchLimit),
  db.prepare('SELECT DISTINCT r.data FROM game_rounds r JOIN game_round_members m ON m.round_id=r.id WHERE m.player_id IN (SELECT p.id FROM game_players p LEFT JOIN game_player_public_ids pid ON pid.player_id=p.id WHERE (p.name_key>=? AND p.name_key<?) OR (pid.public_id>=? AND pid.public_id<?) LIMIT 50) ORDER BY r.created DESC LIMIT ?').bind(search,search+'\uffff',search,search+'\uffff',search?100:0)
 ];
 // Avoid issuing admin-only reads for every public player poll.
 const activeRequests=requests.map((request,index)=>!options.admin&&([12,13,14,15,17,18,19].includes(index)||index===5&&action.action!=='join'||index===16&&action.action!=='join')?null:request);
 const activeResults=await db.batch(activeRequests.filter((request):request is D1PreparedStatement=>request!==null));
 let resultOffset=0;
 const result=activeRequests.map(request=>request?activeResults[resultOffset++]:{results:[]});
 const state=emptyState();
 for(const x of rows<{social_id:string;player_id:string}>(result[1]))state.authLinks![x.social_id]=x.player_id;
 // The match-history response is capped, but weekly challenge progress includes older matches this week.
 if(rows(result[4]).length>=150){
  const playerId=state.authLinks?.[uid]||uid;
  const start=Date.parse(week+'T00:00:00+05:30');
  const history=await db.prepare(`
   SELECT r.id,r.mode,
    (r.mode IN ('power','room-power') OR (r.mode='event' AND json_extract(e.data,'$.mode')='power')) AS isPower,
    CASE WHEN json_array_length(json_extract(r.data,'$.winners'))>0
     THEN EXISTS(SELECT 1 FROM json_each(r.data,'$.winners') w WHERE json_extract(w.value,'$.id')=m.player_id)
     ELSE json_extract(r.data,'$.winner.id')=m.player_id END AS won
   FROM game_round_members m
   JOIN game_rounds r ON r.id=m.round_id
   LEFT JOIN game_events e ON e.id=json_extract(r.data,'$.eventId')
   WHERE m.player_id=? AND r.status='finished' AND json_extract(r.data,'$.cancelledAt') IS NULL AND r.ended>=? AND r.ended<?
    AND EXISTS(SELECT 1 FROM json_each(r.data,'$.members') member WHERE member.key<>m.player_id)
  `).bind(playerId,start,start+7*86400000).all();
  state.weeklyRoundHistory=rows<{id:string;mode:string;isPower:number;won:number}>(history).map(row=>({id:row.id,playerId,week,mode:row.mode,isPower:!!row.isPower,won:!!row.won}));
 }
 const playerRows=new Map<string,string>();
 const loadPlayer=async(raw:string)=>{const id=(JSON.parse(raw) as Player).id;if(playerRows.has(id))return;const player=await readStoredPlayer(raw);state.players[id]=player;playerRows.set(id,raw);};
 for(const index of [2,7,8,9,13,17])await Promise.all(rows<Row>(result[index]).map((x:Row)=>loadPlayer(x.data)));
 for(const x of rows<Row>(result[3]))state.events.push(JSON.parse(x.data) as Event);
 const roundMap=new Map<string,Round>();
 for(const index of [4,5,6,14,16,18,19])for(const x of rows<Row>(result[index])){const round=JSON.parse(x.data) as Round;roundMap.set(round.id,round);}
 state.rounds=[...roundMap.values()].sort((a,b)=>a.created-b.created);
 // A round limit and inter-round break need the persisted completed count, not the limited history view.
 const activeIds=state.events.filter(e=>e.start<=now&&e.end>now&&(e.roundLimit||e.breakSeconds)).map(e=>e.id);
 if(activeIds.length){state.eventProgress={};for(const id of activeIds){const progress=await db.prepare("SELECT COUNT(*) AS completed,COALESCE(MAX(ended),0) AS lastEnded FROM game_rounds WHERE mode='event' AND status='finished' AND json_extract(data,'$.eventId')=? AND json_extract(data,'$.cancelledAt') IS NULL").bind(id).first<{completed:number;lastEnded:number}>();state.eventProgress[id]={completed:progress?.completed||0,lastEnded:progress?.lastEnded||0};}}

 for(const x of rows<Row>(result[15]))state.walletAudit.push(JSON.parse(x.data) as WalletAudit);
 const relevantRounds=options.admin?state.rounds:state.rounds.filter(r=>r.status!=='finished');
 const memberIds=[...new Set(relevantRounds.flatMap(r=>Object.keys(r.members||{})))].filter(id=>!state.players[id]);
 for(let offset=0;offset<memberIds.length;offset+=80){const part=memberIds.slice(offset,offset+80);const results=await db.prepare(`SELECT data FROM game_players WHERE id IN (${part.map(()=>'?').join(',')})`).bind(...part).all();await Promise.all(rows<Row>(results).map((x:Row)=>loadPlayer(x.data)));}
 return{state,version:rows<{version:number}>(result[0])[0]?.version||0,before:snapshot(state,playerRows),online:rows<{count:number}>(result[10])[0]?.count||0,playerCount:rows<{count:number}>(result[11])[0]?.count||0,liveRounds:rows<{count:number}>(result[12])[0]?.count||0};
}

let pendingEventJoin: Promise<void> = Promise.resolve();

export function serializeEventJoin<T>(join: () => Promise<T>): Promise<T> {
 const result = pendingEventJoin.then(join);
 pendingEventJoin = result.then(() => undefined, () => undefined);
 return result;
}

export async function saveGameState(db:Db,loaded:Loaded){
 const {state,before,version}=loaded;
 const commands=[db.prepare('UPDATE game_state SET version=version+1 WHERE id=? AND version=?').bind('main',version),db.prepare('INSERT OR REPLACE INTO game_cas_check(id,value) VALUES(1,changes())')];
 let changed=false;
 let migrationBudget=8;
 const playerIds=new Set(Object.keys(state.players));
 for(const player of Object.values(state.players)){
  const previous=before.players.get(player.id),previousPlain=before.playerPlain.get(player.id);
  if(previousPlain===json(player)){if(!previous||!hasUnencryptedContact(previous)||migrationBudget<=0)continue;migrationBudget--;}
  const data=await writeStoredPlayer(player,previous,previousPlain);
  changed=true;
  if(previous!==undefined){
   commands.push(db.prepare('UPDATE game_players SET data=?,referral=?,name_key=?,weekly_xp=?,xp_week=?,seen=? WHERE id=? AND data=?').bind(data,player.referral||null,player.name?.trim().toLowerCase()||null,player.weeklyXp||0,player.xpWeek||null,player.seen||0,player.id,previous));
   commands.push(db.prepare('INSERT OR REPLACE INTO game_cas_check(id,value) VALUES(1,changes())'));
  }else commands.push(db.prepare('INSERT INTO game_players(id,data,referral,name_key,weekly_xp,xp_week,seen) VALUES(?,?,?,?,?,?,?)').bind(player.id,data,player.referral||null,player.name?.trim().toLowerCase()||null,player.weeklyXp||0,player.xpWeek||null,player.seen||0));
 }
 for(const id of before.players.keys())if(!playerIds.has(id)){changed=true;commands.push(db.prepare('DELETE FROM game_players WHERE id=?').bind(id));}
 const roundIds=new Set(state.rounds.map(x=>x.id));
 for(const round of state.rounds){
  const previous=before.rounds.get(round.id),data=json(round);
  if(previous===data)continue;
  changed=true;
  if(previous!==undefined){
   commands.push(db.prepare('UPDATE game_rounds SET data=?,status=?,mode=?,price=?,starts=?,created=?,ended=? WHERE id=? AND data=?').bind(data,round.status,round.mode,round.price,round.starts,round.created,round.ended||null,round.id,previous));
   commands.push(db.prepare('INSERT OR REPLACE INTO game_cas_check(id,value) VALUES(1,changes())'));
  }else commands.push(db.prepare('INSERT INTO game_rounds(id,data,status,mode,price,starts,created,ended) VALUES(?,?,?,?,?,?,?,?)').bind(round.id,data,round.status,round.mode,round.price,round.starts,round.created,round.ended||null));
  const previousMembers=new Set(previous===undefined?[]:Object.keys((JSON.parse(previous) as Round).members));
  const currentMembers=new Set(Object.keys(round.members||{}));
  for(const id of previousMembers)if(!currentMembers.has(id))commands.push(db.prepare('DELETE FROM game_round_members WHERE round_id=? AND player_id=?').bind(round.id,id));
  for(const id of currentMembers)if(!previousMembers.has(id))commands.push(db.prepare('INSERT OR IGNORE INTO game_round_members(round_id,player_id) VALUES(?,?)').bind(round.id,id));
 }
 for(const id of before.rounds.keys())if(!roundIds.has(id)){changed=true;commands.push(db.prepare('DELETE FROM game_round_members WHERE round_id=?').bind(id),db.prepare('DELETE FROM game_rounds WHERE id=?').bind(id));}
 const eventIds=new Set(state.events.map(x=>x.id));
 for(const event of state.events)if(before.events.get(event.id)!==json(event)){changed=true;commands.push(db.prepare('INSERT INTO game_events(id,data,start,end) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,start=excluded.start,end=excluded.end').bind(event.id,json(event),event.start,event.end));}
 for(const id of before.events.keys())if(!eventIds.has(id)){changed=true;commands.push(db.prepare('DELETE FROM game_events WHERE id=?').bind(id));}
 for(const audit of state.walletAudit)if(!before.audit.has(audit.id)){changed=true;commands.push(db.prepare('INSERT INTO game_wallet_audit(id,data,at) VALUES(?,?,?)').bind(audit.id,json(audit),audit.at));}
 for(const [social,player] of Object.entries(state.authLinks||{}))if(before.links.get(social)!==player){changed=true;commands.push(db.prepare('INSERT INTO game_auth_links(social_id,player_id) VALUES(?,?) ON CONFLICT(social_id) DO UPDATE SET player_id=excluded.player_id').bind(social,player));}
 if(!changed)return false;
 try{await db.batch(commands);return true;}catch(error){const current=await db.prepare('SELECT version FROM game_state WHERE id=?').bind('main').first() as {version:number}|null;if(current?.version!==version||/game_cas_check|CHECK constraint/i.test(String(error)))return null;throw error;}
}

export function gameView(loaded:Loaded,uid:string,admin:boolean,roomCode?:string){
 tick(loaded.state);
 const response=view(loaded.state,uid,admin,roomCode);
 // The count query runs before this request records a returning player's activity.
 // Include that player immediately instead of showing one fewer until the next poll.
 const cutoff=Date.now()-45000;
 const previous=loaded.before.players.get(uid);
 const previousSeen=previous?(JSON.parse(previous) as Player).seen||0:0;
 response.online=loaded.online+(loaded.state.players[uid]?.seen>cutoff&&previousSeen<=cutoff?1:0);
 if(response.stats){(response.stats as typeof response.stats & {playerCount:number;liveRounds:number}).playerCount=loaded.playerCount;(response.stats as typeof response.stats & {playerCount:number;liveRounds:number}).liveRounds=loaded.liveRounds;}
 return response;
}

