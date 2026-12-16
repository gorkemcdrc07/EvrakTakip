// Versioned audit metadata: do not reinterpret older successful documents.
export const DOCUMENT_REWARD_VERSION=1284;
export const DOCUMENT_REWARD_FILTER=Object.freeze({evora_reward_version:DOCUMENT_REWARD_VERSION});
export function documentReward(projectCount,tripCount){
 if(!Number.isSafeInteger(projectCount)||projectCount<1||!Number.isSafeInteger(tripCount)||tripCount<0)return null;
 const units=projectCount+tripCount,xp=units*30;
 return Number.isSafeInteger(xp)?{xp,coin:units}:null;
}
export function documentRewardMetadata(projectCount,tripCount){
 if(!documentReward(projectCount,tripCount))throw new Error('Proje ve sefer toplamı geçersiz.');
 return {...DOCUMENT_REWARD_FILTER,evora_project_count:projectCount,evora_trip_count:tripCount};
}
// Base XP is already included in the legacy lifetime count. Only add the difference.
// The persisted document ID also prevents a repeated versioned audit event from rewarding twice.
export function documentXpAdjustments(rows){
 const byLog=new Map(), seen=new Set();
 let extraXp=0;
 for(const r of rows||[]){
  const meta=r.metadata?.evora_reward_version===DOCUMENT_REWARD_VERSION?r.metadata:r.new_data;
  if(r.action!=='Evrak kaydı ekledi'||r.entity_type!=='evraklar'||meta?.evora_reward_version!==DOCUMENT_REWARD_VERSION||r.id==null||r.entity_id==null||!String(r.entity_id))continue;
  const award=documentReward(meta.evora_project_count,meta.evora_trip_count);
  if(!award)continue;
  const logId=String(r.id),documentId=String(r.entity_id);
  if(byLog.has(logId))continue;
  const xp=seen.has(documentId)?0:award.xp;
  seen.add(documentId);byLog.set(logId,xp);extraXp+=xp-10;
 }
 return {byLog,extraXp};
}
