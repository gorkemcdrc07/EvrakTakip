import {rankMilestones} from './EvoraRankModel.mjs';
import {missionMilestones} from './EvoraMissionModel.mjs';
import {ITEMS} from './EvoraRewardModel.mjs';
import {newlyUnlockedAvatars} from './EvoraAvatarModel.mjs';
// Compare only successful snapshots. Initial load is a baseline, never a celebration.
export function milestones(before,after,role){
 if(!before||!after||after.total<=before.total)return [];
 const out=[];
 const add=(id,title,body,kind='goal',unlocked=[])=>out.push({id,title,body,kind,unlocked});
 if(after.level>before.level){const unlock=[...ITEMS.filter(i=>i.level>before.level&&i.level<=after.level),...newlyUnlockedAvatars(before.level,after.level)].map(i=>i.name);add('level:'+after.level,`Seviye ${after.level}`,`Seviye ${before.level} → ${after.level} · Toplam ${after.xp} XP`,'level',unlock);}
 out.push(...missionMilestones(before,after,role),...rankMilestones(before,after));
 if(before.total<100&&after.total>=100)add('lifetime:100','İşin ustası','Toplam 100 başarılı kayıt','badge');
 if(before.total<500&&after.total>=500)add('lifetime:500','Operasyon yıldızı','Toplam 500 başarılı kayıt','badge');
 if(before.streak<3&&after.streak>=3)add(after.day+':streak3','İstikrarlı','3 gün üst üste başarılı kayıt','badge');
 return out;
}
