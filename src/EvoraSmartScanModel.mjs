const normalize = value => String(value||'').toLocaleUpperCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9]+/g,' ').trim();
const compact = v=>normalize(v).replace(/ /g,'');
const int = value => Number.isSafeInteger(value) && value>=0;
const names={'7280296953':'PEPSICO','7340632800':'REKA OIL','5630626373':'KİPAŞ KAĞIT','0910010625':'DİLEXA'};
const aliases=[
 ['PEPSICO','PEPSI','PEPSI COLA','PEPSI COLA SERVIS DAGITIM'],
 ['REKA OIL','REKA','REKA BITKISEL YAGLAR'],
 ['KIPAS KAGIT','KIPAS'],
 ['DILEXA']
];
const generic=new Set('A AS S STI LTD LIMITED SIRKETI SANAYI TICARET VE ANONIM SIRKET SAN TIC TARIM GIDA LOJISTIK NAKLIYE SERVIS DAGITIM'.split(' '));
const words=v=>normalize(v).split(' ').filter(t=>t&&!generic.has(t));
const knownBrand=v=>{
 const n=normalize(v);
 return aliases.find(a=>a.some(b=>n===b||n.startsWith(b+' ')))?.[0]||'';
};
function distance(a,b){
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=0;i<a.length;i++){const next=[i+1];for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,prev[j+1]+1,prev[j]+(a[i]===b[j]?0:1)));prev=next;}
 return prev[b.length];
}
function similarity(a,b){
 const na=normalize(a),nb=normalize(b),ca=compact(a),cb=compact(b);
 if(!ca||!cb||na==='TANIMSIZ'||nb==='TANIMSIZ')return 0;
 if(ca===cb)return 100;
 const wa=words(a),wb=words(b),ba=knownBrand(a),bb=knownBrand(b);
 if(wa.length&&wb.length&&wa.join('')===wb.join(''))return 98;
 // A shared known brand is useful but never decides between multiple locations.
 if(ba&&ba===bb)return 92;
 // Match meaningful whole tokens, not arbitrary substrings (e.g. REKA vs REKABET).
 if(wa.length&&wb.length){
  const contains=(short,long)=>short.every(w=>w.length>=3&&long.includes(w));
  if((contains(wa,wb)||contains(wb,wa))&&wa.some(w=>w.length>=4)&&wb.some(w=>w.length>=4))return 91;
 }
 // A single OCR typo is accepted only for a distinctive, long, otherwise identical name.
 const aa=wa.join(''),ab=wb.join('');
 if(aa.length>=6&&ab.length>=6&&distance(aa,ab)<=1)return 88;
 return 0;
}
export function matchProject(row,projects,remembered={}) {
 const saved=row.vkn&&projects.find(p=>String(p.id)===String(remembered[row.vkn]));
 if(saved)return {project:String(saved.id),match:'Hafızadan'};
 const labels=[row.name,row.hint,names[row.vkn]].filter(Boolean);
 const ranked=projects.map(p=>({p,score:Math.max(0,...labels.map(n=>similarity(n,p.proje)))})).filter(x=>x.score>=88).sort((a,b)=>b.score-a.score);
 // Even exact/alias matches must not choose arbitrarily between competing similar projects.
 if(!ranked.length||ranked.length>1&&ranked[0].score-ranked[1].score<8)return {project:'',match:ranked.length?'Birden fazla aday':'Proje bulunamadı'};
 return {project:String(ranked[0].p.id),match:ranked[0].score===100?'İsim eşleşti':'Benzer isim eşleşti'};
}
export function scanRows(report, projects, remembered={}) {
 if (!report || !Array.isArray(report.documents) || !Array.isArray(report.groups) || !int(report.pages) || report.pages!==report.documents.length || report.pages>500) throw Error('SmartScan raporu geçersiz.');
 const docs=new Map(), rows=new Map(), grouped=new Set();
 for(const d of report.documents) {
  if(!int(d.page)||d.page<1||d.page>report.pages||docs.has(d.page)||!['confirmed','suggested','review','duplicate'].includes(d.status))throw Error('Rapordaki sayfa bilgileri geçersiz.');
  docs.set(d.page,d);
  const id=String(d.vkn||'').trim()||'page:'+d.page;
  if(!rows.has(id))rows.set(id,{id,vkn:d.vkn||'',name:d.customer&&d.customer!=='TANIMSIZ'?d.customer:names[d.vkn]||'TANIMSIZ',hint:String(d.detected_name||'').slice(0,150),pages:[],confirmed:0,suggested:0,review:[],groups:[],unique:0});
  const row=rows.get(id);row.pages.push(d.page);if(!row.hint&&d.detected_name)row.hint=String(d.detected_name).slice(0,150);
  if(d.status!=='duplicate')row.unique++;
  if(d.status==='review')row.review.push(d.page);
 }
 for(const g of report.groups) {
  const row=rows.get(String(g.vkn||''));
  if(!row||!['confirmed','suggested'].includes(g.status)||!Array.isArray(g.pages)||!g.pages.length)throw Error('Rapordaki sefer grubu geçersiz.');
  for(const p of g.pages){const d=docs.get(p);if(!d||d.status!==g.status||String(d.vkn)!==String(g.vkn)||grouped.has(p))throw Error('Rapordaki sefer eşleşmesi geçersiz.');grouped.add(p);}
  row[g.status]++;row.groups.push(g);
 }
 for(const d of docs.values())if(['confirmed','suggested'].includes(d.status)&&!grouped.has(d.page))throw Error('Eksik sefer grubu.');
 return Array.from(rows.values()).filter(r=>r.unique>0).map(r=>{
  const matched=matchProject(r,projects,remembered);
  const p=projects.find(p=>String(p.id)===matched.project);
  return {...r,...matched,name:r.name==='TANIMSIZ'?(r.hint||p?.proje||r.name):r.name,count:r.review.length?'':String(r.confirmed+r.suggested)};
 });
}
export function draftProjects(rows,projects){
 const combined=new Map(),pending=[];
 for(const r of rows){
  const n=Number(r.count), validCount=String(r.count).trim()!==''&&int(n)&&n<=r.unique;
  if(validCount&&n===0)continue; // explicit user decision to exclude this row
  const validProject=projects.some(p=>String(p.id)===r.project);
  if(!validCount||!validProject){pending.push(r);continue;}
  combined.set(r.project,(combined.get(r.project)||0)+n);
 }
 const result=Array.from(combined,([projeid,sefersayisi])=>({projeid,sefersayisi:String(sefersayisi)}));
 // Blank placeholder rows are persisted by EVORA's own draft mechanism and prevent accidental partial saves.
 // Never pre-fill guessed counts for unreadable documents.
 if(pending.length)result.push({projeid:'',sefersayisi:''});
 return {rows:result,pending:pending.length,total:[...combined.values()].reduce((a,b)=>a+b,0)};
}
export function scanProjects(rows,projects){
 const result=draftProjects(rows,projects);
 if(result.pending||!result.rows.length)throw Error('Belirsiz proje ve sefer adetlerini tamamlayın.');
 return result.rows;
}
