import React,{useState} from 'react';
import {Check,Lock,Sparkles} from 'lucide-react';
import {AVATARS} from './EvoraAvatarModel.mjs';
import './evora-career-v60.css';
import {V10Avatar} from './EvoraV10Art';
export function AvatarArt({id}){return <V10Avatar id={id}/>;}
export default function AvatarStudio({avatar,level,name,choose}){
 const [preview,setPreview]=useState(null);const shown=AVATARS.find(a=>a.id===preview)||avatar;const locked=shown.level>level;
 return <section className="ev50-panel ev60-studio"><div className="ev60-studio-head"><div><small className="ev54-kicker">KİŞİSEL GÖRÜNÜM</small><h3>Avatar koleksiyonun</h3><p>Seviye atladıkça yeni karakterler ücretsiz açılır.</p></div><span>{AVATARS.filter(a=>a.level<=level).length} / {AVATARS.length} açık</span></div><div className="ev60-studio-body"><div className="ev60-stage" style={{'--avatar-accent':shown.color}}><div className="ev60-stage-orbit"/><div className="ev60-stage-avatar">{shown.id==='initials'?String(name||'EV').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toLocaleUpperCase('tr-TR'):<AvatarArt id={shown.id}/>}</div><small>CANLI ÖNİZLEME</small><h3>{shown.name}</h3><p>{shown.description}</p><button type="button" disabled={locked||avatar.id===shown.id} onClick={()=>choose(shown.id)}>{locked?<><Lock size={16}/> Seviye {shown.level} gerekli</>:avatar.id===shown.id?<><Check size={16}/> Kullanılıyor</>:<><Sparkles size={16}/> Avatarı kullan</>}</button></div><div className="ev60-avatar-grid">{AVATARS.map(a=><button type="button" key={a.id} className={a.id===shown.id?'selected':''} aria-pressed={a.id===shown.id} onClick={()=>setPreview(a.id)} style={{'--avatar-accent':a.color}}><span className="ev60-card-art">{a.id==='initials'?'Aa':<AvatarArt id={a.id}/>}</span><strong>{a.name}</strong><small>{a.level>level?<><Lock size={12}/> Seviye {a.level}</>:a.id===avatar.id?<><Check size={12}/> Kullanılıyor</>:'Açık'}</small></button>)}</div></div></section>;
}
