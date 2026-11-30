#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Regenerates docs/readme/*.webp: screenshots the local site, lays them out with the cards in
// tools/readme-images/*.html, and encodes WebP in Chromium. Run `node guide/tools/build-data.cjs --public` first.
// Usage: node tools/readme-images.cjs
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),cards=path.join(__dirname,'readme-images'),raw=path.join(cards,'raw');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json','.svg':'image/svg+xml'};

function serve(){
  const server=http.createServer((req,res)=>{
    const url=decodeURIComponent(req.url.split('?')[0]),file=path.join(root,url.endsWith('/')?url+'index.html':url);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);return res.end();}
    res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server)));
}

async function shots(browser,site){
  const errors=[],page=async(w,h)=>{const p=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:2});p.on('pageerror',x=>errors.push(x.message));return p;};
  const gradient=require(path.join(root,'gradient.js'));
  let p=await page(1640,980);
  await p.goto(site+'/index.html',{waitUntil:'networkidle'});
  await p.evaluate(()=>{localStorage.clear();localStorage.setItem('ratwood-flavor-colors-v1',JSON.stringify(['E0B87C','C8A4C2','8A3B4F','EFDCBE','6F4A8E','B16D51']));});
  await p.reload({waitUntil:'networkidle'});
  const text=`# |((-=E0B87C彡★ ───── ｡･ﾟ･｡ ───── ✧ ───── ｡･ﾟ･｡ ───── ★彡=-))|
|((-=EFDCBE"Mind the step, traveller. The floor here bites."=-))|
---

Before you stands ${gradient('a weathered lamplighter','F8DFC0','E0B87C')}, tall and narrow-shouldered, with soot on his cuffs and ${gradient('a patient, ember-bright gaze','EEA862','8A3B4F')}.

-=EFDCBEHe hums while he works, and never quite finishes the song.=-

|-=C8A4C2♥ Favorites=-
-=C8A4C2Quiet company - ((and good tea))=-|`;
  await p.fill('#editor',text);await p.evaluate(()=>{const t=document.getElementById('editor');t.setSelectionRange(0,0);t.scrollTop=0;t.blur();});await p.waitForTimeout(300);
  await p.screenshot({path:path.join(raw,'raw-workshop.png')});
  await p.click('#open-image');await p.setInputFiles('#pick-image',path.join(root,'guide/assets/social/guide.png'));await p.waitForTimeout(500);
  const c=await p.locator('#pick-canvas').boundingBox();await p.mouse.move(c.x+c.width*0.2,c.y+c.height*0.34);await p.mouse.click(c.x+c.width*0.2,c.y+c.height*0.34);await p.waitForTimeout(150);
  await p.locator('#image-dialog').screenshot({path:path.join(raw,'raw-picker.png')});await p.close();
  p=await page(1440,900);
  await p.goto(site+'/guide/',{waitUntil:'networkidle'});await p.evaluate(()=>localStorage.clear());await p.reload({waitUntil:'networkidle'});
  await p.screenshot({path:path.join(raw,'raw-guide-start.png')});
  await p.goto(site+'/guide/#topic=sheet-7-r77',{waitUntil:'networkidle'});await p.waitForTimeout(500);
  await p.click('.ingredient-card >> nth=0');await p.waitForTimeout(700);await p.screenshot({path:path.join(raw,'raw-guide-recipe.png')});
  await p.goto(site+'/guide/',{waitUntil:'networkidle'});await p.click('.door button[data-door^="items|Dishes"]');await p.waitForTimeout(400);
  await p.click('.menu-search input');await p.keyboard.type('pie');await p.waitForTimeout(300);await p.keyboard.press('ArrowDown');await p.screenshot({path:path.join(raw,'raw-guide-search.png')});
  await p.goto(site+'/guide/#topic=guide-cooking',{waitUntil:'networkidle'});await p.waitForTimeout(500);await p.screenshot({path:path.join(raw,'raw-guide-guides.png')});
  await p.close();
  if(errors.length)throw new Error('Page errors while taking screenshots:\n'+errors.join('\n'));
}

async function render(browser,name){
  // the cards are 1600px wide; 1.5× gives the 2400px images the README uses
  const p=await browser.newPage({viewport:{width:1600,height:200},deviceScaleFactor:1.5});
  await p.goto('file://'+path.join(cards,name+'.html'),{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);
  const png=await p.screenshot({fullPage:true});
  const webp=await p.evaluate(async b64=>{const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);return c.toDataURL('image/webp',0.86).split(',')[1];},png.toString('base64'));
  if(!webp)throw new Error('This Chromium cannot encode WebP.');
  fs.writeFileSync(path.join(root,'docs/readme',name+'.webp'),Buffer.from(webp,'base64'));
  await p.close();
}

(async()=>{
  if(!fs.existsSync(path.join(root,'guide/data.js')))throw new Error('Run node guide/tools/build-data.cjs --public first.');
  fs.mkdirSync(raw,{recursive:true});
  const server=await serve(),site=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch();
  try{await shots(browser,site);for(const name of ['banner','workshop','picker','guide'])await render(browser,name);}
  finally{await browser.close();server.close();}
  console.log('Wrote docs/readme/{banner,workshop,picker,guide}.webp');
})().catch(error=>{console.error(error.message);process.exit(1);});
