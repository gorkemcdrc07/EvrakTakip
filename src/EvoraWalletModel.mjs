import {SHOP} from './EvoraShopModel.mjs';
export function validateWallet(data){
 if(!data||!['earned','spent','balance'].every(k=>Number.isSafeInteger(data[k])&&data[k]>=0)||data.earned-data.spent!==data.balance||!Array.isArray(data.owned)||!data.prices||typeof data.prices!=='object')throw Error('Cüzdan verisi geçersiz.');
 if(new Set(data.owned).size!==data.owned.length||data.owned.some(id=>!SHOP.some(i=>i.id===id)))throw Error('Koleksiyon verisi geçersiz.');
 const prices={};for(const i of SHOP){if(!Number.isSafeInteger(data.prices[i.id])||data.prices[i.id]<=0)throw Error('Mağaza fiyatı alınamadı.');prices[i.id]=data.prices[i.id];}
 return {...data,prices,owned:[...data.owned]};
}
export function walletError(e){const m=String(e?.message||'');if(m.includes('EVORA_INSUFFICIENT'))return 'Yeterli EVORA Coin yok.';if(m.includes('EVORA_ALREADY_OWNED'))return 'Bu ödül zaten bulut koleksiyonunda.';if(m.includes('EVORA_PRICE_CHANGED'))return 'Fiyat değişti. Tekrar onayla.';if(m.includes('EVORA_NOT_LINKED'))return 'Güvenli hesabını tekrar doğrula.';return 'Bulut cüzdanı işlemi tamamlanamadı. Yeniden bağlan veya SQL kurulumunu kontrol et.';}
