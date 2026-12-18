// M0 — the animatic. Each storyboard panel is held from its frame until the next one,
// over the exact 336-frame timeline, with a HUD that reads the same spec files Blender will.
// No final art here: the panels are sketches; the HUD is the instrument.
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {loadFonts, FONT} from '../lib/fonts';
import {cubicBezierEase, lampCurve, monotone, onTwos} from '../lib/curves';
import {camera, palette, panels, timeline} from '../spec';

loadFonts();

export type AnimaticProps = {
	showHud: boolean;
	showNotes: boolean;
	/** 0 = hard cuts (default). >0 = cross-dissolve over that many frames before each panel. */
	dissolveFrames: number;
};

const wind = monotone(timeline.curves.wind.keys);
// The winding's cadence (twos, or ones since the M2 motion test), as Blender reads it.
const windOnTwos = (timeline.curves.wind as {cadence?: string}).cadence !== 'ones';
const lamp = lampCurve(timeline.curves.lamp.keys, timeline.curves.lamp.easeOnDim);

// Lens uses each segment's ease from camera.json, exactly as blender/scripts/camera_math.py does.
const easeFns = Object.fromEntries(Object.entries(camera.eases).map(([k, v]) => [k, cubicBezierEase(...v)]));
const lensAt = (f: number) => {
	const k = camera.keys;
	if (f <= k[0].frame) return k[0].lensMm;
	for (let i = 0; i < k.length - 1; i++) {
		if (f < k[i + 1].frame) {
			const ease = k[i].ease === 'hold' ? () => 0 : easeFns[k[i].ease];
			const e = ease((f - k[i].frame) / (k[i + 1].frame - k[i].frame));
			return k[i].lensMm + (k[i + 1].lensMm - k[i].lensMm) * e;
		}
	}
	return k[k.length - 1].lensMm;
};

const emberAt = (f: number) => {
	const e = timeline.curves.ember;
	if (f < e.rampIn[0]) return 0;
	const ramp = interpolate(f, e.rampIn, [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const breath = f >= e.breath.startFrame ? 1 + e.breath.amplitude * Math.sin(((f - e.breath.startFrame) / e.breath.periodFrames) * 2 * Math.PI) : 1;
	const out = interpolate(f, e.fadeOut, [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return ramp * breath * out;
};

/** Events active at f: a range [a,b] covers a..b, a single frame shows for 6 frames. */
const eventsAt = (f: number) =>
	Object.entries(timeline.events)
		.filter(([, v]) => (Array.isArray(v) ? f >= v[0] && f <= v[1] : f >= v && f < v + 6))
		.map(([k]) => k);

const panelIndexAt = (f: number) => {
	let idx = 0;
	panels.forEach((p, i) => {
		if (p.frame <= f) idx = i;
	});
	return idx;
};

const mono = '"DejaVu Sans Mono", "Menlo", "Consolas", monospace';
const W = timeline.width;
const D = timeline.durationInFrames;

const Readout: React.FC<{label: string; value: string; bar?: number}> = ({label, value, bar}) => (
	<div style={{display: 'flex', flexDirection: 'column', gap: 4, minWidth: 128}}>
		<div style={{fontSize: 13, letterSpacing: 2, color: palette.PAPER_SHADE}}>{label}</div>
		<div style={{fontSize: 22, color: palette.PAPER_DAY, whiteSpace: 'nowrap'}}>{value}</div>
		{/* The bar slot is always there so every readout sits on the same baseline. */}
		<div style={{height: 3, background: bar === undefined ? 'transparent' : palette.CLAY_SHADOW}}>
			{bar !== undefined ? <div style={{height: 3, width: `${Math.max(0, Math.min(1, bar)) * 100}%`, background: palette.LAMP}} /> : null}
		</div>
	</div>
);

export const Animatic: React.FC<AnimaticProps> = ({showHud, showNotes, dissolveFrames}) => {
	const f = useCurrentFrame();
	const idx = panelIndexAt(f);
	const panel = panels[idx];
	const next = panels[idx + 1];
	const beat = timeline.beats.find((b) => f >= b.start && f <= b.end) ?? timeline.beats[0];

	// Opacity per panel: current is 1; with dissolve on, the next fades in over the last N frames.
	const opacityOf = (i: number) => {
		if (i === idx) return 1;
		if (dissolveFrames > 0 && next && i === idx + 1) {
			return interpolate(f, [next.frame - dissolveFrames, next.frame], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
		}
		return 0;
	};

	const w = wind(windOnTwos ? onTwos(f) : f);
	const l = lamp(f);
	const em = emberAt(f);
	const ev = eventsAt(f);
	const secs = (f / timeline.fps).toFixed(2);
	const pad = (n: number) => String(n).padStart(3, '0');

	return (
		<AbsoluteFill style={{background: palette.VOID, fontFamily: mono}}>
			{/* All panels stay mounted so every image is preloaded; only opacity changes. */}
			{panels.map((p, i) => (
				<Img
					key={p.id}
					src={staticFile(`exp01/${p.image}`)}
					style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: opacityOf(i)}}
				/>
			))}

			{showHud ? (
				<>
					{/* Top band */}
					<div
						style={{
							position: 'absolute',
							left: 0,
							right: 0,
							top: 0,
							height: 72,
							padding: '0 40px',
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'space-between',
							background: `linear-gradient(${palette.VOID}E6, ${palette.VOID}00)`,
						}}
					>
						<div style={{fontSize: 16, letterSpacing: 3, color: palette.PAPER_SHADE}}>
							SAFAR AL-TAKWEEN · EXP 01 · ANIMATIC <span style={{color: palette.CLAY_BURR}}>— storyboard sketches, not final art</span>
						</div>
						<div dir="rtl" lang="ar" style={{fontFamily: FONT, fontSize: 34, color: palette.PAPER_DAY}}>
							عندَما كُوِّرَتْ
						</div>
					</div>

					{/* Bottom band */}
					<div
						style={{
							position: 'absolute',
							left: 0,
							right: 0,
							bottom: 0,
							padding: '56px 40px 18px',
							display: 'flex',
							flexDirection: 'column',
							gap: 14,
							background: `linear-gradient(${palette.VOID}00, ${palette.VOID}F2 38%)`,
						}}
					>
						<div style={{display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 40}}>
							<div style={{display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 1080}}>
								<div style={{display: 'flex', alignItems: 'baseline', gap: 18}}>
									<span style={{fontSize: 26, color: palette.LAMP}}>{panel.id}</span>
									<span style={{fontSize: 26, color: palette.PAPER_DAY}}>{panel.title}</span>
								</div>
								<div style={{display: 'flex', alignItems: 'baseline', gap: 14, fontSize: 17, color: palette.LINE_CHALK}}>
									<span>
										{beat.id} · {beat.name} · {beat.dimension}
									</span>
									<span style={{color: palette.PAPER_SHADE}}>ḥaraka: {beat.haraka}</span>
									{beat.harakaAr ? (
										<span dir="rtl" lang="ar" style={{fontFamily: FONT, fontSize: 26, color: palette.PAPER_DAY}}>
											{beat.harakaAr}
										</span>
									) : null}
								</div>
								{showNotes ? (
									<div style={{fontFamily: FONT, fontSize: 21, lineHeight: 1.35, color: palette.PAPER_SHADE, maxWidth: 1080}}>{panel.note}</div>
								) : null}
							</div>
							<div style={{display: 'flex', gap: 28, alignItems: 'flex-end'}}>
								<Readout label="FRAME" value={`f${pad(f)} · ${secs}s`} bar={f / (D - 1)} />
								<Readout label="WIND w(f₂)" value={w.toFixed(3)} bar={w} />
								<Readout label="LAMP I(f)" value={l.toFixed(2)} bar={l} />
								<Readout label="EMBER" value={em.toFixed(2)} bar={em} />
								<Readout label="LENS" value={`${lensAt(f).toFixed(0)} mm`} />
							</div>
						</div>

						{/* Timeline: beats, event ticks, panel ticks, playhead */}
						<div style={{position: 'relative', height: 58}}>
							{timeline.beats.map((b) => {
								const on = b.id === beat.id;
								return (
									<div
										key={b.id}
										style={{
											position: 'absolute',
											top: 14,
											height: 12,
											left: `${(b.start / D) * 100}%`,
											width: `calc(${((b.end - b.start + 1) / D) * 100}% - 2px)`,
											background: on ? palette.LAMP : palette.CLAY_SHADOW,
											opacity: on ? 0.85 : 1,
										}}
									>
										<span style={{position: 'absolute', top: -16, left: 2, fontSize: 11, color: on ? palette.LAMP : palette.PAPER_SHADE}}>{b.id}</span>
									</div>
								);
							})}
							{panels.map((p) => (
								<div key={p.id} style={{position: 'absolute', top: 28, height: 8, width: 2, left: `${(p.frame / D) * 100}%`, background: palette.LINE_CHALK}} />
							))}
							<div style={{position: 'absolute', top: 6, height: 32, width: 2, left: `${(f / (D - 1)) * 100}%`, background: palette.EMBER}} />
							<div style={{position: 'absolute', top: 42, right: 0, fontSize: 13, letterSpacing: 1, color: palette.LAMP, textAlign: 'right', maxWidth: W / 2, whiteSpace: 'nowrap'}}>
								{ev.length ? ev.join(' · ') : ''}
							</div>
						</div>
					</div>
				</>
			) : null}
		</AbsoluteFill>
	);
};
