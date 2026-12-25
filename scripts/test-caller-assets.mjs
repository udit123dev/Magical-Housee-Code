import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

let total=0;
for(let number=1;number<=90;number++){
 const clip=readFileSync(resolve('public/caller-voice/original',`${number}.wav`));
 assert.equal(clip.toString('ascii',0,4),'RIFF',`${number} is not a WAV`);
 assert.equal(clip.toString('ascii',8,12),'WAVE',`${number} is not a WAV`);
 assert.ok(clip.length>15000&&clip.length<200000,`${number} has an unexpected size`);
 total+=clip.length;
}
console.log(`PASS: all 90 bundled caller clips are valid WAV files (${(total/1048576).toFixed(1)} MiB).`);
