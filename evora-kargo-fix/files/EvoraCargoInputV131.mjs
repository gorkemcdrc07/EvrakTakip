// EVORA cargo clipboard/QR framing and form validation.
// Transport and invoice numbers remain strings, including leading zeroes.
export const CARGO_FORMAT = 'EVORA_CARGO_V1';
export const STRING_FIELDS = ['tarih','kargoFirmasi','gonderiNumarasi','gonderenFirma','irsaliyeAdi','irsaliyeNo','odakEvrakNo'];
export const REQUIRED = STRING_FIELDS.slice(0,5);
export const split = value=>String(value??'').split('-').map(x=>x.trim()).filter(Boolean);
export const count = (a,b)=>split(a).length+split(b).length;
export const validCount = n=>(typeof n==='number'||typeof n==='string'&&/^\d+$/.test(n.trim()))&&Number.isSafeInteger(Number(n))&&Number(n)>=0&&Number(n)<=2147483647;
export const validDate = value=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
};
export const rawBraces = value=>typeof value==='string'&&/[{}]/.test(value);

// Find the closing brace of the OUTER object, not the first inner brace.
// JSON strings can contain braces, escaped quotes and backslashes.
export function objectFrame(value){
 const text=String(value??''),start=text.indexOf('{');
 if(start<0)return {state:'none'};
 let depth=0,quoted=false,escaped=false;
 for(let i=start;i<text.length;i++){
  const c=text[i];
  if(quoted){
   if(escaped){escaped=false;continue;}
   if(c==='\\'){escaped=true;continue;}
   if(c==='"')quoted=false;
   continue;
  }
  if(c==='"'){quoted=true;continue;}
  if(c==='{'){depth++;continue;}
  if(c==='}'&&--depth===0)return {state:'complete',start,end:i+1,raw:text.slice(start,i+1)};
 }
 return {state:'incomplete',start};
}
export function readCargoCopy(raw){
 let p;
 try{p=typeof raw==='string'?JSON.parse(raw.replace(/^\uFEFF/,'').trim()):raw;}catch{throw Error('Kargo kopyası eksik veya geçersiz JSON. Kopyayı yeniden alın.');}
 if(!p||p.format!==CARGO_FORMAT||!p.data||typeof p.data!=='object'||Array.isArray(p.data))throw Error('Geçersiz EVORA kargo kopyası.');
 const out={};
 for(const key of STRING_FIELDS){
  if(typeof p.data[key]!=='string')throw Error('Eksik veya geçersiz kargo alanı: '+key);
  out[key]=p.data[key].trim();
  if(rawBraces(out[key]))throw Error('Kargo alanında tamamlanmamış barkod verisi var: '+key);
 }
 if(!validDate(out.tarih))throw Error('Geçersiz kargo tarihi.');
 if(!validCount(p.data.evrakAdedi))throw Error('Geçersiz evrak adedi.');
 out.evrakAdedi=Number(p.data.evrakAdedi);
 return out;
}
export const encodeCargo = data=>JSON.stringify({format:CARGO_FORMAT,data});
export function validateCargo(f,extra=0){
 if(!f||!validDate(f.tarih))throw Error('Geçerli bir tarih girin.');
 for(const key of REQUIRED)if(typeof f[key]!=='string'||!f[key].trim())throw Error('Zorunlu kargo alanlarını doldurun.');
 for(const key of STRING_FIELDS)if(typeof f[key]!=='string'||rawBraces(f[key]))throw Error('Tamamlanmamış JSON/barkod verisi var. Barkodu yeniden okutun.');
 if(!validCount(f.evrakAdedi)||!validCount(extra)||!validCount(Number(f.evrakAdedi)+Number(extra)))throw Error('Evrak adedini kontrol edin.');
 return {tarih:f.tarih,kargo_firmasi:f.kargoFirmasi.trim(),gonderi_numarasi:f.gonderiNumarasi.trim(),gonderen_firma:f.gonderenFirma.trim(),irsaliye_adi:f.irsaliyeAdi.trim(),irsaliye_no:f.irsaliyeNo.trim()||null,odak_evrak_no:f.odakEvrakNo.trim()||null,evrak_adedi:Number(f.evrakAdedi)+Number(extra)};
}
export function decodeInput(raw,parseBarcode){
 const text=String(raw??'').replace(/^\uFEFF/,'').trim();
 if(!text)return {kind:'empty'};
 const frame=objectFrame(text);
 if(frame.state==='incomplete')return {kind:'incomplete'};
 if(frame.state==='complete'){
  let parsed;
  try{parsed=JSON.parse(frame.raw);}catch{parsed=null;}
  // Cargo copy is a separate input format, not one invoice code.
  if(parsed?.format===CARGO_FORMAT){
   if(text.slice(0,frame.start).trim()||text.slice(frame.end).trim())throw Error('Bir seferde yalnızca bir tam EVORA kargo kopyası okutun.');
   return {kind:'cargo',data:readCargoCopy(parsed)};
  }
  // Do not permit malformed cargo envelopes to fall through to invoice extraction.
  if(text.includes(CARGO_FORMAT))throw Error('EVORA kargo kopyası okunamadı. Kopyayı yeniden alın.');
 }
 const parsed=parseBarcode(text);
 return parsed&&['irsaliyeNo','odakEvrakNo'].includes(parsed.key)&&typeof parsed.no==='string'&&parsed.no.trim()&&!rawBraces(parsed.no)?{kind:'document',...parsed}:{kind:'invalid'};
}
export function sameCargo(a,b){
 return STRING_FIELDS.every(key=>String(a[key]??'').trim()===String(b[key]??'').trim())&&Number(a.evrakAdedi)===Number(b.evrakAdedi);
}
export const hasCargoData=f=>STRING_FIELDS.slice(1).some(k=>String(f[k]??'').trim())||Number(f.evrakAdedi)>0;
export function readPendingCargo(raw){
 try{
  const p=JSON.parse(raw||'null');
  if(!p||typeof p.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.id)||typeof p.signature!=='string'||!validCount(p.extra))return null;
  const form=readCargoCopy(encodeCargo(p.form));
  const payload=validateCargo(form,p.extra);
  const sig=JSON.stringify(payload,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  if(sig!==p.signature)return null;
  return {...p,form,extra:Number(p.extra)};
 }catch{return null;}
}
