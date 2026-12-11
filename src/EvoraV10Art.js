import React from 'react';
import {motion,useReducedMotion} from 'framer-motion';
import {Lock} from 'lucide-react';
import './evora-v10.css';
const root=(process.env.PUBLIC_URL||'')+'/evora-v10/';
const frames=new Set(['inferno','neon','diamond','royal','dragon','crown','fire','bolt','gem']);
const avatars=new Set(['nova','fox','owl','astro','phoenix','neon_sentinel','nova_x','night_fox','crystal_golem','neon_cat','shadow_wolf','emerald_dragon']);
const themes=new Set(['galaxy','ocean','rose','cosmic_horizon','phoenix_sky','classic','emerald','violet','sunset']);
export function V10Asset({id,className='',style,alt='',eager=false}){return <img className={'ev10-asset '+className} src={root+id+'.webp'+(['avatar-nova','avatar-fox'].includes(id)?'?v=10.2':['avatar-owl','avatar-astro','avatar-phoenix'].includes(id)?'?v=10.1':'')} alt={alt} style={style} loading={eager?'eager':'lazy'} decoding="async" draggable={false}/>;}
export function V10Coin({size=58}){const reduced=useReducedMotion();return <motion.span className="ev91-coin ev10-coin" style={{width:size,height:size}} whileHover={reduced?undefined:{rotateY:22,rotateZ:-8,scale:1.12}} aria-hidden="true"><V10Asset id="coin" eager/><i/></motion.span>;}
export function V10Rank({rank}){return <V10Asset id={'rank-'+rank.id} eager/>;}
export function V10Avatar({id}){return avatars.has(id)?<V10Asset id={'avatar-'+id} className="ev10-avatar-art" eager/>:null;}
export function V10Frame({id}){return frames.has(id)?<span className="ev10-frame-layer" aria-hidden="true"><V10Asset id={'frame-'+id} eager/><i/></span>:null;}
export function V10Medal({index=0,earned=true,name=''}){return <span className={'ev9-medal ev10-medal'+(earned?'':' is-locked')} title={name}><V10Asset id={'medal-'+(Math.abs(index)%10)}/>{!earned&&<span className="ev10-lock" aria-hidden="true"><Lock size={13}/></span>}</span>;}
export function V10Chest({kind='daily',opened=false}){return <span className={'ev67-chest-art ev10-chest '+(opened?'opened':'')} aria-hidden="true"><V10Asset id={'chest-'+(kind==='weekly'?'weekly':'daily')+(opened?'-open':'')}/></span>;}
export function V10Product({item}){
 const reduced=useReducedMotion(),{id,type,name,color}=item;
 const asset=frames.has(id)?'frame-'+id:avatars.has(id)?'avatar-'+id:themes.has(id)?'theme-'+id:id==='golden_vanguard'?'rank-gold':id==='stellar_pioneer'?'rank-diamond':'rank-starter';
 const scenery=themes.has(id);
 const themeColors={galaxy:['#15152b','#22213d','#a78bfa'],ocean:['#0c2231','#12394a','#22d3ee'],rose:['#291a2a','#39243b','#fb7185'],classic:['#101c2b','#18314a','#38bdf8'],emerald:['#10291f','#1b4133','#34d399'],violet:['#201b38','#30274c','#b794f6'],sunset:['#332222','#4a2e31','#fb923c']};
 const palette=themeColors[id]||['#101c2b','#18314a',color||'#38bdf8'];
 return <motion.div className={'ev10-product-art '+(scenery?'ev10-scenery':'')+(type==='theme'?' ev101-theme':'')+(type==='background'?' ev101-background':'')} style={{'--preview-bg':palette[0],'--preview-panel':palette[1],'--preview-accent':palette[2]}} whileHover={reduced?undefined:{scale:scenery?1.025:1.045}} transition={{type:'spring',stiffness:180,damping:22}}>
 <V10Asset id={asset} alt={name+' görseli'}/>
 {type==='theme'&&<div className="ev101-mini-ui" aria-hidden="true"><div className="ev101-mini-top"><b>EVORA</b><i/><i/><i/></div><div className="ev101-mini-body"><div className="ev101-mini-nav"><i/><i/><i/><i/></div><div className="ev101-mini-main"><div className="ev101-mini-metrics"><i/><i/><i/></div><div className="ev101-mini-graph">{[28,56,40,76,62,94,73].map((v,i)=><i key={i} style={{height:v+'%'}}/>)}</div><div className="ev101-mini-lines"><i/><i/><i/></div></div></div></div>}
 </motion.div>;
}
export function V10Theme({id}){return themes.has(id)?<V10Asset id={'theme-'+id} className="ev10-theme-thumb"/>:null;}
