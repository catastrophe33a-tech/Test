---
name: storyscope
description: Write, diagnose and revise fiction at the level of narrative structure, using the StoryScope research (arXiv 2604.03136) on how AI stories differ from human ones. Use whenever the user wants a short story, scene, plot outline, screenplay or film/reel narrative written or improved, asks why a story feels generic, flat, preachy, predictable, too tidy or "like AI", or wants a story compared with human and AI habits, in any language. Also for Arabic requests such as اكتب قصة، حسّن قصتي، القصة تبين ذكاء اصطناعي، راجع الحبكة، سيناريو. Not for essays, marketing copy or grammar-only edits.
---

# StoryScope: narrative choices, not polish

The StoryScope study compared 10,272 human stories with five AI versions of each premise. AI fiction gave itself away through *what happens and how it is told*, not only its wording: a classifier that ignored style still reached 93.2 macro-F1. After line edits removed AI phrasing from a sample of stories, it lost only 1.6 points. So polishing sentences does not fix a generic story. Changing its decisions does.

Two ideas drive this skill:

- **Your first idea is probably the common one.** The table below is measured on Claude's own stories. Expect these pulls while you write.
- **Human stories were more varied, not opposite.** Reversing every default only creates a new formula. Pick the few departures that this premise earns, and keep a default when it is right for the story.

## Claude's defaults

Percent of stories (Claude Sonnet 4.6 in the study) against human stories:

| Pull | Claude | Human |
|---|---|---|
| Long aftermath: several scenes or time jumps after the climax | 60 | 15 |
| Protagonist grows or is enlightened | 80 | 44 |
| Climax resolved by inner acceptance | 59 | 27 |
| Protagonist framed as plainly good | 62 | 30 |
| Protagonist's own choice settles the ending | 76 | 46 |
| Narrator states the theme | 80 | 51 |
| Emotion shown mainly through body sensation and metaphor | 68 | 39 |
| Weather or setting mirrors mood | 79 | 47 |
| Sets up expectations and simply fulfills them | 81 | 53 |
| Conflict carried by silence or avoidance | 45 | 21 |
| Central relationship heals | 42 | 19 |
| No subplot at all | 74 | 57 |
| Ends in irreversible loss | 6 | 27 |
| High variety of event types | 21 | 51 |
| Red herrings | 10 | 33 |

Claude's stories also escalate less and hold fewer, more predictable events.

## Pick the mode

- **Write**: a new story, scene or script.
- **Diagnose**: explain what a draft does and where it is generic.
- **Revise**: change an existing draft.

Work in the user's language and dialect. Keep field names and feature IDs out of the reply unless they ask for them; say "the ending explains itself", not "SIT_MET_303 = 5".

## Write

1. **Settle the decisions before any prose.** In a few private lines, note the obvious version of: whose side the story takes, what the protagonist does wrong, what settles the climax, what the last image is, the order of events, one thing that happens for its own sake.
2. **Change two to four of them** where the premise gains from it. `references/moves.md` has options for each habit, with the cost of each. Read it when planning anything longer than a scene.
3. **Give the change consequences.** A morally mixed protagonist needs an act the reader can hold against them, not a sentence saying that they are flawed. A time jump should change what an earlier scene means.
4. **Write**, following the user's length, genre and tone. Their instructions outrank everything here: a bedtime story may well want a clear lesson and a warm ending.
5. **Reread the last fifth.** This is where the defaults gather. Cut any sentence that tells the reader what the story meant, and test whether it can stop a scene earlier.

Deliver the story first. Add a line on the choices you made only if it helps the user steer.

## Diagnose

For a quick opinion, read the draft against the table and name the three or four choices that matter most, each with evidence from the text.

For a full profile, or when comparing drafts:

1. Print the questionnaire: `python3 scripts/story_profile.py questions` (50 questions, about 8k tokens). Add `--set core` for the paper's 30, `--set claude` for the 20 where Claude differs most.
2. Read the whole story, then answer every question from the text, in a JSON object of `{"FEATURE_ID": "value"}`. Use a list for multi-select questions and `"n/a"` where the story gives no basis. Judge what is on the page, not what you know of its author. When you wrote the draft yourself, look for evidence against your intention.
3. Run `python3 scripts/story_profile.py report labels.json`. It shows which choices are more common in AI stories, which are more common in human ones, and the rates behind each.
4. Turn it into advice. A flagged choice is a question, not a fault: ask whether this story needs it. Report the few that weaken the story, quote the lines, and say what works.

Reply shape:

- One sentence on the main structural issue
- Three or four findings: what the story does, where, what it costs, one concrete alternative
- What to keep

## Revise

1. Diagnose first, then choose the smallest set of structural changes that solves the main issue. One changed decision early often fixes several later symptoms.
2. If a change would alter the plot, the ending or a character's morality, tell the author and let them choose, unless they already gave you a free hand. It is their story.
3. Make the change through the whole draft. A new ending with the old foreshadowing reads worse than before.
4. Preserve the author's voice, dialect, names and facts. Do not add polish they did not ask for.
5. Say what changed and why, briefly.

## Limits to respect

- **Never give an authorship verdict.** Human and AI ranges overlap: the most conventional tenth of human stories make more AI-common choices than the least conventional tenth of AI stories. If someone wants to accuse a student or writer, explain that this describes choices and cannot prove who wrote something.
- **It is not a detector bypass.** Text-based detectors in the study scored above 99 without looking at narrative, so do not promise that a revision will pass one. If the user must disclose AI help, revision does not change that.
- **The evidence has a scope**: mostly English-language short stories of about 5,000 words from published anthologies, two thirds literary fiction. For Arabic work, poetry, very short pieces, children's stories or reels, use it as a set of craft questions and say that the percentages were not measured there.
- **Your labels will differ from the study's.** In a one-story check, Claude matched the study's model on 33 of 50 answers (39 allowing near misses), and an AI story landed inside the human range. Treat the typical counts as rough context and never lean on a single feature.

## Files

- `references/moves.md`: options for replacing each habit, with trade-offs. Read for Write and Revise.
- `references/features.json`: the 50 questions with human, AI and Claude rates. The script reads it; open it only to look up one feature.
- `scripts/story_profile.py`: `questions` and `report`. Standard library only.
