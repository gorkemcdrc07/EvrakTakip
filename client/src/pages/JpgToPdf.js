import {awardCompletedOperation,operationOwner,hashOperationBlob} from '../EvoraOperationRewardsV130';
import React,{useEffect,useRef,useState} from 'react';
import {UploadCloud,Image as ImageIcon,Trash2,ArrowUp,ArrowDown,Download,FileCheck,ShieldCheck,FileImage} from 'lucide-react';
import useDarkMode from '../hooks/useDarkMode';
import {evoraToast} from '../EvoraFeedback';
import EvoraConfirm from '../EvoraConfirm';
import {LIMITS,validateFile,loadBrowserImage,checkDimensions,createImagePdf,pdfFilename} from './EvoraImagePdf.mjs';
import '../evora-file-tools.css';
import './evora-image-pdf.css';
const mb=bytes=>(bytes/1024/1024).toFixed(2);
export default function JpgToPdf(){
 useDarkMode();
 const [items,setItems]=useState([]),[busy,setBusy]=useState(''),[progress,setProgress]=useState(0),[drag,setDrag]=useState(false),[confirm,setConfirm]=useState(false),[orientation,setOrientation]=useState('auto'),[quality,setQuality]=useState('high'),[name,setName]=useState('EVORA-Gorseller'),[result,setResult]=useState(null);
 const input=useRef(null),locked=useRef(false),alive=useRef(true),urls=useRef(new Set()),serial=useRef(0),lastName=useRef('EVORA-Gorseller'),downloadTimers=useRef(new Map());
 useEffect(()=>{alive.current=true;const owned=urls.current,timers=downloadTimers.current;return()=>{alive.current=false;owned.forEach(u=>URL.revokeObjectURL(u));owned.clear();timers.forEach((timer,url)=>{clearTimeout(timer);URL.revokeObjectURL(url);});timers.clear();};},[]);
 const toast=(type,message,title)=>{if(alive.current)evoraToast(type,message,title);};
 const release=url=>{URL.revokeObjectURL(url);urls.current.delete(url);};
 const total=items.reduce((s,x)=>s+x.size,0);
 async function addFiles(files){
  if(locked.current){toast('warning','Devam eden işlemin bitmesini bekleyin.');return;}
  const incoming=Array.from(files||[]);if(!incoming.length)return;
  locked.current=true;setBusy('Görseller kontrol ediliyor');setProgress(0);toast('info',`${incoming.length} dosya kontrol ediliyor.`,'Görseller hazırlanıyor');
  const accepted=[],errors=[];let bytes=total;
  try{
   for(let i=0;i<incoming.length;i++){
    if(!alive.current)return;const f=incoming[i];let url;
    try{const issue=validateFile(f,items.length+accepted.length,bytes);if(issue)throw Error(issue);url=URL.createObjectURL(f);urls.current.add(url);const img=await loadBrowserImage(url);if(!alive.current)return;checkDimensions(img.naturalWidth,img.naturalHeight);accepted.push({id:++serial.current,name:f.name,size:f.size,url,w:img.naturalWidth,h:img.naturalHeight,fingerprint:await hashOperationBlob(f).catch(()=>null)});bytes+=f.size;}
    catch(e){if(url)release(url);errors.push(`${f.name}: ${e.message||'okunamadı'}`);}
    if(alive.current)setProgress(Math.round((i+1)*100/incoming.length));
   }
   if(!alive.current)return;
   if(accepted.length){setItems(prev=>[...prev,...accepted]);setResult(null);toast('success',`${accepted.length} görsel listeye eklendi.`,'Dosyalar hazır');}
   if(errors.length)toast(accepted.length?'warning':'error',`${errors.length} dosya eklenemedi. ${errors[0]}${errors.length>1?' (+ diğerleri)':''}`,'Format / dosya kontrolü');
  }finally{locked.current=false;if(alive.current){setBusy('');setProgress(0);}}
 }
 function move(i,dir){if(locked.current)return;const next=i+dir;if(next<0||next>=items.length)return;setItems(prev=>{const arr=[...prev];[arr[i],arr[next]]=[arr[next],arr[i]];return arr;});setResult(null);toast('info',`Görsel ${next+1}. sıraya taşındı.`,'Sayfa sırası güncellendi');}
 function remove(it){if(locked.current)return;release(it.url);setItems(prev=>prev.filter(x=>x.id!==it.id));setResult(null);toast('info',`${it.name} listeden kaldırıldı.`,'Görsel kaldırıldı');}
 function clear(){if(locked.current)return;items.forEach(it=>release(it.url));setItems([]);setResult(null);setConfirm(false);toast('info','Tüm görseller listeden kaldırıldı. Orijinal dosyalar korunuyor.','Liste temizlendi');}
 function download(blob,filename){const url=URL.createObjectURL(blob);const anchor=document.createElement('a');try{anchor.href=url;anchor.download=filename;document.body.appendChild(anchor);anchor.click();const timer=setTimeout(()=>{URL.revokeObjectURL(url);downloadTimers.current.delete(url);},60000);downloadTimers.current.set(url,timer);}catch(e){URL.revokeObjectURL(url);throw e;}finally{anchor.remove();}}
 async function makePdf(){
  const rewardOwner=operationOwner();
  if(locked.current)return;if(!items.length){toast('warning','PDF oluşturmak için önce görsel ekleyin.');return;}
  locked.current=true;setBusy('PDF oluşturuluyor');setProgress(0);setResult(null);toast('info',`${items.length} sayfa hazırlanıyor.`,'PDF dönüştürme başladı');
  try{const {jsPDF}=await import('jspdf');const blob=await createImagePdf({items,orientation,quality:quality==='high'?.96:.84,PDF:jsPDF,isActive:()=>alive.current,onProgress:(i,n)=>{if(alive.current)setProgress(Math.round(i*100/n));}});if(!alive.current)return;const filename=pdfFilename(name);setResult({blob,filename,pages:items.length});void awardCompletedOperation('jpg_pdf',items.map(it=>it.fingerprint).filter(Boolean),0,rewardOwner);try{download(blob,filename);toast('success',`${items.length} sayfa · ${mb(blob.size)} MB. İndirme başlatıldı.`,'PDF başarıyla oluşturuldu');}catch(e){toast('warning','PDF hazır. Tekrar indir düğmesini kullanın.','İndirme başlatılamadı');}}
  catch(e){toast('error',e.message||'PDF oluşturulamadı. Görselleri kontrol edip yeniden deneyin.','Dönüştürme başarısız');}
  finally{locked.current=false;if(alive.current){setBusy('');setProgress(0);}}
 }
 function changeSetting(setter,value,message){setter(value);setResult(null);toast('info',message,'PDF ayarı güncellendi');}
 return <div className="evora-workspace evft-page ev74-pdf">
  <header className="evft-head"><div><div className="evora-eyebrow">EVORA / DOSYA ARAÇLARI</div><h1>Görsel → PDF</h1><p>Görselleri tek bir PDF dosyasına dönüştürün.</p></div><button type="button" className="evora-btn" disabled={!!busy||!items.length} onClick={()=>setConfirm(true)}><Trash2/> Temizle</button></header>
  <input ref={input} type="file" multiple hidden disabled={!!busy} accept=".jpg,.jpeg,.png,.webp,.bmp,.gif,.avif,image/jpeg,image/png,image/webp,image/bmp,image/gif,image/avif" onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';void addFiles(files);}}/>
  <button type="button" className={`evft-drop ${drag?'is-drag':''} ${items.length?'is-compact':''}`} aria-disabled={!!busy} onClick={()=>busy?toast('warning','Devam eden işlemin bitmesini bekleyin.'):input.current?.click()} onDragOver={e=>{e.preventDefault();if(!busy)setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);void addFiles(e.dataTransfer.files);}}><UploadCloud/><span><strong>Görselleri buraya sürükleyin</strong><small>JPG, JPEG, PNG, WebP, BMP, GIF, AVIF · En fazla {LIMITS.count} görsel · 20 MB / dosya</small></span><span className="evft-pick">Görsel seç</span></button>
  <div className="evft-metrics"><span><strong>{items.length}</strong> sayfa</span><span><strong>{mb(total)} MB</strong> kaynak</span><small><ShieldCheck size={15}/> Dosyalar cihazınızda işlenir.</small></div>
  <div className="ev74-settings"><label>PDF adı<input value={name} maxLength={100} disabled={!!busy} onChange={e=>{setName(e.target.value);setResult(null);}} onBlur={()=>{if(lastName.current!==name){lastName.current=name;toast('info',pdfFilename(name),'Dosya adı güncellendi');}}}/></label><label>Sayfa yönü<select value={orientation} disabled={!!busy} onChange={e=>changeSetting(setOrientation,e.target.value,'Sayfa yönü değiştirildi.')}><option value="auto">Otomatik</option><option value="portrait">Dikey A4</option><option value="landscape">Yatay A4</option></select></label><label>Kalite<select value={quality} disabled={!!busy} onChange={e=>changeSetting(setQuality,e.target.value,'Görsel kalitesi değiştirildi.')}><option value="high">Yüksek</option><option value="small">Daha küçük dosya</option></select></label></div>
  {busy&&<div className="ev74-progress" role="status" aria-live="polite"><div><strong>{busy}…</strong><span>%{progress}</span></div><progress value={progress} max="100"/></div>}
  <section className="evft-panel evft-grow"><div className="evft-panel-head"><strong><FileImage size={17}/> Sayfa sırası</strong><small>Her görsel bir sayfa · Oran korunur</small></div><div className="evft-scroll evft-image-grid">{items.map((it,i)=><article key={it.id} className="evft-image"><div className="evft-image-preview"><img src={it.url} alt={it.name} loading="lazy"/><span>{i+1}</span></div><strong title={it.name}>{it.name}</strong><small>{it.w} × {it.h} px · {mb(it.size)} MB</small><div className="evora-actions"><button type="button" className="evora-btn" aria-label="Yukarı taşı" disabled={!!busy||i===0} onClick={()=>move(i,-1)}><ArrowUp/></button><button type="button" className="evora-btn" aria-label="Aşağı taşı" disabled={!!busy||i===items.length-1} onClick={()=>move(i,1)}><ArrowDown/></button><button type="button" className="evora-btn evora-btn--danger" aria-label="Görseli kaldır" disabled={!!busy} onClick={()=>remove(it)}><Trash2/></button></div></article>)}{!items.length&&<div className="evft-empty"><ImageIcon size={42}/><h2>PDF için görsel ekleyin</h2><p>Görselleriniz burada sıralanabilir. Hareketli GIF için tek görüntü kullanılır; Word, Excel, HEIC ve TIFF desteklenmez.</p></div>}</div>
  {result&&<div className="ev74-result"><FileCheck size={24}/><div><strong>{result.filename}</strong><small>{result.pages} sayfa · {mb(result.blob.size)} MB · PDF hazır</small></div><button type="button" className="evora-btn" onClick={()=>{try{download(result.blob,result.filename);toast('success','İndirme yeniden başlatıldı.','PDF indiriliyor');}catch(e){toast('error','Tarayıcı indirmeyi başlatamadı.');}}}><Download/> Tekrar indir</button></div>}
  <footer className="evft-footer"><small>{items.length?'PDF, seçtiğiniz sayfa sırasıyla oluşturulur.':'Görsel ekleyerek başlayın.'}</small><button type="button" className="evora-btn evora-btn--primary" disabled={!!busy||!items.length} onClick={makePdf}><Download/> PDF oluştur ve indir</button></footer></section>
  {confirm&&<EvoraConfirm title="Tüm görseller kaldırılsın mı?" message="Liste temizlenecek; orijinal dosyalar silinmeyecek." danger confirmLabel="Temizle" onCancel={()=>{setConfirm(false);toast('info','Görseller korundu.','Temizleme iptal edildi');}} onConfirm={clear}/>}
 </div>;
}
