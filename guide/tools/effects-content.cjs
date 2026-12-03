// SPDX-License-Identifier: AGPL-3.0-or-later
// "What it does" for potions, drinks, worn items and spells, from current-effects.json.
// Plain calls only: status effects (with their stats and traits), healing or damage per tick,
// energy and fatigue changes, and traits granted. Calls under a condition are marked "sometimes".
const {revision}=require('./handler-content.cjs');
const base=`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${revision}/`;
const STATS={STR:'Strength',PER:'Perception',INT:'Intelligence',CON:'Constitution',WIL:'Willpower',END:'Endurance',SPD:'Speed',LCK:'Fortune',LUC:'Fortune'};
const WHEN={on_mob_life:'While it is in you',on_mob_add:'When you drink it',on_mob_metabolize:'When it takes effect',overdose_start:'If you take too much',overdose_process:'If you take too much',reaction_mob:'When it touches you',equipped:'While worn',cast:'When cast',on_cast:'When cast',invoke:'When cast',on_life:'While active',on_hit:'On hit'};
const num=n=>+Math.abs(n).toFixed(2);
const time=v=>{const m=String(v||'').match(/^\(?\s*(\d+(?:\.\d+)?)\s*(SECONDS|MINUTES|HOURS)\s*\)?$/);if(!m)return null;const n=+m[1],u=m[2].toLowerCase();return `${n} ${n===1?u.slice(0,-1):u}`;};

function apply(data,src){
  const traits=new Map(data.topics.filter(t=>/^TRAIT_/.test(t.sourceType||'')).map(t=>[t.sourceType,t]));
  const statuses=new Map(data.topics.filter(t=>/^\/datum\/status_effect/.test(t.sourceType||'')).map(t=>[t.sourceType,t]));
  const traitName=x=>traits.get(x)?.title||null;
  // a status effect in words: its stats, the traits it adds, and how long it lasts outside a potion
  const describe=(type,inPotion,passed)=>{
    const info=src.statuses[type]||{},parts=[];
    const stats=Object.entries(info.stats||{}).map(([k,n])=>`${STATS[k]||k} ${n>0?'+':''}${n}`);
    if(stats.length)parts.push(stats.join(', '));
    const added=(src.effects[type]?.on_apply?.traits||[]).map(x=>traitName(x.trait)).filter(Boolean);
    if(added.length)parts.push('gives '+added.join(', '));
    const name=statuses.get(type)?.title;
    // a time the call passes wins; other arguments (a source, a count) leave the effect's own duration
    const lasts=time(passed)||time(info.duration);
    // effects with no page of their own still get named, from their code name
    const head=name||(parts.length?'':type.split('/').pop().replace(/_/g,' ').replace(/^./,c=>c.toUpperCase()));
    return `${head}${parts.length?(head?': ':'')+parts.join('; '):''}${inPotion?'':lasts?` for ${lasts}`:''}`;
  };
  const lines=(proc,row)=>{
    const out=[],some=x=>x.cond?' (sometimes)':'',potion=proc==='on_mob_life';
    const tick=['on_mob_life','overdose_process','on_life'].includes(proc)?' each tick':''; // once-off procs such as a spell cast act a single time
    for(const s of row.status){const d=describe(s.type,potion,s.duration);if(d)out.push(d+some(s));}
    for(const d of row.damage){if(!d.amount)continue;out.push(d.kind==='stamina'?`${d.amount<0?'Lowers':'Raises'} fatigue by ${num(d.amount)} ${tick}${some(d)}`:`${d.amount<0?'Heals':'Deals'} ${num(d.amount)} ${d.kind}${tick}${some(d)}`);}
    for(const e of row.energy)out.push(`${e.amount<0?'Drains':'Restores'} ${num(e.amount)} energy${tick}${some(e)}`);
    for(const e of row.stamina)out.push(`${e.amount<0?'Lowers':'Raises'} fatigue by ${num(e.amount)}${tick}${some(e)}`);
    for(const s of row.stats)out.push(`${STATS[s.stat]||s.stat} ${s.amount>0?'+':''}${s.amount}${some(s)}`);
    for(const x of row.traits){const n=traitName(x.trait);if(n)out.push(`Gives the ${n} trait${some(x)}`);}
    return [...new Set(out)];
  };
  let count=0;
  for(const t of data.topics){
    const own=t.sourceObjectType||t.sourceType;if(!own)continue;
    const type=src.effects[own]?own:src.filled[own];
    // a projectile spell's hit lives on its projectile, or the nearest parent that defines on_hit
    let shot=t.projectileType;while(shot&&!src.effects[shot]?.on_hit)shot=shot.replace(/\/[^/]+$/,'').replace(/^\/obj\/projectile$/,'');
    const procs=(type||shot)&&{...(type&&src.effects[type]),...(shot&&{on_hit:src.effects[shot].on_hit})};if(!procs)continue;
    const handWritten=(t.facts||[]).some(f=>f.label==='Effect while in you');
    const facts=[],links=new Set(),sources=[];
    for(const [proc,row] of Object.entries(procs)){
      if(!WHEN[proc]||(proc==='on_mob_life'&&handWritten))continue;
      if(proc==='equipped'&&t.sections?.some(s=>s.title==='While worn'))continue; // worn stats and traits are already listed
      const found=lines(proc,row);if(!found.length)continue;
      facts.push({label:WHEN[proc],value:found.join('. ')+'.'});
      for(const s of row.status)if(statuses.has(s.type))links.add(statuses.get(s.type).title);
      for(const x of row.traits)if(traits.has(x.trait))links.add(traits.get(x.trait).title);
      const [file,line]=row.source.split('#L');sources.push({title:'Effect code',url:`${base}${file}#L${line}`});
    }
    if(!facts.length)continue;
    t.sections=(t.sections||[]).filter(s=>s.title!=='What it does');
    t.sections.push({title:'What it does',facts,links:[...links]});
    t.sources=[...(t.sources||[]),...sources.filter(s=>!(t.sources||[]).some(o=>o.url===s.url))];
    t.publicContent=true;t.related=t.related||[];count++;
  }
  data.effectsCovered=count;
  return data;
}
module.exports={apply};
