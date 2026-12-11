import {startBackgroundTask} from './EvoraBackgroundTasks';
import React, { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabaseClient";
import { createPortal } from "react-dom";
import Layout from "./components/Layout";
import { EvoraLoading, evoraToast } from "./EvoraFeedback";
import EvoraConfirm from "./EvoraConfirm";
import useTabStore from "./stores/tabStore";
import { usePermissions } from "./permissions/PermissionContext";
import "./evora-cargo-list-v37.css";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import Select from "react-select";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  BarChart, Bar, PieChart, Pie, Cell
} from "recharts";
import {
  FiActivity,
  FiArrowLeft,
  FiCalendar,
  FiChevronLeft,
  FiChevronRight,
  FiCopy,
  FiDownload,
  FiEdit2,
  FiFileText,
  FiFilter,
  FiLayers,
  FiPackage,
  FiRefreshCw,
  FiSearch,
  FiSend,
  FiTrash2,
  FiTruck,
  FiUsers,
  FiX,
  FiEye,
  FiEyeOff,
  FiSave,
  FiTrendingUp,
  FiColumns,
  FiPieChart,
} from "react-icons/fi";

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}



const FIELD_META = {
  irsaliye_adi: { label: "İrsaliye Adı", icon: FiFileText },
  kargo_firmasi: { label: "Kargo Firması", icon: FiTruck },
  gonderen_firma: { label: "Gönderen Firma", icon: FiSend },
};

function toInputDate(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactText(value) {
  return normalizeText(value).replace(/\s+/g, "");
}

function uniqueValues(rows, field) {
  const map = new Map();
  rows.forEach((row) => {
    const raw = String(row?.[field] || "").trim();
    if (!raw) return;
    if (!map.has(raw)) map.set(raw, raw);
  });
  return [...map.values()].sort((a, b) => a.localeCompare(b, "tr"));
}

function groupVariants(values) {
  const groups = new Map();
  values.forEach((value) => {
    const key = compactText(value);
    if (!key) return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(value);
  });
  return groups;
}

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("tr-TR");
}

function splitCodes(value) {
  return String(value || "")
    .split("-")
    .map((x) => x.trim())
    .filter(Boolean);
}

function useIsDark() {
  const [dark, setDark] = useState(() => document?.documentElement?.classList?.contains("dark"));
  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => setDark(root.classList.contains("dark")));
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return dark;
}

function Modal({ title, subtitle, onClose, children, footer, wide = false }) {
  return createPortal(
    <div className="fixed inset-0 z-[10600] grid place-items-center p-4">
      <button aria-label="Kapat" onClick={onClose} className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" />
      <div className={cx("relative z-10 max-h-[92vh] w-full overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#101722]", wide ? "max-w-5xl" : "max-w-2xl")}>
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5 dark:border-white/10">
          <div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white">{title}</h3>
            {subtitle && <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:rotate-90 hover:bg-slate-50 hover:text-slate-900 dark:border-white/10 dark:hover:bg-white/5 dark:hover:text-white">
            <FiX />
          </button>
        </div>
        <div className="max-h-[68vh] overflow-y-auto p-6">{children}</div>
        {footer && <div className="border-t border-slate-200 px-6 py-4 dark:border-white/10">{footer}</div>}
      </div>
    </div>, document.body
  );
}

function Kpi({ icon: Icon, label, value, helper }) {
  return (
    <div className="group flex min-w-[180px] flex-1 items-center gap-4 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-[#111925]">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600 transition duration-300 group-hover:scale-110 group-hover:rotate-3 dark:bg-sky-500/10 dark:text-sky-300">
        <Icon size={20} />
      </div>
      <div className="min-w-0">
        <div className="text-[11px] font-extrabold uppercase tracking-[.12em] text-slate-400">{label}</div>
        <div className="mt-0.5 truncate text-xl font-black text-slate-900 dark:text-white">{value}</div>
        {helper && <div className="truncate text-[11px] font-medium text-slate-400">{helper}</div>}
      </div>
    </div>
  );
}

function Distribution({ title, icon: Icon, items, total }) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111925]">
      <div className="mb-4 flex items-center gap-2 text-sm font-black text-slate-800 dark:text-slate-100">
        <Icon className="text-sky-500" /> {title}
      </div>
      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="py-5 text-center text-xs font-medium text-slate-400">Veri bulunamadı.</div>
        ) : (
          items.map(([name, count]) => {
            const percent = total ? Math.max(4, Math.round((count / total) * 100)) : 0;
            return (
              <div key={name} className="group">
                <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                  <span className="truncate font-bold text-slate-700 dark:text-slate-200" title={name}>{name}</span>
                  <span className="shrink-0 font-black text-slate-400">{count}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
                  <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all duration-700 group-hover:brightness-110" style={{ width: `${percent}%` }} />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

const selectStyles = (dark) => ({
  control: (base, state) => ({
    ...base,
    minHeight: 44,
    borderRadius: 14,
    borderColor: state.isFocused ? "#38bdf8" : dark ? "rgba(255,255,255,.1)" : "#e2e8f0",
    backgroundColor: dark ? "#111925" : "#fff",
    boxShadow: state.isFocused ? "0 0 0 3px rgba(56,189,248,.12)" : "none",
    ":hover": { borderColor: "#38bdf8" },
  }),
  menuPortal: base=>({...base,zIndex:2147481000}),
  menu: (base) => ({ ...base, zIndex: 70, borderRadius: 14, overflow: "hidden", backgroundColor: dark ? "#111925" : "#fff" }),
  option: (base, state) => ({
    ...base,
    fontSize: 13,
    backgroundColor: state.isSelected ? "rgba(14,165,233,.18)" : state.isFocused ? (dark ? "rgba(255,255,255,.06)" : "#f8fafc") : "transparent",
    color: dark ? "#e2e8f0" : "#334155",
  }),
  multiValue: (base) => ({ ...base, borderRadius: 999, backgroundColor: dark ? "rgba(14,165,233,.16)" : "#e0f2fe" }),
  multiValueLabel: (base) => ({ ...base, color: dark ? "#bae6fd" : "#0369a1", fontWeight: 800 }),
  multiValueRemove: (base) => ({ ...base, borderRadius: 999, ":hover": { backgroundColor: "#fecdd3", color: "#be123c" } }),
  input: (base) => ({ ...base, color: dark ? "#fff" : "#0f172a" }),
  placeholder: (base) => ({ ...base, color: dark ? "#64748b" : "#94a3b8", fontSize: 13 }),
});


const ALL_COLUMNS = [
  ["tarih", "Tarih"], ["kargo_firmasi", "Kargo Firması"], ["gonderi_numarasi", "Gönderi No"],
  ["gonderen_firma", "Gönderen Firma"], ["irsaliye_adi", "İrsaliye Adı"], ["irsaliye_no", "İrsaliye No"],
  ["odak_evrak_no", "Odak Evrak No"], ["evrak_adedi", "Evrak"], ["actions", "İşlem"],
];
const DEFAULT_COLUMNS = ALL_COLUMNS.map(([key]) => key);
const CHART_COLORS = ["#0ea5e9", "#06b6d4", "#22c55e", "#f59e0b", "#8b5cf6", "#f43f5e"];

function getSavedJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || "") || fallback; } catch { return fallback; }
}
function setSavedJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function dayKey(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return toInputDate(d);
}
function smartSearchMatch(row, query) {
  const tokens = normalizeText(query).split(" ").filter(Boolean);
  if (!tokens.length) return true;
  const haystack = normalizeText([
    row.kargo_firmasi, row.gonderi_numarasi, row.gonderen_firma, row.irsaliye_adi,
    row.irsaliye_no, row.odak_evrak_no, row.tarih
  ].filter(Boolean).join(" "));
  return tokens.every((token) => haystack.includes(token));
}
function CargoLoadingExperience({ progress }) {
  return (
    <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="overflow-hidden rounded-[26px] border border-sky-200/70 bg-white p-6 shadow-sm dark:border-sky-400/15 dark:bg-[#111925]">
      <div className="mx-auto flex max-w-2xl flex-col items-center py-8 text-center">
        <div className="relative h-28 w-44">
          <motion.div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-sky-600 dark:text-sky-300"
            animate={{y:[0,-8,0], rotate:[0,-2,2,0]}} transition={{duration:1.4,repeat:Infinity}}>
            <FiPackage size={64}/>
          </motion.div>
          {[0,1,2].map(i => <motion.div key={i} className="absolute top-3 text-cyan-400" style={{left: 24+i*52}}
            animate={{x:[-12,18],y:[0,34],opacity:[0,1,0],rotate:[0,18]}} transition={{duration:1.5,repeat:Infinity,delay:i*.32}}>
            <FiFileText size={22}/>
          </motion.div>)}
          <motion.div className="absolute bottom-0 left-0 right-0 h-1 rounded-full bg-sky-100 dark:bg-white/5">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400" animate={{width:["8%","92%","38%"]}} transition={{duration:2.2,repeat:Infinity}}/>
          </motion.div>
        </div>
        <h3 className="mt-4 text-lg font-black text-slate-900 dark:text-white">Kargo kayıtları hazırlanıyor…</h3>
        <p className="mt-1 text-sm font-medium text-slate-500">Seçtiğiniz döneme ait kargo kayıtları getiriliyor.</p>
        <div className="mt-5 w-full max-w-md overflow-hidden rounded-full bg-slate-100 p-1 dark:bg-white/5">
          <motion.div className="h-2 rounded-full bg-gradient-to-r from-sky-600 via-cyan-400 to-sky-500" animate={{width:`${progress}%`}} transition={{ease:"easeOut"}}/>
        </div>
        <div className="mt-2 text-xs font-black text-sky-600 dark:text-sky-300">%{progress}</div>
      </div>
    </motion.div>
  );
}
function SkeletonTable() {
  return <div className="overflow-hidden rounded-[22px] border border-slate-200 bg-white dark:border-white/10 dark:bg-[#111925]">
    <div className="grid grid-cols-8 gap-3 bg-slate-950 px-4 py-4">{Array.from({length:8}).map((_,i)=><div key={i} className="h-3 rounded bg-white/10"/>)}</div>
    {Array.from({length:8}).map((_,r)=><div key={r} className="grid grid-cols-8 gap-3 border-t border-slate-100 px-4 py-4 dark:border-white/5">
      {Array.from({length:8}).map((_,c)=><motion.div key={c} className="h-4 rounded-lg bg-slate-100 dark:bg-white/5" animate={{opacity:[.45,1,.45]}} transition={{duration:1.2,repeat:Infinity,delay:(r+c)*.035}}/>)}
    </div>)}
  </div>
}

export default function TumKargoBilgileri({tabId}) {
  const activeTabId=useTabStore(s=>s.activeTabId);
  const active=!tabId||tabId===activeTabId;
  const {canUseAction}=usePermissions();
  const allowed=(action)=>{if(canUseAction('/tum-kargo-bilgileri',action))return true;evoraToast('warning','Bu işlem için yetkiniz yok.');return false;};
  const [busy,setBusy]=useState('');
  const busyRef=useRef(false);
  const [confirm,setConfirm]=useState(null);
  const tableRef=useRef(null);
  const [fitRows,setFitRows]=useState(10);
  const [sizeMode,setSizeMode]=useState('auto');
  const pageSize=sizeMode==='auto'?fitRows:Number(sizeMode);
  const runBusy=async(message,action)=>{if(busyRef.current||!active)return;busyRef.current=true;setBusy(message);try{await action();}catch(error){console.error(error);evoraToast('error',error?.message||'İşlem tamamlanamadı.');}finally{busyRef.current=false;setBusy('');}};
  const navigate = useNavigate();
  const isDark = useIsDark();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [queryStart, setQueryStart] = useState(()=>toInputDate(new Date()));
  const [queryEnd, setQueryEnd] = useState(()=>toInputDate(new Date()));
  const [loadedRange, setLoadedRange] = useState(null);
  const [rangeError, setRangeError] = useState("");

  const [quickSearch, setQuickSearch] = useState("");
  const [irsaliyeNo, setIrsaliyeNo] = useState("");
  const [gonderiNo, setGonderiNo] = useState("");
  const [selectedIrsaliye, setSelectedIrsaliye] = useState([]);
  const [selectedKargo, setSelectedKargo] = useState([]);
  const [selectedGonderen, setSelectedGonderen] = useState([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [page, setPage] = useState(1);

  const [detail, setDetail] = useState(null);
  const [editing, setEditing] = useState(null);
  const [extraEnabled, setExtraEnabled] = useState(false);
  const [extraCount, setExtraCount] = useState("");
  const [suggestion, setSuggestion] = useState(null);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [excelPreviewOpen, setExcelPreviewOpen] = useState(false);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [compareA, setCompareA] = useState("");
  const [compareB, setCompareB] = useState("");
  const [visibleColumns, setVisibleColumns] = useState(() => {const v=getSavedJson("cargoVisibleColumns",DEFAULT_COLUMNS);const valid=Array.isArray(v)?DEFAULT_COLUMNS.filter(k=>v.includes(k)):[];return valid.length?valid:DEFAULT_COLUMNS;});
  const [savedView, setSavedView] = useState(() => getSavedJson("cargoSavedView", null));
  const [highlightId, setHighlightId] = useState(null);
  const [presetName, setPresetName] = useState("");


  const showToast = (type,text)=>evoraToast(type,text);
  useEffect(() => {
    const last = getSavedJson("cargoLastRange", null);
    if (last?.start && last?.end) setLoadedRange((old) => old || { ...last, remembered: true });
  }, []);
  useEffect(() => { setSavedJson("cargoVisibleColumns", visibleColumns); }, [visibleColumns]);


  const setPreset = (preset) => {
    const today = new Date();
    let start = new Date(today);
    let end = new Date(today);
    if (preset === "yesterday") {
      start.setDate(start.getDate() - 1);
      end = new Date(start);
    }
    if (preset === "7days") start.setDate(start.getDate() - 6);
    if (preset === "month") start = new Date(today.getFullYear(), today.getMonth(), 1);
    setQueryStart(toInputDate(start));
    setQueryEnd(toInputDate(end));
    setRangeError("");
  };

  const applyFacetFilters = (sourceRows, excludedField = null) => {
    let data = [...sourceRows];
    const selectedSets = {
      irsaliye_adi: new Set(selectedIrsaliye.map((x) => x.value)),
      kargo_firmasi: new Set(selectedKargo.map((x) => x.value)),
      gonderen_firma: new Set(selectedGonderen.map((x) => x.value)),
    };

    Object.entries(selectedSets).forEach(([field, set]) => {
      if (field !== excludedField && set.size) {
        data = data.filter((row) => set.has(row?.[field]));
      }
    });

    if (gonderiNo.trim()) {
      const q = normalizeText(gonderiNo);
      data = data.filter((row) => normalizeText(row.gonderi_numarasi).includes(q));
    }

    if (irsaliyeNo.trim()) {
      const q = normalizeText(irsaliyeNo);
      data = data.filter((row) => normalizeText(row.irsaliye_no).includes(q));
    }

    if (quickSearch.trim()) {
      data = data.filter((row) => smartSearchMatch(row, quickSearch));
    }

    return data;
  };

  const buildFacetOptions = (field) => {
    const scopedRows = applyFacetFilters(rows, field);
    const counts = new Map();
    scopedRows.forEach((row) => {
      const value = String(row?.[field] ?? "").trim();
      if (!value) return;
      counts.set(value, (counts.get(value) || 0) + 1);
    });

    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "tr"))
      .map(([value, count]) => ({
        value,
        label: `${value} (${count.toLocaleString("tr-TR")})`,
      }));
  };

  const irsaliyeOptions = useMemo(
    () => buildFacetOptions("irsaliye_adi"),
    [rows, selectedKargo, selectedGonderen, irsaliyeNo, gonderiNo, quickSearch]
  );
  const kargoOptions = useMemo(
    () => buildFacetOptions("kargo_firmasi"),
    [rows, selectedIrsaliye, selectedGonderen, irsaliyeNo, gonderiNo, quickSearch]
  );
  const gonderenOptions = useMemo(
    () => buildFacetOptions("gonderen_firma"),
    [rows, selectedIrsaliye, selectedKargo, irsaliyeNo, gonderiNo, quickSearch]
  );

  const variantGroups = useMemo(() => ({
    irsaliye_adi: groupVariants(uniqueValues(rows, "irsaliye_adi")),
    kargo_firmasi: groupVariants(uniqueValues(rows, "kargo_firmasi")),
    gonderen_firma: groupVariants(uniqueValues(rows, "gonderen_firma")),
  }), [rows]);

  const detectSuggestion = (field, selected) => {
    if (!selected?.length) {
      if (suggestion?.field === field) setSuggestion(null);
      return;
    }
    const selectedValues = new Set(selected.map((x) => x.value));
    const variants = new Set();
    selected.forEach((item) => {
      const group = variantGroups[field]?.get(compactText(item.value)) || [];
      group.forEach((v) => { if (!selectedValues.has(v)) variants.add(v); });
    });
    if (variants.size) {
      setSuggestion({ field, variants: [...variants], base: selected.map((x) => x.value) });
    } else if (suggestion?.field === field) {
      setSuggestion(null);
    }
  };

  const handleSelect = (field, value) => {
    if (field === "irsaliye_adi") setSelectedIrsaliye(value || []);
    if (field === "kargo_firmasi") setSelectedKargo(value || []);
    if (field === "gonderen_firma") setSelectedGonderen(value || []);
    detectSuggestion(field, value || []);
    setPage(1);
  };

  const addSuggestedVariants = () => {
    if (!suggestion) return;
    const additions = suggestion.variants.map((value) => ({ value, label: value }));
    const merge = (current) => {
      const seen = new Set(current.map((x) => x.value));
      return [...current, ...additions.filter((x) => !seen.has(x.value))];
    };
    if (suggestion.field === "irsaliye_adi") setSelectedIrsaliye(merge(selectedIrsaliye));
    if (suggestion.field === "kargo_firmasi") setSelectedKargo(merge(selectedKargo));
    if (suggestion.field === "gonderen_firma") setSelectedGonderen(merge(selectedGonderen));
    showToast("success", `${suggestion.variants.length} benzer değer filtreye eklendi.`);
    setSuggestion(null);
  };

  const fetchRange = async () => {
    if(busyRef.current||loading||!active)return;
    setRangeError("");
    if (!queryStart || !queryEnd) {
      setRangeError("Lütfen başlangıç ve bitiş tarihini seçin.");showToast("warning","Tarih aralığını seçin.");
      return;
    }
    if (queryStart > queryEnd) {
      setRangeError("Başlangıç tarihi bitiş tarihinden sonra olamaz.");showToast("warning","Tarih aralığı geçersiz.");
      return;
    }

    const bgTask=startBackgroundTask(tabId,'/tum-kargo-bilgileri','Tüm Kargo Bilgileri');
        busyRef.current=true;
    setLoading(true);

    setRows([]);
    setPage(1);
    setSuggestion(null);
    setSelectedIrsaliye([]);
    setSelectedKargo([]);
    setSelectedGonderen([]);
    setQuickSearch("");
    setIrsaliyeNo("");
    setGonderiNo("");

    try {
      const pageSize = 1000;
      let from = 0;
      let all = [];
      let keepGoing = true;
      while (keepGoing) {
        const { data, error } = await supabase
          .from("kargo_bilgileri")
          .select("*")
          .gte("tarih", queryStart)
          .lte("tarih", queryEnd)
          .order("tarih", { ascending: false })
          .order("id", { ascending: false })
          .range(from, from + pageSize - 1);
        if (error) throw error;
        const batch = data || [];
        all = all.concat(batch);

        keepGoing = batch.length === pageSize;
        from += pageSize;
      }

      setRows(all);
      setLoadedRange({ start: queryStart, end: queryEnd });
      setSavedJson("cargoLastRange", { start: queryStart, end: queryEnd });
      setHasLoaded(true);
      if(!bgTask.finish("success",`${all.length.toLocaleString("tr-TR")} kayıt yüklendi.`))showToast("success", `${all.length.toLocaleString("tr-TR")} kayıt yüklendi.`);
    } catch (err) {
      console.error(err);
      setHasLoaded(false);
      if(!bgTask.finish("error","Kargo verileri alınamadı."))showToast("error", "Kargo verileri alınamadı.");
    } finally {

      busyRef.current=false;setLoading(false);
    }
  };

  const filteredRows = useMemo(
    () => applyFacetFilters(rows),
    [rows, selectedIrsaliye, selectedKargo, selectedGonderen, irsaliyeNo, gonderiNo, quickSearch]
  );

  useEffect(() => setPage(1), [quickSearch, irsaliyeNo, gonderiNo]);

  useLayoutEffect(()=>{
    if(!active||!hasLoaded||loading)return;
    const el=tableRef.current;if(!el)return;
    const fit=()=>{if(!el.clientHeight)return;const head=el.querySelector('thead')?.getBoundingClientRect().height||36;const row=el.querySelector('tr.cargo-row')?.getBoundingClientRect().height||44;setFitRows(Math.max(1,Math.min(100,Math.floor((el.clientHeight-head-2)/Math.max(1,row)))));};
    const ro=typeof ResizeObserver==='undefined'?null:new ResizeObserver(fit);ro?.observe(el);window.addEventListener('resize',fit);fit();return()=>{ro?.disconnect();window.removeEventListener('resize',fit);};
  },[active,hasLoaded,loading,filteredRows.length,visibleColumns]);
  useEffect(()=>{setPage(1);},[pageSize]);
  useEffect(()=>{if(tableRef.current)tableRef.current.scrollTop=0;},[page,pageSize]);
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const visibleRows = useMemo(() => filteredRows.slice((page - 1) * pageSize, page * pageSize), [filteredRows, page, pageSize]);
  useEffect(() => { if (page > pageCount) setPage(pageCount); }, [page, pageCount]);

  const totalDocuments = useMemo(() => filteredRows.reduce((sum, row) => sum + (Number.parseInt(row.evrak_adedi, 10) || 0), 0), [filteredRows]);
  const uniqueCargo = useMemo(() => new Set(filteredRows.map((x) => compactText(x.kargo_firmasi)).filter(Boolean)).size, [filteredRows]);
  const uniqueSender = useMemo(() => new Set(filteredRows.map((x) => compactText(x.gonderen_firma)).filter(Boolean)).size, [filteredRows]);
  const uniqueInvoiceNames = useMemo(() => new Set(filteredRows.map((x) => compactText(x.irsaliye_adi)).filter(Boolean)).size, [filteredRows]);

  const topBy = (field) => {
    const map = new Map();
    filteredRows.forEach((row) => {
      const name = String(row?.[field] || "Boş").trim() || "Boş";
      map.set(name, (map.get(name) || 0) + 1);
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  };
  const topCargo = useMemo(() => topBy("kargo_firmasi"), [filteredRows]);
  const topSender = useMemo(() => topBy("gonderen_firma"), [filteredRows]);
  const topInvoice = useMemo(() => topBy("irsaliye_adi"), [filteredRows]);

  const dataQuality = useMemo(() => {
    const fields = ["irsaliye_adi", "kargo_firmasi", "gonderen_firma"];
    let variantFamilies = 0;
    let affectedValues = 0;
    fields.forEach((field) => {
      variantGroups[field].forEach((variants) => {
        if (variants.length > 1) {
          variantFamilies += 1;
          affectedValues += variants.length;
        }
      });
    });
    return { variantFamilies, affectedValues };
  }, [variantGroups]);


  const qualityFamilies = useMemo(() => {
    const result = [];
    Object.entries(variantGroups).forEach(([field, groups]) => groups.forEach((variants, key) => {
      if (variants.length > 1) result.push({ field, key, variants, canonical: variants.slice().sort((a,b)=>a.length-b.length || a.localeCompare(b,"tr"))[0] });
    }));
    return result.sort((a,b)=>b.variants.length-a.variants.length);
  }, [variantGroups]);

  const anomalies = useMemo(() => {
    const list = [];
    const missingInvoice = filteredRows.filter(r => !String(r.irsaliye_adi || "").trim()).length;
    const missingSender = filteredRows.filter(r => !String(r.gonderen_firma || "").trim()).length;
    const missingCargo = filteredRows.filter(r => !String(r.kargo_firmasi || "").trim()).length;
    if (missingInvoice) list.push({type:"Eksik İrsaliye Adı", count:missingInvoice, field:"irsaliye_adi"});
    if (missingSender) list.push({type:"Eksik Gönderen Firma", count:missingSender, field:"gonderen_firma"});
    if (missingCargo) list.push({type:"Eksik Kargo Firması", count:missingCargo, field:"kargo_firmasi"});
    const cargoCounts = new Map();
    filteredRows.forEach(r => { const k=String(r.kargo_firmasi||"").trim(); if(k)cargoCounts.set(k,(cargoCounts.get(k)||0)+1); });
    const vals=[...cargoCounts.values()];
    const avg=vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:0;
    [...cargoCounts.entries()].filter(([,n])=>avg && n>avg*2.5 && n>=10).slice(0,3).forEach(([name,count])=>list.push({type:`Yoğun trafik: ${name}`,count,field:"kargo_firmasi",value:name}));
    return list;
  }, [filteredRows]);

  const dailyTrend = useMemo(() => {
    const map = new Map();
    filteredRows.forEach(r => { const k=dayKey(r.tarih); if(k) map.set(k,(map.get(k)||0)+1); });
    return [...map.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,count])=>({date,label:formatDate(date),count}));
  }, [filteredRows]);

  const cargoChart = useMemo(() => topCargo.map(([name,count])=>({name,count})), [topCargo]);
  const senderChart = useMemo(() => topSender.map(([name,count])=>({name,count})), [topSender]);

  const filterChips = useMemo(() => {
    const chips = [];
    selectedKargo.forEach(x=>chips.push({kind:"kargo",label:x.value}));
    selectedGonderen.forEach(x=>chips.push({kind:"gonderen",label:x.value}));
    selectedIrsaliye.forEach(x=>chips.push({kind:"irsaliye",label:x.value}));
    if (gonderiNo.trim()) chips.push({kind:"gonderiNo",label:`Gönderi No: ${gonderiNo}`});
    if (irsaliyeNo.trim()) chips.push({kind:"no",label:`İrsaliye No: ${irsaliyeNo}`});
    if (quickSearch.trim()) chips.push({kind:"search",label:`Arama: ${quickSearch}`});
    if (loadedRange) chips.unshift({kind:"range",label:`${formatDate(loadedRange.start)} – ${formatDate(loadedRange.end)}`, locked:true});
    return chips;
  }, [selectedKargo,selectedGonderen,selectedIrsaliye,irsaliyeNo,quickSearch,loadedRange]);

  const removeChip = (chip) => {
    if(chip.kind==="kargo") setSelectedKargo(v=>v.filter(x=>x.value!==chip.label));
    if(chip.kind==="gonderen") setSelectedGonderen(v=>v.filter(x=>x.value!==chip.label));
    if(chip.kind==="irsaliye") setSelectedIrsaliye(v=>v.filter(x=>x.value!==chip.label));
    if(chip.kind==="no") setIrsaliyeNo("");
    if(chip.kind==="gonderiNo") setGonderiNo("");
    if(chip.kind==="search") setQuickSearch("");
    setPage(1);
  };

  const applyView = (name) => {
    setPresetName(name); setAnalysisOpen(true); setFiltersOpen(true);
    if(name==="Eksik Veri Kontrolü") { setQuickSearch(""); setSelectedKargo([]); setSelectedGonderen([]); setSelectedIrsaliye([]); }
    if(name==="Kargo Firma Analizi") setComparisonOpen(false);
    if(name==="Gönderen Firma Analizi") setComparisonOpen(false);
    showToast("info", `${name} görünümü hazırlandı.`);
  };

  const saveCurrentView = () => {
    const view={visibleColumns, filtersOpen, analysisOpen};
    setSavedView(view); setSavedJson("cargoSavedView", view); showToast("success","Görünüm kaydedildi.");
  };
  const restoreSavedView = () => {
    if(!savedView) return showToast("info","Henüz kaydedilmiş görünüm yok.");
    setVisibleColumns(savedView.visibleColumns || DEFAULT_COLUMNS); setFiltersOpen(savedView.filtersOpen ?? true); setAnalysisOpen(savedView.analysisOpen ?? true);
    showToast("success","Kaydedilmiş görünüm uygulandı.");
  };

  const fixQualityFamily = async (family) => {
    const field = family.field;
    const affected = rows.filter(r => family.variants.includes(String(r?.[field]||"").trim()));
    if(!affected.length) return;
    if(!allowed('edit')||!allowed('save')||busyRef.current)return;
    setConfirm({title:'Kayıtlar standartlaştırılsın mı?',message:`${affected.length} kayıtta ${FIELD_META[field]?.label} değeri "${family.canonical}" olarak düzeltilecek.`,confirmLabel:'Düzelt',action:()=>{if(!allowed('edit')||!allowed('save'))return;return runBusy('Kayıtlar güncelleniyor…',async()=>{
    const ids = affected.map(r=>r.id).filter(Boolean);
    const { error } = await supabase.from("kargo_bilgileri").update({[field]:family.canonical}).in("id", ids);
    if(error) return showToast("error","Veritabanı düzeltmesi başarısız.");
    setRows(prev=>prev.map(r=>ids.includes(r.id)?{...r,[field]:family.canonical}:r));
    showToast("success",`${ids.length} kayıt standartlaştırıldı.`);
    });}});
  };

  const comparison = useMemo(() => {
    const countFor=(name)=>filteredRows.filter(r=>r.kargo_firmasi===name).length;
    const a=countFor(compareA), b=countFor(compareB);
    return {a,b,diff:a-b,pct:b?Math.round(((a-b)/b)*100):0};
  },[filteredRows,compareA,compareB]);

  const isCol = (key) => visibleColumns.includes(key);

  const activeFilterCount = [selectedIrsaliye.length, selectedKargo.length, selectedGonderen.length, irsaliyeNo.trim(), gonderiNo.trim(), quickSearch.trim()].filter(Boolean).length;

  const clearFilters = () => {
    setSelectedIrsaliye([]);
    setSelectedKargo([]);
    setSelectedGonderen([]);
    setIrsaliyeNo("");
    setGonderiNo("");
    setQuickSearch("");
    setSuggestion(null);
    setPage(1);
  };

  const exportExcel = async () => {
    if (!filteredRows.length) {
      showToast("info", "Excel'e aktarılacak kayıt bulunamadı.");
      return;
    }
    if(!allowed("export"))return;
    return runBusy("Excel hazırlanıyor…",async()=>{
    const wb = new ExcelJS.Workbook();
    wb.creator = "Odak Lojistik";
    wb.created = new Date();
    const ws = wb.addWorksheet("Kargo Analizi", { views: [{ state: "frozen", ySplit: 5 }] });
    ws.mergeCells("A1:H1");
    ws.getCell("A1").value = "ODAK LOJİSTİK • KARGO ANALİZ RAPORU";
    ws.getCell("A1").font = { bold: true, size: 18, color: { argb: "FFFFFFFF" } };
    ws.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
    ws.getCell("A1").alignment = { vertical: "middle", horizontal: "left" };
    ws.getRow(1).height = 34;

    ws.mergeCells("A2:H2");
    ws.getCell("A2").value = `Dönem: ${formatDate(loadedRange?.start)} - ${formatDate(loadedRange?.end)}  •  Filtrelenmiş kayıt: ${filteredRows.length}  •  Evrak: ${totalDocuments}`;
    ws.getCell("A2").font = { size: 10, color: { argb: "FF475569" } };
    ws.getCell("A2").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    ws.getRow(2).height = 24;

    ws.mergeCells("A3:H3");
    ws.getCell("A3").value = `Oluşturulma: ${new Date().toLocaleString("tr-TR")}  •  Kargo firması: ${uniqueCargo}  •  Gönderen firma: ${uniqueSender}  •  İrsaliye adı: ${uniqueInvoiceNames}`;
    ws.getCell("A3").font = { size: 9, italic: true, color: { argb: "FF64748B" } };
    ws.getRow(3).height = 22;

    const headers = ["Tarih", "Kargo Firması", "Gönderi No", "Gönderen Firma", "İrsaliye Adı", "İrsaliye No", "Odak Evrak No", "Evrak Adedi"];
    const headerRow = ws.getRow(5);
    headers.forEach((h, index) => {
      const cell = headerRow.getCell(index + 1);
      cell.value = h;
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0284C7" } };
      cell.alignment = { vertical: "middle", horizontal: index === 7 ? "center" : "left" };
      cell.border = { bottom: { style: "thin", color: { argb: "FF0369A1" } } };
    });
    headerRow.height = 27;

    filteredRows.forEach((row, idx) => {
      const excelRow = ws.addRow([
        formatDate(row.tarih), row.kargo_firmasi || "", row.gonderi_numarasi || "", row.gonderen_firma || "",
        row.irsaliye_adi || "", row.irsaliye_no || "", row.odak_evrak_no || "", Number(row.evrak_adedi) || 0,
      ]);
      excelRow.height = 22;
      excelRow.eachCell((cell, col) => {
        cell.font = { size: 10, color: { argb: "FF334155" } };
        cell.alignment = { vertical: "middle", wrapText: true, horizontal: col === 8 ? "center" : "left" };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 ? "FFF8FAFC" : "FFFFFFFF" } };
        cell.border = { bottom: { style: "hair", color: { argb: "FFE2E8F0" } } };
      });
    });
    ws.autoFilter = { from: "A5", to: `H${5 + filteredRows.length}` };
    ws.columns = [
      { width: 14 }, { width: 24 }, { width: 22 }, { width: 30 }, { width: 30 }, { width: 30 }, { width: 30 }, { width: 14 },
    ];
    ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };
    ws.headerFooter.oddFooter = "&LOdak Lojistik&C Kargo Analizi&R Sayfa &P / &N";

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    saveAs(blob, `kargo_analizi_${loadedRange?.start || "baslangic"}_${loadedRange?.end || "bitis"}.xlsx`);
    showToast("success", "Excel dosyası oluşturuldu.");
    });
  };

  const openEdit = (row) => {
    setEditing({ ...row });
    const extra=Math.max(0,(Number(row.evrak_adedi)||0)-splitCodes(row.irsaliye_no).length-splitCodes(row.odak_evrak_no).length);
    setExtraEnabled(extra>0);
    setExtraCount(extra?String(extra):"");
  };

  const computedDocumentCount = useMemo(() => {
    if (!editing) return 0;
    return splitCodes(editing.irsaliye_no).length + splitCodes(editing.odak_evrak_no).length + (extraEnabled ? (Number.parseInt(extraCount, 10) || 0) : 0);
  }, [editing, extraEnabled, extraCount]);

  const saveEdit = async () => {
    if (!editing?.id || !allowed("edit") || !allowed("save")) return;
    if(extraEnabled&&(!/^\d+$/.test(extraCount)||!Number.isSafeInteger(Number(extraCount))))return showToast("warning","Ekstra evrak adedi sıfır veya pozitif tam sayı olmalı.");
    return runBusy("Kargo kaydı güncelleniyor…",async()=>{
    const payload = {
      tarih: editing.tarih,
      kargo_firmasi: editing.kargo_firmasi,
      gonderi_numarasi: editing.gonderi_numarasi,
      gonderen_firma: editing.gonderen_firma,
      irsaliye_adi: editing.irsaliye_adi,
      irsaliye_no: editing.irsaliye_no,
      odak_evrak_no: editing.odak_evrak_no,
      evrak_adedi: computedDocumentCount,
    };
    const { data, error } = await supabase.from("kargo_bilgileri").update(payload).eq("id", editing.id).select("id");
    if (error || !data?.length) return showToast("error", "Güncelleme başarısız.");
    setRows((prev) => prev.map((row) => row.id === editing.id ? { ...row, ...payload } : row));
    setEditing(null);
    showToast("success", "Kargo kaydı güncellendi.");
    });
  };

  const deleteRow = async (row) => {
    if (!row?.id || !allowed('delete') || busyRef.current) return;
    setConfirm({title:'Kargo kaydı silinsin mi?',message:`${row.gonderi_numarasi||'Seçilen'} gönderi kaydı silinecek. Bu işlem geri alınamaz.`,danger:true,confirmLabel:'Kaydı sil',action:()=>{if(!allowed('delete'))return;return runBusy('Kargo kaydı siliniyor…',async()=>{
    const { data, error } = await supabase.from("kargo_bilgileri").delete().eq("id", row.id).select("id");
    if (error || !data?.length) return showToast("error", "Silme işlemi başarısız.");
    setRows((prev) => prev.filter((x) => x.id !== row.id));
    if (editing?.id === row.id) setEditing(null);
    showToast("success", "Kayıt silindi.");
    });}});
  };

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(String(text || ""));
      showToast("success", "Kopyalandı.");
    } catch {
      showToast("error", "Kopyalanamadı.");
    }
  };

  const copyRowAsImage = async (row) => {
    try {
      const fields = [
        ["TARİH", row.tarih],
        ["KARGO FİRMASI", row.kargo_firmasi],
        ["GÖNDERİ NUMARASI", row.gonderi_numarasi],
        ["GÖNDEREN FİRMA", row.gonderen_firma],
        ["İRSALİYE ADI", row.irsaliye_adi],
        ["İRSALİYE NO", row.irsaliye_no],
        ["ODAK EVRAK NO", row.odak_evrak_no],
      ];
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      const width = 1500, pad = 72, labelW = 290, valueX = pad + labelW;
      const maxTextW = width - valueX - pad;
      ctx.font = "600 27px Arial";
      const wrap = (value) => {
        const text = String(value ?? "-").trim() || "-";
        const tokens = text.split(/(\s+|\s*-\s*)/).filter(Boolean);
        const lines = []; let line = "";
        const pushLong = (token) => {
          let part = "";
          for (const ch of token) {
            if (ctx.measureText(part + ch).width > maxTextW && part) { lines.push(part); part = ch; } else part += ch;
          }
          return part;
        };
        for (const token of tokens) {
          const test = line + token;
          if (ctx.measureText(test).width <= maxTextW) line = test;
          else {
            if (line.trim()) lines.push(line.trim());
            line = ctx.measureText(token).width > maxTextW ? pushLong(token) : token.trimStart();
          }
        }
        if (line.trim()) lines.push(line.trim());
        return lines.length ? lines : ["-"];
      };
      const prepared = fields.map(([label,value]) => [label, wrap(value)]);
      const lineH = 40, rowPad = 25;
      const bodyH = prepared.reduce((sum,[,lines]) => sum + Math.max(66, lines.length*lineH + rowPad*2), 0);
      canvas.width = width; canvas.height = 190 + bodyH + 75;
      const g = ctx.createLinearGradient(0,0,width,canvas.height); g.addColorStop(0,"#08111f"); g.addColorStop(1,"#111c2b");
      ctx.fillStyle=g; ctx.fillRect(0,0,width,canvas.height);
      ctx.fillStyle="#38bdf8"; ctx.fillRect(0,0,12,canvas.height);
      ctx.fillStyle="#f8fafc"; ctx.font="800 42px Arial"; ctx.fillText("Kargo Bilgileri",pad,72);
      ctx.fillStyle="#94a3b8"; ctx.font="500 22px Arial"; ctx.fillText("Odak Lojistik • Kargo kayıt özeti",pad,112);
      ctx.strokeStyle="#263548"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(pad,148); ctx.lineTo(width-pad,148); ctx.stroke();
      let y=178;
      prepared.forEach(([label,lines])=>{
        const h=Math.max(66,lines.length*lineH+rowPad*2);
        ctx.fillStyle="#94a3b8"; ctx.font="800 19px Arial"; ctx.fillText(label,pad,y+39);
        ctx.fillStyle="#e2e8f0"; ctx.font="600 27px Arial";
        lines.forEach((line,i)=>ctx.fillText(line,valueX,y+38+i*lineH));
        ctx.strokeStyle="#1e2d40"; ctx.beginPath(); ctx.moveTo(pad,y+h-1); ctx.lineTo(width-pad,y+h-1); ctx.stroke();
        y+=h;
      });
      ctx.fillStyle="#64748b"; ctx.font="500 18px Arial"; ctx.fillText("EVORA • Oluşturulan kargo bilgi kartı",pad,canvas.height-28);
      const blob = await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Görsel oluşturulamadı")),"image/png"));
      await navigator.clipboard.write([new ClipboardItem({"image/png":blob})]);
  
      showToast("success", "Kargo bilgileri görsel olarak panoya kopyalandı.");

    } catch (error) {
      console.error(error);
      showToast("error", "Görsel panoya kopyalanamadı. Tarayıcı pano iznini kontrol edin.");
    }
  };

  const fmt=n=>Number(n||0).toLocaleString('tr-TR');
  const distribution=useMemo(()=>{const map=new Map();filteredRows.forEach(r=>{const name=String(r.kargo_firmasi||'Belirtilmemiş').trim()||'Belirtilmemiş';map.set(name,(map.get(name)||0)+1);});const sorted=[...map].sort((a,b)=>b[1]-a[1]);const items=sorted.slice(0,5).map(([name,count])=>({name,count}));const rest=sorted.slice(5).reduce((n,x)=>n+x[1],0);if(rest)items.push({name:'Diğer firmalar',count:rest});return items;},[filteredRows]);
  return (
    <Layout>
      <div className="evora-workspace ev37">
        {active&&(loading||busy)&&<EvoraLoading message={busy||'Kargo kayıtları yükleniyor…'} detail="Seçili dönem işleniyor."/>}
        {active&&confirm&&<EvoraConfirm {...confirm} onCancel={()=>setConfirm(null)} onConfirm={()=>{const action=confirm.action;setConfirm(null);action();}}/>}
        <header className="ev37-head"><div><div className="evora-eyebrow">EVORA / KARGO OPERASYONLARI</div><h1>Tüm Kargolar</h1><p>Gönderileri, evrakları ve kargo hareketlerini tek ekrandan yönetin.</p></div><div className="ev37-actions"><button className="evora-btn evora-btn--ghost" onClick={()=>navigate('/app/anasayfa')}><FiArrowLeft/> Genel bakış</button><button className="evora-btn" disabled={loading||!!busy} onClick={fetchRange}><FiRefreshCw/> Yenile</button><button className="evora-btn evora-btn--primary" data-permission-action="export" disabled={!filteredRows.length||loading||!!busy} onClick={()=>setExcelPreviewOpen(true)}><FiDownload/> Excel</button></div></header>
        <section className="ev37-range"><div className="ev37-range-title"><FiCalendar/><strong>Tarih aralığı</strong></div><label><span>Başlangıç</span><input aria-label="Başlangıç tarihi" type="date" className="evora-field" value={queryStart} onChange={e=>{setQueryStart(e.target.value);setRangeError('');}}/></label><label><span>Bitiş</span><input aria-label="Bitiş tarihi" type="date" className="evora-field" value={queryEnd} onChange={e=>{setQueryEnd(e.target.value);setRangeError('');}}/></label><div className="ev37-actions ev37-presets">{[['today','Bugün'],['yesterday','Dün'],['7days','Son 7 gün'],['month','Bu ay']].map(([key,label])=><button className="evora-btn" key={key} onClick={()=>setPreset(key)}>{label}</button>)}</div><button className="evora-btn evora-btn--primary" onClick={fetchRange} disabled={loading||!!busy}>Verileri yükle</button>{rangeError&&<p role="alert" className="ev37-error">{rangeError}</p>}</section>
        {!hasLoaded&&!loading&&<div className="ev37-empty"><FiTruck/><h2>Kargo kayıtları</h2><p>Tarih aralığını seçip Verileri yükle butonuna basın.</p></div>}
        {hasLoaded&&!loading&&<>
          <div className="ev37-metrics">{[['Kargo kaydı',filteredRows.length,FiPackage],['Toplam evrak',totalDocuments,FiFileText],['Kargo firması',uniqueCargo,FiTruck],['Gönderen firma',uniqueSender,FiUsers]].map(([label,value,Icon])=><div key={label}><Icon/><span>{label}<strong>{fmt(value)}</strong></span></div>)}</div>
          <div className="ev37-charts">
            <section className="ev37-chart"><header><div><h2><FiActivity/> Günlük kargo hareketi</h2><p>Seçili dönemin kayıt adedi</p></div><span className="ev37-muted">{dailyTrend.length} kayıt günü</span></header><div className="ev37-chart-body">{active&&dailyTrend.length>0?<ResponsiveContainer width="100%" height="100%"><AreaChart data={dailyTrend} margin={{top:6,right:8,left:0,bottom:0}}><CartesianGrid vertical={false} stroke="var(--ev-line)" strokeDasharray="3 4"/><XAxis dataKey="label" tickFormatter={v=>v.slice(0,5)} tick={{fontSize:11,fill:'var(--ev-muted)'}} axisLine={false} tickLine={false} minTickGap={18}/><YAxis width={42} tick={{fontSize:11,fill:'var(--ev-muted)'}} tickCount={4} allowDecimals={false} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'var(--ev-surface)',border:'1px solid var(--ev-line)',color:'var(--ev-text)'}}/><Area type="monotone" dataKey="count" name="Kargo kaydı" stroke="#3286df" fill="#3286df" fillOpacity={.14} strokeWidth={2.5} isAnimationActive={false}/></AreaChart></ResponsiveContainer>:<span className="ev37-chart-empty">Kayıt yok</span>}</div></section>
            <section className="ev37-chart"><header><div><h2><FiPieChart/> Kargo firması dağılımı</h2><p>Kayıt sayısına göre pay</p></div></header><div className="ev37-distribution"><div className="ev37-chart-body">{active&&distribution.length>0?<ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={distribution} dataKey="count" nameKey="name" innerRadius="55%" outerRadius="87%" paddingAngle={2} stroke="none" isAnimationActive={false}>{distribution.map((r,i)=><Cell key={r.name} fill={CHART_COLORS[i%CHART_COLORS.length]}/>)}</Pie><Tooltip contentStyle={{background:'var(--ev-surface)',color:'var(--ev-text)',border:'1px solid var(--ev-line)'}}/></PieChart></ResponsiveContainer>:<span className="ev37-chart-empty">Kayıt yok</span>}</div><div className="ev37-legend">{distribution.map((r,i)=><div key={r.name}><i style={{background:CHART_COLORS[i%CHART_COLORS.length]}}/><span title={r.name}>{r.name}</span><strong>{fmt(r.count)}</strong><small>%{filteredRows.length?Math.round(r.count/filteredRows.length*100):0}</small></div>)}</div></div></section>
          </div>
          <section className="ev37-records"><div className="ev37-toolbar"><div className="ev37-search"><FiSearch/><input className="evora-field" aria-label="Kargo kayıtlarında ara" value={quickSearch} onChange={e=>setQuickSearch(e.target.value)} placeholder="Kargo, gönderi, irsaliye veya evrak numarası ara…"/></div><button className="evora-btn" onClick={()=>setFiltersOpen(true)}><FiFilter/> Filtreler {activeFilterCount?`(${activeFilterCount})`:''}</button>{activeFilterCount>0&&<button className="evora-btn" onClick={clearFilters}><FiX/> Temizle</button>}<button className="evora-btn" onClick={()=>setColumnsOpen(true)}><FiColumns/> Sütunlar</button></div>
          {loadedRange&&<div className="ev37-range-note">Yüklenen dönem: {formatDate(loadedRange.start)} – {formatDate(loadedRange.end)}{activeFilterCount>0?` · ${activeFilterCount} aktif filtre`:''}</div>}
          <div className="ev37-scroll" ref={tableRef}>                <table className="ev37-table">
                  <thead className="sticky top-0 z-10 bg-slate-950 text-left text-[10px] font-black uppercase tracking-[.11em] text-slate-300 dark:bg-[#080d14]">
                    <tr>
                      {isCol("tarih")&&<th className="px-4 py-3.5">Tarih</th>}
                      {isCol("kargo_firmasi")&&<th className="px-4 py-3.5">Kargo Firması</th>}
                      {isCol("gonderi_numarasi")&&<th className="px-4 py-3.5">Gönderi No</th>}
                      {isCol("gonderen_firma")&&<th className="px-4 py-3.5">Gönderen Firma</th>}
                      {isCol("irsaliye_adi")&&<th className="px-4 py-3.5">İrsaliye Adı</th>}
                      {isCol("irsaliye_no")&&<th className="px-4 py-3.5">İrsaliye No</th>}
                      {isCol("odak_evrak_no")&&<th className="px-4 py-3.5">Odak Evrak No</th>}
                      {isCol("evrak_adedi")&&<th className="px-4 py-3.5 text-center">Evrak</th>}
                      {isCol("actions")&&<th className="px-4 py-3.5 text-right">İşlem</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {visibleRows.length === 0 ? (
                      <tr><td colSpan={Math.max(1,visibleColumns.length)} className="px-6 py-16 text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-white/5"><FiSearch size={23} /></div><div className="mt-3 text-sm font-black text-slate-600 dark:text-slate-300">Filtrelere uygun kayıt bulunamadı</div><div className="mt-1 text-xs text-slate-400">Filtreleri değiştirerek tekrar deneyin.</div></td></tr>
                    ) : visibleRows.map((row, index) => (
                      <tr key={row.id ?? `${page}-${index}`} className="cargo-row group bg-white transition hover:bg-sky-50/55 dark:bg-transparent dark:hover:bg-sky-500/[.055]" style={{ animationDelay: `${Math.min(index, 15) * 18}ms` }}>
                        {isCol("tarih")&&<td className="whitespace-nowrap px-4 py-3 text-xs font-bold text-slate-500 dark:text-slate-400">{formatDate(row.tarih)}</td>}
                        {isCol("kargo_firmasi")&&<td className="px-4 py-3"><div className="flex items-center gap-2"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-600 transition group-hover:scale-105 dark:bg-sky-500/10 dark:text-sky-300"><FiTruck size={14} /></span><span className="max-w-[190px] truncate text-sm font-black text-slate-800 dark:text-slate-100" title={row.kargo_firmasi}>{row.kargo_firmasi || "—"}</span></div></td>}
                        {isCol("gonderi_numarasi")&&<td className="px-4 py-3"><button onClick={() => setDetail({ title: "Gönderi Numarası", value: row.gonderi_numarasi })} className="max-w-[180px] truncate font-mono text-xs font-bold text-sky-700 hover:underline dark:text-sky-300" title={row.gonderi_numarasi}>{row.gonderi_numarasi || "—"}</button></td>}
                        {isCol("gonderen_firma")&&<td className="px-4 py-3"><span className="block max-w-[230px] truncate text-sm font-semibold text-slate-700 dark:text-slate-200" title={row.gonderen_firma}>{row.gonderen_firma || "—"}</span></td>}
                        {isCol("irsaliye_adi")&&<td className="px-4 py-3"><span className="inline-flex max-w-[220px] items-center gap-2 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-extrabold text-slate-700 dark:bg-white/5 dark:text-slate-200" title={row.irsaliye_adi}><FiFileText className="shrink-0 text-sky-500" /><span className="truncate">{row.irsaliye_adi || "—"}</span></span></td>}
                        {isCol("irsaliye_no")&&<td className="px-4 py-3"><button onClick={() => setDetail({ title: "İrsaliye Numarası", value: row.irsaliye_no })} className="block max-w-[220px] truncate text-left text-xs font-bold text-sky-700 hover:underline dark:text-sky-300" title={row.irsaliye_no}>{row.irsaliye_no || "—"}</button></td>}
                        {isCol("odak_evrak_no")&&<td className="px-4 py-3"><button onClick={() => setDetail({ title: "Odak Evrak Numarası", value: row.odak_evrak_no })} className="block max-w-[220px] truncate text-left text-xs font-bold text-slate-600 hover:text-sky-600 hover:underline dark:text-slate-300" title={row.odak_evrak_no}>{row.odak_evrak_no || "—"}</button></td>}
                        {isCol("evrak_adedi")&&<td className="px-4 py-3 text-center"><span className="inline-flex min-w-9 justify-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-black text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{row.evrak_adedi ?? 0}</span></td>}
                        {isCol("actions")&&<td className="px-4 py-3"><div className="flex justify-end gap-1.5"><button onClick={() => copyRowAsImage(row)} className="grid h-9 w-9 place-items-center rounded-lg border border-sky-200 bg-sky-50 text-sky-600 transition hover:-translate-y-0.5 hover:border-sky-400 hover:bg-sky-100 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-400" title="Görsel olarak kopyala"><FiCopy /></button><button data-permission-action="edit" onClick={() => {if(allowed("edit"))openEdit(row);}} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:-translate-y-0.5 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-600 dark:border-white/10 dark:hover:bg-amber-500/10" title="Düzenle"><FiEdit2 /></button><button data-permission-action="delete" onClick={() => deleteRow(row)} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:-translate-y-0.5 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-white/10 dark:hover:bg-rose-500/10" title="Sil"><FiTrash2 /></button></div></td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
</div>
          <footer className="ev37-pagination"><span>{filteredRows.length?fmt((page-1)*pageSize+1):'0'}–{fmt(Math.min(page*pageSize,filteredRows.length))} / {fmt(filteredRows.length)} kayıt</span><div><button className="evora-btn" aria-label="Önceki sayfa" disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}><FiChevronLeft/></button><strong>{page} / {pageCount}</strong><button className="evora-btn" aria-label="Sonraki sayfa" disabled={page>=pageCount} onClick={()=>setPage(p=>Math.min(pageCount,p+1))}><FiChevronRight/></button></div><label>Satır <select value={sizeMode} onChange={e=>setSizeMode(e.target.value)}><option value="auto">Otomatik ({fitRows})</option><option value="25">25</option><option value="50">50</option><option value="100">100</option></select></label></footer></section>
        </>}
      </div>
      {active&&filtersOpen && <Modal title="Kargo filtreleri" subtitle="Yüklenen kayıtlar içinde arayın." onClose={()=>setFiltersOpen(false)} footer={<div className="ev37-actions"><button className="evora-btn" onClick={clearFilters}>Temizle</button><button className="evora-btn evora-btn--primary" onClick={()=>setFiltersOpen(false)}>Tamam</button></div>}>
                <div className="border-b border-slate-200 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/[.02]">
                  <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-400"><FiFileText /> İrsaliye Adı</div>
                    <Select isMulti value={selectedIrsaliye} options={irsaliyeOptions} onChange={(v) => handleSelect("irsaliye_adi", v)} styles={selectStyles(isDark)} menuPortalTarget={document.body} menuPosition="fixed" placeholder="İrsaliye adı seç…" noOptionsMessage={() => "Sonuç yok"} />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-400"><FiTruck /> Kargo Firması</div>
                    <Select isMulti value={selectedKargo} options={kargoOptions} onChange={(v) => handleSelect("kargo_firmasi", v)} styles={selectStyles(isDark)} menuPortalTarget={document.body} menuPosition="fixed" placeholder="Kargo firması seç…" noOptionsMessage={() => "Sonuç yok"} />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-400"><FiSend /> Gönderen Firma</div>
                    <Select isMulti value={selectedGonderen} options={gonderenOptions} onChange={(v) => handleSelect("gonderen_firma", v)} styles={selectStyles(isDark)} menuPortalTarget={document.body} menuPosition="fixed" placeholder="Gönderen firma seç…" noOptionsMessage={() => "Sonuç yok"} />
                  </div>
                  <label>
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-400"><FiSearch /> Gönderi No</div>
                    <input aria-label="Gönderi No filtresi" value={gonderiNo} onChange={(e) => setGonderiNo(e.target.value)} placeholder="Gönderi no içinde ara…" className="h-11 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-500/10 dark:border-white/10 dark:bg-[#111925] dark:text-slate-200" />
                  </label>
                  <label>
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-400"><FiSearch /> İrsaliye No</div>
                    <input value={irsaliyeNo} onChange={(e) => setIrsaliyeNo(e.target.value)} placeholder="İrsaliye no içinde ara…" className="h-11 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-500/10 dark:border-white/10 dark:bg-[#111925] dark:text-slate-200" />
                  </label>
                  </div>
                </div>
                {suggestion&&<div className="ev37-variant"><strong>Benzer yazımlar bulundu</strong><p>{suggestion.variants.join(' · ')}</p><div className="ev37-actions"><button className="evora-btn" onClick={()=>setSuggestion(null)}>Vazgeç</button><button className="evora-btn evora-btn--primary" onClick={addSuggestedVariants}>Filtreye ekle</button></div></div>}
              </Modal>}
      {active&&columnsOpen && <Modal title="Kolon Yönetimi" subtitle="Tabloda görmek istediğiniz alanları seçin. Seçiminiz bu tarayıcıda kaydedilir." onClose={()=>setColumnsOpen(false)} footer={<div className="flex justify-between"><button onClick={()=>setVisibleColumns(DEFAULT_COLUMNS)} className="text-sm font-black text-slate-500">Tümünü Göster</button><button onClick={()=>setColumnsOpen(false)} className="rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-black text-white">Uygula</button></div>}>
        <div className="grid gap-2 sm:grid-cols-2">{ALL_COLUMNS.map(([key,label])=><button key={key} onClick={()=>setVisibleColumns(v=>v.includes(key)?(v.length>1?v.filter(x=>x!==key):v):[...v,key])} className={cx("flex items-center justify-between rounded-xl border px-3 py-3 text-sm font-bold transition",visibleColumns.includes(key)?"border-sky-200 bg-sky-50 text-sky-700 dark:bg-sky-500/10":"border-slate-200 text-slate-400 dark:border-white/10")}><span>{label}</span>{visibleColumns.includes(key)?<FiEye/>:<FiEyeOff/>}</button>)}</div>
        <p className="mt-4 text-xs text-slate-400">Not: Kolon görünürlüğü kaydedilir; tablo dışa aktarma verisinin tamamını korur.</p>
      </Modal>}

      {active&&excelPreviewOpen && <Modal wide title="Excel Ön İzleme" subtitle={`${filteredRows.length.toLocaleString("tr-TR")} filtrelenmiş kayıt dışa aktarılacak.`} onClose={()=>setExcelPreviewOpen(false)} footer={<div className="flex justify-end gap-2"><button onClick={()=>setExcelPreviewOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-black dark:border-white/10">Vazgeç</button><button onClick={async()=>{setExcelPreviewOpen(false);await exportExcel();}} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-500 px-4 py-2.5 text-sm font-black text-white"><FiDownload/> Excel'i İndir</button></div>}>
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4"><Kpi icon={FiLayers} label="Kayıt" value={filteredRows.length}/><Kpi icon={FiFileText} label="Evrak" value={totalDocuments}/><Kpi icon={FiTruck} label="Kargo" value={uniqueCargo}/><Kpi icon={FiUsers} label="Gönderen" value={uniqueSender}/></div>
        <div className="overflow-auto rounded-2xl border border-slate-200 dark:border-white/10"><table className="min-w-full text-xs"><thead className="bg-slate-950 text-white"><tr>{["Tarih","Kargo","Gönderen","İrsaliye Adı","İrsaliye No"].map(h=><th key={h} className="px-3 py-3 text-left">{h}</th>)}</tr></thead><tbody>{filteredRows.slice(0,12).map((r,i)=><tr key={i} className="border-t border-slate-100 dark:border-white/5"><td className="px-3 py-2">{formatDate(r.tarih)}</td><td className="px-3 py-2">{r.kargo_firmasi}</td><td className="px-3 py-2">{r.gonderen_firma}</td><td className="px-3 py-2">{r.irsaliye_adi}</td><td className="px-3 py-2">{r.irsaliye_no}</td></tr>)}</tbody></table></div>
        {filteredRows.length>12&&<div className="mt-3 text-center text-xs font-bold text-slate-400">Ön izlemede ilk 12 kayıt gösteriliyor. Excel dosyasında {filteredRows.length.toLocaleString("tr-TR")} kaydın tamamı olacak.</div>}
      </Modal>}

      {active&&qualityOpen && <Modal wide title="Veri Kalite Merkezi" subtitle="Aynı anlama gelebilecek farklı yazımları inceleyin; analizde birleştirin veya onayla veritabanında standartlaştırın." onClose={()=>setQualityOpen(false)}>
        <div className="space-y-3">{qualityFamilies.length?qualityFamilies.map((f,i)=><motion.div layout key={`${f.field}-${f.key}`} className="rounded-2xl border border-slate-200 p-4 dark:border-white/10">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div><div className="text-[10px] font-black uppercase tracking-wider text-sky-500">{FIELD_META[f.field]?.label}</div><div className="mt-1 text-sm font-black text-slate-800 dark:text-white">Önerilen standart: {f.canonical}</div><div className="mt-2 flex flex-wrap gap-1.5">{f.variants.map(v=><span key={v} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 dark:bg-white/5 dark:text-slate-300">{v}</span>)}</div></div>
          <div className="flex shrink-0 gap-2"><button onClick={()=>handleSelect(f.field,f.variants.map(v=>({value:v,label:v})))} className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-black text-sky-700 dark:bg-sky-500/10">Birleştirilmiş Analiz</button><button onClick={()=>fixQualityFamily(f)} className="rounded-xl bg-slate-950 px-3 py-2 text-xs font-black text-white dark:bg-white dark:text-slate-950">Veritabanında Düzelt</button></div></div>
        </motion.div>):<div className="rounded-2xl bg-emerald-50 p-6 text-center text-sm font-black text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">Benzer yazılmış değer ailesi bulunamadı.</div>}</div>
      </Modal>}

      {active&&comparisonOpen && <Modal wide title="Karşılaştırma Modu" subtitle="Yüklü tarih aralığında iki kargo firmasını yan yana karşılaştırın." onClose={()=>setComparisonOpen(false)}>
        <div className="grid gap-4 md:grid-cols-2">{[["A",compareA,setCompareA],["B",compareB,setCompareB]].map(([label,val,setter])=><label key={label}><div className="mb-1.5 text-[11px] font-black uppercase text-slate-400">Firma {label}</div><select value={val} onChange={e=>setter(e.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-white px-3 font-bold dark:border-white/10 dark:bg-[#0d141f]">{uniqueValues(filteredRows,"kargo_firmasi").map(v=><option key={v}>{v}</option>)}</select></label>)}</div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3"><Kpi icon={FiTruck} label={compareA||"Firma A"} value={comparison.a}/><Kpi icon={FiTruck} label={compareB||"Firma B"} value={comparison.b}/><Kpi icon={FiTrendingUp} label="Fark" value={`${comparison.diff>0?"+":""}${comparison.diff} (${comparison.pct}%)`}/></div>
        <div className="mt-5 h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={[{name:compareA||"A",count:comparison.a},{name:compareB||"B",count:comparison.b}]}><CartesianGrid strokeDasharray="3 3" opacity={.15}/><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="count" fill="#0ea5e9" radius={[10,10,0,0]}/></BarChart></ResponsiveContainer></div>
      </Modal>}

      {active&&detail && (
        <Modal title={detail.title} subtitle="Uzun değerleri görüntüleyebilir veya kopyalayabilirsiniz." onClose={() => setDetail(null)} footer={<div className="flex justify-end gap-2"><button onClick={() => copy(detail.value)} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-black text-white transition hover:bg-sky-600 dark:bg-white dark:text-slate-950"><FiCopy /> Kopyala</button></div>}>
          <div className="whitespace-pre-wrap break-words rounded-2xl bg-slate-50 p-4 font-mono text-sm leading-6 text-slate-700 dark:bg-black/20 dark:text-slate-200">{detail.value || "—"}</div>
        </Modal>
      )}

      {active&&editing && (
        <Modal wide title="Kargo Kaydını Düzenle" subtitle="Kayda ait tüm bilgiler tek ekranda. Uzun evrak alanlarını da eksiksiz görüp düzenleyebilirsiniz." onClose={() => setEditing(null)} footer={<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><button onClick={() => deleteRow(editing)} className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-black text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-500/10"><FiTrash2 /> Kaydı Sil</button><div className="flex gap-2"><button onClick={() => setEditing(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-black text-slate-600 dark:border-white/10 dark:text-slate-300">Vazgeç</button><button disabled={!!busy} data-permission-action="save" onClick={saveEdit} className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-black text-white transition hover:bg-sky-700"><FiSave /> Tüm Değişiklikleri Güncelle</button></div></div>}>
          <div className="mb-5 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-500/20 dark:bg-sky-500/5">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-600 text-white"><FiEdit2 /></div>
              <div><div className="text-sm font-black text-slate-900 dark:text-white">Tüm kayıt bilgileri</div><p className="mt-1 text-xs font-semibold leading-5 text-slate-500 dark:text-slate-400">Kopyala kartında gördüğünüz bilgilerin tamamı aşağıda açık şekilde yer alır. İrsaliye ve Odak Evrak numaraları uzun olsa bile tek ekranda satır satır görüntülenir.</p></div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {[
              ["tarih", "Tarih", "date"], ["kargo_firmasi", "Kargo Firması", "text"], ["gonderi_numarasi", "Gönderi Numarası", "text"], ["gonderen_firma", "Gönderen Firma", "text"], ["irsaliye_adi", "İrsaliye Adı", "text"],
            ].map(([key, label, type]) => (
              <label key={key}>
                <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-slate-400">{label}</div>
                <input type={type} value={editing[key] || ""} onChange={(e) => setEditing((old) => ({ ...old, [key]: e.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-500/10 dark:border-white/10 dark:bg-[#0d141f] dark:text-slate-200" />
              </label>
            ))}

            {[
              ["irsaliye_no", "İrsaliye No"], ["odak_evrak_no", "Odak Evrak No"],
            ].map(([key, label]) => (
              <label key={key} className="md:col-span-2">
                <div className="mb-1.5 flex items-center justify-between gap-3"><span className="text-[11px] font-black uppercase tracking-wider text-slate-400">{label}</span><span className="text-[10px] font-bold text-slate-400">Tüm değer görünür</span></div>
                <textarea rows={4} value={editing[key] || ""} onChange={(e) => setEditing((old) => ({ ...old, [key]: e.target.value }))} className="min-h-[104px] w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-3 font-mono text-sm font-semibold leading-6 text-slate-700 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-500/10 dark:border-white/10 dark:bg-[#0d141f] dark:text-slate-200" />
              </label>
            ))}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/[.02]">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Mevcut Evrak Adedi</div>
              <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">{Number(editing.evrak_adedi) || 0}</div>
              <div className="mt-1 text-xs font-semibold text-slate-400">Kaydın veritabanındaki mevcut değeri</div>
            </div>
            <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 dark:border-sky-500/20 dark:bg-sky-500/5">
              <div className="text-[10px] font-black uppercase tracking-wider text-sky-500">Güncelleme Sonrası Evrak</div>
              <div className="mt-1 text-2xl font-black text-sky-700 dark:text-sky-300">{computedDocumentCount}</div>
              <div className="mt-1 text-xs font-semibold text-sky-600/70 dark:text-sky-300/60">İrsaliye + Odak evrak + ekstra adet</div>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-white/[.02]">
            <label className="flex items-center gap-3 text-sm font-bold text-slate-700 dark:text-slate-200"><input type="checkbox" checked={extraEnabled} onChange={(e) => setExtraEnabled(e.target.checked)} className="h-4 w-4 accent-sky-600" /> Ekstra evrak adedi ekle</label>
            <div className="flex items-center gap-3">{extraEnabled && <input type="number" min="0" value={extraCount} onChange={(e) => setExtraCount(e.target.value)} className="h-10 w-24 rounded-xl border border-slate-200 px-3 text-sm font-bold outline-none focus:border-sky-400 dark:border-white/10 dark:bg-[#0d141f]" />}<span className="rounded-full bg-sky-100 px-3 py-1.5 text-xs font-black text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">Hesaplanan evrak: {computedDocumentCount}</span></div>
          </div>
        </Modal>
      )}
    </Layout>
  );
}
