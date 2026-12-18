import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Easing} from 'remotion';

/*
 * reel2 — "One brick a day doesn't look like much… until it's a wall."
 * Visual metaphor: a halftone figure lays the final brick on a wall that
 * assembled itself brick by brick, under a rising burnt-orange sun.
 *
 * Style follows the collage-broll-explainers visual language: flat bold
 * colour field, black-and-white halftone cut-outs, coloured cardstock
 * accents, cream keylines, soft paper shadows, paper grain, assemble-from-empty
 * stop-motion timing (animated "on twos"). Everything is drawn locally —
 * no paid image or video generation.
 */

const FIELD = '#3E2C6E'; // deep purple: rules / long-term memory / habits
const CREAM = '#F3EAD3';
const ORANGE = '#E2652B';
const RED = '#D23A2E';
const TEAL = '#2E8C88';
const PAPER_GREY = '#D9D4C7';

const W = 1080;
const H = 1920;

// Stop-motion: hold every pose for 2 frames.
const useStepFrame = () => {
	const f = useCurrentFrame();
	return Math.floor(f / 2) * 2;
};

/** Snap-into-place progress (0→1) starting at `start`, physical overshoot. */
const useSnap = (start: number, damping = 12) => {
	const frame = useStepFrame();
	const {fps} = useVideoConfig();
	return spring({frame: frame - start, fps, config: {damping, stiffness: 170, mass: 0.7}});
};

const Defs: React.FC = () => (
	<defs>
		{/* Halftone dot screens */}
		<pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
			<circle cx="7" cy="7" r="3.6" fill="#141414" />
		</pattern>
		<pattern id="dotsFine" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
			<circle cx="5" cy="5" r="2.1" fill="#141414" />
		</pattern>
		{/* Shading masks so the dot screen reads as a photographic tone ramp */}
		<linearGradient id="shadeV" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stopColor="#fff" stopOpacity="0.15" />
			<stop offset="1" stopColor="#fff" stopOpacity="0.95" />
		</linearGradient>
		<linearGradient id="shadeD" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stopColor="#fff" stopOpacity="0.1" />
			<stop offset="1" stopColor="#fff" stopOpacity="0.85" />
		</linearGradient>
		<mask id="mV" maskContentUnits="objectBoundingBox">
			<rect width="1" height="1" fill="url(#shadeV)" />
		</mask>
		<mask id="mD" maskContentUnits="objectBoundingBox">
			<rect width="1" height="1" fill="url(#shadeD)" />
		</mask>
		{/* Soft low-opacity paper shadow */}
		<filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
			<feDropShadow dx="6" dy="10" stdDeviation="7" floodColor="#000" floodOpacity="0.28" />
		</filter>
		{/* Slightly irregular cut edge */}
		<filter id="cut" x="-5%" y="-5%" width="110%" height="110%">
			<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="3" result="n" />
			<feDisplacementMap in="SourceGraphic" in2="n" scale="3" />
		</filter>
		{/* Paper grain */}
		<filter id="grain">
			<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="7" />
			<feColorMatrix type="saturate" values="0" />
		</filter>
	</defs>
);

/** A halftone paper piece: grey paper, dot screen, cream keyline, shadow. */
const HalftonePiece: React.FC<{d: string; mask?: 'mV' | 'mD'; fine?: boolean; keyline?: number}> = ({
	d,
	mask = 'mV',
	fine,
	keyline = 7,
}) => (
	<g filter="url(#shadow)">
		<g filter="url(#cut)">
			<path d={d} fill={CREAM} stroke={CREAM} strokeWidth={keyline * 2} strokeLinejoin="round" />
			<path d={d} fill={PAPER_GREY} />
			<path d={d} fill={fine ? 'url(#dotsFine)' : 'url(#dots)'} mask={`url(#${mask})`} />
		</g>
	</g>
);

const Cardstock: React.FC<{d: string; color: string}> = ({d, color}) => (
	<g filter="url(#shadow)">
		<g filter="url(#cut)">
			<path d={d} fill={CREAM} stroke={CREAM} strokeWidth={12} strokeLinejoin="round" />
			<path d={d} fill={color} />
		</g>
	</g>
);

const rect = (x: number, y: number, w: number, h: number) => `M${x},${y} h${w} v${h} h${-w} Z`;

// ---- Layout -------------------------------------------------------------
const BRICK_W = 210;
const BRICK_H = 96;
const GAP = 14;
const GROUND_Y = 1440;
const WALL_X = W / 2 - (BRICK_W * 3 + GAP * 2) / 2 - 60;
const ROWS = 6;

type Brick = {x: number; y: number; w: number; row: number; i: number};
const bricks: Brick[] = [];
let n = 0;
for (let r = 0; r < ROWS; r++) {
	const offset = r % 2 === 0 ? 0 : (BRICK_W + GAP) / 2;
	const count = r % 2 === 0 ? 3 : 2;
	for (let c = 0; c < count; c++) {
		bricks.push({
			x: WALL_X + offset + c * (BRICK_W + GAP),
			y: GROUND_Y - (r + 1) * (BRICK_H + GAP),
			w: BRICK_W,
			row: r,
			i: n++,
		});
	}
}
// The last brick (top row) is the one the figure places.
const finalBrick = bricks[bricks.length - 1];
const wallBricks = bricks.slice(0, -1);

// ---- Timeline (frames @30fps) -----------------------------------------
// 0–8    empty colour field
// 8      ground strip slides in
// 18–80  bricks drop in one by one, bottom-up
// 70     sun rises behind the wall
// 84     figure slides in from the right, carrying the final brick
// 112    final brick snaps on top
// 120    red flag pops; hold to 150
const T_GROUND = 8;
const T_BRICKS = 18;
const BRICK_STEP = 6;
const T_SUN = 66;
const T_FIGURE = 84;
const T_FINAL = 112;
const T_FLAG = 122;

const Ground: React.FC = () => {
	const p = useSnap(T_GROUND, 14);
	const x = interpolate(p, [0, 1], [-W, 0]);
	return (
		<g transform={`translate(${x},0)`}>
			<Cardstock d={rect(60, GROUND_Y, W - 120, 70)} color={TEAL} />
		</g>
	);
};

const WallBrick: React.FC<{b: Brick}> = ({b}) => {
	const p = useSnap(T_BRICKS + b.i * BRICK_STEP, 11);
	const y = interpolate(p, [0, 1], [-260, 0]);
	const rot = interpolate(p, [0, 1], [b.i % 2 ? 7 : -6, 0]);
	if (p <= 0.001) return null;
	return (
		<g transform={`translate(0,${y}) rotate(${rot} ${b.x + b.w / 2} ${b.y + BRICK_H / 2})`}>
			<HalftonePiece d={rect(b.x, b.y, b.w, BRICK_H)} mask={b.i % 3 === 0 ? 'mD' : 'mV'} keyline={6} />
		</g>
	);
};

const Sun: React.FC = () => {
	const frame = useStepFrame();
	const p = interpolate(frame, [T_SUN, T_SUN + 22], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
		easing: Easing.out(Easing.back(1.6)),
	});
	if (p <= 0) return null;
	const cy = interpolate(p, [0, 1], [GROUND_Y + 200, 560]);
	return (
		<g>
			<circle cx={W / 2 + 40} cy={cy} r={250} fill={CREAM} filter="url(#shadow)" />
			<circle cx={W / 2 + 40} cy={cy} r={238} fill={ORANGE} />
			<circle cx={W / 2 + 40} cy={cy} r={238} fill="url(#dotsFine)" opacity={0.18} />
		</g>
	);
};

// Figure: halftone cut-out silhouette standing to the right of the wall.
const FIG_X = WALL_X + BRICK_W * 3 + GAP * 2 + 70;
const Figure: React.FC = () => {
	const frame = useStepFrame();
	const p = useSnap(T_FIGURE, 13);
	if (frame < T_FIGURE) return null;
	const x = interpolate(p, [0, 1], [520, 0]);
	// arm lifts the brick from shoulder height to the top of the wall
	const lift = interpolate(frame, [T_FIGURE + 12, T_FINAL], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
		easing: Easing.inOut(Easing.cubic),
	});
	const handY = interpolate(lift, [0, 1], [GROUND_Y - 640, finalBrick.y + BRICK_H / 2 - 10]);
	const handX = interpolate(lift, [0, 1], [FIG_X - 30, finalBrick.x + finalBrick.w - 10]);
	const sx = FIG_X + 70;
	const sy = GROUND_Y - 610;
	const carrying = frame < T_FINAL;
	return (
		<g transform={`translate(${x},0)`}>
			{/* legs */}
			<HalftonePiece d={`M${FIG_X + 20},${GROUND_Y - 360} l40,0 l10,360 l-52,0 Z`} fine />
			<HalftonePiece d={`M${FIG_X + 80},${GROUND_Y - 360} l40,0 l18,360 l-52,0 Z`} fine />
			{/* torso (red cardstock jacket accent) */}
			<Cardstock d={`M${FIG_X},${GROUND_Y - 660} q70,-40 150,0 l10,320 l-170,0 Z`} color={RED} />
			{/* head */}
			<HalftonePiece d={`M${FIG_X + 30},${GROUND_Y - 720} a52,60 0 1,0 104,0 a52,60 0 1,0 -104,0`} mask="mD" fine />
			{/* reaching arm */}
			<g filter="url(#shadow)">
				<line x1={sx} y1={sy} x2={handX - x} y2={handY} stroke={CREAM} strokeWidth={56} strokeLinecap="round" />
				<line x1={sx} y1={sy} x2={handX - x} y2={handY} stroke={PAPER_GREY} strokeWidth={40} strokeLinecap="round" />
			</g>
			{carrying && (
				<g transform={`translate(${handX - x - finalBrick.w},${handY - BRICK_H / 2})`}>
					<HalftonePiece d={rect(0, 0, finalBrick.w, BRICK_H)} mask="mD" keyline={6} />
				</g>
			)}
		</g>
	);
};

const FinalBrick: React.FC = () => {
	const p = useSnap(T_FINAL, 9);
	if (useStepFrame() < T_FINAL) return null;
	const y = interpolate(p, [0, 1], [-18, 0]);
	return (
		<g transform={`translate(0,${y})`}>
			<HalftonePiece d={rect(finalBrick.x, finalBrick.y, finalBrick.w, BRICK_H)} mask="mD" keyline={6} />
		</g>
	);
};

const Flag: React.FC = () => {
	const p = useSnap(T_FLAG, 8);
	if (useStepFrame() < T_FLAG) return null;
	const baseX = finalBrick.x + finalBrick.w / 2;
	const baseY = finalBrick.y;
	return (
		<g transform={`translate(${baseX},${baseY}) scale(1,${p}) translate(${-baseX},${-baseY})`}>
			<Cardstock d={rect(baseX - 6, baseY - 230, 12, 230)} color={CREAM} />
			<Cardstock d={`M${baseX + 6},${baseY - 228} l130,42 l-130,42 Z`} color={RED} />
		</g>
	);
};

export const Reel2: React.FC = () => (
	<AbsoluteFill style={{backgroundColor: FIELD}}>
		<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
			<Defs />
			<Sun />
			<Ground />
			{wallBricks.map((b) => (
				<WallBrick key={b.i} b={b} />
			))}
			<FinalBrick />
			<Figure />
			<Flag />
			{/* uncoated paper grain over everything */}
			<rect width={W} height={H} filter="url(#grain)" opacity={0.09} style={{mixBlendMode: 'multiply'}} />
		</svg>
	</AbsoluteFill>
);
