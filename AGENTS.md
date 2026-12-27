# Repository instructions for Codex

## Shared rules

- Read the root `CLAUDE.md` before work. It is the authoritative repository font policy. Also honor applicable instructions in the target project and any nested AGENTS.md. Preserve existing project behavior, assets and unrelated changes.
- For a new idea or `/idea`, read `.claude/skills/idea/SKILL.md` and route by the intended deliverable. Use the smallest suitable group in its listed order. A named skill takes priority and only necessary supporting skills are added. Bug fixes, questions, small edits and resumed work do not trigger idea automatically.
- Explain the selected group in the user's language in one or two lines, including likely paid steps. Ask one concise question only if deliverable ambiguity changes the group.
- At each step, load the actual corresponding `.claude/skills/<name>/SKILL.md` and relevant referenced files/scripts/assets relative to that skill's directory. Prefer an already installed compatible skill if it is the same workflow and version. Claude's Skill tool and slash commands are not prerequisites in Codex; read the repository file directly when the skill is not natively registered. Do not claim a skill was loaded merely because its name was mentioned. Do not load all skill bodies at once.
- Respect each skill's genuine dependencies, approvals and verification. Translate host-specific tool calls to available equivalent capabilities only when they preserve the requested workflow, results and limits. If an essential provider or tool is unavailable, disclose it, offer a feasible free/local route, and execute remaining authorized work. Never simulate successful tool calls or fabricate outputs. Do not create accounts, expose credentials or publish without authorization.
- For the app group, honor brainstorming's design approval before implementation, then plan, implement with TDD, and verify. If no skill fits, use the closest appropriate single skill or ordinary execution.

## Fonts and Arabic

- Use repository fonts for new work unless the owner explicitly chooses otherwise. Cairo (200–1000) for body/UI/numbers, Aref Ruqaa (400/700) for large Arabic titles, Great Vibes (400) for short decorative English. Use `fonts/fonts.css` for web with the required local font files and OFL notices copied into the served project; use TTF for image/video/PDF. Do not replace existing finished projects' fonts, including shawasify/, unless asked.
- Apply the full glyph/fallback and traced-font rules in `fonts/README.md`. Great Vibes has no Arabic; EYEN Ammon lacks Latin and several Kurdish/Persian letters; Cairo and Qatar2022 lack ە ێ ۆ ڵ ڕ, so use Aref Ruqaa where needed. Check RTL, Arabic shaping, actual font loading and text rendering. For Arabic collage use whole words, not separately animated letters. For Arabic narration in collage/brag, offer the user's recording because their free voice lacks Arabic.
- Restricted fonts (Qatar2022 Arabic, EYEN Ammon and traced fonts) are for private drafts by default. Explain the missing license/rights and obtain explicit approval before public/commercial use; permission from the owner alone does not establish third-party licensing rights. Default to Cairo or Aref Ruqaa for public work. If the rendering tool cannot use the repository font, disclose this before claiming compliance and use a suitable local renderer if available.

## Costs and tools

- Prefer a free route. Verify current pricing and quotas before any paid call; state provider, exact charge, units, remaining quota if known, and obtain explicit approval for each paid step including paid retries. Unknown price or allowance is not permission to spend. Never silently substitute a paid provider.
- `collage-broll-explainers` uses MaxFusion credits and retains its metaphor/still/video confirmation gates; offer `collage` as the free route. `img2threejs` textured route uses Tripo credits; offer its procedural route first. Optional paid backends need separate consent.
- `find-3d-assets` catalog search is free according to the skill. `create-3d-avatar`, `generate-3d-model`, `rig-a-model` free lanes require a three.ws account and have limits. Inspect a model before depending on it. Never assume external network access, API credentials or tools merely because a skill documents them.
- `brag` owns the choice of its bundled `slim.md` based on its exact-model/flags rules; don't guess the model or dispatch directly by brand. Check real renderer, dependencies, project assets and font availability before promising a final file.

## Execution and delivery

- Keep user-requested output format, timing, source files and project constraints. Finish every idea group with `verification-before-completion`: run actual checks, open the website, inspect the rendered video/model, and report evidence and any untested parts. For other tasks use relevant verification.
- Distinguish selection, reading a skill, producing code/assets, running tools, rendering, and verifying the result. Do not imply a result exists until it is generated. Record dependency or access limitations and what remains.
- When asked for review or a proposal only, show files and diff and wait for explicit approval before repository edits, commits, pushes, pull requests or deployment. Respect any stricter authorization in the current request.
- For ChatGPT and Work usage, see `docs/CHATGPT-WORK.md` (copyable instructions). The existing `CLAUDE.md` and Claude skills remain canonical.
