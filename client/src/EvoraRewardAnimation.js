import React,{useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import {motion,AnimatePresence,useReducedMotion} from 'framer-motion';
import {Zap,CheckCircle2} from 'lucide-react';
import './evora-reward-animation.css';

// Yalnızca görsel katman: hiçbir yere XP/Coin yazmaz.
let owner=null,queue=[],idle=[],sequence=0;
const listeners=new Set();
const emit=next=>{queue=next;listeners.forEach(f=>f());if(!queue.length)setTimeout(flushIdle,250);};
const flushIdle=()=>{if(!queue.length)idle.splice(0).forEach(f=>f());};
const subscribe=f=>{listeners.add(f);return()=>listeners.delete(f);};
const getQueue=()=>queue;
const storeKey=()=>'evora.reward.anim:'+encodeURIComponent(owner);
const memory=new Set();
function firstTime(id){
 const full=owner+'|'+id;if(memory.has(full))return false;memory.add(full);if(memory.size>1200)memory.delete(memory.values().next().value);
 try{const seen=JSON.parse(localStorage.getItem(storeKey()))||[];if(seen.includes(id))return false;localStorage.setItem(storeKey(),JSON.stringify([...seen,id].slice(-300)));}catch{}
 return true;
}
const amount=n=>Number.isSafeInteger(n)&&n>0?n:0;

/** Ortak tetikleyici. Yalnızca sunucunun doğruladığı sonuçla çağırın.
 *  id: işlemin kalıcı kimliği (mükerrer engeli), ref: XP ve Coin'i aynı kartta birleştirir. */
export function triggerReward({verified,id,ref=id,kind='other',title='İşlem tamamlandı',xp=0,coin=0}={}){
 if(!owner||verified!==true||!id)return false;
 const add={};
 if(amount(xp)&&firstTime('x:'+id))add.xp=xp;
 if(amount(coin)&&firstTime('c:'+id))add.coin=coin;
 if(!add.xp&&!add.coin)return false;
 const fits=c=>Object.keys(add).every(k=>!c[k])&&c.ref===ref;
 const match=queue.find(fits);
 if(match)emit(queue.map(c=>c===match?{...c,...add}:c));
 else emit([...queue,{key:++sequence,ref,kind,title,at:Date.now(),done:{},...add}]);
 return true;
}
export function rewardFromReceipt(r){
 if(!r||r.replayed||!r.coin)return;
 const doc=!!r.document_id;if(!doc&&!r.cargo_id)return;const id=doc?'evrak-v69:'+r.document_id:'cargo-v64:'+r.cargo_id;
 triggerReward({verified:true,id,kind:doc?'document':'cargo',title:doc?'Evrak kaydı':'Kargo kaydı',coin:r.coin});
}
// XP: yalnızca iki doğrulanmış işlem günlüğü anlık görüntüsü arasındaki fark.
export function rewardFromSnapshot(old,next){
 if(!old||!next)return;
 let left=next.xp-old.xp;
 const known=new Set(old.activity.map(r=>r.id));
 next.activity.filter(r=>r.created&&!known.has(r.id)&&Date.now()-Date.parse(r.at)<300000).forEach(r=>{
  const xp=Math.min(amount(r.xp??10),left);if(xp<=0)return;left-=xp;
  const doc=r.entityType==='evraklar',cargo=r.entityType==='kargo_bilgileri';
  const ref=doc&&r.entityId?'evrak-v69:'+r.entityId:cargo&&r.entityId?'cargo-v64:'+r.entityId:r.coinReference||'log:'+r.id;
  triggerReward({verified:true,id:'log:'+r.id,ref,kind:doc?'document':cargo?'cargo':'other',title:r.action,xp});
 });
}
export function whenRewardIdle(fn){if(queue.length)idle.push(fn);else fn();}
function arrive(key,channel){emit(queue.map(c=>c.key===key?{...c,done:{...c.done,[channel]:true}}:c));}

// Parçacık varana kadar eski değeri tutar.
function useHeld(channel,value){
 const q=useSyncExternalStore(subscribe,getQueue);
 const held=q.some(c=>c[channel]&&!c.done[channel]);
 const [shown,setShown]=useState(value);
 useEffect(()=>{if(!held)setShown(value);},[value,held]);
 return shown;
}
export function RewardCounter({channel,value}){
 const shown=useHeld(channel,value),reduced=useReducedMotion();
 const [display,setDisplay]=useState(shown),current=useRef(shown);
 useEffect(()=>{
  if(!Number.isFinite(shown)||!Number.isFinite(current.current)||reduced){current.current=shown;setDisplay(shown);return;}
  const from=current.current;if(from===shown)return;
  let frame,start;
  const tick=now=>{if(start===undefined)start=now;const t=Math.min(1,(now-start)/750);current.current=Math.round(from+(shown-from)*(1-Math.pow(1-t,3)));setDisplay(current.current);if(t<1)frame=requestAnimationFrame(tick);};
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[shown,reduced]);
 return Number.isFinite(display)?<>{display.toLocaleString('tr-TR')}</>:<>—</>;
}
export function RewardTrack({xp,showLabel=false}){
 const shown=useHeld('xp',xp),previous=useRef(shown);
 const [bar,setBar]=useState({w:shown%100,snap:false});
 useEffect(()=>{
  const up=Math.floor(shown/100)>Math.floor(previous.current/100);previous.current=shown;
  if(!up){setBar({w:shown%100,snap:false});return;}
  setBar({w:100,snap:false});
  const a=setTimeout(()=>setBar({w:0,snap:true}),950),b=setTimeout(()=>setBar({w:shown%100,snap:false}),1010);
  return()=>{clearTimeout(a);clearTimeout(b);};
 },[shown]);
 const track=<span className="evra-track" role="progressbar" aria-label="Sonraki seviye" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Number.isFinite(shown)?shown%100:0}><i style={{width:bar.w+'%',transition:bar.snap?'none':undefined}}/></span>;
 return showLabel?<span className="evra-progress-labeled">{track}<span className="evra-progress-text">{Number.isFinite(shown)?`${shown%100}/100`:'—'}</span></span>:track;
}

const isVisible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&r.bottom>0&&r.top<window.innerHeight&&r.right>0&&r.left<window.innerWidth&&s.display!=='none'&&s.visibility!=='hidden'&&s.opacity!=='0';};
const visibleTarget=name=>[...document.querySelectorAll(`.ev113-profile [data-reward-target="${name}"], [data-reward-target="${name}"]`)].sort((a,b)=>Number(!!b.closest('.ev113-profile'))-Number(!!a.closest('.ev113-profile'))).find(isVisible);
const center=el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};};
function Glyph({channel}){return channel==='coin'?<span className="evra-coin"><b>E</b></span>:<span className="evra-bolt"><Zap size={13} fill="currentColor"/></span>;}

function Flight({id,channel,source}){
 const reduced=useReducedMotion(),[path,setPath]=useState(null);
 useEffect(()=>{
  let done;
  const launch=setTimeout(()=>{
   const target=visibleTarget(channel)||visibleTarget('profile');
   if(reduced||!target||!source.current||document.visibilityState==='hidden'){arrive(id,channel);return;}
   setPath({from:center(source.current),to:center(target)});
   done=setTimeout(()=>{
    target.classList.remove('evra-hit-xp','evra-hit-coin');void target.offsetWidth;
    target.classList.add('evra-hit-'+channel);
    setTimeout(()=>target.classList.remove('evra-hit-'+channel),900);
    arrive(id,channel);
   },1150);
  },500);
  return()=>{clearTimeout(launch);clearTimeout(done);};
 },[id,channel,reduced,source]);
 if(!path)return null;
 const {from,to}=path,count=window.innerWidth<600?5:10;
 return Array.from({length:count},(_,i)=>{
  const angle=i*2.4,spread=23+(i%4)*12,arc=(channel==='xp'?-1:1)*(45+(i%4)*15);
  return <motion.span key={i} className={'evra-particle ev113-flight ev113-flight-'+channel} initial={{x:from.x,y:from.y,scale:.35,opacity:0}}
   animate={{x:[from.x,from.x+Math.cos(angle)*spread,(from.x+to.x)/2+arc,to.x],y:[from.y,from.y+Math.sin(angle)*spread-22,(from.y+to.y)/2-45,to.y],scale:[.35,1.1,.8,.45],opacity:[0,1,1,0]}}
   transition={{duration:.94,delay:i*.019,times:[0,.19,.59,1],ease:[.25,.6,.35,1]}}><Glyph channel={channel}/></motion.span>;
 });
}

function Card({card,waiting}){
 const xpSource=useRef(null),coinSource=useRef(null);
 const sources={xp:xpSource,coin:coinSource},channels=['xp','coin'].filter(c=>card[c]);
 const complete=channels.every(c=>card.done[c]);
 useEffect(()=>{
  if(!complete)return;
  // Tek kanal geldiyse diğerinin doğrulanması için kısa süre bekle.
  const t=setTimeout(()=>emit(queue.filter(c=>c.key!==card.key)),waiting?800:channels.length<2?3000:1800);
  return()=>clearTimeout(t);
 },[complete,card,waiting,channels.length]);
 return <>
  <motion.div className="evra-card" role="status" aria-live="polite" initial={{opacity:0,x:48,scale:.95}} animate={{opacity:1,x:0,scale:1}} exit={{opacity:0,x:32,transition:{duration:.2}}} transition={{type:'spring',stiffness:320,damping:28}}>
   <div className="evra-head"><CheckCircle2 size={18}/><div><strong>{card.title}</strong><small>{waiting?`Sırada ${waiting} ödül daha`:'Ödül hesabına işlendi'}</small></div></div>
   <div className="evra-values">{channels.map(c=><div key={c} className={'evra-value evra-'+c}><span ref={sources[c]}><Glyph channel={c}/></span><b>+{card[c].toLocaleString('tr-TR')}</b><em>{c==='xp'?'XP':'EVORA Coin'}</em></div>)}</div>
  </motion.div>
  {channels.filter(c=>!card.done[c]).map(c=><Flight key={c} id={card.key} channel={c} source={sources[c]}/>)}
 </>;
}

export function RewardAnimationProvider({owner:user,children=null}){
 const q=useSyncExternalStore(subscribe,getQueue),[blocked,setBlocked]=useState(false);
 useEffect(()=>{owner=user;return()=>{owner=null;idle=[];emit([]);};},[user]);
 const pending=q.length>0;
 useEffect(()=>{
  if(!pending)return;
  const check=()=>setBlocked([...document.querySelectorAll('.evora-loading--overlay,.evora-celebration,.ev60-celebration-layer')].some(isVisible));
  check();const t=setInterval(check,250);return()=>clearInterval(t);
 },[pending]);
 const card=blocked?null:q[0];
 return <>{children}{createPortal(<div className="evra-layer" data-permission-ignore="true"><AnimatePresence mode="wait">{card&&<Card key={card.key} card={card} waiting={q.length-1}/>}</AnimatePresence></div>,document.body)}</>;
}
