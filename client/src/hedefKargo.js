import {startBackgroundTask} from './EvoraBackgroundTasks';
import React, { useEffect, useState, useCallback, useMemo, useRef, useLayoutEffect, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { supabase } from './supabaseClient';
import { logAudit } from './services/operationsHub';
import {operationAccount,saveRewardedOperation} from './EvoraOperationRewardsV130';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { EvoraLoading, evoraToast } from './EvoraFeedback';
import EvoraConfirm from './EvoraConfirm';
import useTabStore from './stores/tabStore';
import { usePermissions } from './permissions/PermissionContext';
import './evora-hedef-v38.css';
import { FiArrowLeft, FiPlus, FiDownload, FiRefreshCw, FiSearch, FiCalendar, FiPackage, FiCheckCircle, FiClock, FiEdit3, FiTrash2, FiChevronLeft, FiChevronRight, FiZap, FiSliders, FiInbox, FiX, FiBarChart2 } from 'react-icons/fi';

const toInputDate = (date) => {
    const d = new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

const getTodayKey = () => toInputDate(new Date());

const getLast7Range = () => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 6);
    return { start: toInputDate(start), end: toInputDate(end) };
};

function HedefKargo({tabId}) {
    const activeTabId = useTabStore(s=>s.activeTabId);
    const active = !tabId || tabId === activeTabId;
    const {canUseAction} = usePermissions();
    const allowed = (...actions) => { if(actions.every(a=>canUseAction('/hedef-kargo',a))) return true; evoraToast('warning','Bu işlem için yetkiniz yok.'); return false; };
    const [busy,setBusy] = useState('');
    const busyRef=useRef(false);
    const [bulkConfirm,setBulkConfirm]=useState(false);
    const runBusy=async(message,fn)=>{if(busyRef.current||loading||!active)return;busyRef.current=true;setBusy(message);try{await fn();}catch(error){console.error(error);evoraToast('error',error?.message||'İşlem tamamlanamadı.');}finally{busyRef.current=false;setBusy('');}};
    const tableRef=useRef(null);
    const [fitRows,setFitRows]=useState(8);
    const [sizeMode,setSizeMode]=useState('auto');
    const navigate = useNavigate();

    const [kargoData, setKargoData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingCount, setLoadingCount] = useState(0);


    const [filterOpen, setFilterOpen] = useState(false);
    const [chartsOpen, setChartsOpen] = useState(false);
    const [sheetMode, setSheetMode] = useState(null); // null | 'add' | 'edit'
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [selectedIds, setSelectedIds] = useState(() => new Set());
    const [quickFilter, setQuickFilter] = useState('all');

    const initialRange = useMemo(() => getLast7Range(), []);
    const [dateStart, setDateStart] = useState(initialRange.start);
    const [dateEnd, setDateEnd] = useState(initialRange.end);
    const [loadedRange, setLoadedRange] = useState(initialRange);
    const [page, setPage] = useState(1);
    const pageSize = sizeMode==='auto'?fitRows:Number(sizeMode);

    const [filters, setFilters] = useState({
        __q: '',
        tarih: '',
        gonderici: '',
        tedarikci: '',
        teslim_edilen_kisi: '',
        beklenen_teslim_tarihi: '',
        teslim_tarihi: ''
    });

    const fieldLabels = {
        tarih: 'Tarih',
        gonderici: 'Gönderici',
        tedarikci: 'Tedarikçi',
        teslim_edilen_kisi: 'Teslim Edilen Kişi',
        beklenen_teslim_tarihi: 'Beklenen Teslim Tarihi',
        teslim_tarihi: 'Teslim Tarihi'
    };

    const [editForm, setEditForm] = useState({
        tarih: '',
        gonderici: '',
        tedarikci: '',
        teslim_edilen_kisi: '',
        beklenen_teslim_tarihi: '',
        teslim_tarihi: ''
    });

    const pendingRewardRequest=useRef(null);
    const [addForm, setAddForm] = useState({
        tarih: '',
        gonderici: '',
        tedarikci: '',
        teslim_edilen_kisi: '',
        beklenen_teslim_tarihi: '',
        teslim_tarihi: ''
    });

    const showToast = useCallback((type,msg)=>evoraToast(type,msg), []);
    const applyQuickFilter = (key) => {
        const next = quickFilter === key ? 'all' : key;
        setQuickFilter(next);
        showToast('info', ({all:'Tüm kayıtlar gösteriliyor.',today:'Bugün eklenenler gösteriliyor.',delivered:'Teslim edilenler gösteriliyor.',pending:'Bekleyen kayıtlar gösteriliyor.'})[next]);
    };
    useEffect(()=>{fetchData(initialRange.start,initialRange.end); // eslint-disable-next-line react-hooks/exhaustive-deps
    },[]);

    const fetchData = async (startDate = dateStart, endDate = dateEnd) => {
        if (!startDate || !endDate) {
            showToast('error', 'Başlangıç ve bitiş tarihi seçmelisin.');
            return;
        }
        if (startDate > endDate) {
            showToast('error', 'Başlangıç tarihi bitiş tarihinden sonra olamaz.');
            return;
        }

        const bgTask=startBackgroundTask(tabId,'/hedef-kargo','Hedef Kargo');
        setLoading(true);
        setLoadingCount(0);
        setPage(1);
        clearSelection();

        const chunkSize = 1000;

        // Hedef Kargo'da tarih aralığı yalnızca teslim edilmiş kayıtların
        // "Durum Tarihi" (teslim_tarihi) alanını sınırlar. Durum tarihi boş
        // kayıtlar bekleyen olduğundan tarih aralığından bağımsız yüklenir.
        // Ayrıca bugün oluşturulan kayıtlar, durum tarihi ne olursa olsun
        // "Bugün Eklenen" kartında eksiksiz görünsün diye ayrıca alınır.
        const fetchPaged = async (buildQuery) => {
            let rows = [];
            let from = 0;
            while (true) {
                const { data, error } = await buildQuery(from, from + chunkSize - 1);
                if (error) throw error;
                const batch = data || [];
                rows = rows.concat(batch);
                setLoadingCount((prev) => prev + batch.length);
                if (batch.length < chunkSize) break;
                from += chunkSize;
            }
            return rows;
        };

        try {
            setLoadingCount(0);
            const today = getTodayKey();
            const tomorrowDate = new Date();
            tomorrowDate.setDate(tomorrowDate.getDate() + 1);
            const tomorrow = toInputDate(tomorrowDate);

            const [deliveredInRange, pendingRows, addedTodayRows] = await Promise.all([
                fetchPaged((from, to) =>
                    supabase
                        .from('hedef_kargo')
                        .select('*')
                        .not('teslim_tarihi', 'is', null)
                        .gte('teslim_tarihi', startDate)
                        .lte('teslim_tarihi', endDate)
                        .order('teslim_tarihi', { ascending: false })
                        .range(from, to)
                ),
                fetchPaged((from, to) =>
                    supabase
                        .from('hedef_kargo')
                        .select('*')
                        .is('teslim_tarihi', null)
                        .order('tarih', { ascending: false })
                        .range(from, to)
                ),
                fetchPaged((from, to) =>
                    supabase
                        .from('hedef_kargo')
                        .select('*')
                        .gte('tarih', today)
                        .lt('tarih', tomorrow)
                        .order('tarih', { ascending: false })
                        .range(from, to)
                )
            ]);

            // Aynı kayıt hem "bekleyen" hem "bugün eklenen" olabileceği için
            // id bazında tekilleştiriyoruz.
            const merged = new Map();
            [...deliveredInRange, ...pendingRows, ...addedTodayRows].forEach((row) => {
                merged.set(row.id, row);
            });

            const all = Array.from(merged.values()).sort((a, b) => {
                const aDate = a.teslim_tarihi || a.tarih || '';
                const bDate = b.teslim_tarihi || b.tarih || '';
                return String(bDate).localeCompare(String(aDate));
            });

            setKargoData(all);
            setLoadedRange({ start: startDate, end: endDate });
            if(!bgTask.finish('success',`${all.length.toLocaleString('tr-TR')} kayıt yüklendi • ${pendingRows.length.toLocaleString('tr-TR')} bekleyen`))showToast('success',`${all.length.toLocaleString('tr-TR')} kayıt yüklendi • ${pendingRows.length.toLocaleString('tr-TR')} bekleyen`);
        } catch (error) {
            console.error(error);
            if(!bgTask.finish('error',error.message || 'Veri alınamadı.'))showToast('error', error.message || 'Veri alınamadı.');
        } finally {
            setLoading(false);
        }
    };

    const applyPreset = (type) => {
        const end = new Date();
        const start = new Date();
        if (type === '7d') start.setDate(end.getDate() - 6);
        if (type === '30d') start.setDate(end.getDate() - 29);
        if (type === 'month') start.setDate(1);
        const nextStart = toInputDate(start);
        const nextEnd = toInputDate(end);
        setDateStart(nextStart);
        setDateEnd(nextEnd);
        fetchData(nextStart, nextEnd);
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        if (Number.isNaN(d.getTime())) return String(dateStr);
        return d.toLocaleDateString('tr-TR', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });
    };

    const isDelivered = (item) => !!item?.teslim_tarihi;
    const isPending = (item) => !item?.teslim_tarihi;
    const isAddedToday = (item) => {
        const today = getTodayKey();
        return (item?.tarih || '').slice(0, 10) === today;
    };

    const handleFilterChange = (e) => {
        const { name, value } = e.target;
        setFilters((prev) => ({ ...prev, [name]: value }));
    };

    const clearFilters = () => {
        setFilters({
            __q: '',
            tarih: '',
            gonderici: '',
            tedarikci: '',
            teslim_edilen_kisi: '',
            beklenen_teslim_tarihi: '',
            teslim_tarihi: ''
        });
        setQuickFilter('all');
        setPage(1);
    };

    const activeFilterCount = useMemo(() => {
        const { __q, ...rest } = filters;
        return Object.values(rest).filter(Boolean).length + (__q ? 1 : 0) + (quickFilter !== 'all' ? 1 : 0);
    }, [filters, quickFilter]);

    const activeChips = useMemo(() => {
        const chips = Object.entries(filters)
            .filter(([k, v]) => k !== '__q' && !!v)
            .map(([key, val]) => ({ key, val, type: 'field' }));

        if (filters.__q) chips.unshift({ key: '__q', val: filters.__q, type: 'search' });
        if (quickFilter !== 'all') {
            const quickLabels = {
                pending: 'Bekleyen',
                delivered: 'Teslim Edilen',
                today: 'Bugün Eklenen'
            };
            chips.unshift({ key: 'quickFilter', val: quickLabels[quickFilter], type: 'quick' });
        }
        return chips;
    }, [filters, quickFilter]);

    const filteredData = useMemo(() => {
        const q = (filters.__q || '').toLocaleLowerCase('tr').trim();

        return (kargoData || []).filter((item) => {
            if (quickFilter === 'pending' && !isPending(item)) return false;
            if (quickFilter === 'delivered' && !isDelivered(item)) return false;
            if (quickFilter === 'today' && !isAddedToday(item)) return false;

            if (q) {
                const hay = [
                    item.gonderici,
                    item.tedarikci,
                    item.teslim_edilen_kisi,
                    item.tarih,
                    item.teslim_tarihi
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toString()
                    .toLocaleLowerCase('tr');

                if (!hay.includes(q)) return false;
            }

            return Object.entries(filters).every(([field, selected]) => {
                if (field === '__q') return true;
                if (selected === '') return true;
                const itemValue = (item[field] || '').toString().toLocaleLowerCase('tr');
                const selectedValue = selected.toString().toLocaleLowerCase('tr');
                return itemValue.includes(selectedValue);
            });
        });
    }, [kargoData, filters, quickFilter]);

    const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize));
    const pagedData = useMemo(() => {
        const start = (page - 1) * pageSize;
        return filteredData.slice(start, start + pageSize);
    }, [filteredData, page, pageSize]);

    useEffect(() => {
        if (page > totalPages) setPage(totalPages);
    }, [page, totalPages]);

    useEffect(()=>setPage(1),[filters,quickFilter,pageSize]);
    useEffect(()=>{if(tableRef.current)tableRef.current.scrollTop=0;},[page,pageSize]);
    useLayoutEffect(()=>{if(!active)return;const el=tableRef.current;if(!el)return;const fit=()=>{if(!el.clientHeight)return;const header=el.querySelector('thead')?.getBoundingClientRect().height||36;setFitRows(Math.max(1,Math.min(100,Math.floor((el.clientHeight-header-2)/(parseFloat(getComputedStyle(el).getPropertyValue('--ev38-row-height'))||38)))));};const ro=typeof ResizeObserver==='undefined'?null:new ResizeObserver(fit);ro?.observe(el);window.addEventListener('resize',fit);fit();return()=>{ro?.disconnect();window.removeEventListener('resize',fit);};},[active,loading]);
    const stats = useMemo(() => {
        const total = kargoData.length;
        const delivered = kargoData.filter((x) => !!x.teslim_tarihi).length;
        const pending = total - delivered;
        const today = getTodayKey();
        const addedToday = kargoData.filter((x) => (x.tarih || '').slice(0, 10) === today).length;
        const deliveryRate = total ? Math.round((delivered / total) * 100) : 0;
        return { total, delivered, pending, addedToday, deliveryRate };
    }, [kargoData]);

    const selectedCount = useMemo(() => selectedIds.size, [selectedIds]);

    const isAllVisibleSelected = useMemo(() => {
        if (!pagedData.length) return false;
        return pagedData.every((r) => selectedIds.has(r.id));
    }, [pagedData, selectedIds]);

    const toggleSelectAllVisible = () => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (isAllVisibleSelected) {
                pagedData.forEach((r) => next.delete(r.id));
            } else {
                pagedData.forEach((r) => next.add(r.id));
            }
            return next;
        });
    };

    const toggleSelectOne = (id) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const clearSelection = () => setSelectedIds(new Set());

    const openAddSheet = () => {
        if(!allowed('create'))return;
        setAddForm({
            tarih: getTodayKey(),
            gonderici: '',
            tedarikci: '',
            teslim_edilen_kisi: '',
            beklenen_teslim_tarihi: '',
            teslim_tarihi: ''
        });
        setEditingItem(null);
        setSheetMode('add');
    };

    const openEditSheet = (item) => {
        if(!allowed('edit'))return;
        setEditingItem(item);
        setEditForm({
            tarih: item.tarih ?? '',
            gonderici: item.gonderici ?? '',
            tedarikci: item.tedarikci ?? '',
            teslim_edilen_kisi: item.teslim_edilen_kisi ?? '',
            beklenen_teslim_tarihi: item.beklenen_teslim_tarihi ?? '',
            teslim_tarihi: item.teslim_tarihi ?? ''
        });
        setSheetMode('edit');
    };

    const closeSheet = () => {
        setSheetMode(null);
        setEditingItem(null);
    };

    const handleEditFormChange = useCallback((e) => {
        setEditForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    }, []);

    const handleAddFormChange = useCallback((e) => {
        setAddForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    }, []);

    const handleSave = async () => {
        if (!editingItem?.id || !allowed('edit','save')) return;

        const updatableKeys = [
            'tarih',
            'gonderici',
            'tedarikci',
            'teslim_edilen_kisi',
            'beklenen_teslim_tarihi',
            'teslim_tarihi'
        ];

        const cleaned = updatableKeys.reduce((acc, key) => {
            const val = editForm[key];
            acc[key] = val === '' ? null : val;
            return acc;
        }, {});

        const { data, error } = await supabase
            .from('hedef_kargo')
            .update(cleaned)
            .eq('id', editingItem.id)
            .select('*')
            .single();

        if (error) {
            console.error('Güncelleme hatası:', error);
            showToast('error', error.message || 'Güncellenemedi.');
            return;
        }

        if (!data) {
            showToast('error', 'Güncelleme veritabanına yansımadı.');
            return;
        }

        setKargoData((prev) => prev.map((it) => (it.id === editingItem.id ? data : it)));
        await logAudit('Hedef Kargo kaydını düzenledi', 'hedef_kargo', editingItem.id, editingItem, cleaned, '/hedef-kargo');
        showToast('success', 'Kayıt güncellendi.');
        closeSheet();
        await fetchData(loadedRange.start,loadedRange.end);
    };

    const handleAdd = async () => {
        if(!allowed('create','save'))return;
        const cleanedForm = Object.fromEntries(
            Object.entries(addForm).map(([k, v]) => [k, v === '' ? null : v])
        );

        const secure=operationAccount();
        let data,error;
        if(secure){
            try{data=await saveRewardedOperation('target_cargo',cleanedForm,pendingRewardRequest);}
            catch(e){error=e;}
        }else{
            ({data,error}=await supabase.from('hedef_kargo').insert([cleanedForm]).select('*').single());
        }

        if (error) {
            console.error('Ekleme hatası:', error);
            showToast('error', error.message || 'Kayıt eklenemedi.');
            return;
        }

        if (!data) {
            showToast('error', 'Kayıt oluşturuldu ama geri dönmedi.');
            return;
        }

        setKargoData((prev) => [data, ...prev]);
        await logAudit('Hedef Kargo kaydı ekledi', 'hedef_kargo', data.id, null, data, '/hedef-kargo',secure?{evora_operation_v130:true}:null);
        showToast('success', 'Yeni kayıt eklendi.');
        closeSheet();
        await fetchData(loadedRange.start,loadedRange.end);
    };

    const confirmDelete = (item) => {if(allowed('delete'))setDeletingItem(item);};

    const handleDeleteConfirmed = async () => {
        if (!deletingItem || !allowed('delete')) return;

        const { data:deleted, error } = await supabase
            .from('hedef_kargo')
            .delete()
            .eq('id', deletingItem.id).select('id');

        if (error) {
            console.error('Silme hatası:', error);
            showToast('error', error.message || 'Silinemedi.');
            return;
        }

        if(!deleted?.length){showToast('error','Kayıt silinmedi. Yetkiyi ve kayıt durumunu kontrol edin.');return;}
        setKargoData((prev) => prev.filter((item) => item.id !== deletingItem.id));
        setSelectedIds((prev) => {
            const next = new Set(prev);
            next.delete(deletingItem.id);
            return next;
        });
        setDeletingItem(null);
        await logAudit('Hedef Kargo kaydını sildi', 'hedef_kargo', deletingItem.id, deletingItem, null, '/hedef-kargo');
        showToast('success', 'Kayıt silindi.');
        await fetchData(loadedRange.start,loadedRange.end);
    };

    const handleBulkDelete = async () => {
        if (!selectedIds.size || !allowed('bulk','delete')) return;

        const ids = Array.from(selectedIds);

        const { data:deleted, error } = await supabase
            .from('hedef_kargo')
            .delete()
            .in('id', ids).select('id');

        if (error) {
            console.error('Toplu silme hatası:', error);
            showToast('error', error.message || 'Toplu silme başarısız.');
            return;
        }

        const removed=new Set((deleted||[]).map(r=>r.id));
        if(!removed.size){showToast('error','Hiçbir kayıt silinmedi.');return;}
        setKargoData(prev=>prev.filter(r=>!removed.has(r.id)));
        clearSelection();
        showToast(removed.size===ids.length?'success':'warning', `${removed.size} / ${ids.length} kayıt silindi.`);
        await fetchData(loadedRange.start,loadedRange.end);
    };

    const exportToExcel = async () => {
        if(!allowed('export'))return;
        if (!filteredData.length) {
            showToast('error', 'Excel için dışa aktarılacak kayıt bulunamadı.');
            return;
        }

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Odak Lojistik';
        workbook.lastModifiedBy = 'Hedef Kargo';
        workbook.created = new Date();
        workbook.modified = new Date();
        workbook.company = 'Odak Lojistik';
        workbook.subject = 'Hedef Kargo Operasyon Raporu';
        workbook.title = 'Hedef Kargo Operasyon Raporu';
        workbook.description = 'Hedef Kargo ekranından oluşturulan operasyon ve teslimat raporu.';

        const COLORS = {
            navy: '0F172A',
            navy2: '111827',
            slate: '334155',
            muted: '64748B',
            line: 'E2E8F0',
            soft: 'F8FAFC',
            soft2: 'F1F5F9',
            sky: '0284C7',
            cyan: '06B6D4',
            skySoft: 'E0F2FE',
            cyanSoft: 'CFFAFE',
            green: '059669',
            greenSoft: 'D1FAE5',
            amber: 'D97706',
            amberSoft: 'FEF3C7',
            white: 'FFFFFF',
            rose: 'E11D48',
            roseSoft: 'FFE4E6'
        };

        const thinBorder = {
            top: { style: 'thin', color: { argb: COLORS.line } },
            left: { style: 'thin', color: { argb: COLORS.line } },
            bottom: { style: 'thin', color: { argb: COLORS.line } },
            right: { style: 'thin', color: { argb: COLORS.line } }
        };

        const reportStart = loadedRange?.start || dateStart;
        const reportEnd = loadedRange?.end || dateEnd;
        const generatedAt = new Date().toLocaleString('tr-TR');
        const deliveredCount = filteredData.filter((item) => isDelivered(item)).length;
        const pendingCount = filteredData.length - deliveredCount;
        const deliveredRate = filteredData.length ? Math.round((deliveredCount / filteredData.length) * 100) : 0;

        const makeCounts = (field) => {
            const map = new Map();
            filteredData.forEach((item) => {
                const value = String(item?.[field] || '').trim();
                if (!value) return;
                map.set(value, (map.get(value) || 0) + 1);
            });
            return [...map.entries()].sort((a, b) => b[1] - a[1]);
        };

        const senderRanking = makeCounts('gonderici');
        const supplierRanking = makeCounts('tedarikci');
        const receiverRanking = makeCounts('teslim_edilen_kisi');

        const summary = workbook.addWorksheet('Yönetici Özeti', {
            views: [{ showGridLines: false }],
            properties: { defaultRowHeight: 20 }
        });

        summary.columns = [
            { key: 'A', width: 4 },
            { key: 'B', width: 23 },
            { key: 'C', width: 17 },
            { key: 'D', width: 4 },
            { key: 'E', width: 23 },
            { key: 'F', width: 17 },
            { key: 'G', width: 4 },
            { key: 'H', width: 23 },
            { key: 'I', width: 17 },
            { key: 'J', width: 4 }
        ];

        summary.mergeCells('A1:J3');
        const titleCell = summary.getCell('A1');
        titleCell.value = 'ODAK LOJİSTİK  •  HEDEF KARGO';
        titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.navy } };
        titleCell.font = { bold: true, size: 22, color: { argb: COLORS.white }, name: 'Aptos Display' };
        titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

        summary.mergeCells('A4:J4');
        const subtitleCell = summary.getCell('A4');
        subtitleCell.value = 'OPERASYON & TESLİMAT ANALİZ RAPORU';
        subtitleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.sky } };
        subtitleCell.font = { bold: true, size: 11, color: { argb: COLORS.white }, name: 'Aptos' };
        subtitleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 2 };
        summary.getRow(4).height = 28;

        summary.mergeCells('B6:F6');
        summary.getCell('B6').value = `Rapor dönemi: ${formatDate(reportStart)} – ${formatDate(reportEnd)}`;
        summary.getCell('B6').font = { bold: true, size: 11, color: { argb: COLORS.slate }, name: 'Aptos' };
        summary.mergeCells('G6:I6');
        summary.getCell('G6').value = `Oluşturulma: ${generatedAt}`;
        summary.getCell('G6').font = { size: 10, color: { argb: COLORS.muted }, name: 'Aptos' };
        summary.getCell('G6').alignment = { horizontal: 'right' };

        const addKpi = (range, label, value, accent, softColor, helper) => {
            summary.mergeCells(range);
            const tl = range.split(':')[0];
            const cell = summary.getCell(tl);
            cell.value = `${label}\n${value}${helper ? `\n${helper}` : ''}`;
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: softColor } };
            cell.font = { bold: true, size: 11, color: { argb: accent }, name: 'Aptos' };
            cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
            cell.border = thinBorder;
        };

        addKpi('B8:C11', 'TOPLAM KAYIT', filteredData.length.toLocaleString('tr-TR'), COLORS.sky, COLORS.skySoft, 'Filtrelenmiş rapor sonucu');
        addKpi('E8:F11', 'TESLİM EDİLEN', deliveredCount.toLocaleString('tr-TR'), COLORS.green, COLORS.greenSoft, `%${deliveredRate} tamamlanma`);
        addKpi('H8:I11', 'BEKLEYEN', pendingCount.toLocaleString('tr-TR'), COLORS.amber, COLORS.amberSoft, 'Teslim tarihi bulunmayan');

        summary.mergeCells('B13:I13');
        summary.getCell('B13').value = 'OPERASYON ÖZETİ';
        summary.getCell('B13').font = { bold: true, size: 12, color: { argb: COLORS.navy }, name: 'Aptos' };
        summary.getCell('B13').border = { bottom: { style: 'medium', color: { argb: COLORS.sky } } };

        const summaryRows = [
            ['B15', 'C15', 'Benzersiz Gönderici', senderRanking.length],
            ['E15', 'F15', 'Benzersiz Tedarikçi', supplierRanking.length],
            ['H15', 'I15', 'Teslim Alan Kişi', receiverRanking.length],
            ['B17', 'C17', 'Teslim Oranı', `%${deliveredRate}`],
            ['E17', 'F17', 'En Yoğun Gönderici', senderRanking[0]?.[0] || '-'],
            ['H17', 'I17', 'En Yoğun Tedarikçi', supplierRanking[0]?.[0] || '-']
        ];
        summaryRows.forEach(([labelCell, valueCell, label, value]) => {
            summary.getCell(labelCell).value = label;
            summary.getCell(labelCell).font = { bold: true, color: { argb: COLORS.muted }, size: 9, name: 'Aptos' };
            summary.getCell(valueCell).value = value;
            summary.getCell(valueCell).font = { bold: true, color: { argb: COLORS.navy }, size: 11, name: 'Aptos' };
        });

        const writeRanking = (startCol, title, rows, accent) => {
            const start = summary.getColumn(startCol).number;
            const left = summary.getCell(20, start);
            const right = summary.getCell(20, start + 1);
            summary.mergeCells(20, start, 20, start + 1);
            left.value = title;
            left.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: accent } };
            left.font = { bold: true, color: { argb: COLORS.white }, size: 10, name: 'Aptos' };
            left.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
            void right;
            rows.slice(0, 6).forEach(([name, count], index) => {
                const row = 21 + index;
                const nameCell = summary.getCell(row, start);
                const countCell = summary.getCell(row, start + 1);
                nameCell.value = name;
                countCell.value = count;
                nameCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: index % 2 ? COLORS.white : COLORS.soft } };
                countCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: index % 2 ? COLORS.white : COLORS.soft } };
                nameCell.font = { size: 9, color: { argb: COLORS.slate }, name: 'Aptos' };
                countCell.font = { bold: true, size: 9, color: { argb: accent }, name: 'Aptos' };
                countCell.alignment = { horizontal: 'center' };
                nameCell.border = thinBorder;
                countCell.border = thinBorder;
            });
        };

        writeRanking('B', 'EN YOĞUN GÖNDERİCİLER', senderRanking, COLORS.sky);
        writeRanking('E', 'EN YOĞUN TEDARİKÇİLER', supplierRanking, COLORS.cyan);
        writeRanking('H', 'TESLİM ALAN KİŞİLER', receiverRanking, COLORS.green);

        summary.mergeCells('B29:I29');
        summary.getCell('B29').value = 'Bu rapor Hedef Kargo ekranındaki Durum/Teslim Tarihi aralığı ve aktif filtreler dikkate alınarak hazırlanmıştır.';
        summary.getCell('B29').font = { italic: true, size: 9, color: { argb: COLORS.muted }, name: 'Aptos' };
        summary.getCell('B29').alignment = { wrapText: true };

        summary.pageSetup = {
            orientation: 'landscape',
            paperSize: 9,
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 1,
            margins: { left: 0.3, right: 0.3, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 }
        };
        summary.headerFooter.oddFooter = '&LODAK LOJİSTİK&C Hedef Kargo&R Sayfa &P / &N';

        const worksheet = workbook.addWorksheet('Kargo Kayıtları', {
            views: [{ state: 'frozen', ySplit: 8, showGridLines: false }],
            properties: { defaultRowHeight: 21 }
        });

        worksheet.columns = [
            { key: 'tarih', width: 18 },
            { key: 'gonderici', width: 31 },
            { key: 'tedarikci', width: 31 },
            { key: 'teslim_edilen_kisi', width: 29 },
            { key: 'teslim_tarihi', width: 18 },
            { key: 'durum', width: 18 }
        ];

        worksheet.mergeCells('A1:F2');
        const detailTitle = worksheet.getCell('A1');
        detailTitle.value = 'ODAK LOJİSTİK  •  HEDEF KARGO DETAY RAPORU';
        detailTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.navy } };
        detailTitle.font = { bold: true, size: 18, color: { argb: COLORS.white }, name: 'Aptos Display' };
        detailTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        worksheet.getRow(1).height = 28;
        worksheet.getRow(2).height = 23;

        worksheet.mergeCells('A3:F3');
        worksheet.getCell('A3').value = `${formatDate(reportStart)} – ${formatDate(reportEnd)}  •  ${filteredData.length.toLocaleString('tr-TR')} kayıt  •  Teslim: ${deliveredCount.toLocaleString('tr-TR')}  •  Bekleyen: ${pendingCount.toLocaleString('tr-TR')}`;
        worksheet.getCell('A3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.sky } };
        worksheet.getCell('A3').font = { bold: true, size: 10, color: { argb: COLORS.white }, name: 'Aptos' };
        worksheet.getCell('A3').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        worksheet.getRow(3).height = 24;

        worksheet.mergeCells('A5:F5');
        worksheet.getCell('A5').value = activeFilterCount
            ? `Aktif filtre sayısı: ${activeFilterCount}  •  Bu dosya yalnızca ekranda filtrelenmiş kayıtları içerir.`
            : 'Aktif ek filtre yok  •  Seçili Durum/Teslim Tarihi aralığındaki tüm kayıtlar rapora dahil edilmiştir.';
        worksheet.getCell('A5').font = { italic: true, size: 9, color: { argb: COLORS.muted }, name: 'Aptos' };
        worksheet.getCell('A5').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.soft } };
        worksheet.getCell('A5').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

        const headerRow = 8;
        const headers = ['TARİH', 'GÖNDERİCİ', 'TEDARİKÇİ', 'TESLİM EDİLEN KİŞİ', 'TESLİM TARİHİ', 'DURUM'];
        worksheet.getRow(headerRow).values = headers;
        worksheet.getRow(headerRow).height = 30;
        worksheet.getRow(headerRow).eachCell((cell) => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.navy } };
            cell.font = { color: { argb: COLORS.white }, bold: true, size: 10, name: 'Aptos' };
            cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
            cell.border = thinBorder;
        });

        filteredData.forEach((item, index) => {
            const delivered = isDelivered(item);
            const row = worksheet.addRow({
                tarih: formatDate(item.tarih),
                gonderici: item.gonderici || '-',
                tedarikci: item.tedarikci || '-',
                teslim_edilen_kisi: item.teslim_edilen_kisi || '-',
                teslim_tarihi: item.teslim_tarihi ? formatDate(item.teslim_tarihi) : '-',
                durum: delivered ? 'TESLİM EDİLDİ' : 'BEKLİYOR'
            });

            row.height = 24;
            row.eachCell((cell, colNumber) => {
                cell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: index % 2 === 0 ? COLORS.white : COLORS.soft }
                };
                cell.font = { size: 10, color: { argb: COLORS.slate }, name: 'Aptos' };
                cell.alignment = {
                    vertical: 'middle',
                    horizontal: colNumber === 1 || colNumber >= 5 ? 'center' : 'left',
                    wrapText: true
                };
                cell.border = {
                    bottom: { style: 'thin', color: { argb: COLORS.line } }
                };
            });

            const statusCell = row.getCell(6);
            statusCell.font = {
                bold: true,
                size: 9,
                color: { argb: delivered ? COLORS.green : COLORS.amber },
                name: 'Aptos'
            };
            statusCell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: delivered ? COLORS.greenSoft : COLORS.amberSoft }
            };
            statusCell.alignment = { vertical: 'middle', horizontal: 'center' };
        });

        const lastRow = Math.max(headerRow + 1, worksheet.rowCount);
        worksheet.autoFilter = {
            from: { row: headerRow, column: 1 },
            to: { row: lastRow, column: 6 }
        };

        worksheet.pageSetup = {
            orientation: 'landscape',
            paperSize: 9,
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 0,
            margins: { left: 0.25, right: 0.25, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
            printTitlesRow: '1:8'
        };
        worksheet.headerFooter.oddHeader = '&L&"Aptos,Bold"ODAK LOJİSTİK&C&"Aptos"Hedef Kargo';
        worksheet.headerFooter.oddFooter = `&L${formatDate(reportStart)} - ${formatDate(reportEnd)}&C${generatedAt}&R Sayfa &P / &N`;

        worksheet.getRow(lastRow + 2).height = 8;
        worksheet.mergeCells(`A${lastRow + 3}:F${lastRow + 3}`);
        const footerNote = worksheet.getCell(`A${lastRow + 3}`);
        footerNote.value = 'ODAK LOJİSTİK • Hedef Kargo Operasyon Raporu';
        footerNote.font = { bold: true, size: 9, color: { argb: COLORS.muted }, name: 'Aptos' };
        footerNote.alignment = { horizontal: 'right' };

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });
        const safeStart = reportStart || 'baslangic';
        const safeEnd = reportEnd || 'bitis';
        saveAs(blob, `hedef_kargo_${safeStart}_${safeEnd}.xlsx`);
        showToast('success', 'Modern Excel raporu hazırlandı.');
    };

    const uniqueValues = useCallback(
        (field) => {
            const vals = [
                ...new Set(
                    kargoData
                        .map((item) => (item[field] || '').toString().trim())
                        .filter(Boolean)
                )
            ];
            return vals.slice(0, 80);
        },
        [kargoData]
    );

    const fmt=n=>Number(n||0).toLocaleString('tr-TR');
    const shortDate=v=>v?String(v).slice(0,10).split('-').reverse().join('.'): '—';
    const trend=useMemo(()=>{const map=new Map();kargoData.forEach(r=>{const d=String(r.teslim_tarihi||'').slice(0,10);if(d&&d>=loadedRange.start&&d<=loadedRange.end)map.set(d,(map.get(d)||0)+1);});return [...map].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,count])=>({date,label:date.slice(8,10)+'.'+date.slice(5,7),count}));},[kargoData,loadedRange]);
    const distribution=[{name:'Teslim edilen',count:stats.delivered,color:'#239e83'},{name:'Bekleyen',count:stats.pending,color:'#d9a444'}].filter(x=>x.count>0);
    const tooltipStyle={background:'var(--ev-surface)',border:'1px solid var(--ev-line)',color:'var(--ev-text)',borderRadius:8};
    const fieldNames=Object.entries(fieldLabels);
    const disabled=loading||!!busy;
    return <div className="evora-workspace ev38 ev76-table-first">
        {active&&(loading||busy)&&!sheetMode&&<EvoraLoading message={busy||'Hedef Kargo yükleniyor…'} detail={loading?`${fmt(loadingCount)} satır okundu.`:'Lütfen bekleyin.'}/>}
        {active&&deletingItem&&!busy&&<EvoraConfirm title="Kayıt silinsin mi?" message={`${deletingItem.gonderici||'Seçilen'} kaydı kalıcı olarak silinecek.`} danger confirmLabel="Sil" onCancel={()=>setDeletingItem(null)} onConfirm={()=>runBusy('Kayıt siliniyor…',handleDeleteConfirmed)}/>}
        {active&&bulkConfirm&&<EvoraConfirm title="Seçilen kayıtlar silinsin mi?" message={`${selectedCount} seçili kayıt (diğer sayfalardakiler dahil) kalıcı olarak silinecek.`} danger confirmLabel="Seçilenleri sil" onCancel={()=>setBulkConfirm(false)} onConfirm={()=>{setBulkConfirm(false);runBusy('Kayıtlar siliniyor…',handleBulkDelete);}}/>}
        <header className="ev38-head"><div><h1>Hedef Kargo</h1></div><div className="ev38-actions"><button className="evora-btn evora-btn--ghost" onClick={()=>navigate('/app/anasayfa')}><FiArrowLeft/> Genel bakış</button><button type="button" className="evora-btn" data-permission-ignore="true" aria-haspopup="dialog" onClick={()=>{setChartsOpen(true);showToast('info','Teslimat analizleri açıldı.');}}><FiBarChart2/> Analizler</button><button className="evora-btn" disabled={disabled} onClick={()=>fetchData(dateStart,dateEnd)}><FiRefreshCw/> Yenile</button><button className="evora-btn" data-permission-action="export" disabled={disabled||!filteredData.length} onClick={()=>runBusy('Excel raporu hazırlanıyor…',exportToExcel)}><FiDownload/> Excel</button><button className="evora-btn evora-btn--primary" data-permission-action="create" disabled={disabled} onClick={openAddSheet}><FiPlus/> Yeni kayıt</button></div></header>
        <section className="ev38-range"><div className="ev38-range-title"><FiCalendar/><strong>Durum tarihi</strong></div><label><span>Başlangıç</span><input aria-label="Başlangıç tarihi" className="evora-field" type="date" value={dateStart} onChange={e=>setDateStart(e.target.value)}/></label><label><span>Bitiş</span><input aria-label="Bitiş tarihi" className="evora-field" type="date" value={dateEnd} onChange={e=>setDateEnd(e.target.value)}/></label><div className="ev38-actions ev38-presets">{[['today','Bugün'],['7d','Son 7 gün'],['30d','Son 30 gün'],['month','Bu ay']].map(([key,label])=><button key={key} className="evora-btn" disabled={disabled} onClick={()=>applyPreset(key)}>{label}</button>)}</div><button className="evora-btn evora-btn--primary" disabled={disabled} onClick={()=>fetchData(dateStart,dateEnd)}>Verileri getir</button></section>
        <div className="ev38-metrics">{[['all','Toplam kayıt',stats.total,FiPackage],['today','Bugün eklenen',stats.addedToday,FiZap],['delivered','Teslim edilen',stats.delivered,FiCheckCircle],['pending','Bekleyen',stats.pending,FiClock]].map(([key,label,value,Icon])=><button key={key} type="button" data-permission-ignore="true" className={quickFilter===key?'is-active':''} aria-pressed={quickFilter===key} onClick={()=>applyQuickFilter(key)}><Icon/><span>{label}<strong>{fmt(value)}</strong></span></button>)}<div className="ev38-rate"><span>Teslim oranı<strong>%{stats.deliveryRate}</strong></span><div><i style={{width:`${stats.deliveryRate}%`}}/></div></div></div>
        <section className="ev38-records"><div className="ev38-toolbar"><div className="ev38-search"><FiSearch/><input className="evora-field" aria-label="Kargo kayıtlarında ara" name="__q" value={filters.__q} onChange={handleFilterChange} placeholder="Gönderici, tedarikçi, teslim alan veya tarih ara…"/></div><button className="evora-btn" onClick={()=>setFilterOpen(true)}><FiSliders/> Filtreler {activeFilterCount?`(${activeFilterCount})`:''}</button>{activeFilterCount>0&&<button className="evora-btn" onClick={clearFilters}><FiX/> Temizle</button>}{selectedCount>0&&<><button className="evora-btn" onClick={clearSelection}>{selectedCount} seçili · Temizle</button><button className="evora-btn evora-btn--danger" data-permission-action="bulk" disabled={disabled} onClick={()=>{if(allowed('bulk','delete'))setBulkConfirm(true);}}><FiTrash2/> Seçilenleri sil</button></>}</div>
        <div className="ev38-range-note">{shortDate(loadedRange.start)} – {shortDate(loadedRange.end)} · Bekleyenler tarih aralığından bağımsız · Bugün eklenenler dahil {activeChips.length>0&&<span> · {activeChips.length} aktif filtre</span>}</div>
        <div className="ev38-scroll" ref={tableRef}><table className="ev38-table"><thead><tr><th><input aria-label="Sayfadaki kayıtları seç" type="checkbox" checked={isAllVisibleSelected} onChange={toggleSelectAllVisible}/></th>{['Tarih','Gönderici','Tedarikçi','Teslim edilen kişi','Beklenen teslim','Durum','İşlemler'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{pagedData.map(item=><tr key={item.id} className={selectedIds.has(item.id)?'is-selected':''}><td><input type="checkbox" aria-label={`Kayıt ${item.id} seç`} checked={selectedIds.has(item.id)} onChange={()=>toggleSelectOne(item.id)}/></td><td title={formatDate(item.tarih)}>{shortDate(item.tarih)} {isAddedToday(item)&&<small className="ev38-today">Bugün</small>}</td><td title={item.gonderici||''}><strong>{item.gonderici||'—'}</strong></td><td title={item.tedarikci||''}>{item.tedarikci||'—'}</td><td title={item.teslim_edilen_kisi||''}>{item.teslim_edilen_kisi||'—'}</td><td>{shortDate(item.beklenen_teslim_tarihi)}</td><td><span className={`ev38-status ${item.teslim_tarihi?'is-delivered':'is-pending'}`}>{item.teslim_tarihi?<FiCheckCircle/>:<FiClock/>}{item.teslim_tarihi?shortDate(item.teslim_tarihi):'Bekleyen'}</span></td><td><div className="ev38-row-actions"><button className="evora-btn" title="Kaydı düzenle" aria-label="Kaydı düzenle" data-permission-action="edit" disabled={disabled} onClick={()=>openEditSheet(item)}><FiEdit3/></button><button className="evora-btn evora-btn--danger" title="Kaydı sil" aria-label="Kaydı sil" data-permission-action="delete" disabled={disabled} onClick={()=>confirmDelete(item)}><FiTrash2/></button></div></td></tr>)}{!loading&&!pagedData.length&&<tr><td colSpan={8} className="ev38-empty"><FiInbox/> Kayıt bulunamadı.</td></tr>}</tbody></table></div>
        <footer className="ev38-pagination"><span>{filteredData.length?fmt((page-1)*pageSize+1):'0'}–{fmt(Math.min(page*pageSize,filteredData.length))} / {fmt(filteredData.length)} kayıt</span><div><button className="evora-btn" aria-label="Önceki sayfa" disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}><FiChevronLeft/></button><strong>{page} / {totalPages}</strong><button className="evora-btn" aria-label="Sonraki sayfa" disabled={page>=totalPages} onClick={()=>setPage(p=>Math.min(totalPages,p+1))}><FiChevronRight/></button></div><label>Satır <select value={sizeMode} onChange={e=>{setSizeMode(e.target.value);showToast('info',e.target.value==='auto'?'Satır sayısı ekrana göre ayarlanıyor.':`Sayfa başına ${e.target.value} satır.`);}}><option value="auto">Otomatik ({fitRows})</option>{[25,50,100].map(n=><option key={n} value={n}>{n}</option>)}</select></label></footer></section>
        {active&&chartsOpen&&<HedefModal title="Teslimat analizleri" description="Grafikler tablo alanını kaplamadan burada gösterilir." extraClass="ev76-analysis" onClose={()=>{setChartsOpen(false);showToast('info','Tablo görünümüne dönüldü.');}}><div className="ev38-charts"><section className="ev38-chart"><header><div><h2>Günlük teslimatlar</h2><p>Seçilen durum tarihi aralığı</p></div><span className="ev38-muted">{trend.length} kayıt günü</span></header><div className="ev38-chart-body">{active&&trend.length?<ResponsiveContainer width="100%" height="100%"><BarChart data={trend} margin={{top:5,right:8,left:0,bottom:0}}><CartesianGrid vertical={false} stroke="var(--ev-line)" strokeDasharray="3 4"/><XAxis dataKey="label" tick={{fontSize:11,fill:'var(--ev-muted)'}} minTickGap={12} axisLine={false} tickLine={false}/><YAxis width={38} tick={{fontSize:11,fill:'var(--ev-muted)'}} allowDecimals={false} tickCount={4} axisLine={false} tickLine={false}/><Tooltip labelFormatter={(_,payload)=>payload?.[0]?.payload?.date||''} contentStyle={tooltipStyle}/><Bar dataKey="count" name="Teslimat" fill="#3286df" radius={[4,4,0,0]} maxBarSize={34} isAnimationActive={false}/></BarChart></ResponsiveContainer>:<span className="ev38-chart-empty">Teslimat kaydı yok</span>}</div></section><section className="ev38-chart"><header><div><h2>Teslimat dağılımı</h2><p>Yüklenen kayıtlar · bekleyenler dahil</p></div></header><div className="ev38-distribution"><div className="ev38-chart-body">{active&&distribution.length?<ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={distribution} dataKey="count" nameKey="name" innerRadius="58%" outerRadius="88%" paddingAngle={distribution.length>1?2:0} stroke="none" isAnimationActive={false}>{distribution.map(x=><Cell key={x.name} fill={x.color}/>)}</Pie><Tooltip contentStyle={tooltipStyle}/></PieChart></ResponsiveContainer>:<span className="ev38-chart-empty">Kayıt yok</span>}</div><div className="ev38-status-legend">{[['Teslim edilen',stats.delivered,'#239e83'],['Bekleyen',stats.pending,'#d9a444']].map(([label,count,color])=><button key={label} data-permission-ignore="true" onClick={()=>{const key=label==='Bekleyen'?'pending':'delivered';setQuickFilter(key);setChartsOpen(false);showToast('info',label+' kayıtlar gösteriliyor.');}}><i style={{background:color}}/><span>{label}</span><strong>{fmt(count)}</strong><small>%{stats.total?Math.round(count/stats.total*100):0}</small></button>)}</div></div></section></div></HedefModal>}
        {active&&filterOpen&&<HedefModal title="Filtreler" description="Kargo kayıtlarını alanlara göre daraltın." onClose={()=>setFilterOpen(false)}><div className="ev38-fields">{fieldNames.map(([name,label])=><label key={name}>{label}<input className="evora-field" name={name} type={name.includes('tarih')?'date':'text'} value={filters[name]} onChange={handleFilterChange} list={name.includes('tarih')?undefined:`ev38-filter-${name}`}/>{!name.includes('tarih')&&<datalist id={`ev38-filter-${name}`}>{uniqueValues(name).map(v=><option key={v} value={v}/>)}</datalist>}</label>)}</div><div className="ev38-modal-actions"><button className="evora-btn" onClick={clearFilters}>Temizle</button><button className="evora-btn evora-btn--primary" onClick={()=>{setFilterOpen(false);showToast('success','Filtreler uygulandı.');}}>Uygula</button></div></HedefModal>}
        {active&&sheetMode&&<HedefModal title={sheetMode==='edit'?'Kayıt düzenle':'Yeni kayıt'} description="Gönderi ve teslimat bilgilerini girin." busy={busy|| (loading?'Kayıtlar yenileniyor…':'')} onClose={closeSheet}><form onSubmit={e=>{e.preventDefault();runBusy('Kayıt kaydediliyor…',sheetMode==='edit'?handleSave:handleAdd);}}><div className="ev38-fields">{fieldNames.map(([name,label])=><label key={name}>{label}<input className="evora-field" name={name} type={name.includes('tarih')?'date':'text'} value={(sheetMode==='edit'?editForm:addForm)[name]||''} onChange={sheetMode==='edit'?handleEditFormChange:handleAddFormChange}/></label>)}</div><p className="ev38-muted">Teslim tarihi boş bırakılırsa kayıt bekleyen olarak gösterilir.</p><div className="ev38-modal-actions"><button type="button" className="evora-btn" onClick={closeSheet}>Vazgeç</button><button type="submit" className="evora-btn evora-btn--primary" data-permission-action="save" disabled={disabled}>Kaydet</button></div></form></HedefModal>}
    </div>;
}
function HedefModal({title,description,onClose,busy,children,extraClass=''}){const ref=useRef(null);const id=useId();useEffect(()=>{const d=ref.current;const prev=document.activeElement;d.showModal();return()=>{if(d.open)d.close();if(prev?.isConnected)prev.focus();};},[]);return createPortal(<dialog ref={ref} className={`ev38-dialog ${extraClass}`} aria-labelledby={id} onCancel={e=>{e.preventDefault();if(!busy)onClose();}}><header><div><h2 id={id}>{title}</h2><p>{description}</p></div><button type="button" className="evora-btn evora-btn--ghost" disabled={!!busy} onClick={onClose} aria-label="Kapat"><FiX/></button></header><div className="ev38-dialog-content">{busy?<EvoraLoading blocking={false} message={busy}/>:children}</div></dialog>,document.body);}
export default HedefKargo;
