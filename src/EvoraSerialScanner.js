import {Usb as CargoUsbIcon, Unplug as CargoUnplugIcon, LoaderCircle as CargoWaitIcon} from 'lucide-react';
import React,{useEffect,useRef,useState} from 'react';
import {takeFrames} from './EvoraSerialFrames.mjs';
import {evoraToast} from './EvoraFeedback';
export default function EvoraSerialScanner({enabled,onScan}){
 const [status,setStatus]=useState('idle');
 const [detail,setDetail]=useState('');
 const [received,setReceived]=useState(0);
 const current=useRef(null), alive=useRef(true), latest=useRef({enabled,onScan});
 latest.current={enabled,onScan};
 const supported=typeof navigator!=='undefined'&&!!navigator.serial;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;const s=current.current;if(s){s.stop=true;clearTimeout(s.timer);if(s.reader)s.reader.cancel().catch(()=>{});}};},[]);
 const connect=async()=>{
  if(current.current||!enabled||!supported)return;
  const s={stop:false,reader:null,port:null,timer:null,buffer:''};current.current=s;setStatus('connecting');setDetail('');setReceived(0);
  let opened=false;
  const emit=raw=>{if(!alive.current||s.stop)return;if(latest.current.enabled){latest.current.onScan(raw);setDetail('Barkod alindi ve ayrıştırıcıya iletildi.');}else evoraToast('warning','Kargo formu aktif degil. Barkodu tekrar okutun.','USB okuyucu');};
  const drain=idle=>{const result=takeFrames(s.buffer,idle);s.buffer=result.rest;result.frames.forEach(emit);if(idle&&s.buffer){s.buffer='';if(alive.current&&!s.stop)evoraToast('warning','Eksik JSON alindi. Barkodu tekrar okutun.','USB okuyucu');}};
  try{
   const ports=await navigator.serial.getPorts();
   s.port=ports.length===1?ports[0]:await navigator.serial.requestPort();if(s.stop)return;
   await s.port.open({baudRate:9600,dataBits:8,stopBits:1,parity:'none',flowControl:'none'});opened=true;if(s.stop)return;
   try{await s.port.setSignals({dataTerminalReady:true,requestToSend:true});}catch(e){console.warn('USB serial control signals',e);}
   if(s.stop)return;setStatus('connected');setDetail('Port acildi. Barkod okutun.');
   const decoder=new TextDecoder('utf-8');s.reader=s.port.readable.getReader();
   while(!s.stop){const {value,done}=await s.reader.read();if(done)break;if(!value)continue;
    setReceived(n=>n+value.byteLength);setDetail('Veri aliniyor.');s.buffer+=decoder.decode(value,{stream:true});clearTimeout(s.timer);
    if(s.buffer.length>262144){s.buffer='';evoraToast('warning','Barkod verisi cok uzun. Tekrar okutun.');continue;}
    drain(false);if(s.buffer)s.timer=setTimeout(()=>drain(true),1200);
   }
   if(!s.stop&&alive.current){evoraToast('warning','USB okuyucu baglantisi kesildi.');}
  }catch(e){if(alive.current&&!s.stop){setDetail(e.name==='NotFoundError'?'Cihaz secilmedi.':`${e.name}: ${e.message}`);if(e.name!=='NotFoundError')evoraToast('error',e.message||'USB baglantisi acilamadi.','USB okuyucu');}}
  finally{clearTimeout(s.timer);if(s.reader){try{s.reader.releaseLock();}catch{}}if(opened){try{await s.port.close();}catch{}}if(current.current===s)current.current=null;if(alive.current)setStatus('idle');}
 };
 const disconnect=()=>{const s=current.current;if(!s)return;s.stop=true;clearTimeout(s.timer);setStatus('closing');if(s.reader)s.reader.cancel().catch(()=>{});};
 return <div className="evora-serial-control" style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',marginTop:10}}>
  <button type="button" className={"evora-btn ev-cargo-usb"+(status==='connected'?' is-connected':'')} disabled={!supported||status==='connecting'||status==='closing'||(!enabled&&status!=='connected')} onClick={status==='connected'?disconnect:connect}><span className="ev-cargo-icon">{status==='connected'?<CargoUnplugIcon size={18}/>:status==='connecting'||status==='closing'?<CargoWaitIcon size={18}/>:<CargoUsbIcon size={18}/>}</span>{status==='connected'?'USB bağlantısını kes':status==='connecting'?'Bağlanıyor…':status==='closing'?'Kapatılıyor…':'USB okuyucuyu bağla'}</button>
  <span className={'evora-status'+(status==='connected'&&enabled?' evora-status--ok':'')} role="status">{!supported?'Edge veya Chrome (HTTPS / localhost) gerekli':status==='connected'?(enabled?'USB bagli - taramaya hazir':'USB bagli - tarama duraklatildi'):'USB seri baglanti (9600 baud)'}</span>
  <span role="status" style={{fontSize:12,color:'var(--ev-muted)'}}>{detail}{received>0?` | ${received} bayt`:''}</span>
 </div>;
}
