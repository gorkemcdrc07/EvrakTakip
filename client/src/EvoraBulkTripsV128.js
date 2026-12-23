import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Clipboard,CheckCircle,AlertTriangle,Plus,X,Layers,Trash2} from 'lucide-react';
import {BULK_DESCRIPTIONS,parseBulkGroups} from './EvoraBulkTripsV128.mjs';
import './evora-bulk-trips-v128.css';
const blank=id=>({id,description:'',raw:''});
const initial=()=>[blank(1),blank(2),blank(3)];
const issue=(label,items)=>items?.length>0&&<div className="ev128-issue"><AlertTriangle size={14}/><span><strong>{label} ({items.length})</strong><small>{items.slice(0,6).join(', ')}{items.length>6?` +${items.length-6} diğer`:''}</small></span></div>;
export default function EvoraBulkTripsV128({rows,onAdd}){
  const [open,setOpen]=useState(false),[groups,setGroups]=useState(initial),[result,setResult]=useState('');
  const nextId=useRef(4),dialog=useRef(null),toggle=useRef(null);
  const preview=useMemo(()=>parseBulkGroups(groups,rows),[groups,rows]);
  const canAdd=preview.entries.length>0&&!preview.blocked;
  useEffect(()=>{const el=dialog.current;if(!open||!el)return;if(!el.open)el.showModal();return()=>{if(el.open)el.close();};},[open]);
  const close=()=>{setOpen(false);requestAnimationFrame(()=>toggle.current?.focus());};
  const change=(id,field,value)=>{setGroups(gs=>gs.map(g=>g.id===id?{...g,[field]:value}:g));setResult('');};
  const apply=()=>{if(!canAdd)return;onAdd(preview.entries);setResult(`${preview.entries.length} sefer forma eklendi.${preview.skipped?` ${preview.skipped} tekrar veya geçersiz giriş atlandı.`:''} Kaydetmeden önce kontrol edin.`);setGroups(gs=>gs.map(g=>({...g,raw:''})));close();};
  return <div className="ev128-bulk">
    <button ref={toggle} type="button" className="evora-btn ev128-toggle" aria-expanded={open} aria-haspopup="dialog" onClick={()=>{setOpen(true);setResult('');}}><Clipboard size={17}/><span>Toplu sefer ekle</span><Layers size={17}/></button>
    {result&&<p className="ev128-success" role="status"><CheckCircle size={16}/>{result}</p>}
    {open&&<dialog className="ev128-dialog" ref={dialog} aria-labelledby="ev128-title" onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();e.stopPropagation();}}} onCancel={e=>{e.preventDefault();close();}}>
      <div className="ev128-head"><div className="ev128-heading"><div className="ev128-heading-icon"><Layers size={22}/></div><div><h2 id="ev128-title">Toplu sefer ekle</h2><p>Her sütunda bir açıklama seçin ve sefer numaralarını alt alta yapıştırın.</p></div></div><button type="button" className="evora-btn ev128-close" aria-label="Pencereyi kapat" onClick={close}><X size={19}/></button></div>
      <div className="ev128-scroll">
        <div className="ev128-grid">
        {groups.map((g,i)=>{const p=preview.groups[i];return <section className="ev128-column" key={g.id}>
          <div className="ev128-column-head"><span className="ev128-index">{i+1}</span><strong>Açıklama {i+1}</strong><span className="ev128-count">{p?.entries.length||0} sefer</span>{groups.length>1&&<button type="button" className="ev128-remove" aria-label={`${i+1}. açıklama sütununu kaldır`} title="Sütunu kaldır" onClick={()=>{if(!g.raw.trim()||window.confirm('Bu sütundaki girilen seferler kaldırılsın mı?'))setGroups(gs=>gs.filter(x=>x.id!==g.id));}}><Trash2 size={15}/></button>}</div>
          <label className="evora-label">Açıklama<select className="evora-field" value={g.description} onChange={e=>change(g.id,'description',e.target.value)}><option value="">Açıklama seçin</option>{BULK_DESCRIPTIONS.map(d=><option key={d} value={d}>{d}</option>)}</select></label>
          <label className="evora-label">Sefer numaraları<textarea className="evora-field ev128-input" rows={8} value={g.raw} onChange={e=>change(g.id,'raw',e.target.value)} placeholder={'SF26 560 970 82\nSF2656097083\n105298'} spellCheck={false}/></label>
          {p?.missingDescription&&<p className="ev128-problem">Bu sütun için açıklama seçin.</p>}
          {issue('Farklı sütunda farklı açıklama — düzeltin',p?.crossConflicts)}{issue('Sütunlarda tekrar — atlanacak',p?.crossDuplicates)}{issue('Yapıştırmada tekrar — atlanacak',p?.repeated)}{issue('Formda zaten mevcut — atlanacak',p?.same)}{issue('Formda farklı açıklama — mevcut kayıt korunacak',p?.conflicts)}{issue('Geçersiz sefer no — atlanacak',p?.invalid)}
        </section>;})}
        {groups.length<6&&<button className="ev128-add-column" type="button" onClick={()=>{const id=nextId.current++;setGroups(gs=>[...gs,blank(id)]);}}><Plus size={23}/><strong>Açıklama ekle</strong><small>Yeni sefer listesi oluştur</small></button>}
        </div>
        {preview.tooLarge&&<p className="ev128-problem" role="alert">Toplam en fazla 2.000 yeni sefer ve 100.000 karakter eklenebilir. Listeyi bölün.</p>}
        {!preview.tooLarge&&preview.blocked&&<p className="ev128-problem" role="alert">Eksik açıklamaları ve sütunlar arasındaki çakışmaları düzeltin.</p>}
      </div>
      <div className="ev128-footer"><div><strong className="ev128-total"><CheckCircle size={18}/>{preview.entries.length} yeni sefer</strong><small>{preview.skipped?`${preview.skipped} giriş atlanacak. `:''}Mevcut satırlar korunur. Yalnızca forma aktarılır; veritabanına kaydetmez.</small></div><div className="ev128-actions"><button type="button" className="evora-btn" onClick={close}>Kapat</button><button type="button" className="evora-btn evora-btn--primary" disabled={!canAdd} onClick={apply}><Plus size={18}/>Tümünü ekle ({preview.entries.length})</button></div></div>
    </dialog>}
  </div>;
}
