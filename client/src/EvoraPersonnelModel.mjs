import {shiftDay,periods,badges,calculateRewards} from './EvoraRewardModel.mjs';
import {choosePlan,fallbackPlan} from './EvoraGoalModel.mjs';
export const STAFF={admin:'GÖRKEM ÇADIRCI',yaren:'YAREN ÇİRCİ',ozge:'ÖZGE BASTIRMACI',rabia:'RABİA ÖZDEMİR',aleynagncl:'ALEYNA GENÇAL',canan:'CANAN YAZKAN YILDIZ',cagla123:'ÇAĞLA ÇAKIR',didem:'DİDEM YILDIZ',merve:'MERVE SENA BİLGİLİ',refika:'REFİKA ÖZBEY'};
export const ROLES={admin:'ADMİN',evrak_takip:'EVRAK TAKİP',tahakkuk_takip:'TAHAKKUK TAKİP',kargo_takip:'KARGO TAKİP'};
export function prepareReport(data,goalData=null,extraXp={}){
 if(!data||!/^\d{4}-\d{2}-\d{2}$/.test(data.day)||!Array.isArray(data.users)||!Number.isFinite(Date.parse(data.generated_at)))throw Error('Rapor verisi geçersiz.');
 const p=periods(new Date(data.day+'T12:00:00+03:00'));
 const num=n=>{if(!Number.isSafeInteger(n)||n<0)throw Error('Geçersiz işlem sayısı.');return n;};
 const users=data.users.map(u=>{
  if(!Object.hasOwn(STAFF,u.username)||!Object.hasOwn(ROLES,u.role)||!Array.isArray(u.daily)||!Array.isArray(u.breakdown)||!Array.isArray(u.recent))throw Error('Personel verisi geçersiz.');
  const map=new Map(u.daily.map(x=>[x.day,{day:x.day,count:num(x.count),created:num(x.created)}]));
  const daily=Array.from({length:35},(_,i)=>{const day=shiftDay(p.day,i-34);return map.get(day)||{day,count:0,created:0};});
  const sum=start=>daily.filter(x=>x.day>=start).reduce((a,x)=>({count:a.count+x.count,created:a.created+x.created,active:a.active+(x.count>0?1:0)}),{count:0,created:0,active:0});
  const todayStats=sum(p.day),week=sum(p.week),month=sum(p.month);let streak=0;
  for(let i=daily.length-1;i>=0;i--){if(!daily[i].created){if(i===daily.length-1)continue;break;}streak++;}
  const s={...calculateRewards(num(u.total_created),todayStats.created,Number.isSafeInteger(extraXp?.[u.username])?extraXp[u.username]:0),todayStats,week,month,streak,best:Math.max(...daily.map(x=>x.created))};
  let goalPlan=fallbackPlan(u.role,goalData?'default':'error');if(goalData&&u.linked){try{const identity=goalData.identities.find(x=>x.legacy_username===u.username);if(!identity)throw Error('Eşleşme bulunamadı.');goalPlan=choosePlan(u.role,goalData.roles,goalData.users.find(x=>x.user_id===identity.user_id));}catch{goalPlan=fallbackPlan(u.role,'error');}}s.goalPlan=goalPlan;return {...u,name:STAFF[u.username],daily,s,awards:badges(s,u.role)};
 });
 if(users.length!==Object.keys(STAFF).length||new Set(users.map(u=>u.username)).size!==users.length)throw Error('Personel listesi eksik.');
 return {day:p.day,periods:p,at:data.generated_at,users:users.sort((a,b)=>a.name.localeCompare(b.name,'tr-TR'))};
}
export const periodStats=(u,period)=>period==='day'?u.s.todayStats:period==='week'?u.s.week:u.s.month;
export const periodStart=(r,p)=>p==='day'?r.day:p==='week'?r.periods.week:r.periods.month;
export function reportSummary(users,p){return users.reduce((a,u)=>{const s=periodStats(u,p);return {count:a.count+s.count,created:a.created+s.created,active:a.active+(s.count>0?1:0),linked:a.linked+(u.linked?1:0)};},{count:0,created:0,active:0,linked:0});}
export function actionBreakdown(u,start){const m=new Map();for(const x of u.breakdown){if(x.day>=start&&typeof x.action==='string'&&Number.isSafeInteger(x.count)&&x.count>=0)m.set(x.action,(m.get(x.action)||0)+x.count);}return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'tr-TR'));}
