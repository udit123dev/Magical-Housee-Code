import {cp, mkdir, writeFile} from 'node:fs/promises';
await mkdir('pages-dist', {recursive:true});
await cp('public','pages-dist',{recursive:true,force:true});
await writeFile('pages-dist/_routes.json', JSON.stringify({version:1,include:['/*'],exclude:[]}));
