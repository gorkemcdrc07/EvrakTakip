export const SYNC_FIELDS=['theme','effect','greeting','motivation','summary'];
const THEMES=new Set(['classic','emerald','violet','sunset']);
const EFFECTS=new Set(['none','fire','bolt','gem','crown']);
export function syncPrefs(p={}){return {theme:THEMES.has(p.theme)?p.theme:'classic',effect:EFFECTS.has(p.effect)?p.effect:'none',greeting:p.greeting!==false,motivation:p.motivation!==false,summary:p.summary!==false};}
export const normalizeUser=v=>String(v||'').trim().toLocaleLowerCase('tr-TR');
export const matchesAccount=(link,uid,username)=>!!link&&link.user_id===uid&&link.active===true&&normalizeUser(link.legacy_username)===normalizeUser(username)&&!!normalizeUser(username);
export function publicKeyOnly(key){if(typeof key!=='string')return false;if(key.startsWith('sb_publishable_'))return true;try{const s=key.split('.');if(s.length!==3)return false;return JSON.parse(atob(s[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon';}catch{return false;}}
