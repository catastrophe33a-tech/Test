// node build.mjs [thumb]  ->  out/ma-ansah-bih.png (2160x2700)
import {createRequire} from 'module';import {mkdirSync} from 'fs';
const {chromium}=createRequire(import.meta.url)('playwright');
mkdirSync('out',{recursive:true});
const b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:2});
await p.goto(new URL('index.html',import.meta.url).href);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
await p.screenshot({path:'out/ma-ansah-bih.png'});
await p.screenshot({path:'out/check.png',scale:'css'});await b.close();
