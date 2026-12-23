import {startBackgroundTask} from '../EvoraBackgroundTasks';
import React, { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock3, ReceiptText, RefreshCw, Search, CalendarClock, X, Eye } from "lucide-react";
import { supabase } from "../supabaseClient";
import useTabStore from "../stores/tabStore";
import { EvoraLoading, evoraToast } from "../EvoraFeedback";
import "./evora-tahakkuk-takip.css";

const todayTR = () => new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const dateKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const fromKey = k => new Date(`${k}T12:00:00`);
const shift = (key,days) => { const d=fromKey(key); d.setDate(d.getDate()+days); return dateKey(d); };
const fmtDate = k => k ? fromKey(k).toLocaleDateString("tr-TR") : "—";
const keyStatus = v => String(v||"").toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i");
const paid = r => keyStatus(r.durum)==="odendi";
const status = r => paid(r)?["paid","Ödendi"]:keyStatus(r.durum)==="bulunamadi"?["missing","Bulunamadı"]:["open",r.durum && keyStatus(r.durum)!=="odenecek"?String(r.durum):"Ödenecek"];
const norm = v => String(v??"").toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i");
const fmt = n => n.toLocaleString("tr-TR");

export default function TahakkukTakip({tabId}={}) {
    const navigate=useNavigate();
    const activeId=useTabStore(s=>s.activeTabId);
    const active=!tabId||activeId===tabId;
    const [today,setToday]=useState(todayTR);
    const [rows,setRows]=useState([]);
    const [loading,setLoading]=useState(true);
    const [error,setError]=useState("");
    const [cursor,setCursor]=useState(()=>fromKey(todayTR()));
    const [selectedDate,setSelectedDate]=useState(todayTR);
    const [mode,setMode]=useState("day");
    const [query,setQuery]=useState("");
    const [filter,setFilter]=useState("all");
    const [page,setPage]=useState(1);
    const [pageSize,setPageSize]=useState(8);
    const [detail,setDetail]=useState(null);
    const tableRef=useRef(null);
    const busy=useRef(false);
    const mounted=useRef(false);
    const load=useCallback(async (notify=false)=>{
        if(busy.current)return;
        const bgTask=startBackgroundTask(tabId,'/tahakkuk-takip','Tahakkuk Takip');
        busy.current=true;setLoading(true);setError("");
        try {
            const {data,error:err}=await supabase.from("tahakkuk").select("*").order("odeme_gunu",{ascending:true});
            if(err)throw err;
            const sent=bgTask.finish("success",`${(data||[]).length} tahakkuk kaydı yüklendi.`);if(mounted.current){setRows(data||[]);if(!sent&&notify)evoraToast("success","Tahakkuk takip verileri yenilendi.");}
        } catch(e){if(mounted.current){setError(e?.message||"Veriler alınamadı.");if(!bgTask.finish("error","Tahakkuk verileri alınamadı. Yeniden deneyin."))evoraToast("error","Tahakkuk verileri alınamadı. Yeniden deneyin.");}}
        finally{bgTask.finish("error","Tahakkuk verileri alınamadı.",false);busy.current=false;if(mounted.current)setLoading(false);}
    },[tabId]);
    useEffect(()=>{mounted.current=true;load();return()=>{mounted.current=false;};},[load]);
    useEffect(()=>{const id=setInterval(()=>setToday(todayTR()),30000);return()=>clearInterval(id);},[]);
    useEffect(()=>{if(!active||!tableRef.current)return;const el=tableRef.current;const update=()=>{if(el.clientHeight>0)setPageSize(Math.max(1,Math.floor((el.clientHeight-39)/43)));};update();const ro=new ResizeObserver(update);ro.observe(el);return()=>ro.disconnect();},[active]);
    useEffect(()=>{setPage(1);setDetail(null);},[mode,selectedDate,query,filter]);
    const year=cursor.getFullYear(), month=cursor.getMonth();
    const analytics=useMemo(()=>{
        const open=rows.filter(r=>!paid(r));
        const overdue=open.filter(r=>r.odeme_gunu&&r.odeme_gunu<today);
        const dueToday=open.filter(r=>r.odeme_gunu===today);
        const tomorrow=open.filter(r=>r.odeme_gunu===shift(today,1));
        const next7=open.filter(r=>r.odeme_gunu>today&&r.odeme_gunu<=shift(today,7));
        const upcoming=open.filter(r=>r.odeme_gunu&&r.odeme_gunu>=today).slice().sort((a,b)=>String(a.odeme_gunu).localeCompare(String(b.odeme_gunu))).slice(0,20);
        const days=new Map();rows.forEach(r=>{if(!r.odeme_gunu)return;const d=days.get(r.odeme_gunu)||{open:0,paid:0};d[paid(r)?"paid":"open"]++;days.set(r.odeme_gunu,d);});
        return {overdue,dueToday,tomorrow,next7,upcoming,days};
    },[rows,today]);
    const cells=useMemo(()=>{const start=new Date(year,month,1,12);start.setDate(1-(start.getDay()+6)%7);return Array.from({length:42},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return d;});},[year,month]);
    const base=useMemo(()=>mode==="day"?rows.filter(r=>r.odeme_gunu===selectedDate):analytics[mode]||[],[rows,selectedDate,analytics,mode]);
    const visible=useMemo(()=>base.filter(r=>(filter==="all"||status(r)[0]===filter)&&norm([r.tedarikci_firma,r.aciklama,r.odeme_gunu,status(r)[1]].join(" ")).includes(norm(query))),[base,filter,query]);
    const maxPage=Math.max(1,Math.ceil(visible.length/pageSize)),current=Math.min(page,maxPage);
    const chooseDay=k=>{setSelectedDate(k);setCursor(fromKey(k));setMode("day");setFilter("all");};
    const chooseMode=k=>{setMode(k);setFilter("all");};
    const metrics=[["overdue","Geciken",analytics.overdue.length,AlertTriangle,"Ödeme tarihi geçmiş"],["dueToday","Bugün",analytics.dueToday.length,Clock3,"Bugün ödenecek"],["tomorrow","Yarın",analytics.tomorrow.length,CalendarDays,"Yarın ödenecek"],["next7","7 gün",analytics.next7.length,CalendarClock,"Yaklaşan ödemeler"]];
    const title=mode==="day"?fmtDate(selectedDate):mode==="upcoming"?"Yaklaşan işlemler":metrics.find(m=>m[0]===mode)?.[1];
    return <div className="ev42 evora-workspace">
        <header className="ev42-head"><div><div className="evora-eyebrow">EVORA / FİNANS OPERASYONLARI</div><h1>Tahakkuk Takip</h1><p>Ödeme takvimi, geciken kayıtlar ve yaklaşan işlemler.</p></div><div className="ev42-actions"><button type="button" className="evora-btn" onClick={()=>load(true)} disabled={loading}><RefreshCw/> Yenile</button><button type="button" className="evora-btn evora-btn--primary" onClick={()=>navigate("/app/tahakkuk")}><ReceiptText/> Tahakkuk ekranı</button></div></header>
        <section className="ev42-metrics" aria-label="Ödeme göstergeleri">{metrics.map(([key,label,n,Icon,note])=><button type="button" key={key} className={`ev42-metric ev42-${key} ${mode===key?"is-active":""}`} onClick={()=>chooseMode(key)} aria-pressed={mode===key}><Icon/><div><span>{label}</span><strong>{fmt(n)}</strong><small>{note}</small></div></button>)}</section>
        {error&&<div role="alert" className="ev42-error">Veriler yenilenemedi. {rows.length?"Önceki veriler gösteriliyor. ":""}{error}</div>}
        <div className="ev42-main">
            <section className="ev42-calendar"><header className="ev42-panel-head"><div><h2>Ödeme takvimi</h2><p>Bir tarih seçerek kayıtları inceleyin.</p></div><button type="button" className="evora-btn" onClick={()=>chooseDay(today)}>Bugün</button></header><div className="ev42-month"><button type="button" className="evora-btn" aria-label="Önceki ay" onClick={()=>setCursor(new Date(year,month-1,1,12))}><ChevronLeft/></button><strong>{cursor.toLocaleDateString("tr-TR",{month:"long",year:"numeric"})}</strong><button type="button" className="evora-btn" aria-label="Sonraki ay" onClick={()=>setCursor(new Date(year,month+1,1,12))}><ChevronRight/></button></div><div className="ev42-week">{["Pzt","Sal","Çar","Per","Cum","Cmt","Paz"].map(d=><span key={d}>{d}</span>)}</div><div className="ev42-days">{cells.map(d=>{const k=dateKey(d),c=analytics.days.get(k)||{open:0,paid:0};return <button type="button" key={k} disabled={d.getMonth()!==month} aria-label={`${fmtDate(k)}, ${c.open} bekleyen, ${c.paid} ödendi`} aria-pressed={mode==="day"&&selectedDate===k} className={`ev42-day ${d.getMonth()!==month?"is-out":""} ${k===today?"is-today":""} ${mode==="day"&&k===selectedDate?"is-selected":""}`} onClick={()=>chooseDay(k)}><span>{d.getDate()}</span>{c.open>0&&<small className={k<today?"late":"open"}>{fmt(c.open)} <i>bekleyen</i></small>}{c.paid>0&&<small className="paid">{fmt(c.paid)} <i>ödendi</i></small>}</button>;})}</div><footer className="ev42-calendar-footer"><span className="late">● Geciken</span><span className="open">● Bekleyen</span><span className="paid">● Ödendi</span></footer></section>
            <section className="ev42-list"><header className="ev42-panel-head"><div><h2>{title}</h2><p>{mode==="upcoming"?"En yakın 20 bekleyen kayıt":"Ödeme tarihi ve firma bilgileri"}</p></div><span className="ev42-count">{fmt(base.length)} kayıt</span></header><div className="ev42-modes"><button type="button" className={`evora-btn ${mode==="day"?"is-active":""}`} onClick={()=>chooseMode("day")}>Seçili gün</button><button type="button" className={`evora-btn ${mode==="upcoming"?"is-active":""}`} onClick={()=>chooseMode("upcoming")}>Yaklaşan işlemler</button></div><div className="ev42-searchbar"><div className="ev42-search"><Search size={16}/><input className="evora-field" aria-label="Firma veya açıklama ara" placeholder="Firma veya açıklama ara..." value={query} onChange={e=>setQuery(e.target.value)}/></div><select className="evora-field" aria-label="Ödeme durumu" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Tüm durumlar</option><option value="open">Ödenecek</option><option value="paid">Ödendi</option><option value="missing">Bulunamadı</option></select></div><div className="ev42-table-area" ref={tableRef}><table><colgroup><col style={{width:"38%"}}/><col style={{width:"24%"}}/><col style={{width:"29%"}}/><col style={{width:"9%"}}/></colgroup><thead><tr><th>Firma</th><th>Ödeme günü</th><th>Durum</th><th aria-label="Detay"/></tr></thead><tbody>{visible.slice((current-1)*pageSize,current*pageSize).map(r=>{const [tone,label]=status(r);return <tr key={r.id}><td title={r.tedarikci_firma}><button type="button" className="ev42-firm" onClick={()=>setDetail(r)}>{r.tedarikci_firma||"Firma"}</button></td><td>{fmtDate(r.odeme_gunu)}</td><td><span className={`ev42-status ${tone}`}>{label}</span></td><td><button type="button" className="ev42-eye" aria-label={`${r.tedarikci_firma||"Firma"} detayları`} onClick={()=>setDetail(r)}><Eye size={16}/></button></td></tr>;})}</tbody></table>{!loading&&!visible.length&&<div className="ev42-empty"><CheckCircle2 size={25}/><strong>{error?"Veriler kontrol edilmeli":"Kayıt bulunamadı"}</strong><span>{query||filter!=="all"?"Arama ve durum filtrelerini kontrol edin.":"Bu seçimde gösterilecek tahakkuk yok."}</span></div>}</div><footer className="ev42-pagination"><span>{visible.length?`${(current-1)*pageSize+1}–${Math.min(current*pageSize,visible.length)} / ${fmt(visible.length)}`:"0 kayıt"}</span><div><button type="button" className="evora-btn" disabled={current<=1} aria-label="Önceki sayfa" onClick={()=>setPage(current-1)}><ChevronLeft/></button><strong>{current} / {maxPage}</strong><button type="button" className="evora-btn" disabled={current>=maxPage} aria-label="Sonraki sayfa" onClick={()=>setPage(current+1)}><ChevronRight/></button></div><span>Otomatik</span></footer></section>
        </div>
        {detail&&<section className="ev42-detail" aria-label="Tahakkuk detayı"><header><strong>{detail.tedarikci_firma||"Firma"}</strong><button type="button" className="evora-btn" aria-label="Detayı kapat" onClick={()=>setDetail(null)}><X/></button></header><dl><dt>Ödeme günü</dt><dd>{fmtDate(detail.odeme_gunu)}</dd><dt>Durum</dt><dd>{status(detail)[1]}</dd><dt>Açıklama</dt><dd>{detail.aciklama||"—"}</dd></dl><button type="button" className="evora-btn evora-btn--primary" onClick={()=>navigate("/app/tahakkuk")}><ReceiptText/> Tahakkuk ekranına git</button></section>}
        {loading&&active&&<EvoraLoading message="Tahakkuk takibi hazırlanıyor…" detail="Ödeme tarihleri ve kayıtlar alınıyor."/>}
    </div>;
}
