import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import * as model from '../files/EvoraCargoInputV131.mjs';
const data={
 tarih:'2026-12-16',kargoFirmasi:'YURTİÇİ',gonderiNumarasi:'000123456789',gonderenFirma:'ÖRNEK GÖNDERİCİ ŞİRKETİ',irsaliyeAdi:'REKA',irsaliyeNo:'MML2026000000001-MML2026000000002',odakEvrakNo:'SFR2600000001',evrakAdedi:3
};
const raw=model.encodeCargo(data);
const barcode=v=>{
 if(v==='MML2026000000001'||v==='MML2026000000003')return {key:'irsaliyeNo',no:v};
 if(v==='SFR2600000001')return {key:'odakEvrakNo',no:v};
 try{const j=JSON.parse(v);if(j.no)return {key:'irsaliyeNo',no:j.no};}catch{}
 return null;
};
assert.deepEqual(model.decodeInput(raw,barcode),{kind:'cargo',data});
for(let i=1;i<raw.length;i++)assert.equal(model.objectFrame(raw.slice(0,i)).state,'incomplete');
assert.equal(model.objectFrame(raw).raw,raw);
assert.equal(model.objectFrame('left'+raw+'right').raw,raw);
const escaped=JSON.stringify({a:{b:'} { \\ "'},c:[{d:1}]});
assert.equal(model.objectFrame(escaped).raw,escaped);
assert.equal(model.decodeInput(raw.slice(0,-1),barcode).kind,'incomplete');
assert.throws(()=>model.decodeInput(raw+raw,barcode));
assert.throws(()=>model.readCargoCopy(model.encodeCargo({...data,evrakAdedi:null})));
assert.throws(()=>model.readCargoCopy(model.encodeCargo({...data,evrakAdedi:true})));
assert.throws(()=>model.readCargoCopy(model.encodeCargo({...data,tarih:'2026-02-30'})));
assert.throws(()=>model.validateCargo({...data,irsaliyeNo:'MML123}'}));
assert.equal(model.validateCargo(data).evrak_adedi,3);
assert.equal(model.validateCargo({...data,gonderiNumarasi:'000123'}).gonderi_numarasi,'000123');
assert.equal(model.validateCargo(data,2).evrak_adedi,5);
assert.equal(model.decodeInput('{"no":"MML2026000000003"}',barcode).kind,'document');
assert.equal(model.decodeInput('SFR2600000001',barcode).kind,'document');
console.log('Model: nested JSON, all partial scans, escaped braces, Turkish content, validation, old document QR OK');

// Execute the actual non-JSX component logic in a stubbed React/browser harness.
const code=readFileSync(new URL('../files/KargoBilgisiEkle.js',import.meta.url),'utf8');
const shared=code.slice(code.indexOf('const today ='),code.indexOf('function ExtraDialog'));
const component=code.slice(code.indexOf('    const navigate=useNavigate();'),code.indexOf('    const displayValue=')).replace('const [loading,setLoading]=useState(true);','const [loading,setLoading]=useState(false);');
const makeStorage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
const localStorage=makeStorage();localStorage.setItem('username','refika');
const sessionStorage=makeStorage();
const notifications=[];const calls=[];
const signature=p=>JSON.stringify(p,Object.keys(p).sort());
const nextCargoRequest=(prev,p)=>prev?(prev.signature===signature(p)?prev:(()=>{throw Error('mismatch')})()):{signature:signature(p),id:randomUUID()};
function make(opts={}){
 const hooks={
  useNavigate:()=>()=>{},useTabStore:()=>undefined,usePermissions:()=>({canUseAction:()=>true}),
  useRewards:()=>({coinPilot:true,saveCoinCargo:async(p,id)=>{calls.push({p,id});if(opts.fail)throw Object.assign(Error('network'),{});return {cargo_id:'1',coin:5,replayed:false};}}),
  useRef:v=>({current:v}),useState:v=>[typeof v==='function'?v():v,()=>{}],useEffect:()=>{},
  localStorage,sessionStorage,window:{location:{pathname:'/app/kargo-bilgisi-ekle'}},document:{querySelector:()=>null,hidden:false},
  navigator:{clipboard:{readText:async()=>raw,writeText:async()=>{}}},setTimeout:()=>1,clearTimeout:()=>{},setInterval:()=>1,clearInterval:()=>{},
  parseBarcode:barcode,structured:v=>v.includes('{'),incompleteStructured:v=>model.objectFrame(v).state==='incomplete',evoraToast:(...args)=>notifications.push(args),
  nextCargoRequest,coinAwardText:()=>'',logAudit:async()=>{if(opts.auditFail)throw Error('audit');},supabase:{},console:{...console,error:()=>{},warn:()=>{}},
  ...model
 };
 return new Function(...Object.keys(hooks),'const tabId=undefined;'+shared+component+'\nreturn {dataRef,fieldScanRef,scanBuffer,pendingCoinRequest,handleScan,routeInput,routePaste,fieldKey,save,submit,reset,storePending};')(...Object.values(hooks));
}
let app=make();
app.handleScan(raw);
assert.deepEqual(app.dataRef.current,data);
app.handleScan('MML2026000000001');
assert.equal(app.dataRef.current.evrakAdedi,3);
app.handleScan('MML2026000000003');
assert.equal(app.dataRef.current.evrakAdedi,4);
app.reset();
for(const name of ['irsaliyeNo','odakEvrakNo','gonderiNumarasi','gonderenFirma']){
 app=make();
 for(let i=1;i<raw.length;i++)app.routeInput({target:{name,value:raw.slice(0,i)}});
 assert.equal(app.dataRef.current.gonderiNumarasi,'');
 assert.ok(app.fieldScanRef.current);
 app.routeInput({target:{name,value:raw}});
 assert.deepEqual(app.dataRef.current,data);
 let prevented=false;app.fieldKey({key:'Enter',target:{name},preventDefault:()=>{prevented=true;}});assert.equal(prevented,true);
 assert.equal(app.fieldScanRef.current,null);
 app.reset();
}
app=make();let stopped=false;
app.routePaste({clipboardData:{getData:()=>raw},preventDefault:()=>{stopped=true;}});
assert.ok(stopped);assert.deepEqual(app.dataRef.current,data);app.reset();
app=make({fail:true});app.handleScan(raw);await app.save(2);
assert.equal(app.pendingCoinRequest.current.extra,2);
const pending=app.pendingCoinRequest.current;
let reloaded=make({auditFail:true});
assert.deepEqual(reloaded.dataRef.current,data);assert.equal(reloaded.pendingCoinRequest.current.id,pending.id);
await reloaded.save(0);assert.equal(calls.at(-1).id,pending.id);assert.equal(calls.at(-1).p.evrak_adedi,5);assert.equal(reloaded.pendingCoinRequest.current,null);assert.equal(reloaded.dataRef.current.gonderiNumarasi,'');
assert.equal(calls.length,2);
console.log('Component logic: keyboard-wedge QR in 4 fields, clipboard, duplicate invoice, reload retry with same UUID/extra, audit failure OK');
