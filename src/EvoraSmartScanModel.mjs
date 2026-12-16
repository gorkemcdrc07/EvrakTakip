const normal = value => String(value||'').toLocaleUpperCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9]/g,'');
const int = value => Number.isSafeInteger(value) && value>=0;
export function scanRows(report, projects, remembered={}) {
  if (!report || !Array.isArray(report.documents) || !Array.isArray(report.groups) || !int(report.pages) || report.pages!==report.documents.length || report.pages>500) throw Error('SmartScan raporu geçersiz.');
  const docs=new Map(), rows=new Map(), grouped=new Set();
  for(const d of report.documents) {
    if(!int(d.page)||d.page<1||d.page>report.pages||docs.has(d.page)||!['confirmed','suggested','review','duplicate'].includes(d.status))throw Error('Rapordaki sayfa bilgileri geçersiz.');
    docs.set(d.page,d);
    const id=String(d.vkn||'').trim()||'page:'+d.page;
    if(!rows.has(id)) rows.set(id,{id,vkn:d.vkn||'',name:d.customer||'TANIMSIZ',pages:[],confirmed:0,suggested:0,review:[],groups:[],unique:0});
    const row=rows.get(id);row.pages.push(d.page);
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
    const exact=projects.filter(p=>normal(p.proje)===normal(r.name));
    const saved=r.vkn&&projects.find(p=>String(p.id)===String(remembered[r.vkn]));
    const project=String(saved?.id??(exact.length===1?exact[0].id:''));
    return {...r,project,count:r.review.length?'':String(r.confirmed+r.suggested),approved:false};
  });
}
export function scanProjects(rows,projects) {
  const combined=new Map();
  for(const row of rows){
    const n=Number(row.count);
    if(!row.approved||!String(row.count).trim()||!int(n)||n>row.unique)throw Error('Tüm müşteri adetlerini kontrol edip onaylayın.');
    if(!n)continue;
    if(!projects.some(p=>String(p.id)===row.project))throw Error('Pozitif adet bulunan müşteriler için proje seçin.');
    combined.set(row.project,(combined.get(row.project)||0)+n);
  }
  if(!combined.size)throw Error('Aktarılacak sefer bulunamadı.');
  return Array.from(combined,([projeid,sefersayisi])=>({projeid,sefersayisi:String(sefersayisi)}));
}
