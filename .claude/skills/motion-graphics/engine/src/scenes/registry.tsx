import React from 'react';
import {TitleScene, SectionScene, KineticScene, QuoteScene, LowerThirdScene, DocumentScene} from './TitleScenes';
import {StatScene, BarChartScene, LineChartScene, TimelineScene, DiagramScene} from './DataScenes';
import {MapScene} from './MapScene';
import {CollageScene} from './CollageScene';

export type SceneComponent = React.FC<{props: any; duration: number}>;

/** Scene type -> component. Add new templates here. */
export const SCENES: Record<string, SceneComponent> = {
  title: TitleScene,
  section: SectionScene,
  kinetic: KineticScene,
  quote: QuoteScene,
  'lower-third': LowerThirdScene,
  document: DocumentScene,
  stat: StatScene,
  'bar-chart': BarChartScene,
  'line-chart': LineChartScene,
  timeline: TimelineScene,
  diagram: DiagramScene,
  map: MapScene,
  collage: CollageScene,
};
