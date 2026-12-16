import {roleMissions,secretBadges,goalLimits} from './EvoraMissionModel.mjs';
import {documentXpAdjustments} from './EvoraDocumentRewardV1284.mjs';
export const REWARD_ACTIONS={evrak_takip:['Evrak kaydı ekledi'],tahakkuk_takip:['Tahakkuk kaydı ekledi'],kargo_takip:['Kargo kaydı ekledi','Hedef Kargo kaydı ekledi']};
export const actionsFor=role=>role==='admin'?Object.values(REWARD_ACTIONS).flat():REWARD_ACTIONS[role]||[];
export const dayKey=(d=new Date())=>new Date(new Date(d).getTime()+10800000).toISOString().slice(0,10);
export const shiftDay=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const startISO=d=>new Date(d+'T00:00:00+03:00').toISOString();
export function turkeyDay(now=new Date()){const day=dayKey(now);return {day,start:startISO(day),end:startISO(shiftDay(day,1))};}
export function periods(now=new Date()){const day=dayKey(now),dow=new Date(day+'T00:00:00Z').getUTCDay();return {day,week:shiftDay(day,-((dow+6)%7)),month:day.slice(0,7)+'-01',oldest:shiftDay(day,-34)};}
export function calculateRewards(total,today,extraXp=0){const xp=total*10+extraXp;return {total,today,xp,level:1+Math.floor(xp/100),progress:xp%100};}
export const ITEMS=[{id:'classic',type:'theme',name:'EVORA Blue',icon:'◈',level:1,color:'#38bdf8'},{id:'emerald',type:'theme',name:'Zümrüt',icon:'💎',level:5,color:'#2dd4a3'},{id:'violet',type:'theme',name:'Aurora',icon:'🌌',level:10,color:'#b794f6'},{id:'sunset',type:'theme',name:'Gün Batımı',icon:'🌅',level:20,color:'#f7b05b'},{id:'none',type:'effect',name:'Sade profil',icon:'○',level:1},{id:'fire',type:'effect',name:'Alev',icon:'🔥',level:3},{id:'bolt',type:'effect',name:'Enerji',icon:'⚡',level:7},{id:'gem',type:'effect',name:'Elmas',icon:'💎',level:15},{id:'crown',type:'effect',name:'Taç',icon:'👑',level:30}];
export const DEFAULT_PREF={theme:'classic',effect:'none',greeting:true,motivation:true,summary:true,desktop:false};
export function validItem(id,type,level){return ITEMS.find(i=>i.id===id&&i.type===type&&i.level<=level)||ITEMS.find(i=>i.type===type&&i.level===1);}
export function makeStats(rows,total,role,now=new Date(),allVersionedRows=rows,operationTargetCount=0){
 const p=periods(now),eligible=new Set(actionsFor(role)),daily=Array.from({length:35},(_,i)=>({day:shiftDay(p.day,i-34),count:0,created:0,xp:0})),byDay=new Map(daily.map(d=>[d.day,d]));
 const adjusted=eligible.has('Evrak kaydı ekledi')?documentXpAdjustments(allVersionedRows):{byLog:new Map(),extraXp:0};
 const activity=[];for(const r of rows){if(!r.created_at||!r.action||r.action==='Sisteme giriş yaptı'||r.entity_type==='session')continue;let day;try{day=dayKey(r.created_at)}catch{continue;}const d=byDay.get(day);if(!d)continue;const created=eligible.has(r.action);const xp=created?(r.action==='Hedef Kargo kaydı ekledi'&&r.metadata?.evora_operation_v130===true?0:(adjusted.byLog.get(String(r.id))??10)):0;d.count++;if(created)d.created++;d.xp+=xp;activity.push({id:r.id,action:r.action,entityType:r.entity_type,entityId:r.entity_id,coinReference:r.metadata?.coin_reference,screen:r.screen_path,at:r.created_at,day,created,xp});}
 const summarize=(start,end=p.day)=>{const arr=daily.filter(d=>d.day>=start&&d.day<=end);return {count:arr.reduce((n,d)=>n+d.count,0),created:arr.reduce((n,d)=>n+d.created,0),active:arr.filter(d=>d.count>0).length,xp:arr.reduce((n,d)=>n+d.xp,0)};};
 const today=summarize(p.day),week=summarize(p.week),month=summarize(p.month),yesterday=summarize(shiftDay(p.day,-1),shiftDay(p.day,-1));
 let streak=0;for(let i=daily.length-1;i>=0;i--){if(!daily[i].created){if(i===daily.length-1)continue;break;}streak++;}
 const breakdown={};for(const r of activity){if(r.day>=p.month)breakdown[r.action]=(breakdown[r.action]||0)+1;}
 return {...calculateRewards(total,today.created,adjusted.extraXp-10*operationTargetCount),day:p.day,periods:p,daily,activity,todayStats:today,week,month,yesterday,streak,best:Math.max(0,...daily.map(d=>d.created)),breakdown:Object.entries(breakdown).sort((a,b)=>b[1]-a[1])};
}
export function badges(s,role='admin'){return [{name:'İlk kayıt',icon:'🌱',earned:s.total>=1,detail:'1 başarılı kayıt'},{name:'İşin ustası',icon:'🏅',earned:s.total>=100,detail:'100 başarılı kayıt'},{name:'Operasyon yıldızı',icon:'🌟',earned:s.total>=500,detail:'500 başarılı kayıt'},{name:'İstikrarlı',icon:'🔥',earned:s.streak>=3,detail:'3 ardışık kayıt günü'},...roleMissions(s,role).map(m=>({name:m.title,icon:m.icon,earned:m.done,detail:m.period+' · '+m.detail})),...secretBadges(s)];}
export function scheduledNotices(s,prefs,now=new Date()){
 const h=new Date(now.getTime()+10800000).getUTCHours(),dow=new Date(s.day+'T00:00:00Z').getUTCDay();if(dow===0||dow===6)return [];
 const notices=[];if(prefs.greeting&&h>=8&&h<12)notices.push({key:s.day+':hello',title:'Günaydın! ☀️',body:'Yeni bir gün, yeni bir başlangıç. İyi çalışmalar!'});
 if(prefs.motivation&&h>=13&&h<16)notices.push({key:s.day+':motivation',title:'EVORA · Gün ortası',body:s.today?`Bugün ${s.today} başarılı kayıt oluşturdun. Emeğine sağlık!`:'Günün kalanında kolaylıklar. Her adım değerli.'});
 if(prefs.summary&&h>=17&&h<21)notices.push({key:s.day+':summary',title:'Gün sonu özeti 🌙',body:`${s.todayStats.count} kayıtlı işlem · ${s.today} yeni kayıt · ${s.todayStats?.xp??s.today*10} XP${s.today>=goalLimits('admin',s.goalPlan)[0]?' · Günlük hedef tamamlandı!':''}. İyi dinlenmeler!`});return notices;
}
