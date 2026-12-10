import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Barcode, Building2, CalendarDays, FileText, Hash, RotateCcw, Save, ScanLine, Truck, Plus, X } from 'lucide-react';
import Layout from './components/Layout';
import { supabase } from './supabaseClient';
import { logAudit } from './services/operationsHub';
import useTabStore from './stores/tabStore';
import { usePermissions } from './permissions/PermissionContext';
import { EvoraLoading, evoraToast } from './EvoraFeedback';
import EvoraConfirm from './EvoraConfirm';
import EvoraCargoCelebration from './EvoraCargoCelebration';
import './evora-cargo-v35.css';

const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const empty = () => ({tarih:today(),kargoFirmasi:'',gonderiNumarasi:'',gonderenFirma:'',irsaliyeAdi:'',irsaliyeNo:'',odakEvrakNo:'',evrakAdedi:0});
const split = value => String(value || '').split('-').map(x=>x.trim()).filter(Boolean);
const count = (a,b) => split(a).length + split(b).length;
const validCount = n => String(n).trim()!=='' && Number.isSafeInteger(Number(n)) && Number(n)>=0;

function ExtraDialog({base,onCancel,onSave}) {
    const ref=useRef(null);
    const [extra,setExtra]=useState('0');
    const [add,setAdd]=useState(false);
    useEffect(()=>{const d=ref.current;const prev=document.activeElement;d.showModal();return()=>{if(d.open)d.close();if(prev?.isConnected)prev.focus();};},[]);
    const ok=validCount(extra) && Number(extra)>0;
    return createPortal(<dialog ref={ref} className="evora-confirm ev35-extra-dialog" aria-labelledby="ev35-extra-title" onCancel={e=>{e.preventDefault();onCancel();}}>
      <div className="evora-confirm-body"><div className="evora-confirm-icon"><FileText size={23}/></div><button type="button" className="evora-confirm-close" onClick={onCancel} aria-label="Kapat"><X size={20}/></button><h2 id="ev35-extra-title">Ekstra evrak var mı?</h2><p>Okutulan evrakların dışında kalan belgeleri de toplam adede ekleyebilirsiniz.</p>
      <div className="ev35-extra-total"><span>Mevcut evrak</span><strong>{base}</strong></div>
      {!add?<button type="button" className="evora-btn" onClick={()=>{setAdd(true);setExtra('');}}><Plus size={16}/> Ekstra evrak ekle</button>:<label className="evora-label">Ekstra evrak sayısı<input className="evora-field" type="number" min="1" step="1" value={extra} onChange={e=>setExtra(e.target.value)}/></label>}
      {add&&<div className="ev35-extra-total"><span>Yeni toplam</span><strong>{base+(ok?Number(extra):0)}</strong></div>}</div>
      <div className="evora-confirm-actions"><button type="button" className="evora-btn" onClick={onCancel} autoFocus>Vazgeç</button><button type="button" data-permission-action="save" className="evora-btn evora-btn--primary" disabled={add&&!ok} onClick={()=>onSave(add?Number(extra):0)}><Save size={16}/>{add?'Kaydet':'Hayır, kaydet'}</button></div>
    </dialog>,document.body);
}

export default function KargoBilgisiEkle({tabId}) {
    const navigate=useNavigate();
    const activeTabId=useTabStore(s=>s.activeTabId);
    const active=!tabId||tabId===activeTabId;
    const {canUseAction}=usePermissions();
    const [formData,setFormData]=useState(empty);
    const dataRef=useRef(formData);
    const [scannerValue,setScannerValue]=useState('');
    const [scannerPreview,setScannerPreview]=useState('');
    const [lists,setLists]=useState({kargoFirmasi:[],gonderenFirma:[],irsaliyeAdi:[]});
    const [loading,setLoading]=useState(true);
    const [saving,setSaving]=useState(false);
    const [loadError,setLoadError]=useState('');
    const [question,setQuestion]=useState(false);
    const [confirm,setConfirm]=useState(false);
    const [celebration,setCelebration]=useState(null);
    const busy=useRef(false);
    const scanner=useRef(null);
    const timer=useRef(null);
    const celebrateTimer=useRef(null);
    const mounted=useRef(true);
    const update=next=>{dataRef.current=next;setFormData(next);};
    const focusScanner=()=>{if(active&&!busy.current&&!document.querySelector('dialog[open]'))scanner.current?.focus();};
    const REQUIRED_IRSALIYE_LENGTH=16;
    const normalizeScannerText = (text) => {
        if (!text || typeof text !== 'string') return '';

        return text
            .replace(/\r/g, ' ')
            .replace(/\n/g, ' ')
            .replace(/\t/g, ' ')
            .replace(/[“”]/g, '"')
            .replace(/[‘’]/g, "'")
            .replace(/İ/g, 'I')
            .replace(/ı/g, 'i')
            .replace(/Ş/g, 'S')
            .replace(/ş/g, 's')
            .replace(/Ğ/g, 'G')
            .replace(/ğ/g, 'g')
            .replace(/Ü/g, 'U')
            .replace(/ü/g, 'u')
            .replace(/Ö/g, 'O')
            .replace(/ö/g, 'o')
            .replace(/Ç/g, 'C')
            .replace(/ç/g, 'c')
            .replace(/\s+/g, ' ')
            .trim();
    };

    const sanitizeIrsaliyeNo = (value) => {
        if (!value) return '';
        return value
            .trim()
            .replace(/^"+|"+$/g, '')
            .replace(/^'+|'+$/g, '')
            .replace(/[^A-Za-z0-9]/g, '')
            .toUpperCase();
    };

    const sanitizeOdakEvrakNo = (value) => {
        if (!value) return '';
        return value
            .trim()
            .replace(/^"+|"+$/g, '')
            .replace(/^'+|'+$/g, '')
            .replace(/[^A-Za-z0-9]/g, '')
            .toUpperCase();
    };

    const extractIrsaliyeNo = (rawText) => {
        if (!rawText || typeof rawText !== 'string') return '';

        const text = normalizeScannerText(rawText);

        const patterns = [
            /"no"\s*:\s*"([^"]+)"/i,
            /"no"\s*\.\s*"([^"]+)"/i,
            /\bno\b\s*[:.]\s*"([^"]+)"/i,
            /\bno\b\s*[:.]\s*([A-Z0-9_-]{5,})/i,
            /\bno\b[^A-Z0-9]{0,20}([A-Z0-9_-]{5,})/i,
            /(?:^|[,{ ])\s*no\s*(?:[:. ]\s*)?([A-Z0-9_-]{5,})/i
        ];

        for (const pattern of patterns) {
            const match = text.match(pattern);
            if (match?.[1]) {
                return sanitizeIrsaliyeNo(match[1]);
            }
        }

        return '';
    };

    const extractSfrValue = (rawText) => {
        if (!rawText || typeof rawText !== 'string') return '';

        const text = normalizeScannerText(rawText).toUpperCase();

        const match = text.match(/\bSFR[A-Z0-9]+\b/);
        return match ? sanitizeOdakEvrakNo(match[0]) : '';
    };

    const handleScan=raw=>{
        clearTimeout(timer.current);setScannerValue('');
        const clean=normalizeScannerText(raw);if(!clean)return;
        setScannerPreview(clean);
        const sfr=extractSfrValue(clean);
        const no=sfr||extractIrsaliyeNo(clean);
        if(!no){evoraToast('error','Okunan veride geçerli bir NO alanı bulunamadı.','Barkod okunamadı');return;}
        if(!sfr&&no.length!==REQUIRED_IRSALIYE_LENGTH){evoraToast('error',`İrsaliye numarası ${REQUIRED_IRSALIYE_LENGTH} karakter olmalı. Okunan: ${no.length}.`);return;}
        const key=sfr?'odakEvrakNo':'irsaliyeNo';const current=dataRef.current;
        const items=split(current[key]);
        if(items.includes(no)){evoraToast('info',`${no} zaten listede.`,'Mükerrer barkod');return;}
        const next={...current,[key]:[...items,no].join(sfr?' - ':'-')};
        next.evrakAdedi=count(next.irsaliyeNo,next.odakEvrakNo);update(next);
        evoraToast('success',no,sfr?'SFR eklendi':'İrsaliye eklendi');
    };
    const loadLists=async()=>{
        setLoading(true);setLoadError('');
        try{
            const {data,error}=await supabase.from('kargo_bilgileri').select('kargo_firmasi, gonderen_firma, irsaliye_adi');
            if(error)throw error;
            if(!mounted.current)return;
            const unique=key=>[...new Set((data||[]).map(x=>x[key]).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'tr'));
            setLists({kargoFirmasi:unique('kargo_firmasi'),gonderenFirma:unique('gonderen_firma'),irsaliyeAdi:unique('irsaliye_adi')});
        }catch(e){if(mounted.current){setLoadError(e.message||'Liste verileri alınamadı.');evoraToast('error',e.message||'Liste verileri alınamadı.');}}
        finally{if(mounted.current)setLoading(false);}
    };
    useEffect(()=>{mounted.current=true;loadLists();return()=>{mounted.current=false;clearTimeout(timer.current);clearTimeout(celebrateTimer.current);};},[]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(()=>{if(!active){clearTimeout(timer.current);setScannerValue('');}else if(!loading&&!saving&&!question&&!confirm&&!celebration){focusScanner();}},[active,loading,celebration]); // eslint-disable-line react-hooks/exhaustive-deps
    const handleChange=e=>{const {name,value}=e.target;const next={...dataRef.current,[name]:value};if(name==='irsaliyeNo'||name==='odakEvrakNo')next.evrakAdedi=count(next.irsaliyeNo,next.odakEvrakNo);update(next);};
    const ready=['tarih','kargoFirmasi','gonderiNumarasi','gonderenFirma','irsaliyeAdi'].filter(k=>String(formData[k]).trim()).length;
    const allowed=()=>canUseAction('/kargo-bilgisi-ekle','save');
    const reset=()=>{clearTimeout(timer.current);update(empty());setScannerValue('');setScannerPreview('');setQuestion(false);setConfirm(false);};
    const submit=e=>{e.preventDefault();if(busy.current||celebration||loading)return;if(!allowed()){evoraToast('warning','Kargo kaydetme yetkiniz yok.');return;}if(ready!==5||!validCount(formData.evrakAdedi)){evoraToast('warning','Zorunlu alanları ve evrak adedini kontrol edin.');return;}clearTimeout(timer.current);setQuestion(true);};
    const save=async extra=>{
        if(busy.current)return;
        if(!allowed()){setQuestion(false);evoraToast('warning','Kargo kaydetme yetkiniz yok.');return;}
        const f=dataRef.current;
        if(!['tarih','kargoFirmasi','gonderiNumarasi','gonderenFirma','irsaliyeAdi'].every(k=>String(f[k]).trim())||!validCount(f.evrakAdedi)||!validCount(extra)||!validCount(Number(f.evrakAdedi)+extra)){evoraToast('warning','Kayıt bilgilerini kontrol edin.');return;}
        const payload={tarih:f.tarih,kargo_firmasi:f.kargoFirmasi,gonderi_numarasi:f.gonderiNumarasi,gonderen_firma:f.gonderenFirma,irsaliye_adi:f.irsaliyeAdi,irsaliye_no:f.irsaliyeNo||null,odak_evrak_no:f.odakEvrakNo||null,evrak_adedi:Number(f.evrakAdedi)+extra};
        busy.current=true;setQuestion(false);setSaving(true);
        try{
            const {error}=await supabase.from('kargo_bilgileri').insert([payload]);if(error)throw error;
            // A failure in audit logging must not turn an already saved cargo into a retry.
            try{await logAudit('Kargo kaydı ekledi','kargo_bilgileri',payload.gonderi_numarasi||'',null,payload,'/kargo-bilgisi-ekle');}catch(e){console.warn('Kargo kaydedildi; audit hatası',e);evoraToast('warning','Kargo kaydedildi ancak işlem günlüğü yazılamadı.');}
            if(!mounted.current)return;
            reset();setCelebration({total:payload.evrak_adedi,extra});
            evoraToast('success',`${payload.gonderi_numarasi} · ${payload.evrak_adedi} evrak kaydedildi.`,'Kargo kaydı tamamlandı');
            clearTimeout(celebrateTimer.current);celebrateTimer.current=setTimeout(()=>{setCelebration(null);},3200);
        }catch(e){if(mounted.current)evoraToast('error',e.message||'Kayıt tamamlanamadı.','Kargo kaydedilemedi');}
        finally{busy.current=false;if(mounted.current)setSaving(false);}
    };
    const field=(name,label,Icon,props={})=><label className="evora-label ev35-label"><span><Icon size={15}/>{label}<i>*</i></span><input name={name} className="evora-field" value={formData[name]} onChange={handleChange} required {...props}/>{lists[name]&&<datalist id={`ev35-${tabId||'cargo'}-${name}`}>{lists[name].map(x=><option key={x} value={x}/>)}</datalist>}</label>;
    const listField=(name,label,Icon)=>field(name,label,Icon,{list:`ev35-${tabId||'cargo'}-${name}`,placeholder:'Seçin veya yazın',autoComplete:'off'});
    const numbers=(name,label,Icon,placeholder)=><label className="evora-label ev35-label"><span><Icon size={15}/>{label}<small>{split(formData[name]).length} kayıt</small></span><textarea rows={4} name={name} className="evora-field ev35-numbers" value={formData[name]} onChange={handleChange} placeholder={placeholder}/></label>;
    return <Layout><div className="evora-workspace ev35">
      <header className="evora-page-head"><div><div className="evora-eyebrow">EVORA / KARGO OPERASYONLARI</div><h1>Kargo Bilgisi Ekle</h1><p>Gönderi bilgileri ve evrakları tek çalışma alanından kaydedin.</p></div><div className="evora-actions"><button type="button" className="evora-btn evora-btn--ghost" onClick={()=>navigate('/app/anasayfa')}><ArrowLeft/> Genel bakış</button><button type="button" className="evora-btn" onClick={loadLists} disabled={loading||saving}><RotateCcw/> Yenile</button></div></header>
      <div className="ev35-strip"><div><Truck/><span>Zorunlu alanlar<strong>{ready} / 5</strong></span></div><div><Barcode/><span>İrsaliye<strong>{split(formData.irsaliyeNo).length}</strong></span></div><div><ScanLine/><span>SFR<strong>{split(formData.odakEvrakNo).length}</strong></span></div><div><FileText/><span>Toplam evrak<strong>{validCount(formData.evrakAdedi)?Number(formData.evrakAdedi):'—'}</strong></span></div></div>
      {loadError&&<div className="evora-callout">{loadError}<button type="button" className="evora-btn" onClick={loadLists}>Tekrar dene</button></div>}
      <form onSubmit={submit} className="ev35-form"><fieldset disabled={saving||!!celebration||loading}>
        <section className="ev35-scanner"><div className="ev35-section-heading"><ScanLine/><div><h2>Barkod okuyucu</h2><p>NO ve SFR kodları ilgili alana otomatik eklenir.</p></div><span className="evora-status evora-status--ok">Okumaya hazır</span></div><div className="ev35-scan-input"><input ref={scanner} value={scannerValue} className="evora-field" placeholder="Barkod okutun veya kodu yapıştırın" aria-label="Barkod okuyucu" autoComplete="off" onChange={e=>{const v=e.target.value;setScannerValue(v);clearTimeout(timer.current);timer.current=setTimeout(()=>{if(v.trim().length>=3)handleScan(v);},120);}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();handleScan(scannerValue);}else if(e.key==='Tab'&&scannerValue.trim()){handleScan(scannerValue);}}}/><button type="button" className="evora-btn" onClick={()=>handleScan(scannerValue)}><ScanLine/> Oku</button></div>{scannerPreview&&<div className="ev35-last" title={scannerPreview}>Son okunan: {scannerPreview}</div>}</section>
        <div className="ev35-columns"><section className="ev35-section"><div className="ev35-section-heading"><Truck/><div><h2>Gönderi bilgileri</h2><p>Temel kargo bilgileri</p></div></div><div className="ev35-fields"><div className="ev35-date">{field('tarih','Tarih',CalendarDays,{type:'date'})}<button type="button" className="evora-btn" onClick={()=>update({...dataRef.current,tarih:today()})}>Bugün</button></div>{listField('kargoFirmasi','Kargo firması',Truck)}{field('gonderiNumarasi','Gönderi numarası',Hash,{placeholder:'Gönderi numarasını girin'})}{listField('gonderenFirma','Gönderen firma',Building2)}{listField('irsaliyeAdi','İrsaliye adı',FileText)}</div></section>
        <section className="ev35-section"><div className="ev35-section-heading"><FileText/><div><h2>Evrak bilgileri</h2><p>Okutulan kodlar veya manuel giriş</p></div></div><div className="ev35-docs">{numbers('irsaliyeNo','İrsaliye no',Barcode,'İrsaliye numaralarını - ile ayırın')}{numbers('odakEvrakNo','Odak evrak no',ScanLine,'SFR numaralarını - ile ayırın')}{field('evrakAdedi','Evrak adedi',FileText,{type:'number',min:0,step:1})}<p className="evora-note">İrsaliye ve SFR sayısı otomatik hesaplanır; evrak adedini elle de düzenleyebilirsiniz.</p></div></section></div>
      </fieldset><div className="ev35-save"><span className={`evora-status ${ready===5?'evora-status--ok':''}`}>{ready===5?'Zorunlu alanlar tamamlandı':`${5-ready} zorunlu alan eksik`}</span><div className="evora-actions"><button type="button" className="evora-btn" disabled={saving||!!celebration} onClick={()=>setConfirm(true)}><RotateCcw/> Formu temizle</button><button type="submit" data-permission-action="save" className="evora-btn evora-btn--primary" disabled={saving||loading||!!celebration}><Save/> Kargoyu kaydet</button></div></div></form>
      {active&&confirm&&<EvoraConfirm title="Form temizlensin mi?" message="Kaydedilmemiş gönderi ve evrak bilgileri silinecek." danger confirmLabel="Formu temizle" onCancel={()=>setConfirm(false)} onConfirm={()=>{reset();evoraToast('success','Form yeni kayıt için hazır.');}}/>}
      {active&&question&&<ExtraDialog base={Number(formData.evrakAdedi)} onCancel={()=>setQuestion(false)} onSave={save}/>}
      {active&&(loading||saving)&&createPortal(<EvoraLoading message={saving?'Kargo kaydediliyor…':'Kargo bilgileri hazırlanıyor…'} detail={saving?'Gönderi ve evrak bilgileri kaydediliyor.':'Firma ve irsaliye listeleri yükleniyor.'}/>,document.body)}
      {active&&celebration&&<EvoraCargoCelebration total={celebration.total} extra={celebration.extra}/>}
    </div></Layout>;
}
