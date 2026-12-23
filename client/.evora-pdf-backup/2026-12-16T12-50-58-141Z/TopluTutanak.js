import {awardCompletedOperation,operationOwner} from './EvoraOperationRewardsV130';
import {operationTripKey} from './EvoraOperationRewardModelV130.mjs';
import {startBackgroundTask} from './EvoraBackgroundTasks';
import React, { useState, useRef } from 'react';
import api from './apiClient';
import DatePicker from 'react-datepicker';
import { tr } from 'date-fns/locale';
import {
    Search, Loader2, ArrowRight,
    Download, FileCheck2, CheckCircle2, Building2
} from 'lucide-react';
import 'react-datepicker/dist/react-datepicker.css';
import './TopluTutanak.css';
import './evora-documents.css';
import './TopluTutanakV111.css';
import './TopluTutanakV112.css';
import './TopluTutanakV115.css';
import './TopluTutanakV117.css';
import {evoraToast} from './EvoraFeedback';

import { useNavigate } from "react-router-dom";
// ✅ Supabase client
import { supabase } from './supabaseClient';

// Kütüphaneler
import htmlDocx from 'html-docx-js/dist/html-docx';
import { saveAs } from 'file-saver';
import JSZip from 'jszip';
import * as XLSX from "xlsx";

// ❌ SABİT IMPORTU KALDIRDIK (SSR/Next vb. + boş PDF sorunları)
// import html2pdf from 'html2pdf.js';


// ---------- 1. YARDIMCI FONKSİYONLAR & SABİTLER ----------
const U = (v) => (v ?? '').toString().trim().toLocaleUpperCase('tr-TR');

const durumAciklamalari = {
    1: 'BEKLİYOR', 2: 'ONAYLANDI', 3: 'SPOT ARAÇ PLANLAMADA', 4: 'ARAÇ ATANDI',
    5: 'ARAÇ YÜKLENDİ', 6: 'ARAÇ YOLDA', 7: 'TESLİM EDİLDİ', 8: 'TAMAMLANDI',
    10: 'EKSİK EVRAK', 20: 'HASARSIZ GÖRÜNTÜ', 30: 'HASARLI GÖRÜNTÜ İŞLENDİ',
    31: 'HASARLI-ORJİNAL EVRAK', 40: 'ORJİNAL EVRAK GELDİ', 50: 'EVRAK ARŞİVLENDİ',
    80: 'ARAÇ BOŞALTMADA', 90: 'FİLO ARAÇ PLANLAMADA', 200: 'İPTAL',
};

const DURUM_ENGEL = new Set([31, 40]);

const formatDateISO = (iso) =>
    iso ? new Date(iso).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '-';

// ✅ 2 günlük parçalama (chunk) helper'ı
const chunkDateRanges = (startDate, endDate, chunkDays = 2) => {
    const s = new Date(startDate); s.setHours(0, 0, 0, 0);
    const e = new Date(endDate); e.setHours(23, 59, 59, 999);

    const ranges = [];
    let cursor = new Date(s);

    while (cursor <= e) {
        const rangeStart = new Date(cursor);

        const rangeEnd = new Date(cursor);
        rangeEnd.setDate(rangeEnd.getDate() + (chunkDays - 1));
        rangeEnd.setHours(23, 59, 59, 999);

        if (rangeEnd > e) rangeEnd.setTime(e.getTime());

        ranges.push({ start: rangeStart, end: rangeEnd });

        cursor.setDate(cursor.getDate() + chunkDays);
        cursor.setHours(0, 0, 0, 0);
    }

    return ranges;
};

// ✅ Dosya adı güvenli hale getirme (TR karakterler + Windows yasaklı karakterler)
const toAsciiTR = (s) =>
    (s || '')
        .replaceAll('İ', 'I').replaceAll('İ', 'I')
        .replaceAll('ı', 'i')
        .replaceAll('Ş', 'S').replaceAll('ş', 's')
        .replaceAll('Ğ', 'G').replaceAll('ğ', 'g')
        .replaceAll('Ü', 'U').replaceAll('ü', 'u')
        .replaceAll('Ö', 'O').replaceAll('ö', 'o')
        .replaceAll('Ç', 'C').replaceAll('ç', 'c');

const safeFilePart = (s, maxLen = 60) => {
    const ascii = toAsciiTR((s ?? '').toString().trim());
    return ascii
        .replace(/[\\/:*?"<>|]/g, '')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .slice(0, maxLen) || 'BILGI_YOK';
};


// ---------- 2. ANA BİLEŞEN ----------
const TopluTutanak = ({tabId,workspaceId,onWorkspaceStatus}={}) => {
    const navigate = useNavigate();
    const [startDate, setStartDate] = useState(new Date());
    const [endDate, setEndDate] = useState(new Date());
    const [veriler, setVeriler] = useState([]);
    const [loading, setLoading] = useState(false);
    const [queryInfo,setQueryInfo]=useState(null);
    const [creating, setCreating] = useState(false);        // ✅ WORD ZIP
    const [creatingPdf, setCreatingPdf] = useState(false);  // ✅ PDF ZIP
    const [selectedIds, setSelectedIds] = useState([]);
    const [hata, setHata] = useState(null);
    const [page,setPage] = useState(1);
    const [pageSize,setPageSize] = useState(()=>{try{const v=localStorage.getItem('evora.tt.pageSize.v111');return ['10','25','50','100','250','500','all'].includes(v)?v:'50';}catch{return '50';}});
    const changePageSize=(e)=>{const v=e.target.value;setPageSize(v);setPage(1);try{localStorage.setItem('evora.tt.pageSize.v111',v);}catch{}tableRef.current?.scrollTo(0,0);};
    const tableRef=useRef(null);
    // V115: measure the real viewport offset, including the current navbar and tabs.
    React.useEffect(() => {
        const table = tableRef.current;
        const screen = table?.closest('.tt-v115');
        if (!screen) return;
        let frame = 0;
        const measure = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const rect = screen.getBoundingClientRect();
                if (!screen.isConnected || !screen.getClientRects().length || rect.width === 0) return;
                const viewport = window.visualViewport;
                const bottom = viewport ? viewport.offsetTop + viewport.height : document.documentElement.clientHeight;
                const height = Math.max(1, Math.floor(bottom - Math.max(0, rect.top) - 4));
                screen.style.setProperty('--tt115-height', `${height}px`);
                const head = table.querySelector('thead tr:first-child');
                if (head) screen.style.setProperty('--tt115-head', `${head.getBoundingClientRect().height}px`);
            });
        };
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
        const observed = [screen, document.querySelector('.ets-header'), table.querySelector('thead tr:first-child'), screen.querySelector('.tt112-toolbar')];
        observed.forEach(el => { if (el) observer?.observe(el); });
        window.addEventListener('resize', measure);
        window.addEventListener('scroll', measure, true);
        window.visualViewport?.addEventListener('resize', measure);
        document.addEventListener('visibilitychange', measure);
        measure();
        return () => {
            cancelAnimationFrame(frame);
            observer?.disconnect();
            window.removeEventListener('resize', measure);
            window.removeEventListener('scroll', measure, true);
            window.visualViewport?.removeEventListener('resize', measure);
            document.removeEventListener('visibilitychange', measure);
            screen.style.removeProperty('--tt115-height');
            screen.style.removeProperty('--tt115-head');
        };
    }, []);


    // ✅ Tablo sütun filtreleri
    const [tableFilters, setTableFilters] = useState({
        tedarikci: '',
        musteri: '',
        firma: '',
        sefer: '',
        plaka: '',
        durum: '',
    });

    const updateTableFilter = (key, value) => {
        setPage(1);
        setTableFilters((prev) => ({
            ...prev,
            [key]: value,
        }));
    };

    const clearTableFilters = () => {
        setPage(1);
        setTableFilters({
            tedarikci: '',
            musteri: '',
            firma: '',
            sefer: '',
            plaka: '',
            durum: '',
        });
    };

    // ✅ VKN GETİR için ek state'ler
    const [firmaEslesmeleri, setFirmaEslesmeleri] = useState({});
    const [vknLoading, setVknLoading] = useState(false);
    const [vknHata, setVknHata] = useState(null);
    const [vknProgress, setVknProgress] = useState(0);
    const [vknFound, setVknFound] = useState(0);
    const [vknTotal, setVknTotal] = useState(0);

    // Senin filtrelerin (Aynen korundu)
        React.useEffect(()=>{
        if(!onWorkspaceStatus)return;
        onWorkspaceStatus(workspaceId,{
            busy:loading||vknLoading||creating||creatingPdf,
            phase:loading?'loading':(vknLoading||creating||creatingPdf)?'working':hata?'error':queryInfo?'ready':'idle',
            label:queryInfo?.label||'',done:queryInfo?.done||0,total:queryInfo?.total||0,count:veriler.length
        });
    },[onWorkspaceStatus,workspaceId,loading,vknLoading,creating,creatingPdf,hata,queryInfo,veriler.length]);
    const isBaseAllowed = (item) => {
        if (DURUM_ENGEL.has(Number(item.TMSDespatchDocumentStatu))) return false;
        const PROJE_ENGEL = ['HASAR İADE', 'AKTÜL', 'KARGO HİZMETİ', 'HGS-YAKIT FATURA İŞLEME'].map(U);
        return U(item.VehicleWorkingTypeName) === 'SPOT' &&
            U(item.SpecialGroupName) === 'SPOT' &&
            item.DocumentNo?.startsWith('SFR') &&
            item.TMSDespatchInvoiceDocumentNo &&
            !PROJE_ENGEL.some(k => U(item.ProjectName).includes(k));
    };

    // ✅ İstenen şartlar + chunk istekleri
    const fetchData = async () => {
        if (!startDate || !endDate || startDate > endDate) {evoraToast('warning','Geçerli bir tarih aralığı seçin.');return;}
        if (loading || vknLoading || creating || creatingPdf) return;
        const rangeLabel=`${formatDateISO(startDate)} – ${formatDateISO(endDate)}`;
        const bgTask=startBackgroundTask(tabId,'/toplu-tutanak',`Tutanak · ${rangeLabel}`);
        setLoading(true);
        setHata(null);
        setSelectedIds([]);
        clearTableFilters();

        // ✅ Yeni sorguda VKN eşleşmelerini sıfırla
        setFirmaEslesmeleri({});
        setVknHata(null);
        setVknProgress(0);
        setVknFound(0);
        setVknTotal(0);

        try {
            const ranges = chunkDateRanges(startDate, endDate, 2);
            setQueryInfo({label:rangeLabel,done:0,total:ranges.length});
            setVeriler([]);
            const all = [];

            for (const { start, end } of ranges) {
                const body = {
                    startDate: start.toISOString(),
                    endDate: end.toISOString(),
                    userId: 1,

                    CustomerId: 0,
                    SupplierId: 0,
                    DriverId: 0,
                    TMSDespatchId: 0,
                    VehicleId: 0,
                    DocumentPrint: "",
                    WorkingTypesId: [],
                };

                const resp = await api.post('/tmsdespatches/getall', body);
                if(!Array.isArray(resp?.data?.Data)) throw Error('TMS yaniti eksik veya gecersiz');
                all.push(...resp.data.Data);
                setQueryInfo(prev=>prev?{...prev,done:prev.done+1}:prev);
            }

            const firmaEngellenenler = [
                'İZ KENT LOJİSTİK HİZMETLERİ LİMİTED ŞİRKETİ',
                'ARKAS LOJİSTİK ANONİM ŞİRKETİ',
                'HEDEF TÜKETİM ÜRÜNLERİ SANAYİ VE DIŞ TİCARET ANONİM ŞİRKETİ',
                'MOKS MOBİLYA KURULUM SERVİS LOJİSTİK PETROL İTHALAT İHRACAT SANAYİ VE TİCARET LİMİTED ŞİRKETİ',
                'ODAK TEDARİK ZİNCİRİ VE LOJİSTİK ANONİM ŞİRKETİ', 'KONFRUT AG TARIM ANONİM ŞİRKETİ'
            ].map(U);

            const filtered = all
                .filter(isBaseAllowed)
                .filter((item) => {
                    if (item.PlateNumber === '34SEZ34') return false;
                    if (firmaEngellenenler.includes(U(item.SupplierCurrentAccountFullTitle))) return false;
                    return true;
                });

            setVeriler(filtered);
            if(!bgTask.finish("success",`${filtered.length} sefer listelendi.`))evoraToast("success", `${filtered.length} sefer listelendi.`,"Toplu Tutanak hazır");
        } catch (e) {
            console.error(e);
            setHata('Veri alınamadı. Lütfen tekrar deneyin.');
            if(!bgTask.finish('error','Veri alınamadı. Lütfen tekrar deneyin.'))evoraToast('error','Veri alınamadı. Lütfen tekrar deneyin.');
        } finally {
            setLoading(false);
        }
    };

    // ✅ VKN GETİR: tablodaki "Tedarikçi" -> supabase firmalar.unvan eşleştir
    const handleVknGetir = async () => {
        const bgTask=startBackgroundTask(tabId,'/toplu-tutanak','VKN eşleştirme');
        setVknLoading(true);
        setVknHata(null);
        setVknProgress(6);
        setVknFound(0);

        try {
            const unvanlar = Array.from(
                new Set(
                    veriler
                        .map(v => (v?.SupplierCurrentAccountFullTitle ?? '').toString().trim())
                        .filter(Boolean)
                )
            );

            setVknTotal(unvanlar.length);
            setVknProgress(unvanlar.length ? 14 : 100);

            if (unvanlar.length === 0) {
                setFirmaEslesmeleri({});
                bgTask.finish("success","Eşleştirilecek firma bulunamadı.");
                return;
            }

            const chunkSize = 100;
            const allRows = [];
            const totalChunks = Math.ceil(unvanlar.length / chunkSize);

            for (let i = 0; i < unvanlar.length; i += chunkSize) {
                const batch = unvanlar.slice(i, i + chunkSize);

                const { data, error } = await supabase
                    .from('firmalar')
                    .select('unvan, vkn, tc, kod, telefon, "ıban"')
                    .in('unvan', batch);

                if (error) throw error;
                if (data?.length) allRows.push(...data);

                const completed = Math.floor(i / chunkSize) + 1;
                const pct = 18 + Math.round((completed / totalChunks) * 68);
                setVknProgress(Math.min(86, pct));
                setVknFound(allRows.length);
            }

            setVknProgress(92);
            const map = {};
            for (const r of allRows) {
                const key = U(r.unvan);
                if (!map[key]) map[key] = [];
                map[key].push(r);
            }

            setFirmaEslesmeleri(map);
            setVknFound(Object.keys(map).length);
            setVknProgress(100);
            if(!bgTask.finish("success",`${Object.keys(map).length} firma eşleştirildi.`))evoraToast("success", `${Object.keys(map).length} firma eşleştirildi.`,"VKN eşleştirme hazır");
        } catch (e) {
            console.error(e);
            setVknHata('Firma bilgileri çekilemedi. Lütfen tekrar deneyin.');
            if(!bgTask.finish('error','Firma bilgileri çekilemedi.'))evoraToast('error','Firma bilgileri çekilemedi.');
        } finally {
            setTimeout(() => setVknLoading(false), 450);
        }
    };

    // --- TUTANAK ŞABLONU (WORD/PDF ÇIKTISI) ---
    const generateTutanakHTML = (row) => {
        const safe = (value) => {
            const text = value === undefined || value === null || String(value).trim() === "" ? "---" : String(value).trim();
            return text
                .replaceAll("&", "&amp;")
                .replaceAll("<", "&lt;")
                .replaceAll(">", "&gt;")
                .replaceAll('"', "&quot;")
                .replaceAll("'", "&#039;");
        };

        const plakaStr = [row.PlateNumber, row.TrailerPlateNumber].filter(Boolean).join(" / ");

        return `
<html>
<head>
<meta charset="utf-8" />
<style>
    @page {
        size: A4;
        margin: 1.15cm 1.35cm 1cm 1.35cm;
    }

    body {
        margin: 0;
        padding: 0;
        font-family: Arial, sans-serif;
        font-size: 9.5pt;
        color: #000;
        line-height: 1.18;
    }

    .title {
        text-align: center;
        font-weight: bold;
        font-size: 11pt;
        margin: 16px 0 34px 0;
    }

    table.info {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 4px;
    }

    table.info td {
        vertical-align: top;
        padding: 1px 0;
        font-size: 9.5pt;
    }

    .label {
        width: 190px;
        font-weight: bold;
    }

    .colon {
        width: 12px;
        font-weight: bold;
    }

    .spacer {
        height: 11px;
    }

    .text {
        margin-top: 28px;
        text-align: justify;
        font-size: 9.5pt;
    }

    .text p {
        margin: 0 0 8px 0;
        text-indent: 34px;
    }

    table.sign {
        width: 100%;
        border-collapse: collapse;
        margin-top: 28px;
    }

    table.sign td {
        width: 50%;
        text-align: center;
        vertical-align: top;
        font-size: 9.5pt;
    }

    .muted {
        color: #d9d9d9;
        text-align: left;
        margin-top: 20px;
        line-height: 1.15;
    }
</style>
</head>
<body>
    <div class="title">TUTANAK</div>

    <table class="info">
        <tr>
            <td class="label">İşveren</td>
            <td class="colon">:</td>
            <td>Odak Tedarik Zinciri ve Lojistik A.Ş. (Alemdağ VD, 6340954050)</td>
        </tr>
        <tr>
            <td class="label">Taşıyıcı</td>
            <td class="colon">:</td>
            <td>${safe(row.SupplierCurrentAccountFullTitle)}</td>
        </tr>
        <tr>
            <td class="label">Müşteri(ler)</td>
            <td class="colon">:</td>
            <td>${safe(row.CustomerFullTitle)}</td>
        </tr>

        <tr><td colspan="3" class="spacer"></td></tr>

        <tr>
            <td class="label">Taşıyan Araç/Araçlar Plaka No</td>
            <td class="colon">:</td>
            <td>${safe(plakaStr)}</td>
        </tr>

        <tr><td colspan="3" class="spacer"></td></tr>

        <tr>
            <td class="label">Sevkiyat Sefer Tarihi/Tarihleri</td>
            <td class="colon">:</td>
            <td>${safe(formatDateISO(row.DespatchDate))}</td>
        </tr>
        <tr>
            <td class="label">Sevkiyat Sefer Numarası/Numaraları</td>
            <td class="colon">:</td>
            <td>${safe(row.DocumentNo)}</td>
        </tr>
    </table>

    <div class="text">
        <p>Taşıyıcı, yukarıda bilgileri yazılı sevkiyat/sevkiyatlar konusu yükün/yüklerin Müşteri'ye teslim edildiğini İşveren'e bildirmiş olmasına rağmen, teslimatı tevsik eden ve Müşteri tarafından kaşelenmiş ve imzalanmış taşıma irsaliyesini henüz İşveren'e ibraz etmemiştir. Bu nedenle İşveren, yükün/yüklerin Müşteri'ye ayıpsız, eksiksiz ve zamanında teslim edilip edilmediği hususunu kendi kayıtları üzerinden teyit edememektedir.</p>

        <p>Taşıyıcı, taşıma faturasına/faturalarına konu tutarın/tutarların tamamen veya kısmen kendisine ödenmiş veya ödenecek olmasının, taşıma hizmetinden ve teslimattan kaynaklanacak sorumluluklarını ortadan kaldırmadığını kabul, beyan ve taahhüt eder. Bu doğrultuda Müşteri veya 3. kişiler tarafından İşveren'den talep edilecek ya da İşveren'e rücu edilecek tutarlar bakımından, İşveren'in Taşıyıcı'ya karşı rücu, takas/mahsup ve diğer hukuki yollara başvurma hakkı saklıdır.</p>
    </div>

    <table class="sign">
        <tr>
            <td>
                <strong>İşveren</strong>
                <br /><br />
                Odak Tedarik Zinciri ve Lojistik A.Ş.
                <div class="muted">Kaşe<br />İmza<br />Tarih</div>
            </td>
            <td>
                <strong>Taşıyıcı</strong>
                <br /><br />
                ${safe(row.SupplierCurrentAccountFullTitle)}
                <div class="muted">Kaşe<br />İmza<br />Tarih</div>
            </td>
        </tr>
    </table>
</body>
</html>`;
    };

    // ✅ HTML string -> PDF Blob (iframe render + dynamic import) + ✅ margin fix
    const htmlToPdfBlob = async (htmlString, fileName = 'tutanak.pdf') => {
        const html2pdf = (await import('html2pdf.js')).default;

        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '1px';
        iframe.style.height = '1px';
        iframe.style.opacity = '0.01'; // ✅ hidden değil (render alsın)
        iframe.style.pointerEvents = 'none';
        iframe.style.border = '0';
        iframe.setAttribute('aria-hidden', 'true');

        document.body.appendChild(iframe);

        try {
            const doc = iframe.contentDocument || iframe.contentWindow.document;
            doc.open();
            doc.write(htmlString);
            doc.close();

            // ✅ render/font otursun
            await new Promise((r) => setTimeout(r, 250));

            const body = doc.body;

            const opt = {
                // ✅ alt margin büyütüldü => “Kaşe/İmza” kırpılmasın
                margin: [10, 10, 20, 10],
                filename: fileName,
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: {
                    scale: 2,
                    useCORS: true,
                    backgroundColor: '#ffffff',
                    logging: false,
                    windowWidth: body.scrollWidth,
                    windowHeight: body.scrollHeight,
                },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                pagebreak: { mode: ['css', 'legacy'] },
            };

            const pdf = await html2pdf().set(opt).from(body).toPdf().get('pdf');
            return pdf.output('blob');
        } finally {
            document.body.removeChild(iframe);
        }
    };

    // ✅ TOPLU WORD (MEVCUT)
    const handleBulkDownload = async () => {
        const rewardOwner=operationOwner();
        if (selectedIds.length === 0) return;
        setCreating(true);
        const zip = new JSZip();

        try {
            const selectedRows = veriler.filter(v => selectedIds.includes(v.TMSDespatchId));
            selectedRows.forEach((row) => {
                const docxBlob = htmlDocx.asBlob(generateTutanakHTML(row));

                const tedarikci = safeFilePart(row.SupplierCurrentAccountFullTitle, 50);
                const sefer = safeFilePart(row.DocumentNo, 30);
                const plaka = safeFilePart((row.PlateNumber || '').replace(/\s/g, ''), 20);

                const fileName = `${tedarikci}_${sefer}_${plaka}_Tutanak.docx`;
                zip.file(fileName, docxBlob);
            });

            const zipContent = await zip.generateAsync({ type: "blob" });
            saveAs(zipContent, `Tutanaklar_${Date.now()}.zip`);
            void awardCompletedOperation('bulk_minutes',selectedRows.map(row=>operationTripKey(row.DocumentNo||row.TMSDespatchId)),0,rewardOwner);
            evoraToast("success", `${selectedRows.length} sefer için Word arşivi oluşturuldu.`);
        } catch (error) {
            console.error(error);
            evoraToast("error", "Word arşivi oluşturulamadı.");
        } finally {
            setCreating(false);
        }
    };

    // ✅ TOPLU PDF (ALT BARDA WORD'UN YANINA)
    const handleBulkPdfDownload = async () => {
        const rewardOwner=operationOwner();
        if (selectedIds.length === 0) return;
        setCreatingPdf(true);

        try {
            const zip = new JSZip();
            const selectedRows = veriler.filter(v => selectedIds.includes(v.TMSDespatchId));

            for (const row of selectedRows) {
                const tedarikci = safeFilePart(row.SupplierCurrentAccountFullTitle, 50);
                const sefer = safeFilePart(row.DocumentNo, 30);
                const plaka = safeFilePart((row.PlateNumber || '').replace(/\s/g, ''), 20);

                const fileName = `${tedarikci}_${sefer}_${plaka}_Tutanak.pdf`;
                const html = generateTutanakHTML(row);

                const pdfBlob = await htmlToPdfBlob(html, fileName);
                zip.file(fileName, pdfBlob);
            }

            const zipContent = await zip.generateAsync({ type: "blob" });
            saveAs(zipContent, `Tutanaklar_PDF_${Date.now()}.zip`);
            void awardCompletedOperation('bulk_minutes',selectedRows.map(row=>operationTripKey(row.DocumentNo||row.TMSDespatchId)),0,rewardOwner);
            evoraToast("success", `${selectedRows.length} sefer için PDF arşivi oluşturuldu.`);
        } catch (e) {
            console.error(e);
            evoraToast("error", "PDF oluşturulurken hata oluştu.");
        } finally {
            setCreatingPdf(false);
        }
    };

    const handleExcelExport = () => {
        const rewardOwner=operationOwner();
      try {
        const rows = (selectedIds.length > 0
            ? veriler.filter(v => selectedIds.includes(v.TMSDespatchId))
            : filteredVeriler
        );

        if (!rows.length) {evoraToast("warning","Aktarılacak kayıt yok.");return;}

        const getFirma = (supplierTitle) => {
            const key = U(supplierTitle);
            const matches = firmaEslesmeleri[key] || [];

            const uniq = (arr) => Array.from(new Set(arr.filter(Boolean)));
            const joinOrDash = (arr) => (arr.length ? arr.join(' / ') : '');

            return {
                VKN: joinOrDash(uniq(matches.map(m => (m.vkn ?? '').toString().trim()))),
                TC: joinOrDash(uniq(matches.map(m => (m.tc ?? '').toString().trim()))),
                KOD: joinOrDash(uniq(matches.map(m => (m.kod ?? '').toString().trim()))),
                TEL: joinOrDash(uniq(matches.map(m => (m.telefon ?? '').toString().trim()))),
                IBAN: joinOrDash(uniq(matches.map(m => (m["ıban"] ?? '').toString().trim()))),
                ESLESME_SAYISI: matches.length || 0,
            };
        };

        const dataForExcel = rows.map(item => {
            const f = getFirma(item.SupplierCurrentAccountFullTitle);
            return {
                TMSDespatchId: item.TMSDespatchId,
                Tedarikci: item.SupplierCurrentAccountFullTitle || '',
                Musteri: item.CustomerFullTitle || '',
                SeferNo: item.DocumentNo || '',
                Tarih: formatDateISO(item.DespatchDate),
                Plaka: item.PlateNumber || '',
                Dorse: item.TrailerPlateNumber || '',
                Durum: durumAciklamalari[item.TMSDespatchDocumentStatu] || item.TMSDespatchDocumentStatu,
                VKN: f.VKN,
                TC: f.TC,
                KOD: f.KOD,
                TEL: f.TEL,
                IBAN: f.IBAN,
                EslesmeSayisi: f.ESLESME_SAYISI,
                YuklemeIlIlce: item.PickupCityCountyName || '',
                TeslimIlIlce: item.DeliveryCityCountyName || '',
                TeslimCari: item.DeliveryCurrentAccountName || '',
                IrsaliyeNo: item.TMSDespatchWaybillNumber || '',
                Surucu: item.FullName || '',
                SurucuTCKN: item.CitizenNumber || '',
                Proje: item.ProjectName || '',
            };
        });

        const ws = XLSX.utils.json_to_sheet(dataForExcel);
        ws["!cols"] = Object.keys(dataForExcel[0] || {}).map(() => ({ wch: 22 }));

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Tutanak_Listesi");

        const fileName = `Tutanak_${safeFilePart(
            new Date().toLocaleDateString('tr-TR')
        )}_${rows.length}_satir.xlsx`;

        XLSX.writeFile(wb, fileName);
        void awardCompletedOperation('bulk_minutes',rows.map(row=>operationTripKey(row.DocumentNo||row.TMSDespatchId)),0,rewardOwner);
        evoraToast("success", `${rows.length} satırlık Excel oluşturuldu.`);
      } catch(error) {console.error(error);evoraToast("error","Excel çıktısı oluşturulamadı.");}
    };


    const filteredVeriler = veriler.filter((item) => {
        const supplier = U(item.SupplierCurrentAccountFullTitle);
        const customer = U(item.CustomerFullTitle);
        const documentNo = U(item.DocumentNo);
        const dateText = U(formatDateISO(item.DespatchDate));
        const plate = U(item.PlateNumber);
        const trailer = U(item.TrailerPlateNumber);
        const durumText = U(durumAciklamalari[item.TMSDespatchDocumentStatu] || item.TMSDespatchDocumentStatu);

        const firmaKey = U(item.SupplierCurrentAccountFullTitle);
        const matches = firmaEslesmeleri[firmaKey] || [];
        const firmaText = U(
            matches
                .flatMap((m) => [m.vkn, m.tc, m.kod, m.telefon, m['ıban']])
                .filter(Boolean)
                .join(' ')
        );

        return (
            supplier.includes(U(tableFilters.tedarikci)) &&
            customer.includes(U(tableFilters.musteri)) &&
            firmaText.includes(U(tableFilters.firma)) &&
            `${documentNo} ${dateText}`.includes(U(tableFilters.sefer)) &&
            `${plate} ${trailer}`.includes(U(tableFilters.plaka)) &&
            durumText.includes(U(tableFilters.durum))
        );
    });

    const effectiveSize=pageSize==='all'?Math.max(1,filteredVeriler.length):Number(pageSize);
    const pages=Math.max(1,Math.ceil(filteredVeriler.length/effectiveSize));
    const currentPage=Math.min(page,pages);
    const pageStart=(currentPage-1)*effectiveSize;
    const pageRows=filteredVeriler.slice(pageStart,pageStart+effectiveSize);
    const hasActiveTableFilter = Object.values(tableFilters).some((value) => value.trim() !== '');
    const selectedFilteredIds = filteredVeriler.map((item) => item.TMSDespatchId);
    const isAllFilteredSelected = filteredVeriler.length > 0 && selectedFilteredIds.every((id) => selectedIds.includes(id));

    const handleSelectAllFiltered = () => {
        if (filteredVeriler.length === 0) return;

        if (isAllFilteredSelected) {
            setSelectedIds((prev) => prev.filter((id) => !selectedFilteredIds.includes(id)));
            return;
        }

        setSelectedIds((prev) => Array.from(new Set([...prev, ...selectedFilteredIds])));
    };

    return (
        <div className="tt-screen ev45-bulk tt-v111 tt-v112 tt-v115">
            <div className="tt-wrap">
                <header className="tt112-heading">
                    <div className="tt112-heading-icon"><FileCheck2 size={23}/></div>
                    <div><h1>Toplu Tutanak</h1><small>Sefer ve belge yönetimi</small></div>
                    <div className="tt112-metrics"><span><b>{veriler.length}</b> sefer</span><span><b>{selectedIds.length}</b> seçili</span><span><b>{Object.keys(firmaEslesmeleri).length}</b> eşleşme</span></div>
                    <button className="tt112-button" type="button" onClick={()=>navigate('/anasayfa')}>Ana sayfa</button>
                </header>
                <div className="tt-layout">
                    <div className="tt112-toolbar">
                        <div className="tt112-query">
                            <label className="tt112-date"><span>Başlangıç</span><DatePicker selected={startDate} onChange={setStartDate} dateFormat="dd.MM.yyyy" locale={tr} weekStartsOn={1} showPopperArrow={false} className="tt112-input"/></label>
                            <ArrowRight size={15}/>
                            <label className="tt112-date"><span>Bitiş</span><DatePicker selected={endDate} onChange={setEndDate} dateFormat="dd.MM.yyyy" locale={tr} weekStartsOn={1} showPopperArrow={false} className="tt112-input"/></label>
                            <select className="tt112-input tt112-range" aria-label="Hazır tarih aralığı" value="" disabled={loading||vknLoading||creating||creatingPdf} onChange={e=>{const days=Number(e.target.value);const end=new Date();end.setHours(0,0,0,0);const start=new Date(end);if(days===-1)start.setDate(1);else start.setDate(start.getDate()-days);if(days===1)end.setDate(end.getDate()-1);setStartDate(start);setEndDate(end);}}><option value="" disabled>Hazır tarihler</option><option value="0">Bugün</option><option value="1">Dün</option><option value="6">Son 7 gün</option><option value="-1">Bu ay</option></select>
                            <button type="button" className="tt112-button tt112-primary" onClick={fetchData} disabled={loading||vknLoading||creating||creatingPdf}>{loading?<Loader2 className="tt-spin" size={16}/>:<Search size={16}/>} Sorgula</button>
                        </div>
                        <div className="tt112-exports">
                            <button type="button" className="tt112-button tt112-vkn" onClick={handleVknGetir} disabled={loading||vknLoading||creating||creatingPdf||!veriler.length}>{vknLoading?<Loader2 className="tt-spin" size={16}/>:<Building2 size={16}/>} {vknLoading?`VKN %${vknProgress}`:'VKN getir'}</button>
                            <button type="button" className="tt112-button tt112-excel" onClick={handleExcelExport} disabled={loading||vknLoading||creating||creatingPdf||!veriler.length}><Download size={16}/> Excel</button>
                            <button type="button" className="tt112-button tt112-word" onClick={handleBulkDownload} disabled={loading||vknLoading||creating||creatingPdf||!selectedIds.length}>{creating?<Loader2 className="tt-spin" size={16}/>:<FileCheck2 size={16}/>} Word</button>
                            <button type="button" className="tt112-button tt112-pdf" onClick={handleBulkPdfDownload} disabled={loading||vknLoading||creating||creatingPdf||!selectedIds.length}>{creatingPdf?<Loader2 className="tt-spin" size={16}/>:<FileCheck2 size={16}/>} PDF</button>
                        </div>
                    </div>
                    <main className="tt-main">
                        {hata && <div className="tt-alert tt-alert-error">{hata}</div>}
                        {vknHata && <div className="tt-alert tt-alert-warn">{vknHata}</div>}

                        <section className="tt-card tt-table-card">
                            <div className="tt-table-header">
                                <div>
                                    
                                    <h2>Sefer listesi</h2>
                                </div>
                                <div className="tt-table-actions">
                                    {hasActiveTableFilter && (
                                        <button type="button" className="tt-clear-filters" onClick={clearTableFilters}>
                                            Filtreleri Temizle
                                        </button>
                                    )}

                                    <span className="tt-filter-count">
                                        {filteredVeriler.length} / {veriler.length} kayıt
                                    </span>

                                    <button
                                        type="button"
                                        className={`tt-select-all ${isAllFilteredSelected ? 'tt-select-all--active' : ''}`}
                                        onClick={handleSelectAllFiltered}
                                        disabled={filteredVeriler.length === 0}
                                    >
                                        <CheckCircle2 size={17} />
                                        {isAllFilteredSelected ? 'Filtrelenen seçimi kaldır' : 'Filtrelenenleri Seç'}
                                    </button>
                                </div>
                            </div>

                            <div className="tt-table-scroll" ref={tableRef} tabIndex={0} role="region" aria-label="Sefer listesi kaydirma alani">
                                <table className="tt-table">
                                    <thead>
                                        <tr>
                                            <th className="tt-col-check">Seç</th>
                                            <th>Tedarikçi / Müşteri</th>
                                            <th>Firma Bilgileri</th>
                                            <th>Sefer / Tarih</th>
                                            <th>Plaka</th>
                                            <th>Durum</th>
                                        </tr>
                                        <tr className="tt-filter-row">
                                            <th className="tt-col-check"></th>
                                            <th>
                                                <input
                                                    className={`tt-column-filter ${tableFilters.tedarikci ? 'tt-column-filter--active' : ''}`}
                                                    placeholder="Tedarikçi ara..."
                                                    value={tableFilters.tedarikci}
                                                    onChange={(e) => updateTableFilter('tedarikci', e.target.value)}
                                                />
                                                <input
                                                    className={`tt-column-filter tt-column-filter--mt ${tableFilters.musteri ? 'tt-column-filter--active' : ''}`}
                                                    placeholder="Müşteri ara..."
                                                    value={tableFilters.musteri}
                                                    onChange={(e) => updateTableFilter('musteri', e.target.value)}
                                                />
                                            </th>
                                            <th>
                                                <input
                                                    className={`tt-column-filter ${tableFilters.firma ? 'tt-column-filter--active' : ''}`}
                                                    placeholder="VKN / TC / Kod / IBAN ara..."
                                                    value={tableFilters.firma}
                                                    onChange={(e) => updateTableFilter('firma', e.target.value)}
                                                />
                                            </th>
                                            <th>
                                                <input
                                                    className={`tt-column-filter ${tableFilters.sefer ? 'tt-column-filter--active' : ''}`}
                                                    placeholder="Sefer no / tarih ara..."
                                                    value={tableFilters.sefer}
                                                    onChange={(e) => updateTableFilter('sefer', e.target.value)}
                                                />
                                            </th>
                                            <th>
                                                <input
                                                    className={`tt-column-filter ${tableFilters.plaka ? 'tt-column-filter--active' : ''}`}
                                                    placeholder="Plaka ara..."
                                                    value={tableFilters.plaka}
                                                    onChange={(e) => updateTableFilter('plaka', e.target.value)}
                                                />
                                            </th>
                                            <th>
                                                <input
                                                    className={`tt-column-filter ${tableFilters.durum ? 'tt-column-filter--active' : ''}`}
                                                    placeholder="Durum ara..."
                                                    value={tableFilters.durum}
                                                    onChange={(e) => updateTableFilter('durum', e.target.value)}
                                                />
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {filteredVeriler.length === 0 && (
                                            <tr>
                                                <td colSpan="6" className="tt-empty">
                                                    <div className="tt-empty-box">
                                                        <FileCheck2 size={34} />
                                                        <strong>{veriler.length === 0 ? 'Henüz veri yok' : 'Filtreye uygun kayıt yok'}</strong>
                                                        <span>{veriler.length === 0 ? 'Tarih aralığı seçip Sorgula butonuna basın.' : 'Filtreleri temizleyip tekrar deneyin.'}</span>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}

                                        {pageRows.map((item) => {
                                            const isSelected = selectedIds.includes(item.TMSDespatchId);
                                            const key = U(item.SupplierCurrentAccountFullTitle);
                                            const matches = firmaEslesmeleri[key] || [];
                                            const uniq = (arr) => Array.from(new Set(arr.filter(Boolean)));
                                            const valueOrDash = (arr) => (arr.length ? arr.join(' / ') : '-');
                                            const vk = uniq(matches.map((m) => (m.vkn ?? '').toString().trim()));
                                            const tc = uniq(matches.map((m) => (m.tc ?? '').toString().trim()));
                                            const kd = uniq(matches.map((m) => (m.kod ?? '').toString().trim()));
                                            const tl = uniq(matches.map((m) => (m.telefon ?? '').toString().trim()));
                                            const ib = uniq(matches.map((m) => (m['ıban'] ?? '').toString().trim()));

                                            const Chip = ({ label, value }) => (
                                                <div className="tt-info-chip">
                                                    <span>{label}</span>
                                                    <strong>{value}</strong>
                                                </div>
                                            );

                                            return (
                                                <tr key={item.TMSDespatchId} className={isSelected ? 'tt-row-selected' : ''}>
                                                    <td className="tt-col-check">
                                                        <button
                                                            type="button"
                                                            className={`tt-check ${isSelected ? 'tt-check--active' : ''}`}
                                                            onClick={() => setSelectedIds((prev) => prev.includes(item.TMSDespatchId) ? prev.filter((i) => i !== item.TMSDespatchId) : [...prev, item.TMSDespatchId])}
                                                        >
                                                            {isSelected && <CheckCircle2 size={18} />}
                                                        </button>
                                                    </td>

                                                    <td>
                                                        <div className="tt-company-name">{item.SupplierCurrentAccountFullTitle || '-'}</div>
                                                        <div className="tt-company-sub">{item.CustomerFullTitle || '-'}</div>
                                                    </td>

                                                    <td>
                                                        {matches.length === 0 ? (
                                                            <span className="tt-no-match">-</span>
                                                        ) : (
                                                            <div className="tt-info-list">
                                                                <Chip label="VKN" value={valueOrDash(vk)} />
                                                                <Chip label="TC" value={valueOrDash(tc)} />
                                                                <Chip label="KOD" value={valueOrDash(kd)} />
                                                                <Chip label="TEL" value={valueOrDash(tl)} />
                                                                <Chip label="IBAN" value={valueOrDash(ib)} />
                                                                {matches.length > 1 && <small>{matches.length} eşleşme</small>}
                                                            </div>
                                                        )}
                                                    </td>

                                                    <td>
                                                        <div className="tt-trip-no">#{item.DocumentNo || '-'}</div>
                                                        <div className="tt-trip-date">{formatDateISO(item.DespatchDate)}</div>
                                                    </td>

                                                    <td>
                                                        <span className="tt-plate">{item.PlateNumber || '-'}</span>
                                                    </td>

                                                    <td>
                                                        <span className="tt-status-badge">
                                                            {durumAciklamalari[item.TMSDespatchDocumentStatu] || item.TMSDespatchDocumentStatu || '-'}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            <footer className="ev45-pager tt-v111-pager"><span>{filteredVeriler.length?pageStart+1:0}–{Math.min(pageStart+effectiveSize,filteredVeriler.length)} / {filteredVeriler.length} kayıt</span><div><button type="button" className="evora-btn" disabled={currentPage<=1} onClick={()=>{setPage(currentPage-1);tableRef.current?.scrollTo(0,0);}} aria-label="Önceki sayfa">‹</button><strong>{currentPage} / {pages}</strong><button type="button" className="evora-btn" disabled={currentPage>=pages} onClick={()=>{setPage(currentPage+1);tableRef.current?.scrollTo(0,0);}} aria-label="Sonraki sayfa">›</button></div><div className="tt-v111-size"><label htmlFor={`tt-page-size-${tabId||'main'}-${workspaceId||1}`}>Satır / sayfa</label><select id={`tt-page-size-${tabId||'main'}-${workspaceId||1}`} value={pageSize} onChange={changePageSize}>{['10','25','50','100','250','500','all'].map(v=><option key={v} value={v}>{v==='all'?'Tümü':v}</option>)}</select><span>{selectedIds.length} seçili</span></div></footer>
                        </section>
                    </main>
                </div>


            </div>
            
        </div>
    );
};

// V117: independent, mounted workspaces; switching never resets the query state.
function TopluTutanakWorkspaces({tabId}={}) {
    const [spaces,setSpaces]=useState([1]);
    const [active,setActive]=useState(1);
    const [statuses,setStatuses]=useState({});
    const sequence=useRef(1);
    const onStatus=React.useCallback((id,status)=>{
        setStatuses(old=>{
            const before=old[id];
            if(before && Object.keys(status).every(k=>before[k]===status[k])) return old;
            return {...old,[id]:status};
        });
    },[]);
    const addSpace=()=>{
        if(spaces.length>=3)return;
        const id=++sequence.current;
        setSpaces(old=>[...old,id]);setActive(id);
    };
    const closeSpace=id=>{
        if(spaces.length<=1||statuses[id]?.busy)return;
        const remaining=spaces.filter(x=>x!==id);
        setSpaces(remaining);
        if(active===id)setActive(remaining[Math.max(0,spaces.indexOf(id)-1)]);
        setStatuses(old=>{const next={...old};delete next[id];return next;});
    };
    const running=spaces.filter(id=>statuses[id]?.busy).length;
    return <div className="tt117-workspaces">
        <div className="tt117-strip" aria-label="Bağımsız tutanak sorguları">
            <div className="tt117-tabs">
                {spaces.map(id=>{const s=statuses[id]||{};return <div key={id} className={'tt117-tab'+(id===active?' is-active':'')}>
                    <button type="button" className="tt117-tab-main" aria-pressed={id===active} onClick={()=>setActive(id)} title={s.label||'Yeni tarih sorgusu'}>
                        <span className={'tt117-dot '+(s.phase||'idle')}/><span className="tt117-tab-copy"><strong>{s.label||`Sorgu ${id}`}</strong><small>{s.phase==='loading'?`${s.done||0}/${s.total||'…'} aralık çekildi`:s.phase==='working'?'İşlem devam ediyor':s.phase==='error'?'Sorgu başarısız':s.phase==='ready'?`${s.count||0} sefer · Hazır`:'Tarih seç ve sorgula'}</small></span>
                    </button>
                    {spaces.length>1&&<button type="button" className="tt117-close" onClick={()=>closeSpace(id)} disabled={!!s.busy} aria-label={`Sorgu ${id} kapat`} title={s.busy?'İşlem devam ediyor':'Sorguyu kapat'}>×</button>}
                </div>})}
                <button type="button" className="tt117-add" disabled={spaces.length>=3} onClick={addSpace} title="En fazla 3 bağımsız sorgu">＋ Yeni sorgu</button>
            </div>
            <span className="tt117-running" role="status">{running?`${running} işlem sürüyor`:'Çoklu sorgu'} · {spaces.length}/3</span>
        </div>
        {spaces.map(id=><div key={id} className="tt117-pane" hidden={id!==active}><TopluTutanak tabId={tabId} workspaceId={id} onWorkspaceStatus={onStatus}/></div>)}
    </div>;
}
export default TopluTutanakWorkspaces;
