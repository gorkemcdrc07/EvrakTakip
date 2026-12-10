import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Clipboard, CalendarDays, Layers, List, Plus, Trash2, Save, RefreshCw, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from './supabaseClient';
import { logAudit } from './services/operationsHub';
import useTabStore from './stores/tabStore';
import Layout from './components/Layout';
import { evoraToast, EvoraLoading } from './EvoraFeedback';

const DRAFT_KEY = 'evrakekle_draft_v2';
const partialKey = () => DRAFT_KEY + ':partial:' + (localStorage.getItem('username') || 'unknown');
const emptyForm = () => ({ tarih: '', lokasyonid: '', projeler: [{ projeid: '', sefersayisi: '' }], seferler: [{ seferno: '', aciklama: '' }] });
const normalizeSeferNo = v => String(v || '').trim().replace(/\s+/g, ' ').toUpperCase();
const descriptions = ['TARAFIMIZCA DÜZELTİLMİŞTİR','TARAFIMIZCA ORİJİNALE ÇEKİLMİŞTİR','EKSİK TARAMA','HASARLI TARAMA','GÖRÜNTÜ TARAMA','MAİL ATILDI DÖNÜŞ BEKLENİYOR'];
function Section({ icon: Icon, title, note, action, children }) {
    return <section className="evora-section"><div className="evora-section-head"><div className="evora-section-title"><Icon/><div><h2>{title}</h2><p>{note}</p></div></div>{action}</div>{children}</section>;
}
function Button({ tone = '', children, ...props }) {
    return <button type="button" className={`evora-btn ${tone ? 'evora-btn--' + tone : ''}`} {...props}>{children}</button>;
}
export default function EvrakEkle({ tabId }) {
    const navigate = useNavigate();
    const activeTabId = useTabStore(s => s.activeTabId);
    const active = !tabId || activeTabId === tabId;
    const [lokasyonlar, setLokasyonlar] = useState([]);
    const [projeler, setProjeler] = useState([]);
    const [form, setForm] = useState(emptyForm);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [saving, setSaving] = useState(false);
    const [partial, setPartial] = useState(null);
    const [pasted, setPasted] = useState('');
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
    const canSubmit = validBasics && validProjects && validDetails && !duplicates.length && isDirty && !loading && !loadError && !saving && !partial;
    const notify = (type,message,title) => evoraToast(type,message,title);
    const verileriYukle = async () => {
        const seq = ++loadSequence.current;
        setLoading(true); setLoadError('');
        try {
            const [loc, project] = await Promise.all([supabase.from('lokasyonlar').select('*').order('lokasyon'), supabase.from('projeler').select('*').order('proje')]);
            if(loc.error || project.error) throw loc.error || project.error;
            if(!mounted.current || seq !== loadSequence.current) return;
            setLokasyonlar(loc.data || []); setProjeler(project.data || []);
        } catch(e) {
            if(!mounted.current || seq !== loadSequence.current) return;
            setLoadError(e?.message || 'Lokasyon ve proje bilgileri alınamadı.');
            notify('error','Lokasyon ve proje bilgileri alınamadı. Tekrar deneyin.');
        } finally { if(mounted.current && seq === loadSequence.current) setLoading(false); }
    };
    useEffect(() => {
        mounted.current = true;
        try { const prior = JSON.parse(localStorage.getItem(partialKey()) || 'null'); if(prior) setPartial(prior); } catch(_) {}
        try { const raw = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); if(raw && Array.isArray(raw.projeler) && raw.projeler.length && Array.isArray(raw.seferler) && raw.seferler.length && typeof raw.tarih === 'string') setForm(raw); } catch(_) {}
        verileriYukle();
        return () => { mounted.current = false; loadSequence.current++; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => {
        if(active) document.title = 'EVORA · Evrak Ekle';
    },[active]);
    useEffect(() => {
        if(!isDirty) return;
        const t = setTimeout(() => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(form)); } catch(_) {} }, 350);
        const before = e => { e.preventDefault(); e.returnValue = ''; };
        window.addEventListener('beforeunload',before);
        return () => { clearTimeout(t); window.removeEventListener('beforeunload',before); };
    },[form,isDirty]);
    useEffect(() => {
        if(!active) return;
        const onKey = e => { if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if(canSubmit) document.getElementById('evora-evrak-submit')?.click(); } };
        window.addEventListener('keydown',onKey);
        return () => window.removeEventListener('keydown',onKey);
    },[active,canSubmit]);
    const update = (field,value) => setForm(f => ({...f,[field]:value}));
    const updateRow = (group,i,key,value) => setForm(f => ({...f,[group]:f[group].map((row,j) => i===j?{...row,[key]:value}:row)}));
    const addRow = group => { setForm(f=>({...f,[group]:[group==='projeler'?{projeid:'',sefersayisi:''}:{seferno:'',aciklama:''},...f[group]]})); notify('info',group==='projeler'?'Yeni proje satırı açıldı.':'Yeni sefer satırı açıldı.'); };
    const removeRow = (group,i) => { setForm(f=>({...f,[group]:f[group].filter((_,j)=>j!==i)})); notify('info','Satır taslaktan kaldırıldı.'); };
    const clearDraft = () => { setForm(emptyForm()); setPasted(''); try { localStorage.removeItem(DRAFT_KEY); } catch(_) {} };
    const clearAll = () => { if(savingRef.current || partial) return; if(isDirty && !window.confirm('Form temizlensin mi?')) return; clearDraft(); notify('success','Form temizlendi.'); };
    const goHome = () => { if(savingRef.current) return; if(isDirty && !window.confirm('Kaydedilmemiş değişiklikler var. Anasayfaya dönülsün mü?')) return; if(isDirty) {try{localStorage.setItem(DRAFT_KEY,JSON.stringify(form));}catch(_){}} navigate('/app/anasayfa'); };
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
        setForm({tarih,lokasyonid:loc.id,projeler:parsedProjeler.length?parsedProjeler:emptyForm().projeler,seferler:parsedSeferler.length?parsedSeferler:emptyForm().seferler});
        setPasted(`${parsedProjeler.length} proje · ${parsedSeferler.length} sefer satırı alındı`);
        notify(unmatched?'warning':'success',unmatched?`${unmatched} proje satırı eşleşmedi. Aktarılan satırları kontrol edin.`:'Excel verisi forma aktarıldı.');
    };
    const handleSubmit = async e => {
        e.preventDefault();
        if(savingRef.current) return;
        if(!canSubmit) { notify('warning','Zorunlu alanları ve sefer tekrarlarını kontrol edin.'); return; }
        savingRef.current=true; setSaving(true);
        let evrakId=null, headerCreated=false;
        try {
            // Use the id returned by this insert, never the newest record belonging to another user.
            const {data,error} = await supabase.from('evraklar').insert([{tarih:form.tarih,lokasyonid:parseInt(form.lokasyonid,10),sefersayisi:toplamSeferSayisi}]).select('id').single();
            if(error) throw error;
            headerCreated=true; evrakId=data?.id;
            if(!evrakId) throw Error('Yeni evrak kimliği alınamadı.');
            const seferKayitlari=form.seferler.filter(s=>String(s.seferno).trim() || s.aciklama).map(s=>({evrakid:evrakId,seferno:s.seferno,aciklama:s.aciklama}));
            const projeSeferKayitlari=form.projeler.map(p=>({evrakid:evrakId,projeid:parseInt(p.projeid,10),sefersayisi:parseInt(p.sefersayisi,10)}));
            if(seferKayitlari.length) { const {error:seferError}=await supabase.from('evrakseferler').insert(seferKayitlari); if(seferError) throw seferError; }
            const {error:projeError}=await supabase.from('evrakproje').insert(projeSeferKayitlari); if(projeError) throw projeError;
            clearDraft();
            notify('success',`${toplamSeferSayisi} sefer bilgisi kaydedildi.`,'Evrak kaydedildi');
            try { await logAudit('Evrak kaydı ekledi','evraklar',evrakId,null,{tarih:form.tarih,lokasyonid:form.lokasyonid,sefersayisi:toplamSeferSayisi},'/evrak-ekle'); } catch(_) { notify('warning','Evrak kaydedildi ancak işlem günlüğü yazılamadı.'); }
        } catch(err) {
            if(headerCreated) { setPartial({id:evrakId}); try { localStorage.setItem(partialKey(),JSON.stringify({id:evrakId})); } catch(_) {} notify('error','Ana evrak oluştu ancak detay kaydı tamamlanamadı. Tekrar kaydetmeden önce mevcut kaydı kontrol edin.'); }
            else { notify('error',err?.message || 'Evrak eklenemedi.'); }
        } finally { savingRef.current=false; if(mounted.current) setSaving(false); }
    };
    const statusText = partial?'Kısmi kayıt · kontrol gerekli':isDirty?'Kaydedilmemiş taslak':'Yeni kayıt';
    return <Layout><div className="evora-workspace" aria-busy={loading||saving}>
        <header className="evora-page-head"><div><div className="evora-eyebrow">EVORA / Evrak operasyonları</div><h1>Evrak Ekle</h1><p>Lokasyon, proje ve sefer bilgilerini tek çalışma alanında oluşturun.</p></div><div className="evora-actions"><Button tone="ghost" onClick={goHome} disabled={saving}><ArrowLeft/>Genel bakış</Button><Button onClick={verileriYukle} disabled={loading||saving}><RefreshCw/>Yenile</Button></div></header>
        {loadError && <div className="evora-callout" role="alert"><span>Tanımlar yüklenemedi. {loadError}</span><Button onClick={verileriYukle}>Tekrar dene</Button></div>}
        {partial && <div className="evora-callout" role="alert"><span>Kısmi kayıt oluştu{partial.id?` (Evrak #${partial.id})`:''}. Mükerrer kayıt oluşmaması için mevcut evrakı kontrol edin.</span><div className="evora-actions"><Button onClick={()=>navigate('/app/toplu-evraklar')}>Tüm evraklar</Button><Button onClick={()=>{if(window.confirm('Mevcut evrakı kontrol ettiğinizi ve yeniden kayıt açmanın güvenli olduğunu doğruluyor musunuz?')){try{localStorage.removeItem(partialKey());}catch(_){}setPartial(null);notify('info','Kayıt kilidi kaldırıldı.');}}}>Kontrol ettim</Button></div></div>}
        <div className="evora-sheet"><div className="evora-sheet-top"><strong>Yeni evrak kaydı</strong><span className={`evora-status ${isDirty?'evora-status--warn':'evora-status--ok'}`}>{statusText}</span></div>
        <form onSubmit={handleSubmit}>
            <fieldset disabled={loading||saving||!!loadError||!!partial}>
            <Section icon={Clipboard} title="Excel’den aktar" note="Excel satırlarını kopyalayıp aşağıya yapıştırın. İsteğe bağlı."><textarea className="evora-paste" aria-label="Excel verisi yapıştır" placeholder="Excel verilerini buraya yapıştırın (Ctrl + V)" onPaste={handlePaste} readOnly={false} value={pasted} onChange={e=>setPasted(e.target.value)}/></Section>
            <Section icon={CalendarDays} title="Temel bilgiler" note="Tarih ve lokasyon zorunludur."><div className="evora-fields"><label className="evora-label">Tarih<input className="evora-field" type="date" required value={form.tarih} onChange={e=>update('tarih',e.target.value)}/></label><label className="evora-label">Lokasyon<select className="evora-field" required value={form.lokasyonid} onChange={e=>update('lokasyonid',e.target.value)}><option value="">Lokasyon seçin</option>{lokasyonlar.map(l=><option key={l.id} value={l.id}>{l.lokasyon}</option>)}</select></label></div></Section>
            <Section icon={Layers} title="Projeler" note="Proje başına sefer sayısını girin." action={<Button onClick={()=>addRow('projeler')}><Plus/>Proje ekle</Button>}><div className="evora-data-row evora-row-header"><span>#</span><span>Proje</span><span>Sefer sayısı</span><span/></div><div className="evora-row-list">{form.projeler.map((p,i)=><div className="evora-data-row" key={i}><span className="evora-row-index">{i+1}</span><select aria-label={`${i+1}. proje`} required className="evora-field" value={p.projeid} onChange={e=>updateRow('projeler',i,'projeid',e.target.value)}><option value="">Proje seçin</option>{projeler.map(pr=><option key={pr.id} value={pr.id}>{pr.proje}</option>)}</select><input aria-label={`${i+1}. sefer sayısı`} required min="0" step="1" type="number" className="evora-field" placeholder="0" value={p.sefersayisi} onChange={e=>updateRow('projeler',i,'sefersayisi',e.target.value)}/><div className="evora-row-end">{form.projeler.length>1&&<Button tone="danger" aria-label="Proje satırını sil" onClick={()=>removeRow('projeler',i)}><Trash2/></Button>}</div></div>)}</div></Section>
            <Section icon={List} title="Sefer detayları" note="İsteğe bağlı. Girilen sefer numarası ve açıklama birlikte doldurulmalı." action={<Button onClick={()=>addRow('seferler')}><Plus/>Sefer ekle</Button>}><div className="evora-data-row evora-data-row--detail evora-row-header"><span>#</span><span>Sefer no</span><span>Açıklama</span><span/></div><div className="evora-row-list">{form.seferler.map((s,i)=><div className="evora-data-row evora-data-row--detail" key={i}><span className="evora-row-index">{i+1}</span><input aria-label={`${i+1}. sefer no`} className={`evora-field ${counts.get(normalizeSeferNo(s.seferno))>1?'evora-invalid':''}`} value={s.seferno} placeholder="Sefer no" onChange={e=>updateRow('seferler',i,'seferno',e.target.value)}/><select aria-label={`${i+1}. sefer açıklaması`} className="evora-field" value={s.aciklama} onChange={e=>updateRow('seferler',i,'aciklama',e.target.value)}><option value="">Açıklama seçin</option>{s.aciklama&&!descriptions.includes(s.aciklama)&&<option value={s.aciklama}>{s.aciklama}</option>}{descriptions.map(d=><option key={d} value={d}>{d}</option>)}</select><div className="evora-row-end">{form.seferler.length>1&&<Button tone="danger" aria-label="Sefer satırını sil" onClick={()=>removeRow('seferler',i)}><Trash2/></Button>}</div></div>)}</div>{duplicates.length>0&&<p className="evora-error-note" role="alert"><AlertTriangle size={14} style={{display:'inline'}}/> Mükerrer sefer: {duplicates.map(([k,n])=>`${k} (${n})`).join(', ')}</p>}{!validDetails&&<p className="evora-error-note">Eksik sefer detayını tamamlayın veya satırı temizleyin.</p>}</Section>
            </fieldset>
            <div className="evora-summary"><div><span>Proje satırı</span><strong>{form.projeler.length}</strong></div><div><span>Toplam sefer</span><strong>{toplamSeferSayisi}</strong></div><div><span>Sefer detayı</span><strong>{form.seferler.filter(s=>s.seferno).length}</strong></div><div><span>Kontrol</span><strong style={{fontSize:16,color:duplicates.length?'var(--ev-error)':canSubmit?'var(--ev-ok)':'var(--ev-muted)'}}>{duplicates.length?'Mükerrer var':canSubmit?'Kayda hazır':'Bekleniyor'}</strong></div></div>
            <div className="evora-savebar"><p>{saving?'Kaydediliyor…':partial?'Mevcut kayıt kontrol edilmeli.':isDirty?'Taslak otomatik saklanır.':'Yeni evrak bilgilerini girin.'} · Ctrl + S</p><div className="evora-actions"><Button onClick={clearAll} disabled={saving||!!partial}><RefreshCw/>Temizle</Button><Button id="evora-evrak-submit" type="submit" tone="primary" disabled={!canSubmit}><Save/>Evrakı kaydet</Button></div></div>
        </form></div>
        {active&&(loading||saving)&&<EvoraLoading message={saving?'Evrak kaydediliyor…':'Evrak ekranı hazırlanıyor…'} detail={saving?'Kayıt ve sefer bilgileri işleniyor.':'Lokasyon ve proje bilgileri yükleniyor.'}/>}
    </div></Layout>;
}
