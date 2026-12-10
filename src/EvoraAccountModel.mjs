export const STAFF=Object.freeze([
 {username:'admin',name:'Görkem Çadırcı',role:'Admin'},
 {username:'yaren',name:'Yaren Çirci',role:'Evrak Takip'},
 {username:'ozge',name:'Özge Bastırmacı',role:'Evrak Takip'},
 {username:'rabia',name:'Rabia Özdemir',role:'Evrak Takip'},
 {username:'refika',name:'Refika Özbey',role:'Kargo Takip'}
].map(Object.freeze));
export const validUUID=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.trim());
export const validEmail=v=>typeof v==='string'&&v.trim().length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
export const canLink=(username,uid,email)=>STAFF.some(s=>s.username===username&&username!=='admin')&&validUUID(uid)&&validEmail(email);
export function directoryRows(raw){
 if(!Array.isArray(raw)||raw.length!==STAFF.length)throw Error('Hesap listesi doğrulanamadı.');
 return STAFF.map(s=>{const matches=raw.filter(r=>r?.username===s.username);if(matches.length!==1)throw Error('Hesap listesi doğrulanamadı.');const r=matches[0];if(r.user_id!==null&&!validUUID(r.user_id))throw Error('Hesap listesi doğrulanamadı.');return {...s,linked:!!r.user_id,active:r.active===true,confirmed:r.confirmed===true,email:typeof r.email==='string'?r.email:'',devices:Number.isSafeInteger(r.devices)&&r.devices>=0?r.devices:0};});
}
export function accountError(e){const s=String(e?.message||'');if(s.includes('EVORA_ADMIN_REQUIRED'))return 'Yalnızca doğrulanmış yönetici hesabı erişebilir.';if(s.includes('EVORA_AUTH_NOT_VERIFIED'))return 'UUID ve e-posta uyuşmuyor veya e-posta henüz doğrulanmamış.';if(s.includes('EVORA_LINK_CONFLICT'))return 'Mevcut eşleştirme farklı veya pasif. Kayıt değiştirilmedi; yöneticinin SQL kontrolü gerekli.';if(s.includes('EVORA_INVALID_ACCOUNT'))return 'Kullanıcı veya hesap bilgisi geçersiz.';return 'Hesap işlemi tamamlanamadı. V6.8 SQL kurulumunu ve bağlantıyı kontrol edin.';}
