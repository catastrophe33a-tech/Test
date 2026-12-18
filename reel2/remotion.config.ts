import {Config} from '@remotion/cli/config';
// Use the pre-installed headless Chromium so nothing has to be downloaded.
Config.setBrowserExecutable('/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell');
Config.setVideoImageFormat('jpeg');
