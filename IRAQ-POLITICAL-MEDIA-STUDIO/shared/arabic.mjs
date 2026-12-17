// Arabic text helpers shared by the engine and the pipeline. No dependencies.

const ARAB_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
export const LATIN_RUN_RE = /([A-Za-z][A-Za-z0-9+&.\-/]*(?:\s+[A-Za-z0-9+&.\-/]+)*)/g;

export const hasArabic = (s) => ARABIC_RE.test(String(s ?? ''));

/** Convert Western digits (and . , %) in a string to Arabic-Indic forms. */
export function toArabicDigits(s) {
  return String(s)
    .replace(/[0-9]/g, (d) => ARAB_DIGITS[+d])
    .replace(/%/g, '٪');
}

/** Convert Arabic-Indic digits back to Western (for parsing user input). */
export const toLatinDigits = (s) => String(s).replace(/[٠-٩]/g, (d) => String(ARAB_DIGITS.indexOf(d)));

/**
 * Format a number for on-screen use.
 * digits: 'arab' (١٢٬٥٠٠٫٥) | 'latn' (12,500.5). Uses Intl when it supports ar-IQ numbering, otherwise maps manually.
 */
export function formatNumber(value, {decimals = 0, digits = 'arab', compact = false} = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  const opts = {minimumFractionDigits: decimals, maximumFractionDigits: decimals};
  if (compact) Object.assign(opts, {notation: 'compact', compactDisplay: 'short'});
  if (digits === 'latn') return new Intl.NumberFormat('en-US', opts).format(n);
  try {
    const s = new Intl.NumberFormat('ar-IQ-u-nu-arab', opts).format(n);
    if (/[٠-٩]/.test(s)) return s;
  } catch { /* fall through */ }
  // Manual fallback: Arabic thousands (٬) and decimal (٫) separators.
  const [i, f] = n.toFixed(decimals).split('.');
  const grouped = i.replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return toArabicDigits(f ? `${grouped}٫${f}` : grouped);
}

/** Apply the reel's digit system to free text (years in captions, dates in sources). */
export const localizeDigits = (s, digits = 'arab') => (digits === 'arab' ? toArabicDigits(s) : String(s));

/**
 * Split text into runs so Latin fragments can be isolated with <bdi> inside RTL text.
 * Returns [{text, latin:boolean}].
 */
export function splitBidi(text) {
  const s = String(text ?? '');
  const out = [];
  let last = 0;
  for (const m of s.matchAll(LATIN_RUN_RE)) {
    if (m.index > last) out.push({text: s.slice(last, m.index), latin: false});
    out.push({text: m[0], latin: true});
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({text: s.slice(last), latin: false});
  return out;
}

/** Parse "*emphasis*" markers into word tokens: [{text, emphasis}]. */
export function tokenizeEmphasis(text) {
  const words = [];
  let emph = false;
  for (const raw of String(text ?? '').split(/\s+/).filter(Boolean)) {
    let w = raw;
    const open = w.startsWith('*');
    if (open) { emph = true; w = w.slice(1); }
    // closing marker may be followed by punctuation: *المال*؟
    const m = /^(.*)\*([؟?!.,،؛:»”)]*)$/.exec(w);
    const close = !!m;
    if (m) w = m[1] + m[2];
    words.push({text: w, emphasis: emph});
    if (close) emph = false;
  }
  return words;
}

/** Lint Arabic on-screen copy: Latin punctuation next to Arabic, letter-spacing hazards, length. */
export function lintArabic(text, {maxWords = 12, maxLine = 26} = {}) {
  const s = String(text ?? '');
  const issues = [];
  if (/[\u0600-\u06FF]\s*[,?;]/.test(s) || /[,?;]\s*[\u0600-\u06FF]/.test(s)) issues.push('Latin punctuation next to Arabic: use ، ؟ ؛');
  const words = s.replace(/\*/g, '').split(/\s+/).filter(Boolean).length;
  if (words > maxWords) issues.push(`${words} words on one screen (max ~${maxWords})`);
  for (const line of s.split('\n')) if (line.replace(/\*/g, '').length > maxLine * 1.6) issues.push(`line "${line.slice(0, 20)}…" is long for 9:16`);
  return issues;
}
