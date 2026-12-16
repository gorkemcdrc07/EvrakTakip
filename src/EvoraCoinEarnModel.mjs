/* global globalThis:readonly */
// A retry for the same form reuses its request id; no client-supplied award amount.
export function nextCargoRequest(previous,payload,uuid=()=>globalThis.crypto.randomUUID()){
 const signature=JSON.stringify(payload,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 if(previous&&previous.signature===signature)return previous;
 if(previous)throw Error('Önce önceki kayıt isteğini aynı bilgilerle tekrar doğrula.');
 return {signature,id:uuid()};
}
export function cargoReceipt(data){
 if(!data||typeof data.cargo_id!=='string'||!data.cargo_id||![0,5].includes(data.coin)||typeof data.replayed!=='boolean')throw Error('Kayıt yanıtı doğrulanamadı. Aynı formu tekrar kaydet.');
 return data;
}
export function coinCargoError(e){const m=String(e?.message||'');
 if(m.includes('EVORA_DUPLICATE_SHIPMENT'))return 'Bu kargo firması ve gönderi numarası zaten kayıtlı. Yeni Coin verilmedi.';
 if(m.includes('EVORA_ADMIN_REQUIRED')||m.includes('EVORA_ROLE_REQUIRED'))return 'Bu kayıt için doğrulanmış yetkili hesap gerekli.';
 if(m.includes('EVORA_DUPLICATE_DOCUMENT'))return 'Bu evrak içeriği daha önce kaydedildi. Yeni Coin verilmedi; evrak listesini kontrol et.';
 if(m.includes('EVORA_INVALID_DOCUMENT'))return 'Evrak, proje veya sefer bilgileri geçersiz.';
 if(m.includes('EVORA_INVALID_CARGO'))return 'Kargo bilgileri geçersiz.';
 if(m.includes('EVORA_REQUEST_CONFLICT'))return 'Kayıt isteği çakıştı. Kargo listesini kontrol et.';
 return 'Güvenli kayıt sonucu doğrulanamadı. SQL kurulumunu ve hesabını kontrol et; aynı formu tekrar dene.';
}

export function documentReceipt(data){if(!data||typeof data.document_id!=='string'||!data.document_id||!Number.isSafeInteger(data.coin)||data.coin<0||data.coin>500||typeof data.replayed!=='boolean')throw Error('Evrak yanıtı doğrulanamadı. Aynı formu tekrar kaydet.');return data;}
export const coinAwardText=r=>!r?'':r.replayed?' · Önceki kayıt doğrulandı':r.coin?` · +${r.coin} EC`:' · Günlük Coin sınırına ulaşıldı';
