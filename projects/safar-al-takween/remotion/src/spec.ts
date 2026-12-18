// The shared specs are imported straight from exp01-kuwwirat/ so there is only one copy.
import timelineJson from '../../exp01-kuwwirat/spec/timeline.json';
import cameraJson from '../../exp01-kuwwirat/spec/camera.json';
import paletteJson from '../../exp01-kuwwirat/spec/palette.json';
import panelsJson from '../../exp01-kuwwirat/storyboard/panels.json';

export type Beat = {
	id: string;
	name: string;
	start: number;
	end: number;
	haraka: string;
	harakaAr: string;
	dimension: string;
};

export type Panel = {
	n: number;
	id: string;
	frame: number;
	beat: string;
	title: string;
	note: string;
	image: string;
};

export type CameraKey = {id: string; frame: number; lensMm: number};

type Range = [number, number];

export const timeline = timelineJson as unknown as {
	fps: number;
	durationInFrames: number;
	width: number;
	height: number;
	beats: Beat[];
	events: Record<string, number | Range>;
	curves: {
		wind: {keys: [number, number][]};
		lamp: {keys: [number, number][]; easeOnDim?: string};
		ember: {rampIn: Range; breath: {amplitude: number; periodFrames: number; startFrame: number}; fadeOut: Range};
	};
};

export const camera = cameraJson as unknown as {keys: (CameraKey & {ease: string})[]; eases: Record<string, [number, number, number, number]>};
export const palette = paletteJson as unknown as Record<string, string>;
export const panels = (panelsJson as unknown as {panels: Panel[]}).panels;
