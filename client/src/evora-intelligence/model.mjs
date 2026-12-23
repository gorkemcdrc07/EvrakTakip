export const fold = v => String(v??'').trim().toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/[^a-z0-9]+/g,' ').trim();
const aliases = {
 '/anasayfa':'ana sayfa genel bakis panel dashboard',
 '/evrak-ekle':'yeni belge kayit olustur evrak girisi',
 '/toplu-evraklar':'evraklari listele belge ara sefer kayitlari tum evraklar',
 '/kargo-bilgisi-ekle':'yeni kargo gonderi kayit',
 '/tum-kargo-bilgileri':'kargo takip gonderi ara kargolar',
 '/tahakkuk':'tahakkuk islemleri finans',
 '/tahakkuk-takip':'bekleyen tahakkuklari listele takip',
 '/evrak-raporlari':'evrak raporu analiz istatistik',
 '/raporlar':'reel raporu analiz istatistik',
 '/ExcelDonusum':'excel word donustur tablo',
 '/jpg-to-pdf':'resim jpg pdf donustur',
 '/pdf-sikistirma':'pdf boyut kucult sikistir',
 '/yonetim-paneli':'yonetim yetki personel',
 '/audit-log':'gecmis aktivite denetim log'
};
const stop = new Set(['bir','bana','lutfen','ac','goster','git','ekranini','ekrani','icin','olan','ve','ile']);
export function commands(registry, allowed, tabs, query='') {
 const open=new Set(tabs.map(t=>t.path));
 const needle=fold(query), tokens=needle.split(' ').filter(t=>t&&!stop.has(t));
 return Object.entries(registry).filter(([path])=>allowed(path)).map(([path,entry])=>{
  const title=fold(entry.title), corpus=title+' '+fold(aliases[path]);
  const hits=tokens.filter(t=>corpus.split(' ').some(w=>w.startsWith(t)||t.startsWith(w)&&w.length>=4)).length;
  return {path,title:entry.title,open:open.has(path),rank:(needle&&title.includes(needle)?100:0)+hits*10+(open.has(path)?1:0),hit:!tokens.length||hits===tokens.length};
 }).filter(c=>c.hit).sort((a,b)=>b.rank-a.rank||a.title.localeCompare(b.title,'tr'));
}
const dateValue = v => {
 const m=String(v).trim().match(/^(\d{4})-(\d{2})-(\d{2})$|^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/);
 if(!m)return '';
 const y=Number(m[1]||m[6]), mo=Number(m[2]||m[5]), d=Number(m[3]||m[4]);
 const iso=[String(y).padStart(4,'0'),String(mo).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
 const dt=new Date(iso+'T00:00:00Z');
 return Number.isFinite(+dt)&&dt.toISOString().slice(0,10)===iso?iso:'';
};
const split = s=>s.split('|').map(x=>x.trim());
const columns = {
 tarih:['tarih','evrak tarihi'],lokasyon:['lokasyon','lokasyon adi'],proje:['proje','proje adi'],sayi:['sefer sayisi','sefersayisi','adet'],no:['sefer no','seferno','sefer numarasi'],aciklama:['aciklama','sefer aciklamasi']
};
function tsvRows(lines, errors) {
 const headers=lines[0].split('\t').map(fold);
 const indexes=Object.fromEntries(Object.entries(columns).map(([k,names])=>[k,headers.findIndex(h=>names.includes(h))]));
 if(Object.values(indexes).filter(i=>i>=0).length<4||['tarih','lokasyon','proje','sayi'].some(k=>indexes[k]<0)){errors.push('Excel başlıkları bulunamadı: Tarih, Lokasyon, Proje, Sefer sayısı gerekli.');return [];}
 if(headers.some((h,i)=>h&&headers.indexOf(h)!==i)){errors.push('Tekrarlanan sütun başlığı var.');return [];}
 return lines.slice(1).map((line,i)=>{const c=line.split('\t');const get=k=>indexes[k]>=0?String(c[indexes[k]]||'').trim():'';return {line:i+2,tarih:get('tarih'),lokasyon:get('lokasyon'),proje:get('proje'),sayi:get('sayi'),no:get('no'),aciklama:get('aciklama')};});
}
export function parseDraft(raw, locations, projects, descriptions=[]) {
 const errors=[], notes=[];
 const result={tarih:'',lokasyonid:'',projeler:[],seferler:[]};
 if(typeof raw!=='string'||raw.length>50000)return {draft:result,errors:['Metin 50.000 karakteri aşamaz.'],notes};
 const lines=raw.split(/\r?\n/).filter(x=>x.trim());
 if(lines.length>501)return {draft:result,errors:['En fazla 500 satır işlenebilir.'],notes};
 const find=(list,key,value,row)=>{
  const matches=list.filter(x=>fold(x[key])===fold(value)&&fold(value)&&x.id!=null);
  if(matches.length!==1){errors.push(`Satır ${row}: ${key} eşleşmesi ${matches.length?'birden fazla':'bulunamadı'} (${value||'boş'}).`);return null;}
  return matches[0];
 };
 let rows=[];
 if(lines[0]?.includes('\t')) rows=tsvRows(lines,errors);
 else lines.forEach((line,i)=>{
  const colon=line.indexOf(':');
  if(colon<0){errors.push(`Satır ${i+1}: Başlık: değer biçimini kullanın.`);return;}
  const k=fold(line.slice(0,colon)), v=line.slice(colon+1).trim(), row={line:i+1};
  if(k==='tarih')row.tarih=v;
  else if(k==='lokasyon')row.lokasyon=v;
  else if(k==='proje'){const parts=split(v);if(parts.length!==2||!parts[0]||!parts[1])errors.push(`Satır ${i+1}: Proje: ad | adet biçimini kullanın.`);[row.proje,row.sayi]=parts;}
  else if(k==='sefer'){const parts=split(v);if(parts.length!==2||!parts[0]||!parts[1])errors.push(`Satır ${i+1}: Sefer: no | açıklama biçimini kullanın.`);[row.no,row.aciklama]=parts;}
  else errors.push(`Satır ${i+1}: Desteklenmeyen başlık.`);
  rows.push(row);
 });
 const seenProject=new Set(),seenTrip=new Set();
 rows.forEach(r=>{
  if(r.tarih!==undefined&&r.tarih!==''){const d=dateValue(r.tarih);if(!d)errors.push(`Satır ${r.line}: Geçersiz tarih.`);else if(result.tarih&&result.tarih!==d)errors.push('Bir formda birden çok tarih olamaz.');else result.tarih=d;}
  if(r.lokasyon!==undefined&&r.lokasyon!==''){const l=find(locations,'lokasyon',r.lokasyon,r.line);if(l){if(result.lokasyonid&&result.lokasyonid!==String(l.id))errors.push('Bir formda birden çok lokasyon olamaz.');else result.lokasyonid=String(l.id);}}
  if(r.proje||r.sayi){const p=find(projects,'proje',r.proje,r.line);const n=String(r.sayi??'');if(!/^\d+$/.test(n)||!Number.isSafeInteger(Number(n)))errors.push(`Satır ${r.line}: Sefer sayısı tam ve negatif olmayan sayı olmalı.`);else if(p){const id=String(p.id);if(seenProject.has(id))errors.push(`Satır ${r.line}: Proje tekrar ediyor; adetleri kontrol edin.`);else {seenProject.add(id);result.projeler.push({projeid:id,sefersayisi:String(Number(n))});}}}
  if(r.no||r.aciklama){const no=String(r.no||'').trim(), desc=String(r.aciklama||'').trim(), key=fold(no).replace(/ /g,'');const match=descriptions.filter(x=>fold(x)===fold(desc));if(!no||match.length!==1)errors.push(`Satır ${r.line}: Sefer no veya tanımlı açıklama eksik.`);else if(!key||seenTrip.has(key))errors.push(`Satır ${r.line}: Geçersiz veya mükerrer sefer no.`);else {seenTrip.add(key);result.seferler.push({seferno:no,aciklama:match[0]});}}
 });
 if(!result.tarih)errors.push('Tarih gerekli.');
 if(!result.lokasyonid)errors.push('Lokasyon gerekli.');
 if(!result.projeler.length)errors.push('En az bir proje gerekli.');
 if(!result.seferler.length){result.seferler=[{seferno:'',aciklama:''}];notes.push('Sefer detayları boş bırakıldı.');}
 return {draft:result,errors:[...new Set(errors)],notes};
}
