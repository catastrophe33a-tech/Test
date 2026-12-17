// Local font loading. The files live in public/fonts and are loaded before
// any frame renders, so Studio and `remotion render` use the same fonts.
import {cancelRender, continueRender, delayRender, staticFile} from 'remotion';

const FACES: {family: string; file: string; weight: string}[] = [
  {family: 'EYEN Ammon', file: 'EYENAmmon-Bold.ttf', weight: '700'},
  {family: 'Cairo', file: 'Cairo-SemiBold.ttf', weight: '600'},
  {family: 'Cairo', file: 'Cairo-Bold.ttf', weight: '700'},
  {family: 'Cairo', file: 'Cairo-Black.ttf', weight: '900'},
  {family: 'Aref Ruqaa', file: 'ArefRuqaa-Bold.ttf', weight: '700'},
  {family: 'Great Vibes', file: 'GreatVibes-Regular.ttf', weight: '400'},
];

let started = false;

export const loadLocalFonts = () => {
  if (started) return;
  started = true;
  const handle = delayRender('Loading local fonts');
  Promise.all(
    FACES.map(({family, file, weight}) => {
      const face = new FontFace(family, `url('${staticFile(`fonts/${file}`)}') format('truetype')`, {weight});
      (document.fonts as unknown as {add: (f: FontFace) => void}).add(face);
      return face.load();
    }),
  )
    .then(() => continueRender(handle))
    // A missing or broken font file fails the render instead of silently
    // falling back to a system font.
    .catch((err) => cancelRender(err));
};
