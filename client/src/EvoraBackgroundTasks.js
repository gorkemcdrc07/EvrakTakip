import React from 'react';
import {create} from 'zustand';
import {createPortal} from 'react-dom';
import {useNavigate} from 'react-router-dom';
import {Loader2,CheckCircle2,AlertCircle,X,ArrowRight} from 'lucide-react';
import useTabStore from './stores/tabStore';
import './evora-background-tasks.css';
let sequence=0;
export const useBackgroundTasks=create(set=>({running:{},notices:[],start:job=>set(s=>({running:{...s.running,[job.id]:job}})),finish:(job,notice)=>set(s=>{const running={...s.running};delete running[job.id];return {running,notices:notice?[...s.notices.slice(-7),notice]:s.notices};}),dismiss:id=>set(s=>({notices:s.notices.filter(n=>n.id!==id)})),clear:()=>set({running:{},notices:[]})}));
export function startBackgroundTask(tabId,path,title){
 const state=useTabStore.getState();const tab=state.tabs.find(t=>t.id===tabId)||state.tabs.find(t=>t.path===path);
 const job={id:++sequence,tabId:tab?.id,path,title}; const owner=localStorage.getItem('username');let done=false;
 if(tab)useBackgroundTasks.getState().start(job);
 return {finish(type,message,notify=true){if(done)return true;done=true;const now=useTabStore.getState();const exists=now.tabs.some(t=>t.id===job.tabId&&t.path===path);const same=owner===localStorage.getItem('username')&&localStorage.getItem('auth')==='true';const away=window.location.pathname.replace(/^\/app/,'')!==path||now.activeTabId!==job.tabId;const show=!!(tab&&exists&&same&&away&&notify);useBackgroundTasks.getState().finish(job,show?{...job,type,message}:null);return !!(show||!exists||!same);}};
}
export default function BackgroundTaskHost(){
 const navigate=useNavigate();const notices=useBackgroundTasks(s=>s.notices);const running=useBackgroundTasks(s=>s.running);const dismiss=useBackgroundTasks(s=>s.dismiss);const tabs=useTabStore(s=>s.tabs);
 React.useEffect(()=>()=>useBackgroundTasks.getState().clear(),[]);
 const visible=notices.filter(n=>tabs.some(t=>t.id===n.tabId));const count=Object.values(running).filter(j=>tabs.some(t=>t.id===j.tabId)).length;
 return createPortal(<aside className="evbg-host" aria-label="Arka plan işlemleri">{count>0&&<div className="evbg-running" role="status"><Loader2 className="evbg-spin" size={17}/><span>{count} işlem devam ediyor</span></div>}{visible.map(n=><article key={n.id} className={'evbg-notice '+(n.type==='error'?'evbg-error':'')} role={n.type==='error'?'alert':'status'}><div className="evbg-emblem">{n.type==='error'?<AlertCircle size={24}/>:<CheckCircle2 size={24}/>}</div><div className="evbg-copy"><small>ARKA PLAN İŞLEMİ</small><strong>{n.title} · {n.type==='error'?'İşlem başarısız':'Hazır'}</strong><p>{n.message}</p><button type="button" onClick={()=>{if(useTabStore.getState().tabs.some(t=>t.id===n.tabId)){useTabStore.getState().setActiveTab(n.tabId);navigate('/app'+n.path);}dismiss(n.id);}}>Sonuçları görüntüle <ArrowRight size={15}/></button></div><button type="button" className="evbg-close" aria-label="Bildirimi kapat" onClick={()=>dismiss(n.id)}><X size={18}/></button></article>)}</aside>,document.body);
}
