// node render.mjs                 -> work/picture.mp4 (all frames)
// node render.mjs --last          -> only the last quarter (name, phone), then joins
// node render.mjs --stills 1,5.5  -> work/still-*.jpg
import http from 'http';import fs from 'fs';import path from 'path';import{spawn}from'child_process';import{createRequire}from'module';
const require=createRequire(import.meta.url);let pw;try{pw=require('playwright')}catch{pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright')}
const root=path.dirname(new URL(import.meta.url).pathname),FPS=60,WORKERS=+(process.env.WORKERS||4);
const type={'.html':'text/html','.js':'text/javascript','.json':'application/json','.ttf':'font/ttf'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':type[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(0,'127.0.0.1');
await new Promise(r=>srv.once('listening',r));const url=`http://127.0.0.1:${srv.address().port}/src/index.html`;
if(process.argv.includes('--serve')){console.log(url);await new Promise(()=>{})}
fs.mkdirSync(root+'/work',{recursive:true});
const open=async()=>{const b=await pw.chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const g=await b.newPage({viewport:{width:540,height:960}});g.on('pageerror',e=>console.error('page:',e.message));g.on('console',m=>m.type()==='error'&&console.error('console:',m.text()));await g.goto(url);await g.waitForFunction('window.ready',null,{timeout:60000});return{b,g}};
const si=process.argv.indexOf('--stills');
if(si>0){const{b,g}=await open();fs.writeFileSync(root+'/work/meta.json',JSON.stringify(await g.evaluate('window.meta')));for(const t of process.argv[si+1].split(',')){const s=Date.now();fs.writeFileSync(`${root}/work/still-${(+t).toFixed(2).padStart(5,'0')}.jpg`,Buffer.from(await g.evaluate(t=>window.frame(t),+t),'base64'));console.log(t,Date.now()-s,'ms')}await b.close();srv.close();process.exit()}
const first=await open();const meta=await first.g.evaluate('window.meta');fs.writeFileSync(root+'/work/meta.json',JSON.stringify(meta));await first.b.close();
const N=Math.round(meta.DUR*FPS),per=Math.ceil(N/WORKERS);
await Promise.all([...Array(WORKERS)].map(async(_,w)=>{if(process.argv.includes('--last')&&w<WORKERS-1)return;const{b,g}=await open();const ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-c:v','mjpeg','-r',FPS,'-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','medium','-crf','15','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',`${root}/work/seg${w}.mp4`],{stdio:['pipe','inherit','inherit']});
 for(let i=w*per;i<Math.min(N,(w+1)*per);i++){const d=Buffer.from(await g.evaluate(t=>window.frame(t,.97),i/FPS),'base64');if(!ff.stdin.write(d))await new Promise(r=>ff.stdin.once('drain',r));if(i%60===0)console.log('frame',i)}
 ff.stdin.end();await new Promise((r,j)=>ff.on('close',c=>c?j(Error('ffmpeg '+c)):r()));await b.close()}));
fs.writeFileSync(root+'/work/list.txt',[...Array(WORKERS)].map((_,w)=>`file seg${w}.mp4`).join('\n'));
await new Promise(r=>spawn('ffmpeg',['-y','-v','error','-f','concat','-i',root+'/work/list.txt','-c','copy',root+'/work/picture.mp4'],{stdio:'inherit'}).on('close',r));srv.close();console.log('done',N,'frames');
