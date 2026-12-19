import {Composition} from 'remotion';
import {Animatic, type AnimaticProps} from './exp01/Animatic';
import {Kuwwirat, type KuwwiratProps} from './exp01/Kuwwirat';
import {timeline} from './spec';

const defaults: AnimaticProps = {showHud: true, showNotes: true, dissolveFrames: 0};
const assembly: KuwwiratProps = {passVersion: 'v001', strict: true};

export const RemotionRoot: React.FC = () => (
	<>
		<Composition
			id="Exp01Animatic"
			component={Animatic}
			durationInFrames={timeline.durationInFrames}
			fps={timeline.fps}
			width={timeline.width}
			height={timeline.height}
			defaultProps={defaults}
		/>
		<Composition
			id="Exp01Kuwwirat"
			component={Kuwwirat}
			durationInFrames={timeline.durationInFrames}
			fps={timeline.fps}
			width={timeline.width}
			height={timeline.height}
			defaultProps={assembly}
		/>
	</>
);
