/* global globalThis:readonly */
// A retry for the same form reuses its request id; no client-supplied award amount.
export function nextCargoRequest(previous,payload,uuid=()=>globalThis.crypto.randomUUID()){
 const signature=JSON.stringify(payload,Object.keys(payload).sort());
 if(previous&&previous.signature===signature)return previous;
 if(previous)throw Error('Önce önceki kayıt isteğini aynı bilgilerle tekrar doğrula.');
 return {signature,id:uuid()};
}
export function cargoReceipt(data){
 if(!data||typeof data.cargo_id!=='string'||!data.cargo_id||data.coin!==5||typeof data.replayed!=='boolean')throw Error('Kayıt yanıtı doğrulanamadı. Aynı formu tekrar kaydet.');
 return data;
}
export function coinCargoError(e){const m=String(e?.message||'');
 if(m.includes('EVORA_DUPLICATE_SHIPMENT'))return 'Bu kargo firması ve gönderi numarası zaten kayıtlı. Yeni Coin verilmedi.';
 if(m.includes('EVORA_ADMIN_REQUIRED'))return 'Doğrulanmış admin hesabı gerekli.';
 if(m.includes('EVORA_INVALID_CARGO'))return 'Kargo bilgileri geçersiz.';
 if(m.includes('EVORA_REQUEST_CONFLICT'))return 'Kayıt isteği çakıştı. Kargo listesini kontrol et.';
 return 'Güvenli kayıt sonucu doğrulanamadı. SQL kurulumunu ve hesabını kontrol et; aynı formu tekrar dene.';
}
