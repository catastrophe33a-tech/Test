// Presses the voice button with a stand-in for the browser's listener and checks what the page does.
const { srv, chromium } = require('./look.cjs'), out = process.argv[2];
srv.listen(0, async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 360, height: 740 } })).newPage(); let bad = 0;
  p.on('pageerror', e => { bad++; console.log('ERROR', e.message); });
  await p.addInitScript(() => { window.webkitSpeechRecognition = window.SpeechRecognition = class { start() { window.ear = this; window.starts = (window.starts || 0) + 1; if (window.refuse) setTimeout(() => { this.onerror({ error: 'not-allowed' }); this.onend && this.onend(); }); } abort() {} };
    window.sayIt = t => { const r = [{ transcript: t }]; r.isFinal = true; window.ear.onresult({ resultIndex: 0, results: [r] }); }; });
  await p.goto('http://localhost:' + srv.address().port + '/'); await p.click('#try'); await p.click('#mic');
  const line = () => p.textContent('#voice b'), want = async (say, re) => { await p.evaluate(t => window.sayIt(t), say); const l = await line(), ok = re.test(l); if (!ok) bad++; console.log(ok ? 'ok ' : 'BAD', say, '=>', l); };
  await want('كبره', /٦١ ملم/); await want('الحواف ثلاثين بالمية', /٣٠٪/); await want('وجه اثنين', /وجه ٢/); await want('اسحبه لجوه', /وجه ٢، ١٠ ملم/); await want('اسحب وجه ثلاثة لجوه عشرين ملم', /وجه ٣، ٢٠ ملم/);
  await want('اخرم وجه واحد', /نافذ/); await want('رجع الوجه', /رجع مكانه/); await want('شلونك', /وما عرفت/); await p.waitForTimeout(500); if (out) await p.screenshot({ path: out + '/voice.png' });
  await want('تراجع', /رجّعت/); await want('اطبعه', /لوحة/); if (!await p.evaluate(() => document.querySelector('#print').open)) { bad++; console.log('BAD sheet'); }
  await p.waitForTimeout(200); if (out) await p.screenshot({ path: out + '/voice-print.png' });
  await want('خليه سبعين ملم', /٧٠/); if (!/٧٠/.test(await p.textContent('#pSide'))) { bad++; console.log('BAD sheet size'); }
  await want('سد اللوحة', /سدّيت/);
  await p.evaluate(() => window.ear.onend()); await p.waitForTimeout(700); console.log('listens again', await p.evaluate(() => window.starts));
  await p.waitForTimeout(800); await p.reload(); await p.click('#try'); await p.waitForTimeout(900); const size = await p.textContent('#bSize output'); if (!/٧٠/.test(size)) { bad++; console.log('BAD not kept', size); }
  await p.evaluate(() => { window.refuse = true; }); await p.click('#mic'); await p.waitForTimeout(200); console.log('refused:', await line(), '/', await p.textContent('#voice p'));
  console.log(bad ? bad + ' BAD' : 'all good'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
