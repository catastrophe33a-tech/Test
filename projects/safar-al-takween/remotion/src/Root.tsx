import {Composition} from 'remotion';
import {Animatic, type AnimaticProps} from './exp01/Animatic';
import {timeline} from './spec';

const defaults: AnimaticProps = {showHud: true, showNotes: true, dissolveFrames: 0};

export const RemotionRoot: React.FC = () => (
	<Composition
		id="Exp01Animatic"
		component={Animatic}
		durationInFrames={timeline.durationInFrames}
		fps={timeline.fps}
		width={timeline.width}
		height={timeline.height}
		defaultProps={defaults}
	/>
);
