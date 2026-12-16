import EvoraBulkTripsV128 from './EvoraBulkTripsV128.js';
import EvoraSmartScan from './EvoraSmartScan.jsx';
import {mergeBulkTripRows, normalizeSeferNo, compactSeferNo} from './EvoraBulkTripsV128.mjs';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Clipboard, Layers, List, Plus, Trash2, Save, RefreshCw, AlertTriangle, ChevronDown, Search, Check, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from './supabaseClient';
import { logAudit } from './services/operationsHub';
import useTabStore from './stores/tabStore';
import Layout from './components/Layout';
import { evoraToast, EvoraLoading } from './EvoraFeedback';
import EvoraConfirm from './EvoraConfirm';
import EvoraCelebration from './EvoraCelebration';
import './evora-evrak-v31.css';
import {useRewards} from './EvoraRewards';
import {nextCargoRequest,coinAwardText} from './EvoraCoinEarnModel.mjs';
import {documentReward,documentRewardMetadata} from './EvoraDocumentRewardV1284.mjs';

const DRAFT_KEY = 'evrakekle_draft_v2';
const partialKey = () => DRAFT_KEY + ':partial:' + (localStorage.getItem('username') || 'unknown');
const today = () => { const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()); const get = key => parts.find(p => p.type === key).value; return `${get('year')}-${get('month')}-${get('day')}`; };
const emptyForm = () => ({ tarih: today(), lokasyonid: '', projeler: [{ projeid: '', sefersayisi: '' }], seferler: [{ seferno: '', aciklama: '' }] });
const descriptions = ['TARAFIMIZCA DÜZELTİLMİŞTİR','TARAFIMIZCA ORİJİNALE ÇEKİLMİŞTİR','EKSİK TARAMA','HASARLI TARAMA','GÖRÜNTÜ TARAMA','MAİL ATILDI DÖNÜŞ BEKLENİYOR'];
function Section({ icon: Icon, title, note, action, children }) {
    return <section className="evora-section"><div className="evora-section-head"><div className="evora-section-title"><Icon/><div><h2>{title}</h2><p>{note}</p></div></div>{action}</div>{children}</section>;
}
function Button({ tone = '', children, ...props }) {
    return <button type="button" className={`evora-btn ${tone ? 'evora-btn--' + tone : ''}`} {...props}>{children}</button>;
}
// Searchable selection preserves the original database ID, not the display text.
function SearchChoice({ items, labelKey, value, onChange, label, placeholder }) {
    const [open,setOpen]=useState(false);
    const [query,setQuery]=useState('');
    const [highlight,setHighlight]=useState(0);
    const id=useId();
    const selected=items.find(x=>String(x.id)===String(value));
    const filtered=items.filter(x=>String(x[labelKey]||'').toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR')));
    useEffect(()=>{if(open) document.getElementById(`${id}-${highlight}`)?.scrollIntoView({block:'nearest'});},[open,highlight,id]);
    const choose=x=>{onChange(String(x.id));setOpen(false);setQuery('');};
    const begin=()=>{setOpen(true);setQuery('');setHighlight(0);};
    return <div className="ev31-choice" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)){setOpen(false);setQuery('');}}}>
        <div className="ev31-choice-input"><input className="evora-field" role="combobox" aria-label={label} aria-autocomplete="list" aria-expanded={open} aria-controls={id} aria-activedescendant={open&&filtered[highlight]?`${id}-${highlight}`:undefined} autoComplete="off" placeholder={open?'Ara…':placeholder} value={open?query:(selected?.[labelKey]||'')} onFocus={begin} onClick={()=>{if(!open)begin();}} onChange={e=>{setOpen(true);setQuery(e.target.value);setHighlight(0);}} onKeyDown={e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!open)begin();else setHighlight(i=>Math.max(0,Math.min(filtered.length-1,i+(e.key==='ArrowDown'?1:-1))));}else if(e.key==='Enter'&&open){e.preventDefault();if(filtered[highlight])choose(filtered[highlight]);}else if(e.key==='Escape'&&open){e.preventDefault();setOpen(false);setQuery('');}}}/><span aria-hidden="true">{open?<Search size={16}/>:<ChevronDown size={16}/>}</span></div>
        {open&&<div className="ev31-options" role="listbox" id={id}>{filtered.length?filtered.map((x,i)=><button key={x.id} id={`${id}-${i}`} type="button" role="option" aria-selected={String(x.id)===String(value)} tabIndex={-1} className={i===highlight?'is-highlight':''} onMouseDown={e=>e.preventDefault()} onMouseEnter={()=>setHighlight(i)} onClick={()=>choose(x)}><span>{x[labelKey]}</span>{String(x.id)===String(value)&&<Check size={15}/>}</button>):<p>Sonuç bulunamadı.</p>}</div>}
    </div>;
}
export default function EvrakEkle({ tabId }) {
    const navigate = useNavigate();
    const {documentCoin,saveCoinDocument}=useRewards();
    const pendingCoinRequest=useRef(null);
    const activeTabId = useTabStore(s => s.activeTabId);
    const active = !tabId || activeTabId === tabId;
    const [lokasyonlar, setLokasyonlar] = useState([]);
    const [projeler, setProjeler] = useState([]);
    const [form, setForm] = useState(emptyForm);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [saving, setSaving] = useState(false);
    const [celebration, setCelebration] = useState(null);
    const [partial, setPartial] = useState(null);
    const [pasted, setPasted] = useState('');
    const [pasteText,setPasteText]=useState('');
    const [pasteOpen,setPasteOpen] = useState(false);
    const [confirm,setConfirm] = useState(null);
    const [draftReady,setDraftReady] = useState(false);
    const pageRef = useRef(null);
    const pasteRef = useRef(null);
    const ask = (title,message,confirmLabel,action,danger=false) => setConfirm({title,message,confirmLabel,action,danger});
    const savingRef = useRef(false);
    const mounted = useRef(false);
    const loadSequence = useRef(0);
    const isDirty = JSON.stringify(form) !== JSON.stringify(emptyForm());
    const toplamSeferSayisi = form.projeler.reduce((n,p) => n + (Number(p.sefersayisi) || 0), 0);
    const counts = useMemo(() => { const m = new Map(); form.seferler.forEach(s => { const k = normalizeSeferNo(s.seferno); if(k) m.set(k,(m.get(k)||0)+1); }); return m; }, [form.seferler]);
    const duplicates = [...counts].filter(([,n]) => n > 1);
    const validBasics = !!form.tarih && !!form.lokasyonid;
    const validProjects = form.projeler.length > 0 && form.projeler.every(p => p.projeid && String(p.sefersayisi).trim() !== '' && Number.isSafeInteger(Number(p.sefersayisi)) && Number(p.sefersayisi) >= 0);
    const validDetails = form.seferler.every(s => (!String(s.seferno).trim() && !s.aciklama) || (String(s.seferno).trim() && s.aciklama));
    const estimatedReward=validProjects?documentReward(form.projeler.length,toplamSeferSayisi):null;
    const canSubmit = validBasics && validProjects && !!estimatedReward && validDetails && !duplicates.length && isDirty && !loading && !loadError && !saving && !partial;
    const notify = (type,message,title) => evoraToast(type,message,title);
    const verileriYukle = async (showFeedback = false) => {
        const seq = ++loadSequence.current;
        setLoading(true); setLoadError('');
        try {
            const [loc, project] = await Promise.all([supabase.from('lokasyonlar').select('*').order('lokasyon'), supabase.from('projeler').select('*').order('proje')]);
            if(loc.error || project.error) throw loc.error || project.error;
            if(!mounted.current || seq !== loadSequence.current) return;
            setLokasyonlar(loc.data || []); setProjeler(project.data || []);
            if(showFeedback) notify('success','Lokasyon ve proje bilgileri güncellendi.');
        } catch(e) {
            if(!mounted.current || seq !== loadSequence.current) return;
            setLoadError(e?.message || 'Lokasyon ve proje bilgileri alınamadı.');
            notify('error','Lokasyon ve proje bilgileri alınamadı. Tekrar deneyin.');
        } finally { if(mounted.current && seq === loadSequence.current) setLoading(false); }
    };
    useEffect(() => {
        mounted.current = true;
        // Invalidate an older request before loading (including React StrictMode remounts).
        loadSequence.current++;
        try { const prior = JSON.parse(localStorage.getItem(partialKey()) || 'null'); if(prior) setPartial(prior); } catch(_) {}
        try { const raw = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); if(raw && Array.isArray(raw.projeler) && raw.projeler.length && Array.isArray(raw.seferler) && raw.seferler.length && typeof raw.tarih === 'string') setForm({...raw,tarih:raw.tarih || today()}); } catch(_) {}
        setDraftReady(true);
        verileriYukle();
        return () => { mounted.current = false; loadSequence.current++; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => {
        if(active) document.title = 'EVORA · Evrak Ekle';
    },[active]);
    useEffect(() => {
        if(!draftReady) return;
        if(!isDirty) {try {localStorage.removeItem(DRAFT_KEY);} catch(_) {} return;}
        const t = setTimeout(() => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(form)); } catch(_) {} }, 350);
        const before = e => { e.preventDefault(); e.returnValue = ''; };
        window.addEventListener('beforeunload',before);
        return () => { clearTimeout(t); window.removeEventListener('beforeunload',before); };
    },[form,isDirty,draftReady]);
    useEffect(() => {
        if(!active || confirm) return;
        const onKey = e => { if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if(canSubmit) document.getElementById('evora-evrak-submit')?.click(); } };
        window.addEventListener('keydown',onKey);
        return () => window.removeEventListener('keydown',onKey);
    },[active,canSubmit,confirm]);
    useEffect(() => {
        if(!celebration) return;
        if(!active) { setCelebration(null); return; }
        if(saving) return;
        const timeout = setTimeout(() => setCelebration(null), 3200);
        return () => clearTimeout(timeout);
    },[celebration,active,saving]);
    const update = (field,value) => setForm(f => ({...f,[field]:value}));
    const updateRow = (group,i,key,value) => setForm(f => ({...f,[group]:f[group].map((row,j) => i===j?{...row,[key]:value}:row)}));
    const addRow = group => { setForm(f=>({...f,[group]:[...f[group],group==='projeler'?{projeid:'',sefersayisi:''}:{seferno:'',aciklama:''}]})); notify('info',group==='projeler'?'Yeni proje satırı açıldı.':'Yeni sefer satırı açıldı.'); requestAnimationFrame(()=>{const rows=pageRef.current?.querySelectorAll(`[data-group="${group}"] .evora-data-row:not(.evora-row-header)`); rows?.[rows.length-1]?.querySelector('input,select')?.focus();}); };
    const removeRow = (group,i) => { setForm(f=>({...f,[group]:f[group].filter((_,j)=>j!==i)})); notify('info','Satır taslaktan kaldırıldı.'); };
    const clearDraft = () => { setForm(emptyForm()); setPasted(''); setPasteText(''); setPasteOpen(false); try { localStorage.removeItem(DRAFT_KEY); } catch(_) {} };
    const clearAll = () => { if(savingRef.current || partial) return; if(pendingCoinRequest.current){notify('warning','Önce bekleyen güvenli kaydı aynı bilgilerle doğrulayın.');return;} const action=()=>{clearDraft();notify('success','Form temizlendi.');}; if(isDirty) ask('Form temizlensin mi?','Kaydedilmemiş proje ve sefer bilgileri silinecek. Kayıtlı evraklar değişmez.','Formu temizle',action,true); else action(); };
    const goHome = () => { if(savingRef.current) return; const action=()=>{if(isDirty){try{localStorage.setItem(DRAFT_KEY,JSON.stringify(form));}catch(_){}}navigate('/app/anasayfa');}; if(isDirty) ask('Genel bakışa dönülsün mü?','Henüz kaydedilmemiş bilgiler taslak olarak saklanacak.','Genel bakışa dön',action); else action(); };
    const handlePaste = e => {
        const text = e.clipboardData.getData('Text');
        const lines = text.trim().split(/\r?\n/);
        if(!lines.some(line=>line.includes('\t'))) return;
        e.preventDefault();
        const parsedProjeler=[], parsedSeferler=[];
        let tarih='', lokasyon=''; let unmatched=0;
        for(let i=0;i<lines.length;i++) {
            const cells = lines[i].split('\t').map(c=>c.trim()); if(cells.length<4) continue;
            const [t,l,projeAd,seferSayisiRaw,,seferno,aciklama]=cells;
            if(i===0) { tarih=t; if(t.includes('.')) {const [gun,ay,yil]=t.split('.'); tarih=`${yil}-${ay.padStart(2,'0')}-${gun.padStart(2,'0')}`;} lokasyon=l; }
            const proje=projeler.find(p=>p.proje===projeAd);
            if(proje) parsedProjeler.push({projeid:proje.id,sefersayisi:parseInt(seferSayisiRaw,10)||0}); else if(projeAd) unmatched++;
            if(seferno && aciklama) parsedSeferler.push({seferno,aciklama});
        }
        const loc=lokasyonlar.find(l=>l.lokasyon===lokasyon);
        if(!tarih || !loc) { notify('error','Yapıştırılan veride tarih veya lokasyon eşleşmedi.'); return; }
        const apply = () => { setForm({tarih,lokasyonid:loc.id,projeler:parsedProjeler.length?parsedProjeler:emptyForm().projeler,seferler:parsedSeferler.length?parsedSeferler:emptyForm().seferler});
        setPasted(`${parsedProjeler.length} proje · ${parsedSeferler.length} sefer satırı alındı`);
        notify(unmatched?'warning':'success',unmatched?`${unmatched} proje satırı eşleşmedi. Aktarılan satırları kontrol edin.`:'Excel verisi forma aktarıldı.'); setPasteText(''); setPasteOpen(false); };
        if(isDirty) ask('Excel verisi aktarılsın mı?','Mevcut taslak, Excel’den alınan bilgilerle değiştirilecek.','Verileri aktar',apply,true); else apply();
    };
    const handleSubmit = async e => {
        e.preventDefault();
        if(savingRef.current) return;
        if(!canSubmit) { notify('warning','Zorunlu alanları ve sefer tekrarlarını kontrol edin.'); return; }
        savingRef.current=true; setCelebration(null); setSaving(true);
        let evrakId=null, headerCreated=false;
        try {
            let earned=null;
            const projects=form.projeler.map(p=>({projeid:parseInt(p.projeid,10),sefersayisi:Number(p.sefersayisi)}));
            if(documentCoin||pendingCoinRequest.current||['admin','yaren','ozge','rabia'].includes((localStorage.getItem('username')||'').trim().toLocaleLowerCase('tr-TR'))){
                if(!documentCoin)throw Error('Önce güvenli hesabını tekrar doğrula; önceki kayıt isteği bekliyor.');
                const payload={tarih:form.tarih,lokasyonid:parseInt(form.lokasyonid,10),projeler:projects,seferler:form.seferler.filter(s=>String(s.seferno).trim()||s.aciklama).map(s=>({seferno:compactSeferNo(s.seferno),aciklama:s.aciklama}))};
                pendingCoinRequest.current=nextCargoRequest(pendingCoinRequest.current,payload);
                try{earned=await saveCoinDocument(payload,pendingCoinRequest.current.id);}catch(e){if(e.knownFailure)pendingCoinRequest.current=null;throw e;}
                evrakId=earned.document_id;
                pendingCoinRequest.current=null;
            }else{
            // Use the id returned by this insert, never the newest record belonging to another user.
            const {data,error} = await supabase.from('evraklar').insert([{tarih:form.tarih,lokasyonid:parseInt(form.lokasyonid,10),sefersayisi:toplamSeferSayisi}]).select('id').single();
            if(error) throw error;
            headerCreated=true; evrakId=data?.id;
            if(!evrakId) throw Error('Yeni evrak kimliği alınamadı.');
            const seferKayitlari=form.seferler.filter(s=>String(s.seferno).trim() || s.aciklama).map(s=>({evrakid:evrakId,seferno:compactSeferNo(s.seferno),aciklama:s.aciklama}));
            const projeSeferKayitlari=form.projeler.map(p=>({evrakid:evrakId,projeid:parseInt(p.projeid,10),sefersayisi:Number(p.sefersayisi)}));
            if(seferKayitlari.length) { const {error:seferError}=await supabase.from('evrakseferler').insert(seferKayitlari); if(seferError) throw seferError; }
            const {error:projeError}=await supabase.from('evrakproje').insert(projeSeferKayitlari); if(projeError) throw projeError;
            }
            clearDraft();
            notify('success',`${toplamSeferSayisi} sefer bilgisi kaydedildi.${coinAwardText(earned)}`,'Evrak kaydedildi');
            if(mounted.current) setCelebration({seferCount:toplamSeferSayisi,projectCount:projects.length});
            try { if(!earned?.replayed) await logAudit('Evrak kaydı ekledi','evraklar',evrakId,null,{tarih:form.tarih,lokasyonid:form.lokasyonid,sefersayisi:toplamSeferSayisi,...documentRewardMetadata(projects.length,toplamSeferSayisi)},'/evrak-ekle',documentRewardMetadata(projects.length,toplamSeferSayisi)); } catch(_) { notify('warning','Evrak kaydedildi ancak işlem günlüğü yazılamadı.'); }
        } catch(err) {
            if(headerCreated) { setPartial({id:evrakId}); try { localStorage.setItem(partialKey(),JSON.stringify({id:evrakId})); } catch(_) {} notify('error','Ana evrak oluştu ancak detay kaydı tamamlanamadı. Tekrar kaydetmeden önce mevcut kaydı kontrol edin.'); }
            else { notify('error',err?.message || 'Evrak eklenemedi.'); }
        } finally { savingRef.current=false; if(mounted.current) setSaving(false); }
    };
    // SMARTSCAN_V2_APPLY: reuse the existing save path; only fill project rows.
    const applyScanProjects = rows => {
        if(savingRef.current || partial || loading || loadError) return;
        if(pendingCoinRequest.current){notify('warning','Önce bekleyen güvenli kaydı tamamlayın.');return;}
        if(!Array.isArray(rows) || !rows.length || rows.some(r=>!projeler.some(p=>String(p.id)===String(r.projeid)) || !String(r.sefersayisi).trim() || !Number.isSafeInteger(Number(r.sefersayisi)) || Number(r.sefersayisi)<=0)){
            notify('warning','Tarama sonucu için geçerli projeleri ve adetleri seçin.');return;
        }
        const apply=()=>{setForm(f=>({...f,projeler:rows.map(r=>({projeid:String(r.projeid),sefersayisi:String(r.sefersayisi)}))}));notify('success','Akıllı tarama sonuçları projelere aktarıldı. Tarih ve lokasyonu kontrol edip kaydedin.');};
        if(form.projeler.some(p=>p.projeid||String(p.sefersayisi).trim())) ask('Tarama sonuçları aktarılsın mı?','Mevcut proje satırları tarama sonuçlarıyla değiştirilecek. Tarih, lokasyon ve sefer detayları korunur.','Projeleri aktar',apply);
        else apply();
    };
    const statusText = partial?'Kısmi kayıt · kontrol gerekli':isDirty?'Kaydedilmemiş taslak':'Yeni kayıt';
    return <Layout><div className="evora-workspace ev31" ref={pageRef} aria-busy={loading||saving}>
        <header className="evora-page-head"><div><div className="evora-eyebrow">EVORA / Evrak operasyonları</div><h1>Evrak Ekle</h1>{documentCoin&&<span className="evora-status evora-status--ok">Doğrulanmış kayıt · günlük Coin sınırı 500 EC</span>}<p>Lokasyon, proje ve sefer bilgilerini tek çalışma alanında oluşturun.</p></div><div className="evora-actions"><Button tone="ghost" onClick={goHome} disabled={saving}><ArrowLeft/>Genel bakış</Button><Button onClick={()=>verileriYukle(true)} disabled={loading||saving}><RefreshCw/>Yenile</Button></div></header>
        {loadError && <div className="evora-callout" role="alert"><span>Tanımlar yüklenemedi. {loadError}</span><Button onClick={()=>verileriYukle(true)}>Tekrar dene</Button></div>}
        {partial && <div className="evora-callout" role="alert"><span>Kısmi kayıt oluştu{partial.id?` (Evrak #${partial.id})`:''}. Mükerrer kayıt oluşmaması için mevcut evrakı kontrol edin.</span><div className="evora-actions"><Button onClick={()=>navigate('/app/toplu-evraklar')}>Tüm evraklar</Button><Button onClick={()=>ask('Kayıt kilidi kaldırılsın mı?','Mevcut evrakı kontrol ettiğinizi ve yeniden kayıt açmanın güvenli olduğunu doğrulayın.','Kilidi kaldır',()=>{try{localStorage.removeItem(partialKey());}catch(_){}setPartial(null);notify('info','Kayıt kilidi kaldırıldı.');},true)}>Kontrol ettim</Button></div></div>}
        <form className="ev31-form" onSubmit={handleSubmit}>
            <fieldset disabled={loading||saving||!!loadError||!!partial}>
                <div className="ev31-toolbar"><div className="ev31-date"><label className="evora-label">Evrak tarihi<input className="evora-field" type="date" required value={form.tarih} onChange={e=>update('tarih',e.target.value)}/></label><Button tone="ghost" onClick={()=>update('tarih',today())}>Bugün</Button></div><div className="ev31-location"><div className="evora-label">Lokasyon</div><SearchChoice items={lokasyonlar} labelKey="lokasyon" label="Lokasyon" placeholder="Lokasyon ara veya seç" value={form.lokasyonid} onChange={v=>update('lokasyonid',v)}/></div><div className="ev31-import"><Button onClick={()=>{setPasteOpen(v=>!v);if(!pasteOpen)requestAnimationFrame(()=>pasteRef.current?.focus());}}><Clipboard/>Excel’den aktar<ChevronDown/></Button><span className={`evora-status ${isDirty?'evora-status--warn':'evora-status--ok'}`}>{statusText}</span></div></div>
                {pasteOpen&&<div className="ev31-paste"><div><strong>Excel’den veri aktar</strong><p>Excel satırlarını kopyalayıp aşağıdaki alana yapıştırın (Ctrl + V).</p></div><textarea ref={pasteRef} className="evora-paste" aria-label="Excel verisi yapıştır" placeholder="Excel satırlarını buraya yapıştırın" onPaste={handlePaste} value={pasteText} onChange={e=>setPasteText(e.target.value)}/><Button tone="ghost" onClick={()=>setPasteOpen(false)}><X/>Kapat</Button></div>}
                {!pasteOpen&&pasted&&<p className="ev31-import-result"><Check size={16}/>{pasted}</p>}
                <EvoraSmartScan projects={projeler} onApply={applyScanProjects} disabled={loading||saving||!!loadError||!!partial}/>
                <div className="ev31-grid">
                    <Section icon={Layers} title="Projeler" note="Proje başına sefer sayısını girin." action={<Button onClick={()=>addRow('projeler')}><Plus/>Proje ekle</Button>}><div className="evora-data-row evora-row-header"><span>#</span><span>Proje</span><span>Sefer sayısı</span><span/></div><div className="evora-row-list" data-group="projeler">{form.projeler.map((p,i)=><div className="evora-data-row" key={i}><span className="evora-row-index">{i+1}</span><SearchChoice items={projeler} labelKey="proje" label={`${i+1}. proje`} placeholder="Proje ara veya seç" value={p.projeid} onChange={v=>updateRow('projeler',i,'projeid',v)}/><input aria-label={`${i+1}. sefer sayısı`} required min="0" step="1" type="number" className="evora-field" placeholder="0" value={p.sefersayisi} onChange={e=>updateRow('projeler',i,'sefersayisi',e.target.value)}/><div className="evora-row-end">{form.projeler.length>1&&<Button tone="danger" aria-label="Proje satırını sil" onClick={()=>removeRow('projeler',i)}><Trash2/></Button>}</div></div>)}</div></Section>
                    <Section icon={List} title="Sefer detayları" note="İsteğe bağlı. Girilen sefer numarası ve açıklama birlikte doldurulmalı." action={<Button onClick={()=>addRow('seferler')}><Plus/>Sefer ekle</Button>}><EvoraBulkTripsV128 rows={form.seferler} onAdd={entries=>setForm(f=>({...f,seferler:mergeBulkTripRows(f.seferler,entries)}))}/><div className="evora-data-row evora-data-row--detail evora-row-header"><span>#</span><span>Sefer no</span><span>Açıklama</span><span/></div><div className="evora-row-list" data-group="seferler">{form.seferler.map((s,i)=><div className="evora-data-row evora-data-row--detail" key={i}><span className="evora-row-index">{i+1}</span><input aria-label={`${i+1}. sefer no`} className={`evora-field ${counts.get(normalizeSeferNo(s.seferno))>1?'evora-invalid':''}`} value={s.seferno} placeholder="Sefer no" onChange={e=>updateRow('seferler',i,'seferno',e.target.value)}/><select aria-label={`${i+1}. sefer açıklaması`} className="evora-field" value={s.aciklama} onChange={e=>updateRow('seferler',i,'aciklama',e.target.value)}><option value="">Açıklama seçin</option>{s.aciklama&&!descriptions.includes(s.aciklama)&&<option value={s.aciklama}>{s.aciklama}</option>}{descriptions.map(d=><option key={d} value={d}>{d}</option>)}</select><div className="evora-row-end">{form.seferler.length>1&&<Button tone="danger" aria-label="Sefer satırını sil" onClick={()=>removeRow('seferler',i)}><Trash2/></Button>}</div></div>)}</div>{duplicates.length>0&&<p className="evora-error-note" role="alert"><AlertTriangle size={14} style={{display:'inline'}}/> Mükerrer sefer: {duplicates.map(([k,n])=>`${k} (${n})`).join(', ')}</p>}{!validDetails&&<p className="evora-error-note">Eksik sefer detayını tamamlayın veya satırı temizleyin.</p>}</Section>
                </div>
            </fieldset>
            <div className="ev31-bottom"><div className="evora-summary"><div><span>Proje satırı</span><strong>{form.projeler.length}</strong></div><div><span>Toplam sefer</span><strong>{toplamSeferSayisi}</strong></div><div><span>Sefer detayı</span><strong>{form.seferler.filter(s=>s.seferno).length}</strong></div><div><span>Kontrol</span><strong style={{fontSize:15,color:duplicates.length?'var(--ev-error)':canSubmit?'var(--ev-ok)':'var(--ev-muted)'}}>{duplicates.length?'Mükerrer var':canSubmit?'Kayda hazır':!validBasics?'Tarih / lokasyon gerekli':!validProjects?'Proje bilgisi gerekli':!validDetails?'Sefer detayı eksik':'Bekleniyor'}</strong></div></div><div className="evora-savebar"><p>{saving?'Kaydediliyor…':partial?'Mevcut kayıt kontrol edilmeli.':isDirty?'Taslak otomatik saklanır.':'Yeni evrak bilgilerini girin.'} {estimatedReward&&!saving&&!partial&&canSubmit&&<strong style={{marginLeft:8}}>+{estimatedReward.xp.toLocaleString('tr-TR')} XP</strong>} <span className="ev31-shortcut">Ctrl + S</span></p><div className="evora-actions"><Button onClick={clearAll} disabled={saving||!!partial}><Trash2/>Temizle</Button><Button id="evora-evrak-submit" type="submit" tone="primary" disabled={!canSubmit}><Save/>Evrakı kaydet</Button></div></div></div>
        </form>
        {active&&confirm&&<EvoraConfirm {...confirm} onCancel={()=>setConfirm(null)} onConfirm={()=>{const action=confirm.action;setConfirm(null);action();}}/>}
        {active&&!saving&&!loading&&!confirm&&celebration&&<EvoraCelebration {...celebration}/>}
        {active&&(loading||saving)&&<EvoraLoading message={saving?'Evrak kaydediliyor…':'Evrak ekranı hazırlanıyor…'} detail={saving?'Kayıt ve sefer bilgileri işleniyor.':'Lokasyon ve proje bilgileri yükleniyor.'}/>}
    </div></Layout>;
}
