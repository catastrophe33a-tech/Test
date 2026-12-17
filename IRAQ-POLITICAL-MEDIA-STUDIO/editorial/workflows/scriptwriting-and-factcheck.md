# Scriptwriting & fact-checking workflow

Every reel goes through four stages. The pipeline **enforces** stages 2–4: `ipms render --final` and
`ipms export` refuse to run when a gate is open or stale.

```
idea ─▶ 1. research ─▶ 2. script (script.md) ─▶ 3. fact-check (factcheck.json) ─▶ 4. storyboard (reel.json) ─▶ preview ─▶ approve ─▶ render ─▶ export
                              └── approve script ──┘   └── approve factcheck ──┘   └── approve storyboard ──┘
                                                       investigations also: └── approve legal (mandatory) ──┘
```

## 1. Research
- Create the project from the calendar: `ipms calendar new-project <entry-id>` (or `ipms new <slug> --template …`).
- Collect primary sources first: official texts, IHEC/CBI/COSIT tables, court rulings, the original video.
  Save copies or archived URLs in `projects/<slug>/sources/` and register each in `factcheck.json → sources`.

## 2. Script (`script.md`)
Write narration in Arabic, one paragraph per beat. Mark **every factual claim** with a claim id:

```markdown
## الافتتاحية
كم يبلغ عجز الموازنة فعلاً؟ [[c1]]

## الأرقام
تقدّر الموازنة الإيرادات بـ… [[c2]] مقابل نفقات تبلغ… [[c3]]
```

Rules:
- One claim id per checkable fact (number, date, quote, attribution, causal statement).
- Every reel has one category (`meta.category`: خبر / تحليل / رأي / تحقيق). Opinion and analysis are never disguised as news; opinion names its author (`meta.author`).
- Language: simplified MSA; Iraqi dialect only in interactive headlines and questions (`editorial/style-guide.md`).
- Quotes: verbatim, with the original language kept in `factcheck.json` if translated.
- No claim about a named person's crime, health, religion or private life unless it is a matter of court record
  and legally reviewed.
- Right of reply: if a reel criticises a named institution or official, log the request for comment in `factcheck.json → replies`.

## 3. Fact-check (`factcheck.json`)
Each claim gets: `text`, `status` (`unverified` | `verified` | `disputed` | `false` | `removed`), at least one
source (two independent ones for anything contested), `checkedBy`, `checkedAt` and notes. Sources record publisher,
title, URL or archive link, publication date and access date.

```bash
ipms factcheck <slug>            # report: claims in script vs log, missing sources, status per claim
ipms factcheck <slug> --set c2 --status verified --by "Name" --source s1
```

Gates:
- Every `[[cN]]` in `script.md` must exist in `factcheck.json`, and every reel scene that shows a number,
  quote or date must reference a claim (`"claim": "c2"`).
- A claim used on screen must be `verified`. `disputed` is allowed only on a fact-check reel, together with its
  verdict scene.
- `ipms approve <slug> --stage factcheck --by "<checker>"` is refused while any claim fails; approval is hash-locked
  to `script.md` and `factcheck.json` and goes stale when either changes.

## 4. Storyboard (`reel.json`)
Build scenes from the template, wire `claim` ids and `source` captions, then `ipms validate` and `ipms preview`.
A second person approves the preview: `ipms approve <slug> --stage storyboard --by "<editor>"`.

## Investigations (category `investigation`)
- Every on-screen claim: at least **two independent sources from different publishers** (enforced).
- Right of reply requested and logged in `factcheck.json → replies` before the final render (enforced).
- Allegations attributed on screen («بحسب…»، «يُتّهم…») or carried by a document/quote scene with its source (checked).
- **Legal sign-off is mandatory**: `ipms approve <slug> --stage legal --by "<legal reviewer>"`. It is hash-locked to
  `script.md`, `reel.json`, `factcheck.json`, `data/` and `sources/`; any later edit makes it stale and blocks the render.

## Corrections
If an error is found after publishing: fix the source log, set the claim to `removed` or correct it, re-render,
and post a correction with the `correction` CTA from `brand.json`. Keep the old export and its manifest;
`exports/manifest.json` keeps the hash history.
