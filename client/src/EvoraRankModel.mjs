// V6.2: cosmetic progression only. No wallet writes or extra XP.
import {shiftDay} from './EvoraRewardModel.mjs';
export const RANKS=Object.freeze([
 {id:'starter',level:1,name:'Yeni Başlangıç',color:'#8ca9c4',shape:0},
 {id:'bronze',level:3,name:'Bronz Öncü',color:'#e5a16c',shape:1},
 {id:'silver',level:7,name:'Gümüş Uzman',color:'#c8d9ef',shape:2},
 {id:'gold',level:12,name:'Altın Profesyonel',color:'#f5c56a',shape:3},
 {id:'platinum',level:20,name:'Platin Usta',color:'#65d8cf',shape:4},
 {id:'diamond',level:30,name:'Elmas Yıldız',color:'#8de1ff',shape:5},
 {id:'elite',level:50,name:'Elite',color:'#c5a4fa',shape:6},
 {id:'legend',level:75,name:'EVORA Efsanesi',color:'#ff9b78',shape:7},
 {id:'sovereign',level:100,name:'Zirve',color:'#ffe0a1',shape:8}
]);
const number=v=>Number.isFinite(v)&&v>0?Math.floor(v):0;
export function rankFor(level){return [...RANKS].reverse().find(r=>number(level)>=r.level)||RANKS[0]}
export function rankProgress(level,xp){const current=rankFor(level),next=RANKS[RANKS.indexOf(current)+1]||null;const min=(current.level-1)*100,max=next?(next.level-1)*100:min;return {current,next,remaining:next?Math.max(0,max-number(xp)):0,progress:next?Math.max(0,Math.min(100,(number(xp)-min)/(max-min)*100)):100};}
export function records(s){
 const daily=Array.isArray(s?.daily)?s.daily.filter(d=>d.day<=s.day).sort((a,b)=>a.day.localeCompare(b.day)):[];
 let run=0,longest=0,last=null;let bestDay=null;const weeks=new Map();
 for(const d of daily){const c=number(d.created);if(c>0)run=last&&shiftDay(last,1)===d.day?run+1:1;else run=0;longest=Math.max(run,longest);last=d.day;if(!bestDay||c>bestDay.count)bestDay={day:d.day,count:c};const dow=new Date(d.day+'T00:00:00Z').getUTCDay(),week=shiftDay(d.day,-((dow+6)%7));const w=weeks.get(week)||{start:week,count:0,days:new Set()};w.count+=c;w.days.add(d.day);weeks.set(week,w);}
 const complete=[...weeks.values()].filter(w=>w.days.size===7&&shiftDay(w.start,6)<s.day).sort((a,b)=>b.count-a.count||a.start.localeCompare(b.start));
 const priorDaily=Math.max(0,...daily.filter(d=>d.day<s.day).map(d=>number(d.created)));
 const priorWeekly=Math.max(0,...complete.map(w=>w.count));
 return {oldest:daily[0]?.day||null,days:daily.length,bestDay:bestDay?.count?bestDay:null,priorDaily,priorWeekly,bestWeek:complete.find(w=>w.count>0)||null,longest,currentWeek:number(s?.week?.created),today:number(s?.today)};
}
export function rankMilestones(before,after){if(!before||!after||after.total<=before.total)return [];
 const out=[],oldRank=rankFor(before.level),newRank=rankFor(after.level);if(newRank.level>oldRank.level){const unlocked=RANKS.filter(r=>r.level>oldRank.level&&r.level<=newRank.level).map(r=>r.name);out.push({id:'rank:'+newRank.id,title:'Yeni kariyer rütbesi!',body:oldRank.name+' → '+newRank.name,kind:'badge',unlocked});}
 const rec=records(after),previousToday=before.day===after.day?number(before.today):0;
 if(rec.priorDaily>0&&rec.today>rec.priorDaily&&previousToday<=rec.priorDaily&&rec.today>previousToday)out.push({id:'record:day:'+after.day,title:'Yeni kişisel günlük rekor!',body:`${rec.priorDaily} → ${rec.today} başarılı kayıt · son 35 günlük karşılaştırma`,kind:'badge',unlocked:[]});
 const week=after.periods?.week,prevWeek=before.periods?.week===week?number(before.week?.created):0;
 if(week&&rec.priorWeekly>0&&rec.currentWeek>rec.priorWeekly&&prevWeek<=rec.priorWeekly&&rec.currentWeek>prevWeek)out.push({id:'record:week:'+week,title:'Yeni kişisel haftalık rekor!',body:`${rec.priorWeekly} → ${rec.currentWeek} başarılı kayıt · son 35 gündeki tamamlanmış haftalarla karşılaştırma`,kind:'badge',unlocked:[]});
 return out;
}
