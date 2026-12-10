export const SHOP=[
 {id:'inferno',type:'effect',name:'Efsanevi Alev',icon:'🔥',price:350,rarity:'Nadir',color:'#fb923c'},
 {id:'neon',type:'effect',name:'Neon Enerji',icon:'⚡',price:500,rarity:'Nadir',color:'#facc15'},
 {id:'diamond',type:'effect',name:'Elmas Profil',icon:'💎',price:1000,rarity:'Epik',color:'#67e8f9'},
 {id:'royal',type:'effect',name:'Altın Taç',icon:'👑',price:1500,rarity:'Efsanevi',color:'#fbbf24'},
 {id:'galaxy',type:'theme',name:'Galaksi',icon:'🌌',price:2000,rarity:'Efsanevi',color:'#c084fc'},
 {id:'dragon',type:'effect',name:'Ejderha',icon:'🐉',price:3000,rarity:'Efsanevi',color:'#34d399'},
 {id:'ocean',type:'theme',name:'Derin Okyanus',icon:'🌊',price:650,rarity:'Nadir',color:'#22d3ee'},
 {id:'rose',type:'theme',name:'Gece Gülü',icon:'🌹',price:900,rarity:'Epik',color:'#fb7185'},
 {"id":"cosmic_horizon","type":"background","name":"Kozmik Ufuk","icon":"✦","price":1250,"rarity":"Epik","color":"#a9a0ff"},
 {"id":"phoenix_sky","type":"background","name":"Anka Gökyüzü","icon":"☀","price":1800,"rarity":"Efsanevi","color":"#ffb06e"},
 {"id":"golden_vanguard","type":"title","name":"Altın Öncü","icon":"♛","price":900,"rarity":"Epik","color":"#eec576"},
 {"id":"stellar_pioneer","type":"title","name":"Yıldız Kaşifi","icon":"✧","price":1400,"rarity":"Efsanevi","color":"#92e2ff"},
 {"id":"neon_sentinel","type":"premiumAvatar","name":"Neon Muhafız","icon":"⚡","price":1600,"rarity":"Efsanevi","color":"#69f4df"}
];
export function wallet(total,owned=[]){const ids=[...new Set(Array.isArray(owned)?owned:[])].filter(id=>SHOP.some(i=>i.id===id));const earned=Number.isSafeInteger(total)&&total>=0?total*5:0;const spent=SHOP.filter(i=>ids.includes(i.id)).reduce((n,i)=>n+i.price,0);return {owned:ids,earned,spent,balance:Math.max(0,earned-spent)};}
export function purchase(total,owned,id){const w=wallet(total,owned),item=SHOP.find(i=>i.id===id);if(!item)throw Error('Ödül bulunamadı.');if(w.owned.includes(id))throw Error('Bu ödül zaten koleksiyonunda.');if(w.balance<item.price)throw Error('Yeterli EVORA Coin yok.');return [...w.owned,id];}
export function shopChoice(id,type,owned){return SHOP.find(i=>i.id===id&&i.type===type&&owned.includes(id));}
