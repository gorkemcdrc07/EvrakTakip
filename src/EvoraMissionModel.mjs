// Initial, illustrative role targets. These are personal milestones, not quotas.
import {GOAL_DEFAULTS,defaultLimits,validLimits} from './EvoraGoalModel.mjs';
export const ROLE_GOALS=GOAL_DEFAULTS;
export const goalLimits=(role,plan)=>validLimits(plan?.limits)?plan.limits:defaultLimits(role);
export const missionNoun=role=>({evrak_takip:'evrak kaydı',tahakkuk_takip:'tahakkuk kaydı',kargo_takip:'kargo kaydı',admin:'operasyon kaydı'}[role]||'yeni kayıt');
export function roleMissions(s,role){if(!s)return [];const [day,week,month]=goalLimits(role,s.goalPlan);return [
 {id:'daily',scope:s.day,title:'Günün hedefi',period:'Günlük',icon:'🎯',count:s.today,target:day},
 {id:'weekly',scope:s.periods?.week,title:'Haftanın ritmi',period:'Haftalık',icon:'⚡',count:s.week.created,target:week},
 {id:'monthly',scope:s.periods?.month,title:'Ayın yıldızı',period:'Aylık',icon:'🏆',count:s.month.created,target:month}
 ].map(m=>({...m,done:m.count>=m.target,progress:Math.min(100,100*m.count/m.target),remaining:Math.max(0,m.target-m.count),detail:`${m.target} başarılı ${missionNoun(role)}`}));}
export const SECRETS=Object.freeze([{id:'spark25',target:25,name:'İlk kıvılcım',icon:'✨'},{id:'orbit250',target:250,name:'Yörünge ustası',icon:'🪐'},{id:'legend1000',target:1000,name:'EVORA Efsanesi',icon:'🌟'}]);
export function secretBadges(s){return SECRETS.map((m,i)=>({id:m.id,name:s.total>=m.target?m.name:`Gizli başarı ${String(i+1).padStart(2,'0')}`,icon:s.total>=m.target?m.icon:'?',earned:s.total>=m.target,detail:s.total>=m.target?`${m.target} başarılı kayıt`:'Çalışmalarınla keşfet'}));}
export function missionMilestones(before,after,role){if(!before||!after||after.total<=before.total)return [];const prev=roleMissions(before,role),next=roleMissions(after,role);const out=[];for(const m of next){const p=prev.find(x=>x.id===m.id);if(before.goalPlan?.source!=='error'&&after.goalPlan?.source!=='error'&&p.target===m.target&&m.done&&(!p.done||p.scope!==m.scope)){const suffix=m.id==='daily'?'goal':m.id==='weekly'?'week50':'month200';out.push({id:`${m.scope}:${suffix}`,title:m.id==='daily'?'Günlük hedef tamamlandı':m.title,body:`${m.detail} · ${m.target*10} XP (kayıtlardan)`,kind:'goal',unlocked:[]});}}
 for(const m of SECRETS)if(before.total<m.target&&after.total>=m.target)out.push({id:'secret:'+m.id,title:'Gizli başarı keşfedildi!',body:`${m.name} · ${m.target} başarılı kayıt`,kind:'badge',unlocked:[m.name]});return out;}
export function approvedTransitions(before,after){if(!before)return [];const prev=new Map(before.map(t=>[t.id,t.status]));return after.filter(t=>prev.get(t.id)==='assigned'&&t.status==='completed');}
