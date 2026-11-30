// R2140: let only the target lab's editor iframe load its fixed draft photo origin.
import fs from 'node:fs';
const path='dist/api/server.js';
let s=fs.readFileSync(path,'utf8');
const marker='/* R2140 Mosbat One preview image policy */';
if(!s.includes(marker)){
 const anchor="import {renderLabPage} from './lab-site-content.js';";
 if(s.split(anchor).length!==2)throw Error('R2140 render import');
 s=s.replace(anchor,anchor+"\nimport {isMosbatOneLab} from './lab-site-mosbat-one.js';");
 const old="img-src 'self' data:; font-src 'self'; base-uri 'none'; frame-ancestors 'self'";
 if(s.split(old).length!==2)throw Error('R2140 preview CSP anchor');
 s=s.replace(old,"img-src 'self' data:\"+(isMosbatOneLab(state.lab)?\" https://thumb.wikimedia.org\":\"\")+\"; font-src 'self'; base-uri 'none'; frame-ancestors 'self'");
 s=s.replace(anchor,marker+'\n'+anchor);
 fs.writeFileSync(path,s);
}
console.log('[R2140] dedicated Mosbat One editor preview policy');
