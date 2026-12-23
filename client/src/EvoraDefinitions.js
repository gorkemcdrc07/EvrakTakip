import React, { useCallback, useEffect, useMemo, useRef, useState, useId } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiMapPin, FiLayers, FiSearch, FiPlus, FiEdit2, FiTrash2, FiRefreshCw, FiChevronLeft, FiChevronRight, FiChevronDown, FiChevronUp, FiX, FiCheckCircle, FiAlertTriangle } from 'react-icons/fi';
import { supabase } from './supabaseClient';
import {operationAccount,saveRewardedOperation} from './EvoraOperationRewardsV130';
import { usePermissions } from './permissions/PermissionContext';
import useTabStore from './stores/tabStore';
import { EvoraLoading, evoraToast } from './EvoraFeedback';
import EvoraConfirm from './EvoraConfirm';
import './evora-definitions.css';

const configs = {
    location: { title:'Lokasyonlar', singular:'Lokasyon', table:'lokasyonlar', field:'lokasyon', path:'/lokasyonlar', icon:FiMapPin, description:'Operasyon noktalarını tek ekrandan yönetin.', example:'Örn. GEBZE GARAJ' },
    project: { title:'Projeler', singular:'Proje', table:'projeler', field:'proje', path:'/projeler', icon:FiLayers, description:'Operasyonlarda kullanılan proje tanımlarını yönetin.', example:'Örn. PETROL OFİSİ' },
};
const norm = v => String(v ?? '').trim().toLocaleLowerCase('tr-TR');
const searchKey = v => norm(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i');
const initial = v => String(v??'').trim().toLocaleUpperCase('tr-TR').charAt(0) || '#';
const fmt = n => n.toLocaleString('tr-TR');
const letters = Array.from('ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ');

function NameDialog({ config, editor, saving, onClose, onSave, error }) {
    const ref=useRef(null), title=useId(), field=useId();
    const [name,setName]=useState(editor.row?.[config.field]??'');
    const unchanged=editor.row && name.trim()===String(editor.row[config.field]??'').trim();
    useEffect(()=>{const dialog=ref.current, previous=document.activeElement;dialog.showModal();return()=>{if(dialog.open)dialog.close();if(previous?.isConnected)previous.focus();};},[]);
    return createPortal(<dialog ref={ref} className="ev43-dialog" aria-labelledby={title} onCancel={e=>{e.preventDefault();if(!saving)onClose();}}>
        <header><div className="ev43-dialog-icon"><config.icon size={23}/></div><div><h2 id={title}>{editor.row?`${config.singular} düzenle`:`Yeni ${config.singular.toLocaleLowerCase('tr-TR')}`}</h2><p>{editor.row?'Mevcut tanımın adını güncelleyin.':'Operasyonlarda kullanılacak yeni tanımı oluşturun.'}</p></div><button type="button" className="evora-btn evora-btn--ghost" aria-label="Kapat" disabled={saving} onClick={onClose}><FiX/></button></header>
        <form onSubmit={e=>{e.preventDefault();if(!saving&&!unchanged&&name.trim())onSave(name);}}>
            <div className="ev43-dialog-body">{saving?<EvoraLoading blocking={false} message="Kaydediliyor…" detail="Tanım bilgileri güncelleniyor."/>:<><label className="evora-label" htmlFor={field}>{config.singular} adı<input id={field} className="evora-field" autoFocus required placeholder={config.example} value={name} onChange={e=>setName(e.target.value)}/></label>{error&&<p className="ev43-error" role="alert">{error}</p>}<p className="ev43-hint">Aynı isimde ikinci bir tanım oluşturulamaz.</p></>}</div>
            <footer><button type="button" className="evora-btn" disabled={saving} onClick={onClose}>Vazgeç</button><button type="submit" data-permission-action="save" className="evora-btn evora-btn--primary" disabled={saving||!name.trim()||!!unchanged}>{saving?'Kaydediliyor…':'Kaydet'}</button></footer>
        </form>
    </dialog>, document.body);
}

export default function EvoraDefinitions({ kind, tabId }) {
    const config=configs[kind], Icon=config.icon;
    const navigate=useNavigate(), activeId=useTabStore(s=>s.activeTabId), active=!tabId||activeId===tabId;
    const {canUseAction}=usePermissions();
    const [rows,setRows]=useState([]), [loading,setLoading]=useState(true), [saving,setSaving]=useState(false), [loadError,setLoadError]=useState(''), [editError,setEditError]=useState('');
    const [query,setQuery]=useState(''), [letter,setLetter]=useState(''), [asc,setAsc]=useState(true), [page,setPage]=useState(1), [pageSize,setPageSize]=useState(10);
    const [editor,setEditor]=useState(null), [toDelete,setToDelete]=useState(null);
    const area=useRef(null), mounted=useRef(false), busy=useRef(false),pendingRewardRequest=useRef(null);
    const load=useCallback(async(notify=false)=>{
        setLoading(true);setLoadError('');
        try {
            const all=[];
            // Stable, bounded queries avoid the default server response row limit.
            for(let offset=0;;offset+=500){
                const {data,error}=await supabase.from(config.table).select('*').order('id',{ascending:true}).range(offset,offset+499);
                if(error)throw error;
                all.push(...(data||[]));
                if(!data||data.length<500)break;
            }
            if(mounted.current){setRows(all);if(notify)evoraToast('success',`${config.title} yenilendi.`);}
            return true;
        }catch(e){if(mounted.current){setLoadError(e?.message||'Veriler alınamadı.');evoraToast('error',`${config.title} alınamadı. Yeniden deneyin.`);}return false;}
        finally{if(mounted.current)setLoading(false);}
    },[config]);
    useEffect(()=>{mounted.current=true;load();return()=>{mounted.current=false;};},[load]);
    useEffect(()=>{if(active)document.title=`${config.title} | EVORA`;else{setEditor(null);setToDelete(null);}},[active,config]);
    useEffect(()=>{if(!active||!area.current)return;const el=area.current;const update=()=>{if(el.clientHeight>0)setPageSize(Math.max(1,Math.floor((el.clientHeight-40)/48)));};update();const ro=new ResizeObserver(update);ro.observe(el);return()=>ro.disconnect();},[active]);
    useEffect(()=>{setPage(1);},[query,letter,asc]);
    const groups=useMemo(()=>{const m=new Map();rows.forEach(r=>{const l=initial(r[config.field]);m.set(l,(m.get(l)||0)+1);});return m;},[rows,config]);
    const filtered=useMemo(()=>rows.filter(r=>(!letter||initial(r[config.field])===letter)&&searchKey(r[config.field]).includes(searchKey(query))).sort((a,b)=>(asc?1:-1)*String(a[config.field]??'').localeCompare(String(b[config.field]??''),'tr-TR',{sensitivity:'base'})),[rows,config,letter,query,asc]);
    const maxPage=Math.max(1,Math.ceil(filtered.length/pageSize)),current=Math.min(page,maxPage);
    const allowed=action=>canUseAction(config.path,action);
    const denied=()=>evoraToast('warning','Bu işlem için yetkiniz yok.');
    const openEditor=row=>{if(!allowed(row?'edit':'create'))return denied();setEditError('');setEditor({row});};
    const refresh=async()=>{if(busy.current)return;busy.current=true;try{await load(true);}finally{busy.current=false;}};
    const save=async value=>{
        if(!editor||busy.current)return;
        if(!allowed(editor.row?'edit':'create')||!allowed('save'))return denied();
        const name=value.trim();
        const fail=msg=>{setEditError(msg);evoraToast('error',msg);};
        if(!name)return fail(`${config.singular} adı boş olamaz.`);
        if(rows.some(r=>r.id!==editor.row?.id&&norm(r[config.field])===norm(name)))return fail('Bu isimde başka bir kayıt mevcut.');
        busy.current=true;setSaving(true);setEditError('');
        try{
            let data,error;
            if(!editor.row&&operationAccount()){
                const result=await saveRewardedOperation(kind==='location'?'location':'project',{name},pendingRewardRequest);
                data=[result];
            }else{
                const request=editor.row?supabase.from(config.table).update({[config.field]:name}).eq('id',editor.row.id):supabase.from(config.table).insert([{[config.field]:name}]);
                ({data,error}=await request.select('id'));
            }
            if(error)throw error;
            if(!data?.length)throw new Error('İşlem sonucunda kayıt doğrulanamadı.');
            if(mounted.current){setEditor(null);evoraToast('success',editor.row?`${config.singular} güncellendi.`:`Yeni ${config.singular.toLocaleLowerCase('tr-TR')} eklendi.`);await load();}
        }catch(e){if(mounted.current)fail(e?.code==='23505'?'Bu isimde bir kayıt zaten mevcut.':`${config.singular} kaydedilemedi. ${e?.message||'Tekrar deneyin.'}`);}
        finally{busy.current=false;if(mounted.current)setSaving(false);}
    };
    const remove=async()=>{
        if(!toDelete||busy.current)return;
        if(!allowed('delete')){setToDelete(null);return denied();}
        const row=toDelete;setToDelete(null);busy.current=true;setSaving(true);
        try{const {data,error}=await supabase.from(config.table).delete().eq('id',row.id).select('id');if(error)throw error;if(!data?.length)throw new Error('Silinen kayıt doğrulanamadı.');if(mounted.current){evoraToast('success',`${config.singular} silindi.`);await load();}}
        catch(e){if(mounted.current)evoraToast('error',e?.code==='23503'?`${config.singular} başka kayıtlarda kullanıldığı için silinemedi.`:`${config.singular} silinemedi. ${e?.message||'Tekrar deneyin.'}`);}
        finally{busy.current=false;if(mounted.current)setSaving(false);}
    };
    const reset=()=>{setQuery('');setLetter('');setPage(1);};
    const otherLetters=[...groups.keys()].filter(l=>!letters.includes(l)).sort((a,b)=>a.localeCompare(b,'tr-TR'));
    return <div className="evora-workspace ev43">
        <header className="ev43-head"><div className="ev43-title"><div className="ev43-title-icon"><Icon size={26}/></div><div><div className="evora-eyebrow">EVORA / OPERASYON TANIMLARI</div><h1>{config.title}</h1><p>{config.description}</p></div></div><div className="ev43-actions"><button type="button" className="evora-btn evora-btn--ghost" onClick={()=>navigate('/app/anasayfa')}><FiArrowLeft/> Genel bakış</button><button type="button" className="evora-btn" disabled={loading||saving} onClick={refresh}><FiRefreshCw/> Yenile</button><button type="button" data-permission-action="create" className="evora-btn evora-btn--primary" disabled={loading||saving||!allowed('create')} onClick={()=>openEditor(null)}><FiPlus/> Yeni {config.singular.toLocaleLowerCase('tr-TR')}</button></div></header>
        <section className="ev43-summary" aria-label="Tanım özeti"><div><Icon/><span>Toplam {config.singular.toLocaleLowerCase('tr-TR')}<strong>{fmt(rows.length)}</strong></span></div><div><FiSearch/><span>Arama sonucu<strong>{fmt(filtered.length)}</strong></span></div><div><FiCheckCircle/><span>Liste durumu<strong className={loadError?'ev43-warn':'ev43-ok'}>{loading?'Yükleniyor':loadError?'Kontrol gerekli':'Güncel'}</strong></span></div></section>
        {loadError&&<div className="ev43-error" role="alert"><FiAlertTriangle/> Liste yenilenemedi. {rows.length?'Önceki veriler gösteriliyor. ':''}{loadError}</div>}
        <section className="ev43-sheet"><div className="ev43-tools"><div className="ev43-search"><FiSearch/><input className="evora-field" aria-label={`${config.singular} ara`} placeholder={`${config.singular} adı ara…`} value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" aria-label="Aramayı temizle" onClick={()=>setQuery('')}><FiX/></button>}</div><button type="button" className="evora-btn" onClick={()=>setAsc(v=>!v)}>{asc?<FiChevronDown/>:<FiChevronUp/>}{asc?'A → Z':'Z → A'}</button>{(query||letter)&&<button type="button" className="evora-btn" onClick={reset}>Filtreyi temizle</button>}</div>
        <div className="ev43-alphabet" aria-label="Baş harfe göre filtrele"><button type="button" className={!letter?'active':''} aria-pressed={!letter} onClick={()=>setLetter('')}>Tümü</button>{[...letters,...otherLetters].map(l=><button type="button" key={l} className={letter===l?'active':''} aria-pressed={letter===l} disabled={!groups.has(l)} title={`${l}: ${groups.get(l)||0} kayıt`} onClick={()=>setLetter(l)}>{l}</button>)}</div>
        <div className="ev43-table-area" ref={area}><table><colgroup><col style={{width:'68px'}}/><col/><col style={{width:'210px'}}/></colgroup><thead><tr><th>#</th><th><button type="button" onClick={()=>setAsc(v=>!v)}>{config.singular} adı {asc?<FiChevronDown/>:<FiChevronUp/>}</button></th><th className="ev43-right">İşlemler</th></tr></thead><tbody>{filtered.slice((current-1)*pageSize,current*pageSize).map((r,i)=><tr key={r.id}><td className="ev43-num">{(current-1)*pageSize+i+1}</td><td><div className="ev43-name"><span className="ev43-monogram">{initial(r[config.field])}</span><span title={r[config.field]}>{r[config.field]}</span></div></td><td><div className="ev43-row-actions"><button type="button" data-permission-action="edit" className="evora-btn evora-btn--ghost" disabled={saving||loading||!allowed('edit')} onClick={()=>openEditor(r)}><FiEdit2/> Düzenle</button><button type="button" data-permission-action="delete" aria-label={`${r[config.field]} kaydını sil`} className="evora-btn evora-btn--danger" disabled={saving||loading||!allowed('delete')} onClick={()=>setToDelete(r)}><FiTrash2/></button></div></td></tr>)}</tbody></table>{!loading&&!filtered.length&&<div className="ev43-empty"><Icon size={30}/><strong>{loadError?'Liste alınamadı':'Kayıt bulunamadı'}</strong><span>{query||letter?'Arama veya baş harf filtresini değiştirin.':'Yeni tanım ekleyebilir veya listeyi yenileyebilirsiniz.'}</span>{(query||letter)&&<button type="button" className="evora-btn" onClick={reset}>Filtreyi temizle</button>}</div>}</div>
        <footer className="ev43-footer"><span>{filtered.length?`${fmt((current-1)*pageSize+1)}–${fmt(Math.min(current*pageSize,filtered.length))} / ${fmt(filtered.length)} kayıt`:'0 kayıt'}</span><div><button type="button" className="evora-btn" aria-label="Önceki sayfa" disabled={current<=1} onClick={()=>setPage(current-1)}><FiChevronLeft/></button><strong>{current} / {maxPage}</strong><button type="button" className="evora-btn" aria-label="Sonraki sayfa" disabled={current>=maxPage} onClick={()=>setPage(current+1)}><FiChevronRight/></button></div><span className="ev43-auto">Otomatik · {pageSize} satır</span></footer></section>
        {active&&editor&&<NameDialog config={config} editor={editor} saving={saving} error={editError} onClose={()=>setEditor(null)} onSave={save}/>}
        {active&&toDelete&&<EvoraConfirm title={`${config.singular} silinsin mi?`} message={`“${toDelete[config.field]}” tanımı kalıcı olarak silinecek. Bu tanıma bağlı kayıtlar etkilenebilir. Devam etmeden önce kullanımını kontrol edin.`} confirmLabel="Sil" danger onCancel={()=>setToDelete(null)} onConfirm={remove}/>}
        {active&&!editor&&(loading||saving)&&<EvoraLoading message={saving?'İşlem gerçekleştiriliyor…':`${config.title} yükleniyor…`} detail="Lütfen bekleyin."/>}
    </div>;
}
