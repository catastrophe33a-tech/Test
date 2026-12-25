// One spelling for words people write in several ways, so a search finds them all.
export function normalize(value) {
  return String(value).normalize('NFKC').toLowerCase()
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '') // vowel marks and the stretching line
    .replace(/[أإآٱ]/g, 'ا').replace(/[ىیئ]/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه').replace(/[کگ]/g, 'ك')
    .replace(/[٠-٩]/g, digit => digit.charCodeAt(0) - 0x660)
    .replace(/[۰-۹]/g, digit => digit.charCodeAt(0) - 0x6f0)
    .replace(/\s+/g, ' ').trim();
}

// For LIKE ... ESCAPE '\'
export const likePattern = words => `%${words.replace(/[\\%_]/g, '\\$&')}%`;
