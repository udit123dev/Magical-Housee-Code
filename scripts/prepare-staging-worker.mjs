import {readFile,writeFile} from 'node:fs/promises';
const path='dist/server/wrangler.json';
const generated=JSON.parse(await readFile(path,'utf8'));
const staging=JSON.parse(await readFile('worker/wrangler.staging.json','utf8'));
if(staging.name!=='magical-housee-staging'||staging.d1_databases.length!==1||staging.d1_databases[0].database_id!=='7c7d079b-a46b-47fd-a888-a559aaf4e133')throw Error('Invalid staging binding');
await writeFile(path,JSON.stringify({...generated,name:staging.name,topLevelName:staging.name,vars:staging.vars,d1_databases:staging.d1_databases,workers_dev:true,routes:[],observability:staging.observability},null,2));
