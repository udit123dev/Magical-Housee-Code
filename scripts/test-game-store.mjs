import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';

const db=new DatabaseSync(':memory:');
for(const file of readdirSync('drizzle').filter(file=>file.endsWith('.sql')).sort().map(file=>'drizzle/'+file))for(const statement of readFileSync(file,'utf8').split('--> statement-breakpoint'))if(statement.trim())db.exec(statement);
function wrapper(sql,values=[]){return{bind(...args){return wrapper(sql,args)},async first(){return db.prepare(sql).all(...values)[0]||null},async all(){return{results:db.prepare(sql).all(...values)}},async run(){const result=db.prepare(sql).run(...values);return{meta:{changes:Number(result.changes)}}},execute(){const stmt=db.prepare(sql);return /^\s*(select|pragma)/i.test(sql)?{results:stmt.all(...values)}:{results:[],meta:stmt.run(...values)}}};}
const d1={prepare:sql=>wrapper(sql),async batch(commands){db.exec('BEGIN');try{const results=commands.map(command=>command.execute());db.exec('COMMIT');return results;}catch(error){db.exec('ROLLBACK');throw error;}}};
const transpile=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const moduleUrl=source=>'data:text/javascript;base64,'+Buffer.from(transpile(source)).toString('base64');
const source=name=>readFileSync('app/'+name+'.ts','utf8');
const levelUrl=moduleUrl(source('player-level'));
const avatarUrl=moduleUrl(source('avatar-config').replace("'./player-level'",JSON.stringify(levelUrl)));
const engineUrl=moduleUrl(source('engine').replace("'./avatar-config'",JSON.stringify(avatarUrl)));
const workersUrl=moduleUrl('export const env = {};');
const playerStorageUrl=moduleUrl(source('player-storage').replace("'cloudflare:workers'",JSON.stringify(workersUrl)));
const storeUrl=moduleUrl(source('game-store')
  .replace("'./engine'",JSON.stringify(engineUrl))
  .replace("'./player-storage'",JSON.stringify(playerStorageUrl)));
const {ensureGameStorage,loadGameState,saveGameState,gameView,serializeEventJoin}=await import(storeUrl);
const now=Date.now();
const player={id:'p1',name:'First',avatar:'⭐',coins:125,playerXp:0,giftPoints:0,seen:now,referral:'FIRST',weeklyXp:0};
const ticket={id:'t1',cells:[[1,2,3,4,5],[6,7,8,9,10],[11,12,13,14,15]],marks:[],powers:[],disqualified:false};
const round={id:'ROUND1',mode:'online',price:10,limit:5,host:'p1',created:now-1000,starts:now+30000,status:'waiting',order:Array.from({length:90},(_,i)=>i+1),members:{p1:[ticket]},returned:[]};
const legacy={players:{p1:player},rounds:[round],events:[],walletAudit:[],authLinks:{'google:p1':'p1'}};
db.prepare('INSERT INTO game_state(id,version,data) VALUES(?,?,?)').run('main',4,JSON.stringify(legacy));
await ensureGameStorage(d1);
assert.equal(db.prepare('SELECT data FROM game_state').get().data,'{}');
assert.equal(db.prepare('SELECT count(*) AS n FROM game_players').get().n,1);
assert.equal(db.prepare('SELECT count(*) AS n FROM game_rounds').get().n,1);
assert.equal(db.prepare('SELECT count(*) AS n FROM game_round_members').get().n,1);
assert.equal(db.prepare('SELECT player_id FROM game_auth_links').get().player_id,'p1');
const loaded=await loadGameState(d1,'google:p1',{admin:false,legacyId:'p1'});
assert.equal(loaded.state.players.p1.coins,125);
assert.equal(loaded.state.rounds[0].id,'ROUND1');
loaded.state.players.p1.coins+=20;
assert.equal(await saveGameState(d1,loaded),true);
assert.equal(JSON.parse(db.prepare('SELECT data FROM game_players WHERE id=?').get('p1').data).coins,145);
const stale=await loadGameState(d1,'google:p1',{admin:false,legacyId:'p1'});
const fresh=await loadGameState(d1,'google:p1',{admin:false,legacyId:'p1'});
fresh.state.players.p1.coins+=5;
assert.equal(await saveGameState(d1,fresh),true);
stale.state.players.p1.coins+=100;
assert.equal(await saveGameState(d1,stale),null);
assert.equal(JSON.parse(db.prepare('SELECT data FROM game_players WHERE id=?').get('p1').data).coins,150);
const response=gameView(await loadGameState(d1,'google:p1',{admin:false,legacyId:'p1'}),'p1',false);
assert.equal(response.player.coins,150);
for(let i=0;i<500;i++){const p={...player,id:`extra${i}`,name:`Extra ${i}`,seen:now-100000};db.prepare('INSERT INTO game_players(id,data,referral,name_key,weekly_xp,xp_week,seen) VALUES(?,?,?,?,?,?,?)').run(p.id,JSON.stringify(p),`CODE${i}`,p.name.toLowerCase(),0,null,p.seen);}
const bounded=await loadGameState(d1,'google:p1',{admin:false,legacyId:'p1'});
assert.equal(bounded.playerCount,501);
assert.ok(Object.keys(bounded.state.players).length<30);
const adminSearch=await loadGameState(d1,'google:p1',{admin:true,legacyId:'p1',search:'extra 42'});
assert.ok(adminSearch.state.players.extra42);
const insert=db.prepare('INSERT INTO game_players(id,data,referral,name_key,weekly_xp,xp_week,seen) VALUES(?,?,?,?,?,?,?)');
for(let i=500;i<9999;i++){const p={...player,id:`extra${i}`,name:`Extra ${i}`,seen:now-100000};insert.run(p.id,JSON.stringify(p),`CODE${i}`,p.name.toLowerCase(),0,null,p.seen);}
const atScale=await loadGameState(d1,'google:p1',{admin:false,legacyId:'p1'});
assert.equal(atScale.playerCount,10000);
assert.ok(Object.keys(atScale.state.players).length<30);
assert.equal(gameView(atScale,'p1',false).player.coins,150);
console.log('PASS: migration, stale-write rollback, bounded reads and view with 10,000 registered players.');

const {apply,called,emptyState,releaseClaimHold,validClaimMarks,tick}=await import(engineUrl);
const claims=emptyState();
const numbers=Array.from({length:15},(_,i)=>i+1);
const claimRound={...round,starts:now-15*4500,status:'playing',members:{}};
claims.rounds.push(claimRound);
for(const id of ['p1','p2']){
  claims.players[id]={...player,id,name:id};
  claimRound.members[id]=[{...ticket,id,marks:[...numbers]}];
}
assert.equal(validClaimMarks(ticket,numbers),true);
assert.equal(validClaimMarks(ticket,[90]),false);
assert.equal(validClaimMarks(ticket,Array(16).fill(1)),false);
const rejectedRound={...claimRound,claimHold:{id:'rejected',at:now,expires:now+12000}};
assert.deepEqual(called(rejectedRound,now+9000),numbers);
releaseClaimHold(rejectedRound,'rejected',now+9000);
assert.deepEqual(called(rejectedRound,now+9000),numbers);
assert.equal(called(rejectedRound,now+13500).at(-1),16);
claimRound.claimHold={id:'accepted',at:now,expires:now+12000};
assert.deepEqual(called(claimRound,now+9000),numbers);
apply(claims,'p1',{action:'claim',round:claimRound.id,ticket:'p1',marks:numbers},false,now);
releaseClaimHold(claimRound,'accepted',now+9000);
assert.equal(claimRound.ended,now);
assert.deepEqual(called(claimRound,now+9000),numbers);
assert.deepEqual(claimRound.winners.map(w=>[w.id,w.payout]),[['p1',10],['p2',10]]);
assert.throws(()=>apply(claims,'p2',{action:'claim',round:claimRound.id,ticket:'p2',marks:numbers},false,now+4500));
assert.equal(claimRound.ended,now);

const large=emptyState();
const capacity=1000;
const event={id:'large',start:now-2000,end:now+600000,price:0,prizeCoins:250,minPlayers:2,maxPlayers:capacity,maxTickets:5,countdownSeconds:30};
large.events.push(event);
for(let i=0;i<=capacity;i++){
  const id='event-player-'+i;
  large.players[id]={...player,id,eventPasses:1};
  const join=()=>apply(large,id,{action:'join',mode:'event',count:1},false,now);
  if(i===capacity)assert.throws(join,/full/);
  else join();
}
const eventRound=large.rounds[0];
assert.equal(Object.keys(eventRound.members).length,capacity);
assert.equal(large.players['event-player-'+capacity].eventPasses,1);
tick(large,eventRound.starts);
assert.equal(eventRound.status,'playing');
assert.equal(new Set(eventRound.order).size,90);
console.log('PASS: two-player shared claim, frozen caller, late claim rejection, and a 1,000-player event capacity fixture.');

for(const size of [100,1000]){
  const burstTime=Date.now();
  const burstEvent={...event,id:'burst-'+size,start:burstTime-2000,end:burstTime+600000,countdownSeconds:120};
  db.prepare('INSERT INTO game_events(id,start,end,data) VALUES(?,?,?,?)')
    .run(burstEvent.id,burstEvent.start,burstEvent.end,JSON.stringify(burstEvent));
  const ids=Array.from({length:size},(_,i)=>burstEvent.id+'-'+i);
  for(const id of ids){
    const p={...player,id,name:id,referral:id,eventPasses:2};
    insert.run(id,JSON.stringify(p),id,id,0,null,p.seen);
  }
  const action={action:'join',mode:'event',count:1};
  const join=id=>serializeEventJoin(async()=>{
    const loaded=await loadGameState(d1,id,{admin:false,action});
    apply(loaded.state,id,action,false,Date.now());
    assert.notEqual(await saveGameState(d1,loaded),null);
  });
  await Promise.all(ids.flatMap(id=>[join(id),join(id)]));
  const rounds=db.prepare("SELECT id,data FROM game_rounds WHERE mode='event'").all()
    .map(row=>JSON.parse(row.data)).filter(row=>row.eventId===burstEvent.id);
  assert.equal(rounds.length,1);
  assert.equal(Object.keys(rounds[0].members).length,size);
  for(const id of ids){
    const p=JSON.parse(db.prepare('SELECT data FROM game_players WHERE id=?').get(id).data);
    assert.equal(p.eventPasses,1);
    assert.equal(rounds[0].members[id].length,1);
  }
  assert.equal(rounds[0].passMembers.length,size);
  db.prepare('DELETE FROM game_round_members WHERE round_id=?').run(rounds[0].id);
  db.prepare('DELETE FROM game_rounds WHERE id=?').run(rounds[0].id);
  db.prepare('DELETE FROM game_events WHERE id=?').run(burstEvent.id);
  console.log('PASS: '+size+' concurrent players with duplicate submissions, exactly one Event Pass debited per player.');
}

const {limitGameAction}=await import(moduleUrl(source('game-rate-limit')));
const limitTime=300000;
const claimRequests=await Promise.all(Array.from({length:13},()=>limitGameAction(d1,'rate-player','claim',limitTime)));
assert.equal(claimRequests.filter(result=>result===null).length,12);
const limited=claimRequests.find(Boolean);
assert.equal(limited.status,429);
assert.equal(limited.headers.get('Retry-After'),'30');
assert.equal(await limitGameAction(d1,'rate-player','join',limitTime),null);
assert.equal(await limitGameAction(d1,'other-player','claim',limitTime),null);
assert.equal(await limitGameAction(d1,'rate-player','claim',limitTime+30000),null);
console.log('PASS: concurrent rate limit, independent entry bucket and account, and reset window.');
