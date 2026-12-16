// Local-only simulated RPC. Does not import a database client or persist data.
const roster=[{username:'admin',display_name:'Görkem Çadırcı'},{username:'ozge',display_name:'Özge Bastırmacı'},{username:'yaren',display_name:'Yaren Çirci'},{username:'rabia',display_name:'Rabia Özdemir'}];
const examples=[
 ['Yılbaşı ağacının tepesine genellikle ne konur?','Yıldız','Kalem','Kitap','Saat'],
 ['Bir haftada kaç gün vardır?','7','5','8','10'],
 ['Karın rengi genellikle nedir?','Beyaz','Mavi','Kırmızı','Mor'],
 ['Bir yılda kaç ay bulunur?','12','10','11','13'],
 ['2 + 3 kaç eder?','5','4','6','8'],
 ['Köpek hangi sesi çıkarır?','Hav hav','Miyav','Möö','Cik cik'],
 ['Kedi hangi sesi çıkarır?','Miyav','Hav hav','Möö','Vak vak'],
 ['Yeni yıl hangi ayla başlar?','Ocak','Mart','Haziran','Aralık'],
 ['Bir saatte kaç dakika vardır?','60','30','45','100'],
 ['Bir üçgenin kaç kenarı vardır?','3','4','5','6']
];
const makeQuestion=(x)=>({prompt:x[0],choices:x.slice(1),correct:0});
export function createWinterDemo(me){
 if(!roster.some(p=>p.username===me))throw Error('Prova hesabı geçersiz.');
 const others=roster.filter(p=>p.username!==me);
 const questions=others.flatMap(p=>examples.map((x,i)=>({...makeQuestion(x),author:p.username,name:p.display_name,ordinal:i+1})));
 let own=examples.map(makeQuestion),answers=[],started=false,enabled=true,targetAuthor=null;
 const snapshot=(feedback=null)=>{
  const correct=answers.filter(a=>a.correct).length;
  const board=roster.map((p,i)=>({...p,sort_order:i,published:true,answered:p.username===me?answers.length:0,correct:p.username===me?correct:0})).sort((a,b)=>b.correct-a.correct||a.sort_order-b.sort_order);
  const scores=[...new Set(board.map(p=>p.correct))];board.forEach(p=>p.rank=scores.indexOf(p.correct)+1);
  const sections=others.map((p,i)=>({author:p.username,name:p.display_name,sort_order:i,published:true,answered:answers.filter(a=>a.author===p.username).length,correct:answers.filter(a=>a.author===p.username&&a.correct).length}));
  const q=started&&enabled?questions.find(q=>(!targetAuthor||q.author===targetAuthor)&&!answers.some(a=>a.author===q.author&&a.ordinal===q.ordinal)):null;
  return {me,enabled,ready:true,started,answered:answers.length,correct,total:30,own_total:10,individual_tests:true,feedback,sections,own:own.map(q=>({...q,choices:[...q.choices]})),question:q?{author:q.author,name:q.name,ordinal:q.ordinal,prompt:q.prompt,choices:[...q.choices]}:null,board};
 };
 return async (action,payload={})=>{
  if(action==='state'){if(payload.author)targetAuthor=payload.author;return snapshot();}
  if(action==='demo_reset'){
   if(!['full','pass','fail'].includes(payload.mode))throw Error('Geçersiz prova.');
   answers=[];started=true;enabled=true;targetAuthor=others[0].username;
   if(payload.mode!=='full')for(let i=0;i<9;i++){const q=questions[i];answers.push({author:q.author,ordinal:q.ordinal,correct:i<4});}
   return snapshot();
  }
  if(action==='start'){if(!others.some(p=>p.username===payload.author))throw Error('Geçersiz prova kişisi.');targetAuthor=payload.author;started=true;return snapshot();}
  if(action==='publish'){own=payload.questions;return snapshot();}
  if(action==='pause'||action==='resume'){enabled=action==='resume';return snapshot();}
  if(action==='answer'){
   const q=questions.find(q=>q.author===targetAuthor&&!answers.some(a=>a.author===q.author&&a.ordinal===q.ordinal));
   if(!started||!enabled||!q||q.author!==payload.author||q.ordinal!==payload.ordinal||!Number.isInteger(payload.choice)||payload.choice<0||payload.choice>3)throw Error('Geçersiz prova cevabı.');
   const correct=payload.choice===q.correct;
   answers.push({author:q.author,ordinal:q.ordinal,correct});return snapshot({correct,replayed:false});
  }
  throw Error('Bilinmeyen prova işlemi.');
 };
}
