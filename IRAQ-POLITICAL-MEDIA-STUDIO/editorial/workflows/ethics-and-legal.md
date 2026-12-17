# Ethics & legal checklist (political content, Iraq)

Not legal advice. Have the account's own lawyer review this list once and before any contentious story.

- [ ] **Accuracy:** every on-screen fact is `verified` in `factcheck.json` (enforced).
- [ ] **Fairness:** the named side was offered a reply (logged in `factcheck.json → replies`) or the reel says
      "لم نتمكن من الحصول على تعليق".
- [ ] **Labelling:** category is correct (`meta.category`: خبر / تحليل / رأي / تحقيق); opinion names its author.
- [ ] **Investigations:** legal sign-off recorded (`ipms approve <slug> --stage legal`), mandatory and hash-locked;
      two independent sources per claim; right of reply logged.
- [ ] **Language:** no banned sectarian or dehumanising terms (`editorial/style-lexicon.json`, enforced by `ipms validate`).
- [ ] **No incitement:** no sectarian, ethnic or tribal generalisations, no calls to violence, no dehumanising
      language. Check against the national media regulator's (Communications and Media Commission) current
      broadcast content rules; they change, so read the current text.
- [ ] **Defamation:** allegations about named people only with court or official record, and phrased as allegations.
- [ ] **Privacy & safety:** no faces of private individuals or minors without consent; blur people at protests
      unless they are public figures acting publicly; never reveal a confidential source.
- [ ] **Images & music:** licence logged in `library/catalog.json`; no platform-library music in YouTube exports
      unless it is cleared for YouTube.
- [ ] **Synthetic media:** collage B-roll is illustrative and labelled as such when it could be mistaken for
      footage; no AI likeness of real people; no generated "documents".
- [ ] **Elections:** respect IHEC silence periods and rules on publishing polls or results before official
      announcement.
- [ ] **Corrections:** visible correction posted within 24 h of a confirmed error.
