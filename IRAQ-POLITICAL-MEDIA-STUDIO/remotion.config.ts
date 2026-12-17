// Used by `npm run studio` (Remotion Studio). The pipeline bundles programmatically with the same settings.
import fs from 'node:fs';
import {Config} from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setPixelFormat('yuv420p');
Config.setCodec('h264');
Config.setCrf(18);
const browser = process.env.IPMS_BROWSER ?? '/opt/pw-browsers/chromium_headless_shell';
if (fs.existsSync(browser)) Config.setBrowserExecutable(browser);
// Studio previews the example project; set IPMS_PROJECT to preview another one.
Config.setPublicDir(process.env.IPMS_PROJECT ?? 'projects/example-budget-explainer');
