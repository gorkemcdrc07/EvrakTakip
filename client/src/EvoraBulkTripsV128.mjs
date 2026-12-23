export const BULK_DESCRIPTIONS = ['TARAFIMIZCA DÜZELTİLMİŞTİR','TARAFIMIZCA ORİJİNALE ÇEKİLMİŞTİR','EKSİK TARAMA','HASARLI TARAMA','GÖRÜNTÜ TARAMA','MAİL ATILDI DÖNÜŞ BEKLENİYOR'];
// Keep formatted SF identifiers readable in the form; compare and save the compact identifier.
const spacedTrip = /^\p{L}+\d+(?:[^\S\r\n\t]+\d+)+$/u;
export function compactSeferNo(value) {
  const text = String(value ?? '').trim();
  return spacedTrip.test(text) ? text.replace(/\s+/g, '') : text;
}
export const normalizeSeferNo = value => String(value ?? '').trim().replace(/\s+/g,'').toUpperCase();
const key = normalizeSeferNo;
const header = /^(sefer\s*(no\.?|numarası|numarasi|numara|number)?|trip\s*(no|number))\s*:?$/iu;
export function parseBulkTrips(text, description, existing=[]) {
  const seen=new Set(), repeated=[], invalid=[], same=[], conflicts=[], entries=[];
  const byKey=new Map();
  for(const row of existing){const k=key(row.seferno); if(k){if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(row);}}
  const source=String(text??'').split(/[\r\n\t,;]+/).map(s=>s.trim()).filter(Boolean);
  for(const cell of source){
    if(header.test(cell))continue;
    // Space-separated numeric IDs retain the existing multi-ID behaviour.
    // An alphanumeric prefix followed by digit groups is one formatted trip ID.
    const tokens=/^\d+(?: +\d+)+$/.test(cell)?cell.split(/ +/):[cell];
    for(const token of tokens){
      const k=key(token), compact=compactSeferNo(token);
      if(!/^[\p{L}\p{N}][\p{L}\p{N}._/-]{0,99}$/u.test(compact)||!/[0-9]/.test(compact)){invalid.push(token);continue;}
      if(seen.has(k)){repeated.push(token);continue;} seen.add(k);
      if(byKey.has(k)){
        const rows=byKey.get(k);
        if(rows.every(r=>r.aciklama===description))same.push(token);else conflicts.push(token);
        continue;
      }
      entries.push({seferno:token.replace(/\s+/g,' '),aciklama:description});
    }
  }
  return {entries,repeated,invalid,same,conflicts};
}
export function mergeBulkTripRows(existing, entries){
  const rows=existing.filter(r=>String(r.seferno??'').trim()||r.aciklama);
  const seen=new Set(rows.map(r=>key(r.seferno)).filter(Boolean));
  for(const row of entries){const k=key(row.seferno);if(!k||seen.has(k)||!BULK_DESCRIPTIONS.includes(row.aciklama))continue;seen.add(k);rows.push({...row});}
  return rows.length?rows:[{seferno:'',aciklama:''}];
}

// Preview all columns together. A trip with conflicting descriptions never gets an arbitrary winner.
export function parseBulkGroups(groups, existing=[]){
  const tooLarge=groups.reduce((n,g)=>n+String(g.raw??'').length,0)>100000;
  if(tooLarge)return {groups:[],entries:[],tooLarge:true,blocked:true,skipped:0};
  const previews=groups.map(g=>({...parseBulkTrips(g.raw,g.description,existing),id:g.id,missingDescription:!!String(g.raw??'').trim()&&!BULK_DESCRIPTIONS.includes(g.description),crossDuplicates:[],crossConflicts:[]}));
  const byTrip=new Map();
  previews.forEach(p=>{if(p.missingDescription)return;for(const r of p.entries){const k=key(r.seferno);if(!byTrip.has(k))byTrip.set(k,[]);byTrip.get(k).push({p,r});}});
  const entries=[];
  for(const list of byTrip.values()){
    if(new Set(list.map(x=>x.r.aciklama)).size>1){list.forEach(({p,r})=>p.crossConflicts.push(r.seferno));continue;}
    entries.push(list[0].r);
    list.slice(1).forEach(({p,r})=>p.crossDuplicates.push(r.seferno));
  }
  for(const p of previews){const excluded=new Set([...p.crossDuplicates,...p.crossConflicts].map(key));p.entries=p.missingDescription?[]:p.entries.filter(r=>!excluded.has(key(r.seferno)));}
  const overLimit=entries.length>2000;
  return {groups:previews,entries,tooLarge:overLimit,blocked:overLimit||previews.some(p=>p.missingDescription||p.crossConflicts.length),skipped:previews.reduce((n,p)=>n+p.repeated.length+p.invalid.length+p.same.length+p.conflicts.length+p.crossDuplicates.length,0)};
}
