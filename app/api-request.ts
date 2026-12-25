export class RequestInputError extends Error {
 readonly status:number;
 constructor(message:string,status=400){super(message);this.status=status;}
}

export async function readLimitedBody(request:Request,limit:number){
 const declared=request.headers.get('content-length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>limit))throw new RequestInputError('Request is too large.',413);
 const reader=request.body?.getReader();
 if(!reader)return new Uint8Array();
 const chunks:Uint8Array[]=[];
 let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>limit){await reader.cancel();throw new RequestInputError('Request is too large.',413);}
   chunks.push(value);
  }
 }finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);
 let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 return bytes;
}

export function requireSameOrigin(request:Request){
 const origin=request.headers.get('origin');
 // Native clients use bearer authorization and have no browser Origin.
 if(origin===new URL(request.url).origin||origin===null&&/^Bearer [A-Za-z0-9._~-]{1,8192}$/.test(request.headers.get('authorization')||''))return;
 throw new RequestInputError('Request origin is not allowed.',403);
}

export async function readJsonBody(request:Request,limit=16_384){
 requireSameOrigin(request);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw new RequestInputError('Expected a JSON request.',415);
 try{const body=await readLimitedBody(request,limit);return JSON.parse(new TextDecoder().decode(body));}
 catch(error){if(error instanceof RequestInputError)throw error;throw new RequestInputError('Invalid JSON request.');}
}

const actions=new Set(['profile','mobile','spin','redeemPass','dailyClaim','claimWeeklyChallenge','equipTitle','join','leave','return','start','roomReady','roomStartRequest','roomRemove','heartbeat','marks','mark','power','claim','adminPlayerHistory','restrictPlayer','wallet','event','updateEvent','deleteEvent','upi']);

export async function readGameAction(request:Request){
 const value:unknown=await readJsonBody(request);
 if(!value||typeof value!=='object'||Array.isArray(value)||!('action' in value)||typeof value.action!=='string'||!actions.has(value.action))throw new RequestInputError('Unknown or invalid game action.');
 return value as Record<string,unknown> & {action:string};
}

