import {createClient} from '@supabase/supabase-js';
import {careerUsername} from './EvoraCareerScope.mjs';
import {publicKeyOnly,matchesAccount} from './EvoraSyncModel.mjs';
const url=process.env.REACT_APP_SUPABASE_URL,key=process.env.REACT_APP_SUPABASE_KEY;
const legacyUsers=new Set(['aleynagncl','canan','cagla123','didem','merve']);
export const isLegacyTahakkuk=name=>legacyUsers.has(String(name||'').trim().toLocaleLowerCase('tr-TR'));
export const unifiedClient=url&&publicKeyOnly(key)?createClient(url,key,{auth:{storageKey:'evora-unified-v73',storage:window.sessionStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}}):null;
export async function verifyUnified(c=unifiedClient,expected){
 if(!c)throw Error('Güvenli hesap yapılandırması eksik.');
 const {data,error}=await c.auth.getUser();if(error||!data?.user?.id||!data.user.email_confirmed_at)throw Error('Güvenli oturum doğrulanamadı.');
 const uid=data.user.id;const r=await c.from('evora_reward_identity_v51').select('user_id,legacy_username,active').eq('user_id',uid).maybeSingle();
 const username=r.data?.legacy_username;
 if(r.error||!careerUsername(username)||!matchesAccount(r.data,uid,expected||username))throw Error('Hesabınız EVORA ile eşleştirilmemiş veya pasif. Yöneticinize başvurun.');
 return {uid,username};
}
export function clearLegacySession(){for(const k of ['auth','username','ad','role'])localStorage.removeItem(k);}
export async function endUnifiedSession(){clearLegacySession();try{if(unifiedClient)await unifiedClient.auth.signOut({scope:'local'});}catch{}finally{sessionStorage.removeItem('evora-unified-v73');}}
export async function signInUnified(email,password){if(!unifiedClient)throw Error('Güvenli hesap yapılandırması eksik.');try{const r=await unifiedClient.auth.signInWithPassword({email:email.trim(),password});if(r.error||!r.data?.session)throw Error('E-posta veya şifre hatalı ya da hesabınız doğrulanmamış.');return await verifyUnified();}catch(e){await endUnifiedSession();throw e;}}
