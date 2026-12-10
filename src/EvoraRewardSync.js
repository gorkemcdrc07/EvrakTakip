import React,{useEffect,useRef,useState} from 'react';
import {unifiedClient,verifyUnified} from './EvoraUnifiedAuth';
import {Cloud,Lock,Download,Upload} from 'lucide-react';
import EvoraPush from './EvoraPush';
import EvoraNotificationAdmin from './EvoraNotificationAdmin';
import EvoraAccountAdmin from './EvoraAccountAdmin';
import {evoraToast} from './EvoraFeedback';
import {syncPrefs} from './EvoraSyncModel.mjs';

export default function EvoraRewardSync({username,admin=false,prefs,updatePrefs}){
 const [linked,setLinked]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const client=useRef(unifiedClient),alive=useRef(true),running=useRef(false),userRef=useRef(username);userRef.current=username;
 useEffect(()=>{alive.current=true;let active=true;verifyUnified(unifiedClient,username).then(()=>{if(active)setLinked(true);}).catch(()=>{if(active)setMessage('Güvenli oturum doğrulanamadı. Yeniden giriş yapın.');});return()=>{alive.current=false;active=false;};},[username]);
 const current=()=>alive.current&&userRef.current===username;
 const verified=async c=>(await verifyUnified(c,username)).uid;
 const run=async fn=>{if(running.current)return;running.current=true;setBusy(true);setMessage('');try{await fn()}catch(e){if(current()){setMessage(e?.message||'İşlem tamamlanamadı.');evoraToast('error',e?.message||'İşlem tamamlanamadı.','Bulut senkronizasyonu');}}finally{running.current=false;if(current())setBusy(false);}};
 const sync=mode=>run(async()=>{const c=client.current;if(!c||!linked)throw Error('Önce hesabınızı doğrulayın.');let uid;try{uid=await verified(c);}catch(e){if(current()){setLinked(false);}throw e;}if(!current())return;
  if(mode==='save'){const r=await c.from('evora_reward_preferences_v51').upsert({user_id:uid,...syncPrefs({...prefs,greeting:true,motivation:true,summary:true})},{onConflict:'user_id'});if(r.error)throw Error('Buluta kaydetme başarısız.');if(current()){setMessage('Tercihler buluta kaydedildi.');evoraToast('success','Tema ve efekt tercihleri kaydedildi.','Bulut kaydı');}}
  else{const r=await c.from('evora_reward_preferences_v51').select('theme,effect,greeting,motivation,summary').eq('user_id',uid).maybeSingle();if(r.error)throw Error('Bulut tercihleri alınamadı.');if(!current())return;if(!r.data){setMessage('Henüz bulut kaydı yok. Önce bu cihazdaki tercihleri kaydedin.');return;}updatePrefs(syncPrefs({...r.data,greeting:true,motivation:true,summary:true}));setMessage('Bulut tercihleri bu cihaza uygulandı.');evoraToast('success','Kişisel tercihler getirildi.','Bulut senkronizasyonu');}
 });
 return <section className="ev50-panel ev51-sync"><h3><span><Cloud size={19}/> Güvenli bulut tercihleri</span><small>{linked?'Girişte doğrulandı':'Oturum kontrolü'}</small></h3><p>Coin, görevler ve bildirimler giriş hesabınla otomatik bağlanır. İkinci şifre gerekmez.</p><div className="ev51-account"><Lock size={15}/> EVORA hesabı: <strong>{username||'—'}</strong></div>{linked&&<div className="ev51-actions"><button type="button" disabled={busy} onClick={()=>sync('save')}><Upload size={16}/> Bu cihazı buluta kaydet</button><button type="button" disabled={busy} onClick={()=>sync('load')}><Download size={16}/> Buluttan getir</button></div>}{linked&&client.current&&<EvoraPush client={client.current} verify={verified}/>}{linked&&client.current&&admin&&<EvoraAccountAdmin client={client.current} verify={verified}/>} {linked&&client.current&&admin&&<EvoraNotificationAdmin client={client.current} verify={verified}/>} {message&&<p role="status" className="ev51-status">{message}</p>}<p>Masaüstü bildirim izni cihazınıza özgüdür. Güvenli oturumu kapatmak için EVORA'dan çıkış yapın.</p></section>;
}
