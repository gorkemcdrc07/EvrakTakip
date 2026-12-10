export const AVATARS=Object.freeze([
 {id:'initials',name:'Klasik',level:1,color:'#81b8ed',description:'Kendi baş harflerin.'},
 {id:'nova',name:'Nova',level:1,color:'#55d8ff',description:'EVORA’nın küçük teknoloji robotu.'},
 {id:'fox',name:'Kızıl Tilki',level:3,color:'#ffac73',description:'Meraklı ve çevik yol arkadaşı.'},
 {id:'owl',name:'Gece Bilgesi',level:7,color:'#bd9ff7',description:'Dikkatli ve sakin bir gözlemci.'},
 {id:'astro',name:'Astronot',level:12,color:'#79e5dc',description:'Yeni ufuklara doğru.'},
 {id:'phoenix',name:'Anka',level:20,color:'#ffc36f',description:'Işıltılı, efsanevi bir yol arkadaşı.'}
]);
export const avatarFor=(id,level)=>AVATARS.find(a=>a.id===id&&a.level<=level)||AVATARS[0];
export const newlyUnlockedAvatars=(before,after)=>AVATARS.filter(a=>a.level>before&&a.level<=after);
