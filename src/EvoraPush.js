import React,{useState,useEffect,useRef,useCallback} from 'react';
import {Bell,CheckCircle2} from 'lucide-react';
import {createPortal} from 'react-dom';
import './evora-push-v77.css';
import {evoraToast} from './EvoraFeedback';
const TABLE='evora_push_devices_v52';
const key=process.env.REACT_APP_EVORA_VAPID_PUBLIC_KEY;
const scope='/evora-push/';
async function registration(){const r=await navigator.serviceWorker.getRegistration(scope);return r?.scope===new URL(scope,window.location.origin).href?r:null;}
function bytes(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));}
const changed='evora:push-device-changed';
function support(){return !!(key&&window.isSecureContext&&'PushManager' in window&&'Notification' in window&&navigator.serviceWorker);}
function permissionHint(){if(!key)return 'Bildirim public key eksik. Yöneticinize bildirin.';if(!support())return 'Bu tarayıcı veya bağlantı Web Push desteklemiyor. HTTPS üzerinden güncel Edge ya da Chrome kullanın.';if(Notification.permission==='denied')return 'Bildirim izni engellenmiş. Adres çubuğundaki site izinlerinden Bildirimler seçeneğini açıp tekrar deneyin.';return '';}
async function activateWorker(reg){if(reg.active)return;const w=reg.installing||reg.waiting;if(!w)throw Error('Service Worker etkin değil. Sayfayı yenileyin.');await new Promise((resolve,reject)=>{let timer;const finish=(err)=>{clearTimeout(timer);w.removeEventListener('statechange',check);err?reject(err):resolve();};const check=()=>{if(w.state==='activated')finish();else if(w.state==='redundant')finish(Error('Service Worker etkinleşmedi.'));};timer=setTimeout(()=>finish(Error('Service Worker zaman aşımı.')),15000);w.addEventListener('statechange',check);check();});}
export default function EvoraPush({client,verify,onboarding=false,username=''}){
 const [detail,setDetail]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[active,setActive]=useState(false),[checked,setChecked]=useState(false),[dismissed,setDismissed]=useState(false),[manualOpen,setManualOpen]=useState(false);
 const live=useRef(false),lock=useRef(false),verifyRef=useRef(verify);verifyRef.current=verify;
 const refresh=useCallback(async()=>{try{const uid=await verifyRef.current(client);let row=null;if(navigator.serviceWorker){const reg=await registration(),sub=await reg?.pushManager.getSubscription();if(sub){const r=await client.from(TABLE).select('endpoint,details').eq('endpoint',sub.endpoint).eq('user_id',uid).maybeSingle();if(r.error)throw r.error;row=r.data;}}if(live.current){setActive(!!row&&support()&&Notification.permission==='granted');if(row)setDetail(!!row.details);setChecked(true);setStatus('');}}catch{if(live.current){setStatus('Cihaz durumu doğrulanamadı. Durumu yenileyin veya tekrar etkinleştirmeyi deneyin.');setActive(false);setChecked(false);}}},[client]);
 useEffect(()=>{live.current=true;void refresh();const focus=()=>{if(!lock.current)void refresh();};window.addEventListener(changed,focus);window.addEventListener('focus',focus);return()=>{live.current=false;window.removeEventListener(changed,focus);window.removeEventListener('focus',focus);};},[refresh]);
 const close=()=>{setManualOpen(false);setDismissed(true);try{sessionStorage.setItem('evora-push-later:'+username,'1');}catch{}};
 async function change(enable,repair=false){if(lock.current)return;lock.current=true;setBusy(true);setStatus('');try{
  if(enable){const hint=permissionHint();if(hint)throw Error(hint);const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();if(permission!=='granted')throw Error(permissionHint()||'Tarayıcı bildirim izni verilmedi.');}
  const uid=await verifyRef.current(client);let reg=await registration();if(enable){if(!reg)reg=await navigator.serviceWorker.register('/evora-push-sw.js',{scope});await activateWorker(reg);let sub=await reg.pushManager.getSubscription();
   if(sub){
    const own=await client.from(TABLE).select('endpoint').eq('endpoint',sub.endpoint).eq('user_id',uid).maybeSingle();
    if(own.error)throw Error('Cihaz kaydı kontrol edilemedi. '+(own.error.code||'')+' Yöneticinize bildirin.');
    const existingKey=sub.options?.applicationServerKey;
    const current=existingKey?new Uint8Array(existingKey):null,expected=bytes(key);
    const mismatch=!!current&&(current.length!==expected.length||current.some((b,i)=>b!==expected[i]));
    if(repair||!own.data||mismatch){
     if(!window.confirm('Bu tarayıcının eski bildirim bağlantısı yenilenecek. Önceki hesap bu tarayıcıda bildirim alamayabilir. Yalnızca kendi cihazınızda devam edin. Onaylıyor musunuz?')){evoraToast('info','Bildirim yenileme iptal edildi.','EVORA Push');return;}
     if(await verifyRef.current(client)!==uid)throw Error('Oturum değişti. Yeniden giriş yapın.');
     const previous=sub.endpoint;
     if(!await sub.unsubscribe())throw Error('Eski abonelik kaldırılamadı. Tekrar deneyin.');
     sub=null;
     if(own.data){const removed=await client.from(TABLE).delete().eq('endpoint',previous).eq('user_id',uid);if(removed.error)throw Error('Eski cihaz kaydı temizlenemedi. Tekrar etkinleştirin. '+(removed.error.code||''));}
    }
   }
   if(await verifyRef.current(client)!==uid)throw Error('Oturum değişti. Yeniden giriş yapın.');
   if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(key)});
   const j=sub.toJSON();if(!j.endpoint||!j.keys?.p256dh||!j.keys?.auth)throw Error('Tarayıcı geçerli abonelik oluşturmadı.');
   const actual=await verifyRef.current(client);if(actual!==uid)throw Error('Oturum değişti. Yeniden giriş yapın.');
   const r=await client.from(TABLE).upsert({endpoint:j.endpoint,user_id:uid,p256dh:j.keys.p256dh,auth_secret:j.keys.auth,details:detail,greeting:true,motivation:true,summary:true},{onConflict:'endpoint'}).select('endpoint').single();if(r.error||r.data?.endpoint!==j.endpoint)throw Error('Abonelik kaydedilemedi. '+(r.error?.code?'Hata kodu: '+r.error.code+'. ':'')+' Bildirim bağlantısını onar seçeneğini deneyin.');
   if(live.current){setActive(true);setStatus('Cihaz kaydedildi. Gönderim için worker çalışmalıdır.');}
  }else{const sub=await reg?.pushManager.getSubscription();if(sub){const r=await client.from(TABLE).delete().eq('endpoint',sub.endpoint).eq('user_id',uid).select('endpoint');if(r.error||!r.data?.length)throw Error('Abonelik bu hesaba ait değil veya kayıt bulunamadı.');await sub.unsubscribe();}if(live.current){setActive(false);setStatus('Bu cihazdaki abonelik kapatıldı.');}}
  window.dispatchEvent(new Event(changed));evoraToast('success',enable?'Cihazınız kaydedildi. Bildirim almaya hazırsınız.':'Abonelik kapatıldı.','EVORA Push');
 }catch(e){if(live.current)setStatus(e.message);evoraToast('error',e.message,'EVORA Push');}finally{lock.current=false;if(live.current)setBusy(false);}}
 const hint=permissionHint();
 if(onboarding){
  let skipped=false;try{skipped=sessionStorage.getItem('evora-push-later:'+username)==='1';}catch{}
  const show=manualOpen||(!active&&checked&&!dismissed&&!skipped);
  return <>
   <button type="button" className="evora-push-toggle" data-active={active} data-permission-ignore="true" aria-expanded={show} aria-label={active?'Windows bildirimleri aktif; cihaz ayarlarını aç':'Windows bildirimlerini aç'} title={active?'Windows bildirimleri aktif':'Windows bildirimlerini etkinleştir'} onClick={()=>{if(show){if(!busy)close();}else{setManualOpen(true);if(!busy)void refresh();}}}>
    {active?<CheckCircle2 size={17}/>:<Bell size={17}/>}<span>{active?'Bildirimler aktif':'Bildirimleri aç'}</span>
   </button>
   {show&&createPortal(<aside className="ev77-push-prompt" role="dialog" aria-label="EVORA bildirim ayarları" data-permission-scope="global">
    <span className="ev77-push-icon">{active?<CheckCircle2 size={30}/>:<Bell size={30}/>}</span>
    <h2>{active?'Bildirimler bu cihazda aktif':'EVORA bildirimlerini etkinleştir'}</h2>
    <p>{active?'Bu cihaz hesabınıza kayıtlı. Bildirim gönderimi sunucu tarafından yapılır.':'Yönetici mesajları, hedefler ve günlük bildirimler Windows bildirim merkezine gelsin.'}</p>
    <ul>{['Kişiye özel yönetici mesajları','Günlük hedef ve motivasyon','EVORA sekmesi kapalıyken bildirim'].map(t=><li key={t}><CheckCircle2 size={17}/>{t}</li>)}</ul>
    <p className="ev77-push-note">Yalnızca kişisel cihazınızda etkinleştirin. Ortak cihazlarda kullanmayın.</p>
    {hint&&<p role="alert" className="ev77-push-warning">{hint}</p>}
    {status&&<p role="status">{status}</p>}
    {active?<button type="button" className="ev77-push-primary" disabled={busy} onClick={()=>change(false)}>{busy?'İşlem yapılıyor…':'Bu cihazda bildirimleri kapat'}</button>:<button type="button" className="ev77-push-primary" disabled={busy||!!hint} onClick={()=>change(true)}>{busy?'Cihaz bağlanıyor…':'Bildirimleri etkinleştir'}</button>}
    <button type="button" className="ev77-push-later" disabled={busy} onClick={()=>{void refresh();}}>Durumu yenile</button>
    <button type="button" className="ev77-push-later" disabled={busy} onClick={close}>{active?'Kapat':'Daha sonra'}</button>
   </aside>,document.body)}
  </>;
 }
 return <div className="ev51-sync"><h3>🔔 EVORA Push · Cihaz aboneliği <small className={active?'ev53-connected':''}>{active?'Abonelik aktif':checked?'Abonelik yok':'Kontrol gerekli'}</small></h3><p>Yalnızca kişisel cihazında etkinleştir. Ortak cihazda kullanma; hesap değiştirirken aboneliği kapat.</p><p>Otomatik bildirim saatleri ve türleri yönetici tarafından belirlenir.</p><label><input type="checkbox" checked={detail} onChange={e=>{setDetail(e.target.checked);evoraToast('info','Tercihi kaydetmek için cihaz iznini güncelleyin.','EVORA Push');}} disabled={busy}/> Kilit ekranında işlem sayılarımı göstermeye izin ver</label><div className="ev51-actions"><button type="button" disabled={busy||!!hint} onClick={()=>change(true)}>{active?'Cihaz iznini güncelle':'Bu cihazda etkinleştir'}</button><button type="button" disabled={busy||!!hint} onClick={()=>change(true,true)}>Bildirim bağlantısını onar</button><button type="button" disabled={busy} onClick={()=>change(false)}>Bu cihazı kaldır</button><button type="button" disabled={busy} onClick={()=>{void refresh();evoraToast('info','Cihaz durumu kontrol ediliyor.','EVORA Push');}}>Durumu yenile</button></div>{hint&&<p role="alert">{hint}</p>}{status&&<p role="status">{status}</p>}{active&&<p>Bu cihaz kayıtlı. Gönderim için worker çalışmalı; abonelik tek başına teslimatı doğrulamaz.</p>}</div>;
}
