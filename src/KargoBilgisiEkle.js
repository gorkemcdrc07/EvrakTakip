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
import {useRewards} from './EvoraRewards';
import {nextCargoRequest,coinAwardText} from './EvoraCoinEarnModel.mjs';
import './evora-cargo-v35.css';

const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const empty = () => ({tarih:today(),kargoFirmasi:'',gonderiNumarasi:'',gonderenFirma:'',irsaliyeAdi:'',irsaliyeNo:'',odakEvrakNo:'',evrakAdedi:0});
const split = value => String(value || '').split('-').map(x=>x.trim()).filter(Boolean);
const count = (a,b) => split(a).length + split(b).length;
const validCount = n => String(n).trim()!=='' && Number.isSafeInteger(Number(n)) && Number(n)>=0;

function ExtraDialog({base,onCancel,onSave}) {
    const ref=useRef(null);
    const extraInput=useRef(null);
    const [extra,setExtra]=useState('');
    const [add,setAdd]=useState(false);
    useEffect(()=>{const d=ref.current;const prev=document.activeElement;d.showModal();return()=>{if(d.open)d.close();if(prev?.isConnected)prev.focus();};},[]);
    useEffect(()=>{if(add)extraInput.current?.focus();},[add]);
    const ok=validCount(extra)&&Number(extra)>0&&validCount(base+Number(extra));
    return createPortal(<dialog ref={ref} className="evora-confirm ev36-extra-dialog" aria-labelledby="ev36-extra-title" onCancel={e=>{e.preventDefault();onCancel();}}>
      <div className="evora-confirm-body"><div className="evora-confirm-icon"><FileText size={25}/></div><button type="button" className="evora-confirm-close" onClick={onCancel} aria-label="Kapat"><X size={22}/></button><h2 id="ev36-extra-title">Ekstra evrak var mı?</h2><p>Okutulanların dışında eklemek istediğiniz evrak var mı?</p>
      <div className="ev36-extra-total"><span>Mevcut evrak adedi</span><strong>{base}</strong></div>
      {!add?<div className="ev36-extra-choices"><button type="button" data-permission-action="save" className="evora-btn evora-btn--primary" onClick={()=>onSave(0)}><Save/> Hayır, kaydet</button><button type="button" className="evora-btn" onClick={()=>setAdd(true)}><Plus/> Evet, ekle</button></div>:<><label className="evora-label">Ekstra evrak sayısı<input ref={extraInput} className="evora-field" type="number" min="1" step="1" inputMode="numeric" value={extra} onChange={e=>setExtra(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&ok){e.preventDefault();onSave(Number(extra));}}}/></label><div className="ev36-extra-total"><span>Yeni toplam</span><strong>{base+(ok?Number(extra):0)}</strong></div><div className="ev36-extra-choices"><button type="button" data-permission-action="save" className="evora-btn evora-btn--primary" disabled={!ok} onClick={()=>onSave(Number(extra))}><Save/> Kaydet</button><button type="button" className="evora-btn" onClick={()=>{setAdd(false);setExtra('');}}>Geri</button></div></>}
      </div><div className="evora-confirm-actions"><button type="button" className="evora-btn" onClick={onCancel} autoFocus>Vazgeç</button></div>
    </dialog>,document.body);
}

export default function KargoBilgisiEkle({tabId}) {
    const navigate=useNavigate();
    const activeTabId=useTabStore(s=>s.activeTabId);
    const active=!tabId||tabId===activeTabId;
    const {canUseAction}=usePermissions();
    const {coinPilot,saveCoinCargo}=useRewards();
    const pendingCoinRequest=useRef(null);
    const [formData,setFormData]=useState(empty);
    const dataRef=useRef(formData);
    const [scannerValue,setScannerValue]=useState('');
    const [scannerPreview,setScannerPreview]=useState('');
    const [scanStatus,setScanStatus]=useState(null);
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
    const focusScanner=()=>{if(active&&!busy.current&&!document.querySelector('dialog[open]'))scanner.current?.focus({preventScroll:true});};
    const REQUIRED_IRSALIYE_LENGTHS=[15,16];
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

        try {
    const parsed = JSON.parse(rawText.trim());
    if (parsed && typeof parsed.no === 'string') {
        return sanitizeIrsaliyeNo(parsed.no);
    }
} catch (_) {}

if (/^[A-Z0-9]{15,16}$/i.test(text.trim())) {
    return sanitizeIrsaliyeNo(text.trim());
}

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
        if(!no){setScanStatus({type:'error',text:'Barkod okunamadı. Tekrar okutun veya elle girin.'});evoraToast('error','Okunan veride geçerli bir NO alanı bulunamadı.','Barkod okunamadı');return;}
        if(!sfr&&!REQUIRED_IRSALIYE_LENGTHS.includes(no.length)){setScanStatus({type:'error',text:'İrsaliye numarası 16 karakter olmalı.'});evoraToast('error',`İrsaliye numarası 15 veya 16 karakter olmalı. Okunan: ${no.length}.`);return;}
        const key=sfr?'odakEvrakNo':'irsaliyeNo';const current=dataRef.current;
        const items=split(current[key]);
        if(items.includes(no)){setScanStatus({type:'info',text:`${no} zaten eklendi.`});evoraToast('info',`${no} zaten listede.`,'Mükerrer barkod');return;}
        const next={...current,[key]:[...items,no].join(sfr?' - ':'-')};
        next.evrakAdedi=count(next.irsaliyeNo,next.odakEvrakNo);update(next);
        setScanStatus({type:'success',text:`${no} — ${sfr?'Odak evrak no':'İrsaliye no'} eklendi.`});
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
    useEffect(()=>{
        if(!active||loading||saving||question||confirm||celebration)return undefined;
        const id=setInterval(()=>{
            if(document.hidden||document.querySelector('dialog[open]'))return;
            const el=document.activeElement;
            if(el===document.body||el===document.documentElement||el===scanner.current)focusScanner();
        },800);
        return ()=>clearInterval(id);
    },[active,loading,saving,question,confirm,celebration]); // eslint-disable-line react-hooks/exhaustive-deps
    const handleChange=e=>{const {name,value}=e.target;const next={...dataRef.current,[name]:value};if(name==='irsaliyeNo'||name==='odakEvrakNo')next.evrakAdedi=count(next.irsaliyeNo,next.odakEvrakNo);update(next);};
    const ready=['tarih','kargoFirmasi','gonderiNumarasi','gonderenFirma','irsaliyeAdi'].filter(k=>String(formData[k]).trim()).length;
    const allowed=()=>canUseAction('/kargo-bilgisi-ekle','save');
    const reset=()=>{pendingCoinRequest.current=null;clearTimeout(timer.current);update(empty());setScannerValue('');setScannerPreview('');setScanStatus(null);setQuestion(false);setConfirm(false);};
    const submit=e=>{e.preventDefault();if(busy.current||celebration||loading)return;if(!allowed()){evoraToast('warning','Kargo kaydetme yetkiniz yok.');return;}if(ready!==5||!validCount(formData.evrakAdedi)){evoraToast('warning','Zorunlu alanları ve evrak adedini kontrol edin.');return;}clearTimeout(timer.current);setQuestion(true);};
    const save=async extra=>{
        if(busy.current)return;
        if(!allowed()){setQuestion(false);evoraToast('warning','Kargo kaydetme yetkiniz yok.');return;}
        const f=dataRef.current;
        if(!['tarih','kargoFirmasi','gonderiNumarasi','gonderenFirma','irsaliyeAdi'].every(k=>String(f[k]).trim())||!validCount(f.evrakAdedi)||!validCount(extra)||!validCount(Number(f.evrakAdedi)+extra)){evoraToast('warning','Kayıt bilgilerini kontrol edin.');return;}
        const payload={tarih:f.tarih,kargo_firmasi:f.kargoFirmasi,gonderi_numarasi:f.gonderiNumarasi,gonderen_firma:f.gonderenFirma,irsaliye_adi:f.irsaliyeAdi,irsaliye_no:f.irsaliyeNo||null,odak_evrak_no:f.odakEvrakNo||null,evrak_adedi:Number(f.evrakAdedi)+extra};
        busy.current=true;setQuestion(false);setSaving(true);
        try{
            let earned=null;
            if(coinPilot||pendingCoinRequest.current||['admin','refika'].includes((localStorage.getItem('username')||'').trim().toLowerCase())){
                if(!coinPilot)throw Error('Önce güvenli admin hesabını tekrar doğrula; önceki kayıt isteği bekliyor.');
                pendingCoinRequest.current=nextCargoRequest(pendingCoinRequest.current,payload);
                try{earned=await saveCoinCargo(payload,pendingCoinRequest.current.id);}catch(e){if(e.knownFailure)pendingCoinRequest.current=null;throw e;}
            }else{const {error}=await supabase.from('kargo_bilgileri').insert([payload]);if(error)throw error;}
            // A failure in audit logging must not turn an already saved cargo into a retry.
            try{if(!earned?.replayed)await logAudit('Kargo kaydı ekledi','kargo_bilgileri',payload.gonderi_numarasi||'',null,payload,'/kargo-bilgisi-ekle',earned?{coin_reference:'cargo-v64:'+earned.cargo_id}:null);}catch(e){console.warn('Kargo kaydedildi; audit hatası',e);evoraToast('warning','Kargo kaydedildi ancak işlem günlüğü yazılamadı.');}
            if(!mounted.current)return;
            reset();setCelebration({total:payload.evrak_adedi,extra});
            evoraToast('success',`${payload.gonderi_numarasi} · ${payload.evrak_adedi} evrak kaydedildi.${coinAwardText(earned)}`,'Kargo kaydı tamamlandı');
            clearTimeout(celebrateTimer.current);celebrateTimer.current=setTimeout(()=>{setCelebration(null);},3200);
        }catch(e){if(mounted.current)evoraToast('error',e.message||'Kayıt tamamlanamadı.','Kargo kaydedilemedi');}
        finally{busy.current=false;if(mounted.current)setSaving(false);}
    };
    const field=(name,label,Icon,props={})=><label className="evora-label ev36-label"><span className="ev36-field-name"><Icon size={19}/>{label}<i>*</i></span><span className="ev36-field-control"><input name={name} className="evora-field" value={formData[name]} onChange={handleChange} required {...props}/>{lists[name]&&<datalist id={`ev35-${tabId||'cargo'}-${name}`}>{lists[name].map(x=><option key={x} value={x}/>)}</datalist>}</span></label>;
    const listField=(name,label,Icon)=>field(name,label,Icon,{list:`ev35-${tabId||'cargo'}-${name}`,placeholder:'Seçin veya yazın',autoComplete:'off'});
    const numbers=(name,label,Icon,placeholder)=><label className="evora-label ev36-label ev36-number-row"><span className="ev36-field-name"><Icon size={19}/>{label}<small>{split(formData[name]).length} kayıt</small></span><span className="ev36-field-control"><textarea rows={2} name={name} className="evora-field ev36-numbers" value={formData[name]} onChange={handleChange} placeholder={placeholder}/></span></label>;
    return <Layout><div className="evora-workspace ev36"><div className="ev36-inner">
      <header className="ev36-head"><div><h1>Kargo Bilgisi Ekle</h1>{coinPilot&&<span className="evora-status evora-status--ok">Doğrulanmış kayıt · +5 EC (günlük sınır 500 EC)</span>}<p>Bilgileri sırayla doldurun ve kaydedin.</p></div><button type="button" className="evora-btn" onClick={()=>navigate('/app/anasayfa')}><ArrowLeft/> Ana sayfa</button></header>
      {loadError&&<div className="evora-callout">{loadError}<button type="button" className="evora-btn" onClick={loadLists}>Tekrar dene</button></div>}
      <form onSubmit={submit} className="ev36-form"><fieldset disabled={saving||!!celebration||loading}>
        <section className="ev36-scanner"><div className="ev36-scan-heading"><ScanLine size={23}/><strong>Barkod okuyucu</strong><span className="evora-status evora-status--ok">Hazır</span></div><div className="ev36-scan-input"><input ref={scanner} value={scannerValue} className="evora-field" placeholder="Barkodu buraya okutun" aria-label="Barkod okuyucu" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} onChange={e=>{const v=e.target.value;setScannerValue(v);clearTimeout(timer.current);timer.current=setTimeout(()=>{if(v.trim().length>=3)handleScan(v);},450);}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();handleScan(scannerValue);}else if(e.key==='Tab'&&scannerValue.trim()){handleScan(scannerValue);}}}/><button type="button" className="evora-btn" onClick={()=>{if(scannerValue.trim())handleScan(scannerValue);focusScanner();}}><ScanLine/> Barkod okut</button></div><div className={`ev36-scan-status ${scanStatus?'is-'+scanStatus.type:''}`} role="status" title={scannerPreview}>{scanStatus?.text||'Barkodlar otomatik olarak ilgili evrak alanına eklenir.'}</div></section>
        <div className="ev36-fields">
          <div className="ev36-date">{field('tarih','Tarih',CalendarDays,{type:'date'})}<button type="button" className="evora-btn" onClick={()=>update({...dataRef.current,tarih:today()})}>Bugün</button></div>
          {listField('kargoFirmasi','Kargo firması',Truck)}
          {field('gonderiNumarasi','Gönderi numarası',Hash,{placeholder:'Gönderi numarasını girin'})}
          {listField('gonderenFirma','Gönderen firma',Building2)}
          {listField('irsaliyeAdi','İrsaliye adı',FileText)}
          {numbers('irsaliyeNo','İrsaliye no',Barcode,'Barkod ile otomatik eklenir veya elle yazılır')}
          {numbers('odakEvrakNo','Odak evrak no',ScanLine,'SFR numaraları (isteğe bağlı)')}
          <div className="ev36-count">{field('evrakAdedi','Evrak adedi',FileText,{type:'number',min:0,step:1,inputMode:'numeric'})}<span>Otomatik hesaplanır, istenirse değiştirilebilir.</span></div>
        </div>
      </fieldset><div className="ev36-save"><button type="button" className="evora-btn" disabled={saving||!!celebration||loading} onClick={()=>{if(pendingCoinRequest.current){evoraToast('warning','Önce bekleyen güvenli kaydı aynı bilgilerle tekrar doğrulayın.');return;}setConfirm(true);}}><RotateCcw/> Temizle</button><button type="submit" data-permission-action="save" className="evora-btn evora-btn--primary" disabled={saving||loading||!!celebration}><Save/> Kaydet</button></div></form>
      <div className="ev36-foot"><span>* Zorunlu alan</span><button type="button" className="ev36-refresh" disabled={loading||saving} onClick={loadLists}><RotateCcw size={15}/> Firma listelerini yenile</button></div>
      {active&&confirm&&<EvoraConfirm title="Form temizlensin mi?" message="Kaydedilmemiş gönderi ve evrak bilgileri silinecek." danger confirmLabel="Formu temizle" onCancel={()=>setConfirm(false)} onConfirm={()=>{reset();evoraToast('success','Form yeni kayıt için hazır.');}}/>}
      {active&&question&&<ExtraDialog base={Number(formData.evrakAdedi)} onCancel={()=>setQuestion(false)} onSave={save}/>}
      {active&&(loading||saving)&&createPortal(<EvoraLoading message={saving?'Kargo kaydediliyor…':'Kargo bilgileri hazırlanıyor…'} detail={saving?'Gönderi ve evrak bilgileri kaydediliyor.':'Firma ve irsaliye listeleri yükleniyor.'}/>,document.body)}
      {active&&celebration&&<EvoraCargoCelebration total={celebration.total} extra={celebration.extra}/>}
    </div></div></Layout>;
}
