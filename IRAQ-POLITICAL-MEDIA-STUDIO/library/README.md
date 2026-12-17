# Asset & project library

```
library/
├── catalog.json          every reusable asset: id, kind, file, sha256, licence, credit, source, tags, usedIn[]
└── assets/
    ├── logos/            final brand vectors (SVG); the engine falls back to the live-text wordmark
    ├── photos/           licensed or own photos (credit required)
    ├── cutouts/          paper cut-outs for collage scenes
    ├── textures/         paper, grain
    ├── maps/             extra geodata (e.g. governorate boundaries, with licence)
    ├── footage/          own or licensed video
    ├── collage/          finished collage-broll-explainers clips worth reusing
    └── audio/{music,sfx,vo}
```

Licences accepted: `own`, `licensed`, `cc-by`, `cc-by-sa`, `cc0`, `public-domain`, `government-public`,
`press-handout`, `collage-broll-explainers`. `unknown` is refused. Licences that require attribution refuse to
catalogue without `--credit`.

```bash
ipms library add ~/Downloads/parliament.jpg --kind photos --licence licensed --credit "Photographer / Agency" --tags parliament,baghdad
ipms library search parliament
ipms library use parliament-3fa2c1 <slug>          # → projects/<slug>/assets/… + credits.json
ipms library projects                              # project library: every project with its gate status
```

Media files are not committed by default (see `.gitignore`); `catalog.json` is. Store the binaries in your shared
drive or Git LFS and keep the catalogue in Git.
