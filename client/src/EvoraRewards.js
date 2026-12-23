import './evora-career-game.css';
import './evora-profile-v113.css';
import './evora-navbar-v114.css';
import EvoraLaunchGift from './EvoraLaunchGift';
import {RewardAnimationProvider,RewardCounter,RewardTrack,rewardFromReceipt,rewardFromSnapshot,triggerReward,whenRewardIdle} from './EvoraRewardAnimation';
import {unifiedClient,verifyUnified} from './EvoraUnifiedAuth';
import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {V9Icon,V9Medal,V9Navigation,V9Subnav,V9Overview} from './EvoraV9UI';
import './evora-v9.css';
import {V10Frame,V10Product,V10Theme} from './EvoraV10Art';
import {V102Showcase,V102Preview,V102PreviewButton,V102ProfileMenu} from './EvoraV102UI';
import {CoinArt,WalletNumber,EffectMark,SolarGlyph} from './EvoraV91Art';
import {useNavigate,useLocation} from 'react-router-dom';
import {Award,ChevronRight,Flame,ShieldCheck,Trophy,Zap,RefreshCw,Bell,Palette,Activity,Lock,ShoppingBag,ArrowLeft,Target,Clock} from 'lucide-react';
import {supabase} from './supabaseClient';
import {usePermissions} from './permissions/PermissionContext';
import {ALL_SCREENS,ROLE_LABELS} from './permissions/permissionCatalog';
import {evoraToast,evoraCelebrate,clearEvoraCelebrations} from './EvoraFeedback';
import {actionsFor,periods,startISO,makeStats,badges,validItem,ITEMS,DEFAULT_PREF} from './EvoraRewardModel.mjs';
import EvoraRewardSync from './EvoraRewardSync';
import {addOperationStats,OPERATION_LABELS} from './EvoraOperationRewardModelV130.mjs';
import {DOCUMENT_REWARD_FILTER} from './EvoraDocumentRewardV1284.mjs';

import AvatarStudio,{AvatarArt} from './EvoraAvatars';
import {avatarFor} from './EvoraAvatarModel.mjs';
import {milestones} from './EvoraMilestoneModel.mjs';
import {goalLimits} from './EvoraMissionModel.mjs';
import {fetchGoalPlan,goalSourceText} from './EvoraGoalModel.mjs';

import {RankPage,RankTitle} from './EvoraRanks';
import {MissionPage,MissionAdmin,useAssignedMissions} from './EvoraMissions';
import {SHOP,wallet,shopChoice} from './EvoraShopModel.mjs';
import {validateWallet,walletError} from './EvoraWalletModel.mjs';
import {cargoReceipt,documentReceipt,coinCargoError} from './EvoraCoinEarnModel.mjs';
import {careerEnabled} from './EvoraCareerScope.mjs';
import './evora-rewards.css';
import {CHARMS,chestState,chestOffers,claimChest,equipCharm} from './EvoraChestModel.mjs';
import {CharmArt} from './EvoraChestArt';
import './evora-chests.css';
import './evora-premium-v65.css';
import './evora-premium-themes.css';
const EvoraPersonnel=React.lazy(()=>import('./EvoraPersonnel'));
const GoalAdmin=React.lazy(()=>import('./EvoraGoalAdmin'));
const EvoraChests=React.lazy(()=>import('./EvoraChests'));
const EvoraJourney=React.lazy(()=>import('./EvoraJourney'));
export {REWARD_ACTIONS,calculateRewards,turkeyDay} from './EvoraRewardModel.mjs';
const keyFor=u=>'evora.reward.v50:'+encodeURIComponent(u);
const read=(k,def)=>{try{return JSON.parse(localStorage.getItem(k))??def}catch{return def}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const fmt=n=>Number(n||0).toLocaleString('tr-TR');
const short=d=>d.slice(8,10)+'.'+d.slice(5,7);
const titles={evrak_takip:'Evrak Operasyonları',tahakkuk_takip:'Tahakkuk Operasyonları',kargo_takip:'Kargo Operasyonları',admin:'Sistem Yöneticisi',user:'EVORA'};
const RewardContext=createContext({stats:null,loading:true,error:null});
export const useRewards=()=>useContext(RewardContext);
async function loadStats(username,role,cloud){
 const now=new Date(),p=periods(now),actions=actionsFor(role),end=now.toISOString();
 const totalPromise=actions.length?supabase.from('app_audit_logs').select('id',{head:true,count:'exact'}).eq('username',username).in('action',actions).lte('created_at',end):Promise.resolve({count:0});
 const targetCountPromise=actions.includes('Hedef Kargo kaydı ekledi')?supabase.from('app_audit_logs').select('id',{head:true,count:'exact'}).eq('username',username).eq('action','Hedef Kargo kaydı ekledi').contains('metadata',{evora_operation_v130:true}).lte('created_at',end):Promise.resolve({count:0});
 const rows=[];let offset=0,expected=null;const limit=500;
 while(true){const result=await supabase.from('app_audit_logs').select('id,action,entity_type,entity_id,metadata,new_data,screen_path,created_at',{count:'exact'}).eq('username',username).gte('created_at',startISO(p.oldest)).lte('created_at',end).order('created_at',{ascending:true}).order('id',{ascending:true}).range(offset,offset+limit-1);
  if(result.error||!Array.isArray(result.data)||!Number.isFinite(result.count))throw Error('İşlem geçmişi alınamadı.');if(expected===null)expected=result.count;if(expected!==result.count)throw Error('Geçmiş değişti, yeniden deneyin.');if(expected>30000)throw Error('35 günlük geçmiş sorgu sınırını aşıyor. Sunucu taraflı özet gerekli.');rows.push(...result.data);offset+=result.data.length;if(offset>=expected)break;if(!result.data.length)throw Error('İşlem geçmişi eksik döndü.');}
 // Fetch versioned document rewards across the entire lifetime, not just the visible 35 days.
 const versioned=[];
 if(actions.includes('Evrak kaydı ekledi'))for(const field of ['metadata','new_data']){
  let offset=0,expected=null;
  while(true){
   const result=await supabase.from('app_audit_logs').select('id,entity_id,entity_type,action,metadata,new_data,created_at',{count:'exact'}).eq('username',username).eq('action','Evrak kaydı ekledi').eq('entity_type','evraklar').contains(field,DOCUMENT_REWARD_FILTER).lte('created_at',end).order('created_at',{ascending:true}).order('id',{ascending:true}).range(offset,offset+limit-1);
   if(result.error||!Array.isArray(result.data)||!Number.isFinite(result.count))throw Error('Evrak XP geçmişi alınamadı.');
   if(expected===null)expected=result.count;if(expected!==result.count)throw Error('Geçmiş değişti, yeniden deneyin.');
   versioned.push(...result.data);offset+=result.data.length;
   if(offset>=expected)break;if(!result.data.length)throw Error('Evrak XP geçmişi eksik döndü.');
  }
 }
 const all=await totalPromise;if(all.error||!Number.isFinite(all.count))throw Error('XP geçmişi alınamadı.');const targetCount=await targetCountPromise;if(targetCount.error||!Number.isFinite(targetCount.count))throw Error('Hedef kargo XP geçmişi alınamadı.');
 let stats = makeStats(rows,all.count,role,now,[...new Map(versioned.map(r=>[String(r.id),r])).values()].sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||Number(a.id)-Number(b.id)),targetCount.count);
 if(cloud){await cloud.verify(cloud.client);const op=await cloud.client.rpc('evora_operation_snapshot_v130');if(op.error)throw Error('Yeni işlem XP geçmişi alınamadı: '+op.error.message);stats=addOperationStats(stats,op.data);}
const bonusXp = ['ozge','ozge.bastirmaci'].includes(String(username).trim().toLowerCase()) ? 2860 : 0;
const xp = stats.xp + bonusXp;

return {
    ...stats,
    bonusXp,
    xp,
    level: 1 + Math.floor(xp / 100),
    progress: xp % 100
};
}
export function RewardProvider({children}){
 const {username,access,loading:permissionLoading}=usePermissions(),role=access?.role||'user',key=keyFor(username||'');
 const enabled=!permissionLoading&&access?.active!==false&&careerEnabled(role,username);
 const [state,setState]=useState({key:'',stats:null,error:null,loading:true});
 const [prefState,setPrefState]=useState(()=>({key,prefs:{...DEFAULT_PREF,...read(key, {})}}));
 const prefs=prefState.key===key?prefState.prefs:DEFAULT_PREF;
 const [ownedState,setOwnedState]=useState(()=>({key,ids:read(key+':shop',[])}));
 const legacyOwned=ownedState.key===key?wallet(0,ownedState.ids).owned:[];
 const [connection,setConnection]=useState(null),[cloudState,setCloudState]=useState(null),[cloudError,setCloudError]=useState('');
 const [cached,setCached]=useState({key:'',ids:[]});
 useEffect(()=>{setCached({key,ids:read(key+':cloud-owned',[])});},[key]);
 const cloud=enabled&&connection?.key===key?connection:null;
 const cloudWallet=cloud&&cloudState?.connection===cloud?cloudState.wallet:null;
 const owned=[...new Set([...legacyOwned,...(cloudWallet?.owned||(cached.key===key?wallet(0,cached.ids).owned:[]))])];
 const liveConnection=useRef(null);liveConnection.current=cloud;
 const cloudBusy=useRef(false);
 const onCloudConnection=React.useCallback((session)=>{setConnection(session?{key,...session}:null);setCloudState(null);setCloudError('');},[key]);
 useEffect(()=>{if(!enabled||!unifiedClient)return;let active=true;const verify=async c=>(await verifyUnified(c,username)).uid;verify(unifiedClient).then(()=>{if(active)onCloudConnection({client:unifiedClient,verify});}).catch(()=>{if(active)setCloudError('Güvenli oturum doğrulanamadı. Yeniden giriş yapın.');});return()=>{active=false;};},[enabled,username,onCloudConnection]);
 const refreshWallet=React.useCallback(async()=>{if(!cloud)return;try{await cloud.verify(cloud.client);const r=await cloud.client.rpc('evora_coin_snapshot_v55');if(r.error)throw r.error;const w=validateWallet(r.data);if(liveConnection.current!==cloud)return;setCloudState({connection:cloud,wallet:w});setCached({key,ids:w.owned});write(key+':cloud-owned',w.owned);setCloudError('');return w;}catch(e){if(liveConnection.current===cloud){setCloudState(null);setCloudError(walletError(e));}return null;}},[cloud,key]);
 useEffect(()=>{if(cloud)refreshWallet();},[cloud,refreshWallet]);
 const coinPilot=enabled&&['admin','kargo_takip'].includes(role)&&!!cloud;
 const documentCoin=enabled&&['admin','evrak_takip'].includes(role)&&!!cloud;
 const saveCoinOperation=async (allowed,rpc,receiptModel,payload,request)=>{
  const isCargo=rpc==='evora_save_cargo_v69';
  try{
   if(!allowed||!cloud)throw Error('Güvenli yetkili hesabınla yeniden giriş yap.');
   await cloud.verify(cloud.client);
   if(liveConnection.current!==cloud)throw Error('Hesap değişti.');
  }catch(e){
   if(isCargo){const error=Error(e?.message||'Güvenli oturum doğrulanamadı.');error.notDispatched=true;throw error;}
   throw e;
  }
  const r=await cloud.client.rpc(rpc,{p_request:request,p_payload:payload});
  if(r.error){
   const message=String(r.error.message||'');
   const knownFailure=/EVORA_(DUPLICATE_SHIPMENT|DUPLICATE_DOCUMENT|INVALID_CARGO|INVALID_DOCUMENT|ROLE_REQUIRED|ADMIN_REQUIRED)/.test(message);
   const code=String(r.error.code||'');
   const error=Error(coinCargoError(r.error)+(isCargo&&!knownFailure&&code?' (Kod: '+code+')':''));
   error.code=code;error.knownFailure=knownFailure;
   if(isCargo)console.error('EVORA kargo RPC hatası:',{code,message});
   throw error;
  }
  const receipt=receiptModel(r.data);
  if(liveConnection.current===cloud){
   if(isCargo){
    // The saved receipt is final even if animation, a wallet fetch or UI fails.
    try{void Promise.resolve(rewardFromReceipt(receipt)).catch(e=>console.warn('Kargo kaydedildi; ödül animasyonu gösterilemedi.',e?.name));}catch(e){console.warn('Kargo kaydedildi; ödül animasyonu gösterilemedi.',e?.name);}
    try{void Promise.resolve(refreshWallet()).catch(e=>console.warn('Kargo kaydedildi; cüzdan yenilenemedi.',e?.name));}catch(e){console.warn('Kargo kaydedildi; cüzdan yenilenemedi.',e?.name);}
   }else{rewardFromReceipt(receipt);await refreshWallet();}
  }
  return receipt;
 };
 const saveCoinCargo=(payload,request)=>saveCoinOperation(coinPilot,'evora_save_cargo_v69',cargoReceipt,payload,request);
 const saveCoinDocument=(payload,request)=>saveCoinOperation(documentCoin,'evora_save_document_v69',documentReceipt,payload,request);
 const [noticeState,setNoticeState]=useState(()=>({key,rows:read(key+':inbox',[])}));
 const notices=noticeState.key===key&&Array.isArray(noticeState.rows)?noticeState.rows:[];
 const [avatarState,setAvatarState]=useState(()=>({key,id:read(key+':avatar','initials')}));
 useEffect(()=>{const sync=()=>setAvatarState({key,id:read(key+':avatar','initials')});sync();const listener=e=>{if(e.key===key+':avatar')sync()};window.addEventListener('storage',listener);return()=>window.removeEventListener('storage',listener)},[key]);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{if(!enabled||!cloud)return;const receive=e=>{const {owner,receipt:r}=e.detail||{};if(owner!==username||liveConnection.current!==cloud||!r)return;if(r.units>0&&!r.replayed)triggerReward({verified:true,id:'operation-v130:'+r.id,title:OPERATION_LABELS[r.kind],xp:r.xp,coin:r.coin});setRevision(n=>n+1);void refreshWallet();};window.addEventListener('evora:operation-reward-v130',receive);return()=>window.removeEventListener('evora:operation-reward-v130',receive);},[enabled,cloud,username,refreshWallet]);
 const previous=useRef(null),previousScope=useRef(null),activeKey=useRef(key);activeKey.current=key;
 
 useEffect(()=>{if(!enabled)clearEvoraCelebrations(username);return()=>clearEvoraCelebrations(username);},[username,enabled]);
 const stats=enabled&&state.key===key?state.stats:null;
 const premiumAvatar=enabled?shopChoice(prefs.premiumAvatar,'premiumAvatar',owned):null;
 const avatar=premiumAvatar?{...premiumAvatar,level:1,description:'Premium koleksiyon avatarı'}:avatarFor(enabled&&avatarState.key===key?avatarState.id:'initials',stats?.level||1);
 const profileBackground=enabled?shopChoice(prefs.background,'background',owned):null,profileTitle=enabled?shopChoice(prefs.title,'title',owned):null;
 const chooseAvatar=id=>{if(!enabled)return;const next=avatarFor(id,stats?.level||1);if(next.id!==id){evoraToast('warning','Bu avatar henüz açılmadı.','Avatar koleksiyonu');return;}updatePrefs({premiumAvatar:null});write(key+':avatar',id);setAvatarState({key,id});evoraToast('success',next.name+' profilinde etkinleştirildi.','Yeni görünüm');};
 const updatePrefs=changes=>setPrefState(old=>{const next={...(old.key===key?old.prefs:DEFAULT_PREF),...changes};write(key,next);return {key,prefs:next}});
 useEffect(()=>{const sync=()=>{setPrefState({key,prefs:{...DEFAULT_PREF,...read(key,{})}});setOwnedState({key,ids:read(key+':shop',[])});setNoticeState({key,rows:read(key+':inbox',[])})};sync();const listener=e=>{if(e.key===key||e.key===key+':shop'||e.key===key+':inbox')sync()};window.addEventListener('storage',listener);return()=>window.removeEventListener('storage',listener)},[key]);
 const recordNotice=React.useCallback((id,title,body)=>{if(activeKey.current!==key)return;const old=read(key+':inbox',[]),rows=Array.isArray(old)?old:[];if(rows.some(r=>r.id===id))return;const next=[{id,title,body,at:new Date().toISOString(),read:false},...rows].slice(0,100);write(key+':inbox',next);setNoticeState({key,rows:next});return true;},[key]);
 const assigned=useAssignedMissions(cloud,username,stats,recordNotice);
 const markRead=()=>{const rows=notices.map(n=>({...n,read:true}));write(key+':inbox',rows);setNoticeState({key,rows})};
 const buy=async (id,expectedPrice)=>{if(!cloud||!cloudWallet||cloudBusy.current)throw Error('Önce güvenli bulut hesabını doğrula ve cüzdanı yenile.');cloudBusy.current=true;try{await cloud.verify(cloud.client);if(liveConnection.current!==cloud)throw Error('Hesap değişti.');const r=await cloud.client.rpc('evora_coin_buy_v55',{p_item:id,p_expected_price:expectedPrice});if(r.error){await refreshWallet();throw Error(walletError(r.error));}if(liveConnection.current!==cloud)return;const item=SHOP.find(i=>i.id===id);recordNotice('cloud-shop:'+id,'Yeni ödül 🎁',item.name+' bulut koleksiyonuna eklendi.');evoraToast('success',item.name+' bulut koleksiyonuna eklendi.','Ödül satın alındı 🎁');await refreshWallet();}finally{cloudBusy.current=false;}};
 useEffect(()=>{if(!enabled||permissionLoading||!username||access?.active===false)return;let alive=true,busy=false,pending=false,debounce;const scope=key+':'+role;if(previousScope.current!==scope){previous.current=null;previousScope.current=scope;}
  const refresh=async()=>{if(!alive||document.visibilityState==='hidden')return;if(busy){pending=true;return;}busy=true;try{const [snapshot,goalPlan]=await Promise.all([loadStats(username,role,cloud),fetchGoalPlan(cloud,role)]);const s={...snapshot,goalPlan};if(!alive||activeKey.current!==key)return;const old=previous.current;
   if(old&&s.total>old.total&&(old.day===s.day?old.today:0)===0&&s.today>0){if(recordNotice(s.day+':first','İlk kayıt 🌱','Bugünkü ilk kaydını oluşturdun.'))evoraToast('success','Bugünkü ilk kaydını oluşturdun.','İlk kayıt 🌱');}
   const completed=milestones(old,s,role).filter(m=>recordNotice(m.id,m.title,m.body+(m.unlocked.length?' · Açılan ödüller: '+m.unlocked.join(', '):'')));
   rewardFromSnapshot(old,s);if(completed.length)whenRewardIdle(()=>evoraCelebrate({owner:username,milestones:completed,level:s.level,xp:s.xp}));
   previous.current=s;setState({key,stats:s,loading:false,error:null});
  }catch(e){if(alive)setState(old=>({key,stats:old.key===key?old.stats:null,loading:false,error:e.message||'Geçmiş alınamadı.'}));}finally{busy=false;if(pending&&alive){pending=false;refresh();}}};
  const event=()=>{clearTimeout(debounce);debounce=setTimeout(refresh,750)};refresh();const timer=setInterval(refresh,120000);window.addEventListener('evora:audit-saved',event);window.addEventListener('evora:goals-updated',event);window.addEventListener('focus',event);document.addEventListener('visibilitychange',event);return()=>{alive=false;clearInterval(timer);clearTimeout(debounce);window.removeEventListener('evora:audit-saved',event);window.removeEventListener('evora:goals-updated',event);window.removeEventListener('focus',event);document.removeEventListener('visibilitychange',event)};
 },[username,key,role,permissionLoading,access?.active,revision,recordNotice,cloud,enabled]);
 const [chestRevision,setChestRevision]=useState(0);
 useEffect(()=>{const listener=e=>{if(e.key===null||e.key?.startsWith(key+':chest:v67:'))setChestRevision(v=>v+1);};window.addEventListener('storage',listener);return()=>window.removeEventListener('storage',listener);},[key]);
 const chestCollection=React.useMemo(()=>{const empty={claims:[],owned:[],active:null,error:'',revision:chestRevision};try{return enabled?{...chestState(window.localStorage,key),revision:chestRevision}:empty;}catch{return {...empty,error:'Cihaz koleksiyonu kullanılamıyor.'};}},[enabled,key,chestRevision]);
 const chestArgs={stats,role,username,error:state.key!==key||state.error,loading:state.key!==key||state.loading};
 const offers=enabled?chestOffers({...chestArgs,claims:chestCollection.claims}):[];
 const activeCharm=enabled?CHARMS.find(c=>c.id===chestCollection.active):null;
 const openChest=(kind,scope)=>{if(!enabled||activeKey.current!==key)return;try{const {claim,newClaim}=claimChest(window.localStorage,key,chestArgs,kind,scope);setChestRevision(v=>v+1);if(!newClaim){evoraToast('info','Bu dönem sandığını zaten açtın.','Ödül sandıkları');return;}const charm=CHARMS.find(c=>c.id===claim.charm),id='chest:'+kind+':'+scope,title=kind==='weekly'?'Haftalık başarı sandığı açıldı':'Günlük sürpriz sandığı açıldı',body=charm.name+' · Cihaz koleksiyonuna eklendi';recordNotice(id,title,body);evoraCelebrate({owner:username,milestones:[{id,title,body,kind:'chest',chestKind:kind,unlocked:[charm.name]}],level:stats?.level||1,xp:stats?.xp||0});}catch(e){evoraToast('error',e.message||'Sandık açılamadı.','Ödül sandıkları');}};
 const selectCharm=id=>{if(!enabled||activeKey.current!==key)return;try{equipCharm(window.localStorage,key,id);setChestRevision(v=>v+1);evoraToast('success',id?'Rozetin profilinde etkinleştirildi.':'Profil rozeti kaldırıldı.','Rozet koleksiyonu');}catch(e){evoraToast('error',e.message||'Rozet seçilemedi.','Rozet koleksiyonu');}};
 const theme=(enabled&&shopChoice(prefs.theme,'theme',owned))||validItem(enabled?prefs.theme:'classic','theme',stats?.level||1),effect=(enabled&&shopChoice(prefs.effect,'effect',owned))||validItem(enabled?prefs.effect:'none','effect',stats?.level||1);
 useEffect(()=>{const root=document.documentElement;if(enabled)root.dataset.evRewardTheme=theme.id;else delete root.dataset.evRewardTheme;return()=>{delete root.dataset.evRewardTheme}},[theme.id,enabled]);
 return <RewardContext.Provider value={{enabled,chestCollection,offers,openChest,selectCharm,activeCharm,profileBackground,profileTitle,stats,loading:state.key!==key||state.loading,error:state.key===key?state.error:null,prefs,theme,effect,avatar,chooseAvatar,owned,legacyOwned,cloudWallet,cloudError,assigned,historyConnection:cloud,connected:!!cloud,coinPilot,saveCoinCargo,documentCoin,saveCoinDocument,adminConnection:role==='admin'&&username==='admin'?cloud:null,onCloudConnection,refreshWallet,notices,markRead,buy,updatePrefs,refresh:()=>{setRevision(n=>n+1);void refreshWallet();}}}>{children}<EvoraLaunchGift cloud={cloud} refreshWallet={refreshWallet}/><RewardAnimationProvider owner={enabled?username:null}/></RewardContext.Provider>;
}
function Track({value}){return <span className="evreward-track"><i style={{width:`${Math.min(100,Math.max(0,value))}%`}}/></span>}
function Metrics({s}){return <div className="ev50-metrics">{[['Toplam XP',fmt(s.xp),Zap],['Seviye',s.level,Award],['Bugünkü işlem',fmt(s.todayStats.count),Activity],['Bugünkü yeni kayıt',fmt(s.today),Flame]].map(([n,v,Icon])=><section key={n}><Icon size={18}/><small>{n}</small><strong>{v}</strong></section>)}</div>}
function ActivityChart({s,period}){const start=period==='day'?s.day:period==='week'?s.periods.week:s.periods.month;const rows=s.daily.filter(d=>d.day>=start),max=Math.max(1,...rows.map(d=>d.count));return <div className="ev50-chart" aria-label="Günlük işlem grafiği">{rows.map(d=><div key={d.day} title={`${short(d.day)}: ${d.count} işlem, ${d.created} yeni kayıt`}><span>{d.count||''}</span><div className="ev50-bar-track"><i style={{height:`${d.count/max*100}%`}}><b style={{height:`${d.count?d.created/d.count*100:0}%`}}/></i></div><small>{short(d.day)}</small></div>)}</div>}
// V5.6: visual frames reuse the existing effect entitlements. No new purchases or prices.
const FRAME_STYLES={
 fire:{color:'#fb8544',kind:'fire',label:'Alev'},bolt:{color:'#f9d24e',kind:'electric',label:'Enerji'},gem:{color:'#8cecff',kind:'crystal',label:'Elmas'},crown:{color:'#f6c66e',kind:'royal',label:'Taç'},
 inferno:{color:'#ff6b35',kind:'inferno',label:'Efsanevi Alev'},neon:{color:'#a78bfa',kind:'neon',label:'Neon Enerji'},diamond:{color:'#71ecff',kind:'diamond',label:'Elmas Profil'},royal:{color:'#ffce6a',kind:'gold',label:'Altın Taç'},dragon:{color:'#49df9c',kind:'dragon',label:'Ejderha'}
};
const initialsOf=name=>String(name||'EV').trim().split(/\s+/).slice(0,2).map(p=>p[0]||'').join('').toLocaleUpperCase('tr-TR')||'EV';
function FrameDecoration({id}){return <V10Frame id={id}/>;}
function FramePreview({item,name='EV'}){return <span className="ev56-preview" data-frame={item.id} style={{'--frame-color':FRAME_STYLES[item.id]?.color||'#7acbf4'}}><span className="ev56-preview-initials">{initialsOf(name)}</span><FrameDecoration id={item.id}/>{item.id!=='none'&&<span className="ev56-preview-emoji" aria-hidden="true"><EffectMark id={item.id} size={25}/></span>}</span>}
function FrameShowcase({s}){
 const {effect,owned,updatePrefs}=useRewards(),[preview,setPreview]=useState(null);
 const frames=[...ITEMS.filter(i=>i.type==='effect'),...SHOP.filter(i=>i.type==='effect')];
 const shown=frames.find(i=>i.id===preview)||effect;
 const unlocked=shown.level!==undefined?shown.level<=s.level:owned.includes(shown.id),active=effect.id===shown.id;
 const name=localStorage.getItem('ad')||'EV';
 return <section className="ev50-panel ev56-showcase"><div className="ev56-display" style={{'--frame-color':FRAME_STYLES[shown.id]?.color||'#7acbf4'}}><FramePreview item={shown} name={name}/><small>CANLI PROFİL ÖNİZLEMESİ</small></div><div className="ev56-options"><small className="ev54-kicker">PROFİL ATÖLYESİ</small><h3>{shown.name}</h3><p>Çerçeve ve emoji birlikte uygulanır. Dilediğin ödülü satın almadan önce deneyebilirsin.</p><div className="ev56-swatches" role="group" aria-label="Çerçeve önizlemeleri">{frames.map(i=><button type="button" key={i.id} title={i.name} data-premium={i.level===undefined?'true':'false'} aria-label={i.name+' önizle'} aria-pressed={shown.id===i.id} className={shown.id===i.id?'selected':''} style={{'--frame-color':FRAME_STYLES[i.id]?.color||'#7acbf4'}} onClick={()=>setPreview(i.id)}><EffectMark id={i.id}/></button>)}</div><div className="ev56-equip"><span>{active?'Şu an kullanılıyor':unlocked?'Koleksiyonunda hazır':shown.level!==undefined?`Seviye ${shown.level} gerekli`:'Mağazadan edinilebilir'}</span><button type="button" disabled={!unlocked||active} onClick={()=>{updatePrefs({effect:shown.id});evoraToast('success',shown.name+' profilinde etkinleştirildi.','Çerçeve güncellendi')}}>{active?'Kullanılıyor':unlocked?'Profilime uygula':'Kilitli'}</button></div></div></section>
}

function RewardGlyph({kind='xp',className=''}){
 if(kind==='coin')return <CoinArt/>;
 return <span aria-hidden="true" className={'ev54-glyph ev54-'+kind+' '+className}><span className="ev54-glyph-orbit"/><span className="ev54-glyph-face">{kind==='xp'?<V9Icon name="xp" size={28} fallback={Zap}/>:kind==='fire'?<V9Icon name="fire" size={28} fallback={Flame}/>:<V9Icon name="trophy" size={26} fallback={Trophy}/>}</span><i/><b/></span>
}
function LevelRing({s}){return <div className="ev54-level-ring" style={{'--ring':`${s?.progress??0}%`}}><div><small>SEVİYE</small><strong>{s?.level??'—'}</strong></div></div>}
function CareerMetric({label,value,detail,kind}){return <section className={'ev54-metric ev54-metric-'+kind}><RewardGlyph kind={kind}/><div><small>{label}</small><strong key={String(value)}>{value}</strong><p>{detail}</p></div></section>}
function CoinHistory({start,day}){
 const {historyConnection:cloud,cloudWallet}=useRewards();
 const [result,setResult]=useState(null);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  if(!cloud)return;
  let active=true;
  setResult(null);
  (async()=>{
   try{
    const uid=await cloud.verify(cloud.client);
    const r=await cloud.client.from('evora_coin_credits_v55').select('reference,amount,created_at').eq('user_id',uid).gte('created_at',startISO(start)).order('created_at',{ascending:false}).order('reference',{ascending:false}).limit(100);
    if(r.error)throw r.error;
    if(active)setResult({cloud,start,day,revision,wallet:cloudWallet,rows:r.data||[]});
   }catch(e){if(active)setResult({cloud,start,day,revision,wallet:cloudWallet,error:true});}
  })();
  return()=>{active=false;};
 },[cloud,cloudWallet,start,day,revision]);
 const current=result?.cloud===cloud&&result?.start===start&&result?.day===day&&result?.revision===revision&&result?.wallet===cloudWallet?result:null;
 return <section className="ev50-panel"><div className="ev50-row"><h3>Coin geçmişim</h3><button type="button" onClick={()=>setRevision(n=>n+1)}>Yenile</button></div><p>Seçili dönemde cüzdanına işlenen son 100 kredi. Yalnızca doğrulanmış kazanımlar gösterilir.</p>{!cloud?<p>Coin geçmişi için güvenli hesabınla giriş yap.</p>:!current?<p>Coin geçmişi yükleniyor…</p>:current.error?<p role="alert">Coin geçmişi alınamadı. Yeniden dene.</p>:!current.rows.length?<p>Bu dönemde cüzdana işlenen coin yok.</p>:<div className="ev50-tablewrap"><table><thead><tr><th>Tarih / Saat</th><th>Kaynak</th><th>Coin</th><th>Durum</th></tr></thead><tbody>{current.rows.map(r=><tr key={r.reference}><td>{new Date(r.created_at).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'})}</td><td>{r.reference.startsWith('evrak-v69:')?'Evrak kaydı':r.reference.startsWith('cargo-v64:')?'Kargo kaydı':r.reference.startsWith('operation-v130:')?'V130 işlem ödülü':'Diğer kredi'}</td><td className="ev54-gold">+{fmt(r.amount)} EC</td><td className="ev50-positive">Cüzdana işlendi</td></tr>)}</tbody></table></div>}</section>;
}
function operationCoinRef(r){
 if(!r.created)return null;
 if(r.entityType==='evraklar'&&r.entityId)return 'evrak-v69:'+r.entityId;
 if(r.entityType==='kargo_bilgileri'&&typeof r.coinReference==='string'&&/^cargo-v64:[0-9]+$/.test(r.coinReference))return r.coinReference;
 return null;
}
function useOperationCoins(rows){
 const {historyConnection:cloud,cloudWallet}=useRewards();
 const refKey=JSON.stringify([...new Set(rows.map(operationCoinRef).filter(Boolean))].sort());
 const [state,setState]=useState(null);
 useEffect(()=>{
  if(!cloud)return;
  let alive=true;
  (async()=>{
   try{
    const refs=JSON.parse(refKey);
    const uid=await cloud.verify(cloud.client);
    const credits=refs.length?await cloud.client.from('evora_coin_credits_v55').select('reference,amount').eq('user_id',uid).in('reference',refs):{data:[]};
    if(credits.error)throw credits.error;
    if(alive)setState({cloud,wallet:cloudWallet,refKey,amounts:Object.fromEntries((credits.data||[]).map(c=>[c.reference,c.amount]))});
   }catch(e){if(alive)setState({cloud,wallet:cloudWallet,refKey,error:true});}
  })();
  return()=>{alive=false;};
 },[cloud,cloudWallet,refKey]);
 const current=state?.cloud===cloud&&state?.wallet===cloudWallet&&state?.refKey===refKey?state:null;
 return r=>{
  if(r.rewardOperation)return r.coinAward>0?'+'+fmt(r.coinAward)+' EC':'0 EC';
  if(!r.created)return '\u2014';
  const ref=operationCoinRef(r);
  if(!ref)return r.entityType==='kargo_bilgileri'?'Coin ge\u00e7mi\u015fine bak':'\u2014';
  if(!cloud)return 'Hesab\u0131 do\u011frula';
  if(!current)return 'Y\u00fckleniyor\u2026';
  if(current.error)return 'Al\u0131namad\u0131';
  const amount=current.amounts[ref];
  return amount>0?'+'+fmt(amount)+' EC':'0 EC';
 };
}
function Dashboard({s}){
 const {access}=usePermissions(),role=access?.role||'user',[dailyGoal,weeklyGoal,monthlyGoal]=goalLimits(role,s.goalPlan);
 const {cloudWallet}=useRewards(),[period,setPeriod]=useState('week'),[page,setPage]=useState(0);
 const start=period==='day'?s.day:period==='week'?s.periods.week:s.periods.month,summary=period==='day'?s.todayStats:s[period];
 const rows=s.activity.filter(r=>r.day>=start).slice().reverse(),pages=Math.max(1,Math.ceil(rows.length/8)),p=Math.min(page,pages-1),earned=badges(s,role).filter(b=>b.earned),goal=Math.min(100,s.today/dailyGoal*100);
 const coinText=useOperationCoins(rows.slice(p*8,p*8+8));
 return <div className="ev54-dashboard"><div className="ev54-section-heading"><div><small>İLERLEMEN SENİNLE</small><h3>Performans özeti</h3></div><span>Türkiye saati · {short(s.day)}</span></div>
 <div className="ev54-metrics"><CareerMetric kind="xp" label="Toplam deneyim" value={fmt(s.xp)+' XP'} detail={`Bu hafta +${fmt((s.week.xp??s.week.created*10))} XP`}/><CareerMetric kind="coin" label="EVORA Coin" value={cloudWallet?fmt(cloudWallet.balance)+' EC':'— EC'} detail={cloudWallet?'Bulut cüzdanı':'Ayarlar · Hesabı doğrula'}/><CareerMetric kind="fire" label="Kayıt serisi" value={`${s.streak} gün`} detail="Son 35 gün"/><CareerMetric kind="trophy" label="Bugünkü işlemler" value={fmt(s.todayStats.count)} detail={`${fmt(s.today)} başarılı yeni kayıt`}/></div>
 <div className="ev54-split"><section className="ev50-panel ev54-analysis"><div className="ev50-row"><div><small className="ev54-kicker">KİŞİSEL ANALİZ</small><h3>Çalışma ritmin</h3></div><div className="ev50-switch">{[['day','Bugün'],['week','Bu hafta'],['month','Bu ay']].map(([k,n])=><button key={k} className={period===k?'selected':''} onClick={()=>{setPeriod(k);setPage(0)}}>{n}</button>)}</div></div><div className="ev54-chart-summary"><strong>{fmt(summary.count)} <small>işlem</small></strong><span>{fmt(summary.created)} yeni kayıt</span><span>+{fmt((summary.xp??summary.created*10))} XP</span></div><ActivityChart s={s} period={period}/><p className="ev50-legend">● Tüm kayıtlı işlemler <span>● XP kazandıran yeni kayıtlar</span></p></section>
 <section className="ev50-panel ev54-goal"><div className="ev54-kicker">GÜNLÜK HEDEF</div><h3>Her adım bir başarı</h3><p className="ev63-goal-source">{goalSourceText(s.goalPlan)}</p><div className="ev54-goal-ring" style={{'--ring':`${goal}%`}}><div><Trophy size={24}/><strong>{s.today}<small> / {dailyGoal}</small></strong><span>{s.today>=dailyGoal?'Tamamlandı':'Yeni kayıt'}</span></div></div><p>{s.today>=dailyGoal?'Hedefini tamamladın. Emeğine sağlık!':`Hedefine ${dailyGoal-s.today} kayıt kaldı.`}</p><div className="ev60-goal-mini"><div><span>Haftalık hedef</span><b>{s.week.created} / {weeklyGoal}</b><Track value={Math.min(100,s.week.created/weeklyGoal*100)}/></div><div><span>Aylık hedef</span><b>{s.month.created} / {monthlyGoal}</b><Track value={Math.min(100,s.month.created/monthlyGoal*100)}/></div></div><div className="ev54-goal-foot"><span>En iyi gün <b>{s.best}</b></span><span>Bu ay <b>{fmt(s.month.created)}</b></span></div></section></div>
 <section className="ev50-panel ev54-badge-strip"><div><small className="ev54-kicker">KOLEKSİYON</small><h3>Kazandığın başarılar <span>{earned.length} / {badges(s,role).length}</span></h3></div><div>{badges(s,role).map((b,index)=><span key={b.name} className={b.earned?'earned':''} title={b.name+' · '+b.detail}><V9Medal index={index} earned={b.earned} name={b.name}/><small>{b.name}</small>{!b.earned&&<Lock size={12}/>}</span>)}</div></section>
 <CoinHistory start={start} day={s.day}/><div className="ev54-split ev54-bottom"><section className="ev50-panel"><h3>İşlem geçmişim <span>{rows.length} işlem</span></h3><div className="ev50-tablewrap"><table><thead><tr><th>Tarih / Saat</th><th>İşlem</th><th>XP</th><th>Coin</th></tr></thead><tbody>{rows.slice(p*8,p*8+8).map(r=><tr key={r.id}><td>{new Date(r.at).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'})}</td><td>{r.action}</td><td className={(r.xp??0)>0?'ev50-positive':''}>{(r.xp??0)>0?'+'+fmt(r.xp):'—'}</td><td className="ev54-gold">{coinText(r)}</td></tr>)}</tbody></table></div>{!rows.length&&<p>Seçili dönemde işlem kaydı yok.</p>}<div className="ev50-pager"><button disabled={p===0} onClick={()=>setPage(p-1)}>‹ Önceki</button><span>{p+1} / {pages}</span><button disabled={p>=pages-1} onClick={()=>setPage(p+1)}>Sonraki ›</button></div></section><section className="ev50-panel"><h3>Bu ay işlem dağılımı</h3>{s.breakdown.length?s.breakdown.map(([action,n])=><div className="ev50-breakdown" key={action}><span>{action}</span><Track value={100*n/Math.max(1,s.month.count)}/><b>{n}</b></div>):<p>Henüz kayıtlı işlem yok.</p>}</section></div></div>
}
// V5.7: isolated theme preview; applying a theme requires the existing entitlement.
function ThemeStudio({s}){
 const {theme,owned,updatePrefs}=useRewards();
 const themes=[...ITEMS.filter(i=>i.type==='theme'),...SHOP.filter(i=>i.type==='theme')];
 const [preview,setPreview]=useState(null),[mode,setMode]=useState(()=>document.documentElement.classList.contains('dark')?'dark':'light');
 const item=themes.find(i=>i.id===preview)||theme;
 const unlocked=item.level!==undefined?item.level<=s.level:owned.includes(item.id);
 const active=theme.id===item.id;
 return <section className="ev50-panel ev57-studio"><div className="ev57-heading"><div><small className="ev54-kicker">EVORA / GÖRÜNÜM ATÖLYESİ</small><h3>Temanı tasarla</h3><p>Farklı dokular, iki tonlu başlıklar ve nötr çalışma yüzeyleri. Önce dene, sonra uygula.</p></div><div className="ev50-switch" aria-label="Önizleme görünümü">{[['light','Açık'],['dark','Koyu']].map(([k,n])=><button key={k} type="button" aria-pressed={mode===k} className={mode===k?'selected':''} onClick={()=>setMode(k)}>{n}</button>)}</div></div>
 <div className="ev57-grid"><div className="ev57-preview" data-ev57-palette={item.id} data-ev57-mode={mode}><div className="ev57-mock-header"><b>◈ EVORA</b><span>Genel Bakış</span><span>Evrak ve Operasyon</span><span>Kargo</span><i>GÇ</i></div><div className="ev57-mock-main"><div className="ev57-mock-title"><div><small>ÖRNEK ÇALIŞMA ALANI</small><strong>Operasyon merkezi</strong></div><span>+ Yeni kayıt</span></div><div className="ev57-mock-metrics"><div><small>Toplam kayıt</small><b>128</b></div><div><small>Bu hafta</small><b>36</b></div><div><small>Tamamlandı</small><b>%92</b></div></div><div className="ev57-mock-chart" aria-hidden="true">{[32,61,43,83,57,91,68,78,48,92,65,80].map((n,i)=><i key={i} style={{height:n+'%'}}/>)}</div><div className="ev57-mock-table"><div><b>Lokasyon</b><b>Proje</b><b>Durum</b></div>{[['GEBZE','BİM'],['ADANA','ETİ'],['İZMİR','AVANSAS']].map(([l,p])=><div key={l}><span>{l}</span><span>{p}</span><span>Hazır</span></div>)}</div><div className="ev57-mock-toast"><span>✓</span><div><b>İşlem tamamlandı</b><small>Örnek başarı bildirimi</small></div></div></div></div>
 <div className="ev57-controls"><div className="ev57-theme-title"><span>{item.icon}</span><div><small>{item.level!==undefined?'SEVİYE ÖDÜLÜ':'PREMIUM TEMA'}</small><h3>{item.name}</h3></div></div><p>{active?'Bu tema şu anda kullanılıyor.':unlocked?'Koleksiyonunda mevcut.':'Önizleme serbest; kullanmak için ödülü açmalısın.'}</p><div className="ev57-choices">{themes.map(t=>{const has=t.level!==undefined?t.level<=s.level:owned.includes(t.id);return <button type="button" key={t.id} data-ev57-palette={t.id} data-ev57-mode={mode} aria-pressed={item.id===t.id} onClick={()=>setPreview(t.id)}><i/><span><b>{t.name}</b><small>{theme.id===t.id?'Etkin':has?'Koleksiyonunda':t.level!==undefined?'Seviye '+t.level:'Mağaza ödülü'}</small></span>{!has&&<Lock size={14}/>}</button>})}</div><button type="button" className="ev57-apply" disabled={!unlocked||active} onClick={()=>{if(!unlocked||active)return;updatePrefs({theme:item.id});evoraToast('success',item.name+' tüm EVORA çalışma alanına uygulandı.','Tema etkinleştirildi')}}>{active?'Şu anda kullanılıyor':unlocked?'Temayı uygula':item.level!==undefined?'Seviye '+item.level+' gerekli':'Mağazadan ödülü edin'}</button></div></div></section>
}

function Collection({s}){const {access}=usePermissions(),role=access?.role||'user';const {prefs,updatePrefs}=useRewards();return <><section className="ev50-panel"><h3>Başarılar ve rozetler</h3><div className="ev50-collection">{badges(s,role).map((b,index)=><div key={b.name} className={'ev50-item '+(!b.earned?'locked':'')}><V9Medal index={index} earned={b.earned} name={b.name}/><strong>{b.name}</strong><small>{b.detail}</small><small>{b.earned?'Kazanıldı':'Kilitli'}</small></div>)}</div></section>{[['effect','Seviye çerçeveleri'],['theme','Tema koleksiyonu']].map(([type,name])=><section className="ev50-panel" key={type}><h3>{name}</h3><p>Seviye atladıkça ücretsiz açılır; XP harcanmaz.</p><div className="ev50-collection">{ITEMS.filter(i=>i.type===type).map(i=>{const locked=i.level>s.level,selected=prefs[type]===i.id&&!locked;return <button type="button" key={i.id} className={'ev50-item '+(locked?'locked ':'')+(selected?'selected':'')} disabled={locked} onClick={()=>{updatePrefs({[type]:i.id});evoraToast('success',i.name+' etkinleştirildi.','Kişisel görünüm')}} style={i.color?{'--item-color':i.color}:undefined}>{type==='effect'?<FramePreview item={i}/>:<V10Theme id={i.id}/>}{i.color&&<i className="ev50-swatch"/>}<strong>{i.name}</strong><small>{locked?`Seviye ${i.level} gerekli`:selected?'Kullanılıyor':'Etkinleştir'}</small>{locked&&<Lock size={13}/>}</button>})}</div></section>)}</>}
function Settings(){const {username,access}=usePermissions();const {prefs,updatePrefs}=useRewards();const admin=access?.role==='admin';return <><section className="ev50-panel ev58-settings-intro"><div className="ev58-admin-icon"><ShieldCheck size={24}/></div><div><h3>{admin?'Yönetim ve güvenli bağlantı':'Kişisel hesap ve cihaz'}</h3><p>{admin?'Bildirim saatlerini ve kişiye özel mesajları yönet. Güvenli hesabın girişte doğrulanır.':'Otomatik bildirim saatleri yöneticin tarafından belirlenir. Masaüstü bildirimlerini almak için kişisel cihazını bağla. Tarayıcı ve işletim sistemi izinleri cihazına bağlıdır.'}</p></div></section><EvoraRewardSync key={username} username={username} admin={admin} prefs={prefs} updatePrefs={updatePrefs}/></>}
function Shop({s,collection=false,onAppearance}){const {owned,legacyOwned,buy,prefs,updatePrefs,cloudWallet,cloudError,refreshWallet}=useRewards(),w=cloudWallet||{owned:[],earned:0,spent:0,balance:0,prices:{}};const [busy,setBusy]=useState(''),[pending,setPending]=useState(null),[filter,setFilter]=useState('all'),[query,setQuery]=useState(''),[availability,setAvailability]=useState('all'),[preview,setPreview]=useState(null);const items=SHOP.filter(i=>(!collection||owned.includes(i.id))&&(filter==='all'||filter===i.type)&&i.name.toLocaleLowerCase('tr-TR').includes(query.trim().toLocaleLowerCase('tr-TR'))&&(availability==='all'||(availability==='owned'?owned.includes(i.id):!owned.includes(i.id)&&!!cloudWallet&&w.balance>=(w.prices[i.id]??i.price))));async function confirm(){if(!pending||busy)return;setBusy(pending.id);try{await buy(pending.id,pending.price);setPending(null)}catch(e){evoraToast('error',e.message,'Ödül mağazası')}finally{setBusy('')}}return <section className="ev50-panel ev53-shop"><div className="ev50-row"><h3>{collection?'Satın aldıkların':'EVORA Coin mağazası'}</h3><strong className="ev53-coin"><RewardGlyph kind="coin"/> {cloudWallet?fmt(w.balance):'—'} EC</strong></div><p>Doğrulanmış işlem Coin kredileri kullanılır. XP harcanmaz. Yerel eski ödüller korunur; bulut bakiyesine otomatik aktarılmaz.</p><div className="ev55-status"><strong>{cloudWallet?'☁ Bulut cüzdanı doğrulandı':'🔒 Bulut cüzdanı bağlı değil'}</strong><span>{cloudError||(!cloudWallet?'Güvenli oturum kontrol ediliyor. Gerekirse yeniden giriş yap.':'Satın alımlar sunucuda doğrulanır ve cihazlar arasında korunur.')}</span><button type="button" onClick={refreshWallet}>Cüzdanı yenile</button></div>{!collection&&<div className="ev53-wallet"><span>Kazanılan <b>{cloudWallet?fmt(w.earned):'—'} EC</b></span><span>Harcanan <b>{cloudWallet?fmt(w.spent):'—'} EC</b></span><span>Koleksiyon <b>{cloudWallet?w.owned.length:'—'} / {SHOP.length}</b></span></div>}<div className="ev50-switch">{[['all','Tümü'],['effect','Çerçeveler'],['theme','Temalar'],['background','Arka planlar'],['premiumAvatar','Avatarlar'],['title','Unvanlar']].map(([k,n])=><button type="button" key={k} className={filter===k?'selected':''} onClick={()=>setFilter(k)}>{n}</button>)}</div>{collection&&<div className="ev65-reset"><button type="button" className="ev53-button" onClick={()=>{updatePrefs({background:null,title:null,premiumAvatar:null});evoraToast('success','Standart kariyer görünümü etkinleştirildi.','Kişisel görünüm')}}>Standart arka plan, avatar ve unvan</button></div>}{!collection&&<V102Showcase level={s.level} onAppearance={onAppearance} prices={w.prices} onPreview={setPreview}/>}<div className="ev102-search"><input aria-label="Ödül ara" placeholder="Ödül ara…" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Ödül durumu" value={availability} onChange={e=>setAvailability(e.target.value)}><option value="all">Tüm ödüller</option><option value="affordable">Alabileceklerim</option><option value="owned">Sahip olduklarım</option></select></div>{preview&&<V102Preview item={preview} onClose={()=>setPreview(null)}/>}<div className="ev53-shop-grid">{items.map(i=>{const has=owned.includes(i.id),serverOwned=w.owned.includes(i.id),selected=has&&prefs[i.type]===i.id,price=w.prices[i.id]??i.price;return <article key={i.id} className="ev53-product" style={{'--item-color':i.color}}><div className="ev53-art" data-premium-art={i.type} data-premium-bg={i.type==='background'?i.id:undefined}><small>{i.rarity}</small><V10Product item={i}/></div><strong>{i.name}</strong><small>{{theme:'Uygulama teması',effect:'Animasyonlu profil çerçevesi',background:'Hareketli kariyer arka planı',title:'Özel profil unvanı',premiumAvatar:'Premium animasyonlu avatar'}[i.type]}</small><div className="ev50-row"><b className="ev54-gold">{serverOwned?'Bulut koleksiyonu':has?(legacyOwned.includes(i.id)?'Yerel koleksiyon':'Önceki bulut görünümü'):fmt(price)+' EC'}</b><button type="button" disabled={selected||!!busy||(!has&&(!cloudWallet||w.balance<price))} onClick={()=>{if(has){updatePrefs({[i.type]:i.id});evoraToast('success',i.name+' etkinleştirildi.','Kişisel görünüm')}else setPending({...i,price})}}>{selected?'Kullanılıyor':has?'Kullan':!cloudWallet?'Hesabı doğrula':w.balance<price?'Yetersiz EC':'Satın al'}</button></div><V102PreviewButton onClick={()=>setPreview(i)}/>{pending?.id===i.id&&<div className="ev53-confirm"><p>{fmt(pending.price)} EC harcansın mı?</p><button disabled={!!busy} onClick={confirm}>Onayla</button><button disabled={!!busy} onClick={()=>setPending(null)}>Vazgeç</button></div>}</article>})}</div>{!items.length&&<p>Bu kategoride henüz ödülün yok.</p>}</section>}
function Appearance({s}){const {avatar,chooseAvatar}=useRewards(),[mode,setMode]=useState('avatar');return <div className="ev60-appearance"><div className="ev60-appearance-title"><div><small className="ev54-kicker">EVORA / TASARIM ATÖLYESİ</small><h3>Görünümünü kişiselleştir</h3><p>Avatarını, çerçeveni ve çalışma ortamını seç.</p></div><div className="ev50-switch">{[['avatar','Avatarlar'],['frame','Çerçeveler'],['theme','Temalar']].map(([id,label])=><button key={id} type="button" className={mode===id?'selected':''} onClick={()=>setMode(id)}>{label}</button>)}</div></div>{mode==='avatar'?<AvatarStudio avatar={avatar} level={s.level} name={localStorage.getItem('ad')||'EV'} choose={chooseAvatar}/>:mode==='frame'?<FrameShowcase s={s}/>:<ThemeStudio s={s}/>}</div>}
function Inbox(){const {notices,markRead}=useRewards();return <section className="ev50-panel"><div className="ev50-row"><h3>Bildirim geçmişim</h3><button className="ev53-button" onClick={markRead}>Tümünü okundu yap</button></div><p>Bu cihazdaki başarı ve mağaza bildirimleri. Otomatik ve kişiye özel Windows bildirimleri ayrı gönderim servisiyle iletilir.</p>{notices.length?notices.map(n=><div key={n.id} className="ev53-notice"><Bell size={18}/><div><strong>{n.title}</strong><p>{n.body}</p><small>{new Date(n.at).toLocaleString('tr-TR')}</small></div>{!n.read&&<i aria-label="Okunmadı"/>}</div>):<div className="ev60-inbox-empty"><span><Bell size={38}/></span><h3>Şimdilik her şey sakin</h3><p>Yeni başarıların ve mağaza bildirimlerin burada görünecek.</p></div>}</section>}
export function RewardPage({onBack}){const {access}=usePermissions(),{enabled,profileBackground,profileTitle,stats,error,loading,refresh,theme,effect,avatar,notices,cloudWallet,adminConnection,assigned,connected,historyConnection,chestCollection,offers,openChest,selectCharm,activeCharm}=useRewards(),[tab,setTab]=useState('overview');const careerRoute=useLocation();React.useEffect(()=>{const next=careerRoute.state?.evoraCareerTab;if(['overview','appearance','performance'].includes(next))setTab(next);},[careerRoute.key,careerRoute.state]);const name=localStorage.getItem('ad')||'Kullanıcı';const unread=notices.filter(n=>!n.read).length;const tabs=[['overview','Performans',Activity],['missions','Hedeflerim',Target],['ranks','Rütbeler & Rekorlar',Trophy],['journey','Kariyer yolculuğum',Clock],['shop','Ödül mağazası',ShoppingBag],['chests','Ödül sandıklarım',Trophy],['collection','Koleksiyonum',Award],['appearance','Görünüm atölyesi',Palette],['inbox','Bildirimler',Bell],...(access?.role==='admin'?[['personnel','Personel Performansı',Activity],['mission-admin','Görev yönetimi',Target],['goal-admin','Hedef yönetimi',Target]]:[]),['settings',access?.role==='admin'?'Yönetim & Ayarlar':'Hesap & Cihaz',ShieldCheck]];if(!enabled)return null;return <div className="ev50-dialog ev53-page ev54-page ev60-page ev9-page" data-permission-ignore="true" data-permission-scope="global"><header className="ev53-hero" data-premium-bg={profileBackground?.id}><button type="button" onClick={onBack} aria-label="Çalışma alanına dön"><ArrowLeft size={20}/></button><span className="ev53-avatar" data-frame={effect.id}>{avatar.id==='initials'?initialsOf(name):<AvatarArt id={avatar.id}/>} <FrameDecoration id={effect.id}/>{effect.id!=='none'&&<em className={'ev50-effect '+effect.id} style={{color:FRAME_STYLES[effect.id]?.color}}><EffectMark id={effect.id}/></em>}</span><div><small>EVORA / KARİYER MERKEZİ</small><h2>{name}</h2><p>{ROLE_LABELS[access?.role]||'EVORA'} · {theme.name}</p><RankTitle level={stats?.level}/>{profileTitle&&<span className="ev65-title" style={{'--title-color':profileTitle.color}}>{profileTitle.icon} {profileTitle.name}</span>}{activeCharm&&<span className="ev67-hero-charm"><CharmArt id={activeCharm.id}/>{activeCharm.name}</span>}</div><div className="ev54-hero-progress" data-reward-target="xp"><small>SONRAKİ SEVİYE</small><Track value={stats?.progress??0}/><span>{stats?`${stats.progress} / 100 XP`:'—'}</span></div><LevelRing s={stats}/><div className="ev54-hero-wallet" data-reward-target="coin"><RewardGlyph kind="coin"/><div><small>EVORA COIN</small><strong><WalletNumber value={cloudWallet?.balance}/> <em>EC</em></strong></div></div><button type="button" onClick={refresh} aria-label="İstatistikleri yenile"><RefreshCw size={18}/></button></header><div className="ev53-layout"><aside aria-label="Kariyer merkezi menüsü"><V9Navigation tab={tab} setTab={setTab} unread={unread} admin={access?.role==='admin'}/></aside><main><V9Subnav tab={tab} setTab={setTab} tabs={tabs}/>{error&&<div role="alert" className="ev50-error">{error} {stats?'Son başarılı veri gösteriliyor.':''}</div>}<div hidden={tab!=='settings'}><Settings/></div><React.Suspense fallback={<p role="status">Ekran yükleniyor…</p>}>{tab==='settings'?null:tab==='personnel'?(access?.role==='admin'?<EvoraPersonnel key={adminConnection?'connected':'disconnected'} connection={adminConnection} onSettings={()=>setTab('settings')}/>:null):tab==='goal-admin'?(access?.role==='admin'?<GoalAdmin key={adminConnection?'connected':'disconnected'} connection={adminConnection} onSettings={()=>setTab('settings')}/>:null):tab==='mission-admin'?(access?.role==='admin'?<MissionAdmin key={adminConnection?'connected':'disconnected'} connection={adminConnection} onSettings={()=>setTab('settings')}/>:null):tab==='missions'?<MissionPage stats={stats} role={access?.role} assigned={assigned} connected={connected} onSettings={()=>setTab('settings')}/>:tab==='inbox'?<Inbox/>:tab==='chests'?<EvoraChests offers={offers} collection={chestCollection} open={openChest} equip={selectCharm} refresh={refresh}/>:tab==='journey'?<EvoraJourney stats={stats} notices={notices} connection={historyConnection} wallet={cloudWallet} onSettings={()=>setTab('settings')}/>:loading&&!stats?<p>İşlem geçmişi yükleniyor…</p>:!stats?<p>Performans verisi henüz alınamadı.</p>:tab==='overview'?<V9Overview s={stats} role={access?.role||'user'} cloudWallet={cloudWallet} setTab={setTab} name={name}/>:tab==='performance'?<Dashboard s={stats}/>:tab==='ranks'?<RankPage stats={stats}/>:tab==='shop'?<Shop s={stats} onAppearance={()=>setTab('appearance')}/>:tab==='appearance'?<Appearance s={stats}/>:<><Collection s={stats}/><Shop s={stats} collection/></>}</React.Suspense></main></div><footer>XP işlem günlüğü ve V130 ödül geçmişinden hesaplanır. Yeni evraklarda her proje ve sefer 30 XP kazandırır. Coin güvenli ödül sonucundan gelir (günlük en çok 500 EC). · <a className="ev9-attribution" href="https://icon-sets.iconify.design/solar/" target="_blank" rel="noreferrer">Solar: 480 Design</a> · <a className="ev9-attribution" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></footer></div>}
export function RewardProfile({name='Kullanıcı',onLogout}){
 const {access}=usePermissions();
 const {enabled,profileTitle,stats,effect,theme,avatar,error,activeCharm,cloudWallet,cloudError}=useRewards();
 const navigate=useNavigate(),location=useLocation(),role=access?.role||'user';
 if(!enabled)return <div className="evreward-profile ev65-static-profile"><span className="evreward-avatar">{initialsOf(name)}</span><span className="evreward-profile-copy"><strong>{name}</strong><small>{ROLE_LABELS[role]||'EVORA'}</small></span></div>;
 const frameColor=FRAME_STYLES[effect.id]?.color||theme.color||'#a78bfa';
 return <V102ProfileMenu onLogout={onLogout} onSelect={tab=>navigate('/app/kariyer',{state:{from:location.pathname==='/app/kariyer'?(location.state?.from||'/app/anasayfa'):location.pathname,evoraCareerTab:tab}})}>
  <button type="button" className="evreward-profile ev113-profile ev114-flat-profile" data-permission-ignore="true" data-frame={effect.id}
   style={{'--ev113-accent':theme.color||'#a78bfa','--frame-color':frameColor}}
   onClick={()=>navigate('/app/kariyer',{state:{from:location.pathname}})} aria-current={location.pathname==='/app/kariyer'?'page':undefined} title="Kişisel profil, görünüm ve ödüller">
   <span className="ev113-portrait-space" data-reward-target="profile">
    <span className="evreward-avatar ev113-portrait" data-frame={effect.id} style={{'--evreward-accent':theme.color||'#a78bfa'}}>
     <span className="ev113-avatar-art">{avatar.id==='initials'?initialsOf(name):<AvatarArt id={avatar.id}/>}</span>
     <FrameDecoration id={effect.id}/>
     {effect.id!=='none'&&<em className={'ev50-effect '+effect.id} style={{color:frameColor}}><EffectMark id={effect.id}/></em>}
    </span>
    {activeCharm&&<span className="ev113-charm" title={activeCharm.name}><CharmArt id={activeCharm.id}/></span>}
   </span>
   <span className="ev113-info">
    <span className="ev113-identity"><strong title={name}>{name}</strong><span className="ev113-level" title="Seviye">{stats?`SV ${stats.level}`:'SV —'}</span></span>
    <span className="ev113-meta"><span className="ev113-role">{ROLE_LABELS[role]||'EVORA'}</span>{stats&&<span className="ev113-rank"><RankTitle level={stats.level}/></span>}{profileTitle&&<span className="ev113-title" style={{color:profileTitle.color}} title={profileTitle.name}>{profileTitle.icon} {profileTitle.name}</span>}</span>
    {stats&&<RewardTrack xp={stats.xp} showLabel/>}
   </span>
    <span className="ev113-balances">
     <span className="ev113-balance ev113-xp" data-reward-target="xp" title={error?'XP yükleme sorunu':'Toplam deneyim puanı'}><span className="ev113-xp-mark"><Zap size={12} fill="currentColor"/></span><span className="ev113-value"><RewardCounter channel="xp" value={stats?.xp}/></span><span className="ev113-unit">XP</span></span>
     <span className="ev113-balance ev113-coin" data-reward-target="coin" title={cloudError||(!cloudWallet?'Güvenli cüzdan henüz doğrulanmadı':'Harcanabilir EVORA Coin')}><span className="ev113-coin-mark">E</span><span className="ev113-value"><RewardCounter channel="coin" value={cloudWallet?.balance}/></span><span className="ev113-unit">EC</span></span>
    </span>
  </button>
 </V102ProfileMenu>;
}
export function PersonalOverview(){const {access,canAccessScreen}=usePermissions(),{stats,error,loading}=useRewards(),navigate=useNavigate(),name=localStorage.getItem('ad')||'Kullanıcı',role=access?.role||'user';const links=ALL_SCREENS.filter(s=>s.path!=='/anasayfa'&&canAccessScreen(s.path));return <div className="evreward-page"><div className="evreward-hero"><div><small>EVORA / KİŞİSEL ÇALIŞMA ALANI</small><h1>Merhaba, {name}</h1><p>{ROLE_LABELS[role]} · {titles[role]}</p></div><Trophy size={42}/></div>{error&&<p className="evreward-error">{error}</p>}{loading&&!stats?<p>Ödül geçmişi yükleniyor…</p>:stats&&<><Metrics s={stats}/><div className="ev50-twocol"><section className="ev50-panel"><h3>Bu hafta <span>{stats.week.count} işlem</span></h3><p>{stats.week.created} yeni kayıt · {(stats.week.xp??stats.week.created*10)} XP</p></section><section className="ev50-panel"><h3>Bu ay <span>{stats.month.count} işlem</span></h3><p>{stats.month.created} yeni kayıt · {(stats.month.xp??stats.month.created*10)} XP</p></section></div><p>Üst menüde profilinize tıklayarak performansınızı, ödüllerinizi ve temalarınızı inceleyin.</p></>}<h2>Çalışma alanlarınız</h2><div className="evreward-links">{links.map(s=><button type="button" data-permission-ignore="true" key={s.path} onClick={()=>navigate(`/app${s.path}`)}><div><small>{s.group}</small><strong>{s.title}</strong></div><ChevronRight size={18}/></button>)}</div></div>}
