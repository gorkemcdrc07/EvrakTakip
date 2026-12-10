import React, {createContext,useContext,useEffect,useRef,useState} from "react";
import {useNavigate} from "react-router-dom";
import {Award,ChevronRight,Flame,ShieldCheck,Star,Trophy,Zap} from "lucide-react";
import {supabase} from "./supabaseClient";
import {usePermissions} from "./permissions/PermissionContext";
import {ALL_SCREENS,ROLE_LABELS} from "./permissions/permissionCatalog";
import {evoraToast} from "./EvoraFeedback";
import "./evora-rewards.css";

export const REWARD_ACTIONS={evrak_takip:["Evrak kaydı ekledi"],tahakkuk_takip:["Tahakkuk kaydı ekledi"],kargo_takip:["Kargo kaydı ekledi","Hedef Kargo kaydı ekledi"]};
const titles={evrak_takip:"Evrak Ustası",tahakkuk_takip:"Tahakkuk Ustası",kargo_takip:"Kargo Ustası",admin:"Sistem Yöneticisi",user:"Yeni Başlangıç"};
export function calculateRewards(total,today){const xp=total*10;return {total,today,xp,level:1+Math.floor(xp/100),progress:xp%100};}
// The offset is fixed for modern Turkey time; compute the UTC interval from local midnight.
export function turkeyDay(now=new Date()) {const day=new Date(now.getTime()+3*3600000).toISOString().slice(0,10);const start=new Date(day+"T00:00:00+03:00");return {day,start:start.toISOString(),end:new Date(start.getTime()+86400000).toISOString()};}
const RewardContext=createContext({stats:null,error:false,loading:true});
export const useRewards=()=>useContext(RewardContext);
export function RewardProvider({children}){
 const {username,access,loading:permissionLoading}=usePermissions();const role=access?.role||"user";
 const [state,setState]=useState({key:"",stats:null,error:false,loading:true});const previous=useRef(null);
 const key=username+":"+role;
 useEffect(()=>{
   if(permissionLoading||!username||access?.active===false)return;
   let alive=true,busy=false,pending=false;previous.current=null;
   const actions=role==="admin"?Object.values(REWARD_ACTIONS).flat():REWARD_ACTIONS[role]||[];
   const refresh=async()=>{
    if(!alive)return;if(busy){pending=true;return;}busy=true;
    try{
     const d=turkeyDay();let total=0,today=0;
     if(actions.length){const query=()=>supabase.from("app_audit_logs").select("id",{count:"exact",head:true}).eq("username",username).in("action",actions);
       const [all,daily]=await Promise.all([query(),query().gte("created_at",d.start).lt("created_at",d.end)]);
       if(all.error||daily.error||all.count===null||daily.count===null||!Number.isFinite(all.count)||!Number.isFinite(daily.count))throw new Error("Ödül geçmişi okunamadı");total=all.count;today=daily.count;}
     if(!alive)return;const stats=calculateRewards(total,today);const old=previous.current;
     if(old&&old.day===d.day){if(old.stats.today===0&&today>0)evoraToast("success","Bugünkü ilk başarılı kaydını oluşturdun. +10 XP!","Günün ilk kaydı");if(old.stats.today<20&&today>=20)evoraToast("success","Bugünkü 20 kayıt hedefini tamamladın!","Günlük hedef tamamlandı");}
     if(old&&stats.level>old.stats.level)evoraToast("success",`Seviye ${stats.level} — ${titles[role]||"EVORA"}`,"Yeni seviye!");
     previous.current={day:d.day,stats};setState({key,stats,error:false,loading:false});
    }catch(e){if(alive)setState({key,stats:null,error:true,loading:false});}finally{busy=false;if(pending&&alive){pending=false;refresh();}}
   };
   refresh();const timer=window.setInterval(refresh,60000);window.addEventListener("evora:audit-saved",refresh);window.addEventListener("focus",refresh);
   return()=>{alive=false;clearInterval(timer);window.removeEventListener("evora:audit-saved",refresh);window.removeEventListener("focus",refresh);};
 },[key,username,role,permissionLoading,access?.active]);
 return <RewardContext.Provider value={state.key===key?state:{stats:null,error:false,loading:true}}>{children}</RewardContext.Provider>;
}
export function RewardProfile({name}){
 const {access}=usePermissions();const {stats,error,loading}=useRewards();const [open,setOpen]=useState(false);const role=access?.role||"user";const root=useRef(null);
 useEffect(()=>{if(!open)return;const close=e=>{if(!root.current?.contains(e.target))setOpen(false);};const esc=e=>{if(e.key==="Escape")setOpen(false);};document.addEventListener("pointerdown",close);document.addEventListener("keydown",esc);return()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",esc);};},[open]);
 const Icon=role==="admin"?ShieldCheck:stats?.level>=20?Trophy:stats?.level>=10?Star:Award;
 return <div className="evreward-profile-root" ref={root} data-permission-scope="global"><button type="button" className="evreward-profile" onClick={()=>setOpen(v=>!v)} aria-expanded={open} title={stats?`${stats.xp} XP · Seviye ${stats.level}`:"Kişisel ödüllerim"}><span className="evreward-avatar">{name.trim().split(/\s+/).slice(0,2).map(p=>p[0]).join("").toLocaleUpperCase("tr-TR")}<i><Icon size={12}/></i></span><span className="evreward-profile-copy"><strong>{name}</strong><small>{ROLE_LABELS[role]} {stats?`· SV ${stats.level}`:error?"· XP —":""}</small>{stats&&<span className="evreward-track"><i style={{width:`${stats.progress}%`}}/></span>}</span></button>{open&&<div className="evreward-popover"><div className="evreward-pop-head"><Icon size={24}/><div><strong>{name}</strong><small>{ROLE_LABELS[role]} · {titles[role]}</small></div></div>{loading?<p>Yükleniyor…</p>:error?<p>Ödül geçmişi alınamadı.</p>:stats&&<><div className="evreward-pop-stats"><div><small>Seviye</small><strong>{stats.level}</strong></div><div><small>Toplam XP</small><strong>{stats.xp.toLocaleString("tr-TR")}</strong></div><div><small>Bugünkü kayıt</small><strong>{stats.today}</strong></div></div><small>Sonraki seviye · {stats.progress}/100 XP</small><span className="evreward-track"><i style={{width:`${stats.progress}%`}}/></span><small>Günlük hedef · {stats.today}/20</small><span className="evreward-track"><i style={{width:`${Math.min(100,stats.today*5)}%`}}/></span><div className="evreward-badges"><span className={stats.total>0?"earned":""}><Star size={16}/> İlk kayıt</span><span className={stats.total>=100?"earned":""}><Award size={16}/> 100 kayıt</span><span className={stats.today>=20?"earned":""}><Trophy size={16}/> Günlük hedef</span></div></>}</div>}</div>;
}
export function PersonalOverview(){
 const {access,canAccessScreen}=usePermissions();const {stats,error,loading}=useRewards();const navigate=useNavigate();const role=access?.role||"user";const name=localStorage.getItem("ad")||"Kullanıcı";
 const links=ALL_SCREENS.filter(s=>s.path!=="/anasayfa"&&canAccessScreen(s.path));
 return <div className="evreward-page"><div className="evreward-hero"><div><small>EVORA / KİŞİSEL ÇALIŞMA ALANI</small><h1>Merhaba, {name}</h1><p>{ROLE_LABELS[role]} · {titles[role]}</p></div><Trophy size={42}/></div>
 {error?<p role="alert" className="evreward-error">Ödül geçmişi şu anda alınamadı. Kayıt işlemleriniz etkilenmez.</p>:loading?<p role="status">Ödül geçmişiniz yükleniyor…</p>:stats&&<><div className="evreward-metrics"><section><Zap/><small>Toplam XP</small><strong>{stats.xp.toLocaleString("tr-TR")}</strong></section><section><Award/><small>Seviye</small><strong>{stats.level}</strong></section><section><Flame/><small>Bugünkü kayıt</small><strong>{stats.today}</strong></section><section><Trophy/><small>Toplam başarılı kayıt</small><strong>{stats.total.toLocaleString("tr-TR")}</strong></section></div><div className="evreward-goals"><section><strong>Sonraki seviye</strong><small>{stats.progress} / 100 XP</small><span className="evreward-track"><i style={{width:`${stats.progress}%`}}/></span></section><section><strong>Günlük hedef</strong><small>{stats.today} / 20 kayıt</small><span className="evreward-track"><i style={{width:`${Math.min(100,stats.today*5)}%`}}/></span></section></div><div className="evreward-badges"><span className={stats.total>0?"earned":""}><Star size={18}/> İlk kayıt</span><span className={stats.total>=100?"earned":""}><Award size={18}/> 100 kayıt</span><span className={stats.today>=20?"earned":""}><Trophy size={18}/> Günlük hedef</span></div></>}
 <h2>Çalışma alanlarınız</h2><div className="evreward-links">{links.map(s=><button type="button" data-permission-ignore="true" key={s.path} onClick={()=>navigate(`/app${s.path}`)}><div><small>{s.group}</small><strong>{s.title}</strong></div><ChevronRight size={18}/></button>)}</div>{!links.length&&<p>Yönetici tarafından ekran yetkisi atanmasını bekleyin.</p>}<p className="evreward-foot">Her başarılı, işlem günlüğüne yazılmış yeni kayıt 10 XP kazandırır. Silme, düzenleme ve oturum açma puan kazandırmaz.</p></div>;
}
