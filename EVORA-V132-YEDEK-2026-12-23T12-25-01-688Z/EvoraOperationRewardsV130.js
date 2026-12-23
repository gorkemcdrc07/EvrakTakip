import {unifiedClient,verifyUnified} from './EvoraUnifiedAuth';
import {careerUsername} from './EvoraCareerScope.mjs';
import {isDemoMode} from './supabaseClient';
import {evoraToast} from './EvoraFeedback';
import {nextCargoRequest} from './EvoraCoinEarnModel.mjs';
import {validateOperationReceipt} from './EvoraOperationRewardModelV130.mjs';
const current=()=>String(localStorage.getItem('username')||'').trim().toLocaleLowerCase('tr-TR');
export const operationOwner=()=>current();
export const operationAccount=()=>!isDemoMode()&&careerUsername(current());
export async function hashOperationBlob(blob){
 // File tools remain local. Only hashed fingerprints are sent.
 const bytes=await blob.arrayBuffer();
 return Array.from(new Uint8Array(await window.crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
}
const stableJSON=value=>JSON.stringify(value,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
async function hashKey(v){return hashOperationBlob(new Blob([stableJSON(v)],{type:'application/json'}));}
function notifyReceipt(owner,r){
 if(owner!==current())return;
 window.dispatchEvent(new CustomEvent('evora:operation-reward-v130',{detail:{owner,receipt:r}}));
}
export async function awardCompletedOperation(kind,rawKeys,rowCount=0,owner=current()){
 if(!owner||owner!==current()||!operationAccount()||!rawKeys?.length)return null;
 try{
  await verifyUnified(unifiedClient,owner);
  const unique=[...new Set((await Promise.all(rawKeys.filter(k=>k!==null&&k!==undefined&&k!=='').map(hashKey))))];
  if(!unique.length||owner!==current())return null;
  // Keep the normal batch intact (large, but bounded at 2,000 units per request).
  let last=null;
  for(let offset=0;offset<unique.length;offset+=2000){
   if(owner!==current())break;
   const {data,error}=await unifiedClient.rpc('evora_claim_operation_v130',{p_kind:kind,p_keys:unique.slice(offset,offset+2000),p_row_count:Math.max(0,Math.min(1000000,Number(rowCount)||0))});
   if(error)throw error;
   last=validateOperationReceipt(data);notifyReceipt(owner,last);
  }
  return last;
 }catch(e){console.warn('EVORA V130 ödül kaydı alınamadı:',e?.message);if(owner===current())evoraToast('warning','İşlem başarılı, ödül kaydı doğrulanamadı.','XP / Coin');return null;}
}
export async function saveRewardedOperation(kind,payload,requestRef){
 const owner=current();
 if(!operationAccount())throw Error('Güvenli hesap gerekli.');
 await verifyUnified(unifiedClient,owner);
 if(owner!==current())throw Error('Hesap değişti.');
 requestRef.current=nextCargoRequest(requestRef.current,{kind,payload});
 const {data,error}=await unifiedClient.rpc('evora_save_operation_v130',{p_kind:kind,p_request:requestRef.current.id,p_payload:payload});
 if(error){
  if(/EVORA_(V130_INVALID|V130_DUPLICATE|V130_DENIED|ROLE_REQUIRED)/.test(String(error.message)))requestRef.current=null;
  throw Error(/EVORA_V130_DUPLICATE/.test(error.message)?'Bu tanım zaten kayıtlı.':/EVORA_V130_DENIED/.test(error.message)?'Bu işlem için yetkiniz yok.':/EVORA_V130_INVALID/.test(error.message)?'Kayıt bilgilerini kontrol edin.':error.message||'Güvenli kayıt doğrulanamadı.');
 }
 const receipt=validateOperationReceipt(data?.reward);
 if(!data?.record?.id)throw Error('Kayıt yanıtı doğrulanamadı. Aynı işlemi tekrar deneyin.');
 requestRef.current=null;notifyReceipt(owner,receipt);
 return data.record;
}
