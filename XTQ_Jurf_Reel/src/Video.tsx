import React from 'react';
import {
  AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig,
} from 'remotion';
import {SCENES, VIDEO, Scene, Broll} from './scenes';

const C = VIDEO.brand;

const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};

const Wordmark: React.FC = () => (
  <div style={{position:'absolute',top:72,left:84,display:'flex',alignItems:'center',gap:18}}>
    <div style={{width:7,height:48,background:C.red,borderRadius:8}} />
    <div style={{fontFamily:'Arial, sans-serif',fontWeight:900,fontSize:28,letterSpacing:2,color:C.white}}>
      XTQ <span style={{fontWeight:500,fontSize:19,color:'#B8C0CC'}}>REPORTS</span>
    </div>
  </div>
);

const Progress: React.FC = () => {
  const f = useCurrentFrame();
  return <div style={{position:'absolute',left:84,right:84,bottom:82,height:5,background:'#263142',borderRadius:10,overflow:'hidden'}}>
    <div style={{height:'100%',width:`${(f/899)*100}%`,background:C.red,borderRadius:10}} />
  </div>;
};

const CREAM = '#F3EAD7';
// fine uncoated-paper fiber (SVG noise) and printed halftone dots
const GRAIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .22 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`;
const HALFTONE = 'radial-gradient(circle, #000 1.1px, transparent 1.6px) 0 0 / 7px 7px';

// Collage B-roll: assemble from an empty color field, piece by piece.
// slab (frames 0-10) -> cut-out snaps in (6-24) -> tape (16-22)
const BrollLayer: React.FC<{b: Broll; local: number}> = ({b, local}) => {
  const {fps} = useVideoConfig();
  const slab = interpolate(local, [0, 10], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const drop = spring({frame: local - 6, fps, config: {damping: 14, stiffness: 140, mass: 0.8}});
  const tape = interpolate(local, [16, 22], [0, 1], clamp);
  const y = interpolate(drop, [0, 1], [-160, 0]);
  const rot = interpolate(drop, [0, 1], [b.rotate - 9, b.rotate]);
  const imgFilter = [
    b.soften ? `blur(${b.soften}px)` : '',
    b.cutout ? `drop-shadow(0 0 1.5px ${CREAM}) drop-shadow(0 0 1.5px ${CREAM}) drop-shadow(0 12px 14px rgba(0,0,0,.35))` : '',
  ].join(' ').trim() || undefined;

  return <>
    <div style={{position:'absolute', left:VIDEO.safeArea.side, right:VIDEO.safeArea.side, top:b.top, height:b.height,
      background:b.field, transformOrigin:'50% 0%', transform:`scaleY(${slab})`, boxShadow:'0 18px 40px rgba(0,0,0,.45)'}}>
      <div style={{position:'absolute', inset:0, background:GRAIN, opacity:.9}}/>
    </div>
    <div style={{position:'absolute', left:(VIDEO.width - b.pieceWidth) / 2, top:b.top + b.height / 2, width:b.pieceWidth,
      transform:`translateY(-50%) translateY(${y}px) rotate(${rot}deg)`, opacity: local < 6 ? 0 : 1}}>
      <div style={{position:'relative', ...(b.cutout ? {} : {border:`6px solid ${CREAM}`, boxShadow:'0 14px 24px rgba(0,0,0,.4)'})}}>
        <Img src={staticFile(b.src)} style={{width:'100%', display:'block', filter:imgFilter}}/>
        {!b.cutout && <div style={{position:'absolute', inset:0, background:HALFTONE, opacity:.10, mixBlendMode:'multiply'}}/>}
      </div>
      {b.tape && <div style={{position:'absolute', top:-22, left:'50%', width:150, height:40, marginLeft:-75,
        background:'rgba(240,232,214,.82)', transform:`rotate(${-b.rotate * 1.5 - 3}deg) scaleX(${tape})`, boxShadow:'0 2px 4px rgba(0,0,0,.2)'}}/>}
    </div>
  </>;
};

// Only the decision scene keeps a graphic over the collage: the 45/46/47 bar.
const Visual: React.FC<{scene: Scene; localFrame: number}> = ({scene, localFrame}) => {
  if (scene.visual !== 'breaking') return null;
  const inn = interpolate(localFrame, [20, 32], [0, 1], clamp);
  return <div style={{position:'absolute',top:660,left:84,right:84,borderTop:`2px solid ${C.red}`,borderBottom:`2px solid ${C.red}`,padding:'18px 20px',display:'flex',justifyContent:'space-around',alignItems:'center',background:'#151C29EE',opacity:inn,transform:`translateY(${(1-inn)*24}px)`}}>
    {['45','46','47'].map(n=><div key={n} style={{fontSize:60,fontWeight:900,color:C.white,fontFamily:C.font}}>{n}</div>)}
    <div style={{position:'absolute',top:-19,right:20,background:C.red,color:C.white,padding:'6px 20px',fontSize:18,fontWeight:800}}>قرار حكومي</div>
  </div>;
};

const SceneLayer: React.FC<{scene: Scene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const local = frame-scene.from;
  const enter = interpolate(local,[0,12],[0,1],clamp);
  const exit = interpolate(local,[scene.duration-12,scene.duration],[1,0],clamp);
  const opacity = enter*exit;
  const y = interpolate(local,[0,14],[42,0],clamp);
  const accent = scene.accent === 'gold' ? C.gold : C.red;

  return <AbsoluteFill style={{opacity,background:C.background,fontFamily:C.font,direction:'rtl'}}>
    <div style={{position:'absolute',inset:0,background:'radial-gradient(ellipse at 50% 45%, #172235 0%, #0B0F19 68%)'}}/>
    <Wordmark/>
    <BrollLayer b={scene.broll} local={local}/>
    <Visual scene={scene} localFrame={local}/>
    <div style={{position:'absolute',top:scene.visual==='map'?1010:850,left:VIDEO.safeArea.side,right:VIDEO.safeArea.side,transform:`translateY(${y}px)`}}>
      {scene.kicker && <div style={{fontSize:24,fontWeight:700,color:C.muted,marginBottom:26,letterSpacing:1}}>{scene.kicker}</div>}
      {scene.date && <div style={{fontSize:42,fontWeight:900,color:accent,marginBottom:28}}>{scene.date}</div>}
      <div style={{fontSize:scene.visual==='question'?62:58,lineHeight:1.45,fontWeight:900,color:C.white,textShadow:'0 8px 30px #0008'}}>{scene.title}</div>
      {scene.body && <div style={{fontSize:scene.visual==='question'?42:36,lineHeight:1.7,fontWeight:600,color:scene.visual==='question'?C.gold:'#D5DCE6',marginTop:24,maxWidth:900}}>{scene.body}</div>}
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
