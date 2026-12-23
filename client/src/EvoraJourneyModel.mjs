import {SHOP} from './EvoraShopModel.mjs';
import {dayKey,shiftDay} from './EvoraRewardModel.mjs';
const validDate=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const positive=v=>Number.isSafeInteger(v)&&v>0;
export function journeyEvents({notices=[],credits=[],purchases=[],cloudReady=false,stats=null}={}){
 const entries=new Map();const put=e=>{if(validDate(e.at)&&!entries.has(e.id))entries.set(e.id,e)};
 const bought=new Set(purchases.map(p=>p.item_id));
 for(const n of notices){if(typeof n?.id!=='string'||!validDate(n.at)||typeof n.title!=='string')continue;
  const id=n.id; if(id.startsWith('cloud-shop:')&&cloudReady&&bought.has(id.slice(11)))continue;
  const kind=id.startsWith('level:')||id.startsWith('rank:')?'rank':id.startsWith('record:')?'record':id.startsWith('custom-mission:')||/:(goal|week50|month200)$/.test(id)?'goal':(id.startsWith('cloud-shop:')||id.startsWith('chest:'))?'reward':id.startsWith('custom-assigned:')?'goal':'badge';
  put({id:'notice:'+id,at:n.at,kind,title:n.title,body:typeof n.body==='string'?n.body:'',source:'Cihazda algılandı'});
 }
 for(const c of credits){if(!positive(c.amount)||typeof c.reference!=='string')continue;put({id:'credit:'+c.reference,at:c.created_at,kind:'coin',title:'Coin kazanımı',body:'Bulut cüzdanına işlendi',amount:c.amount,source:'Bulut kaydı'});}
 for(const p of purchases){if(!positive(p.price)||typeof p.item_id!=='string')continue;put({id:'purchase:'+p.item_id,at:p.created_at,kind:'reward',title:SHOP.find(i=>i.id===p.item_id)?.name||'Premium ödül',body:'Satın alındı',amount:-p.price,source:'Bulut kaydı'});}
 for(const d of stats?.daily||[]){if(!positive(d.xp??d.created*10)||!/^\d{4}-\d{2}-\d{2}$/.test(d.day))continue;put({id:'xp:'+d.day,at:d.day+'T00:00:00+03:00',kind:'xp',title:'Günlük XP özeti',body:`${d.created} yeni kayıt · hesaplanan XP`,xp:d.xp??d.created*10,source:'İşlem günlüğü',dayOnly:true});}
 return [...entries.values()].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||a.id.localeCompare(b.id));
}
export function filterJourney(rows,kind='all',range='all',today=dayKey()){
 const start=range==='7'?shiftDay(today,-6):range==='35'?shiftDay(today,-34):null;
 return rows.filter(r=>(kind==='all'||r.kind===kind)&&(!start||dayKey(r.at)>=start));
}
export function groupJourney(rows){const groups=new Map();for(const r of rows){const day=dayKey(r.at);if(!groups.has(day))groups.set(day,[]);groups.get(day).push(r);}return [...groups].map(([day,events])=>({day,events}));}
