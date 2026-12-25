const windowMs=30_000;
const limits={claim:12,entry:15,game:120} as const;
type Db=Pick<D1Database,'prepare'>;

const initialization=new WeakMap<Db,Promise<unknown>>();

export async function limitGameAction(db:Db,userId:string,action:string,now=Date.now()){
 let ready=initialization.get(db);
 if(!ready){
  ready=db.prepare('CREATE TABLE IF NOT EXISTS game_request_limits (account TEXT NOT NULL, bucket TEXT NOT NULL, window_start INTEGER NOT NULL, hits INTEGER NOT NULL, PRIMARY KEY(account,bucket))').run();
  initialization.set(db,ready);
  ready.catch(()=>initialization.delete(db));
 }
 await ready;

 const bucket=action==='claim'?'claim':action==='join'||action==='leave'||action==='start'?'entry':'game';
 const windowStart=Math.floor(now/windowMs)*windowMs;
 const row=await db.prepare(`
  INSERT INTO game_request_limits(account,bucket,window_start,hits) VALUES(?,?,?,1)
  ON CONFLICT(account,bucket) DO UPDATE SET
   hits=CASE WHEN excluded.window_start>window_start THEN 1 ELSE hits+1 END,
   window_start=MAX(window_start,excluded.window_start)
  WHERE excluded.window_start>window_start OR hits<?
  RETURNING hits
 `).bind(userId,bucket,windowStart,limits[bucket]).first();
 if(row)return null;

 return Response.json({error:'Too many game requests. Please wait a moment and try again.'},{
  status:429,
  headers:{'Cache-Control':'no-store','Retry-After':String(Math.ceil((windowStart+windowMs-now)/1000))},
 });
}
