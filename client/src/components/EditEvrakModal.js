import React, { useEffect, useMemo, useRef, useState, useId } from 'react';
import { Calendar, MapPin, Layers, List, Plus, Trash2, X, Save, Search, FileText, AlertTriangle, CheckCircle2 } from 'lucide-react';
import EvoraConfirm from '../EvoraConfirm';
import { evoraToast } from '../EvoraFeedback';
import './evora-edit-v41.css';

const explanations = ['TARAFIMIZCA DÜZELTİLMİŞTİR','TARAFIMIZCA ORİJİNALE ÇEKİLMİŞTİR','EKSİK TARAMA','HASARLI TARAMA','GÖRÜNTÜ TARAMA','MAİL ATILDI DÖNÜŞ BEKLENİYOR'];
const normalize = v => String(v ?? '').trim().replace(/\s+/g,' ').toLocaleUpperCase('tr-TR');
const matches = (v,q) => normalize(v).includes(normalize(q));
const totalOf = rows => (rows || []).reduce((n,p)=>n+(parseInt(p.sefersayisi,10)||0),0);
const num = v => Number(v || 0).toLocaleString('tr-TR');
const validCount = v => String(v ?? '').trim() !== '' && Number.isSafeInteger(Number(v)) && Number(v)>=0;

export default function EditEvrakModal({value,lokasyonlar,projeler,onClose,onSave,saving=false,active=true}) {
    const [draft,setDraft] = useState(value);
    const [projectQuery,setProjectQuery] = useState('');
    const [tripQuery,setTripQuery] = useState('');
    const [confirm,setConfirm] = useState(false);
    const [submitted,setSubmitted] = useState(false);
    const lock = useRef(false);
    const dialog = useRef(null);
    const projectList = useRef(null);
    const tripList = useRef(null);
    const focusNew = useRef('');
    const titleId = useId();
    const blocked = saving || submitted || !active;
    const projects = draft?.evrakproje || [];
    const trips = draft?.evrakseferler || [];
    const dirty = JSON.stringify(draft ?? {}) !== JSON.stringify(value ?? {});
    const total = totalOf(projects);
    const duplicates = useMemo(()=>{
        const counts = new Map();
        (draft?.evrakseferler || []).forEach(s=>{const k=normalize(s.seferno);if(k)counts.set(k,(counts.get(k)||0)+1);});
        return new Set([...counts].filter(([,n])=>n>1).map(([k])=>k));
    },[draft?.evrakseferler]);
    const grouped = useMemo(()=>{
        const counts = new Map();
        (draft?.evrakseferler || []).forEach(s=>{const k=s.aciklama || 'Açıklama girilmedi';counts.set(k,(counts.get(k)||0)+1);});
        return [...counts].sort((a,b)=>b[1]-a[1]);
    },[draft?.evrakseferler]);
    const shownProjects = projects.map((p,i)=>({p,i})).filter(({p})=>matches(projeler?.[p.projeid] ?? p.projeid,projectQuery));
    const shownTrips = trips.map((s,i)=>({s,i})).filter(({s})=>matches(`${s.seferno || ''} ${s.aciklama || ''}`,tripQuery));
    const issue = !draft?.tarih || !draft?.lokasyonid ? 'Tarih ve lokasyon zorunludur.' : projects.some(p=>!p.projeid || !validCount(p.sefersayisi)) ? 'Proje ve sefer sayısı alanlarını kontrol edin.' : duplicates.size ? 'Mükerrer sefer numaralarını düzeltin.' : trips.some(s=>!normalize(s.seferno)||!String(s.aciklama || '').trim()) ? 'Sefer numarası ve açıklamayı birlikte doldurun.' : '';
    const requestClose = ()=>{if(blocked||lock.current)return;if(dirty)setConfirm(true);else onClose?.();};
    const save = async ()=>{
        if(blocked||lock.current||confirm||!dirty)return;
        if(issue){evoraToast('warning',issue);return;}
        lock.current=true;setSubmitted(true);
        try{await onSave?.({...draft,sefersayisi:total});}
        catch(e){console.error('Evrak düzenleme:',e);evoraToast('error','Evrak güncellenemedi. Kayıtları kontrol edin.');}
        finally{lock.current=false;setSubmitted(false);}
    };
    useEffect(()=>{setDraft(value);setProjectQuery('');setTripQuery('');setConfirm(false);},[value?.id]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(()=>{
        if(!active)return;
        const previous=document.activeElement;
        dialog.current?.focus();
        return ()=>{if(previous?.isConnected)previous.focus();};
    },[active]);
    useEffect(()=>{
        if(!active||!dirty)return;
        const warn=e=>{e.preventDefault();e.returnValue='';};
        window.addEventListener('beforeunload',warn);
        return ()=>window.removeEventListener('beforeunload',warn);
    },[active,dirty]);
    useEffect(()=>{
        if(focusNew.current){const list=focusNew.current==='project'?projectList.current:tripList.current;list?.scrollTo({top:0});list?.querySelector('select,input')?.focus();focusNew.current='';}
    },[draft]);
    const keyboard=e=>{
        if(confirm||!active)return;
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();requestClose();}
        if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();e.stopPropagation();save();}
        if(e.key==='Tab'){
            const items=[...dialog.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')].filter(el=>el.getClientRects().length);
            if(!items.length){e.preventDefault();return;}
            const first=items[0],last=items[items.length-1];
            if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog.current)){e.preventDefault();last.focus();}
            else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
        }
    };
    const patch = p=>setDraft(d=>({...d,...p}));
    const modify = (key,fn)=>setDraft(d=>{const rows=fn(d[key]||[]);return {...d,[key]:rows,...(key==='evrakproje'?{sefersayisi:totalOf(rows)}:{})};});
    const edit = (key,i,p)=>modify(key,rows=>rows.map((r,j)=>i===j?{...r,...p}:r));
    const remove = (key,i)=>modify(key,rows=>rows.filter((_,j)=>j!==i));
    const add = key=>{
        const project=key==='evrakproje';focusNew.current=project?'project':'trip';
        if(project)setProjectQuery('');else setTripQuery('');
        modify(key,rows=>[project?{projeid:'',sefersayisi:0}:{seferno:'',aciklama:''},...rows]);
    };
    const idValue = v=>v===''?'':parseInt(v,10);
    if(!active||!draft)return null;
    return <div className="ev41-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)requestClose();}}>
        <section ref={dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} onKeyDown={keyboard} className="ev41-dialog">
            <header className="ev41-header"><div className="ev41-heading"><div className="ev41-mark"><FileText size={23}/></div><div><div className="ev41-eyebrow">EVORA / EVRAK OPERASYONLARI</div><h2 id={titleId}>Evrak düzenle <span>#{draft.id}</span></h2><p>Proje ve sefer bilgilerini tek ekrandan güncelleyin.</p></div></div><button type="button" className="evora-btn ev41-icon" onClick={requestClose} disabled={blocked} aria-label="Pencereyi kapat"><X size={20}/></button></header>
            <fieldset disabled={blocked} className="ev41-body">
                <div className="ev41-top"><div className="ev41-basics"><label className="evora-label"><span><Calendar size={15}/> Evrak tarihi</span><input className="evora-field" type="date" value={String(draft.tarih||'').slice(0,10)} onChange={e=>patch({tarih:e.target.value})}/></label><label className="evora-label"><span><MapPin size={15}/> Lokasyon</span><select className="evora-field" value={draft.lokasyonid??''} onChange={e=>patch({lokasyonid:idValue(e.target.value)})}><option value="">Lokasyon seçin</option>{Object.entries(lokasyonlar||{}).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label></div>
                <div className="ev41-metrics"><div><small>Toplam sefer</small><strong>{num(total)}</strong></div><div><small>Proje</small><strong>{projects.length}</strong></div><div><small>Sefer detayı</small><strong>{trips.length}</strong></div></div></div>
                <div className="ev41-columns">
                    <section className="ev41-sheet"><div className="ev41-sheet-head"><div><h3><Layers size={19}/> Projeler <span>{projects.length}</span></h3><p>Proje başına sefer sayısı</p></div><button type="button" className="evora-btn" onClick={()=>add('evrakproje')}><Plus size={16}/> Proje ekle</button></div><div className="ev41-search"><Search size={16}/><input aria-label="Projelerde ara" value={projectQuery} onChange={e=>setProjectQuery(e.target.value)} placeholder="Projelerde ara…"/></div>
                    <div className="ev41-list" ref={projectList}><table className="ev41-table ev41-project"><thead><tr><th>#</th><th>Proje</th><th>Sefer sayısı</th><th><span className="ev41-sr">İşlem</span></th></tr></thead><tbody>{shownProjects.map(({p,i})=><tr key={i}><td>{i+1}</td><td><select aria-label={`Proje ${i+1}`} className="evora-field" value={p.projeid??''} onChange={e=>edit('evrakproje',i,{projeid:idValue(e.target.value)})}><option value="">Proje seçin</option>{Object.entries(projeler||{}).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></td><td><input aria-label={`Proje ${i+1} sefer sayısı`} className="evora-field" type="number" min="0" step="1" value={p.sefersayisi??''} onChange={e=>edit('evrakproje',i,{sefersayisi:e.target.value===''?'':Number(e.target.value)})}/></td><td><button type="button" className="evora-btn evora-btn--danger ev41-icon" title="Proje satırını kaldır" aria-label={`Proje ${i+1} satırını kaldır`} onClick={()=>remove('evrakproje',i)}><Trash2 size={16}/></button></td></tr>)}</tbody></table>{!shownProjects.length&&<div className="ev41-empty">{projects.length?'Aramaya uygun proje yok.':'Proje satırı bulunmuyor.'}</div>}</div><div className="ev41-sheet-foot"><span>{shownProjects.length} / {projects.length} proje</span><strong>{num(total)} toplam sefer</strong></div></section>
                    <section className="ev41-sheet"><div className="ev41-sheet-head"><div><h3><List size={19}/> Sefer detayları <span>{trips.length}</span></h3><p>Sefer numarası ve açıklama</p></div><button type="button" className="evora-btn" onClick={()=>add('evrakseferler')}><Plus size={16}/> Sefer ekle</button></div><div className="ev41-search"><Search size={16}/><input aria-label="Seferlerde ara" value={tripQuery} onChange={e=>setTripQuery(e.target.value)} placeholder="Sefer veya açıklama ara…"/></div>
                    <div className="ev41-list" ref={tripList}><table className="ev41-table ev41-trip"><thead><tr><th>#</th><th>Sefer no</th><th>Açıklama</th><th><span className="ev41-sr">İşlem</span></th></tr></thead><tbody>{shownTrips.map(({s,i})=>{const dup=duplicates.has(normalize(s.seferno));return <tr key={i}><td>{i+1}</td><td><input className={`evora-field ${dup?'evora-invalid':''}`} aria-invalid={dup} aria-label={`Sefer ${i+1} numarası`} value={s.seferno??''} onChange={e=>edit('evrakseferler',i,{seferno:e.target.value})}/>{dup&&<small className="ev41-dup">Mükerrer</small>}</td><td><select className="evora-field" aria-label={`Sefer ${i+1} açıklaması`} value={s.aciklama??''} onChange={e=>edit('evrakseferler',i,{aciklama:e.target.value})}><option value="">Açıklama seçin</option>{s.aciklama&&!explanations.includes(s.aciklama)&&<option value={s.aciklama}>{s.aciklama}</option>}{explanations.map(a=><option key={a} value={a}>{a}</option>)}</select></td><td><button type="button" className="evora-btn evora-btn--danger ev41-icon" title="Sefer satırını kaldır" aria-label={`Sefer ${i+1} satırını kaldır`} onClick={()=>remove('evrakseferler',i)}><Trash2 size={16}/></button></td></tr>})}</tbody></table>{!shownTrips.length&&<div className="ev41-empty">{trips.length?'Aramaya uygun sefer yok.':'Sefer detayı bulunmuyor.'}</div>}</div><div className="ev41-sheet-foot"><span>{shownTrips.length} / {trips.length} detay</span><strong>{duplicates.size?`${duplicates.size} mükerrer numara`:'Sefer kayıtları'}</strong></div></section>
                </div>
                {!!grouped.length&&<div className="ev41-distribution"><strong>Açıklama özeti</strong><div className="ev41-track" role="img" aria-label={grouped.map(([k,n])=>`${k}: ${n}`).join(', ')}>{grouped.map(([k,n],i)=><span key={k} style={{flex:n,background:['#3185d7','#1aa78b','#b78b3c','#8871cc','#c65d6b','#609eac'][i%6]}}/>)}</div><div className="ev41-legend">{grouped.map(([k,n],i)=><span key={k}><i style={{background:['#3185d7','#1aa78b','#b78b3c','#8871cc','#c65d6b','#609eac'][i%6]}}/>{k} <b>{n}</b></span>)}</div></div>}
            </fieldset>
            <footer className="ev41-footer"><div className="ev41-footer-info"><span className={issue?'ev41-warning':dirty?'ev41-changed':'ev41-ok'}>{issue?<AlertTriangle size={17}/>:<CheckCircle2 size={17}/>} {issue||(dirty?'Kaydedilmemiş değişiklikler var':'Değişiklik yok')}</span><small>Ctrl + Enter: Kaydet · Esc: Kapat</small></div><div className="evora-actions"><button type="button" className="evora-btn" disabled={blocked} onClick={requestClose}>Vazgeç</button><button type="button" className="evora-btn evora-btn--primary" disabled={blocked||!dirty||!!issue} onClick={save}><Save size={17}/> Değişiklikleri kaydet</button></div></footer>
        </section>
        {confirm&&<EvoraConfirm title="Değişiklikler silinsin mi?" message="Kaydedilmemiş düzenlemeler kaybolacak. Mevcut kayıt değişmeyecek." confirmLabel="Kaydetmeden çık" danger onCancel={()=>setConfirm(false)} onConfirm={()=>{setConfirm(false);onClose?.();}}/>}
    </div>;
}
