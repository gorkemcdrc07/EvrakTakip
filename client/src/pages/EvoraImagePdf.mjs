export const LIMITS=Object.freeze({count:40,fileBytes:20*1024*1024,totalBytes:100*1024*1024,maxPixels:40_000_000,maxEdge:4096});
const extensions=/\.(jpe?g|png|webp|bmp|gif|avif)$/i;
const mime=/^image\/(jpeg|jpg|png|webp|bmp|x-ms-bmp|gif|avif)$/i;
export function validateFile(file, count, bytes){
 if(!file||!extensions.test(file.name||'')||(file.type&&!mime.test(file.type)))return 'Desteklenmeyen görsel formatı';
 if(!file.size)return 'Dosya boş';
 if(file.size>LIMITS.fileBytes)return 'Dosya 20 MB sınırını aşıyor';
 if(count>=LIMITS.count)return 'En fazla 40 görsel eklenebilir';
 if(bytes+file.size>LIMITS.totalBytes)return 'Toplam 100 MB sınırı aşıldı';
 return '';
}
export function fitPage(w,h,pw,ph,margin=24){
 if(![w,h,pw,ph].every(n=>Number.isFinite(n)&&n>0)||Math.min(pw,ph)<=margin*2)throw Error('Geçersiz sayfa boyutu');
 const k=Math.min((pw-2*margin)/w,(ph-2*margin)/h);return {x:(pw-w*k)/2,y:(ph-h*k)/2,w:w*k,h:h*k};
}
export function pageOrientation(mode,w,h){return mode==='auto'?(w>h?'landscape':'portrait'):mode==='landscape'?'landscape':'portrait';}
export function pdfFilename(name){const safe=String(name||'').trim().replace(/\.pdf$/i,'').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').replace(/[. ]+$/g,'').slice(0,100);return (safe||'EVORA-Gorseller')+'.pdf';}
export function loadBrowserImage(url){return new Promise((resolve,reject)=>{const img=document.createElement('img');const timer=setTimeout(()=>{img.onload=null;img.onerror=null;img.removeAttribute('src');reject(Error('Görsel okunamadı (zaman aşımı)'));},15000);img.onload=()=>{clearTimeout(timer);if(!img.naturalWidth||!img.naturalHeight)reject(Error('Geçersiz görsel'));else resolve(img);};img.onerror=()=>{clearTimeout(timer);reject(Error('Görsel bozuk veya tarayıcı formatı desteklemiyor'));};img.src=url;});}
export function checkDimensions(w,h){if(!w||!h||w*h>LIMITS.maxPixels)throw Error('Görsel 40 megapiksel sınırını aşıyor veya geçersiz');}
export function rasterize(img,quality=.94){
 const w=img.naturalWidth,h=img.naturalHeight;checkDimensions(w,h);const scale=Math.min(1,LIMITS.maxEdge/Math.max(w,h));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
 try{const ctx=canvas.getContext('2d');if(!ctx)throw Error('Görsel işleme başlatılamadı');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/jpeg',quality);if(!data.startsWith('data:image/jpeg;base64,'))throw Error('Görsel PDF için hazırlanamadı');return {data,w:canvas.width,h:canvas.height};}finally{canvas.width=canvas.height=1;}
}
export async function createImagePdf({items,orientation='auto',quality=.94,PDF,onProgress=()=>{},isActive=()=>true}){
 if(!items.length)throw Error('Önce görsel ekleyin');let pdf;
 for(let i=0;i<items.length;i++){
 if(!isActive())throw Error('İşlem iptal edildi');
 const img=await loadBrowserImage(items[i].url);if(!isActive())throw Error('İşlem iptal edildi');const image=rasterize(img,quality);const orient=pageOrientation(orientation,image.w,image.h);
 if(i===0)pdf=new PDF({unit:'pt',format:'a4',orientation:orient,compress:true});else pdf.addPage('a4',orient);
 const fit=fitPage(image.w,image.h,pdf.internal.pageSize.getWidth(),pdf.internal.pageSize.getHeight());pdf.addImage(image.data,'JPEG',fit.x,fit.y,fit.w,fit.h,undefined,'FAST');onProgress(i+1,items.length);await new Promise(resolve=>setTimeout(resolve,0));
 }
 if(!isActive())throw Error('İşlem iptal edildi');const blob=pdf.output('blob');if(!blob||blob.size<100)throw Error('PDF çıktısı boş');return blob;
}
