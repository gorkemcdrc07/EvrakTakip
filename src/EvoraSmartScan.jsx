import React,{useEffect,useRef,useState} from 'react';
import {ScanLine,ChevronDown,CheckCircle2,AlertTriangle,Upload,RefreshCw} from 'lucide-react';
import {scanRows,scanProjects} from './EvoraSmartScanModel.mjs';
import './evora-smartscan.css';
const API='http://127.0.0.1:8765';
const memoryKey=()=> 'evora.smartscan.project.v2:'+String(localStorage.getItem('username')||'unknown');
const memory=()=>{try{const v=JSON.parse(localStorage.getItem(memoryKey())||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(_){return {};}};
const getKey=()=>{try{return sessionStorage.getItem('evora.smartscan.key')||'';}catch(_){return '';}};
export default function EvoraSmartScan({projects,onApply,disabled}) {
 const [open,setOpen]=useState(false),[key,setKey]=useState(getKey),[devices,setDevices]=useState([]),[device,setDevice]=useState('');
 const [connected,setConnected]=useState(false),[busy,setBusy]=useState(false),[progress,setProgress]=useState(null),[error,setError]=useState('');
 const [report,setReport]=useState(null),[rows,setRows]=useState([]);
 const fileRef=useRef(null),jsonRef=useRef(null),active=useRef(true),busyRef=useRef(false),projectsRef=useRef(projects);
 useEffect(()=>{projectsRef.current=projects;},[projects]);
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
 const acceptReport=data=>{
  const next=scanRows(data,projectsRef.current,memory());
  setReport(data);setRows(next);setError('');
 };
 const connect=async()=>{
  if(busyRef.current||!key.trim())return;
  busyRef.current=true;setBusy(true);setError('');
  try {
   await request('/v1/health');setConnected(true);
   try{sessionStorage.setItem('evora.smartscan.key',key.trim());}catch(_){}
   try{const data=await request('/v1/devices');setDevices(data.devices);setDevice(old=>data.devices.includes(old)?old:data.devices[0]||'');}
   catch(e){setDevices([]);setDevice('');setError(e.message+' PDF yükleme yine kullanılabilir.');}
  }catch(e){setConnected(false);setError(e.message);}
  finally{busyRef.current=false;setBusy(false);}
 };
 const run=async(path,body,contentType)=>{
  if(busyRef.current||disabled||!connected)return;
  busyRef.current=true;setBusy(true);setError('');setReport(null);setRows([]);setProgress({message:'İşlem başlatılıyor.',current:0,total:0});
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
  try{setReport(null);setRows([]);acceptReport(JSON.parse(await file.text()));setProgress(null);}catch(err){setError(err.message);}
 };
 const edit=(id,change)=>setRows(prev=>prev.map(r=>r.id===id?{...r,...change}:r));
 const apply=()=>{
  try {
   const result=scanProjects(rows,projects);
   const prior=memory();
   // Store only user-confirmed VKN/project links; not PDF or QR contents.
   for(const r of rows)if(/^\d{10,11}$/.test(r.vkn)&&r.project&&Number(r.count)>0)prior[r.vkn]=r.project;
   try{localStorage.setItem(memoryKey(),JSON.stringify(prior));}catch(_){}
   onApply(result);
  }catch(e){setError(e.message);}
 };
 const canApply=!disabled&&!busy&&rows.length>0&&rows.every(r=>r.approved&&String(r.count).trim()&&Number.isSafeInteger(Number(r.count))&&Number(r.count)>=0&&Number(r.count)<=r.unique&&(Number(r.count)===0||projects.some(p=>String(p.id)===r.project)))&&rows.some(r=>Number(r.count)>0);
 return <section className="ess-panel">
  <button type="button" className="ess-toggle" onClick={()=>setOpen(v=>!v)} aria-expanded={open}>
   <span className="ess-mark"><ScanLine size={21}/></span><span className="ess-toggle-title"><strong>Akıllı Tarama</strong><small>İrsaliyeleri oku, projelere göre seferleri say</small></span>
   <span className="ess-pill">{busy?'İşleniyor':connected?'Bağlı':'SmartScan'}</span><ChevronDown size={19} className={open?'ess-up':''}/>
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
     <div className="ess-row ess-head"><span>Müşteri / VKN</span><span>EVORA projesi</span><span>Sefer adedi</span><span>Onay</span></div>
     {rows.map(r=><div className="ess-entry" key={r.id}>
      <div className="ess-row">
       <div><strong>{r.name}</strong><small>{r.vkn||'VKN okunamadı'} · {r.unique} belge</small><small className={r.review.length||r.suggested?'ess-review':''}>{r.confirmed} kesin · {r.suggested} öneri{r.review.length?' · '+r.review.length+' kontrol':''}</small></div>
       <select aria-label={r.name+' projesi'} className="evora-field" value={r.project} onChange={e=>edit(r.id,{project:e.target.value,approved:false})}><option value="">Proje seçin</option>{projects.map(p=><option key={p.id} value={String(p.id)}>{p.proje}</option>)}</select>
       <input aria-label={r.name+' sefer adedi'} className="evora-field" type="number" min="0" max={r.unique} step="1" placeholder="Adet girin" value={r.count} onChange={e=>edit(r.id,{count:e.target.value,approved:false})}/>
       <label className="ess-check"><input type="checkbox" checked={r.approved} onChange={e=>edit(r.id,{approved:e.target.checked})}/> Kontrol ettim</label>
      </div>
      <details><summary>Sayfa ve sefer grupları</summary>
       {r.groups.map((g,i)=><div key={i} className="ess-detail"><strong>{g.status==='confirmed'?'Kesin':'Öneri'} · {g.key}</strong><span>Sayfa: {g.pages.join(', ')}</span></div>)}
       {!!r.review.length&&<div className="ess-detail ess-review">Kontrol gereken sayfalar: {r.review.join(', ')}. Gruba ait toplam benzersiz sefer adedini elle girin.</div>}
       <small>Taranan sayfalar: {r.pages.join(', ')}</small>
      </details>
     </div>)}
    </div>
    <div className="ess-footer"><span>Aktarılacak: <strong>{rows.reduce((n,r)=>n+(Number(r.count)||0),0)}</strong> sefer · Kayıt henüz yapılmaz.</span><button type="button" className="evora-btn evora-btn--primary" disabled={!canApply} onClick={apply}><CheckCircle2 size={16}/>Projeler alanına aktar</button></div>
   </>}
  </div>}
 </section>;
}
