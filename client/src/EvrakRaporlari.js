import {awardCompletedOperation,operationOwner} from './EvoraOperationRewardsV130';
import {startBackgroundTask} from './EvoraBackgroundTasks';
import React, { useEffect, useMemo, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "./supabaseClient";
import {
  ResponsiveContainer,
  AreaChart, Area,
  PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid,
  Tooltip as ReTooltip,
} from "recharts";
import {FiHome,FiRefreshCw,FiX,FiTrendingUp,FiFileText,FiCheckCircle,FiAlertTriangle,FiActivity,FiDownload} from 'react-icons/fi';
import ExcelJS from 'exceljs';
import {saveAs} from 'file-saver';
import {EvoraLoading,evoraToast} from './EvoraFeedback';
import {usePermissions} from './permissions/PermissionContext';
import {ReportMetric,ReportChart,ReportBars} from './EvoraReportUI';

const fmt = (n) => Number(n || 0).toLocaleString("tr-TR");
const normalize = (str) => (str || "").trim().toLocaleUpperCase("tr").replace(/\s+/g, " ");
const normalizeProject = (str) => (str || "").toLocaleUpperCase("tr").replace(/["“”'`]+/g, "").replace(/\s+/g, " ").trim();
const CHART_COLORS = ["#0ea5e9", "#06b6d4", "#22c55e", "#f59e0b", "#64748b", "#3b82f6", "#14b8a6", "#84cc16"];

function canonicalProjectName(raw) {
  const n = normalizeProject(raw);
  if (n === "HEDEF DIŞ TEDARİK" || n.startsWith("HEDEF DIŞ TİCARET")) return "HEDEF DIŞ TEDARİK";
  if (n.startsWith("LEVENT OFSET")) return "LEVENT OFSET";
  if (n.startsWith("PAPİKS")) return "PAPİKS";
  if (n.includes("PARSİYEL")) return "PARSİYEL";
  if (n.startsWith("PEKER")) return "PEKER";
  if (n.startsWith("PETROL OFİSİ")) return "PETROL OFİSİ";
  if (n.startsWith("SARUHAN")) return "SARUHAN";
  if (n === "SGS") return "SGS";
  return n;
}

function toInputDate(d) {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
}
function shortDate(v) {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : new Intl.DateTimeFormat("tr-TR", { day:"2-digit", month:"short" }).format(d);
}
async function fetchAllEvraklar() {
  const pageSize = 1000;
  let from = 0;
  let all = [];
  while (true) {
    const { data, error } = await supabase
      .from("evraklar")
      .select(`id, tarih, lokasyonid, sefersayisi,
        evrakseferler:evrakseferler!fk_evrakseferler_evrakid ( seferno, aciklama ),
        evrakproje:evrakproje!fk_evrakproje_evrakid ( projeid, sefersayisi )`)
      .order("tarih", { ascending:false })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const batch = data || [];
    all = all.concat(batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }
  return all;
}

export default function EvrakRaporlari({tabId}={}) {
  const navigate = useNavigate();
  const [evraklar, setEvraklar] = useState([]);
  const [lokasyonlar, setLokasyonlar] = useState({});
  const [projeKeyById, setProjeKeyById] = useState({});
  const [projeNameByKey, setProjeNameByKey] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedLokasyonId, setSelectedLokasyonId] = useState("");
  const [selectedProjeKey, setSelectedProjeKey] = useState("");
  const [search, setSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");

  const load = async (notify=false) => {
    const rewardOwner=operationOwner();
    const bgTask=startBackgroundTask(tabId,'/evrak-raporlari','Evrak Raporları');
        try {
      setLoading(true); setError("");
      const [evrakData, locRes, projectRes] = await Promise.all([
        fetchAllEvraklar(),
        supabase.from("lokasyonlar").select("*"),
        supabase.from("projeler").select("*")
      ]);
      if (locRes.error) throw locRes.error;
      if (projectRes.error) throw projectRes.error;
      const lm = {};
      (locRes.data || []).forEach(l => lm[l.id] = l.lokasyon);
      const pk = {}, pn = {};
      (projectRes.data || []).forEach(p => { const key = canonicalProjectName(p.proje); pk[p.id] = key; if (!pn[key]) pn[key]=(p.proje||"").trim(); });
      setEvraklar(evrakData); setLokasyonlar(lm); setProjeKeyById(pk); setProjeNameByKey(pn); if(evrakData.length)void awardCompletedOperation('document_report',['evrak-full-report'],evrakData.length,rewardOwner); if(!bgTask.finish("success",`${fmt(evrakData.length)} evrak yüklendi.`)&&notify)evoraToast("success",`${fmt(evrakData.length)} evrak yüklendi.`);
    } catch (e) {
      console.error(e); setError("Rapor verileri yüklenirken bir sorun oluştu."); if(!bgTask.finish("error","Rapor verileri yüklenemedi."))evoraToast("error","Rapor verileri yüklenemedi.");
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const lokasyonOptions = useMemo(() => Object.entries(lokasyonlar).map(([id,ad])=>({id,ad})).sort((a,b)=>a.ad.localeCompare(b.ad,"tr")), [lokasyonlar]);
  const projeOptions = useMemo(() => Object.entries(projeNameByKey).map(([id,ad])=>({id,ad})).sort((a,b)=>a.ad.localeCompare(b.ad,"tr")), [projeNameByKey]);

  const scopedEvraklar = useMemo(() => evraklar.filter(e => {
    const d = new Date(e.tarih);
    if (startDate && d < new Date(startDate+"T00:00:00")) return false;
    if (endDate && d > new Date(endDate+"T23:59:59")) return false;
    if (selectedLokasyonId && String(e.lokasyonid)!==String(selectedLokasyonId)) return false;
    if (selectedProjeKey && !(e.evrakproje||[]).some(p=>projeKeyById[p.projeid]===selectedProjeKey)) return false;
    if (selectedStatus && !(e.evrakseferler||[]).some(s=>normalize(s.aciklama)===selectedStatus)) return false;
    if (search.trim()) {
      const q=normalize(search);
      const hay=normalize([lokasyonlar[e.lokasyonid], ...(e.evrakproje||[]).map(p=>projeNameByKey[projeKeyById[p.projeid]]), ...(e.evrakseferler||[]).flatMap(s=>[s.seferno,s.aciklama])].filter(Boolean).join(" "));
      if (!hay.includes(q)) return false;
    }
    return true;
  }), [evraklar,startDate,endDate,selectedLokasyonId,selectedProjeKey,selectedStatus,search,lokasyonlar,projeKeyById,projeNameByKey]);

  const toplamSefer = useMemo(()=>scopedEvraklar.reduce((s,e)=>s+(e.sefersayisi||0),0),[scopedEvraklar]);
  const duzeltilmis = useMemo(()=>scopedEvraklar.reduce((a,e)=>a+(e.evrakseferler||[]).filter(s=>normalize(s.aciklama)==="TARAFIMIZCA DÜZELTİLMİŞTİR").length,0),[scopedEvraklar]);
  const orjinaleCekilmis = useMemo(()=>scopedEvraklar.reduce((a,e)=>a+(e.evrakseferler||[]).filter(s=>normalize(s.aciklama)==="TARAFIMIZCA ORİJİNALE ÇEKİLMİŞTİR").length,0),[scopedEvraklar]);
  const bosAciklama = useMemo(()=>scopedEvraklar.reduce((a,e)=>a+(e.evrakseferler||[]).filter(s=>!String(s.aciklama||"").trim()).length,0),[scopedEvraklar]);

  const aciklamaSeries = useMemo(()=>{
    const m={}; scopedEvraklar.forEach(e=>(e.evrakseferler||[]).forEach(s=>{ const k=(s.aciklama||"").trim()||"(Boş)"; m[k]=(m[k]||0)+1; }));
    const total=Object.values(m).reduce((a,b)=>a+b,0)||1;
    return Object.entries(m).map(([name,value])=>({name,value,pct:+(value*100/total).toFixed(1)})).sort((a,b)=>b.value-a.value);
  },[scopedEvraklar]);
  const projeSeries = useMemo(()=>{
    const m={}; scopedEvraklar.forEach(e=>(e.evrakproje||[]).forEach(p=>{ const k=projeKeyById[p.projeid]; if(k)m[k]=(m[k]||0)+(p.sefersayisi||0); }));
    return Object.entries(m).map(([k,value])=>({key:k,name:projeNameByKey[k]||k,value})).sort((a,b)=>b.value-a.value);
  },[scopedEvraklar,projeKeyById,projeNameByKey]);
  const lokasyonSeries = useMemo(()=>{
    const m={}; scopedEvraklar.forEach(e=>{ const name=lokasyonlar[e.lokasyonid]; if(name)m[name]=(m[name]||0)+(e.sefersayisi||0); });
    return Object.entries(m).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value);
  },[scopedEvraklar,lokasyonlar]);
  const dailySeries = useMemo(()=>{
    const m={}; scopedEvraklar.forEach(e=>{ const key=toInputDate(e.tarih); if(!m[key])m[key]={date:key,evrak:0,sefer:0}; m[key].evrak+=1; m[key].sefer+=(e.sefersayisi||0); });
    return Object.values(m).sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({...x,label:shortDate(x.date)}));
  },[scopedEvraklar]);

  const topProject = projeSeries[0]; const topLocation=lokasyonSeries[0];
  const hasAnyFilter=!!(startDate||endDate||selectedLokasyonId||selectedProjeKey||selectedStatus||search.trim());
  const clearAll=()=>{setStartDate("");setEndDate("");setSelectedLokasyonId("");setSelectedProjeKey("");setSelectedStatus("");setSearch("");};
  const setPreset=(days)=>{const end=new Date();const start=new Date();start.setDate(end.getDate()-(days-1));setStartDate(toInputDate(start));setEndDate(toInputDate(end));};

  const tooltipStyle={background:"rgba(15,23,42,.96)",border:"1px solid rgba(255,255,255,.10)",borderRadius:14,color:"#fff",boxShadow:"0 12px 30px rgba(15,23,42,.25)"};

  const [exporting,setExporting]=useState(false);
  const exportLock=useRef(false);
  const {canUseAction}=usePermissions();
  const totalDetails=aciklamaSeries.reduce((s,r)=>s+r.value,0);
  const exportSummary=async()=>{
    if(loading||exportLock.current||!scopedEvraklar.length)return;
    if(!canUseAction('/evrak-raporlari','export')){evoraToast('warning','Excel dışa aktarma yetkiniz yok.');return;}
    exportLock.current=true;setExporting(true);
    try{
      const wb=new ExcelJS.Workbook();wb.creator='EVORA';
      const add=(name,headers,rows,widths)=>{const sh=wb.addWorksheet(name);sh.addRow(headers);rows.forEach(r=>sh.addRow(r));sh.columns=widths.map(width=>({width}));sh.views=[{state:'frozen',ySplit:1}];sh.autoFilter={from:{row:1,column:1},to:{row:Math.max(1,rows.length+1),column:headers.length}};sh.getRow(1).height=25;sh.getRow(1).eachCell(c=>{c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF245E9E'}};c.font={bold:true,color:{argb:'FFFFFFFF'}};c.alignment={vertical:'middle'};});for(let i=2;i<=sh.rowCount;i++){sh.getRow(i).eachCell(c=>{c.fill={type:'pattern',pattern:'solid',fgColor:{argb:i%2===0?'FFF1F5FA':'FFFFFFFF'}};});}return sh;};
      add('Özet',['Gösterge','Değer'],[['Başlangıç',startDate||'Tümü'],['Bitiş',endDate||'Tümü'],['Lokasyon',selectedLokasyonId?lokasyonlar[selectedLokasyonId]||selectedLokasyonId:'Tümü'],['Proje',selectedProjeKey?projeNameByKey[selectedProjeKey]||selectedProjeKey:'Tümü'],['Açıklama',selectedStatus||'Tümü'],['Arama',search||'—'],['Evrak sayısı',scopedEvraklar.length],['Toplam sefer',toplamSefer],['Düzeltilmiş',duzeltilmis],['Orijinale çekilmiş',orjinaleCekilmis],['Boş açıklama',bosAciklama]],[25,45]);
      add('Günlük hareket',['Tarih','Evrak','Sefer'],dailySeries.map(r=>[r.date,r.evrak,r.sefer]),[18,18,18]);
      add('Projeler',['Proje','Sefer'],projeSeries.map(r=>[r.name,r.value]),[50,20]);
      add('Lokasyonlar',['Lokasyon','Sefer'],lokasyonSeries.map(r=>[r.name,r.value]),[45,20]);
      add('Açıklamalar',['Açıklama','Detay sayısı','Pay (%)'],aciklamaSeries.map(r=>[r.name,r.value,r.pct]),[65,20,20]);
      const buffer=await wb.xlsx.writeBuffer();saveAs(new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`EVORA_Evrak_Raporu_${toInputDate(new Date())}.xlsx`);evoraToast('success','Evrak analiz raporu oluşturuldu.');
    }catch(e){evoraToast('error',e?.message||'Excel oluşturulamadı.');}finally{exportLock.current=false;setExporting(false);}
  };
  const statusOptions=useMemo(()=>[...new Set(evraklar.flatMap(e=>(e.evrakseferler||[]).map(s=>normalize(s.aciklama))).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr')),[evraklar]);
  const selectStatus=v=>setSelectedStatus(old=>old===v?'':v);
  return <div className="ev44 ev44-evrak">
    <header className="ev44-head"><div className="ev44-title"><div className="ev44-title-icon"><FiActivity size={23}/></div><div><div className="evora-eyebrow">EVORA / RAPORLAMA</div><h1>Evrak Raporları</h1><p>Sefer, proje, lokasyon ve evrak açıklama analizleri</p></div></div><div className="ev44-actions"><button className="evora-btn" onClick={()=>navigate('/anasayfa')}><FiHome/> Genel bakış</button><button className="evora-btn" data-permission-action="export" disabled={loading||exporting||!scopedEvraklar.length} onClick={exportSummary}><FiDownload/> Analiz Excel</button><button className="evora-btn evora-btn--primary" disabled={loading||exporting} onClick={()=>load(true)}><FiRefreshCw/> Yenile</button></div></header>
    <section className="ev44-filters"><div className="ev44-filter-grid">
      <label>Başlangıç<input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)}/></label><label>Bitiş<input type="date" value={endDate} onChange={e=>setEndDate(e.target.value)}/></label>
      <label>Lokasyon<select value={selectedLokasyonId} onChange={e=>setSelectedLokasyonId(e.target.value)}><option value="">Tüm lokasyonlar</option>{lokasyonOptions.map(o=><option key={o.id} value={o.id}>{o.ad}</option>)}</select></label>
      <label>Proje<select value={selectedProjeKey} onChange={e=>setSelectedProjeKey(e.target.value)}><option value="">Tüm projeler</option>{projeOptions.map(o=><option key={o.id} value={o.id}>{o.ad}</option>)}</select></label>
      <label>Açıklama<select value={selectedStatus} onChange={e=>setSelectedStatus(e.target.value)}><option value="">Tüm açıklamalar</option>{statusOptions.map(o=><option key={o} value={o}>{o}</option>)}</select></label>
      <label>Akıllı arama<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Sefer, proje, açıklama…"/></label>
    </div><div className="ev44-quick"><span>Hızlı dönem</span>{[7,30,90].map(d=><button key={d} className="evora-btn" onClick={()=>setPreset(d)}>Son {d} gün</button>)}<button className="evora-btn" disabled={!hasAnyFilter} onClick={clearAll}><FiX/> Filtreleri temizle</button><span style={{marginLeft:'auto'}}>{fmt(scopedEvraklar.length)} evrak · {hasAnyFilter?'Filtreli görünüm':'Tüm kayıtlar'}</span></div></section>
    <div className="ev44-metrics four"><ReportMetric icon={FiTrendingUp} label="Toplam sefer" value={toplamSefer} detail={`${fmt(scopedEvraklar.length)} evrak`} active={!selectedStatus} onClick={()=>setSelectedStatus('')}/><ReportMetric icon={FiCheckCircle} label="Düzeltilmiş" value={duzeltilmis} tone="cyan" active={selectedStatus==='TARAFIMIZCA DÜZELTİLMİŞTİR'} onClick={()=>selectStatus('TARAFIMIZCA DÜZELTİLMİŞTİR')}/><ReportMetric icon={FiFileText} label="Orijinale çekilmiş" value={orjinaleCekilmis} tone="green" active={selectedStatus==='TARAFIMIZCA ORİJİNALE ÇEKİLMİŞTİR'} onClick={()=>selectStatus('TARAFIMIZCA ORİJİNALE ÇEKİLMİŞTİR')}/><ReportMetric icon={FiAlertTriangle} label="Boş açıklama" value={bosAciklama} tone="amber"/></div>
    {error&&<div className="ev44-error" role="alert">{error}</div>}
    <div className="ev44-chart-grid">
      <ReportChart title="Günlük operasyon hareketi" sub={`${dailySeries.length} gün · Evrak ve sefer sayısı`} extra={<span className="ev44-legend"><i style={{background:'#438bd7'}}/>Sefer <i style={{background:'#19a7b9'}}/>Evrak</span>}>
        {dailySeries.length?<ResponsiveContainer width="100%" height="100%"><AreaChart data={dailySeries} margin={{top:5,right:8,left:0,bottom:0}}><CartesianGrid stroke="var(--ev-line)" strokeDasharray="3 4" vertical={false}/><XAxis dataKey="label" tick={{fontSize:10,fill:'var(--ev-muted)'}} minTickGap={25}/><YAxis width={45} tick={{fontSize:10,fill:'var(--ev-muted)'}}/><ReTooltip contentStyle={tooltipStyle} labelStyle={{color:'#fff'}}/><Area type="monotone" dataKey="sefer" name="Sefer" stroke="#438bd7" fill="#438bd7" fillOpacity={.14} isAnimationActive={false}/><Area type="monotone" dataKey="evrak" name="Evrak" stroke="#19a7b9" fill="#19a7b9" fillOpacity={.08} isAnimationActive={false}/></AreaChart></ResponsiveContainer>:<div className="ev44-empty">Bu dönemde kayıt yok</div>}
      </ReportChart>
      <ReportChart title="Evrak açıklama dağılımı" sub={`${fmt(totalDetails)} sefer detayı · Açıklamaya göre filtreleyin`}><div className="ev44-donut"><div className="ev44-donut-plot">{totalDetails?<ResponsiveContainer width="100%" height="100%"><PieChart><ReTooltip contentStyle={tooltipStyle}/><Pie data={aciklamaSeries} dataKey="value" nameKey="name" innerRadius="54%" outerRadius="86%" stroke="none" isAnimationActive={false}>{aciklamaSeries.map((r,i)=><Cell key={r.name} fill={CHART_COLORS[i%CHART_COLORS.length]} onClick={()=>selectStatus(normalize(r.name)==='(BOŞ)'?'':normalize(r.name))}/>)}</Pie><text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" fill="var(--ev-text)" fontSize="15" fontWeight="700">{fmt(totalDetails)}</text></PieChart></ResponsiveContainer>:<div className="ev44-empty">Veri yok</div>}</div><div className="ev44-donut-list"><ReportBars rows={aciklamaSeries} colors={CHART_COLORS} limit={aciklamaSeries.length} onPick={r=>selectStatus(normalize(r.name)==='(BOŞ)'?'':normalize(r.name))}/></div></div></ReportChart>
      <ReportChart title="Proje bazlı sefer dağılımı" sub="En yüksek hacimli 12 proje" extra={selectedProjeKey&&<button className="evora-btn" onClick={()=>setSelectedProjeKey('')}>Filtreyi kaldır</button>}><ReportBars rows={projeSeries} activeKey={selectedProjeKey} colors={CHART_COLORS} onPick={r=>setSelectedProjeKey(old=>old===r.key?'':r.key)}/></ReportChart>
      <ReportChart title="Lokasyon bazlı sefer dağılımı" sub="En yüksek hacimli 12 lokasyon" extra={selectedLokasyonId&&<button className="evora-btn" onClick={()=>setSelectedLokasyonId('')}>Filtreyi kaldır</button>}><ReportBars rows={lokasyonSeries} colors={CHART_COLORS} onPick={r=>{const id=lokasyonOptions.find(o=>o.ad===r.name)?.id;if(id)setSelectedLokasyonId(old=>String(old)===String(id)?'':id);}}/></ReportChart>
    </div>
    <div className="ev44-info"><FiActivity/><span>En yoğun proje: <strong>{topProject?.name||'—'}</strong></span><span>· En yoğun lokasyon: <strong>{topLocation?.name||'—'}</strong></span><span>· Düzeltme / toplam sefer: <strong>{toplamSefer?`%${((duzeltilmis/toplamSefer)*100).toFixed(1)}`:'—'}</strong></span></div>
    {(loading||exporting)&&<div className="ev44-loading-scope"><EvoraLoading blocking={false} message={exporting?'Excel hazırlanıyor…':'Evrak raporları yükleniyor…'} detail={exporting?'Analiz dosyası oluşturuluyor.':'Evrak, proje ve lokasyon verileri işleniyor.'}/></div>}
  </div>;
}
