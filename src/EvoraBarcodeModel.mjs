const norm = raw => String(raw ?? '').normalize('NFKC').replace(/[“”„‟]/g,'"').replace(/[‘’]/g,"'").replace(/[\u200B-\u200D\uFEFF\u00AD]/g,'').replace(/[\u0000-\u001f\u007f\s]+/g,' ').trim();
const invoice = s => /^[A-Z0-9]{15,16}$/i.test(s) && /[A-Z]/i.test(s) && /\d/.test(s);
const sfr = s => /^SFR[A-Z0-9]+$/i.test(s);
const field = /^(no|irsaliye[ _-]*(?:no|numaras[ıi])|document[ _-]*no|despatch[ _-]*no)$/i;
export const structured = s => /[{}<>]|\b(?:senaryo|ettn|vkntckn|avkntckn|irsaliye[ _-]*no|documentno|no\s*[:=.])\b/i.test(norm(s));
export function parseBarcode(raw){
 const t=norm(raw).replace(/^\][A-Za-z][0-9]/,'').trim(); if(!t)return null;
 const result=(no,key)=>({no:no.toUpperCase(),key});
 const candidates=new Set(); let explicit=false;
 const add=v=>{if(typeof v==='string'&&invoice(v.trim()))candidates.add(v.trim().toUpperCase());};
 try{const j=JSON.parse(t);const visit=(x,depth=0)=>{if(!x||typeof x!=='object'||depth>8)return;for(const [k,v] of Object.entries(x)){if(field.test(k)){explicit=true;add(v);}else if(v&&typeof v==='object')visit(v,depth+1);}};visit(j);}catch{}
 for(const m of t.matchAll(/(?:^|[\s,{;|&?])['"]?(?:no|irsaliye[ _-]*(?:no|numaras[ıi])|document[ _-]*no|despatch[ _-]*no)['"]?\s*[:.=]\s*['"]?([A-Z0-9]+)(?![A-Z0-9])/gi)){explicit=true;add(m[1]);}
 for(const m of t.matchAll(/<(?:[\w.-]+:)?(?:no|irsaliyeNo|documentNo|despatchNo)\b[^>]*>\s*([A-Z0-9]+)\s*</gi)){explicit=true;add(m[1]);}
 // UBL DespatchAdvice: only the root-level ID, before other nested components.
 const ubl=t.match(/<(?:[\w.-]+:)?DespatchAdvice\b[^>]*>\s*(?:(?:<\?[^>]*\?>|<!--[\s\S]*?-->|<(?:[\w.-]+:)?(?:UBLVersionID|CustomizationID|ProfileID)\b[^>]*>[^<]*<\/(?:[\w.-]+:)?(?:UBLVersionID|CustomizationID|ProfileID)>)[\s]*)*<(?:[\w.-]+:)?ID\b[^>]*>\s*([A-Z0-9]+)\s*</i);if(ubl){explicit=true;add(ubl[1]);}
 if(candidates.size===1)return result([...candidates][0],'irsaliyeNo');
 if(candidates.size>1||explicit||structured(t))return null;
 if(sfr(t))return result(t,'odakEvrakNo'); if(invoice(t))return result(t,'irsaliyeNo');
 const tokens=t.match(/[A-Z0-9]+/gi)||[];const matches=[...new Set(tokens.filter(x=>invoice(x)||sfr(x)).map(x=>x.toUpperCase()))];
 if(matches.length!==1)return null;return result(matches[0],sfr(matches[0])?'odakEvrakNo':'irsaliyeNo');
}
export function incompleteStructured(raw){const t=norm(raw);return t.includes('{')&&!t.includes('}') || /<(?:[\w.-]+:)?DespatchAdvice\b/i.test(t)&&!/<\/(?:[\w.-]+:)?DespatchAdvice\s*>/i.test(t);}
