export const keyFor = name => 'evrakekle:v129:'+encodeURIComponent(String(name||'').trim().toLocaleLowerCase('tr-TR'));
export const MAX_DRAFTS=20, MAX_TEMPLATES=30, MAX_HISTORY=40;
export const validForm=f=>f&&typeof f.tarih==='string'&&Array.isArray(f.projeler)&&f.projeler.length&&Array.isArray(f.seferler)&&f.seferler.length&&f.projeler.every(p=>p&&typeof p==='object')&&f.seferler.every(s=>s&&typeof s==='object');
const cleanName=s=>String(s||'').trim().slice(0,80);
export const makeDraft=(id,name,form)=>({id,name:cleanName(name)||'Yeni taslak',form,past:[],future:[]});
export function restoreWorkspace(raw,empty,id){
 let data;try{data=JSON.parse(raw||'null');}catch{}
 const drafts=Array.isArray(data?.drafts)?data.drafts.filter(d=>d&&typeof d.id==='string'&&validForm(d.form)).slice(0,MAX_DRAFTS).map(d=>makeDraft(d.id,d.name,d.form)):[];
 if(!drafts.length)drafts.push(makeDraft(id,'Taslak 1',empty));
 const templates=Array.isArray(data?.templates)?data.templates.filter(t=>t&&typeof t.id==='string'&&t.lokasyonid&&Array.isArray(t.projects)&&t.projects.length&&t.projects.every(p=>typeof p==='string')).slice(0,MAX_TEMPLATES).map(t=>({...t,name:cleanName(t.name)})):[];
 return {drafts,activeId:drafts.some(d=>d.id===data?.activeId)?data.activeId:drafts[0].id,templates};
}
export const serializeWorkspace=s=>JSON.stringify({activeId:s.activeId,drafts:s.drafts.map(({id,name,form})=>({id,name,form})),templates:s.templates});
export const activeDraft=s=>s.drafts.find(d=>d.id===s.activeId)||s.drafts[0];
const modify=(s,fn)=>({...s,drafts:s.drafts.map(d=>d.id===s.activeId?fn(d):d)});
export function workspaceReducer(s,a){
 switch(a.type){
 case 'edit':return modify(s,d=>{const next=typeof a.value==='function'?a.value(d.form):a.value;if(!validForm(next)||JSON.stringify(next)===JSON.stringify(d.form))return d;return {...d,form:next,past:[...d.past,d.form].slice(-MAX_HISTORY),future:[]};});
 case 'undo':return modify(s,d=>d.past.length?{...d,form:d.past[d.past.length-1],past:d.past.slice(0,-1),future:[d.form,...d.future].slice(0,MAX_HISTORY)}:d);
 case 'redo':return modify(s,d=>d.future.length?{...d,form:d.future[0],past:[...d.past,d.form].slice(-MAX_HISTORY),future:d.future.slice(1)}:d);
 case 'reset':return modify(s,d=>({...d,form:a.form,past:[],future:[]}));
 case 'switch':return s.drafts.some(d=>d.id===a.id)?{...s,activeId:a.id}:s;
 case 'new':return s.drafts.length<MAX_DRAFTS?{...s,drafts:[...s.drafts,makeDraft(a.id,a.name,a.form)],activeId:a.id}:s;
 case 'rename':return modify(s,d=>({...d,name:cleanName(a.name)||d.name}));
 case 'delete':{const ds=s.drafts.filter(d=>d.id!==a.id);if(ds.length===s.drafts.length)return s;return ds.length?{...s,drafts:ds,activeId:s.activeId===a.id?ds[0].id:s.activeId}:{...s,drafts:[makeDraft(a.newId,'Taslak 1',a.form)],activeId:a.newId};}
 case 'template-add':return s.templates.length<MAX_TEMPLATES?{...s,templates:[...s.templates,a.template]}:s;
 case 'template-delete':return {...s,templates:s.templates.filter(t=>t.id!==a.id)};
 default:return s;
 }
}
export function createTemplate(form,name,id){const projects=[...new Set(form.projeler.map(p=>String(p.projeid||'')).filter(Boolean))];return form.lokasyonid&&projects.length&&cleanName(name)?{id,name:cleanName(name),lokasyonid:String(form.lokasyonid),projects}:null;}
export function applyTemplate(form,t){return {...form,lokasyonid:t.lokasyonid,projeler:t.projects.map(projeid=>({projeid,sefersayisi:''}))};}
export const tripKey=v=>String(v||'').trim().replace(/\s+/g,' ').toUpperCase();
export function replaceDescriptions(form,selected,description,allowed){if(!allowed.includes(description))return form;const keys=new Set(selected);return {...form,seferler:form.seferler.map(s=>tripKey(s.seferno)&&keys.has(tripKey(s.seferno))?{...s,aciklama:description}:s)};}
