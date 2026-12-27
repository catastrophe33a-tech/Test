---
name: idea
description: Use when the user brings an idea to make and has not named a skill for it, such as a website, launch, ad, video, reel, story, 3D character, 3D model, explainer or app, or types "/idea". Also for Arabic requests such as عندي فكرة، سوّيلي موقع، سوّيلي فيديو، ريل، إعلان، قصة، شخصية ثري دي، تطبيق. Not for bug fixes, questions, small edits or work already under way.
---

# Idea: pick the group, then make it

The skills in this repository work best in small groups, where each one hands its result to the next. Pick the group from the finished thing the user wants, then run its skills in order.

## Start

1. **Name the finished thing:** a page, a video, a 3D object, a story or an app. If a skill was named, use that one and add only what it needs.
2. **Pick one group** from the table. Take the smallest that delivers it. For two finished things, such as a site and its video, run two groups in order and reuse the first one's words, colours and assets.
3. **Tell the user in one or two lines**, in their language and dialect: the group, its steps in plain words, and anything that costs money. Then begin. For example: "راح أستخدم مجموعة الموقع: أكتب النصوص، أصمم الصفحة، وبعدها أفحصها على الموبايل."
4. **Ask one short question only** when two groups fit and would deliver different things ("a video or a page?"). Put your recommendation first.
5. **Load each skill with the Skill tool when its step starts**, not all at once. The skill's own instructions, approvals and checks then apply.

## Groups

| The user wants | Group, in order | What passes along |
|---|---|---|
| **Website** or landing page | `taste-copywriting` → `design-taste-frontend` | Final words, then the page |
| **Website with a 3D character** | `find-3d-assets`, else `create-3d-avatar` → `taste-copywriting` → `design-taste-frontend` with `embed-three-ws-avatar` | The rigged GLB address goes in the embed's `body` |
| **Video of a finished site or app** | `brag` (it chooses `brag-slim` itself) | The project folder or site address |
| **Ad, motion graphics or film from a brief** | `cinetic-studio`; put `storyscope` first if it has characters and a plot | The settled script |
| **News reel**: a news story, or the owner's script and recording about one | `news-reel` | Checked facts, script and voice |
| **Explainer reel or short documentary** | `collage`; put `storyscope` first only for a fictional story | The script, used word for word |
| **One 5-second collage shot** for a spoken line | `collage-broll-explainers` (paid) | The line |
| **Story or screenplay** | `storyscope` | |
| **3D object** | `find-3d-assets`, else `generate-3d-model` | A GLB address |
| **3D character** | `find-3d-assets`, else `create-3d-avatar`; `rig-a-model` only for a GLB without a skeleton | A rigged GLB address |
| **3D from the user's photo** | Person or character: `create-3d-avatar`. Object: `img2threejs` | A GLB, or Three.js code |
| **How a machine works** | `anatomy`; use `collage` or `cinetic-studio` instead if they want a video | A link to share |
| **App or new feature** | `brainstorming` → `writing-plans` → `executing-plans` with `test-driven-development`; `design-taste-frontend` for its screens | Approved design, then plan |
| **Full launch** | The website group, then `brag` on the finished site | The finished site |

If nothing fits, use the closest single skill or no skill, and say so.

`brainstorming` asks for approval of a design before building. It leads the app group. In the other groups, the group's own skills settle the direction.

Finish every group with `verification-before-completion`: open the page or load the model before calling it done. For a video, run `check-video` on the final file and look at its contact sheet.

## Know before choosing

- **Money:** `collage-broll-explainers` spends MaxFusion credits, and textured models in `img2threejs` spend Tripo credits. State the exact cost and get a yes before each paid step. Offer the free route first: `collage` for the video, the procedural route for the model.
- **three.ws needs an account** for making and rigging models, and the free lane has limits. Searching the catalogue is free. Look at the model before building a page around it.
- **Arabic video:** the free voice in `collage` and `brag` has no Arabic, so ask for the user's own recording. The `ransom` lettering in `collage` places letters separately, which breaks joined Arabic. Cut whole Arabic words instead.
- **Fonts:** follow the font rules in the repository's `CLAUDE.md`.
