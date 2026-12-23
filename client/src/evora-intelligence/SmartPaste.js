import React,{useMemo,useState} from 'react';
import {ClipboardList,ShieldCheck,X} from 'lucide-react';
import {parseDraft} from './model.mjs';
import './intelligence.css';
export default function SmartPaste({locations,projects,descriptions,onApply,disabled}){
 const [open,setOpen]=useState(false),[raw,setRaw]=useState('');
 const parsed=useMemo(()=>raw.trim()?parseDraft(raw,locations,projects,descriptions):null,[raw,locations,projects,descriptions]);
 const reset=()=>{setRaw('');setOpen(false);};
 const label=(list,id,key)=>list.find(x=>String(x.id)===String(id))?.[key]||'—';
 return <div className="evi-paste"><div className="evi-paste-head"><span className="evi-mark"><ClipboardList size={20}/></span><div><strong>Akıllı yapıştırma</strong><small>Excel sütunlarını veya etiketli metni otomatik eşleştir.</small></div><button type="button" disabled={disabled} onClick={()=>open?reset():setOpen(true)}>{open?<X size={18}/>:<>Metin aktar</>}</button></div>
 {open&&<div className="evi-paste-body"><label>Excel veya etiketli metin<textarea value={raw} onChange={e=>setRaw(e.target.value)} placeholder={'Tarih: 22.12.2026\nLokasyon: Tanımlı lokasyon\nProje: Tanımlı proje | 12\nSefer: Örnek numara | EKSİK TARAMA'} rows={6}/></label><small><ShieldCheck size={13}/> Yerel işleme · Bilgiler AI servisine gönderilmez.</small>{parsed&&<><div className="evi-review"><strong>Aktarım önizlemesi</strong><div>{parsed.draft.tarih||'Tarih eksik'} · {label(locations,parsed.draft.lokasyonid,'lokasyon')}</div>{parsed.draft.projeler.map(p=><div key={p.projeid}>{label(projects,p.projeid,'proje')} · {p.sefersayisi} sefer</div>)}{parsed.draft.seferler.filter(s=>s.seferno).map((s,i)=><div key={i}>{s.seferno} · {s.aciklama}</div>)}{parsed.notes.map(n=><small key={n}>{n}</small>)}{parsed.errors.map(n=><div key={n} className="evi-error">{n}</div>)}</div><button type="button" className="evi-primary" disabled={disabled||!!parsed.errors.length} onClick={()=>{if(onApply(parsed.draft)!==false)reset();}}>Taslağa aktar</button></>}</div>}</div>;
}
