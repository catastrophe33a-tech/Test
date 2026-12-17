import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ensureFonts} from './brand/fonts';
import {resolveTheme, typeStyle, type TypeStyle} from './brand/tokens';
import {ReelProvider} from './lib/context';
import {ArabicText} from './components/ArabicText';
import {formatNumber, localizeDigits} from '../../shared/arabic.mjs';

ensureFonts();

/** Typography specimen used by `npm run test:render` to check Arabic shaping, diacritics, digits and bidi. */
export const TypeSpecimen: React.FC = () => {
  const theme = resolveTheme();
  const rows: Array<[TypeStyle, string]> = [
    ['hero', 'من يحكم العراق؟'],
    ['h2', 'مجلس النواب يصوّت على الموازنة'],
    ['quote', '«إنَّ الشَّعبَ مَصدرُ السُّلُطاتِ»'],
    ['body', `صادرات النفط عبر SOMO بلغت ${formatNumber(3350000)} برميل يومياً (مثال)`],
    ['caption', `النسبة ${formatNumber(12.5, {decimals: 1})}٪ في عام ${localizeDigits('2025')}`],
    ['source', 'المصدر: البنك المركزي العراقي، IMF Article IV'],
  ];
  return (
    <ReelProvider value={{theme, digits: 'arab', tone: 'standard', guides: false, synthetic: false}}>
      <AbsoluteFill dir="rtl" style={{background: theme.ink, padding: 80, gap: 36, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
        {rows.map(([k, s]) => (
          <div key={k}>
            <div style={{font: '22px monospace', color: theme.muted}} dir="ltr">{k}</div>
            <ArabicText text={s} digits={false} style={{...typeStyle(theme, k), color: k === 'hero' ? theme.signal : theme.text}} />
          </div>
        ))}
      </AbsoluteFill>
    </ReelProvider>
  );
};
