import {ITEMS} from './EvoraRewardModel.mjs';
import {newlyUnlockedAvatars} from './EvoraAvatarModel.mjs';
// Compare only successful snapshots. Initial load is a baseline, never a celebration.
export function milestones(before,after){
 if(!before||!after||after.total<=before.total)return [];
 const out=[];
 const add=(id,title,body,kind='goal',unlocked=[])=>out.push({id,title,body,kind,unlocked});
 if(after.level>before.level){const unlock=[...ITEMS.filter(i=>i.level>before.level&&i.level<=after.level),...newlyUnlockedAvatars(before.level,after.level)].map(i=>i.name);add('level:'+after.level,`Seviye ${after.level}`,`Seviye ${before.level} → ${after.level} · Toplam ${after.xp} XP`,'level',unlock);}
 if((before.day===after.day?before.today:0)<20&&after.today>=20)add(after.day+':goal','Günlük hedef tamamlandı','20 başarılı yeni kayıt · 200 XP');
 if((before.periods.week===after.periods.week?before.week.created:0)<50&&after.week.created>=50)add(after.periods.week+':week50','Haftanın ritmi','Bu hafta 50 başarılı yeni kayıt · 500 XP');
 if((before.periods.month===after.periods.month?before.month.created:0)<200&&after.month.created>=200)add(after.periods.month+':month200','Ayın yıldızı','Bu ay 200 başarılı yeni kayıt · 2.000 XP');
 if(before.total<100&&after.total>=100)add('lifetime:100','İşin ustası','Toplam 100 başarılı kayıt','badge');
 if(before.total<500&&after.total>=500)add('lifetime:500','Operasyon yıldızı','Toplam 500 başarılı kayıt','badge');
 if(before.streak<3&&after.streak>=3)add(after.day+':streak3','İstikrarlı','3 gün üst üste başarılı kayıt','badge');
 return out;
}
