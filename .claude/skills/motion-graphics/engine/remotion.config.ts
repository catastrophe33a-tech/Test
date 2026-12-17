import {Config} from '@remotion/cli/config';
import fs from 'node:fs';
import os from 'node:os';

// Use the pre-installed headless shell when present (no download needed in cloud sessions).
const candidates = [
  process.env.MG_BROWSER,
  '/opt/pw-browsers/chromium_headless_shell',
].filter(Boolean) as string[];
const browser = candidates.find((p) => fs.existsSync(p));
if (browser) Config.setBrowserExecutable(browser);

Config.setConcurrency(Math.max(1, os.cpus().length));
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setChromiumOpenGlRenderer('swangle');
Config.setOverwriteOutput(true);
