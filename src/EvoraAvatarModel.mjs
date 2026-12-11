export const AVATARS=Object.freeze([
 {id:'initials',name:'Klasik',level:1,color:'#81b8ed',description:'Kendi baş harflerin.'},
 {id:'nova',name:'Nova',level:1,color:'#55d8ff',description:'EVORA’nın küçük teknoloji robotu.'},
 {id:'fox',name:'Kızıl Tilki',level:3,color:'#ffac73',description:'Meraklı ve çevik yol arkadaşı.'},
 {id:'owl',name:'Gece Bilgesi',level:7,color:'#bd9ff7',description:'Dikkatli ve sakin bir gözlemci.'},
 {id:'astro',name:'Astronot',level:12,color:'#79e5dc',description:'Yeni ufuklara doğru.'},
 {id:'phoenix',name:'Anka',level:20,color:'#ffc36f',description:'Işıltılı, efsanevi bir yol arkadaşı.'},
 {"id":"nova_x","name":"Nova X","level":5,"color":"#b49af8","description":"Gelişmiş mor enerji çekirdeğine sahip robot."},
 {"id":"night_fox","name":"Gece Tilkisi","level":10,"color":"#91a8ee","description":"Ay ışığının gizemli gezgini."},
 {"id":"crystal_golem","name":"Kristal Golem","level":15,"color":"#55e5db","description":"Zümrüt kristallerle güçlenen koruyucu."},
 {"id":"neon_cat","name":"Neon Kedi","level":25,"color":"#d28bff","description":"Geleceğin neon ışıklı teknoloji kaşifi."},
 {"id":"shadow_wolf","name":"Gölge Kurt","level":35,"color":"#8eb5f5","description":"Karanlıkta yol gösteren sadık muhafız."},
 {"id":"emerald_dragon","name":"Zümrüt Ejder","level":50,"color":"#75e8a4","description":"Efsanevi zümrüt pullu ejderha."}
]);
export const avatarFor=(id,level)=>AVATARS.find(a=>a.id===id&&a.level<=level)||AVATARS[0];
export const newlyUnlockedAvatars=(before,after)=>AVATARS.filter(a=>a.level>before&&a.level<=after);
