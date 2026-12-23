/* SPDX-License-Identifier: AGPL-3.0-or-later */
// Hand-written content is never held back by a game update. When a game file it relies on changed, the update still
// publishes, tools/carry-reviews.py lists the module in sources/review-queue.json, and the pages written from that
// file get a short "may be out of date" line until someone rechecks them and removes the queue entry.
const guides=require('./guides-content.cjs').guides;
const hits=(files,paths)=>paths.some(p=>files.some(f=>p===f||p.startsWith(f.replace(/\/?$/,'/'))));
const pathsOf=(t,title)=>(t.sources||[]).filter(s=>!title||s.title===title).map(s=>(s.url.match(/\/blob\/[0-9a-f]{40}\/([^#]+)/)||[])[1]).filter(Boolean);
// character notes have no per-note citation: a changed file flags the kind of choice it defines (or all, for shared files)
const CHARACTER_FILES=[[/character_flaw\//,'/datum/charflaw/'],[/quirks\/|_quirk\.dm$/,'/datum/quirk/'],[/virtues\/|_virtue\.dm$/,'/datum/virtue/']];
const PAGES={
  'guide/tools/guides-content.cjs':(t,files)=>guides[t.id]&&hits(files,pathsOf(t)),
  'guide/tools/handler-content.cjs':(t,files)=>hits(files,pathsOf(t,'Ratwood 2.0 handler')),
  'guide/tools/characters-content.cjs':(t,files)=>t.reviewedNote&&t.section==='characters'&&files.some(f=>{const kind=CHARACTER_FILES.find(([re])=>re.test(f));return !kind||(t.sourceType||'').startsWith(kind[1]);}),
  'guide/tools/special-items-content.cjs':t=>t.reviewedNote&&t.section!=='characters'
};

function apply(data,queue){
  let flagged=0;
  for(const [module,entry] of Object.entries(queue?.modules||{})){
    const match=PAGES[module];if(!match)continue; // scenario data and native mechanics have no pages of their own
    for(const t of data.topics)if(match(t,entry.files)){t.reviewFlag={checked:entry.reviewedAt.slice(0,10)};flagged++;}
  }
  // hand-written recipe steps whose own game code changed carry the mark from import-preparation-routes.py
  for(const t of data.topics)if(!t.reviewFlag&&t.preparationRoutes?.some(r=>r.recheck)){t.reviewFlag={};flagged++;}
  return flagged;
}
module.exports={apply,PAGES};
