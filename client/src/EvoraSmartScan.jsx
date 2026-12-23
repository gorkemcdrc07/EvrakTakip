import React,{useEffect,useRef,useState} from 'react';
import {ScanLine,ChevronDown,CheckCircle2,AlertTriangle,Upload,RefreshCw} from 'lucide-react';
import {scanRows,draftProjects} from './EvoraSmartScanModel.mjs';
import './evora-smartscan.css';
const API='http://127.0.0.1:8765';
const memoryKey=()=> 'evora.smartscan.project.v2:'+String(localStorage.getItem('username')||'unknown');
const memory=()=>{try{const v=JSON.parse(localStorage.getItem(memoryKey())||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(_){return {};}};
const getKey=()=>{try{return sessionStorage.getItem('evora.smartscan.key')||'';}catch(_){return '';}};
export default function EvoraSmartScan({projects,onApply,disabled}) {
 const [open,setOpen]=useState(false),[key,setKey]=useState(getKey),[devices,setDevices]=useState([]),[device,setDevice]=useState('');
 const [connected,setConnected]=useState(false),[busy,setBusy]=useState(false),[progress,setProgress]=useState(null),[error,setError]=useState('');
 const [report,setReport]=useState(null),[rows,setRows]=useState([]),[applied,setApplied]=useState(null);
 const fileRef=useRef(null),jsonRef=useRef(null),active=useRef(true),busyRef=useRef(false),projectsRef=useRef(projects),applyRef=useRef(onApply);
 projectsRef.current=projects;applyRef.current=onApply;
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const request=async(path,options={})=>{
  const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),40000);
  try {
   const r=await fetch(API+path,{...options,signal:ctl.signal,headers:{'X-Evora-Scan-Key':key.trim(),...(options.headers||{})}});
   const data=await r.json();
   if(!r.ok)throw Error(data.error||'Yerel tarama servisi hata verdi.');
   return data;
  } catch(e){if(e.name==='AbortError'||e instanceof TypeError)throw Error('Yerel SmartScan servisine erişilemiyor. BASLAT.cmd ve tarayıcı izinlerini kontrol edin.');throw e;}
  finally{clearTimeout(timeout);}
 };
 const sync=(next,automatic=true)=>{
  const draft=draftProjects(next,projectsRef.current);
  const mark=()=>{if(active.current)setApplied({total:draft.total,pending:draft.pending});};
  const handled=applyRef.current(draft.rows,{automatic,onApplied:mark});
  if(handled!==true&&handled!=='confirm')setApplied(false);
 };
 const acceptReport=data=>{
  const next=scanRows(data,projectsRef.current,memory());
  setReport(data);setRows(next);setError('');sync(next);
 };
 const connect=async()=>{
  if(busyRef.current||!key.trim())return;
  busyRef.current=true;setBusy(true);setError('');
  try {
   const health=await request('/v1/health');if(health.version!=='4.0')throw Error('Eski SmartScan servisi çalışıyor. BASLAT.cmd penceresini Ctrl+C ile kapatıp V4 sürümünü tekrar başlatın.');setConnected(true);
   try{sessionStorage.setItem('evora.smartscan.key',key.trim());}catch(_){}
   try{const data=await request('/v1/devices');setDevices(data.devices);setDevice(old=>data.devices.includes(old)?old:data.devices[0]||'');}
   catch(e){setDevices([]);setDevice('');setError(e.message+' PDF yükleme yine kullanılabilir.');}
  }catch(e){setConnected(false);setError(e.message);}
  finally{busyRef.current=false;setBusy(false);}
 };
 const run=async(path,body,contentType)=>{
  if(busyRef.current||disabled||!connected)return;
  busyRef.current=true;setBusy(true);setError('');setProgress({message:'İşlem başlatılıyor.',current:0,total:0});
  try{
   const job=await request(path,{method:'POST',body,headers:{'Content-Type':contentType}});
   while(active.current){
    const status=await request('/v1/jobs/'+job.id);if(!active.current)break;
    setProgress(status);
    if(status.status==='done'){acceptReport(status.report);break;}
    if(status.status==='error')throw Error(status.message);
    await new Promise(resolve=>setTimeout(resolve,800));
   }
  }catch(e){if(active.current){setError(e.message);setProgress(null);}}
  finally{busyRef.current=false;if(active.current)setBusy(false);}
 };
 const readJson=async e=>{
  const file=e.target.files?.[0];e.target.value='';if(!file)return;
  if(file.size>15*1024*1024){setError('JSON dosyası çok büyük.');return;}
  try{const data=JSON.parse(await file.text());if(active.current){acceptReport(data);setProgress(null);}}catch(err){if(active.current)setError(err.message);}
 };
 const edit=(id,change)=>{
  const next=rows.map(r=>r.id===id?{...r,...change}:r);
  setRows(next);
  const r=next.find(r=>r.id===id);
  if(Object.hasOwn(change,'project')&&r&&/^\d{10,11}$/.test(r.vkn)){
   const prior=memory();if(change.project)prior[r.vkn]=change.project;else delete prior[r.vkn];
   try{localStorage.setItem(memoryKey(),JSON.stringify(prior));}catch(_){}
  }
  sync(next);
 };
 const draft=draftProjects(rows,projects);
 const apply=()=>{try{sync(rows,false);}catch(e){setError(e.message);}};
 const canApply=!disabled&&!busy&&rows.length>0;
 return <section className="ess-panel">
  <button type="button" className="ess-toggle" onClick={()=>setOpen(v=>!v)} aria-expanded={open}>
   <span className="ess-mark"><ScanLine size={21}/></span><span className="ess-toggle-title"><strong>Akıllı Tarama</strong><small>İrsaliyeleri tara, projeleri ve sefer adetlerini otomatik doldur</small></span>
   <span className="ess-pill">{busy?'İşleniyor':connected?'V4 Bağlı':'SmartScan V4'}</span><ChevronDown size={19} className={open?'ess-up':''}/>
  </button>
  {open&&<div className="ess-body">
   <div className="ess-controls">
    <label className="ess-label">Yerel eşleştirme kodu<input className="evora-field" type="password" autoComplete="off" placeholder="BASLAT.cmd kodu" value={key} onChange={e=>{setKey(e.target.value);setConnected(false);setDevices([]);setDevice('');}} disabled={busy}/></label>
    <button type="button" className="evora-btn" disabled={busy||!key.trim()||disabled} onClick={connect}><RefreshCw size={16}/>{connected?'Cihazları yenile':'Bağlan'}</button>
    <label className="ess-label">Tarayıcı<select className="evora-field" value={device} onChange={e=>setDevice(e.target.value)} disabled={!connected||busy}><option value="">Tarayıcı seçin</option>{devices.map(d=><option key={d} value={d}>{d}</option>)}</select></label>
    <button type="button" className="evora-btn evora-btn--primary" disabled={!connected||busy||!device||disabled} onClick={()=>run('/v1/scan',JSON.stringify({device}),'application/json')}><ScanLine size={16}/>Taramayı başlat</button>
    <button type="button" className="evora-btn" disabled={!connected||busy||disabled} onClick={()=>fileRef.current?.click()}><Upload size={16}/>PDF yükle</button>
    <button type="button" className="evora-btn" disabled={busy||disabled} onClick={()=>jsonRef.current?.click()}>Sonuç JSON'u aç</button>
    <input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f){if(f.size>65*1024*1024){setError('PDF en fazla 65 MB olabilir.');return;}run('/v1/pdf',f,'application/pdf');}}}/>
    <input ref={jsonRef} type="file" accept="application/json,.json" hidden onChange={readJson}/>
   </div>
   {error&&<div className="ess-warning" role="alert"><AlertTriangle size={18}/><span>{error}</span></div>}
   {progress&&<div className="ess-progress" role="status"><span>{progress.message}</span><progress max={progress.total||1} value={progress.total?progress.current:undefined}/></div>}
   {report&&<>
    <div className="ess-stats">
     <div><small>Taranan sayfa</small><strong>{report.pages}</strong></div>
     <div><small>Mükerrer</small><strong>{report.documents.filter(d=>d.status==='duplicate').length}</strong></div>
     <div><small>Kesin sefer</small><strong>{rows.reduce((n,r)=>n+r.confirmed,0)}</strong></div>
     <div><small>Önerilen sefer</small><strong>{rows.reduce((n,r)=>n+r.suggested,0)}</strong></div>
    </div>
    <div className="ess-table">
     <div className="ess-row ess-head"><span>Müşteri / VKN</span><span>EVORA projesi</span><span>Sefer adedi</span><span>Eşleşme</span></div>
     {rows.map(r=><div className="ess-entry" key={r.id}>
      <div className="ess-row">
       <div><strong>{r.name}</strong>{r.hint&&r.name==='TANIMSIZ'&&<small title={r.hint}>Belgedeki unvan: {r.hint}</small>}<small>{r.vkn||'VKN okunamadı'} · {r.unique} belge</small><small className={r.review.length||r.suggested?'ess-review':''}>{r.confirmed} kesin · {r.suggested} öneri{r.review.length?' · '+r.review.length+' kontrol':''}</small></div>
       <select aria-label={r.name+' projesi'} className="evora-field" value={r.project} disabled={busy||disabled} onChange={e=>edit(r.id,{project:e.target.value,match:'Elle seçildi'})}><option value="">Proje seçin</option>{projects.map(p=><option key={p.id} value={String(p.id)}>{p.proje}</option>)}</select>
       <input aria-label={r.name+' sefer adedi'} className="evora-field" type="number" min="0" max={r.unique} step="1" placeholder="Adet girin" value={r.count} disabled={busy||disabled} onChange={e=>edit(r.id,{count:e.target.value})}/>
       <span className={'ess-match '+(r.project&&String(r.count).trim()!==''?'ess-ok':'ess-review')}>{r.project&&String(r.count).trim()!==''?<CheckCircle2 size={15}/>:<AlertTriangle size={15}/>} {r.match}{r.review.length&&String(r.count).trim()===''?' · Adet gerekli':''}</span>
      </div>
      <details><summary>Sayfa ve sefer grupları</summary>
       {r.groups.map((g,i)=><div key={i} className="ess-detail"><strong>{g.status==='confirmed'?'Kesin':'Öneri'} · {g.key}</strong><span>Sayfa: {g.pages.join(', ')}</span></div>)}
       {!!r.review.length&&<div className="ess-detail ess-review">Kontrol gereken sayfalar: {r.review.join(', ')}. Gruba ait toplam benzersiz sefer adedini elle girin.</div>}
       <small>Taranan sayfalar: {r.pages.join(', ')}</small>
      </details>
     </div>)}
    </div>
    <div className="ess-footer"><span>{applied?<><strong>{applied.total} sefer</strong> Projeler alanına otomatik yazıldı.</>:applied===false?'Mevcut proje taslağı korunuyor. Aktarmak için butonu kullanın.':'Sonuç hazır.'} {draft.pending>0&&<span className="ess-review">{draft.pending} müşteri satırı kontrol bekliyor. Adet 0 yalnızca bu satırı hariç tutmak içindir.</span>} Kayıt henüz yapılmadı.</span><button type="button" className="evora-btn evora-btn--primary" disabled={!canApply} onClick={apply}><CheckCircle2 size={16}/>{applied?'Projeleri tekrar aktar':'Projeler alanına aktar'}</button></div>
   </>}
  </div>}
 </section>;
}
