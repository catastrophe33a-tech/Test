# talaqa-reel

Opening shot of the first reel for the design account TALAQA (طلقة). A trial of this one scene: 1080 × 1920, 30 fps, 4.8 s. Everything is made by code; no stock footage and no paid tool.

A pencil sketch on paper, black letters cut from board land on it, a bullet enters at the start of the T, half a second of slow motion at the first hit, then normal speed through the other letters. The board is red inside, so red appears only when a letter breaks. The sketch stays behind.

| File | What it does |
|---|---|
| `timeline.py` | All timing: landings, hit, slow motion, bullet speed |
| `glyphs.py` | Letter outlines from the font file, and how they break |
| `textures.py` | The pencil sketch, and «طلقة» engraved on the case |
| `scene.py` | The 3D scene, camera, light and render (Blender as a Python module, Cycles) |
| `sound.py` | Gunshot, slowed impact, breaking, falling pieces. No music |

```sh
python3 -m venv .venv && . .venv/bin/activate      # bpy 5.3.1 needs Python 3.13
pip install -r requirements.txt
python scene.py --font cutout --out renders/cutout  # continues where it stopped
python sound.py renders/cutout.wav cutout           # after scene.py: it reads the letter positions
ffmpeg -framerate 30 -i renders/cutout/%04d.png -i renders/cutout.wav -c:v libx264 -crf 15 -preset slow -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart renders/talaqa-cutout.mp4
```

- `--font`: `cutout`, `stripes` or `deco`. `--bullet`: `slim` (brass, copper point) or `wide` (dark gold, silver point).
- Quick look: `--pct 25 --samples 6`. Single frames: `--frames 44,72`.
- A full-size frame takes about 35 s on 4 processor cores.

**Rights:** the three traced fonts are in `fonts/restricted/`. The owner has to approve one of them before this is public.
