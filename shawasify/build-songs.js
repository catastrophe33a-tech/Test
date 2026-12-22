/* Runs on the host at each deploy: lists songs/ in songs.json so every visitor can play them. */
const fs = require('fs'), path = require('path');
const at = p => path.join(__dirname, p);

/* Reuse the app's own tag readers, so there is one copy of that code. */
const app = fs.readFileSync(at('app.js'), 'utf8');
const from = app.indexOf('const AUDIO_EXT'), to = app.indexOf('function readDuration');
if (from < 0 || to < from) throw new Error('Tag readers not found in app.js');
const { readTags, AUDIO_EXT } = new Function(app.slice(from, to) + '\nreturn { readTags, AUDIO_EXT };')();

(async () => {
  const files = fs.existsSync(at('songs')) ? fs.readdirSync(at('songs')) : [];
  const songs = files.filter(f => AUDIO_EXT.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  fs.rmSync(at('covers'), { recursive: true, force: true });
  const list = [];
  for (const f of songs) {
    const base = f.replace(/\.[^.]+$/, ''), tag = await readTags(new Blob([fs.readFileSync(at('songs/' + f))]));
    const name = base.replace(/^\d{1,3}[\s._-]+(?=\D)/, ''), dash = name.split(' - ');
    const lrc = files.find(x => x.toLowerCase() === base.toLowerCase() + '.lrc');
    const song = {
      file: f, url: 'songs/' + encodeURIComponent(f),
      title: tag.title || (dash.length > 1 ? dash.slice(1).join(' - ') : name),
      artist: tag.artist || (dash.length > 1 ? dash[0] : 'Unknown artist'), album: tag.album || 'Unknown album',
      lyrics: lrc ? fs.readFileSync(at('songs/' + lrc), 'utf8') : tag.lyrics || ''
    };
    if (tag.cover && tag.cover.size) {
      fs.mkdirSync(at('covers'), { recursive: true });
      song.coverUrl = `covers/${list.length + 1}.${/png/.test(tag.cover.type) ? 'png' : 'jpg'}`;
      fs.writeFileSync(at(song.coverUrl), Buffer.from(await tag.cover.arrayBuffer()));
    }
    list.push(song);
  }
  /* youtube.json: songs that play through YouTube's own player. */
  if (fs.existsSync(at('youtube.json'))) for (const y of JSON.parse(fs.readFileSync(at('youtube.json'), 'utf8')))
    list.push({ youtube: y.id, title: y.title, artist: y.artist, album: 'YouTube', duration: y.duration || 0, lyrics: '' });
  fs.writeFileSync(at('songs.json'), JSON.stringify(list, null, 1));
  console.log(`Listed ${list.length} public songs`);
})().catch(e => { console.error(e); process.exit(1); });
