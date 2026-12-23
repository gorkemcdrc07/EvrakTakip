import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import CountUp from 'react-countup';
import './evora-launch-gift.css';
const table='evora_launch_v10_seen';
export default function EvoraLaunchGift({cloud,refreshWallet}){
 const [gift,setGift]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const dialog=useRef(null),refresh=useRef(refreshWallet),session=useRef(cloud),done=useRef(false),saving=useRef(false);
 refresh.current=refreshWallet;session.current=cloud;
 useEffect(()=>{
  setGift(null);setError('');setBusy(false);done.current=false;saving.current=false;
  if(!cloud)return undefined;
  let alive=true,checking=false;
  const check=async()=>{if(!alive||checking||done.current||saving.current||document.hidden)return;checking=true;
   try{const uid=await cloud.verify(cloud.client);const seen=await cloud.client.from(table).select('user_id').eq('user_id',uid).maybeSingle();if(seen.error)throw seen.error;
    if(!alive)return;if(seen.data){done.current=true;setGift(null);return;}
    const credit=await cloud.client.from('evora_coin_credits_v55').select('amount').eq('user_id',uid).eq('reference','evora-launch-v10:'+uid).maybeSingle();if(credit.error)throw credit.error;
    if(alive&&credit.data?.amount===500){setGift(old=>old?.uid===uid?old:{uid,cloud});}
   }catch(e){console.warn('EVORA launch gift check:',e?.code||e?.message);}finally{checking=false;}
  };
  void check();const timer=setInterval(check,10000);window.addEventListener('focus',check);document.addEventListener('visibilitychange',check);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check);};
 },[cloud]);
 const current=gift?.cloud===cloud?gift:null;
 useEffect(()=>{if(!current)return undefined;const node=dialog.current;if(!node)return undefined;let previous=null;const open=()=>{if(node.open||document.hidden||document.querySelector('dialog[open]'))return;previous=document.activeElement;try{node.showModal();void refresh.current?.();}catch(e){console.warn('EVORA gift dialog:',e.message);}};open();const timer=setInterval(open,750);return()=>{clearInterval(timer);if(node.open)node.close();if(previous?.isConnected)previous.focus();};},[current]);
 async function acknowledge(){if(!current||saving.current)return;saving.current=true;setBusy(true);setError('');try{const uid=await cloud.verify(cloud.client);if(uid!==current.uid||session.current!==cloud)throw Error('Oturum değişti.');const r=await cloud.client.from(table).insert({user_id:uid});if(r.error&&r.error.code!=='23505')throw r.error;if(session.current===cloud){done.current=true;setGift(null);void refresh.current?.();}}catch(e){if(session.current===cloud)setError('Onay kaydedilemedi. Lütfen tekrar deneyin.');}finally{if(session.current===cloud){saving.current=false;setBusy(false);}}}
 if(!current)return null;
 return createPortal(<dialog ref={dialog} className="evlaunch-dialog" aria-labelledby="evlaunch-title" onCancel={e=>{e.preventDefault();}} data-permission-scope="global" data-permission-ignore="true"><div className="evlaunch-sparks" aria-hidden="true">{Array.from({length:18},(_,i)=><i key={i} style={{'--x':`${(i*37)%100}%`,'--delay':`${i*0.11}s`,'--angle':`${i*47}deg`}}/>)}</div><small className="evlaunch-kicker">EVORA · AÇILIŞA ÖZEL</small><img className="evlaunch-chest" src={`${process.env.PUBLIC_URL||''}/evora-launch/gift-chest.webp`} alt=""/><h2 id="evlaunch-title">Sana bir hediyemiz var!</h2><div className="evlaunch-amount"><img src={`${process.env.PUBLIC_URL||''}/evora-launch/gift-coin.webp`} alt=""/><span>+<CountUp end={500} duration={1.2}/> EC</span></div><p>{localStorage.getItem('ad')||'Değerli çalışma arkadaşımız'}, EVORA'nın yeni dünyasına hoş geldin! Emeğin ve katkıların için teşekkür ederiz.</p><div className="evlaunch-ok">✓ 500 EC hediyen cüzdanına eklendi.</div>{error&&<p role="alert">{error}</p>}<button type="button" autoFocus disabled={busy} onClick={acknowledge}>{busy?'Kaydediliyor…':'Harika!'}</button></dialog>,document.body);
}
