import {Config} from '@remotion/cli/config';
import fs from 'node:fs';

// Use a local Chromium when available so nothing is downloaded.
// SAFAR_BROWSER overrides; the fallback is the pre-installed headless shell in cloud sessions.
const candidates = [process.env.SAFAR_BROWSER, '/opt/pw-browsers/chromium_headless_shell'].filter(Boolean) as string[];
const browser = candidates.find((p) => fs.existsSync(p));
if (browser) Config.setBrowserExecutable(browser);

Config.setVideoImageFormat('png');
Config.setOverwriteOutput(true);
