import React, {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {motion,AnimatePresence,useReducedMotion} from 'framer-motion';
import {TreePine,Star,Trophy,Gift,Play,Check,ChevronRight,ChevronLeft,X,RefreshCw,PenLine,Lock,Pause,ArrowLeft,Snowflake} from 'lucide-react';
import {unifiedClient} from './EvoraUnifiedAuth';
import {usePermissions} from './permissions/PermissionContext';
import tree from './evora-winter-tree.webp';
import './evora-winter-v127.css';
import {createWinterDemo} from './EvoraWinterV127Demo.mjs';

const allowed={admin:'admin',ozge:'evrak_takip',yaren:'evrak_takip',rabia:'evrak_takip'};
const OWN_TOTAL=10, QUIZ_TOTAL=30, STAR_THRESHOLD=5;
const VIDEOS={pass:'pLMkZRZOEes',fail:'elpe5v_fvg4'};
const reactionLine=correct=>correct?'Eri lan Seyid!':'Seni hiç sevmedim Ceylin!';
const getSection=(data,author)=>data?.sections?.find(x=>x.author===author)||null;
function speakReaction(correct){
 try{if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
 const u=new window.SpeechSynthesisUtterance(reactionLine(correct));u.lang='tr-TR';u.rate=1;u.pitch=correct?1.2:.92;
 const voice=window.speechSynthesis.getVoices().find(v=>v.lang.toLowerCase().startsWith('tr'));
 if(!voice)return;u.voice=voice;window.speechSynthesis.cancel();window.speechSynthesis.speak(u);
 }catch(e){/* Speech is optional; the caption is always shown. */}
}
function stopSpeech(){try{window.speechSynthesis?.cancel();}catch{}}
function Mascot({cat,correct}){
 const mood=correct===true?'happy':correct===false?'sad':'idle';
 return <div className={`ew128-mascot ${cat?'cat':'dog'} ${mood}`} aria-label={cat?'Kedi':'Köpek'}>
 <svg viewBox="0 0 120 144" aria-hidden="true">
 <ellipse cx="60" cy="133" rx="43" ry="8" fill="#07121b" opacity=".5"/>
 <path d="M83 108 Q112 107 109 81" fill="none" stroke={cat?'#dc9a59':'#a76c43'} strokeWidth="12" strokeLinecap="round" className="ew128-tail"/>
 <ellipse cx="60" cy="108" rx="31" ry="28" fill={cat?'#edb777':'#c68c58'}/><ellipse cx="60" cy="112" rx="18" ry="20" fill="#fff0d8"/>
 <ellipse cx="40" cy="128" rx="15" ry="8" fill={cat?'#ffe2b4':'#edc39c'}/><ellipse cx="80" cy="128" rx="15" ry="8" fill={cat?'#ffe2b4':'#edc39c'}/>
 {cat?<><path d="M25 59 L19 13 Q20 6 28 12 L49 31 M72 31 L94 12 Q102 6 101 16 L95 59" fill="#f0b776" stroke="#b7753d" strokeWidth="2"/><path d="M27 38 L25 21 L39 33 M81 33 L95 21 L93 38" fill="#f99c9e"/></>:<><path d="M32 29 Q7 23 6 58 Q4 84 22 85 Q35 80 40 46 M88 29 Q113 23 114 58 Q116 84 98 85 Q85 80 80 46" fill="#92532f" stroke="#66391f" strokeWidth="2"/></>}
 <ellipse cx="60" cy="59" rx="41" ry="38" fill={cat?'#f2bf81':'#ddb080'} stroke={cat?'#c98a4e':'#a96d44'} strokeWidth="2"/>
 {cat?<><path d="M48 28 L53 42 M60 24 V40 M72 28 L67 42" stroke="#b97439" strokeWidth="4" strokeLinecap="round"/><path d="M24 69 L5 65 M25 75 L5 79 M96 69 L115 65 M95 75 L115 79" stroke="#624838" strokeWidth="1.7" strokeLinecap="round"/></>:<ellipse cx="78" cy="47" rx="18" ry="20" fill="#a66a42"/>}
 <ellipse cx="49" cy="77" rx="17" ry="13" fill="#fff4df"/><ellipse cx="71" cy="77" rx="17" ry="13" fill="#fff4df"/>
 {mood==='happy'?<path d="M36 55 Q44 45 51 55 M69 55 Q76 45 84 55" stroke="#282d34" strokeWidth="4" strokeLinecap="round" fill="none"/>:<><ellipse cx="44" cy="55" rx="5" ry="7" fill="#282d34"/><ellipse cx="76" cy="55" rx="5" ry="7" fill="#282d34"/><circle cx="45" cy="53" r="1.7" fill="white"/><circle cx="77" cy="53" r="1.7" fill="white"/>{mood==='sad'&&<path d="M34 47 L48 42 M72 42 L86 47" stroke="#73492e" strokeWidth="3" strokeLinecap="round"/>}</>}
 <path d="M53 69 Q60 65 67 69 L60 76 Z" fill={cat?'#bb6371':'#332b2b'}/>
 {mood==='happy'?<path d="M50 79 Q60 93 70 79" fill="#a74652" stroke="#733c38" strokeWidth="2"/>:mood==='sad'?<path d="M50 84 Q60 75 70 84" stroke="#73492e" strokeWidth="2.5" fill="none" strokeLinecap="round"/>:<path d="M50 78 Q56 84 60 78 Q64 84 70 78" stroke="#73492e" strokeWidth="2" fill="none"/>}
 <path d="M26 98 Q60 107 94 98 L89 111 Q60 119 31 111 Z" fill={cat?'#d53542':'#137451'}/><circle cx="60" cy="111" r="7" fill="#ffe098" stroke="#a77b32" strokeWidth="2"/>
 </svg>{correct!==null&&<span className="ew128-mascot-emote" aria-hidden="true">{correct?'✦':'…'}</span>}</div>;
}
const empty=()=>Array.from({length:OWN_TOTAL},()=>({prompt:'',choices:['','','',''],correct:null}));
const alphabet=['A','B','C','D'];
const flakes=Array.from({length:34},(_,i)=>({left:`${(i*31.73)%100}%`,size:2+(i%5),delay:`-${i*.69}s`,duration:`${8+(i%9)}s`,opacity:.25+(i%6)*.11}));
const errorText=e=>e?.code==='PGRST202'||e?.code==='42883'?'Etkinlik veritabanı henüz kurulmadı. Yöneticinize bildirin.':e?.message||'Bağlantı kurulamadı. Tekrar deneyin.';
async function rpc(action,payload={}){
 if(!unifiedClient)throw Error('Güvenli oturum bulunamadı.');
 const {data,error}=await unifiedClient.rpc('evora_winter_v127',{p_action:action,p_payload:payload});
 if(error)throw error;
 if(!data||!Array.isArray(data.board)||!data.me)throw Error('Etkinlik verisi doğrulanamadı.');
 if(data.total!==QUIZ_TOTAL||data.own_total!==OWN_TOTAL||!Array.isArray(data.sections)||data.individual_tests!==true)throw Error('V127.4 SQL güncellemesi henüz kurulmadı.');
 return data;
}
function Snow(){return <div className="ew127-snow" aria-hidden="true">{flakes.map((f,i)=><i key={i} style={{left:f.left,width:f.size,height:f.size,animationDelay:f.delay,animationDuration:f.duration,opacity:f.opacity}}/>)}</div>}
function WinterTree({data,quiz=false,section=null,feedback=null}){
 const reduced=useReducedMotion();
 const board=data?.board||[];
 const ranked=board.filter(p=>p.answered>0);
 const rankGroups=ranked.reduce((acc,p)=>{(acc[p.rank]|| (acc[p.rank]=[])).push(p);return acc;},{});
 const score=section?.correct||0;
 const star=quiz&&score>=STAR_THRESHOLD;
 const name=board.find(p=>p.username===data?.me)?.display_name||'Katılımcı';
 const mood=feedback?feedback.correct:null;
 return <div className={`ew127-tree ${star?'ew128-star-achieved':''}`} aria-label="Yılbaşı ağacı">
   <img src={tree} alt="Altın yıldızlı, karla kaplı ve hediyelerle süslü yılbaşı ağacı" draggable="false"/>
   <span className="ew127-tree-star" aria-hidden="true"/>
   {[0,1,2,3,4,5,6,7,8,9].map((n)=><span key={n} className="ew127-twinkle" aria-hidden="true" style={{left:`${[56,44,64,37,72,26,52,78,20,58][n]}%`,top:`${[14,23,27,36,44,49,53,60,67,72][n]}%`,animationDelay:`${n*.37}s`}}/>)}
   {quiz?<><motion.div className={`ew127-tree-marker ew127-you ${star?'ew128-winner':''}`} initial={false} animate={{top:`${74-Math.min(score,STAR_THRESHOLD)/STAR_THRESHOLD*65.5}%`,left:star?'57.4%':'56%'}} transition={reduced?{duration:0}:{type:'spring',stiffness:85,damping:16}}><Star size={17}/><span>{name}</span><b>{score}/{OWN_TOTAL}</b></motion.div>
   <div className="ew128-mascots"><Mascot cat correct={mood}/><Mascot cat={false} correct={mood}/></div>
   <AnimatePresence>{feedback&&<motion.div key={`${feedback.question.author}-${feedback.question.ordinal}`} className={`ew128-speech ${feedback.correct?'happy':'sad'}`} initial={reduced?false:{opacity:0,y:10,scale:.9}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0}} role="status">{reactionLine(feedback.correct)}</motion.div>}</AnimatePresence></>:
    <AnimatePresence>{ranked.map(p=>{const group=rankGroups[p.rank];const i=group.findIndex(g=>g.username===p.username);return <motion.div key={p.username} className={`ew127-tree-marker ${p.rank===1?'ew127-gold':''}`} initial={{opacity:0}} animate={{opacity:1,top:`${22+(p.rank-1)*15}%`,left:`${50+(i-(group.length-1)/2)*Math.min(23,80/group.length)}%`}} exit={{opacity:0}} transition={reduced?{duration:0}:{type:'spring',stiffness:85,damping:16}}><b>{p.rank}</b><span>{p.display_name}</span></motion.div>})}</AnimatePresence>}
   <div className="ew127-tree-caption">{quiz?(star?'YILDIZA ULAŞTIN!':`${section?.name||'Ekip'} · ${score}/5 yıldız hedefi`):'2027 · Yılbaşı ağacı'}</div>
 </div>;
}
function Board({data}){
 return <section className="ew127-board"><h2><Trophy size={24}/> Liderlik Tablosu</h2><p>Doğru cevap sayısına göre canlı sıralama</p>
 {data.board.map(p=><div key={p.username} className={`ew127-rankrow ${p.username===data.me?'ew127-self':''}`}><span className={`ew127-medal ew127-medal-${p.answered?p.rank:0}`}>{p.answered?p.rank:'–'}</span><div><strong>{p.display_name}</strong><small>{p.answered===QUIZ_TOTAL?'Test tamamlandı':p.answered?`${p.answered}/${QUIZ_TOTAL} soru`:'Henüz başlamadı'}</small></div><span className="ew127-score"><Star size={15}/>{p.correct*10} <small>puan</small></span></div>)}
 <div className="ew127-my-score"><div><small>Senin skorun</small><strong>{data.correct*10}</strong></div><div><small>Sıralaman</small><strong>{data.answered?`${data.board.find(p=>p.username===data.me)?.rank}.`:'—'}</strong></div></div><small className="ew127-muted">Eşit doğru sayısında sıra paylaşılır.</small></section>;
}
function WinterModal({onClose,username,demo=false}){
 const [data,setData]=useState(null),[view,setView]=useState('home'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[draft,setDraft]=useState(empty),[step,setStep]=useState(0),[selected,setSelected]=useState(null),[feedback,setFeedback]=useState(null),[confirm,setConfirm]=useState(false),[result,setResult]=useState(null),[sound,setSound]=useState(true);
 const mounted=useRef(true),lock=useRef(false),dialog=useRef(null),closeRef=useRef(null),authorRef=useRef(null);
 const reduced=useReducedMotion();
 const demoApi=useRef(null);
 if(demo&&!demoApi.current)demoApi.current=createWinterDemo(username);
 const [voiceNotice,setVoiceNotice]=useState('');
 const invoke=async(action,payload={},quiet=false)=>{
  if(lock.current)return null;
  lock.current=true;if(!quiet){setBusy(true);setError('');}
  try{const next=demo?await demoApi.current(action,payload):await rpc(action,payload);if(next.me!==username)throw Error('Oturum değişti. Etkinliği yeniden açın.');if(mounted.current)setData(next);return next;}
  catch(e){if(mounted.current)setError(errorText(e));return null;}
  finally{lock.current=false;if(mounted.current&&!quiet)setBusy(false);}
 };
 // Keep focus inside the modal and restore to the opener on close.
 useEffect(()=>{
  mounted.current=true;const prev=document.activeElement;const previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';closeRef.current?.focus();
  return()=>{mounted.current=false;stopSpeech();document.body.style.overflow=previousOverflow;if(prev?.isConnected)prev.focus();};
 },[]);
 useEffect(()=>{void invoke('state');},[]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{if(view!=='home'&&view!=='board'&&view!=='picker')return;const timer=setInterval(()=>{void invoke('state',{},true);},12000);return()=>clearInterval(timer);},[view]); // eslint-disable-line react-hooks/exhaustive-deps
 const changeView=v=>{stopSpeech();setResult(null);setFeedback(null);setSelected(null);setConfirm(false);setView(v);};
 const close=()=>{if(lock.current)return;onClose();};
 const keydown=e=>{if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const nodes=[...dialog.current.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(n=>n.getClientRects().length);if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};
 const openEditor=()=>{setDraft(old=>empty().map((q,i)=>data.own[i]||old[i]||q));setStep(data.own.length<OWN_TOTAL?data.own.length:0);changeView('editor');};
 const patch=(key,val)=>{setConfirm(false);setDraft(old=>old.map((q,i)=>i===step?{...q,[key]:val}:q));};
 const valid=q=>q.prompt.trim().length>=5&&q.prompt.length<=240&&q.choices.every(v=>v.trim().length>0&&v.length<=100)&&new Set(q.choices.map(v=>v.trim().toLocaleLowerCase('tr-TR'))).size===4&&Number.isInteger(q.correct)&&q.correct>=0&&q.correct<4;
 const publish=async()=>{if(draft.length!==OWN_TOTAL||!draft.every(valid))return;if(!confirm){setConfirm(true);return;}const next=await invoke('publish',{questions:draft});if(next)changeView('home');};
 const start=async author=>{const section=getSection(data,author);if(!data.enabled||!section?.published||section.answered>=OWN_TOTAL)return;const next=await invoke('start',{author});if(next?.question?.author===author){authorRef.current=author;changeView('quiz');}else if(next)setError('Bu testte yanıtlanacak soru kalmadı.');};
 const refresh=()=>invoke('state',view==='quiz'&&authorRef.current?{author:authorRef.current}:{});
 const showTests=()=>changeView(data.answered===QUIZ_TOTAL?'done':'picker');
 const answer=async()=>{const q=data.question;if(selected===null||!q||busy)return;const next=await invoke('answer',{author:q.author,ordinal:q.ordinal,choice:selected});if(next&&mounted.current){const correct=next.feedback?.correct===true;setFeedback({correct,question:q,choice:selected});setSelected(null);if(sound&&!next.feedback?.replayed)speakReaction(correct);}};
 const completed=feedback?getSection(data,feedback.question.author):null;
 const completedSection=completed?.answered===OWN_TOTAL?completed:null;
 const next=()=>{stopSpeech();if(completedSection){setResult(completedSection);setFeedback(null);setView('reaction');return;}setFeedback(null);if(data.answered===QUIZ_TOTAL)changeView('done');};
 useEffect(()=>{if(view!=='quiz'||!completedSection)return;const timer=window.setTimeout(()=>{stopSpeech();setResult(completedSection);setFeedback(null);setView('reaction');},2600);return()=>window.clearTimeout(timer);},[view,completedSection]);
 const continueAfterResult=()=>changeView(data.answered===QUIZ_TOTAL?'done':'picker');
 const runDemo=async mode=>{if(!demo)return;const next=await invoke('demo_reset',{mode});if(next?.question){authorRef.current=next.question.author;changeView('quiz');}};
 const testVoice=correct=>{if(!demo)return;try{const has=window.speechSynthesis?.getVoices().some(v=>v.lang.toLowerCase().startsWith('tr'));if(!has){setVoiceNotice('Türkçe ses bulunamadı. Windows konuşma ayarlarından Türkçe ses ekleyin.');return;}speakReaction(correct);setVoiceNotice('Seslendirme istendi. Duyduğun sesi kontrol et.');}catch{setVoiceNotice('Tarayıcı seslendirmeyi başlatamadı.');}};
 const own=draft[step],q=feedback?.question||data?.question;
 const section=view==='reaction'?result:getSection(data,q?.author);
 return createPortal(<div className="ew127-overlay" role="dialog" aria-modal="true" aria-labelledby="ew127-title" onKeyDown={keydown} ref={dialog}>
  <Snow/>
  <header className="ew127-header"><div className="ew127-brand"><TreePine size={26}/><span>EVORA</span><small>2027 ÖZEL</small></div><div className="ew127-head-actions">{data&&view!=='home'&&<button onClick={()=>changeView('home')} disabled={busy}><ArrowLeft size={17}/> Etkinlik</button>}<button onClick={refresh} disabled={busy} aria-label="Yenile" title="Yenile"><RefreshCw size={18}/></button><button ref={closeRef} onClick={close} disabled={busy} aria-label="Etkinliği kapat"><X size={22}/></button></div></header>
  <main className="ew127-main">
   {demo&&<div className="ew129-demo-notice" role="status"><strong>YEREL PROVA · Gerçek puan yazılmaz</strong><span>Örnek sorular gerçek kişisel bilgi değildir. Doğru şık A; diğerleri yanlış. Testi tekrar açınca sıfırlanır.</span></div>}
   {!data?<section className="ew127-panel ew127-wait"><TreePine size={60}/><h1 id="ew127-title">Yılbaşı Tanıma Testi</h1><p>{error||'Etkinlik yükleniyor…'}</p>{error&&<button className="ew127-primary" onClick={()=>invoke('state')} disabled={busy}>Tekrar dene</button>}</section>:
    <><div className="ew127-layout"><WinterTree data={data} quiz={view==='quiz'||view==='reaction'} section={section} feedback={view==='quiz'?feedback:null}/>
    <motion.section key={view} className={`ew127-panel ew127-${view}`} initial={reduced?false:{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.32}}>
     {error&&<div className="ew127-error" role="alert">{error}<button onClick={()=>setError('')} aria-label="Hatayı kapat"><X size={16}/></button></div>}
     {view==='home'&&<><div className="ew127-ribbon"><Snowflake size={19}/> 2027 · EKİBE ÖZEL <Snowflake size={19}/></div><h1 id="ew127-title">Yılbaşı<br/>Tanıma Testi</h1><div className="ew127-divider"><Star size={19}/></div><p className="ew127-lead">Ekip arkadaşlarını ne kadar tanıyorsun?<br/>Doğru cevaplarla ağacın zirvesine yüksel.</p><div className="ew127-ready"><span>Hazırlık durumu</span><strong>{data.board.filter(p=>p.published).length} / 4 kişi</strong><div>{data.board.map(p=><span key={p.username} className={p.published?'is-ready':''}>{p.published?<Check size={15}/>:<Lock size={13}/>} {p.display_name}</span>)}</div></div>{!data.enabled&&<p className="ew127-note">Etkinlik yönetici tarafından duraklatıldı.</p>}
      <div className="ew127-buttons"><button className="ew127-primary" onClick={showTests} disabled={busy||(!data.enabled&&!data.sections.some(p=>p.answered===OWN_TOTAL))}><Play size={20}/>{data.answered===QUIZ_TOTAL?'Sonucumu gör':'Testleri görüntüle'}</button><button className="ew127-secondary" onClick={()=>changeView('board')}><Trophy size={20}/> Liderlik tablosu</button></div>
      <button className="ew127-author-button" onClick={openEditor} disabled={busy||(!data.enabled&&data.own.length<OWN_TOTAL)}><PenLine size={18}/> {data.own.length===OWN_TOTAL?'Sorularımı görüntüle':data.own.length?`Kalan ${OWN_TOTAL-data.own.length} sorumu hazırla`:'Kendi 10 sorumu hazırla'} <ChevronRight size={18}/></button><p className="ew127-muted">Sorularını yayınlayan her kişinin testi hemen açılır. Kendi testini çözemezsin.</p>{demo&&<div className="ew129-demo-controls"><strong>Hızlı prova</strong><button className="ew127-secondary" disabled={busy} onClick={()=>runDemo('full')}>30 soruyu baştan çöz</button><button className="ew127-secondary" disabled={busy} onClick={()=>runDemo('pass')}>5 doğru videosu (son soru A)</button><button className="ew127-secondary" disabled={busy} onClick={()=>runDemo('fail')}>4 doğru videosu (son soru B)</button><div className="ew129-demo-voices"><button type="button" className="ew127-secondary" onClick={()=>testVoice(true)}>Doğru sesini dene</button><button type="button" className="ew127-secondary" onClick={()=>testVoice(false)}>Yanlış sesini dene</button></div>{voiceNotice&&<small role="status">{voiceNotice}</small>}</div>}{!demo&&data.me==='admin'&&<button className="ew127-admin" onClick={()=>invoke(data.enabled?'pause':'resume')} disabled={busy}><Pause size={14}/> {data.enabled?'Etkinliği duraklat':'Etkinliği aç'}</button>}</>}
     {view==='picker'&&<><div className="ew127-ribbon"><Gift size={18}/> KİŞİYE ÖZEL TESTLER</div><h1 id="ew127-title">Kimi ne kadar tanıyorsun?</h1><p>Hazır olan herhangi bir testi seç. Her kişi 10 soru, 100 puan.</p><div className="ew130-picker">{data.sections.map(p=>{const done=p.answered===OWN_TOTAL;return <button type="button" key={p.author} className={`ew130-person ${done?'done':p.published?'ready':'locked'}`} disabled={busy||(!done&&(!p.published||!data.enabled))} onClick={()=>{if(done){setResult(p);setView('reaction');}else void start(p.author);}}><span className="ew130-person-icon">{done?<Trophy size={24}/>:p.published?<Gift size={24}/>:<Lock size={24}/>}</span><span className="ew130-person-copy"><strong>{p.name}</strong><small>{done?`${p.correct}/10 doğru · ${p.correct*10} puan`:p.published?`${p.answered}/10 soru · ${p.answered?'Devam et':'Teste başla'}`:'Sorular hazırlanıyor'}</small><span className="ew130-mini-track"><i style={{width:`${p.answered/OWN_TOTAL*100}%`}}/></span></span><span className="ew130-person-action">{done?(p.correct>=STAR_THRESHOLD?<Star size={23}/>:<Check size={23}/>):p.published?<Play size={22}/>:<Lock size={20}/>}</span></button>;})}</div><div className="ew127-my-score"><div><small>Toplam skor</small><strong>{data.correct*10} / 300</strong></div><div><small>Hazır test</small><strong>{data.sections.filter(p=>p.published).length}/3</strong></div></div><button className="ew127-secondary" onClick={()=>changeView('home')}><ArrowLeft size={18}/> Etkinliğe dön</button></>}
     {view==='board'&&<><h1 className="ew127-sr" id="ew127-title">Liderlik Tablosu</h1><Board data={data}/></>}
     {view==='editor'&&<><div className="ew127-ribbon"><PenLine size={18}/> SORU ATÖLYESİ</div><h1 id="ew127-title">Kendini anlat!</h1><p>Ekibin seni ne kadar tanıyor? 10 soru yaz, her soruya dört şık gir ve doğru olanı seç. Özel veya hassas bilgiler paylaşma.</p><div className="ew127-steps">{draft.map((item,i)=><button className={`${i===step?'current':''} ${valid(item)?'complete':''}`} key={i} onClick={()=>{setStep(i);setConfirm(false);}}>{valid(item)?<Check size={16}/>:i+1}</button>)}</div><fieldset disabled={step<data.own.length||busy||!data.enabled} className="ew127-editor-fields"><label>Soru {step+1}<textarea maxLength={240} value={own.prompt} onChange={e=>patch('prompt',e.target.value)} placeholder="Örneğin: En sevdiğim içecek hangisi?"/></label><p className="ew127-muted">{draft.filter(valid).length}/{OWN_TOTAL} soru hazır · Doğru şıkkın yanındaki daireyi işaretle.</p>{own.choices.map((v,i)=><label className={`ew127-option-edit ${own.correct===i?'is-correct':''}`} key={i}><input type="radio" name="ew127-correct" checked={own.correct===i} onChange={()=>patch('correct',i)} aria-label={`${alphabet[i]} doğru şık`}/><b>{alphabet[i]}</b><input type="text" maxLength={100} value={v} onChange={e=>patch('choices',own.choices.map((x,j)=>i===j?e.target.value:x))} placeholder={`${alphabet[i]} şıkkı`}/></label>)}</fieldset><div className="ew127-buttons"><button className="ew127-secondary" disabled={step===0||busy} onClick={()=>{setStep(step-1);setConfirm(false);}}><ChevronLeft size={18}/> Önceki</button>{step<OWN_TOTAL-1?<button className="ew127-primary" onClick={()=>setStep(step+1)} disabled={busy}>Sonraki <ChevronRight size={18}/></button>:data.own.length<OWN_TOTAL&&<button className="ew127-primary" onClick={publish} disabled={busy||!draft.every(valid)||!data.enabled}>{confirm?'Onayla ve yayınla':'Soruları yayınla'} <Check size={18}/></button>}</div>{confirm&&<p className="ew127-note">Yayınlanan sorular değiştirilemez. Onaylıyor musun?</p>}{data.own.length===OWN_TOTAL&&<p className="ew127-note"><Check size={16}/> 10 sorun yayınlandı ve kilitlendi.</p>}{data.own.length>0&&data.own.length<OWN_TOTAL&&<p className="ew127-note">İlk {data.own.length} sorun korunuyor. Kalan {OWN_TOTAL-data.own.length} soruyu tamamla.</p>}</>}
     {view==='quiz'&&<><div className="ew127-ribbon"><Star size={18}/> YILBAŞI ÖZEL TESTİ</div><h1 id="ew127-title">{q?.name||'Ekip'} · Ne kadar tanıyorsun?</h1><div className="ew127-quiz-track" role="progressbar" aria-label="Test ilerlemesi" aria-valuemin={0} aria-valuemax={QUIZ_TOTAL} aria-valuenow={data.answered}><div className="ew127-quiz-track-head"><b>{q?.name||'Ekip'} · Soru {q?.ordinal||OWN_TOTAL}/{OWN_TOTAL}</b><span>{Math.round(data.answered/QUIZ_TOTAL*100)}%</span></div><div className="ew127-quiz-segments" aria-hidden="true">{Array.from({length:QUIZ_TOTAL},(_,i)=><i key={i} className={i<data.answered?'complete':i===data.answered?'current':''}/>)}</div></div><div className="ew127-quiz-info"><span>{section?.correct||0}/{OWN_TOTAL} doğru · {data.answered}/{QUIZ_TOTAL} tamamlandı</span><strong><Star size={18}/> {data.correct*10} puan</strong></div><button type="button" className="ew128-sound" aria-pressed={sound} onClick={()=>{if(sound)stopSpeech();setSound(v=>!v);}}>{sound?'Karakter sesi: açık':'Karakter sesi: kapalı'}</button>{q?<><h2 className="ew127-question">{q.prompt}</h2><div className="ew127-choices">{q.choices.map((v,i)=><button key={i} className={`${selected===i?'selected':''} ${feedback?.choice===i?(feedback.correct?'correct':'incorrect'):''}`} disabled={busy||!!feedback||!data.enabled} onClick={()=>setSelected(i)}><b>{alphabet[i]}</b><span>{v}</span>{feedback?.choice===i&&feedback.correct?<Check size={20}/>:<i/>}</button>)}</div></>:<p className="ew127-note">{data.enabled?'Soru bulunamadı. Yenile ile durumunu kontrol et.':'Etkinlik duraklatıldı.'}</p>}
     {feedback?<div className={`ew127-feedback ${feedback.correct?'success':''}`} role="status">{feedback.correct?<><Star size={26}/> Doğru! +10 puan <span className="ew127-burst" aria-hidden="true">✦ ✧ ✦</span></>:<>Bu sefer olmadı. Sıradaki soruya geçelim.</>}</div>:null}
     <div className="ew127-buttons"><button className="ew127-secondary" onClick={()=>changeView('home')} disabled={busy}>Daha sonra devam et</button>{feedback?<button className="ew127-primary" onClick={next}>{completedSection?'Bölüm sonucunu gör':data.answered===QUIZ_TOTAL?'Sonucu gör':'Sonraki soru'} <ChevronRight size={18}/></button>:<button className="ew127-primary" onClick={answer} disabled={busy||selected===null||!q||!data.enabled}>{busy?'Kontrol ediliyor…':'Cevabı onayla'} <Check size={18}/></button>}</div></>}
     {view==='reaction'&&result&&<><div className={`ew127-ribbon ${result.correct>=STAR_THRESHOLD?'ew128-pass':''}`}>{result.correct>=STAR_THRESHOLD?'YILDIZA ULAŞTIN':'BÖLÜM TAMAMLANDI'}</div><h1 id="ew127-title">{result.name} · {result.correct}/{OWN_TOTAL} doğru</h1><p>{result.correct>=STAR_THRESHOLD?'Harika! Bu bölümde yıldızı kazandın.':'Bu bölümde yıldız için 5 doğru gerekiyordu.'}</p><div className="ew128-video"><iframe title="Yılbaşı bölüm tepki videosu" src={`https://www.youtube-nocookie.com/embed/${result.correct>=STAR_THRESHOLD?VIDEOS.pass:VIDEOS.fail}?autoplay=1&playsinline=1&rel=0`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/></div><p className="ew127-muted">Video otomatik açılmazsa oynat düğmesine basabilirsin.</p><div className="ew127-buttons"><a className="ew127-secondary ew128-video-link" href={`https://www.youtube.com/shorts/${result.correct>=STAR_THRESHOLD?VIDEOS.pass:VIDEOS.fail}`} target="_blank" rel="noopener noreferrer">YouTube'da aç</a><button className="ew127-primary" onClick={continueAfterResult}>{data.answered===QUIZ_TOTAL?'Genel sonucumu gör':'Testlere dön'} <ChevronRight size={18}/></button></div></>}
     {view==='done'&&<><div className="ew127-final-star"><Trophy size={54}/></div><div className="ew127-ribbon">TEST TAMAMLANDI</div><h1 id="ew127-title">Tebrikler!</h1><p>Ekibini ne kadar tanıdığını gösterdin.</p><div className="ew127-final-score">{data.correct}<small>/ {QUIZ_TOTAL} doğru</small></div><div className="ew127-my-score"><div><small>Toplam puanın</small><strong>{data.correct*10}</strong></div><div><small>Şu anki sıran</small><strong>{data.board.find(p=>p.username===data.me)?.rank}.</strong></div></div><div className="ew128-section-results">{data.sections.map(section=><button key={section.author} type="button" className="ew127-secondary" onClick={()=>{setResult(section);setView('reaction');}}><Star size={16}/> {section.name} · {section.correct}/{OWN_TOTAL}</button>)}</div><button className="ew127-primary" onClick={()=>changeView('board')}><Trophy size={20}/> Ağaçtaki sıralamamı gör</button></>}
    </motion.section></div></>}
  </main><footer className="ew127-footer"><Gift size={15}/> EVORA · Birlikte daha güzel yıllara <span>Etkinlik puanları XP / Coin değildir.</span></footer>
 </div>,document.body);
}
export default function EvoraWinterV127(){
 const {username,access,loading}=usePermissions();const [open,setOpen]=useState(false);
 const [demo,setDemo]=useState(false);
 const canDemo=process.env.NODE_ENV==='development'&&username==='admin'&&access?.role==='admin';
 if(loading||!access||access.active===false||!Object.prototype.hasOwnProperty.call(allowed,username)||allowed[username]!==access.role)return null;
 return <><button type="button" className="ew127-launch" onClick={()=>{setDemo(false);setOpen(true);}} title="Yılbaşı Tanıma Testi" aria-label="Yılbaşı Tanıma Testi"><TreePine size={21}/><span>Yılbaşı</span><i aria-hidden="true"/></button>{canDemo&&<button type="button" className="ew129-demo-launch" onClick={()=>{setDemo(true);setOpen(true);}} title="Yalnızca yerel geliştirme: örnek sorularla prova">Prova</button>}{open&&(!demo||canDemo)&&<WinterModal key={`${username}-${demo?'demo':'live'}`} username={username} demo={demo} onClose={()=>setOpen(false)}/>}</>;
}
