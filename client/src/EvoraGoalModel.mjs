export const GOAL_DEFAULTS=Object.freeze({admin:Object.freeze([20,50,200]),evrak_takip:Object.freeze([20,75,250]),tahakkuk_takip:Object.freeze([15,60,200]),kargo_takip:Object.freeze([10,40,150])});
export const GOAL_FIELDS=['daily','weekly','monthly'];
export const ROLE_TABLE='evora_role_goals_v63',USER_TABLE='evora_user_goals_v63';
export const validLimits=v=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isSafeInteger(x)&&x>=1&&x<=100000)&&v[0]<=v[1]&&v[1]<=v[2];
export const defaultLimits=role=>GOAL_DEFAULTS[role]||GOAL_DEFAULTS.admin;
export function rowLimits(row){const v=GOAL_FIELDS.map(k=>row?.[k]);if(!validLimits(v))throw Error('Hedef değerleri geçersiz.');return v;}
export function choosePlan(role,roleRows,override){const base=roleRows.find(r=>r.role===role);if(!base)throw Error('Rol hedefi bulunamadı.');return {limits:rowLimits(override||base),source:override?'personal':'role'};}
export const fallbackPlan=(role,source='default')=>({limits:defaultLimits(role),source});
export const sameLimits=(a,b)=>validLimits(a)&&validLimits(b)&&a.every((n,i)=>n===b[i]);
export const goalPayload=values=>{const limits=values.map(x=>typeof x==='string'&&/^\d+$/.test(x)?Number(x):x);if(!validLimits(limits))throw Error('Hedefler 1–100.000 arası tam sayı olmalı; günlük ≤ haftalık ≤ aylık.');return Object.fromEntries(GOAL_FIELDS.map((k,i)=>[k,limits[i]]));};
export async function fetchGoalPlan(connection,role){if(!connection)return fallbackPlan(role);if(!Object.hasOwn(GOAL_DEFAULTS,role))return fallbackPlan(role);try{const uid=await connection.verify(connection.client);const [r,u]=await Promise.all([connection.client.from(ROLE_TABLE).select('role,daily,weekly,monthly').eq('role',role),connection.client.from(USER_TABLE).select('daily,weekly,monthly').eq('user_id',uid).maybeSingle()]);if(r.error||u.error)throw r.error||u.error;return choosePlan(role,r.data||[],u.data);}catch{return fallbackPlan(role,'error');}}
export const goalSourceText=p=>p?.source==='personal'?'Yönetici tarafından kişiye özel belirlendi.':p?.source==='role'?'Yönetici tarafından rolüne göre belirlendi.':p?.source==='error'?'Bulut hedefleri alınamadı; varsayılanlar gösteriliyor. Hedef kutlaması beklemede.':'Varsayılan hedefler · kişisel hedefler için güvenli hesabını bağla.';
