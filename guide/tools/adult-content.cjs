/* SPDX-License-Identifier: AGPL-3.0-or-later */
// Marks adult entries so the guide can hide them unless a reader turns them on.
// Items come from the game's lewd folders; traits and effects are listed by name after review.
const fromAdultSource=t=>(t.sources||[]).some(s=>/\/lewd\/|\/lewd\.dm/.test(s.url||''));
const reviewed=new Set(['Nymphomaniac','Nymphomania','Cumdrunk','Chastity Belt','Chastity Cage','Penis Shielded','Vagina Shielded','Anal Shield','Genital Spikes','Locked Chastity Device','Fabled Lover','Rough Lover','Virgin','Oviposition','Nude Sleeper','Price list (adult)','Acquired Tastes','Marked by Baotha','Baothan Marked','Mountable']);
function apply(data){
  for(const t of data.topics){
    if(t.section==='sources')continue;
    if(t.section==='items'&&fromAdultSource(t)){t.adult=true;t.category='Adult';t.browseTags=[];}
    else if(t.section==='reference'&&reviewed.has(t.title.replace(/ \(setup\)$/,'')))t.adult=true; // "(setup)" marks a character-creation twin of a trait
  }
  if(data.topics.some(t=>t.category==='Adult')&&!data.categories.includes('Adult'))data.categories.push('Adult');
  return data;
}
module.exports={apply,reviewed};
