import * as THREE from 'three';
const W=1080,H=1920; export const DUR=19;
const cfg=await (await fetch('/config.json')).json();
await Promise.all([document.fonts.load('700 100px Ruqaa','بيتك'),document.fonts.load('600 50px Cairo','عقارات')]);

/* ---------- time helpers ---------- */
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const p=(t,a,b)=>clamp((t-a)/(b-a));
const out=x=>1-Math.pow(1-x,3), inn=x=>x*x*x, io=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const back=x=>{const c=1.5;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const mix=(a,b,k)=>a+(b-a)*k;
const rand=(s=>()=>{s=(s*16807)%2147483647;return s/2147483647})(4242);
export const T={plan:[.55,3.4],sand:[4,5],found:[4.05,4.5],g:[4.5,7.7],slab1:8,u:[8.1,10.2],roof:10.5,fin:[11,12.8],dusk:[13,14.3],lights:13.5,door:[14.5,15.3],card:15.7};

/* ---------- renderer ---------- */
const gl=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
gl.setSize(W,H,false);gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFShadowMap;
gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.05;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(36,W/H,.5,300);
const C=h=>new THREE.Color(h);
const col={blue:C('#0e3a55'),sand:C('#d8b384'),dusk:C('#28324f')};
const hemi=new THREE.HemisphereLight('#dfeeff','#b08a5c',1.3);scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff0d2',3.2);sun.position.set(-9,17,13);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:60});
sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;sun.shadow.radius=3;scene.add(sun);
const std=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.85,...o});
const box=(w,h,d,m,x=0,y=0,z=0,par=scene)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.castShadow=b.receiveShadow=true;par.add(b);return b};

/* ---------- ground ---------- */
const flat=c=>std(c,{roughness:1});
const gBlue=new THREE.Mesh(new THREE.PlaneGeometry(400,400),flat(col.blue));gBlue.rotation.x=-Math.PI/2;gBlue.receiveShadow=true;scene.add(gBlue);
const gSand=new THREE.Mesh(new THREE.CircleGeometry(1,96),flat(col.sand));gSand.rotation.x=-Math.PI/2;gSand.position.y=.012;gSand.receiveShadow=true;scene.add(gSand);
const grid=new THREE.GridHelper(80,80,'#7fb4cc','#4f8ba8');grid.position.y=.006;grid.material.transparent=true;scene.add(grid);

/* ---------- the plan: walls shared by drawing and building ---------- */
const FH=3, C_H=.2, B_L=.5, SL=.3;
// a,b = ends; op = openings [from,to,bottom,top] measured along the wall
const ground=[
 {a:[-5,4],b:[5,4],op:[[.8,3.2,.8,2.6],[4.2,5.6,0,2.4],[6.7,9.3,.6,2.6]]},
 {a:[5,4],b:[5,-4],op:[[1,3.2,.8,2.6],[4.8,7,.8,2.6]]},
 {a:[5,-4],b:[-5,-4],op:[]},{a:[-5,-4],b:[-5,4],op:[]},
 {a:[-1.4,4],b:[-1.4,-4],op:[[1.2,2.4,0,2.2],[5.2,6.4,0,2.2]]},
 {a:[-1.4,0],b:[5,0],op:[[1,2.4,0,2.2]]},{a:[-5,-.6],b:[-1.4,-.6],op:[]}];
const UZ=4.9, UX=-1.6;
const upper=[
 {a:[UX,UZ],b:[5,UZ],op:[[1,5.6,.4,2.6]]},
 {a:[5,UZ],b:[5,-4],op:[[1.2,3.4,.8,2.6],[5.4,7.6,.8,2.6]]},
 {a:[5,-4],b:[UX,-4],op:[]},{a:[UX,-4],b:[UX,UZ],op:[[4.6,6.2,0,2.4]]},
 {a:[UX,.4],b:[5,.4],op:[[2,3.2,0,2.2]]}];
const len=w=>Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]);

/* bricks, running bond, openings respected on each course */
const bricks=[];
function lay(walls,y0,[t0,t1]){const n=Math.round(FH/C_H);
 for(const w of walls){const L=len(w),dx=(w.b[0]-w.a[0])/L,dz=(w.b[1]-w.a[1])/L,ang=-Math.atan2(dz,dx);
  for(let c=0;c<n;c++){const yb=c*C_H+.01;
   let spans=[[0,L]];
   for(const o of w.op)if(yb+.02>=o[2]&&yb+C_H*.5<o[3])spans=spans.flatMap(([s,e])=>[[s,Math.min(e,o[0])],[Math.max(s,o[1]),e]].filter(q=>q[1]-q[0]>.03));
   for(const[s,e]of spans){let x=s-(c%2?B_L/2:0);
    while(x<e-.01){const a=Math.max(x,s),b=Math.min(x+B_L,e);if(b-a>.04){const m=(a+b)/2;
      bricks.push({x:w.a[0]+dx*m,z:w.a[1]+dz*m,y:y0+c*C_H+C_H/2,l:b-a-.018,ang,t:mix(t0,t1,(c+m/L)/n)+rand()*.05,spin:(rand()-.5)*1.6,tone:rand()})}
     x+=B_L}}}}}
const Y1=.25, Y2=Y1+FH+SL, YR=Y2+FH;
lay(ground,Y1,T.g);lay(upper,Y2,T.u);
const bm=new THREE.InstancedMesh(new THREE.BoxGeometry(1,C_H-.016,.26),std('#ffffff',{roughness:.95}),bricks.length);
bm.castShadow=bm.receiveShadow=true;bm.frustumCulled=false;scene.add(bm);
bricks.forEach((b,i)=>bm.setColorAt(i,C('#d9a765').lerp(C(b.tone>.5?'#c98d4c':'#e6c08a'),Math.abs(b.tone-.5)*1.5)));
export const brickTimes=bricks.map(b=>b.t);
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),V=new THREE.Vector3(),S=new THREE.Vector3();
function placeBricks(t){bricks.forEach((b,i)=>{const k=p(t,b.t-.34,b.t);const f=1-inn(k)*.35-out(k)*.65;
  V.set(b.x,b.y+f*3.4,b.z);E.set(b.spin*f*.7,b.ang+b.spin*f,0);Q.setFromEuler(E);const s=k<=0?0:out(clamp(k*3));
  S.set(Math.max(1e-5,b.l*s),Math.max(1e-5,s),Math.max(1e-5,s));bm.setMatrixAt(i,M.compose(V,Q,S))});bm.instanceMatrix.needsUpdate=true}

/* plan drawing */
const ink=new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,toneMapped:false}),fine=new THREE.MeshBasicMaterial({color:'#8fd0ea',transparent:true,toneMapped:false});
const strokes=[];
function stroke(x1,z1,x2,z2,t0,t1,w=.05,m=ink){const L=Math.hypot(x2-x1,z2-z1),g=new THREE.BoxGeometry(L,.02,w);g.translate(L/2,0,0);
 const s=new THREE.Mesh(g,m);s.position.set(x1,.03,z1);s.rotation.y=-Math.atan2(z2-z1,x2-x1);scene.add(s);strokes.push({s,t0,t1})}
{ // outer walls first, one continuous pen stroke; then rooms, doors, furniture, dimensions
 const per=[[-5,4],[5,4],[5,-4],[-5,-4],[-5,4]],ts=[.55,.95,1.25,1.65,2];
 for(let i=0;i<4;i++)stroke(...per[i],...per[i+1],ts[i],ts[i+1],.13);
 const inn2=[[-4.7,3.7],[4.7,3.7],[4.7,-3.7],[-4.7,-3.7],[-4.7,3.7]];
 for(let i=0;i<4;i++)stroke(...inn2[i],...inn2[i+1],1.1+i*.22,1.5+i*.22,.05);
 for(const[i,w]of ground.slice(4).entries()){const o=w.op;let s=0,L=len(w),dx=(w.b[0]-w.a[0])/L,dz=(w.b[1]-w.a[1])/L;
  const seg=[];for(const q of o){seg.push([s,q[0]]);s=q[1]}seg.push([s,L]);
  seg.forEach(([a,b],j)=>stroke(w.a[0]+dx*a,w.a[1]+dz*a,w.a[0]+dx*b,w.a[1]+dz*b,2+i*.12+j*.1,2.35+i*.12+j*.1,.1))}
 const arc=(cx,cz,r,a0,a1,t0)=>{const n=10;for(let i=0;i<n;i++){const a=mix(a0,a1,i/n),b=mix(a0,a1,(i+1)/n);stroke(cx+Math.cos(a)*r,cz+Math.sin(a)*r,cx+Math.cos(b)*r,cz+Math.sin(b)*r,t0+i*.02,t0+.03+i*.02,.045,fine)}};
 arc(-.8,4,1.4,0,-Math.PI/2,2.3);arc(-1.4,2.8,1.2,0,-Math.PI/2,2.4);arc(-1.4,-1.2,1.2,Math.PI,Math.PI*1.5,2.5);arc(-.4,0,1.4,0,-Math.PI/2,2.55);
 const rect=(x,z,w,d,t0)=>{const q=[[x,z],[x+w,z],[x+w,z+d],[x,z+d],[x,z]];for(let i=0;i<4;i++)stroke(...q[i],...q[i+1],t0+i*.06,t0+.1+i*.06,.045,fine)};
 rect(1.4,1.1,2.4,1.5,2.4);rect(1.7,.35,1.8,.5,2.5);rect(1.7,2.85,1.8,.5,2.55);rect(-4.5,.4,2,2.2,2.6);rect(-4.4,.5,.8,.55,2.7);rect(2.2,-3.6,2.3,2.4,2.65);rect(-4.6,-3.5,1.1,2,2.7);rect(-3,-3.5,1.2,.7,2.8);
 // dimension lines
 const dim=(x1,z1,x2,z2,t0)=>{stroke(x1,z1,x2,z2,t0,t0+.35,.04,fine);const v=x1===x2;for(const[x,z]of[[x1,z1],[x2,z2]])stroke(x-(v?.25:0),z-(v?0:.25),x+(v?.25:0),z+(v?0:.25),t0+.1,t0+.25,.05,fine)};
 dim(-5,5.2,-1.4,5.2,2.7);dim(-1.4,5.2,5,5.2,2.85);dim(5.9,4,5.9,0,2.8);dim(5.9,0,5.9,-4,2.95);
}

/* ---------- slabs, finishes ---------- */
const conc=std('#c9c2b6'),white=std('#f4efe6',{roughness:.7}),dark=std('#2b2f33',{roughness:.5,metalness:.3}),wood=std('#8a4f2a',{roughness:.6});
const found=box(10.6,Y1,8.6,conc,0,Y1/2,0);
const slab1=new THREE.Group();scene.add(slab1);box(10.5,SL,8.5,conc,0,0,0,slab1);box(5-UX+.4,SL,1.4,conc,(5+UX)/2,0,4.55,slab1);
const roof=box(5-UX+.7,.32,UZ+4+.7,conc,(5+UX)/2,YR+.16,(UZ-4)/2);
const para=new THREE.Group();scene.add(para); // parapet + white frame around the upper volume
const pw=5-UX+.7,pd=UZ+4+.7,px=(5+UX)/2,pz=(UZ-4)/2;
for(const s of[-1,1]){box(pw,.7,.18,white,px,YR+.67,pz+s*(pd/2-.09),para);box(.18,.7,pd,white,px+s*(pw/2-.09),YR+.67,pz,para)}
const fin=[]; // {o, t, kind}
const add=(o,t,kind='pop',d=.4)=>{fin.push({o,t,kind,d,y:o.position.y,x:o.position.x,z:o.position.z});return o};
const frameUp=new THREE.Group();scene.add(frameUp);
box(.22,FH+.5,.7,white,UX-.12,Y2+FH/2,UZ+.12,frameUp);box(.22,FH+.5,.7,white,5.12,Y2+FH/2,UZ+.12,frameUp);
box(5-UX+.46,.24,.7,white,px,Y2-.12,UZ+.12,frameUp);box(5-UX+.46,.3,.7,white,px,YR+.1,UZ+.12,frameUp);add(frameUp,11.05,'front',.4);

const wins=[];
// a lit room seen through the glass: warm wall, ceiling lamp, curtains at the sides
const lit=sofa=>{const k=document.createElement('canvas');k.width=256;k.height=160;const x=k.getContext('2d');let g=x.createLinearGradient(0,0,0,160);g.addColorStop(0,'#ffc26a');g.addColorStop(.7,'#e88f3a');g.addColorStop(1,'#9a4f1f');x.fillStyle=g;x.fillRect(0,0,256,160);
 g=x.createRadialGradient(128,38,3,128,38,95);g.addColorStop(0,'rgba(255,244,205,1)');g.addColorStop(1,'rgba(255,220,150,0)');x.fillStyle=g;x.fillRect(0,0,256,160);
 if(sofa)for(const s of[0,1])for(let i=0;i<5;i++){x.fillStyle=i%2?'rgba(150,72,28,.75)':'rgba(190,100,42,.75)';x.fillRect(s?256-(i+1)*9:i*9,0,9,160)}
 if(sofa){x.fillStyle='rgba(90,42,18,.75)';x.fillRect(74,118,108,42);x.fillRect(66,128,124,32)}const t=new THREE.CanvasTexture(k);t.colorSpace=THREE.SRGBColorSpace;return t},room=lit(true),hallMap=lit(false);
function windows(walls,y0,t0){walls.forEach((w,wi)=>{const L=len(w),dx=(w.b[0]-w.a[0])/L,dz=(w.b[1]-w.a[1])/L;
 w.op.forEach((o,oi)=>{if(o[2]===0||wi>1)return;const g=new THREE.Group(),m=(o[0]+o[1])/2,ww=o[1]-o[0],hh=o[3]-o[2];
  g.position.set(w.a[0]+dx*m,y0+(o[2]+o[3])/2,w.a[1]+dz*m);g.rotation.y=-Math.atan2(dz,dx);
  const mat=std('#3d6478',{roughness:.12,metalness:.35,emissive:'#ffffff',emissiveMap:room,emissiveIntensity:0});
  box(ww,hh,.05,mat,0,0,0,g);const f=.09;
  for(const s of[-1,1]){box(ww+.1,f,.36,dark,0,s*(hh/2),0,g);box(f,hh,.36,dark,s*(ww/2),0,0,g)}
  const n=Math.max(1,Math.round(ww/1.2)-1);for(let i=1;i<=n;i++)box(.06,hh,.12,dark,-ww/2+ww*i/(n+1),0,0,g);
  box(ww+.4,.09,.5,white,0,-hh/2-.06,.05,g);
  scene.add(g);const i=wins.length;wins.push({mat,on:T.lights+[0,.5,.25,.75,1,.6,.85][i%7]});add(g,t0+i*.11,'slide',.35)})})}
windows(ground,Y1,11.1);windows(upper,Y2,11.1);
// door on a hinge, with a lit hall behind it
const hall=box(1.4,2.4,.05,new THREE.MeshBasicMaterial({color:'#ffe2b0',map:hallMap,toneMapped:false}),-.1,Y1+1.2,3.4);hall.castShadow=false;
const door=new THREE.Group();door.position.set(-.8,Y1,4.02);scene.add(door);box(1.38,2.38,.09,wood,.69,1.19,0,door);
for(let i=0;i<5;i++)box(1.2,.03,.02,dark,.69,.4+i*.4,.055,door);box(.06,.7,.08,std('#e8c27a',{metalness:.8,roughness:.25}),1.2,1.2,.1,door);
add(door,11.45,'pop');
// slat screen, steps, path, terrace rail, garden wall
const slats=new THREE.Group();slats.position.set(.95,Y1,4.22);scene.add(slats);for(let i=0;i<5;i++)box(.07,FH-.05,.14,wood,i*.15,(FH-.05)/2,0,slats);add(slats,11.6,'grow');
const steps=new THREE.Group();scene.add(steps);box(2.4,.13,1.3,white,-.1,.065,4.9,steps);box(2,.25,.7,white,-.1,.125,4.6,steps);add(steps,11.35,'grow');
const rail=new THREE.Group();rail.position.y=Y2;scene.add(rail);
{const gl2=std('#bfe0ea',{transparent:true,opacity:.35,roughness:.05});const a=box(3.3,.9,.05,gl2,-3.4,.5,4,rail),b=box(.05,.9,8,gl2,-5.05,.5,0,rail);a.castShadow=b.castShadow=false;box(3.4,.06,.09,dark,-3.4,.97,4,rail);box(.09,.06,8,dark,-5.05,.97,0,rail)}add(rail,11.8,'grow');
const path=[];for(let i=0;i<5;i++)path.push(add(box(2,.07,.8,white,-.1,.045,6+i*1),11.7+i*.09,'pop',.3));
const green=std('#5c7f3a'),leaf=std('#4b7536',{side:2}),trunk=std('#8b6a45');
const lawnL=box(4.2,.05,5,green,-3.7,.03,7.4),lawnR=box(4.6,.05,5,green,3.6,.03,7.4);add(lawnL,11.5,'grow');add(lawnR,11.6,'grow');
function palm(x,z,h,t){const g=new THREE.Group();g.position.set(x,0,z);for(let i=0;i<9;i++){const c=new THREE.Mesh(new THREE.CylinderGeometry(.2-.006*i,.15-.004*i,h/9,9),trunk);c.position.y=h/9*(i+.5);c.castShadow=true;g.add(c)}
 for(let k=0;k<15;k++){const a=k/15*Math.PI*2,sh=[],N=8,R=2.1+(k%3)*.2,up=k%2?.9:.35,pos=[],idx=[];
  for(let i=0;i<=N;i++){const u=i/N,r=u*R,y=h+up*Math.sin(u*2.2)-u*u*1.35,w=.24*Math.sin(Math.PI*Math.min(1,u*.92+.08));
   for(const s of[-1,0,1])pos.push(Math.cos(a)*r-Math.sin(a)*w*s,y-Math.abs(s)*w*.7,Math.sin(a)*r+Math.cos(a)*w*s);
   if(i<N){const b=i*3;idx.push(b,b+1,b+3,b+1,b+4,b+3,b+1,b+2,b+4,b+2,b+5,b+4)}}
  const ge=new THREE.BufferGeometry();ge.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));ge.setIndex(idx);ge.computeVertexNormals();const m=new THREE.Mesh(ge,leaf);m.castShadow=true;g.add(m)}
 scene.add(g);add(g,t,'grow',.55)}
palm(-4.6,7.4,4.6,11.9);palm(5.2,7.6,3.4,12.1);
for(const[x,z,r,t]of[[-2.2,5.6,.42,12],[-3.1,5.5,.5,12.05],[2,5.6,.45,12.1],[2.9,5.7,.36,12.15],[3.7,5.6,.48,12.2]]){const b=new THREE.Mesh(new THREE.IcosahedronGeometry(r,2),green);b.position.set(x,r*.7,z);b.castShadow=true;scene.add(b);add(b,t,'pop',.35)}

/* evening light */
const warm=[[-.1,2.2,5.6,30],[2.6,1.8,6,22],[1.8,5.2,6.6,20],[6.6,2.2,.8,18]].map(([x,y,z,i])=>{const l=new THREE.PointLight('#ffb35c',0,11,1.8);l.position.set(x,y,z);scene.add(l);return{l,i}});

/* ---------- camera ---------- */
// t, target x,y,z, distance, azimuth deg, elevation deg, picture shift (px down)
const keys=[[0,-1.2,0,1.6,26.5,0,84,60],[1.1,-.4,0,.6,30.5,7,80,100],[2.2,.2,0,.4,36,14,73,170],[3.7,.3,0,.3,38,20,62,170],[5,.2,1,0,39,31,36,200],[8,.2,2.2,0,40,42,27,230],[10.5,0,3,0,42,34,23,230],[12.7,0,2.9,.6,41,22,17,250],[14.2,0,2.9,1.4,36,12,11,260],[15.4,-.1,2.8,1.6,31,5,8,280],[16.5,0,3,1,42,14,11,400],[19,0,3,1,41,18,11,400]];
function camAt(t){let i=0;while(i<keys.length-2&&t>keys[i+1][0])i++;const a=keys[i],b=keys[i+1],h=b[0]-a[0],u=clamp((t-a[0])/h);
 const sl=(j,k)=>{if(j<=0||j>=keys.length-1)return 0;const l=keys[j-1],c=keys[j],r=keys[j+1],d1=(c[k]-l[k])/(c[0]-l[0]),d2=(r[k]-c[k])/(r[0]-c[0]);return d1*d2<=0?0:2*d1*d2/(d1+d2)};
 return a.slice(1).map((v,n)=>{const k=n+1,u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*v+(u3-2*u2+u)*h*sl(i,k)+(-2*u3+3*u2)*b[k]+(u3-u2)*h*sl(i+1,k)})}
const hit=(t,t0,a)=>t<t0?0:a*Math.exp(-(t-t0)*9)*Math.cos((t-t0)*55);

/* ---------- 2D layer ---------- */
const cv=document.getElementById('out'),c=cv.getContext('2d');c.direction='rtl';
const ink1='#ffffff',ink2='#23303a',ink3='#fff1d8';
const lines=[
 {t:[.0,2.02],w:['بيتك','يبدأ','بخط'],at:[-.3,-.1,.12],c:ink1},
 {t:[2.1,4.0],w:['والخط','يصير','خارطة'],at:[2.1,2.3,2.6],c:ink1},
 {t:[4.55,7.9],w:['نبنيه','طابوقة','طابوقة'],at:[4.55,5,5.5],c:ink2},
 {t:[8.05,10.9],w:['وطابق','فوق','طابق'],at:[8.05,8.5,9],c:ink2},
 {t:[11.05,13.1],w:['لآخر','تفصيلة'],at:[11.05,11.5],c:ink2},
 {t:[13.55,15.6],w:['وتستلم','المفتاح'],at:[13.55,14],c:ink3}];
const TY=430,SIZE=178;
function text(t){c.textBaseline='alphabetic';c.textAlign='right';
 for(const L of lines){if(t<L.t[0]-.01||t>L.t[1])continue;c.font=`700 ${SIZE}px Ruqaa`;const gap=SIZE*.26,ws=L.w.map(w=>c.measureText(w).width),tot=ws.reduce((a,b)=>a+b,0)+gap*(ws.length-1);
  const sc=Math.min(1,920/tot);let x=tot/2;const ex=inn(p(t,L.t[1]-.2,L.t[1]));
  c.save();c.translate(W/2,TY-ex*60);c.scale(sc,sc);
  L.w.forEach((w,i)=>{const k=p(t,L.at[i],L.at[i]+.32),e=out(k);if(k>0){c.save();c.globalAlpha=clamp(k*2.2)*(1-ex);if(e<.98)c.filter=`blur(${((1-e)*14).toFixed(1)}px)`;c.fillStyle=L.c;c.fillText(w,x,(1-e)*70);c.restore()}x-=ws[i]+gap});
  c.restore()}}
// the underline that leaves the sentence and becomes the first wall
function pen(t){if(t>1.5)return;const q=new THREE.Vector3(-5,.03,4).project(cam),ex=(q.x+1)/2*W,ey=(1-q.y)/2*H;
 const pts=[];for(let i=0;i<=30;i++)pts.push([mix(900,190,i/30),500+Math.sin(i/30*Math.PI)*10]);
 const x0=190,y0=500;for(let i=1;i<=40;i++){const u=i/40,m=1-u;pts.push([m*m*m*x0+3*m*m*u*40+3*m*u*u*(ex-60)+u*u*u*ex,m*m*m*y0+3*m*m*u*(y0+20)+3*m*u*u*(ey-260)+u*u*u*ey])}
 const head=mix(.12,1,io(p(t,-.12,.58))),tail=io(p(t,.8,1.45));const a=Math.floor(tail*70),b=Math.ceil(head*70);if(b-a<1)return;
 c.save();c.strokeStyle='#fff';c.lineWidth=11;c.lineCap=c.lineJoin='round';c.beginPath();pts.slice(a,b+1).forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();c.restore()}
function card(t){const a=T.card;if(t<a)return;c.textAlign='center';
 const row=(s,f,y,t0,fill)=>{const k=p(t,t0,t0+.45),e=out(k);if(!k)return;c.save();c.globalAlpha=clamp(k*2);if(e<.98)c.filter=`blur(${((1-e)*12).toFixed(1)}px)`;c.font=f;const w=c.measureText(s).width,sc=Math.min(1,900/w);c.translate(W/2,y+(1-e)*50);c.scale(sc,sc);c.fillStyle=fill;c.fillText(s,0,0);c.restore()};
 row(cfg.name,'700 170px Ruqaa',440,a,'#ffffff');row(cfg.tagline,'600 62px Cairo',592,a+.3,'#ffd79a');
 const k=out(p(t,a+.6,a+1));if(k>0){c.save();c.globalAlpha=k;c.font='700 58px Cairo';const w=Math.max(380,c.measureText(cfg.phone).width+110);c.fillStyle='#ffb95e';c.beginPath();c.roundRect(W/2-w/2,668+(1-k)*40,w,112,56);c.fill();c.fillStyle='#1c2338';c.direction=/[\u0600-\u06ff]/.test(cfg.phone)?'rtl':'ltr';c.fillText(cfg.phone,W/2,744+(1-k)*40);c.restore()}}

/* ---------- frame ---------- */
const tmp=new THREE.Color();
export function draw(t){
 const dk=io(p(t,...T.dusk)),sa=out(p(t,...T.sand));
 tmp.copy(col.sand).lerp(col.dusk,dk);gSand.material.color.copy(col.sand).lerp(C('#8b88a0'),dk);
 gSand.scale.setScalar(Math.max(.001,sa*sa*70));gSand.visible=t>T.sand[0];gBlue.material.color.copy(t>5.1?gSand.material.color:col.blue);
 const bg=t<5.1?col.blue:tmp;scene.background=bg.clone();scene.fog=t>5.1?new THREE.Fog(bg.clone(),60,130):null;
 grid.material.opacity=.45*(1-p(t,3.9,4.6))*p(t,-.6,.5);grid.visible=t<4.6;
 ink.opacity=1-p(t,4.6,5.2);fine.opacity=1-p(t,4,4.4);
 for(const s of strokes){const k=io(p(t,s.t0,s.t1));s.s.visible=k>0&&t<5.2;s.s.scale.x=Math.max(1e-4,k);s.s.position.y=mix(.03,Y1+.03,out(p(t,...T.found)))}
 const f=out(p(t,...T.found));found.visible=f>0;found.scale.y=Math.max(.001,f);found.position.y=Y1/2*f;
 placeBricks(t);
 const drop=(o,y,t0)=>{const k=p(t,t0-.4,t0);o.visible=k>0;o.position.y=y+(1-k*k)*9};
 drop(slab1,Y1+FH+SL/2,T.slab1);drop(roof,YR+.16,T.roof);
 {const k=p(t,T.roof+.05,T.roof+.45);para.visible=k>0;para.position.y=(1-back(k))*1.6;}
 for(const a of fin){const k=p(t,a.t,a.t+a.d);a.o.visible=k>0;const e=back(k);
  if(a.kind==='pop')a.o.scale.setScalar(Math.max(.001,e));
  if(a.kind==='grow')a.o.scale.set(Math.max(.001,out(k)),Math.max(.001,e),Math.max(.001,out(k)));
  if(a.kind==='front')a.o.position.z=a.z+(1-out(k))*6;
  if(a.kind==='slide'){const e2=out(k),ry=a.o.rotation.y;a.o.position.x=a.x+Math.sin(ry)*(1-e2)*3.5;a.o.position.z=a.z+Math.cos(ry)*(1-e2)*3.5;a.o.scale.setScalar(Math.max(.001,mix(.7,1,e2)))}}
 hall.visible=t>11.45;door.rotation.y=-io(p(t,...T.door))*1.75;
 sun.intensity=mix(3.2,.75,dk);sun.color.set('#fff0d2').lerp(C('#8fa6ff'),dk);hemi.intensity=mix(t<4?1.9:1.3,.62,dk);hemi.color.set('#dfeeff').lerp(C('#8c9be0'),dk);hemi.groundColor.set('#b08a5c').lerp(C('#3a3558'),dk);
 let on=0;for(const w of wins){const k=out(p(t,w.on,w.on+.12));w.mat.emissiveIntensity=k*1.05;w.mat.roughness=mix(.12,1,dk);w.mat.metalness=mix(.35,0,dk);w.mat.color.set('#3d6478').lerp(C('#1a2230'),dk);on+=k/wins.length}
 warm.forEach(({l,i},n)=>l.intensity=i*(n?on:Math.max(on*.5,p(t,...T.door)*1.4)));
 const[x,y,z,d,az,el,sh]=camAt(t),A=az*Math.PI/180,B=el*Math.PI/180;
 cam.position.set(x+d*Math.cos(B)*Math.sin(A),y+d*Math.sin(B),z+d*Math.cos(B)*Math.cos(A));cam.lookAt(x,y,z);
 cam.setViewOffset(W,H,0,-sh+hit(t,T.slab1,16)+hit(t,T.roof,20),W,H);cam.updateMatrixWorld();
 gl.render(scene,cam);
 c.globalAlpha=1;c.filter='none';c.drawImage(gl.domElement,0,0);
 // soft shade behind the words so they stay readable
 const g=c.createLinearGradient(0,0,0,760),a=t<4.2?.35:mix(0,.55,dk);g.addColorStop(0,`rgba(8,16,34,${a})`);g.addColorStop(1,'rgba(8,16,34,0)');c.fillStyle=g;c.fillRect(0,0,W,760);
 pen(t);text(t);card(t);
}
window.frame=(t,q=.95)=>{draw(t);return cv.toDataURL('image/jpeg',q).split(',')[1]};
window.meta={DUR,T,brickTimes,strokes:strokes.map(s=>s.t0),fin:fin.map(f=>[f.kind,f.t+f.d*.7]),wins:wins.map(w=>w.on),n:bricks.length};
if(!navigator.webdriver){const s=performance.now();(function l(){draw(((performance.now()-s)/1000)%DUR);requestAnimationFrame(l)})()}
window.ready=true;
