import {startBackgroundTask} from './EvoraBackgroundTasks';
// TopluEvraklar.jsx (Güncel - Modern UI + tema uyumlu HERO + modern butonlar + filtre paneli düzeltildi)
import React, { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabaseClient";
import {
    FiFile,
    FiFilter,
    FiX,
    FiDownload,
    FiTrash2,
    FiEdit2,
    FiSearch,
    FiChevronRight,
    FiEye,
    FiTrendingUp,
    FiMapPin,
    FiActivity,
    FiArrowLeft,
    FiChevronDown,
    FiChevronUp,
    FiTarget,
} from "react-icons/fi";
import Layout from "./components/Layout";
import useTabStore from "./stores/tabStore";
import {usePermissions} from "./permissions/PermissionContext";
import { EvoraLoading, evoraToast } from "./EvoraFeedback";
import EvoraConfirm from "./EvoraConfirm";
import "./evora-evrak-v31.css";
import "./evora-evraklar-v33.css";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { useLocation, useNavigate } from "react-router-dom";
import EditEvrakModal from "./components/EditEvrakModal";
// EVORA_V132_DOCUMENT_EDIT
import { operationAccount as documentEditRewardAccountV132, saveRewardedDocumentEditV132 } from "./EvoraOperationRewardsV130";
import { AreaChart, Area, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, PieChart, Pie, Cell } from "recharts";

/* ---------- mini ui kit (bu sayfaya özel) ---------- */
const cx = (...a) => a.filter(Boolean).join(" ");

function Btn({ variant = "primary", size = "md", leftIcon: L, rightIcon: R, className, children, ...props }) {
    return <button type="button" className={cx('evora-btn', 'ev33-btn', variant==='primary'?'evora-btn--primary':variant==='danger'?'evora-btn--danger':variant==='ghost'?'evora-btn--ghost':'',size==='sm'?'ev33-small':'',className)} {...props}>{L&&<L/>}{children}{R&&<R/>}</button>;
}
function IconBtn({ title, children, variant, className, ...props }) {
    return <button type="button" title={title} aria-label={title} className={cx('evora-btn ev33-icon',variant==='danger'?'evora-btn--danger':'',className)} {...props}>{children}</button>;
}

/* ---------- component ---------- */
function TopluEvraklar({tabId}) {
    const activeTabId = useTabStore(s=>s.activeTabId);
    const active = !tabId || tabId===activeTabId;
    const {canUseAction}=usePermissions();
    const allowed=action=>{if(canUseAction('/toplu-evraklar',action))return true;evoraToast('warning','Bu işlem için yetkiniz yok.');return false;};
    const [query,setQuery]=useState('');
    const [page,setPage]=useState(1);
    const [sizeMode,setSizeMode]=useState('auto');
    const [fitRows,setFitRows]=useState(8);
    const tableViewport=useRef(null);
    const pageSize=sizeMode==='auto'?fitRows:Number(sizeMode);
    const [loadError,setLoadError]=useState('');
    const [busy,setBusy]=useState('');
    const [confirm,setConfirm]=useState(null);
    const busyRef=useRef(false);
    const ask=(title,message,confirmLabel,action,danger=false)=>setConfirm({title,message,confirmLabel,action,danger});
    const run=async(message,action,success)=>{
        if(busyRef.current)return;
        busyRef.current=true;setBusy(message);
        try {await action();if(success)evoraToast('success',success);}
        catch(e){console.error(e);evoraToast('error', e?.message || 'İşlem tamamlanamadı.');}
        finally{busyRef.current=false;setBusy('');}
    };
    const navigate = useNavigate();
    const location = useLocation();

    const [evraklar, setEvraklar] = useState([]);
    const [lokasyonlar, setLokasyonlar] = useState({});
    const [projeler, setProjeler] = useState({});
    const [loading, setLoading] = useState(true);

    // kart -> panel
    const [panelOpen, setPanelOpen] = useState(false);
    const [panelTitle, setPanelTitle] = useState("");
    const [panelRows, setPanelRows] = useState([]);
    const [panelSearch, setPanelSearch] = useState("");
    const [highlightedEvrakId, setHighlightedEvrakId] = useState(null);

    // filtre state'leri
    const initialFilterState = {
        startDate: "",
        endDate: "",
        lokasyon: [],
        proje: [],
        aciklama: "",
        seferno: "",
    };
    const [filters, setFilters] = useState(initialFilterState);
    const [showFilters, setShowFilters] = useState(false);
    const [draft, setDraft] = useState(initialFilterState);

    const hasActiveFilters = Boolean(
        filters.startDate || filters.endDate || filters.lokasyon?.length || filters.proje?.length || filters.aciklama || filters.seferno
    );

    const [selectedEvrak, setSelectedEvrak] = useState(null);
    const [showEditModal, setShowEditModal] = useState(false);

    const [deletingId, setDeletingId] = useState(null);
    const [acikProjeId, setAcikProjeId] = useState(null);

    // Detay kartı
    const [detailEvrak, setDetailEvrak] = useState(null);
    const [showDetailCard, setShowDetailCard] = useState(false);


    useEffect(() => {
        fetchVeriler();
    }, []);

    const fetchVeriler = async (feedback=false) => {
        const bgTask=startBackgroundTask(tabId,'/toplu-evraklar','Tüm Evraklar');
        setLoading(true);setLoadError('');
        try {
        const { data: evrakData, error } = await supabase
            .from("evraklar")
            .select(
                `
        id,
        tarih,
        lokasyonid,
        sefersayisi,
        evrakseferler:evrakseferler!fk_evrakseferler_evrakid (
          seferno,
          aciklama
        ),
        evrakproje:evrakproje!fk_evrakproje_evrakid (
          projeid,
          sefersayisi
        )
      `
            );

        if(error) throw error;

        const sortedEvraklar = (evrakData || []).sort((a, b) => new Date(b.tarih) - new Date(a.tarih));

        const [loc,pro] = await Promise.all([supabase.from("lokasyonlar").select("*"),supabase.from("projeler").select("*")]);
        if(loc.error||pro.error)throw loc.error||pro.error;
        const lokasyonData=loc.data,projeData=pro.data;

        const lokasyonMap = {};
        lokasyonData?.forEach((l) => (lokasyonMap[l.id] = l.lokasyon));

        const projeMap = {};
        projeData?.forEach((p) => (projeMap[p.id] = p.proje));

        setEvraklar(sortedEvraklar);
        setLokasyonlar(lokasyonMap);
        setProjeler(projeMap);
        if(!bgTask.finish('success',`${sortedEvraklar.length} evrak yüklendi.`)&&feedback)evoraToast('success','Evrak listesi yenilendi.');
        return true;
        } catch(e){console.error(e);setLoadError(e?.message||'Evraklar alınamadı.');if(!bgTask.finish('error','Evrak listesi alınamadı. Yeniden deneyin.'))evoraToast('error','Evrak listesi alınamadı. Yeniden deneyin.');return false;}
        finally{setLoading(false);}
    };

    const goHome=()=>{const home=useTabStore.getState();home.openTab({path:'/anasayfa',title:'Anasayfa'});navigate('/app/anasayfa');};
    const handleCloseEditModal=()=>{if(busyRef.current)return;setShowEditModal(false);setSelectedEvrak(null);};
    const handleEvrakSil=(evrak)=>{if(!allowed('delete'))return;ask('Evrak silinsin mi?',`#${evrak.id} numaralı evrak ve bağlı proje/sefer kayıtları silinecek. Bu işlem geri alınamaz.`,'Evrakı sil',()=>run('Evrak siliniyor…',async()=>{
        if(!allowed('delete'))throw Error('Silme yetkiniz yok.');
        setDeletingId(evrak.id);
        try {
            // Preserve the existing deletion order; stop immediately on any error.
            for(const table of ['evrakseferler','evrakproje','evraklar']){
                const {error,data}=await supabase.from(table).delete().eq(table==='evraklar'?'id':'evrakid',evrak.id).select(table==='evraklar'?'id':'evrakid');
                if(error)throw error;
                if(table==='evraklar' && !data?.length)throw Error('Evrak silme yetkisi veya kayıt doğrulanamadı.');
            }
            setEvraklar(rows=>rows.filter(r=>r.id!==evrak.id));
            await fetchVeriler();
        } catch(e){await fetchVeriler();throw new Error('Silme tam olarak doğrulanamadı; kayıtları kontrol edin. '+(e?.message||''));}
        finally{setDeletingId(null);}
    },`#${evrak.id} numaralı evrak silindi.`),true);};

    // "Diğer" gibi birden fazla etiketi de açabilmek için:
    const openCardPanel = (arg) => {
        const norm = (v) => (v || "").trim().toLocaleUpperCase("tr");
        const labelOf = (v) => norm(v) || "(BOŞ)";

        let targetLabels = [];
        if (typeof arg === "string") targetLabels = [labelOf(arg)];
        else if (arg && Array.isArray(arg.names)) targetLabels = arg.names.map(labelOf);
        else return;

        const rows = [];
        filteredEvraklar.forEach((e) => {
            const lok = lokasyonlar[e.lokasyonid] || "";
            (e.evrakseferler || []).forEach((s) => {
                const lbl = labelOf(s.aciklama);
                if (targetLabels.includes(lbl)) {
                    rows.push({
                        evrakId: e.id,
                        tarih: e.tarih,
                        lokasyon: lok,
                        seferno: (s.seferno || "").trim() || "(Boş)",
                        aciklama: s.aciklama || "",
                    });
                }
            });
        });

        rows.sort((a, b) => new Date(b.tarih) - new Date(a.tarih));
        const title = targetLabels.length === 1 ? arg?.name || arg || "Detay" : "Diğer";

        setPanelRows(rows);
        setPanelTitle(title);
        setPanelSearch("");
        setPanelOpen(true);
    };

    // 🔧 payload opsiyonel
    const handleEvrakGuncelle = async (payload) => {
        if(busyRef.current||!active||!allowed('edit')||!allowed('save'))return false;
        const evrakObj = payload || selectedEvrak;
        if (!evrakObj) return;

        const evrakId = evrakObj.id;
        const tarih = evrakObj.tarih;
        const lokasyonid = evrakObj.lokasyonid;

        const evrakproje = Array.isArray(evrakObj.evrakproje)
            ? evrakObj.evrakproje.filter((p) => p.projeid && !isNaN(p.projeid))
            : [];

        const toplamSeferLocal = evrakproje.reduce((sum, p) => sum + Number(p.sefersayisi || 0), 0);

        const evrakseferler = Array.isArray(evrakObj.evrakseferler)
            ? evrakObj.evrakseferler.filter((s) => s.seferno && s.aciklama)
            : [];

        // ✅ seferno bazlı dedup
        const seen = new Set();
        const uniqueSeferler = [];
        for (const s of evrakseferler) {
            const key = String(s.seferno).trim();
            if (!seen.has(key)) {
                seen.add(key);
                uniqueSeferler.push({ ...s, seferno: key });
            }
        }

        busyRef.current=true;setBusy('Evrak güncelleniyor…');
        try {
            // V132: eligible accounts use one atomic server-side edit & reward.
            // Other accounts retain the existing save behavior unchanged.
            if (documentEditRewardAccountV132()) {
                let saved;
                try {
                    saved = await saveRewardedDocumentEditV132(selectedEvrak, {
                        id: evrakId, tarih, lokasyonid,
                        evrakproje, evrakseferler: uniqueSeferler,
                    });
                } catch (e) {
                    console.error('EVORA V132:', e);
                    evoraToast('error', e?.message || 'Güvenli kayıt doğrulanamadı. Listeyi yenileyin.');
                    return false;
                }
                setShowEditModal(false);
                setSelectedEvrak(null);
                const r = saved.receipt;
                evoraToast('success', r.units > 0
                    ? `Evrak güncellendi: ${saved.changedRows} değişen satır. +${r.xp} XP / +${r.coin} coin.`
                    : 'Evrak bilgileri kaydedildi. Yeni ödüle uygun satır yok.');
                try { await fetchVeriler(); }
                catch (e) { console.error('EVORA V132 refresh:',e); }
                return true;
            }
            const { error: errEvrak, data: updated } = await supabase
                .from("evraklar")
                .update({ tarih, lokasyonid, sefersayisi: toplamSeferLocal })
                .eq("id", evrakId).select("id");
            if (errEvrak) throw errEvrak;
            if(!updated?.length)throw Error('Güncelleme yetkisi veya kayıt doğrulanamadı.');

            const { error: errProjDel } = await supabase.from("evrakproje").delete().eq("evrakid", evrakId);
            if (errProjDel) throw errProjDel;

            if (evrakproje.length > 0) {
                const { error: errProjIns } = await supabase.from("evrakproje").insert(
                    evrakproje.map((p) => ({
                        evrakid: evrakId,
                        projeid: Number(p.projeid),
                        sefersayisi: Number(p.sefersayisi || 0),
                    }))
                );
                if (errProjIns) throw errProjIns;
            }

            const { error: errSeferDel } = await supabase.from("evrakseferler").delete().eq("evrakid", evrakId);
            if (errSeferDel) throw errSeferDel;

            if (uniqueSeferler.length > 0) {
                const { error: errSeferIns } = await supabase.from("evrakseferler").insert(
                    uniqueSeferler.map((s) => ({
                        evrakid: evrakId,
                        seferno: s.seferno,
                        aciklama: s.aciklama,
                    }))
                );
                if (errSeferIns) throw errSeferIns;
            }

            await fetchVeriler();
            setShowEditModal(false);
            setSelectedEvrak(null);
            evoraToast('success','Evrak bilgileri güncellendi.');
            return true;
        } catch (error) {
            console.error("Evrak güncelleme hatası:", error);
            evoraToast('error','Güncelleme tamamlanamadı. Bazı alanlar değişmiş olabilir; tekrar kaydetmeden önce kayıtları kontrol edin.');
            return false;
        } finally {busyRef.current=false;setBusy('');}
    };

    const excelPalette = {
        navy: "0F172A",
        blue: "2563EB",
        cyan: "06B6D4",
        emerald: "10B981",
        violet: "7C3AED",
        slate: "475569",
        softBlue: "EFF6FF",
        softCyan: "ECFEFF",
        softSlate: "F8FAFC",
        white: "FFFFFF",
        border: "CBD5E1",
        text: "0F172A",
        muted: "64748B",
    };

    const applyWorkbookBranding = (worksheet, title, subtitle, columnCount) => {
        worksheet.views = [{ state: "frozen", ySplit: 5, showGridLines: false }];
        worksheet.mergeCells(1, 1, 1, columnCount);
        worksheet.mergeCells(2, 1, 2, columnCount);
        worksheet.mergeCells(3, 1, 3, columnCount);

        const titleCell = worksheet.getCell(1, 1);
        titleCell.value = title;
        titleCell.font = { name: "Aptos Display", size: 20, bold: true, color: { argb: excelPalette.white } };
        titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: excelPalette.navy } };
        titleCell.alignment = { vertical: "middle", horizontal: "left" };
        worksheet.getRow(1).height = 34;

        const subCell = worksheet.getCell(2, 1);
        subCell.value = subtitle;
        subCell.font = { name: "Aptos", size: 10, color: { argb: "D7E3F4" } };
        subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: excelPalette.navy } };
        subCell.alignment = { vertical: "middle", horizontal: "left" };
        worksheet.getRow(2).height = 22;

        const infoCell = worksheet.getCell(3, 1);
        infoCell.value = `Oluşturulma: ${new Date().toLocaleString("tr-TR")}  •  Odak Lojistik Evrak Takip Sistemi`;
        infoCell.font = { name: "Aptos", size: 9, italic: true, color: { argb: excelPalette.muted } };
        infoCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "F1F5F9" } };
        infoCell.alignment = { vertical: "middle", horizontal: "left" };
        worksheet.getRow(3).height = 20;

        worksheet.getRow(4).height = 8;
    };

    const styleHeaderRow = (row, color = excelPalette.blue) => {
        row.height = 28;
        row.eachCell((cell) => {
            cell.font = { name: "Aptos", size: 10, bold: true, color: { argb: excelPalette.white } };
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: color } };
            cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
            cell.border = {
                top: { style: "thin", color: { argb: color } },
                bottom: { style: "thin", color: { argb: color } },
                left: { style: "thin", color: { argb: "FFFFFF" } },
                right: { style: "thin", color: { argb: "FFFFFF" } },
            };
        });
    };

    const styleDataRows = (worksheet, fromRow, toRow, columnCount) => {
        for (let r = fromRow; r <= toRow; r++) {
            const row = worksheet.getRow(r);
            row.height = 24;
            for (let c = 1; c <= columnCount; c++) {
                const cell = row.getCell(c);
                cell.font = { name: "Aptos", size: 10, color: { argb: excelPalette.text } };
                cell.alignment = { vertical: "middle", horizontal: c === 4 ? "center" : "left", wrapText: true };
                cell.fill = {
                    type: "pattern",
                    pattern: "solid",
                    fgColor: { argb: r % 2 === 0 ? excelPalette.softSlate : "FFFFFF" },
                };
                cell.border = {
                    top: { style: "hair", color: { argb: "E2E8F0" } },
                    bottom: { style: "hair", color: { argb: "E2E8F0" } },
                    left: { style: "hair", color: { argb: "E2E8F0" } },
                    right: { style: "hair", color: { argb: "E2E8F0" } },
                };
            }
        }
    };

    const saveExcelWorkbook = async (workbook, fileName) => {
        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
            new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
            fileName
        );
    };

    const exportToExcel = () => allowed('export') && run('Excel raporu hazırlanıyor…',buildAllExcel,'Excel raporu hazırlandı; indirme başlatıldı.');
    const exportFilteredExcel = () => allowed('export') && run('Detay Excel hazırlanıyor…',buildFilteredExcel,'Filtrelenmiş Excel raporu hazırlandı; indirme başlatıldı.');
    const exportEvrakToExcel = evrak => allowed('export') && run('Evrak Excel dosyası hazırlanıyor…',()=>buildSingleExcel(evrak),'Evrak raporu hazırlandı; indirme başlatıldı.');
    const buildAllExcel = async () => {
        const workbook = new ExcelJS.Workbook();
        workbook.creator = "Odak Lojistik - Evrak Takip Sistemi";
        workbook.created = new Date();
        const ws = workbook.addWorksheet("Evraklar", {
            properties: { tabColor: { argb: "6F9ED4" } },
            views: [{ showGridLines: false }],
        });

        // Tüm Evraklar Excel çıktısı ekrandaki özet mantığıyla hazırlanır:
        // seferler tek tek yazılmaz; proje ve açıklamalar adet olarak gösterilir.
        const headerFill = "6F9ED4";
        const darkFill = "354653";
        const blueFill = "4C6780";
        const borderColor = "D7E0E8";
        const white = "FFFFFF";
        const headerText = "17212B";

        const thinBorder = {
            top: { style: "thin", color: { argb: borderColor } },
            bottom: { style: "thin", color: { argb: borderColor } },
            left: { style: "thin", color: { argb: borderColor } },
            right: { style: "thin", color: { argb: borderColor } },
        };

        const styleRow = (row, fill, { bold = false, header = false } = {}) => {
            row.height = 27;
            for (let c = 1; c <= 3; c++) {
                const cell = row.getCell(c);
                cell.font = {
                    name: "Arial",
                    size: header ? 12 : 11,
                    bold,
                    color: { argb: header ? headerText : white },
                };
                cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
                cell.alignment = { vertical: "middle", horizontal: "left" };
                cell.border = thinBorder;
            }
        };

        ws.columns = [{ width: 44 }, { width: 20 }, { width: 18 }];

        evraklar.forEach((evrak, evrakIndex) => {
            if (evrakIndex > 0) {
                const spacer = ws.addRow(["", "", ""]);
                spacer.height = 8;
            }

            const tarih = new Date(evrak.tarih).toLocaleDateString("tr-TR");
            const lokasyon = lokasyonlar[evrak.lokasyonid] || "Bilinmeyen Lokasyon";
            const toplamSefer = Number(evrak.sefersayisi || 0);

            const headerRow = ws.addRow(["TARİH", "LOKASYON", "TOPLAM SEFER"]);
            styleRow(headerRow, headerFill, { bold: true, header: true });

            const infoRow = ws.addRow([tarih, lokasyon, toplamSefer]);
            styleRow(infoRow, blueFill, { bold: true });

            const projeHeader = ws.addRow(["PROJE", "SEFER SAYISI", ""]);
            styleRow(projeHeader, darkFill, { bold: true });

            const projeRows = (evrak.evrakproje || [])
                .map((p) => ({
                    ad: projeler[p.projeid] || "Bilinmeyen Proje",
                    sayi: Number(p.sefersayisi || 0),
                }))
                .sort((a, b) => b.sayi - a.sayi || a.ad.localeCompare(b.ad, "tr"));

            projeRows.forEach((proje, index) => {
                const row = ws.addRow([proje.ad, proje.sayi, ""]);
                styleRow(row, index % 2 === 0 ? blueFill : darkFill);
            });

            const aciklamaSayilari = new Map();
            (evrak.evrakseferler || []).forEach((sefer) => {
                const aciklama = String(sefer.aciklama || "").trim();
                if (!aciklama) return;
                aciklamaSayilari.set(aciklama, (aciklamaSayilari.get(aciklama) || 0) + 1);
            });

            const aciklamaHeader = ws.addRow(["AÇIKLAMA ÖZETİ", "", ""]);
            styleRow(aciklamaHeader, darkFill, { bold: true });

            [...aciklamaSayilari.entries()]
                .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "tr"))
                .forEach(([aciklama, sayi], index) => {
                    const row = ws.addRow([`${aciklama.toLocaleUpperCase("tr-TR")}: ${sayi}`, "", ""]);
                    styleRow(row, index % 2 === 0 ? blueFill : darkFill, { bold: true });
                });
        });

        ws.pageSetup = {
            orientation: "portrait",
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 0,
            margins: { left: 0.25, right: 0.25, top: 0.35, bottom: 0.35, header: 0.15, footer: 0.15 },
        };
        ws.headerFooter.oddFooter = "&L&BOdak Lojistik&C&Evrak Özet Raporu&R&P / &N";

        await saveExcelWorkbook(workbook, `Evrak_Ozet_Raporu_${new Date().toISOString().slice(0, 10)}.xlsx`);
    };

    const buildFilteredExcel = async () => {
        const allAciklamalar = new Set();
        filteredEvraklar.forEach((evrak) => {
            evrak.evrakseferler?.forEach((s) => s.aciklama?.trim() && allAciklamalar.add(s.aciklama.trim()));
        });
        const aciklamaListesi = [...allAciklamalar].sort((a, b) => a.localeCompare(b, "tr"));
        const headers = ["Tarih", "Lokasyon", "Toplam Sefer", ...aciklamaListesi];

        const workbook = new ExcelJS.Workbook();
        workbook.creator = "Odak Lojistik - Evrak Takip Sistemi";
        const ws = workbook.addWorksheet("Detay Analiz", { properties: { tabColor: { argb: excelPalette.violet } } });

        applyWorkbookBranding(
            ws,
            "DETAY EVRAK ANALİZ RAPORU",
            `${filteredEvraklar.length} filtrelenmiş kayıt • Açıklama türlerine göre yatay karşılaştırma`,
            headers.length
        );
        ws.addRow(headers);
        styleHeaderRow(ws.getRow(5), excelPalette.violet);

        filteredEvraklar.forEach((evrak) => {
            const counter = {};
            aciklamaListesi.forEach((a) => (counter[a] = 0));
            evrak.evrakseferler?.forEach((s) => {
                const a = (s.aciklama || "").trim();
                if (counter[a] !== undefined) counter[a]++;
            });
            ws.addRow([
                new Date(evrak.tarih).toLocaleDateString("tr-TR"),
                lokasyonlar[evrak.lokasyonid] || "—",
                evrak.sefersayisi || 0,
                ...aciklamaListesi.map((a) => counter[a]),
            ]);
        });

        const lastRow = Math.max(6, ws.rowCount);
        styleDataRows(ws, 6, lastRow, headers.length);
        ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: headers.length } };
        ws.columns = headers.map((h, i) => ({ width: i === 0 ? 15 : i === 1 ? 28 : i === 2 ? 16 : Math.min(34, Math.max(18, String(h).length + 4)) }));

        if (filteredEvraklar.length) {
            const totalRow = ws.addRow(["", "GENEL TOPLAM", { formula: `SUM(C6:C${lastRow})` }, ...aciklamaListesi.map((_, idx) => ({ formula: `SUM(${ws.getColumn(idx + 4).letter}6:${ws.getColumn(idx + 4).letter}${lastRow})` }))]);
            totalRow.height = 28;
            totalRow.eachCell((cell) => {
                cell.font = { name: "Aptos", bold: true, color: { argb: excelPalette.white } };
                cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: excelPalette.navy } };
                cell.alignment = { vertical: "middle", horizontal: "center" };
            });
        }

        ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
        ws.headerFooter.oddFooter = "&L&BOdak Lojistik&C&PDetay Analiz&R&P / &N";
        await saveExcelWorkbook(workbook, `Detay_Evrak_Analizi_${new Date().toISOString().slice(0, 10)}.xlsx`);
    };

    const buildSingleExcel = async (evrak) => {
        const workbook = new ExcelJS.Workbook();
        workbook.creator = "Odak Lojistik - Evrak Takip Sistemi";
        const ws = workbook.addWorksheet("Evrak Detayı", { properties: { tabColor: { argb: excelPalette.cyan } } });
        ws.views = [{ showGridLines: false, state: "frozen", ySplit: 4 }];
        ws.columns = [{ width: 28 }, { width: 28 }, { width: 22 }, { width: 22 }];

        ws.mergeCells("A1:D1");
        ws.getCell("A1").value = `EVRAK DETAY RAPORU  #${evrak.id}`;
        ws.getCell("A1").font = { name: "Aptos Display", size: 20, bold: true, color: { argb: excelPalette.white } };
        ws.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: excelPalette.navy } };
        ws.getCell("A1").alignment = { vertical: "middle", horizontal: "left" };
        ws.getRow(1).height = 36;

        ws.mergeCells("A2:D2");
        ws.getCell("A2").value = `Lokasyon: ${lokasyonlar[evrak.lokasyonid] || "Bilinmeyen Lokasyon"}  •  Tarih: ${new Date(evrak.tarih).toLocaleDateString("tr-TR")}`;
        ws.getCell("A2").font = { name: "Aptos", size: 11, color: { argb: "D7E3F4" } };
        ws.getCell("A2").fill = { type: "pattern", pattern: "solid", fgColor: { argb: excelPalette.navy } };
        ws.getRow(2).height = 24;

        ws.addRow([]);
        ws.addRow(["ÖZET BİLGİLER", "", "", ""]);
        ws.mergeCells("A4:D4");
        styleHeaderRow(ws.getRow(4), excelPalette.cyan);
        ws.addRow(["Tarih", new Date(evrak.tarih).toLocaleDateString("tr-TR"), "Lokasyon", lokasyonlar[evrak.lokasyonid] || "—"]);
        ws.addRow(["Toplam Sefer", evrak.sefersayisi || 0, "Proje Sayısı", evrak.evrakproje?.length || 0]);
        styleDataRows(ws, 5, 6, 4);

        ws.addRow([]);
        const projeHeader = ws.addRow(["PROJE", "SEFER SAYISI"]);
        styleHeaderRow(projeHeader, excelPalette.blue);
        (evrak.evrakproje || []).forEach((p) => ws.addRow([projeler[p.projeid] || "Bilinmeyen Proje", p.sefersayisi || 0]));
        const projeEnd = ws.rowCount;
        if (projeEnd >= 9) styleDataRows(ws, 9, projeEnd, 2);

        ws.addRow([]);
        const aciklamaHeaderRow = ws.rowCount + 1;
        const aciklamaHeader = ws.addRow(["AÇIKLAMA ÖZETİ", "SEFER SAYISI"]);
        styleHeaderRow(aciklamaHeader, excelPalette.emerald);

        const aciklamaSayilari = new Map();
        (evrak.evrakseferler || []).forEach((s) => {
            const aciklama = String(s.aciklama || "").trim();
            if (!aciklama) return;
            const key = aciklama.toLocaleUpperCase("tr-TR");
            aciklamaSayilari.set(key, (aciklamaSayilari.get(key) || 0) + 1);
        });

        [...aciklamaSayilari.entries()]
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "tr"))
            .forEach(([aciklama, sayi]) => ws.addRow([aciklama, sayi]));

        if (ws.rowCount > aciklamaHeaderRow) {
            styleDataRows(ws, aciklamaHeaderRow + 1, ws.rowCount, 2);
        }

        ws.pageSetup = { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
        ws.headerFooter.oddFooter = `&L&BOdak Lojistik&C&Evrak #${evrak.id}&R&P / &N`;
        await saveExcelWorkbook(workbook, `Evrak_Detay_${evrak.id}_${new Date(evrak.tarih).toISOString().slice(0, 10)}.xlsx`);
    };

    // AI Asistan yönlendirmesi: Tüm Evraklar ekranındaki bütün filtreleri URL üzerinden uygular.
    useEffect(() => {
        if (loading || !evraklar.length) return;
        const params = new URLSearchParams(location.search);
        const aiSefer = params.get("aiSefer") || "";
        const aiEvrakId = params.get("aiEvrakId") || "";
        const aiStartDate = params.get("aiStartDate") || "";
        const aiEndDate = params.get("aiEndDate") || "";
        const aiAciklama = params.get("aiAciklama") || "";
        const aiLokasyon = params.getAll("aiLokasyon").filter(Boolean);
        const aiProje = params.getAll("aiProje").filter(Boolean);
        const hasAiFilter = aiSefer || aiEvrakId || aiStartDate || aiEndDate || aiAciklama || aiLokasyon.length || aiProje.length;
        if (!hasAiFilter) return;

        const next = {
            startDate: aiStartDate,
            endDate: aiEndDate,
            lokasyon: aiLokasyon,
            proje: aiProje,
            aciklama: aiAciklama,
            seferno: aiSefer,
        };
        setQuery('');
        setFilters(next);
        setDraft(next);
        setShowFilters(true);

        const matched = evraklar.find((evrak) =>
            (aiEvrakId && String(evrak.id) === String(aiEvrakId)) ||
            (aiSefer && (evrak.evrakseferler || []).some((s) =>
                String(s.seferno || "").toLocaleLowerCase("tr-TR").includes(String(aiSefer).toLocaleLowerCase("tr-TR"))
            ))
        );
        if (matched) {
            setHighlightedEvrakId(matched.id);
            setTimeout(() => document.getElementById(`evrak-row-${matched.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 450);
            const timer = setTimeout(() => setHighlightedEvrakId(null), 7000);
            return () => clearTimeout(timer);
        }
    }, [location.search, loading, evraklar]);

    // tablo filtresi
    const filteredEvraklar = evraklar.filter((evrak) => {
        const tarihMatch =
            (!filters.startDate || new Date(evrak.tarih) >= new Date(filters.startDate)) &&
            (!filters.endDate || new Date(evrak.tarih) <= new Date(filters.endDate));

        const lokasyonMatch = filters.lokasyon.length === 0 || filters.lokasyon.includes(String(evrak.lokasyonid));

        const evrakProjeIds = evrak.evrakproje?.map((p) => String(p.projeid)) || [];
        const projeMatch = filters.proje.length === 0 || evrakProjeIds.some((pid) => filters.proje.includes(pid));

        const seferAciklamalari = (evrak.evrakseferler || []).map((s) => s.aciklama).join(", ");
        const aciklamaMatch = filters.aciklama
            ? seferAciklamalari.toLocaleLowerCase("tr").includes(filters.aciklama.toLocaleLowerCase("tr"))
            : true;

        const seferNoMatch = filters.seferno
            ? filters.seferno === "(Boş)"
                ? (evrak.evrakseferler || []).some((s) => !s.seferno?.trim())
                : (evrak.evrakseferler || []).some((s) =>
                    (s.seferno || "").toLocaleLowerCase("tr").includes(filters.seferno.toLocaleLowerCase("tr"))
                )
            : true;

        const q=query.trim().toLocaleLowerCase('tr-TR');
        const searchable=[evrak.id,evrak.tarih,lokasyonlar[evrak.lokasyonid],...(evrak.evrakproje||[]).map(p=>projeler[p.projeid]),...(evrak.evrakseferler||[]).flatMap(v=>[v.seferno,v.aciklama])];
        return tarihMatch && lokasyonMatch && projeMatch && aciklamaMatch && seferNoMatch && (!q||searchable.some(v=>String(v??'').toLocaleLowerCase('tr-TR').includes(q)));
    });

    // Measure the real table viewport, not a guessed window height. Only the table scrolls.
    useEffect(()=>{
        if(!active)return;
        const node=tableViewport.current;
        if(!node)return;
        const fit=()=>{
            if(!node.clientHeight)return;
            const header=node.querySelector('thead')?.getBoundingClientRect().height||38;
            const row=node.querySelector('tbody tr[id]')?.getBoundingClientRect().height||44;
            const next=Math.max(1,Math.min(100,Math.floor((node.clientHeight-header-1)/Math.max(1,row))));
            setFitRows(prev=>prev===next?prev:next);
        };
        const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(fit):null;
        observer?.observe(node);
        const header=node.querySelector('thead');if(header)observer?.observe(header);
        const row=node.querySelector('tbody tr[id]');if(row)observer?.observe(row);
        window.addEventListener('resize',fit);
        fit();
        return()=>{observer?.disconnect();window.removeEventListener('resize',fit);};
    },[active,filteredEvraklar.length,page,sizeMode]);
    const pageCount=Math.max(1,Math.ceil(filteredEvraklar.length/pageSize));
    const currentPage=Math.min(page,pageCount);
    const visibleRows=filteredEvraklar.slice((currentPage-1)*pageSize,currentPage*pageSize);
    useEffect(()=>{setPage(1);},[filters,query,pageSize]);
    useEffect(()=>{if(tableViewport.current)tableViewport.current.scrollTop=0;},[currentPage,pageSize,filters,query]);
    useEffect(()=>{if(!highlightedEvrakId)return;const i=filteredEvraklar.findIndex(e=>String(e.id)===String(highlightedEvrakId));if(i<0)return;setPage(Math.floor(i/pageSize)+1);const timer=setTimeout(()=>document.getElementById(`evrak-row-${highlightedEvrakId}`)?.scrollIntoView({block:'center',behavior:'smooth'}),200);return()=>clearTimeout(timer);},[highlightedEvrakId,pageSize,filters,query]);
    const filteredAciklamaVerileri = () => {
        const counts = {};
        filteredEvraklar.forEach((evrak) => {
            evrak.evrakseferler?.forEach((sefer) => {
                const key = sefer.aciklama || "(Boş)";
                counts[key] = (counts[key] || 0) + 1;
            });
        });
        return Object.entries(counts).map(([name, value]) => ({ name, value }));
    };

    const chartColors=['#3286df','#19b7c3','#25a781','#dfa849','#8b80d7','#e17c91','#6399ae','#a0a9bd'];
    const distribution=filteredAciklamaVerileri().sort((a,b)=>b.value-a.value).map((d,i)=>({...d,color:chartColors[i%chartColors.length]}));
    const detailTotal=distribution.reduce((sum,d)=>sum+d.value,0);
    const filteredToplamSefer = filteredEvraklar.reduce((sum, evrak) => sum + Number(evrak.sefersayisi || 0), 0);

    const visiblePanelRows = useMemo(() => {
        const query = panelSearch.trim().toLocaleLowerCase("tr-TR");
        if (!query) return panelRows;
        return panelRows.filter((row) =>
            [row.evrakId, row.tarih, row.lokasyon, row.seferno, row.aciklama]
                .some((value) => String(value || "").toLocaleLowerCase("tr-TR").includes(query))
        );
    }, [panelRows, panelSearch]);

    const focusTableRow = (evrakId) => {
        setPanelOpen(false);
        setHighlightedEvrakId(evrakId);
        window.setTimeout(() => {
            document.getElementById(`evrak-row-${evrakId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 180);
        window.setTimeout(() => setHighlightedEvrakId(null), 2800);
    };

    const dailyTrendData = useMemo(() => {
        const grouped = {};
        filteredEvraklar.forEach((evrak) => {
            const key = evrak.tarih?.slice(0, 10);
            if (!key) return;
            if (!grouped[key]) grouped[key] = { date: key, evrak: 0, sefer: 0 };
            grouped[key].evrak += 1;
            grouped[key].sefer += Number(evrak.sefersayisi || 0);
        });
        return Object.values(grouped)
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(-10)
            .map((item) => ({ ...item, label: new Date(`${item.date}T00:00:00`).toLocaleDateString("tr-TR", { day: "2-digit", month: "short" }) }));
    }, [filteredEvraklar]);

    const activeLocationCount = useMemo(
        () => new Set(filteredEvraklar.map((evrak) => String(evrak.lokasyonid)).filter(Boolean)).size,
        [filteredEvraklar]
    );

    const averageTrip = filteredEvraklar.length ? Math.round(filteredToplamSefer / filteredEvraklar.length) : 0;

    // panel için bağımlı seçenekler
    const candidateEvraklar = useMemo(() => {
        let arr = evraklar || [];
        if (draft.startDate) arr = arr.filter((e) => new Date(e.tarih) >= new Date(draft.startDate));
        if (draft.endDate) arr = arr.filter((e) => new Date(e.tarih) <= new Date(draft.endDate));
        if (draft.proje?.length) {
            arr = arr.filter((e) => {
                const ids = (e.evrakproje || []).map((p) => String(p.projeid));
                return ids.some((id) => draft.proje.includes(id));
            });
        }
        return arr;
    }, [evraklar, draft.startDate, draft.endDate, draft.proje]);

    const projeOptions = useMemo(() => {
        const ids = new Set();
        candidateEvraklar.forEach((e) => e.evrakproje?.forEach((p) => ids.add(String(p.projeid))));
        return [...ids].map((id) => ({ id, name: projeler?.[id] })).filter((x) => x.name);
    }, [candidateEvraklar, projeler]);

    const lokasyonOptions = useMemo(() => {
        const ids = new Set(candidateEvraklar.map((e) => String(e.lokasyonid)));
        return [...ids].map((id) => ({ id, name: lokasyonlar?.[id] })).filter((x) => x.name);
    }, [candidateEvraklar, lokasyonlar]);

    const aciklamaOptions = useMemo(() => {
        const s = new Set();
        candidateEvraklar.forEach((e) => e.evrakseferler?.forEach((x) => x.aciklama?.trim() && s.add(x.aciklama.trim())));
        return [...s];
    }, [candidateEvraklar]);

    const seferOptions = useMemo(() => {
        const s = new Set();
        candidateEvraklar.forEach((e) => e.evrakseferler?.forEach((x) => s.add(x.seferno?.trim() || "(Boş)")));
        return [...s];
    }, [candidateEvraklar]);

    const openDetail = (evrak) => {
        setDetailEvrak(evrak);
        setShowDetailCard(true);
    };

    const clearFilters=()=>{setFilters(initialFilterState);setDraft(initialFilterState);setQuery('');setPage(1);};
    const fmt=n=>Number(n||0).toLocaleString('tr-TR');
    return (
        <Layout>
            <div className="evora-workspace ev33 ev34">
                {active && (loading||busy) && <EvoraLoading message={busy||'Evraklar yükleniyor…'} detail="Evrak ve sefer bilgileri işleniyor."/>}
                {active && confirm && <EvoraConfirm {...confirm} onCancel={()=>setConfirm(null)} onConfirm={()=>{const action=confirm.action;setConfirm(null);action();}}/>}
                {showEditModal && selectedEvrak && <EditEvrakModal value={selectedEvrak} lokasyonlar={lokasyonlar} projeler={projeler} onClose={handleCloseEditModal} onSave={handleEvrakGuncelle} saving={!!busy} active={active}/>}
                <header className="evora-page-head">
                    <div><div className="evora-eyebrow">EVORA / EVRAK OPERASYONLARI</div><h1>Tüm Evraklar</h1><p>Evrakları, projeleri ve sefer kayıtlarını tek yerden yönetin.</p></div>
                    <div className="evora-actions"><Btn variant="ghost" leftIcon={FiArrowLeft} onClick={goHome}>Genel bakış</Btn><Btn variant="secondary" onClick={()=>fetchVeriler(true)} disabled={loading||!!busy}>Yenile</Btn><Btn variant="primary" leftIcon={FiDownload} onClick={exportToExcel} disabled={loading||!!busy||!!loadError||!evraklar.length}>Tüm kayıtlar Excel</Btn></div>
                </header>
                <div className="ev33-metrics">
                    {[['Evrak kaydı',filteredEvraklar.length,FiFile],['Toplam sefer',filteredToplamSefer,FiActivity],['Aktif lokasyon',activeLocationCount,FiMapPin],['Kayıt başına sefer',averageTrip,FiTrendingUp]].map(([label,value,Icon])=><div key={label}><Icon/><span>{label}<strong>{fmt(value)}</strong></span></div>)}
                </div>
                {loadError&&<div className="ev33-error" role="alert">Evrak listesi alınamadı. {loadError} <Btn variant="secondary" onClick={()=>fetchVeriler(true)}>Tekrar dene</Btn></div>}
                <section className="ev34-analysis" aria-label="Evrak analizleri">
                    <section className="ev34-chart ev34-trend">
                        <header><div><h2><FiTrendingUp/> Günlük hareket</h2><p>Son 10 kayıt günü</p></div><div className="ev34-keys"><span><i style={{background:'#3286df'}}/>Sefer</span><span><i style={{background:'#19b7c3'}}/>Evrak</span></div></header>
                        <div className="ev34-trend-body">{dailyTrendData.length?<ResponsiveContainer width="100%" height="100%"><AreaChart data={dailyTrendData} margin={{top:8,right:3,left:0,bottom:0}}><defs><linearGradient id={`ev34area-${tabId||'default'}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3286df" stopOpacity={.23}/><stop offset="100%" stopColor="#3286df" stopOpacity={.015}/></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--ev-line)" strokeDasharray="3 4"/><XAxis dataKey="label" tick={{fontSize:11,fill:'var(--ev-muted)'}} axisLine={false} tickLine={false} minTickGap={10}/><YAxis yAxisId="sefer" width={44} tick={{fontSize:11,fill:'var(--ev-muted)'}} axisLine={false} tickLine={false} allowDecimals={false} tickCount={4}/><YAxis yAxisId="evrak" orientation="right" width={30} tick={{fontSize:11,fill:'var(--ev-muted)'}} axisLine={false} tickLine={false} allowDecimals={false} tickCount={4}/><Tooltip contentStyle={{background:'var(--ev-surface)',border:'1px solid var(--ev-line)',borderRadius:8,color:'var(--ev-text)'}} labelStyle={{color:'var(--ev-text)'}}/><Area yAxisId="sefer" type="monotone" dataKey="sefer" name="Sefer" stroke="#3286df" strokeWidth={2.4} fill={`url(#ev34area-${tabId||'default'})`} isAnimationActive={false}/><Area yAxisId="evrak" type="monotone" dataKey="evrak" name="Evrak" stroke="#19b7c3" strokeWidth={2} fill="none" isAnimationActive={false}/></AreaChart></ResponsiveContainer>:<div className="ev34-chart-empty">Görüntülenecek kayıt yok.</div>}</div>
                    </section>
                    <section className="ev34-chart ev34-distribution">
                        <header><div><h2><FiTarget/> Açıklama dağılımı</h2><p>Sefer detayları · Bir açıklamaya tıklayarak inceleyin</p></div><span className="ev34-chart-count">{distribution.length} kategori</span></header>
                        <div className="ev34-dist-body">
                            <div className="ev34-donut">{detailTotal>0&&<ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={distribution} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius="66%" outerRadius="95%" paddingAngle={distribution.length>1?1:0} stroke="none" onClick={d=>openCardPanel(d.name)} isAnimationActive={false} style={{cursor:'pointer'}}>{distribution.map(d=><Cell key={d.name} fill={d.color}/>)}</Pie><Tooltip formatter={v=>[fmt(v),'Detay']} contentStyle={{background:'var(--ev-surface)',border:'1px solid var(--ev-line)',borderRadius:8,color:'var(--ev-text)'}}/></PieChart></ResponsiveContainer>}<div className="ev34-donut-label"><strong>{fmt(detailTotal)}</strong><span>Detay satırı</span></div></div>
                            <div className="ev34-legend" aria-label="Açıklama kategorileri">{distribution.map(d=><button key={d.name} type="button" onClick={()=>openCardPanel(d.name)} title={d.name}><i style={{background:d.color}}/><span>{d.name}</span><strong>{fmt(d.value)}</strong><small>%{(d.value/detailTotal*100).toLocaleString('tr-TR',{maximumFractionDigits:1})}</small></button>)}{!detailTotal&&<p>Detay kaydı yok.</p>}</div>
                        </div>
                    </section>
                </section>
                <section className="ev33-table-area" aria-label="Evrak listesi">
                    <div className="ev33-toolbar">
                        <div className="ev33-search"><FiSearch/><input aria-label="Evrak ara" placeholder="Evrak no, sefer, proje, lokasyon veya açıklama ara…" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<IconBtn title="Aramayı temizle" onClick={()=>setQuery('')}><FiX/></IconBtn>}</div>
                        <div className="evora-actions"><Btn variant="secondary" leftIcon={FiFilter} onClick={()=>{setDraft(filters);setShowFilters(true);}}>Filtreler{hasActiveFilters?' •':''}</Btn>{(hasActiveFilters||query)&&<Btn variant="ghost" leftIcon={FiX} onClick={clearFilters}>Temizle</Btn>}<Btn variant="secondary" leftIcon={FiDownload} onClick={exportFilteredExcel} disabled={loading||!!busy||!!loadError||!filteredEvraklar.length}>Detay Excel</Btn></div>
                    </div>
                    {hasActiveFilters&&<div className="ev33-filter-summary">Aktif filtreler · {filters.startDate||'Başlangıç'} – {filters.endDate||'Bitiş'}{filters.lokasyon.length>0&&` · ${filters.lokasyon.length} lokasyon`}{filters.proje.length>0&&` · ${filters.proje.length} proje`}{filters.aciklama&&` · ${filters.aciklama}`}{filters.seferno&&` · Sefer: ${filters.seferno}`}</div>}
                    <div className="ev33-table-scroll" ref={tableViewport}><table className="ev33-table"><thead><tr><th>Evrak no</th><th>Tarih</th><th>Lokasyon</th><th>Projeler</th><th className="ev33-num">Toplam sefer</th><th className="ev33-num">Detay satırı</th><th className="ev33-action-heading">İşlemler</th></tr></thead><tbody>
                    {visibleRows.map(evrak=>{const expanded=acikProjeId===evrak.id;return <React.Fragment key={evrak.id}>
                        <tr id={`evrak-row-${evrak.id}`} className={highlightedEvrakId===evrak.id?'ev33-highlight':''}>
                            <td><button type="button" className="ev33-link" onClick={()=>openDetail(evrak)}>#{evrak.id}</button></td><td>{new Date(evrak.tarih).toLocaleDateString('tr-TR')}</td><td className="ev33-location">{lokasyonlar[evrak.lokasyonid]||'—'}</td><td><button type="button" className="ev33-expand" aria-expanded={expanded} onClick={()=>setAcikProjeId(expanded?null:evrak.id)}>{evrak.evrakproje?.length||0} proje {expanded?<FiChevronUp/>:<FiChevronDown/>}</button></td><td className="ev33-num ev33-total">{fmt(evrak.sefersayisi)}</td><td className="ev33-num">{fmt(evrak.evrakseferler?.length)}</td><td><div className="ev33-row-actions"><Btn variant="ghost" size="sm" leftIcon={FiEye} onClick={()=>openDetail(evrak)}>Detay</Btn><IconBtn title="Düzenle" onClick={()=>{if(!allowed('edit'))return;setSelectedEvrak(evrak);setShowEditModal(true);}} disabled={!!busy}><FiEdit2/></IconBtn><IconBtn title="Excel indir" onClick={()=>exportEvrakToExcel(evrak)} disabled={!!busy}><FiDownload/></IconBtn><IconBtn title="Sil" variant="danger" onClick={()=>handleEvrakSil(evrak)} disabled={!!busy||deletingId===evrak.id}><FiTrash2/></IconBtn></div></td>
                        </tr>
                        {expanded&&<tr className="ev33-expanded"><td colSpan={7}><div className="ev33-projects">{(evrak.evrakproje||[]).map((p,i)=><div key={i}><span>{projeler[p.projeid]||'Bilinmeyen proje'}</span><strong>{fmt(p.sefersayisi)} sefer</strong></div>)}{!evrak.evrakproje?.length&&<p>Proje kaydı yok.</p>}</div></td></tr>}
                    </React.Fragment>;})}
                    {!visibleRows.length&&!loading&&<tr><td colSpan={7}><div className="ev33-empty"><FiSearch/><strong>{loadError?'Veriler alınamadı':'Evrak bulunamadı'}</strong><span>{loadError?'Yukarıdaki yenileme düğmesini kullanın.':'Aramayı veya filtreleri değiştirin.'}</span>{!loadError&&(query||hasActiveFilters)&&<Btn variant="secondary" onClick={clearFilters}>Filtreleri temizle</Btn>}</div></td></tr>}
                    </tbody></table></div>
                    <footer className="ev33-pagination"><span>{filteredEvraklar.length?((currentPage-1)*pageSize+1):0}–{Math.min(currentPage*pageSize,filteredEvraklar.length)} / {fmt(filteredEvraklar.length)} kayıt</span><div><IconBtn title="Önceki sayfa" disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)}><FiArrowLeft/></IconBtn><span>{currentPage} / {pageCount}</span><IconBtn title="Sonraki sayfa" disabled={currentPage>=pageCount} onClick={()=>setPage(currentPage+1)}><FiChevronRight/></IconBtn></div><label>Sayfa başına <select aria-label="Sayfa başına kayıt" value={sizeMode} onChange={e=>setSizeMode(e.target.value)}><option value="auto">Otomatik ({fitRows})</option>{[25,50,100].map(n=><option key={n} value={String(n)}>{n}</option>)}</select></label></footer>
                </section>
                    {/* SOL FİLTRE PANELİ (✅ light tema artık siyah değil) */}
                    {showFilters && (
                        <div className="ev33-drawer fixed inset-x-0 bottom-0 top-[68px] z-[10020]">
                            <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[3px]" onClick={() => setShowFilters(false)} />

                            <div className="absolute left-0 top-0 flex h-full w-full max-w-[460px] flex-col overflow-hidden border-r border-slate-200 bg-white text-slate-900 shadow-[24px_0_70px_rgba(2,8,23,.28)] dark:border-white/10 dark:bg-[#0d1624] dark:text-slate-100"
                            >
                                <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-gradient-to-r from-slate-50 to-cyan-50/60 p-5 dark:border-white/10 dark:from-[#0d1624] dark:to-cyan-950/20">
                                    <div>
                                        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[.16em] text-cyan-600 dark:text-cyan-400"><FiFilter /> Akıllı filtre</div>
                                        <h3 className="mt-1 text-xl font-black">Gelişmiş Filtreler</h3>
                                    </div>

                                    <IconBtn title="Kapat" onClick={() => setShowFilters(false)}>
                                        <FiX />
                                    </IconBtn>
                                </div>

                                <div className="flex-1 overflow-y-auto p-5">
                                {/* Tarihler */}
                                <div className="grid grid-cols-1 gap-3">
                                    <div>
                                        <label className="text-xs font-extrabold text-zinc-600 dark:text-zinc-300">Başlangıç Tarihi</label>
                                        <input
                                            type="date"
                                            value={draft.startDate}
                                            onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                                            className="mt-1 w-full px-4 py-3 rounded-2xl border border-violet-200/60 bg-white/70 dark:bg-white/[0.05] dark:border-white/10 outline-none
                        focus:ring-4 focus:ring-violet-500/15 focus:border-violet-300/70"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-extrabold text-zinc-600 dark:text-zinc-300">Bitiş Tarihi</label>
                                        <input
                                            type="date"
                                            value={draft.endDate}
                                            onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
                                            className="mt-1 w-full px-4 py-3 rounded-2xl border border-violet-200/60 bg-white/70 dark:bg-white/[0.05] dark:border-white/10 outline-none
                        focus:ring-4 focus:ring-violet-500/15 focus:border-violet-300/70"
                                        />
                                    </div>
                                </div>

                                {/* Projeler */}
                                <div className="mt-5">
                                    <div className="flex items-center justify-between">
                                        <label className="text-sm font-extrabold">Projeler</label>
                                        <Btn variant="ghost" size="sm" onClick={() => setDraft((d) => ({ ...d, proje: [] }))}>
                                            Temizle
                                        </Btn>
                                    </div>

                                    <div className="mt-2 max-h-44 overflow-auto rounded-2xl border border-violet-200/60 dark:border-white/10 bg-white/70 dark:bg-white/[0.04]">
                                        {projeOptions.map(({ id, name }) => (
                                            <label
                                                key={id}
                                                className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-violet-50/70 dark:hover:bg-white/[0.06]"
                                            >
                                                <input
                                                    type="checkbox"
                                                    className="h-4 w-4"
                                                    checked={draft.proje.includes(id)}
                                                    onChange={() =>
                                                        setDraft((d) => ({
                                                            ...d,
                                                            proje: d.proje.includes(id) ? d.proje.filter((x) => x !== id) : [...d.proje, id],
                                                        }))
                                                    }
                                                />
                                                <span className="font-semibold">{name}</span>
                                            </label>
                                        ))}
                                        {projeOptions.length === 0 && <div className="px-3 py-3 text-sm text-zinc-500">Seçime göre proje yok.</div>}
                                    </div>
                                </div>

                                {/* Lokasyonlar */}
                                <div className="mt-5">
                                    <div className="flex items-center justify-between">
                                        <label className="text-sm font-extrabold">Lokasyonlar</label>
                                        <Btn variant="ghost" size="sm" onClick={() => setDraft((d) => ({ ...d, lokasyon: [] }))}>
                                            Temizle
                                        </Btn>
                                    </div>

                                    <div className="mt-2 max-h-44 overflow-auto rounded-2xl border border-violet-200/60 dark:border-white/10 bg-white/70 dark:bg-white/[0.04]">
                                        {lokasyonOptions.map(({ id, name }) => (
                                            <label
                                                key={id}
                                                className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-violet-50/70 dark:hover:bg-white/[0.06]"
                                            >
                                                <input
                                                    type="checkbox"
                                                    className="h-4 w-4"
                                                    checked={draft.lokasyon.includes(id)}
                                                    onChange={() =>
                                                        setDraft((d) => ({
                                                            ...d,
                                                            lokasyon: d.lokasyon.includes(id) ? d.lokasyon.filter((x) => x !== id) : [...d.lokasyon, id],
                                                        }))
                                                    }
                                                />
                                                <span className="font-semibold">{name}</span>
                                            </label>
                                        ))}
                                        {lokasyonOptions.length === 0 && <div className="px-3 py-3 text-sm text-zinc-500">Seçime göre lokasyon yok.</div>}
                                    </div>
                                </div>

                                {/* Açıklama */}
                                <div className="mt-5">
                                    <label className="text-sm font-extrabold">Açıklama</label>
                                    <input
                                        type="text"
                                        list="aciklama-list"
                                        value={draft.aciklama}
                                        onChange={(e) => setDraft({ ...draft, aciklama: e.target.value })}
                                        className="mt-1 w-full px-4 py-3 rounded-2xl border border-violet-200/60 bg-white/70 dark:bg-white/[0.05] dark:border-white/10 outline-none
                      focus:ring-4 focus:ring-violet-500/15 focus:border-violet-300/70"
                                        placeholder="Ara ya da yaz..."
                                    />
                                    <datalist id="aciklama-list">
                                        {aciklamaOptions.map((a, i) => (
                                            <option key={i} value={a} />
                                        ))}
                                    </datalist>
                                </div>

                                {/* Sefer No */}
                                <div className="mt-5">
                                    <label className="text-sm font-extrabold">Sefer No</label>
                                    <input
                                        type="text"
                                        list="sefer-list"
                                        value={draft.seferno}
                                        onChange={(e) => setDraft({ ...draft, seferno: e.target.value })}
                                        className="mt-1 w-full px-4 py-3 rounded-2xl border border-violet-200/60 bg-white/70 dark:bg-white/[0.05] dark:border-white/10 outline-none
                      focus:ring-4 focus:ring-violet-500/15 focus:border-violet-300/70"
                                        placeholder="Ara ya da yaz..."
                                    />
                                    <datalist id="sefer-list">
                                        {seferOptions.map((s, i) => (
                                            <option key={i} value={s} />
                                        ))}
                                    </datalist>
                                </div>

                                {/* Butonlar */}
                                <div className="mt-6 flex items-center gap-2">
                                    <Btn
                                        variant="secondary"
                                        size="lg"
                                        onClick={() => {
                                            setFilters(initialFilterState);
                                            setDraft(initialFilterState);
                                            setShowFilters(false);
                                        }}
                                        leftIcon={FiX}
                                        className="flex-1"
                                    >
                                        Temizle
                                    </Btn>

                                    <Btn
                                        variant="primary"
                                        size="lg"
                                        onClick={() => {
                                            if(draft.startDate&&draft.endDate&&draft.startDate>draft.endDate){evoraToast('warning','Başlangıç tarihi bitiş tarihinden sonra olamaz.');return;}
                                            setFilters(draft);
                                            setShowFilters(false);
                                            evoraToast('info','Filtreler uygulandı.');
                                        }}
                                        leftIcon={FiFilter}
                                        className="flex-1"
                                    >
                                        Uygula
                                    </Btn>
                                </div>

                                <div className="mt-4 text-xs text-zinc-500 dark:text-zinc-300">
                                    İpucu: Önce proje seçersen lokasyon listesi otomatik daralır.
                                </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ✅ DETAY CARD */}
                    {showDetailCard && detailEvrak && (
                        <div className="ev33-drawer fixed inset-x-0 bottom-0 top-[68px] z-[10020]">
                            <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[3px]" onClick={() => setShowDetailCard(false)} />
                            <div className="absolute right-0 top-0 h-full w-full max-w-[760px] overflow-y-auto border-l border-slate-200 bg-white p-6 text-slate-900 shadow-[-24px_0_70px_rgba(2,8,23,.28)] dark:border-white/10 dark:bg-[#0d1624] dark:text-slate-100"
                            >
                                <div className="sticky -top-6 z-10 -mx-6 -mt-6 mb-5 flex items-start justify-between gap-3 border-b border-slate-200 bg-white/95 p-6 backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1624]/95">
                                    <div>
                                        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[.16em] text-cyan-600 dark:text-cyan-400"><FiEye /> Kayıt görünümü</div>
                                        <h3 className="mt-1 text-xl font-black">Evrak #{detailEvrak.id}</h3>
                                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Tüm proje ve sefer bilgileri</p>
                                    </div>
                                    <IconBtn title="Kapat" onClick={() => setShowDetailCard(false)}>
                                        <FiX />
                                    </IconBtn>
                                </div>

                                {/* Meta */}
                                <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div className="rounded-3xl border border-violet-200/60 bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.04]">
                                        <div className="text-xs text-zinc-600 dark:text-zinc-300">Tarih</div>
                                        <div className="font-extrabold">{new Date(detailEvrak.tarih).toLocaleDateString("tr-TR")}</div>
                                    </div>
                                    <div className="rounded-3xl border border-violet-200/60 bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.04]">
                                        <div className="text-xs text-zinc-600 dark:text-zinc-300">Lokasyon</div>
                                        <div className="font-extrabold">{lokasyonlar[detailEvrak.lokasyonid]}</div>
                                    </div>
                                    <div className="rounded-3xl border border-violet-200/60 bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.04]">
                                        <div className="text-xs text-zinc-600 dark:text-zinc-300">Toplam Sefer</div>
                                        <div className="font-extrabold">{detailEvrak.sefersayisi || 0}</div>
                                    </div>
                                </div>

                                {/* Projeler */}
                                <div className="mt-5">
                                    <div className="text-sm font-extrabold mb-2">Projeler</div>
                                    <div className="flex flex-wrap gap-2">
                                        {(detailEvrak.evrakproje || []).map((p, i) => (
                                            <span
                                                key={i}
                                                className="px-3 py-1 rounded-full text-xs font-extrabold
                          bg-violet-50 text-violet-800 border border-violet-200
                          dark:bg-white/[0.05] dark:text-violet-200 dark:border-white/10"
                                            >
                                                {projeler[p.projeid]} — {p.sefersayisi}
                                            </span>
                                        ))}
                                        {(!detailEvrak.evrakproje || !detailEvrak.evrakproje.length) && <span className="text-xs opacity-70">Proje kaydı yok.</span>}
                                    </div>
                                </div>

                                {/* Sefer listesi */}
                                <div className="mt-5">
                                    <div className="text-sm font-extrabold mb-2">Seferler</div>
                                    <div className="space-y-2">
                                        {(detailEvrak.evrakseferler || []).length ? (
                                            detailEvrak.evrakseferler.map((s, i) => {
                                                const normalized = (s.aciklama || "").trim().toLocaleUpperCase("tr");
                                                const badge =
                                                    normalized === "TARAFIMIZCA DÜZELTİLMİŞTİR"
                                                        ? "bg-emerald-600 text-white"
                                                        : normalized === "TARAFIMIZCA ORİJİNALE ÇEKİLMİŞTİR"
                                                            ? "bg-violet-600 text-white"
                                                            : "bg-zinc-200 text-zinc-900 dark:bg-white/[0.08] dark:text-zinc-100";

                                                return (
                                                    <div
                                                        key={i}
                                                        className="rounded-3xl border border-violet-200/60 bg-white/70 p-4 dark:border-white/10 dark:bg-white/[0.04]
                              flex items-start justify-between gap-3"
                                                    >
                                                        <div>
                                                            <div className="text-xs text-zinc-600 dark:text-zinc-300">Sefer No</div>
                                                            <div className="font-extrabold">{s.seferno || "(Boş)"}</div>
                                                        </div>
                                                        <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${badge}`}>{s.aciklama || "—"}</span>
                                                    </div>
                                                );
                                            })
                                        ) : (
                                            <div className="text-sm opacity-70">Sefer kaydı bulunamadı.</div>
                                        )}
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="mt-6 flex justify-end gap-2">
                                    <Btn
                                        variant="emerald"
                                        size="md"
                                        leftIcon={FiDownload}
                                        rightIcon={FiChevronRight}
                                        onClick={() => exportEvrakToExcel(detailEvrak)}
                                        className="min-w-[178px] ring-1 ring-emerald-300/20"
                                    >
                                        <span className="flex flex-col items-start leading-tight">
                                            <span>Detay Excel</span>
                                            <span className="text-[10px] font-semibold text-white/70">Bu evrak kaydı</span>
                                        </span>
                                    </Btn>
                                    <Btn variant="secondary" size="md" onClick={() => setShowDetailCard(false)}>
                                        Kapat
                                    </Btn>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 👉 Sağdan kayan PANEL */}
                    {panelOpen && (
                        <div className="ev33-drawer fixed inset-x-0 bottom-0 top-[68px] z-[10020]">
                            <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[3px]" onClick={() => setPanelOpen(false)} />
                            <div
                                className="absolute right-0 top-0 h-full w-full overflow-y-auto border-l border-slate-200 bg-white p-5 text-slate-900 shadow-[-24px_0_70px_rgba(2,8,23,.28)] sm:w-[720px] dark:border-white/10 dark:bg-[#0d1624] dark:text-slate-100"
                            >
                                <div className="sticky -top-5 z-20 -mx-5 -mt-5 mb-4 border-b border-slate-200 bg-white/95 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1624]/95">
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[.16em] text-cyan-600 dark:text-cyan-400"><FiActivity /> Grafik detayı</div>
                                            <h3 className="mt-1 max-w-[560px] truncate text-lg font-black">{panelTitle}</h3>
                                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{visiblePanelRows.length} / {panelRows.length} satır gösteriliyor</p>
                                        </div>
                                        <IconBtn title="Kapat" onClick={() => setPanelOpen(false)}><FiX /></IconBtn>
                                    </div>

                                    <div className="relative mt-4">
                                        <FiSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cyan-500" />
                                        <input
                                            value={panelSearch}
                                            onChange={(event) => setPanelSearch(event.target.value)}
                                            placeholder="Evrak no, sefer no, lokasyon veya açıklama ara…"
                                            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-10 text-sm font-semibold outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-500/10 dark:border-white/10 dark:bg-[#0a121e] dark:focus:border-cyan-500"
                                        />
                                        {panelSearch && <button type="button" onClick={() => setPanelSearch("")} className="absolute right-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"><FiX /></button>}
                                    </div>
                                </div>

                                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]">
                                    <table className="w-full text-sm">
                                        <thead className="sticky top-[145px] z-10 bg-slate-50/95 backdrop-blur dark:bg-[#111b2a]/95">
                                            <tr className="text-left text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                <th className="px-3 py-3 border-b border-violet-200/60 dark:border-white/10">#</th>
                                                <th className="px-3 py-3 border-b border-violet-200/60 dark:border-white/10">Tarih</th>
                                                <th className="px-3 py-3 border-b border-violet-200/60 dark:border-white/10">Evrak</th>
                                                <th className="px-3 py-3 border-b border-violet-200/60 dark:border-white/10">Lokasyon</th>
                                                <th className="px-3 py-3 border-b border-violet-200/60 dark:border-white/10">Sefer No</th>
                                                <th className="px-3 py-3 border-b border-violet-200/60 dark:border-white/10 text-right">Tablo</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {visiblePanelRows.map((r, i) => (
                                                <tr key={`${r.evrakId}-${i}`} className="odd:bg-slate-50/70 transition-colors hover:bg-cyan-50/70 dark:odd:bg-white/[0.025] dark:hover:bg-cyan-950/15">
                                                    <td className="px-3 py-3 border-b border-violet-200/40 dark:border-white/10 font-extrabold">{i + 1}</td>
                                                    <td className="px-3 py-3 border-b border-violet-200/40 dark:border-white/10">{new Date(r.tarih).toLocaleDateString("tr-TR")}</td>
                                                    <td className="px-3 py-3 border-b border-violet-200/40 dark:border-white/10">#{r.evrakId}</td>
                                                    <td className="px-3 py-3 border-b border-violet-200/40 dark:border-white/10">{r.lokasyon}</td>
                                                    <td className="px-3 py-3 border-b border-violet-200/40 dark:border-white/10">{r.seferno}</td>
                                                    <td className="px-3 py-3 border-b border-violet-200/40 text-right dark:border-white/10">
                                                        <button type="button" onClick={() => focusTableRow(r.evrakId)} className="group/find inline-flex h-9 items-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-3 text-xs font-black text-cyan-700 transition-all hover:-translate-y-0.5 hover:bg-cyan-600 hover:text-white hover:shadow-[0_8px_20px_rgba(8,145,178,.22)] dark:border-cyan-500/20 dark:bg-cyan-950/20 dark:text-cyan-300 dark:hover:bg-cyan-600 dark:hover:text-white"><FiTarget className="transition-transform group-hover/find:scale-125" /> Bul</button>
                                                    </td>
                                                </tr>
                                            ))}
                                            {visiblePanelRows.length === 0 && (
                                                <tr>
                                                    <td colSpan={6} className="px-3 py-14 text-center text-zinc-600 dark:text-zinc-300">
                                                        <FiSearch className="mx-auto mb-3 h-7 w-7 text-slate-400" /> Aramana uygun kayıt bulunamadı.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
            </div>
        </Layout>
    );
}

export default TopluEvraklar;
