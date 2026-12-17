# XTQ Reports: Arabic editorial style guide (Iraq)

Approved 2026-12-17. The machine-checked part lives in `style-lexicon.json` and runs in `ipms validate`.

## 1. Register
| where | register | example |
|---|---|---|
| On-screen text (titles, data labels, sources, captions) | **Simplified Modern Standard Arabic** (فصحى مبسّطة): short sentences, common words, no rhetorical flourish | «البرلمان يؤجّل التصويت على الموازنة» |
| Interactive headlines and questions to the audience (`hook` scenes, and `headline` scenes with `"interactive": true`) | **Iraqi dialect allowed** | «شنو يعني النصاب؟» · «ليش تأخرت الموازنة؟» |
| Narration (VO) | Simplified MSA; a light Iraqi tone is fine in the opening question and the closing line | |
| Inside any factual claim (a scene with `claim`) | **MSA only, never dialect**. A claim must read the same to every Iraqi viewer | |
| Quotes | verbatim, in the speaker's own register, attributed and dated | |

`ipms validate` flags dialect words (شنو، شلون، ليش، هسه، اكو، ماكو، شكد…) and the letters چ / گ outside the allowed
scenes: a warning in drafts, and an **error** in claim scenes and in the final check.

## 2. Categories on screen
Every reel shows exactly one category chip: **خبر** (news), **تحليل** (analysis), **رأي** (opinion), **تحقيق** (investigation).
A format chip can sit beside it: **تدقيق** (fact-check), **شرح** (explainer), **عاجل** (breaking).
- Analysis: interpretation is ours and is worded as such («نقرأ في ذلك…»، «يبدو أن…»), never as fact.
- Opinion: the author's name is on screen (`meta.author`).
- Investigation: allegations are attributed («بحسب الوثيقة…»، «يُتّهم…»), there are at least two independent sources per
  claim, right of reply is logged, and **legal sign-off is mandatory**.

## 3. Names and institutions
- Full official name on first mention, short form afterwards (glossary in `style-lexicon.json → institutions`):
  مجلس النواب العراقي → البرلمان · المفوضية العليا المستقلة للانتخابات → المفوضية · المحكمة الاتحادية العليا …
- People: full name + role on first mention («رئيس مجلس الوزراء فلان الفلاني»), then surname or role. No nicknames.
- Kurdistan Region: «إقليم كوردستان» / «حكومة إقليم كوردستان»; governorates by official name.

## 4. Words we never use
Sectarian, ethnic, regional or political slurs, and community labels used as political descriptors (list in
`bannedTerms`). Describe actors by institution, party or role, never by sect or ethnicity, unless the story is
specifically about representation and the data source uses that category. Banned terms are an **error** everywhere
except verbatim, attributed quote scenes that are themselves the subject of the story, where they are a warning
for the editor.

## 5. Numbers, dates, money
- Digits: Arabic-Indic (١٢٣) on screen. Years are never grouped (٢٠٢٥, not ٢٬٠٢٥).
- Months: Iraqi names: كانون الثاني، شباط، آذار، نيسان، أيار، حزيران، تموز، آب، أيلول، تشرين الأول، تشرين الثاني،
  كانون الأول. `validate` flags يناير/فبراير/… .
- Money: «دينار عراقي», with ألف / مليون / مليار / تريليون spelled out; dollar figures say «دولار أمريكي» and give the
  exchange rate used, with its source.
- Percentages: ٪ after the number (٤٠٪). Always say what the percentage is *of*.

## 6. Punctuation and typography
Arabic comma «،», semicolon «؛», question mark «؟», quotation marks «». No Latin punctuation next to Arabic
(`validate` warns). Kashida only in display titles. Never letter-space Arabic.

## 7. Headlines
- At most about 12 words per screen and about 26 characters per line.
- Question hooks may use Iraqi dialect; statement headlines stay in MSA.
- No clickbait that the reel does not answer. No ALL-CAPS Latin, no emoji in claims.
