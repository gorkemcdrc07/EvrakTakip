import {Copy as CargoCopyIcon, ClipboardPaste as CargoPasteIcon, Trash2 as CargoTrashIcon} from 'lucide-react';
import './evora-cargo-buttons.css';
import EvoraSerialScanner from './EvoraSerialScanner';
import {parseBarcode,structured,incompleteStructured} from './EvoraBarcodeModel.mjs';
import {STRING_FIELDS,split,count,validCount,objectFrame,readCargoCopy,encodeCargo,validateCargo,decodeInput,sameCargo,hasCargoData,readPendingCargo} from './EvoraCargoInputV131.mjs';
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
// EVORA_CARGO_INPUT_V131
const cargoDraftKey = () => 'evora:cargo-draft:v105:'+String(localStorage.getItem('username')||'').trim().toLowerCase();
const cargoPendingKey = () => cargoDraftKey()+':pending-v131';
const restorePending = () => {try{return readPendingCargo(sessionStorage.getItem(cargoPendingKey()));}catch{return null;}};
const restoreCargoDraft = () => {
    try{
        const raw=sessionStorage.getItem(cargoDraftKey());if(!raw)return empty();
        try{return readCargoCopy(raw);}catch{
            // Recover a complete cargo envelope accidentally stored in an input by older versions.
            const old=JSON.parse(raw)?.data;if(!old||typeof old!=='object')return empty();
            for(const key of STRING_FIELDS){
                const frame=objectFrame(old[key]);
                if(frame.state==='complete')try{return readCargoCopy(frame.raw);}catch{}
            }
            // Preserve historical input for review, never discard valid invoice numbers silently.
            const next=empty();
            for(const key of STRING_FIELDS)if(typeof old[key]==='string')next[key]=old[key];
            if(validCount(old.evrakAdedi))next.evrakAdedi=Number(old.evrakAdedi);
            return next;
        }
    }catch{return empty();}
};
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
    const [pendingRecord,setPendingRecord]=useState(restorePending);
    const pendingCoinRequest=useRef(pendingRecord);
    const [formData,setFormData]=useState(()=>pendingRecord?.form||restoreCargoDraft());
    const [incomingCargo,setIncomingCargo]=useState(null);
    const [fieldScan,setFieldScan]=useState(null);
    const fieldScanRef=useRef(null);
    const lastStructured=useRef(null);
    const setFieldCapture=next=>{fieldScanRef.current=next;setFieldScan(next);};
    const pendingKey=cargoPendingKey();
    const draftKey=cargoDraftKey();
    const storePending=next=>{
        pendingCoinRequest.current=next;
        if(mounted.current)setPendingRecord(next);
        try{if(next)sessionStorage.setItem(pendingKey,JSON.stringify(next));else sessionStorage.removeItem(pendingKey);}catch(e){console.warn('Bekleyen kargo isteği tarayıcıda saklanamadı.',e?.name);}
    };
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
    const update=next=>{dataRef.current=next;setFormData(next);try{sessionStorage.setItem(draftKey,encodeCargo(next));}catch{}};
    const copyCargo=async()=>{
        if(fieldScanRef.current||scanBuffer.current.trim()){evoraToast('warning','Önce bekleyen barkodu tamamlayın.');return;}
        const raw=encodeCargo(dataRef.current);
        try{
            try{await navigator.clipboard.writeText(raw);}
            catch{
                // Older/insecure browser contexts can deny the modern clipboard API.
                const previous=document.activeElement;
                const area=document.createElement('textarea');area.value=raw;area.setAttribute('readonly','');
                area.style.position='fixed';area.style.left='-9999px';document.body.appendChild(area);
                let copied=false;
                try{area.select();copied=document.execCommand('copy');}finally{area.remove();previous?.focus?.({preventScroll:true});}
                if(!copied)throw Error('Tarayıcı pano izni vermedi. Pano erişimine izin verip tekrar deneyin.');
            }
            evoraToast('success','Tüm kargo alanları panoya kopyalandı.','Kargo kopyalandı');
        }catch(e){evoraToast('warning',e.message||'Panoya kopyalanamadı.');}
    };
    const importCargo=next=>{
        if(!active||busy.current||pendingCoinRequest.current){evoraToast('warning','Önce bekleyen kargo kaydını doğrulayın.');return;}
        setFieldCapture(null);
        if(sameCargo(dataRef.current,next)){setScanStatus({type:'success',text:'Kargo bilgileri zaten formda.'});return;}
        if(hasCargoData(dataRef.current)){setIncomingCargo(next);scanAllowed.current=false;return;}
        update(next);setScannerPreview('');setScanStatus({type:'success',text:'Kargo bilgileri aktarıldı · '+next.evrakAdedi+' evrak'});
        evoraToast('success','Tüm kargo bilgileri forma aktarıldı.','Kargo okundu');
    };
    const pasteCargo=async()=>{
        if(busy.current||pendingCoinRequest.current||scanBuffer.current.trim()||fieldScanRef.current){evoraToast('warning','Bekleyen tarama veya kayıt işlemini önce tamamlayın.');return;}
        try{
            let raw;try{raw=await navigator.clipboard.readText();}catch{evoraToast('info','Pano okuma izni yok. Barkod okuyucu alanında Ctrl+V ile yapıştırın.');focusScanner();return;}
            if(!raw||!mounted.current)return;
            importCargo(readCargoCopy(raw));
        }catch(e){evoraToast('error',e.message||'Kargo kopyası okunamadı.');}
    };
    const focusScanner=()=>{if(active&&!busy.current&&!document.querySelector('dialog[open]'))scanner.current?.focus({preventScroll:true});};
    // EVORA_CONTINUOUS_SCAN_V1
    const scanBuffer=useRef('');
    const scanAllowed=useRef(false);
    scanAllowed.current=active&&!loading&&!saving&&!question&&!confirm&&!celebration&&!incomingCargo&&!pendingRecord;
    const scanFocus=()=>{if(scanAllowed.current&&!busy.current&&!document.hidden&&!document.querySelector('dialog[open]')&&window.location.pathname==='/app/kargo-bilgisi-ekle')scanner.current?.focus({preventScroll:true});};
    const handleScan=(raw,restoreFocus=true)=>{
        if(!scanAllowed.current||busy.current||pendingCoinRequest.current||!String(raw||'').trim())return;
        let parsed;
        try{parsed=decodeInput(raw,parseBarcode);}catch(e){
            if(restoreFocus){clearTimeout(timer.current);scanBuffer.current='';setScannerValue('');}
            setScanStatus({type:'error',text:e.message});evoraToast('error',e.message,'Barkod');return;
        }
        if(parsed.kind==='incomplete'){
            setScanStatus({type:'info',text:'JSON barkodu tamamlanıyor. Eksikse tarama alanını temizleyip yeniden okutun.'});return;
        }
        if(restoreFocus){clearTimeout(timer.current);scanBuffer.current='';setScannerValue('');}
        if(parsed.kind==='cargo'){importCargo(parsed.data);return;}
        if(parsed.kind!=='document'){
            setScannerPreview('');setScanStatus({type:'error',text:'Barkod tanınamadı. Tekrar okutun.'});
            evoraToast('error','Geçerli bir kargo kopyası veya evrak numarası bulunamadı.','Barkod');
            if(restoreFocus)scanFocus();return;
        }
        const {key,no}=parsed,current=dataRef.current;
        setScannerPreview(no);
        if([...split(current.irsaliyeNo),...split(current.odakEvrakNo)].some(x=>x.toLocaleUpperCase('tr-TR')===no.toLocaleUpperCase('tr-TR'))){
            setScanStatus({type:'warning',text:no+' zaten listede.'});evoraToast('warning',no+' zaten listede. Evrak adedi değiştirilmedi.','Mükerrer barkod');if(restoreFocus)scanFocus();return;
        }
        const next={...current,[key]:[...split(current[key]),no].join('-')};
        // Preserve any extra manually entered count instead of silently losing it.
        const extra=Math.max(0,Number(current.evrakAdedi)-count(current.irsaliyeNo,current.odakEvrakNo))||0;
        next.evrakAdedi=count(next.irsaliyeNo,next.odakEvrakNo)+extra;update(next);
        setScanStatus({type:'success',text:no+' | '+(key==='irsaliyeNo'?'İrsaliye no':'Odak evrak no')+' | '+next.evrakAdedi+' evrak'});
        if(restoreFocus)scanFocus();
    };
    const isIncomplete=v=>objectFrame(v).state==='incomplete'||incompleteStructured(v);
    const scheduleScan=v=>{
        clearTimeout(timer.current);
        if(v.trim())timer.current=setTimeout(()=>handleScan(scanBuffer.current),structured(v)||v.includes('{')?2500:650);
    };
    const scanChange=e=>{
        const v=e.target.value;scanBuffer.current=v;setScannerValue(v);scheduleScan(v);
    };
    const scanKey=e=>{
        if(e.key!=='Enter'&&e.key!=='Tab')return;
        if(!scanBuffer.current.trim()){if(e.key==='Enter')e.preventDefault();return;}
        e.preventDefault();
        if(isIncomplete(scanBuffer.current)){setScanStatus({type:'info',text:'JSON barkodu henüz tamamlanmadı.'});return;}
        handleScan(scanBuffer.current);scanFocus();
    };
    // A keyboard-wedge scanner can land in ANY text field. Keep raw JSON outside
    // dataRef/sessionStorage; commit only after the outer JSON object is complete.
    const routeInput=e=>{
        const {name,value}=e.target;
        if(busy.current||pendingCoinRequest.current)return;
        const frame=objectFrame(value);
        if(frame.state==='incomplete'){
            setFieldCapture({name,value});setScanStatus({type:'info',text:'JSON barkodu alınıyor…'});return;
        }
        if(frame.state==='complete'){
            lastStructured.current={name,at:Date.now()};setFieldCapture(null);handleScan(frame.raw,false);return;
        }
        if(fieldScanRef.current?.name===name)setFieldCapture(null);
        handleChange(e);
    };
    const fieldKey=e=>{
        if((e.key==='Enter'||e.key==='Tab')&&lastStructured.current?.name===e.target.name&&Date.now()-lastStructured.current.at<500){e.preventDefault();lastStructured.current=null;return;}
        if(fieldScanRef.current?.name!==e.target.name)return;
        if(e.key==='Escape'){e.preventDefault();setFieldCapture(null);setScanStatus({type:'warning',text:'Eksik barkod temizlendi.'});}
        else if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();setScanStatus({type:'info',text:'Barkod tamamlanmadı. Esc ile iptal edebilirsiniz.'});}
    };
    const routePaste=(e,documentField=false)=>{
        const raw=e.clipboardData.getData('text');
        let singleDocument=false;
        if(documentField)try{singleDocument=Boolean(structured(raw)||parseBarcode(raw));}catch{}
        if(objectFrame(raw).state!=='none'||singleDocument){
            e.preventDefault();
            if(objectFrame(raw).state==='incomplete'){
                setScanStatus({type:'error',text:'Eksik JSON kopyası. Tamamını yeniden yapıştırın.'});evoraToast('warning','Eksik JSON forma eklenmedi.');return;
            }
            handleScan(raw,false);
        }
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
    useEffect(()=>{if(!active){clearTimeout(timer.current);scanBuffer.current='';setScannerValue('');setFieldCapture(null);setIncomingCargo(null);}else if(!loading&&!saving&&!question&&!confirm&&!celebration){focusScanner();}},[active,loading,saving,question,confirm,celebration]); // eslint-disable-line react-hooks/exhaustive-deps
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
    const allowed=()=>canUseAction('/kargo-bilgisi-ekle','save');
    const reset=()=>{
        storePending(null);clearTimeout(timer.current);scanBuffer.current='';setFieldCapture(null);setIncomingCargo(null);
        if(mounted.current){update(empty());setScannerValue('');setScannerPreview('');setScanStatus(null);setQuestion(false);setConfirm(false);}
        try{sessionStorage.removeItem(draftKey);}catch{}
    };
    const submit=e=>{
        e.preventDefault();
        if(busy.current||celebration||loading||incomingCargo)return;
        if(!allowed()){evoraToast('warning','Kargo kaydetme yetkiniz yok.');return;}
        if(pendingCoinRequest.current){void save(pendingCoinRequest.current.extra);return;}
        if(fieldScanRef.current||scanBuffer.current.trim()){
            if(scanBuffer.current.trim())handleScan(scanBuffer.current);
            else evoraToast('warning','Tamamlanmamış barkodu bitirin veya Esc ile temizleyin.');
            return;
        }
        try{validateCargo(dataRef.current,0);}catch(e){evoraToast('warning',e.message,'Kargo bilgilerini kontrol edin');return;}
        clearTimeout(timer.current);setQuestion(true);
    };
    const save=async extra=>{
        if(busy.current)return;
        if(!allowed()){setQuestion(false);evoraToast('warning','Kargo kaydetme yetkiniz yok.');return;}
        const previous=pendingCoinRequest.current;
        const f=previous?.form||dataRef.current;
        const extraCount=previous?.extra??Number(extra);
        let payload;
        try{payload=validateCargo(f,extraCount);}catch(e){evoraToast('warning',e.message);return;}
        busy.current=true;setQuestion(false);setSaving(true);
        let earned=null;
        try{
            if(coinPilot||previous||['admin','refika'].includes((localStorage.getItem('username')||'').trim().toLowerCase())){
                if(!coinPilot)throw Error('Güvenli oturum doğrulanamadı. Yeniden giriş yapın; bekleyen kayıt aynı bilgilerle korunur.');
                const request=nextCargoRequest(previous,payload);
                const pending={...request,form:{...f},extra:extraCount};
                storePending(pending);
                try{earned=await saveCoinCargo(payload,pending.id);}catch(e){
                    if(e.knownFailure||e.notDispatched&&!previous)storePending(null);
                    throw e;
                }
            }else{
                const {error}=await supabase.from('kargo_bilgileri').insert([payload]);
                if(error)throw error;
            }
        }catch(e){
            console.error('Kargo kayıt sonucu:',{code:e?.code||'UNKNOWN',message:e?.message||'Kayıt doğrulanamadı'});
            if(mounted.current)evoraToast('error',e.message||'Kayıt tamamlanamadı.','Kargo kaydedilemedi');
            busy.current=false;if(mounted.current)setSaving(false);return;
        }
        // Database write was acknowledged. UI/audit errors must NOT trigger a second write.
        reset();
        busy.current=false;
        if(mounted.current){
            setSaving(false);setCelebration({total:payload.evrak_adedi,extra:extraCount});
            evoraToast('success',payload.gonderi_numarasi+' · '+payload.evrak_adedi+' evrak kaydedildi.'+coinAwardText(earned),'Kargo kaydı tamamlandı');
            clearTimeout(celebrateTimer.current);celebrateTimer.current=setTimeout(()=>{if(mounted.current)setCelebration(null);},3200);
        }
        if(!earned?.replayed){
            try{await logAudit('Kargo kaydı ekledi','kargo_bilgileri',payload.gonderi_numarasi||'',null,payload,'/kargo-bilgisi-ekle',earned?{coin_reference:'cargo-v64:'+earned.cargo_id}:null);}
            catch(e){console.warn('Kargo kaydedildi; işlem günlüğü hatası',e?.code||e?.name);if(mounted.current)evoraToast('warning','Kargo kaydedildi ancak işlem günlüğü yazılamadı.');}
        }
    };
    const displayValue=name=>fieldScan?.name===name?fieldScan.value:formData[name];
    const field=(name,label,Icon,props={})=><label className="evora-label ev36-label"><span className="ev36-field-name"><Icon size={19}/>{label}<i>*</i></span><span className="ev36-field-control"><input name={name} className="evora-field" value={displayValue(name)} onChange={routeInput} onKeyDown={fieldKey} onPaste={e=>routePaste(e)} required {...props}/>{lists[name]&&<datalist id={`ev35-${tabId||'cargo'}-${name}`}>{lists[name].map(x=><option key={x} value={x}/>)}</datalist>}</span></label>;
    const listField=(name,label,Icon)=>field(name,label,Icon,{list:`ev35-${tabId||'cargo'}-${name}`,placeholder:'Seçin veya yazın',autoComplete:'off'});
    const numbers=(name,label,Icon,placeholder)=><label className="evora-label ev36-label ev36-number-row"><span className="ev36-field-name"><Icon size={19}/>{label}<small>{split(formData[name]).length} kayıt</small></span><span className="ev36-field-control"><textarea rows={2} name={name} className="evora-field ev36-numbers" value={displayValue(name)} onChange={routeInput} onKeyDown={fieldKey} onPaste={e=>routePaste(e,true)} placeholder={placeholder}/></span></label>;
    return <Layout><div className="evora-workspace ev36"><div className="ev36-inner">
      <header className="ev36-head"><div><h1>Kargo Bilgisi Ekle</h1>{coinPilot&&<span className="evora-status evora-status--ok">Doğrulanmış kayıt · +5 EC (günlük sınır 500 EC)</span>}<p>Bilgileri sırayla doldurun ve kaydedin.</p></div><button type="button" className="evora-btn" onClick={()=>navigate('/app/anasayfa')}><ArrowLeft/> Ana sayfa</button></header>
      {loadError&&<div className="evora-callout">{loadError}<button type="button" className="evora-btn" onClick={loadLists}>Tekrar dene</button></div>}
      {pendingRecord&&<div className="evora-callout" role="status">Önceki kargo isteğinin sonucu bekleniyor. Aynı gönderi ve adetle doğrulanacak; yeni kayıt oluşturmak için önce bu işlemi tamamlayın.</div>}
      <form onSubmit={submit} className="ev36-form"><fieldset disabled={saving||!!celebration||loading||!!pendingRecord}>
        <section className="ev36-scanner"><div className="ev36-scan-heading"><ScanLine size={23}/><strong>Barkod okuyucu</strong><span className="evora-status evora-status--ok">Hazır</span></div><div className="ev36-scan-input"><input ref={scanner} value={scannerValue} className="evora-field" placeholder="Barkodu buraya okutun" aria-label="Barkod okuyucu" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} onChange={scanChange} onKeyDown={scanKey} onPaste={e=>{e.preventDefault();handleScan(e.clipboardData.getData("text"));}}/><button type="button" className="evora-btn" onClick={()=>{if(scanBuffer.current.trim())handleScan(scanBuffer.current);scanFocus();}}><span className="ev-cargo-icon"><ScanLine size={18}/></span>Tara</button></div><div className={`ev36-scan-status ${scanStatus?'is-'+scanStatus.type:''}`} role="status" title={scannerPreview}>{scanStatus?.text||'Barkodlar otomatik olarak ilgili evrak alanına eklenir.'}</div></section>
        <EvoraSerialScanner enabled={active&&!loading&&!saving&&!question&&!confirm&&!celebration&&!incomingCargo&&!pendingRecord&&window.location.pathname==='/app/kargo-bilgisi-ekle'} onScan={raw=>handleScan(raw,false)}/>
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
      </fieldset><div className="ev36-save"><button type="button" className="evora-btn ev-cargo-action ev-cargo-copy" disabled={saving||loading||!!celebration} onClick={copyCargo} title="Kargoyu kopyala"><span className="ev-cargo-icon"><CargoCopyIcon size={18}/></span>Kopyala</button><button type="button" className="evora-btn ev-cargo-action ev-cargo-paste" disabled={saving||loading||!!celebration} onClick={pasteCargo} title="Kargoyu yapıştır"><span className="ev-cargo-icon"><CargoPasteIcon size={18}/></span>Yapıştır</button><button type="button" className="evora-btn" disabled={saving||!!celebration||loading} onClick={()=>{if(pendingCoinRequest.current){evoraToast('warning','Önce bekleyen güvenli kaydı aynı bilgilerle tekrar doğrulayın.');return;}setConfirm(true);}}><span className="ev-cargo-icon"><CargoTrashIcon size={18}/></span>Temizle</button><button type="submit" data-permission-action="save" className="evora-btn evora-btn--primary" disabled={saving||loading||!!celebration}><span className="ev-cargo-icon"><Save size={19}/></span>{pendingRecord?"Bekleyen kaydı doğrula":"Kargoyu kaydet"}</button></div></form>
      <div className="ev36-foot"><span>* Zorunlu alan</span><button type="button" className="ev36-refresh" disabled={loading||saving} onClick={loadLists}><RotateCcw size={15}/> Firma listelerini yenile</button></div>
      {active&&confirm&&<EvoraConfirm title="Form temizlensin mi?" message="Kaydedilmemiş gönderi ve evrak bilgileri silinecek." danger confirmLabel="Formu temizle" onCancel={()=>setConfirm(false)} onConfirm={()=>{reset();evoraToast('success','Form yeni kayıt için hazır.');}}/>}
      {active&&incomingCargo&&<EvoraConfirm title="Kargo bilgileri değiştirilsin mi?" message="Okutulan EVORA kargo kopyası mevcut taslağın yerine aktarılacak." confirmLabel="Kargo bilgilerini aktar" onCancel={()=>setIncomingCargo(null)} onConfirm={()=>{const next=incomingCargo;setIncomingCargo(null);update(next);setScannerPreview('');setScanStatus({type:'success',text:'Kargo bilgileri aktarıldı · '+next.evrakAdedi+' evrak'});evoraToast('success','Kargo bilgileri forma aktarıldı.');}}/>}
      {active&&question&&<ExtraDialog base={Number(formData.evrakAdedi)} onCancel={()=>setQuestion(false)} onSave={save}/>}
      {active&&(loading||saving)&&createPortal(<EvoraLoading message={saving?'Kargo kaydediliyor…':'Kargo bilgileri hazırlanıyor…'} detail={saving?'Gönderi ve evrak bilgileri kaydediliyor.':'Firma ve irsaliye listeleri yükleniyor.'}/>,document.body)}
      {active&&celebration&&<EvoraCargoCelebration total={celebration.total} extra={celebration.extra}/>}
    </div></div></Layout>;
}
