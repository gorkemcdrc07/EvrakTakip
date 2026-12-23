// Policy shared by the UI and tests. Server makes the authoritative award.
export const OPERATION_LABELS=Object.freeze({
 // EVORA_V132_DOCUMENT_EDIT
 document_edit:"Evrak satırı düzenlendi",
 location:'Lokasyon eklendi',project:'Proje eklendi',target_cargo:'Hedef kargo eklendi',
 document_report:'Evrak raporu çekildi',reel_report:'Reel raporu çekildi',
 bulk_minutes:'Toplu tutanak oluşturuldu',minutes:'Tutanak oluşturuldu',
 excel_word:'Excel / Word çıktısı oluşturuldu',jpg_pdf:'Görseller PDF yapıldı',
 pdf_compress:'PDF sıkıştırıldı',customer_docs:'Müşteri evrakı hazırlandı'
});
export const OPERATION_XP=Object.freeze({document_edit:5,location:25,project:25,target_cargo:30,document_report:30,reel_report:30,bulk_minutes:30,minutes:30,excel_word:30,jpg_pdf:25,pdf_compress:25,customer_docs:30});
export function operationAward(kind,units,rowCount=0) {
 const base=OPERATION_XP[kind];if(!base||!Number.isSafeInteger(units)||units<1)return {xp:0,coin:0};
 if(kind==='document_edit')return {xp:units*5,coin:units*2};
 if(kind==='document_report'||kind==='reel_report')return rowCount>=2000?{xp:100,coin:3}:rowCount>=500?{xp:60,coin:2}:{xp:30,coin:1};
 const bonus=units>=100?[500,20]:units>=50?[200,10]:units>=25?[100,5]:units>=10?[50,2]:[0,0];
 return {xp:base*units+bonus[0],coin:units+bonus[1]};
}
export const operationTripKey=value=>String(value??'').trim().replace(/\s+/g,'').toUpperCase();
export function validateOperationReceipt(r){
 if(!r||!OPERATION_LABELS[r.kind]||!Number.isSafeInteger(r.units)||r.units<0||!Number.isSafeInteger(r.xp)||r.xp<0||!Number.isSafeInteger(r.coin)||r.coin<0||r.coin>500||typeof r.replayed!=='boolean'||(r.units>0&&typeof r.id!=='string'))throw Error('Ödül sonucu doğrulanamadı.');
 return r;
}
export function addOperationStats(stats,op){
 if(op==null)return stats;
 if(!Number.isSafeInteger(op.xp)||op.xp<0||!Array.isArray(op.daily)||!Array.isArray(op.history))throw Error('İşlem XP geçmişi geçersiz.');
 const dailyMap=new Map(op.daily.map(d=>[d.day,d]));
 const daily=stats.daily.map(d=>{const n=dailyMap.get(d.day);return {...d,xp:(d.xp??d.created*10)+(n?.xp||0),count:d.count+(n?.extra_count||0)};});
 const totalXp=stats.xp+op.xp;
 const dayKey=v=>new Date(Date.parse(v)+10800000).toISOString().slice(0,10);
 const history=op.history.filter(r=>OPERATION_LABELS[r.kind]&&Number.isFinite(Date.parse(r.created_at))).map(r=>({id:'op:'+r.id,action:OPERATION_LABELS[r.kind],entityType:'evora_operation_v130',at:r.created_at,day:dayKey(r.created_at),created:false,rewardOperation:true,xp:r.xp,coinAward:r.coin,operationUnits:r.kind==='document_edit'?r.units:1}));
 const breakdown=Object.fromEntries(stats.breakdown||[]);
 for(const r of history)if(r.day>=stats.periods.month)breakdown[r.action]=(breakdown[r.action]||0)+(r.operationUnits||1);
 const sum=(target,start,end=stats.day)=>{const rows=daily.filter(d=>d.day>=start&&d.day<=end);return {...target,count:rows.reduce((n,d)=>n+d.count,0),xp:rows.reduce((n,d)=>n+d.xp,0),active:rows.filter(d=>d.count>0).length};};
 const yesterday=stats.daily.at(-2)?.day;
 return {...stats,xp:totalXp,level:1+Math.floor(totalXp/100),progress:totalXp%100,daily,breakdown:Object.entries(breakdown).sort((a,b)=>b[1]-a[1]),
  todayStats:sum(stats.todayStats,stats.day),week:sum(stats.week,stats.periods.week),month:sum(stats.month,stats.periods.month),yesterday:yesterday?sum(stats.yesterday,yesterday,yesterday):stats.yesterday,
  activity:[...stats.activity,...history].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||String(a.id).localeCompare(String(b.id)))};
}
