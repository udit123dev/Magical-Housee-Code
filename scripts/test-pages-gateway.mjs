import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=async path=>import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
const {onRequest}=await load('functions/[[path]].ts');
const {readGameAction}=await load('app/api-request.ts');
const frontend='https://preview.example.pages.dev';
const backend='https://backend.example.com';
const env={APPROVED_WEB_ORIGINS:frontend,BACKEND_ORIGIN:backend};
const next=async()=>new Response('missing',{status:404});
const originalFetch=globalThis.fetch;
let seen;
globalThis.fetch=async (url,options)=>{
 seen={url:String(url),options};
 return Response.json({ok:true},{headers:{'Set-Cookie':'session=private','Access-Control-Allow-Origin':'*'}});
};
try {
 const req=new Request(frontend+'/api/game',{method:'POST',headers:{Origin:frontend,Authorization:'Bearer test-token','Content-Type':'application/json','oai-authenticated-user-id':'forged',Cookie:'legacy=private'},body:'{"action":"join"}'});
 const forwarded=await onRequest({request:req,env,next});
 assert.equal(forwarded.status,200);
 assert.equal(seen.url,backend+'/api/game');
 assert.equal(seen.options.headers.get('origin'),backend);
 assert.equal(seen.options.headers.get('authorization'),'Bearer test-token');
 assert.equal(seen.options.headers.has('oai-authenticated-user-id'),false);
 assert.equal(seen.options.headers.has('cookie'),false);
 assert.equal(forwarded.headers.get('cache-control'),'private, no-store');
 assert.equal(forwarded.headers.has('set-cookie'),false);
 assert.equal(forwarded.headers.has('access-control-allow-origin'),false);
 assert.equal((await onRequest({request:new Request(frontend+'/api/game',{headers:{Origin:'https://unapproved.example'}}),env,next})).status,403);
 assert.equal((await onRequest({request:new Request('https://unapproved.example/api/game'),env,next})).status,403);
 assert.equal((await onRequest({request:new Request(frontend+'/api/game'),env:{APPROVED_WEB_ORIGINS:frontend},next})).status,503);
 assert.equal((await readGameAction(new Request(backend+'/api/game',{method:'POST',headers:{Authorization:'Bearer test-token','Content-Type':'application/json'},body:'{"action":"join"}'}))).action,'join');
 await assert.rejects(()=>readGameAction(new Request(backend+'/api/game',{method:'POST',headers:{Origin:'https://unapproved.example',Authorization:'Bearer test-token','Content-Type':'application/json'},body:'{"action":"join"}'})),{status:403});
 console.log('PASS: gateway origin isolation, header stripping, forwarding, cache, and native input checks.');
} finally {globalThis.fetch=originalFetch;}
