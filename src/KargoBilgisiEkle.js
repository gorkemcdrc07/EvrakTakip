import {Copy as CargoCopyIcon, ClipboardPaste as CargoPasteIcon, Trash2 as CargoTrashIcon} from 'lucide-react';
import './evora-cargo-buttons.css';
import EvoraSerialScanner from './EvoraSerialScanner';
import {parseBarcode,structured,incompleteStructured} from './EvoraBarcodeModel.mjs';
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

// EVORA_CARGO_CLIPBOARD_V105
const cargoDraftKey = () => 'evora:cargo-draft:v105:'+String(localStorage.getItem('username')||'').trim().toLowerCase();
const readCargoCopy = raw => {
    const p=typeof raw==='string'?JSON.parse(raw):raw;
    if(!p||p.format!=='EVORA_CARGO_V1'||!p.data)throw Error('Gecersiz EVORA kargo kopyasi.');
    const out=empty();
    for(const key of Object.keys(out)){
        if(key==='evrakAdedi'){
            if(!validCount(p.data[key]))throw Error('Gecersiz evrak adedi.');
            out[key]=Number(p.data[key]);
        }else{
            if(typeof p.data[key]!=='string')throw Error('Eksik kargo alani: '+key);
            out[key]=p.data[key];
        }
    }
    if(!/^\d{4}-\d{2}-\d{2}$/.test(out.tarih)||!Number.isFinite(Date.parse(out.tarih)))throw Error('Gecersiz tarih.');
    return out;
};
const encodeCargo = data => JSON.stringify({format:'EVORA_CARGO_V1',data});
const restoreCargoDraft = () => {try{const raw=sessionStorage.getItem(cargoDraftKey());return raw?readCargoCopy(raw):empty();}catch{return empty();}};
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
    const [formData,setFormData]=useState(restoreCargoDraft);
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
    const update=next=>{dataRef.current=next;setFormData(next);try{sessionStorage.setItem(cargoDraftKey(),encodeCargo(next));}catch{}};
    const copyCargo=async()=>{
        const raw=encodeCargo(dataRef.current);
        try{await navigator.clipboard.writeText(raw);evoraToast('success','Tum kargo alanlari panoya kopyalandi.','Kargo kopyalandi');}
        catch{window.prompt('Kargo kopyasini Ctrl+C ile kopyalayin:',raw);}
    };
    const pasteCargo=async()=>{
        if(busy.current||pendingCoinRequest.current||scanBuffer.current.trim()){evoraToast('warning','Bekleyen tarama veya kayit islemini once tamamlayin.');return;}
        try{
            let raw;try{raw=await navigator.clipboard.readText();}catch{raw=window.prompt('EVORA kargo kopyasini yapistirin:');}
            if(!raw)return;
            const next=readCargoCopy(raw);
            if(busy.current||pendingCoinRequest.current||scanBuffer.current.trim()||!active)return;
            const current=dataRef.current;
            if(Object.keys(current).some(k=>k!=='tarih'&&String(current[k]||'').trim())&&!window.confirm('Mevcut form kopyalanan kargo ile degistirilsin mi?'))return;
            update(next);setScanStatus(null);setScannerPreview('');evoraToast('success','Kargo alanlari geri yuklendi.','Kargo yapistirildi');
        }catch(e){evoraToast('error',e.message||'Kargo kopyasi okunamadi.');}
    };
    const focusScanner=()=>{if(active&&!busy.current&&!document.querySelector('dialog[open]'))scanner.current?.focus({preventScroll:true});};
    // EVORA_CONTINUOUS_SCAN_V1
    const scanBuffer=useRef('');
    const scanAllowed=useRef(false);
    scanAllowed.current=active&&!loading&&!saving&&!question&&!confirm&&!celebration;
    const scanFocus=()=>{if(scanAllowed.current&&!busy.current&&!document.hidden&&!document.querySelector('dialog[open]')&&window.location.pathname==='/app/kargo-bilgisi-ekle')scanner.current?.focus({preventScroll:true});};
    const handleScan=(raw,restoreFocus=true)=>{
        if(restoreFocus){clearTimeout(timer.current);scanBuffer.current='';setScannerValue('');}
        if(!scanAllowed.current||!raw.trim())return;
        const parsed=parseBarcode(raw);
        setScannerPreview(parsed?.no||'');
        if(!parsed){setScanStatus({type:'error',text:'Barkod taninamadi. Tekrar okutun.'});evoraToast('error','Gecerli ve tek bir evrak numarasi bulunamadi.','Barkod');if(restoreFocus)scanFocus();return;}
        const {key,no}=parsed,current=dataRef.current;
        if([...split(current.irsaliyeNo),...split(current.odakEvrakNo)].some(x=>x.toUpperCase()===no)){setScanStatus({type:'warning',text:no+' zaten listede.'});evoraToast('warning',no+' zaten listede. Evrak adedi degistirilmedi.','Mukerrer barkod');if(restoreFocus)scanFocus();return;}
        const next={...current,[key]:[...split(current[key]),no].join('-')};
        next.evrakAdedi=count(next.irsaliyeNo,next.odakEvrakNo);update(next);
        setScanStatus({type:'success',text:no+' | '+(key==='irsaliyeNo'?'Irsaliye no':'Odak evrak no')+' | '+next.evrakAdedi+' evrak'});
        if(restoreFocus)scanFocus();
    };
    const scheduleScan=(v)=>{
        clearTimeout(timer.current);
        if(v.trim())timer.current=setTimeout(()=>handleScan(scanBuffer.current),structured(v)?2500:650);
    };
    const scanChange=e=>{
        const v=e.target.value;scanBuffer.current=v;setScannerValue(v);scheduleScan(v);
    };
    const scanKey=e=>{
        if(e.key!=='Enter'&&e.key!=='Tab')return;
        if(!scanBuffer.current.trim()){if(e.key==='Enter')e.preventDefault();return;}
        e.preventDefault();
        if(incompleteStructured(scanBuffer.current)){
            scanBuffer.current+=' ';setScannerValue(scanBuffer.current);scheduleScan(scanBuffer.current);return;
        }
        handleScan(scanBuffer.current);scanFocus();
    };
    const routeDocumentInput=e=>{
        const {name,value}=e.target;
        const start=value.indexOf('{');
        if(start>=0){
            const end=value.indexOf('}',start);
            if(end<0){update({...dataRef.current,[name]:value});setScanStatus({type:'info',text:'JSON barkodu aliniyor...'});return;}
            const remaining=(value.slice(0,start)+value.slice(end+1)).replace(/^[\s-]+|[\s-]+$/g,'');
            const next={...dataRef.current,[name]:remaining};next.evrakAdedi=count(next.irsaliyeNo,next.odakEvrakNo);update(next);handleScan(value.slice(start,end+1));return;
        }
        handleChange(e);
    };
    const documentPaste=e=>{
        const raw=e.clipboardData.getData('text');
        if(structured(raw)||parseBarcode(raw)){e.preventDefault();handleScan(raw);}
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
    useEffect(()=>{if(!active){clearTimeout(timer.current);scanBuffer.current='';setScannerValue('');}else if(!loading&&!saving&&!question&&!confirm&&!celebration){focusScanner();}},[active,loading,saving,question,confirm,celebration]); // eslint-disable-line react-hooks/exhaustive-deps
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
    const reset=()=>{pendingCoinRequest.current=null;clearTimeout(timer.current);scanBuffer.current='';update(empty());try{sessionStorage.removeItem(cargoDraftKey());}catch{}setScannerValue('');setScannerPreview('');setScanStatus(null);setQuestion(false);setConfirm(false);};
    const submit=e=>{e.preventDefault();if(scanBuffer.current.trim()){handleScan(scanBuffer.current);return;}if(/[{}]/.test(dataRef.current.irsaliyeNo+" "+dataRef.current.odakEvrakNo)){evoraToast("warning","Incomplete barcode. Clear and rescan.");return;}if(busy.current||celebration||loading)return;if(!allowed()){evoraToast('warning','Kargo kaydetme yetkiniz yok.');return;}if(ready!==5||!validCount(formData.evrakAdedi)){evoraToast('warning','Zorunlu alanları ve evrak adedini kontrol edin.');return;}clearTimeout(timer.current);setQuestion(true);};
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
    const numbers=(name,label,Icon,placeholder)=><label className="evora-label ev36-label ev36-number-row"><span className="ev36-field-name"><Icon size={19}/>{label}<small>{split(formData[name]).length} kayıt</small></span><span className="ev36-field-control"><textarea rows={2} name={name} className="evora-field ev36-numbers" value={formData[name]} onChange={routeDocumentInput} onPaste={documentPaste} placeholder={placeholder}/></span></label>;
    return <Layout><div className="evora-workspace ev36"><div className="ev36-inner">
      <header className="ev36-head"><div><h1>Kargo Bilgisi Ekle</h1>{coinPilot&&<span className="evora-status evora-status--ok">Doğrulanmış kayıt · +5 EC (günlük sınır 500 EC)</span>}<p>Bilgileri sırayla doldurun ve kaydedin.</p></div><button type="button" className="evora-btn" onClick={()=>navigate('/app/anasayfa')}><ArrowLeft/> Ana sayfa</button></header>
      {loadError&&<div className="evora-callout">{loadError}<button type="button" className="evora-btn" onClick={loadLists}>Tekrar dene</button></div>}
      <form onSubmit={submit} className="ev36-form"><fieldset disabled={saving||!!celebration||loading}>
        <section className="ev36-scanner"><div className="ev36-scan-heading"><ScanLine size={23}/><strong>Barkod okuyucu</strong><span className="evora-status evora-status--ok">Hazır</span></div><div className="ev36-scan-input"><input ref={scanner} value={scannerValue} className="evora-field" placeholder="Barkodu buraya okutun" aria-label="Barkod okuyucu" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} onChange={scanChange} onKeyDown={scanKey} onPaste={e=>{e.preventDefault();handleScan(e.clipboardData.getData("text"));}}/><button type="button" className="evora-btn" onClick={()=>{if(scanBuffer.current.trim())handleScan(scanBuffer.current);scanFocus();}}><span className="ev-cargo-icon"><ScanLine size={18}/></span>Tara</button></div><div className={`ev36-scan-status ${scanStatus?'is-'+scanStatus.type:''}`} role="status" title={scannerPreview}>{scanStatus?.text||'Barkodlar otomatik olarak ilgili evrak alanına eklenir.'}</div></section>
        <EvoraSerialScanner enabled={active&&!loading&&!saving&&!question&&!confirm&&!celebration&&window.location.pathname==='/app/kargo-bilgisi-ekle'} onScan={raw=>handleScan(raw,false)}/>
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
      </fieldset><div className="ev36-save"><button type="button" className="evora-btn ev-cargo-action ev-cargo-copy" disabled={saving||loading||!!celebration} onClick={copyCargo} title="Kargoyu kopyala"><span className="ev-cargo-icon"><CargoCopyIcon size={18}/></span>Kopyala</button><button type="button" className="evora-btn ev-cargo-action ev-cargo-paste" disabled={saving||loading||!!celebration} onClick={pasteCargo} title="Kargoyu yapıştır"><span className="ev-cargo-icon"><CargoPasteIcon size={18}/></span>Yapıştır</button><button type="button" className="evora-btn" disabled={saving||!!celebration||loading} onClick={()=>{if(pendingCoinRequest.current){evoraToast('warning','Önce bekleyen güvenli kaydı aynı bilgilerle tekrar doğrulayın.');return;}setConfirm(true);}}><span className="ev-cargo-icon"><CargoTrashIcon size={18}/></span>Temizle</button><button type="submit" data-permission-action="save" className="evora-btn evora-btn--primary" disabled={saving||loading||!!celebration}><span className="ev-cargo-icon"><Save size={19}/></span>Kargoyu kaydet</button></div></form>
      <div className="ev36-foot"><span>* Zorunlu alan</span><button type="button" className="ev36-refresh" disabled={loading||saving} onClick={loadLists}><RotateCcw size={15}/> Firma listelerini yenile</button></div>
      {active&&confirm&&<EvoraConfirm title="Form temizlensin mi?" message="Kaydedilmemiş gönderi ve evrak bilgileri silinecek." danger confirmLabel="Formu temizle" onCancel={()=>setConfirm(false)} onConfirm={()=>{reset();evoraToast('success','Form yeni kayıt için hazır.');}}/>}
      {active&&question&&<ExtraDialog base={Number(formData.evrakAdedi)} onCancel={()=>setQuestion(false)} onSave={save}/>}
      {active&&(loading||saving)&&createPortal(<EvoraLoading message={saving?'Kargo kaydediliyor…':'Kargo bilgileri hazırlanıyor…'} detail={saving?'Gönderi ve evrak bilgileri kaydediliyor.':'Firma ve irsaliye listeleri yükleniyor.'}/>,document.body)}
      {active&&celebration&&<EvoraCargoCelebration total={celebration.total} extra={celebration.extra}/>}
    </div></div></Layout>;
}
