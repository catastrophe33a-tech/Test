import React from 'react';
import {
  AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig,
} from 'remotion';
import {SCENES, VIDEO, Scene} from './scenes';
import {loadLocalFonts} from './fonts';

loadLocalFonts();

const C = VIDEO.brand;

const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};

const Wordmark: React.FC = () => (
  <div style={{position:'absolute',top:72,left:84,display:'flex',alignItems:'center',gap:18}}>
    <div style={{width:7,height:48,background:C.red,borderRadius:8}} />
    <div style={{fontFamily:C.font,fontWeight:900,fontSize:28,letterSpacing:2,color:C.white}}>
      XTQ <span style={{fontFamily:C.script,fontWeight:400,fontSize:34,letterSpacing:0,color:'#B8C0CC'}}>Reports</span>
    </div>
  </div>
);

const Progress: React.FC = () => {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const progress = Math.min(1, f / Math.max(1, durationInFrames - 1));
  return <div style={{position:'absolute',left:84,right:84,bottom:82,height:5,background:'#263142',borderRadius:10,overflow:'hidden'}}>
    <div style={{height:'100%',width:`${progress*100}%`,background:C.red,borderRadius:10}} />
  </div>;
};

const MapGraphic: React.FC = () => {
  const f = useCurrentFrame();
  const pulse = 1 + 0.22*Math.sin(f/7);
  return <svg width="820" height="620" viewBox="0 0 820 620" style={{position:'absolute',top:360,left:130,opacity:.72}}>
    <path d="M95 110 L220 70 L310 130 L420 92 L530 160 L680 130 L730 250 L665 330 L710 445 L570 520 L445 470 L340 540 L220 455 L120 480 L70 330 Z"
      fill="#111C2C" stroke="#314158" strokeWidth="3"/>
    <path d="M130 260 C240 210 300 310 410 250 S590 220 680 300 M170 400 C300 350 430 430 620 370"
      fill="none" stroke="#25364C" strokeWidth="5" strokeDasharray="9 15"/>
    <circle cx="430" cy="315" r={30*pulse} fill="none" stroke={C.red} strokeWidth="4" opacity=".45"/>
    <circle cx="430" cy="315" r="12" fill={C.red}/>
    <text x="430" y="370" fill="#E5E7EB" fontSize="25" fontWeight="700" textAnchor="middle" fontFamily={C.font}>JURF AL-SAKHAR</text>
    <text x="410" y="590" fill="#66758A" fontSize="17" textAnchor="middle" fontFamily={C.font}>ABSTRACT EDITORIAL MAP • NOT FOR NAVIGATION</text>
  </svg>;
};

const Visual: React.FC<{scene: Scene; localFrame: number}> = ({scene, localFrame}) => {
  const line = {position:'absolute' as const,left:120,right:120,top:570,height:2,background:'#344256'};
  if (scene.visual === 'map') return <MapGraphic/>;
  if (scene.visual === 'timeline') return <div style={{...line,top:630}}>
    <div style={{position:'absolute',right:0,top:-13,width:28,height:28,borderRadius:30,background:C.gold,boxShadow:'0 0 35px #F59E0B'}}/>
    <div style={{position:'absolute',right:0,top:38,color:'#AAB4C2',fontSize:22,fontFamily:C.font,fontWeight:700}}>2014</div>
  </div>;
  if (scene.visual === 'pipeline') return <svg width="760" height="260" viewBox="0 0 760 260" style={{position:'absolute',top:470,left:160}}>
    <path d="M60 130 H260 V70 H470 V190 H700" fill="none" stroke="#344256" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M60 130 H260 V70 H470 V190 H700" fill="none" stroke={C.red} strokeWidth="3" strokeDasharray="12 18" strokeDashoffset={-localFrame*2}/>
    <circle cx="260" cy="130" r="17" fill={C.gold}/><circle cx="470" cy="190" r="17" fill={C.red}/>
    <text x="380" y="245" fill="#8793A5" fontSize="18" fontWeight="600" textAnchor="middle" fontFamily={C.font}>ملف اقتصادي قيد التحقيق</text>
  </svg>;
  if (scene.visual === 'breaking') return <div style={{position:'absolute',top:470,left:84,right:84,borderTop:`2px solid ${C.red}`,borderBottom:`2px solid ${C.red}`,padding:'28px 20px',display:'flex',justifyContent:'space-around',alignItems:'center',background:'#151C29'}}>
    {['45','46','47'].map(n=><div key={n} style={{fontSize:72,fontWeight:700,color:C.white,fontFamily:C.display}}>{n}</div>)}
    <div style={{position:'absolute',top:-19,right:20,background:C.red,color:C.white,padding:'6px 20px',fontSize:18,fontWeight:800}}>قرار حكومي</div>
  </div>;
  if (scene.visual === 'transfer') return <div style={{position:'absolute',top:520,left:170,right:170,height:190,display:'flex',alignItems:'center',justifyContent:'space-between'}}>
    <div style={{border:'2px solid #4B5563',padding:24,borderRadius:18,color:'#D1D5DB',fontSize:25}}>تشكيلات ملغاة</div>
    <div style={{fontSize:58,color:C.gold,transform:`translateX(${Math.sin(localFrame/8)*8}px)`}}>←</div>
    <div style={{border:`2px solid ${C.gold}`,padding:24,borderRadius:18,color:C.white,fontSize:25}}>تشكيلات أخرى</div>
  </div>;
  return <div style={{position:'absolute',top:500,left:0,right:0,textAlign:'center',fontSize:22,color:'#8D98A8',letterSpacing:4}}>THE STORY IS STILL DEVELOPING</div>;
};

const SceneLayer: React.FC<{scene: Scene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const local = frame-scene.from;
  const fade = Math.max(1, Math.min(12, Math.floor(scene.duration/2)));
  const enter = interpolate(local,[0,fade],[0,1],clamp);
  const exit = interpolate(local,[scene.duration-fade,scene.duration],[1,0],clamp);
  const opacity = enter*exit;
  const y = interpolate(local,[0,14],[42,0],clamp);
  const accent = scene.accent === 'gold' ? C.gold : C.red;

  return <AbsoluteFill style={{opacity,background:C.background,fontFamily:C.font,direction:'rtl'}}>
    <div style={{position:'absolute',inset:0,background:'radial-gradient(ellipse at 50% 45%, #172235 0%, #0B0F19 68%)'}}/>
    <Wordmark/>
    <Visual scene={scene} localFrame={local}/>
    <div style={{position:'absolute',top:scene.visual==='map'?1010:850,left:VIDEO.safeArea.side,right:VIDEO.safeArea.side,transform:`translateY(${y}px)`}}>
      {scene.kicker && <div style={{fontFamily:C.calligraphy,fontSize:34,fontWeight:700,color:C.muted,marginBottom:22}}>{scene.kicker}</div>}
      {scene.date && <div style={{fontFamily:C.display,fontSize:44,fontWeight:700,color:accent,marginBottom:28}}>{scene.date}</div>}
      <div style={{fontFamily:C.display,fontSize:scene.visual==='question'?64:60,lineHeight:1.45,fontWeight:700,color:C.white,textShadow:'0 8px 30px #0008'}}>{scene.title}</div>
      {scene.body && <div style={{fontFamily:scene.visual==='question'?C.calligraphy:C.font,fontSize:scene.visual==='question'?46:36,lineHeight:1.7,fontWeight:scene.visual==='question'?700:600,color:scene.visual==='question'?C.gold:'#D5DCE6',marginTop:24,maxWidth:900}}>{scene.body}</div>}
    </div>
    <div style={{position:'absolute',bottom:140,left:84,right:84,display:'flex',justifyContent:'space-between',fontSize:18,color:'#738096',direction:'ltr'}}>
      <span>XTQ REPORTS</span><span>{String(Math.floor((scene.from+scene.duration)/fps)).padStart(2,'0')}s</span>
    </div>
    <Progress/>
  </AbsoluteFill>;
};

export const JurfReel: React.FC = () => {
  const frame = useCurrentFrame();
  const active = SCENES.find(s => frame >= s.from && frame < s.from+s.duration) ?? SCENES[SCENES.length-1];
  return <AbsoluteFill style={{background:C.background}}>
    <SceneLayer key={active.id} scene={active}/>
  </AbsoluteFill>;
};
