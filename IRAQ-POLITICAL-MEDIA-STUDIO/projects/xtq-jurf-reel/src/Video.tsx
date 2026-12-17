import React from 'react';
import {
  AbsoluteFill, interpolate, useCurrentFrame,
} from 'remotion';
import {SCENES, VIDEO, Scene} from './scenes';
// Studio integration: shared brand chrome, bundled Arabic fonts and digit localisation from the engine.
import {BrandFrame} from '../../../engine/src/components/BrandFrame';
import {ensureFonts} from '../../../engine/src/brand/fonts';
import {tokens} from '../../../engine/src/brand/tokens';
import {localizeDigits} from '../../../shared/arabic.mjs';

ensureFonts();

const C = VIDEO.brand;
const SAFE = VIDEO.safeArea;
// Secondary tones derived from the studio palette (were hard-coded greys in the imported project).
const T = {
  surface: tokens.color.inkSoft,
  line: 'rgba(247,243,236,0.18)',
  lineSoft: 'rgba(247,243,236,0.10)',
  textSoft: 'rgba(247,243,236,0.82)',
  textDim: 'rgba(247,243,236,0.62)',
};
const d = (s: string) => localizeDigits(s, VIDEO.digits) as string;

const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};

const MapGraphic: React.FC = () => {
  const f = useCurrentFrame();
  const pulse = 1 + 0.22*Math.sin(f/7);
  return <svg width="820" height="620" viewBox="0 0 820 620" style={{position:'absolute',top:360,left:130,opacity:.72}}>
    <path d="M95 110 L220 70 L310 130 L420 92 L530 160 L680 130 L730 250 L665 330 L710 445 L570 520 L445 470 L340 540 L220 455 L120 480 L70 330 Z"
      fill={T.surface} stroke={T.line} strokeWidth="3"/>
    <path d="M130 260 C240 210 300 310 410 250 S590 220 680 300 M170 400 C300 350 430 430 620 370"
      fill="none" stroke={T.lineSoft} strokeWidth="5" strokeDasharray="9 15"/>
    <circle cx="430" cy="315" r={30*pulse} fill="none" stroke={C.red} strokeWidth="4" opacity=".45"/>
    <circle cx="430" cy="315" r="12" fill={C.red}/>
    <text x="430" y="370" fill={C.white} fontSize="25" textAnchor="middle" fontFamily={C.bodyFont}>JURF AL-SAKHAR</text>
    <text x="410" y="590" fill={C.muted} fontSize="17" textAnchor="middle" fontFamily={C.bodyFont}>ABSTRACT EDITORIAL MAP • NOT FOR NAVIGATION</text>
  </svg>;
};

const Visual: React.FC<{scene: Scene; localFrame: number}> = ({scene, localFrame}) => {
  const line = {position:'absolute' as const,left:120,right:120,top:570,height:2,background:T.line};
  if (scene.visual === 'map') return <MapGraphic/>;
  if (scene.visual === 'timeline') return <div style={{...line,top:630}}>
    <div style={{position:'absolute',right:0,top:-13,width:28,height:28,borderRadius:30,background:C.gold,boxShadow:`0 0 35px ${C.gold}`}}/>
    <div style={{position:'absolute',right:0,top:38,color:T.textDim,fontSize:22,fontFamily:C.bodyFont}}>{d('2014')}</div>
  </div>;
  if (scene.visual === 'pipeline') return <svg width="760" height="260" viewBox="0 0 760 260" style={{position:'absolute',top:470,left:160}}>
    <path d="M60 130 H260 V70 H470 V190 H700" fill="none" stroke={T.line} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M60 130 H260 V70 H470 V190 H700" fill="none" stroke={C.red} strokeWidth="3" strokeDasharray="12 18" strokeDashoffset={-localFrame*2}/>
    <circle cx="260" cy="130" r="17" fill={C.gold}/><circle cx="470" cy="190" r="17" fill={C.red}/>
    <text x="380" y="245" fill={C.muted} fontSize="18" textAnchor="middle" fontFamily={C.bodyFont}>ملف اقتصادي قيد التحقيق</text>
  </svg>;
  if (scene.visual === 'breaking') return <div style={{position:'absolute',top:470,left:SAFE.left,right:SAFE.right,borderTop:`2px solid ${C.red}`,borderBottom:`2px solid ${C.red}`,padding:'28px 20px',display:'flex',justifyContent:'space-around',alignItems:'center',background:T.surface}}>
    {['45','46','47'].map(n=><div key={n} style={{fontSize:68,fontWeight:900,color:C.white,fontFamily:C.font}}>{d(n)}</div>)}
    <div style={{position:'absolute',top:-19,right:20,background:C.red,color:C.white,padding:'6px 20px',fontSize:18,fontWeight:800,fontFamily:C.font}}>قرار حكومي</div>
  </div>;
  if (scene.visual === 'transfer') return <div style={{position:'absolute',top:520,left:170,right:170,height:190,display:'flex',alignItems:'center',justifyContent:'space-between',fontFamily:C.font}}>
    <div style={{border:`2px solid ${T.line}`,padding:24,borderRadius:18,color:T.textSoft,fontSize:25}}>تشكيلات ملغاة</div>
    <div style={{fontSize:58,color:C.gold,transform:`translateX(${Math.sin(localFrame/8)*8}px)`}}>←</div>
    <div style={{border:`2px solid ${C.gold}`,padding:24,borderRadius:18,color:C.white,fontSize:25}}>تشكيلات أخرى</div>
  </div>;
  return <div style={{position:'absolute',top:500,left:0,right:0,textAlign:'center',fontSize:22,color:C.muted,letterSpacing:4,fontFamily:C.bodyFont}}>THE STORY IS STILL DEVELOPING</div>;
};

const SceneLayer: React.FC<{scene: Scene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const local = frame-scene.from;
  const enter = interpolate(local,[0,12],[0,1],clamp);
  const exit = interpolate(local,[scene.duration-12,scene.duration],[1,0],clamp);
  const opacity = enter*exit;
  const y = interpolate(local,[0,14],[42,0],clamp);
  const accent = scene.accent === 'gold' ? C.gold : C.red;

  return <AbsoluteFill style={{opacity,background:C.background,fontFamily:C.font,direction:'rtl'}}>
    <div style={{position:'absolute',inset:0,background:`radial-gradient(ellipse at 50% 45%, ${T.surface} 0%, ${C.background} 68%)`}}/>
    <Visual scene={scene} localFrame={local}/>
    <div style={{position:'absolute',top:scene.visual==='map'?1010:850,left:SAFE.left,right:SAFE.right,transform:`translateY(${y}px)`}}>
      {scene.kicker && <div style={{fontSize:24,fontWeight:700,color:C.muted,marginBottom:26,letterSpacing:1}}>{d(scene.kicker)}</div>}
      {scene.date && <div style={{fontSize:42,fontWeight:900,color:accent,marginBottom:28}}>{d(scene.date)}</div>}
      <div style={{whiteSpace:'pre-line',fontSize:scene.visual==='question'?62:58,lineHeight:1.45,fontWeight:900,color:C.white,textShadow:'0 8px 30px #0008'}}>{d(scene.title)}</div>
      {scene.body && <div style={{whiteSpace:'pre-line',fontSize:scene.visual==='question'?42:36,lineHeight:1.7,fontWeight:600,fontFamily:C.bodyFont,color:scene.visual==='question'?C.gold:T.textSoft,marginTop:24,maxWidth:900}}>{d(scene.body)}</div>}
    </div>
  </AbsoluteFill>;
};

export const JurfReel: React.FC = () => {
  const frame = useCurrentFrame();
  const active = SCENES.find(s => frame >= s.from && frame < s.from+s.duration) ?? SCENES[SCENES.length-1];
  return <AbsoluteFill style={{background:C.background}}>
    <SceneLayer key={active.id} scene={active}/>
    {/* Studio brand chrome: XTQ REPORTS wordmark + category chip + RTL progress bar, inside the platform safe area. */}
    <BrandFrame category={VIDEO.category}/>
  </AbsoluteFill>;
};
