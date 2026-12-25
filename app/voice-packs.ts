export const voicePacks=[
 {id:'off',label:'Caller off',lang:'',rate:1,pitch:1,volume:0},
 {id:'indian',label:'Indian English',lang:'en-IN',rate:1.08,pitch:1.08,volume:1},
 {id:'hindi',label:'Hindi · हिन्दी',lang:'hi-IN',rate:1.04,pitch:1.06,volume:1},
 {id:'telugu',label:'Telugu · తెలుగు',lang:'te-IN',rate:1.04,pitch:1.06,volume:1},
 {id:'tamil',label:'Tamil · தமிழ்',lang:'ta-IN',rate:1.04,pitch:1.06,volume:1},
 {id:'kannada',label:'Kannada · ಕನ್ನಡ',lang:'kn-IN',rate:1.04,pitch:1.06,volume:1},
 {id:'malayalam',label:'Malayalam · മലയാളം',lang:'ml-IN',rate:1.04,pitch:1.06,volume:1},
 {id:'bengali',label:'Bengali · বাংলা',lang:'bn-IN',rate:1.04,pitch:1.06,volume:1},
 {id:'marathi',label:'Marathi · मराठी',lang:'mr-IN',rate:1.04,pitch:1.06,volume:1},
 {id:'gujarati',label:'Gujarati · ગુજરાતી',lang:'gu-IN',rate:1.04,pitch:1.06,volume:1},
 {id:'punjabi',label:'Punjabi · ਪੰਜਾਬੀ',lang:'pa-IN',rate:1.04,pitch:1.06,volume:1},
 {id:'original',label:'Original built-in English',lang:'en-US',rate:1,pitch:1,volume:1},
 {id:'clear',label:'Clear Indian English',lang:'en-IN',rate:.96,pitch:1,volume:1},
 {id:'calm',label:'Calm Indian English',lang:'en-IN',rate:.83,pitch:.9,volume:1},
 {id:'lively',label:'Lively Indian English',lang:'en-IN',rate:1.12,pitch:1.14,volume:1},
 {id:'bright',label:'Bright Indian English',lang:'en-IN',rate:1.18,pitch:1.18,volume:1},
 {id:'warm',label:'Warm Indian English',lang:'en-IN',rate:.98,pitch:.94,volume:1},
 {id:'crisp',label:'Crisp Indian English',lang:'en-IN',rate:1.14,pitch:1,volume:1},
] as const;
export type VoicePackId=typeof voicePacks[number]['id'];
const ones=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const tens=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
export function numberWords(number:number){if(!Number.isInteger(number)||number<1||number>90)throw Error('Caller number must be from 1 to 90.');return number<20?ones[number]:`${tens[Math.floor(number/10)]}${number%10?' '+ones[number%10]:''}`;}
const prefixes:Partial<Record<VoicePackId,string>>={hindi:'नंबर',telugu:'నంబర్',tamil:'எண்',kannada:'ಸಂಖ್ಯೆ',malayalam:'നമ്പർ',bengali:'নম্বর',marathi:'नंबर',gujarati:'નંબર',punjabi:'ਨੰਬਰ'};
export function callText(number:number,pack:VoicePackId){return prefixes[pack]?`${prefixes[pack]} ${number}`:`Number ${numberWords(number)}`;}
export function exactVoice<T extends {lang:string;name:string;localService?:boolean}>(voices:T[],pack:VoicePackId):T|undefined{const language=voicePacks.find(item=>item.id===pack)?.lang.toLowerCase();if(!language)return undefined;const exact=voices.filter(voice=>voice.lang.toLowerCase()===language);const base=language.slice(0,2);const candidates=exact.length?exact:voices.filter(voice=>voice.lang.toLowerCase().startsWith(base));return candidates.find(voice=>/natural|neural|google|microsoft/i.test(voice.name))||candidates.find(voice=>voice.localService)||candidates[0];}
export function chooseVoice<T extends {lang:string;name:string;localService?:boolean}>(voices:T[],pack:VoicePackId):T|undefined{return exactVoice(voices,pack)||exactVoice(voices,'indian')||voices[0];}
