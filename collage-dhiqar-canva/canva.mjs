#!/usr/bin/env node
// Prints the code for Canva's design editor (its edit-design-v2 tool) that puts the clips, words and strike lines on the pages.
//   node canva.mjs pages            adds the empty pages
//   node canva.mjs fill ids.json    fills them. ids.json: {"A1": ["page id", "video id"], ...}
import {readFileSync} from 'node:fs';
import {PAL, layout} from './type.mjs';
const FONT = {Jomhuria: ['J', 'YADSJ8A3saY,0'], Cairo: ['C', 'YAFdtXpDzlQ,0'], Anton: ['A', 'YACgEcYqQ-A,0']};
const pages = await layout(), title = (p) => p.id + ' ' + (p.text.filter((t) => t.font === 'Jomhuria').sort((a, b) => b.ink[3] - a.ink[3])[0]?.words ?? '');
if (process.argv[2] === 'pages') console.log(`const ops=[];for(const t of ${JSON.stringify(pages.map(title))})ops.push(add_page({title:t,width:1080,height:1920,background_color:"${PAL.night}"}));return ops;`);
else {
  const ids = JSON.parse(readFileSync(process.argv[3])), use = [...new Set(pages.flatMap((p) => [...p.text.map((t) => t.color), ...p.box.map((b) => b[4])]))], only = process.argv[4]?.split(',');
  console.log(`const ops=[],F={${Object.values(FONT).map(([k, v]) => `${k}:"${v}"`).join(',')}},K=${JSON.stringify(use.map((c) => PAL[c]))};
const G=(p,v,T,B)=>{ops.push(add_video({page_id:p,video_id:v,top:0,left:0,width:1080,height:1920}));for(const [s,f,z,l,y,w,c] of T)ops.push(add_text({page_id:p,text:s,top:y,left:l,width:w,font_size:z,font_ref:F[f],font_weight:f=="C"?"bold":"normal",color:K[c],text_align:"center",line_height:1}));for(const [l,y,w,h,c,r] of B||[])ops.push(add_shape({page_id:p,top:y,left:l,width:w,height:h,color:K[c],rotation:r}));};`);
  for (const p of pages) if (!only || only.includes(p.id)) console.log(`G("${ids[p.id][0]}","${ids[p.id][1]}",${JSON.stringify(p.text.map((t) => [t.words, FONT[t.font][0], t.size, t.left, t.top, t.width, use.indexOf(t.color)]))}${p.box.length ? ',' + JSON.stringify(p.box.map(([x, y, w, h, c, r]) => [x - w / 2, y - h / 2, w, h, use.indexOf(c), r])) : ''});`);
  console.log('return ops;');
}
