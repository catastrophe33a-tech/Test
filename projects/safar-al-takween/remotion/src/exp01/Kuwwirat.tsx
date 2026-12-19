// M4 — the assembly (ART_DIRECTION.md section 26.4): Blender's passes plus the 2D layers, bottom to top:
// void plate, world, volume (screen), ember (plus-lighter) and its halation, the drawn contour, grain, vignette.
// Every value is a pure function of the frame; seeds come from random().
import {useCallback, useEffect, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, Img, random, staticFile, useCurrentFrame} from 'remotion';
import {monotone} from '../lib/curves';
import {palette, timeline} from '../spec';

export type KuwwiratProps = {
	/** Folder under public/exp01/blender/, e.g. "v001". */
	passVersion: string;
	/** true: cancelRender if any pass frame is missing. false: a labelled placeholder instead. */
	strict: boolean;
};

type Edge = {side: 'near' | 'far'; points: [number, number, number][]};
type Contour = {frame: number; edges: Edge[]};

const pad4 = (n: number) => String(n).padStart(4, '0');
const boil = (timeline.curves as unknown as {contourBoil: {variants: number; globalOpacity: {keys: [number, number][]}}}).contourBoil;
const contourOpacity = monotone(boil.globalOpacity.keys);
const grainSpec = (timeline.curves as unknown as {grain: {opacity: [number, number]}}).grain;

const fill: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%'};

const PassLayer: React.FC<{src: string; strict: boolean; label: string; style?: React.CSSProperties}> = ({src, strict, label, style}) => {
	const [missing, setMissing] = useState(false);
	const onError = useCallback(() => {
		if (strict) cancelRender(new Error(`missing pass: ${src}`));
		else setMissing(true);
	}, [src, strict]);
	if (missing)
		return (
			<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', color: palette.LINE_CHALK, fontSize: 28, opacity: 0.6}}>
				missing {label}
			</AbsoluteFill>
		);
	return <Img src={src} onError={onError} style={{...fill, objectFit: 'fill', ...style}} />;
};

/** The painted void: VOID with a faint, static mottle (never pure flat black). */
const VoidPlate: React.FC = () => (
	<AbsoluteFill style={{backgroundColor: palette.VOID}}>
		<svg width="100%" height="100%" style={{opacity: 0.18}}>
			<filter id="voidMottle">
				<feTurbulence type="fractalNoise" baseFrequency="0.004" numOctaves={3} seed={11} />
				<feColorMatrix type="matrix" values="0 0 0 0 0.09  0 0 0 0 0.07  0 0 0 0 0.055  0 0 0 0.9 0" />
			</filter>
			<rect width="100%" height="100%" filter="url(#voidMottle)" />
		</svg>
	</AbsoluteFill>
);

/**
 * The far ground beyond the lamp renders opaque and near black, darker than the void: lift it to VOID in a soft band
 * at the horizon (horizon.json, blender/scripts/export_horizon.py): to the sky's own level above it (void plate plus
 * air), so it sits over the volume layer. 'lighten' leaves anything brighter than the sky.
 */
const HorizonLift: React.FC<{src: string; strict: boolean; frame: number}> = ({src, strict, frame}) => {
	const [rows, setRows] = useState<number[] | null>(null);
	const [handle] = useState(() => delayRender(`horizon ${frame}`));
	useEffect(() => {
		fetch(src)
			.then((r) => {
				if (!r.ok) throw new Error(`missing horizon: ${src}`);
				return r.json();
			})
			.then((d: {frames: Record<string, number[]>}) => {
				setRows(d.frames[String(frame)] ?? null);
				continueRender(handle);
			})
			.catch((e) => {
				if (strict) cancelRender(e);
				else continueRender(handle);
			});
	}, [src, strict, frame, handle]);
	if (!rows) return null;
	const [tl, tr, ll, lr, r, g, b] = rows;
	const colour = `rgb(${r}, ${g}, ${b})`;
	const top = (tl + tr) / 2;
	const bottom = Math.max(ll, lr) + 30;
	const y0 = top - 14;
	const y1 = bottom;
	const span = Math.max(y1 - y0, 1);
	const at = (y: number) => Math.min(Math.max((y - y0) / span, 0), 1);
	const angle = (Math.atan2(tr - tl, 1920) * 180) / Math.PI;
	return (
		<svg width="100%" height="100%" viewBox="0 0 1920 1080" style={{...fill, mixBlendMode: 'lighten'}}>
			<defs>
				<linearGradient id={`hz${frame}`} gradientUnits="userSpaceOnUse" x1="0" y1={y0} x2="0" y2={y1}>
					<stop offset={0} stopColor={colour} stopOpacity={0} />
					<stop offset={at(top + 4)} stopColor={colour} stopOpacity={1} />
					<stop offset={at(bottom - 30)} stopColor={colour} stopOpacity={1} />
					<stop offset={1} stopColor={colour} stopOpacity={0} />
				</linearGradient>
			</defs>
			<rect x={-240} y={y0} width={2400} height={span} fill={`url(#hz${frame})`} transform={`rotate(${angle} 960 ${top})`} />
		</svg>
	);
};

const ContourLayer: React.FC<{src: string; strict: boolean; frame: number}> = ({src, strict, frame}) => {
	const [data, setData] = useState<Contour | null>(null);
	const [handle] = useState(() => delayRender(`contour ${frame}`));
	useEffect(() => {
		fetch(src)
			.then((r) => {
				if (!r.ok) throw new Error(`missing contour: ${src}`);
				return r.json();
			})
			.then((j: Contour) => {
				setData(j);
				continueRender(handle);
			})
			.catch((err) => {
				if (strict) cancelRender(err);
				else continueRender(handle);
			});
	}, [src, strict, handle]);
	const g = contourOpacity(frame);
	if (!data || g <= 0.001) return null;
	const variant = Math.floor(frame / 2) % boil.variants; // boiled on twos, three variants
	const segs: React.ReactNode[] = [];
	data.edges.forEach((e, ei) => {
		for (let i = 0; i < e.points.length - 1; i++) {
			const [x0, y0, a0] = e.points[i];
			const [x1, y1, a1] = e.points[i + 1];
			const op = 0.5 * (a0 + a1) * g * (e.side === 'near' ? 0.9 : 0.6);
			if (op < 0.01) continue;
			segs.push(<line key={`${ei}-${i}`} x1={x0} y1={y0} x2={x1} y2={y1} strokeOpacity={op} />);
		}
	});
	return (
		<svg viewBox="0 0 1920 1080" style={fill}>
			<filter id={`boil${variant}`} x="-5%" y="-5%" width="110%" height="110%">
				<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={3 + variant * 17} />
				<feDisplacementMap in="SourceGraphic" scale={2.6} xChannelSelector="R" yChannelSelector="G" />
			</filter>
			<g filter={`url(#boil${variant})`} stroke={palette.LINE_CHALK} strokeWidth={2.1} strokeLinecap="round" fill="none">
				{segs}
			</g>
		</svg>
	);
};

/** Film grain on twos: seeded, never Math.random. */
const Grain: React.FC<{frame: number}> = ({frame}) => {
	const k = Math.floor(frame / 2);
	const [lo, hi] = grainSpec.opacity;
	const opacity = lo + (hi - lo) * random(`grain-${k}`);
	return (
		<svg width="100%" height="100%" style={{...fill, opacity, mixBlendMode: 'overlay'}}>
			<filter id={`grain${k}`}>
				<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={k} stitchTiles="stitch" />
				<feColorMatrix type="saturate" values="0" />
			</filter>
			<rect width="100%" height="100%" filter={`url(#grain${k})`} />
		</svg>
	);
};

const Vignette: React.FC = () => (
	<AbsoluteFill
		style={{
			background:
				'radial-gradient(ellipse 75% 70% at 50% 42%, rgba(0,0,0,0) 55%, rgba(6,4,3,0.55) 100%), linear-gradient(to bottom, rgba(0,0,0,0) 70%, rgba(6,4,3,0.35) 100%)',
		}}
	/>
);

export const Kuwwirat: React.FC<KuwwiratProps> = ({passVersion, strict}) => {
	const frame = useCurrentFrame();
	const base = `exp01/blender/${passVersion}`;
	const p = (layer: string) => staticFile(`${base}/${layer}/${layer}_${pad4(frame)}.png`);
	return (
		<AbsoluteFill style={{backgroundColor: palette.VOID, overflow: 'hidden'}}>
			<VoidPlate />
			<PassLayer src={p('world')} strict={strict} label="world" />
			<PassLayer src={p('volume')} strict={strict} label="volume" style={{mixBlendMode: 'screen'}} />
			<HorizonLift src={staticFile(`${base}/horizon.json`)} strict={strict} frame={frame} />
			<PassLayer src={p('ember')} strict={strict} label="ember" style={{mixBlendMode: 'plus-lighter'}} />
			<PassLayer src={p('ember')} strict={strict} label="ember" style={{mixBlendMode: 'plus-lighter', filter: 'blur(24px)', opacity: 0.3}} />
			<ContourLayer src={staticFile(`${base}/contour/contour_${pad4(frame)}.json`)} strict={strict} frame={frame} />
			<Grain frame={frame} />
			<Vignette />
		</AbsoluteFill>
	);
};
