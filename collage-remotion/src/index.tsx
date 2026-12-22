import React from 'react';
import {AbsoluteFill, Composition, Easing, Img, interpolate, registerRoot, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Reel} from './Reel';
import {total} from './reel-data.mjs';
import {Piece, scene} from './scene';

const FPS = 30;
const STEP = 3; // hold each pose for 3 frames: 10 poses per second, a stop-motion feel
const KEYLINE = '#F4EAD5';

const offsets = {left: [-1300, 0], right: [1300, 0], top: [0, -2100], bottom: [0, 2100]} as const;

const PaperPiece: React.FC<{piece: Piece}> = ({piece}) => {
  const {fps} = useVideoConfig();
  const frame = Math.floor(useCurrentFrame() / STEP) * STEP;
  const p = interpolate(frame, [piece.at * fps, (piece.at + 0.6) * fps], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.back(1.1)),
  });
  if (frame < piece.at * fps) return null;
  const [dx, dy] = offsets[piece.from];
  const k = 5;
  const keyline = [[k, 0], [-k, 0], [0, k], [0, -k]].map(([x, y]) => `drop-shadow(${x}px ${y}px 0 ${KEYLINE})`).join(' ');
  return (
    <div
      style={{
        position: 'absolute',
        left: piece.x,
        top: piece.y,
        width: piece.width,
        transform: `translate(-50%, -50%) translate(${dx * (1 - p)}px, ${dy * (1 - p)}px) rotate(${piece.rotate + (1 - p) * 14}deg)`,
        filter: `${keyline} drop-shadow(10px 16px 12px rgba(0,0,0,0.35))`,
      }}
    >
      {piece.src ? (
        <Img src={staticFile(piece.src)} style={{width: '100%', display: 'block'}} />
      ) : (
        <div style={{height: piece.height, background: piece.color}} />
      )}
    </div>
  );
};

const Collage: React.FC = () => (
  <AbsoluteFill style={{backgroundColor: scene.background, overflow: 'hidden'}}>
    {scene.pieces.map((piece, i) => (
      <PaperPiece key={i} piece={piece} />
    ))}
    <svg width="1080" height="1920" style={{position: 'absolute', opacity: 0.22, mixBlendMode: 'multiply'}}>
      <filter id="grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="3" seed="4" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#grain)" />
    </svg>
  </AbsoluteFill>
);

registerRoot(() => (
  <>
    <Composition id="Collage" component={Collage} width={1080} height={1920} fps={FPS} durationInFrames={scene.seconds * FPS} />
    <Composition id="Reel" component={Reel} width={1080} height={1920} fps={FPS} durationInFrames={Math.ceil(total * FPS)} />
  </>
));
