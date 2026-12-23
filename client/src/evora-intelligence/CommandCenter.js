import React, {useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUpRight,Command,Search,Sparkles,X,ShieldCheck} from 'lucide-react';
import {commands} from './model.mjs';
import {unifiedClient,verifyUnified} from '../EvoraUnifiedAuth';
import {usePermissions} from '../permissions/PermissionContext';
import './intelligence.css';

const examples=[{id:'briefing',label:'Günlük brifing'},{id:'draft',label:'Mail taslağı'},{id:'quality',label:'Hata kontrolü'}];
export default function CommandCenter({registry,tabs,onClose,onNavigate}){
 const {canAccessScreen,access,username}=usePermissions();
 const [query,setQuery]=useState(''),[selected,setSelected]=useState(0),[lab,setLab]=useState(false),[busy,setBusy]=useState(false),[reply,setReply]=useState(''),[error,setError]=useState('');
 const root=useRef(null),search=useRef(null),pending=useRef(false),alive=useRef(true);
 const results=useMemo(()=>commands(registry,canAccessScreen,tabs,query),[registry,canAccessScreen,tabs,query]);
 useEffect(()=>{const before=document.activeElement;alive.current=true;search.current?.focus();return()=>{alive.current=false;before?.focus?.();};},[]);
 const choose=x=>{if(x&&canAccessScreen(x.path)){onNavigate(x.path);onClose();}};
 const run=async(id)=>{
  if(pending.current)return;
  pending.current=true;setBusy(true);setReply('');setError('');
  try{
   await verifyUnified(unifiedClient,username);
   const {data,error:err}=await unifiedClient.functions.invoke('evora-ai-lab',{body:{scenario:id}});
   if(err||typeof data?.text!=='string')throw Error('Gemini test hizmeti hazır değil veya kota doldu. Yönetici ayarlarını kontrol edin.');
   if(alive.current)setReply(data.text);
  }catch(e){if(alive.current)setError(e.message);}
  finally{pending.current=false;if(alive.current)setBusy(false);}
 };
 const keydown=e=>{
  if(e.key==='Escape'){e.stopPropagation();onClose();}
  if(e.key==='Tab'){const list=[...root.current.querySelectorAll('button:not([disabled]),input:not([disabled])')];if(!list.length)return;const first=list[0],last=list[list.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
  if(e.target!==search.current||lab)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setSelected(i=>Math.max(0,Math.min(results.length-1,i+(e.key==='ArrowDown'?1:-1))));}
  if(e.key==='Enter'){e.preventDefault();choose(results[selected]);}
 };
 return createPortal(<div className="evi-overlay" data-permission-scope="global" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
  <section className="evi-command" role="dialog" aria-modal="true" aria-label="EVORA Komut Merkezi" ref={root} onKeyDown={keydown}>
   <header><span className="evi-mark"><Command size={21}/></span><div><h2>EVORA Komut Merkezi</h2><small>Uygulamalara hızlı erişim</small></div><button type="button" aria-label="Kapat" onClick={onClose}><X size={20}/></button></header>
   <div className="evi-switch"><button type="button" aria-pressed={!lab} onClick={()=>{setLab(false);requestAnimationFrame(()=>search.current?.focus());}}>Komutlar</button>{access?.role==='admin'&&<button type="button" aria-pressed={lab} onClick={()=>setLab(true)}><Sparkles size={15}/> Gemini Lab</button>}</div>
   {!lab?<><label className="evi-search"><Search size={21}/><input ref={search} value={query} onChange={e=>{setQuery(e.target.value);setSelected(0);}} placeholder="Örn. kargo takip, evrak ekle, PDF..." aria-label="Komut ara"/></label>
   <div className="evi-list">{results.length?results.map((x,i)=><button key={x.path} className={i===selected?'evi-chosen':''} type="button" onMouseEnter={()=>setSelected(i)} onClick={()=>choose(x)}><span className="evi-row-icon"><ArrowUpRight size={17}/></span><span>{x.title}</span><small>{x.open?'Açık':'Ekranı aç'}</small></button>):<p>Yetkili ekranlarda eşleşme bulunamadı.</p>}</div>
   <footer><ShieldCheck size={15}/> Aramalar cihazınızda kalır <span>↑ ↓ · Enter · Esc</span></footer></>:<div className="evi-lab"><h3>Gemini 3.8 Flash bağlantı testi</h3><p>Senaryolar tamamen kurgusaldır. Gerçek evrak, kullanıcı ve müşteri verisi gönderilmez.</p><div className="evi-examples">{examples.map(e=><button type="button" key={e.id} disabled={busy} onClick={()=>run(e.id)}>{e.label}</button>)}</div>{busy&&<p role="status">Gemini yanıtı bekleniyor…</p>}{error&&<p role="alert" className="evi-error">{error}</p>}{reply&&<pre aria-live="polite">{reply}</pre>}</div>}
  </section></div>,document.body);
}
