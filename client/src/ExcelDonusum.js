import {awardCompletedOperation,operationOwner} from './EvoraOperationRewardsV130';
// ==========================
// 📌 IMPORTLAR
// ==========================
import React, { useState, useRef } from "react";
import * as XLSX from "xlsx";
import ReactToPrint from "react-to-print";
import useDarkMode from "./hooks/useDarkMode";

import { DndContext, closestCenter } from "@dnd-kit/core";
import {
    arrayMove,
    SortableContext,
    useSortable,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import { CSS } from "@dnd-kit/utilities";

import { Trash2, Eye, EyeOff, GripVertical, FileText, FileSpreadsheet, Printer, UploadCloud, RotateCcw, ChevronLeft, ChevronRight, Columns3 } from "lucide-react";
import { EvoraLoading, evoraToast } from './EvoraFeedback';
import EvoraConfirm from './EvoraConfirm';
import './evora-file-tools.css';
// WORD EXPORT (RESİM)
import html2canvas from "html2canvas";
import {
    Document,
    Packer,
    Paragraph,
    ImageRun
} from "docx";
import { saveAs } from "file-saver";


// ==========================
// 📄 PRINT (PDF) İÇERİĞİ
// ==========================
const PrintLayout = React.forwardRef(({ columns, rows }, ref) => {
    const visible = columns.filter((c) => c.visible);

    const preparedRows = rows.map((row) =>
        visible.map((c) => row[parseInt(c.id.split("-")[1])] ?? "—")
    );

    return (
        <div
            ref={ref}
            style={{
                padding: "20px",
                background: "white",
                color: "black",
                minHeight: "100vh",
                fontSize: "10px"
            }}
        >
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                    <tr>
                        {visible.map((c) => (
                            <th
                                key={c.id}
                                style={{
                                    border: "1px solid #000",
                                    padding: "3px",
                                    textAlign: "left"
                                }}
                            >
                                {c.name}
                            </th>
                        ))}
                    </tr>
                </thead>

                <tbody>
                    {preparedRows.map((row, r) => (
                        <tr key={r}>
                            {row.map((cell, c) => (
                                <td
                                    key={c}
                                    style={{
                                        border: "1px solid #000",
                                        padding: "3px",
                                        fontSize: "9px"
                                    }}
                                >
                                    {String(cell)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
});


// ==========================
// 🌑 SÜTUN COMPONENT
// ==========================
function SortableColumn({ col, toggleColumn, removeColumn, index }) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
        useSortable({ id: col.id });

    return (
        <div
            ref={setNodeRef}
            style={{
                transform: CSS.Transform.toString(transform),
                transition,
            }}
            className={`group flex min-h-[62px] items-center justify-between gap-3 rounded-2xl border bg-white px-3.5 py-3 transition-all duration-200 dark:bg-[#111927] ${
                isDragging
                    ? "z-20 border-sky-300 shadow-2xl shadow-sky-500/15 ring-4 ring-sky-100 dark:ring-sky-500/10"
                    : "border-slate-200/80 shadow-sm hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md dark:border-white/[.08]"
            }`}
        >
            <div className="flex min-w-0 items-center gap-3">
                <button
                    type="button"
                    {...attributes}
                    {...listeners}
                    className="grid h-9 w-9 shrink-0 cursor-grab place-items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400 transition hover:border-sky-200 hover:bg-sky-50 hover:text-sky-600 active:cursor-grabbing dark:border-white/10 dark:bg-white/[.035] dark:hover:bg-sky-500/10"
                    title="Sürükleyerek sırala"
                >
                    <GripVertical size={16} />
                </button>
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <span className="grid h-6 min-w-6 place-items-center rounded-lg bg-slate-100 px-1.5 text-[9px] font-black text-slate-500 dark:bg-white/[.05] dark:text-slate-400">
                            {index + 1}
                        </span>
                        <span className={`truncate text-sm font-black ${col.visible ? "text-slate-800 dark:text-slate-100" : "text-slate-400 line-through"}`}>
                            {col.name}
                        </span>
                    </div>
                    <span className="mt-1 block text-[10px] font-bold text-slate-400">
                        {col.visible ? "Çıktıda gösterilecek" : "Çıktıda gizlenecek"}
                    </span>
                </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
                <button
                    type="button"
                    onClick={() => toggleColumn(col.id)}
                    className={`grid h-9 w-9 place-items-center rounded-xl border transition ${
                        col.visible
                            ? "border-sky-200 bg-sky-50 text-sky-600 hover:bg-sky-100 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-300"
                            : "border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600 dark:border-white/10 dark:bg-white/[.035]"
                    }`}
                    title={col.visible ? "Sütunu gizle" : "Sütunu göster"}
                >
                    {col.visible ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>

                <button
                    type="button"
                    onClick={() => removeColumn(col.id)}
                    className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-500 dark:border-white/10 dark:bg-white/[.025] dark:hover:bg-rose-500/10"
                    title="Sütunu kaldır"
                >
                    <Trash2 size={15} />
                </button>
            </div>
        </div>
    );
}


// ==========================
// 💻 ANA COMPONENT
// ==========================
export default function ExcelDonusum() {

    useDarkMode();
    const [columns, setColumns] = useState([]);
    const [rows, setRows] = useState([]);
    const [fileName, setFileName] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [dragActive, setDragActive] = useState(false);
    const [exportBusy, setExportBusy] = useState("");
    const [confirm, setConfirm] = useState(false);
    const [page, setPage] = useState(0);
    const rootRef = useRef(null);
    const [previewQuery, setPreviewQuery] = useState("");

    const printRef = useRef();
    const fileInputRef = useRef();

    // ==========================
    // 📌 EXCEL'DEN YAPIŞTIRMA
    // ==========================
    React.useEffect(() => {
        const handlePaste = (e) => {
            if (!rootRef.current?.getClientRects().length || e.target?.closest?.("input,textarea,[contenteditable=true]") || document.querySelector("dialog[open]")) return;
            let text = e.clipboardData.getData("text/plain");
            if (!text.includes("\t")) return;
            e.preventDefault();
            if (!text) return;

            const parsed = text
                .trim()
                .split("\n")
                .map((row) => row.split("\t"));

            if (!parsed.length) return;

            const headerRow = parsed[0];

            const newCols = headerRow.map((h, i) => ({
                id: `col-${i}`,
                name: h || `Sütun ${i + 1}`,
                visible: true,
            }));

            setColumns(newCols);
            setRows(parsed.slice(1));

            setFileName("Panodan yapıştırılan veri");
            setPreviewQuery(""); setPage(0);
            evoraToast("success", `${parsed.slice(1).length.toLocaleString("tr-TR")} satır panodan aktarıldı.`);
        };

        window.addEventListener("paste", handlePaste);
        return () => window.removeEventListener("paste", handlePaste);
    }, []);


    // ==========================
    // 📌 EXCEL YÜKLEME
    // ==========================
    const processExcelFile = (file) => {
        if (!file) return;

        setIsLoading(true);

        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const wb = XLSX.read(evt.target.result, { type: "binary" });
                const sheet = wb.Sheets[wb.SheetNames[0]];
                const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

                const headerRow = data[0];
                if (!headerRow) {
                    evoraToast("warning", "Dosyada okunabilir bir başlık satırı bulunamadı.");
                    return;
                }

                const newCols = headerRow.map((h, i) => ({
                    id: `col-${i}`,
                    name: h || `Sütun ${i + 1}`,
                    visible: true,
                }));

                setColumns(newCols);
                setRows(data.slice(1));
                setFileName(file.name); setPreviewQuery(""); setPage(0);
                evoraToast("success", `${data.slice(1).length.toLocaleString("tr-TR")} satır ve ${newCols.length} sütun hazırlandı.`);
            } catch (error) {
                console.error(error);
                evoraToast("error", "Dosya okunamadı. Lütfen geçerli bir Excel dosyası seçin.");
            } finally {
                setIsLoading(false);
            }
        };
        reader.onerror = () => {
            setIsLoading(false);
            evoraToast("error", "Dosya okunurken bir sorun oluştu.");
        };
        reader.readAsBinaryString(file);
    };

    const handleFileUpload = (e) => {
        processExcelFile(e.target.files?.[0]);
        e.target.value = "";
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setDragActive(false);
        processExcelFile(e.dataTransfer.files?.[0]);
    };


    // ==========================
    // 📌 DRAG-DROP
    // ==========================
    const handleDragEnd = ({ active, over }) => {
        if (!over || active.id === over.id) return;

        setColumns((cols) => {
            const oldIndex = cols.findIndex((c) => c.id === active.id);
            const newIndex = cols.findIndex((c) => c.id === over.id);
            return arrayMove(cols, oldIndex, newIndex);
        });
    };


    // ==========================
    // 📌 SÜTUN GÖSTER/GİZLE
    // ==========================
    const toggleColumn = (id) =>
        setColumns((cols) =>
            cols.map((c) => (c.id === id ? { ...c, visible: !c.visible } : c))
        );


    // ==========================
    // 📌 SÜTUN SİL
    // ==========================
    const removeColumn = (id) =>
        setColumns((cols) => cols.filter((c) => c.id !== id));



    // ==========================
    // 📌 EXCEL EXPORT
    // ==========================
    const handleDownloadExcel = () => {
        const visible = columns.filter((c) => c.visible);

        const header = visible.map((c) => c.name);
        const data = [header];

        rows.forEach((row) =>
            data.push(visible.map((c) => row[parseInt(c.id.split("-")[1])] ?? "—"))
        );

        const ws = XLSX.utils.aoa_to_sheet(data);
        const wb = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(wb, ws, "Veri");
        XLSX.writeFile(wb, `duzenlenmis_${fileName.replace(/\.(xlsx|xls|csv)$/i, "")}.xlsx`);
    };



    // ==========================
    // 📌 WORD EXPORT (TABLOYU PNG OLARAK — ZEBRA + RENKLİ BAŞLIK)
    // ==========================
    const handleDownloadWord = async () => {
        const visible = columns.filter((c) => c.visible);

        // ---- 1) TABLOYU GEÇİCİ DOM'DA OLUŞTUR ----
        const tempDiv = document.createElement("div");
        tempDiv.style.position = "absolute";
        tempDiv.style.top = "0";
        tempDiv.style.left = "0";
        tempDiv.style.zIndex = "-9999";
        tempDiv.style.background = "white";
        tempDiv.style.padding = "20px";
        tempDiv.style.fontSize = "13px";

        // -----------------------
        // 🎨 ŞIK TASARIMLI TABLO
        // -----------------------
        const escapeHtml = v => String(v ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
        let html = `
        <table style="
            border-collapse: collapse;
            width: 100%;
            border-radius: 10px;
            overflow: hidden;
            font-family: Arial, sans-serif;
            box-shadow: 0 2px 8px rgba(0,0,0,0.15);
        ">
            <thead>
                <tr style="
                    background:#0F172A;
                    color:white;
                    font-weight:bold;
                    text-transform:uppercase;
                    letter-spacing:0.5px;
                ">
        `;

        // Başlık hücreleri
        visible.forEach((c) => {
            html += `
                <th style="
                    padding:10px;
                    border:1px solid #334155;
                    text-align:left;
                ">
                    ${escapeHtml(c.name)}
                </th>`;
        });

        html += `
                </tr>
            </thead>
            <tbody>
        `;

        // Satırlar (Zebra)
        rows.forEach((row, i) => {
            const bg = i % 2 === 0 ? "#FFFFFF" : "#F8FAFC";

            html += `<tr style="background:${bg};">`;

            visible.forEach((c) => {
                const val = row[parseInt(c.id.split("-")[1])] ?? "—";

                html += `
                    <td style="
                        padding:8px 10px;
                        border:1px solid #DDD;
                        font-size:13px;
                    ">
                        ${escapeHtml(val)}
                    </td>
                `;
            });

            html += "</tr>";
        });

        html += `
            </tbody>
        </table>
        `;

        tempDiv.innerHTML = html;
        document.body.appendChild(tempDiv);

        // ---- 2) PNG OLUŞTUR ----
        let canvas;
        try { canvas = await html2canvas(tempDiv, { scale: 2 }); } finally { tempDiv.remove(); }

        const dataUrl = canvas.toDataURL("image/png");
        const imgData = await fetch(dataUrl).then((r) => r.arrayBuffer());

        // ---- 3) WORD DOSYASI ----
        const doc = new Document({
            sections: [
                {
                    properties: {
                        page: { size: { orientation: "landscape" } }
                    },
                    children: [
                        new Paragraph({
                            children: [
                                new ImageRun({
                                    data: imgData,
                                    transformation: {
                                        width: 1000,
                                        height: Math.floor((canvas.height / canvas.width) * 1000)
                                    }
                                })
                            ]
                        })
                    ]
                }
            ]
        });

        const blob = await Packer.toBlob(doc);
        saveAs(blob, `duzenlenmis_${fileName.replace(/\.(xlsx|xls|csv)$/i, "")}.docx`);
    };



    const visibleColumns = columns.filter((c) => c.visible);
    const filteredPreviewRows = rows.filter((row) => {
        const q = previewQuery.trim().toLocaleLowerCase("tr-TR");
        if (!q) return true;
        return visibleColumns.some((c) =>
            String(row[parseInt(c.id.split("-")[1])] ?? "")
                .toLocaleLowerCase("tr-TR")
                .includes(q)
        );
    });
    const pageCount = Math.max(1, Math.ceil(filteredPreviewRows.length / 25));
    const currentPage = Math.min(page, pageCount - 1);
    const previewRows = filteredPreviewRows.slice(currentPage * 25, (currentPage + 1) * 25);
    const hasData = columns.length > 0;

    const resetWorkspace = () => {
        setColumns([]);
        setRows([]);
        setFileName("");
        setPreviewQuery("");
        setPage(0);
    };

    const busy = isLoading || !!exportBusy;
    const runExport = async (label, action) => {
        const rewardOwner=operationOwner();
        if (busy || !visibleColumns.length) return;
        setExportBusy(label);
        try { await new Promise(resolve => setTimeout(resolve, 60)); await action(); if(rows.length)void awardCompletedOperation('excel_word',[[label,visibleColumns.map(c=>c.name),rows.map(row=>visibleColumns.map(c=>row[Number(c.id.split('-')[1])]??'—'))]],0,rewardOwner); evoraToast('success', label + ' dosyası hazırlandı.'); }
        catch (e) { console.error(e); evoraToast('error', label + ' dosyası oluşturulamadı.'); }
        finally { setExportBusy(''); }
    };
    return <div ref={rootRef} className="evora-workspace evft-page">
        <header className="evft-head"><div><div className="evora-eyebrow">EVORA / DOSYA ARAÇLARI</div><h1>Excel & Word</h1><p>Tabloyu aktarın, sütunları düzenleyin ve istediğiniz biçimde dışa aktarın.</p></div><div className="evora-actions">{hasData && <button className="evora-btn" disabled={busy} onClick={()=>setConfirm(true)}><RotateCcw/> Temizle</button>}</div></header>
        <input ref={fileInputRef} type="file" hidden accept=".xlsx,.xls,.csv" onChange={handleFileUpload} disabled={busy}/>
        <button type="button" className={`evft-drop ${dragActive?'is-drag':''} ${hasData?'is-compact':''}`} disabled={busy} onClick={()=>fileInputRef.current?.click()} onDragOver={e=>{e.preventDefault();setDragActive(true)}} onDragLeave={()=>setDragActive(false)} onDrop={e=>{if(busy){e.preventDefault();return;}handleDrop(e)}}><UploadCloud/><span><strong>{hasData?fileName:'Excel dosyasını buraya bırakın'}</strong><small>{hasData?'Yeni dosya seçmek için tıklayın':'Dosya seçin veya Excel tablosunu Ctrl + V ile yapıştırın · XLSX, XLS, CSV'}</small></span><span className="evft-pick">Dosya seç</span></button>
        {hasData ? <><div className="evft-metrics"><span><strong>{rows.length.toLocaleString('tr-TR')}</strong> satır</span><span><strong>{columns.length}</strong> sütun</span><span><strong>{visibleColumns.length}</strong> görünür sütun</span><small>Arama yalnızca önizlemeyi etkiler; çıktılar tüm satırları içerir.</small></div>
        <div className="evft-split evft-excel"><aside className="evft-panel"><div className="evft-panel-head"><strong><Columns3 size={17}/> Sütunlar</strong><small>Sürükleyerek sırala</small></div><div className="evft-scroll"><DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}><SortableContext items={columns.map(c=>c.id)} strategy={verticalListSortingStrategy}>{columns.map((col,index)=><SortableColumn key={col.id} col={col} index={index} toggleColumn={toggleColumn} removeColumn={removeColumn}/>)}</SortableContext></DndContext></div></aside>
        <section className="evft-panel"><div className="evft-panel-head"><strong>Tablo önizleme</strong><div className="evora-actions"><ReactToPrint trigger={()=> <button className="evora-btn" disabled={busy||!visibleColumns.length}><Printer/> Yazdır / PDF</button>} content={()=>printRef.current}/><button className="evora-btn" disabled={busy||!visibleColumns.length} onClick={()=>runExport('Excel',handleDownloadExcel)}><FileSpreadsheet/> Excel</button><button className="evora-btn evora-btn--primary" disabled={busy||!visibleColumns.length} onClick={()=>runExport('Word',handleDownloadWord)}><FileText/> Word</button></div></div><div className="evft-search"><input className="evora-field" placeholder="Tabloda ara..." value={previewQuery} onChange={e=>{setPreviewQuery(e.target.value);setPage(0)}}/></div><div className="evft-scroll"><table className="evft-table"><thead><tr>{visibleColumns.map(c=><th key={c.id}>{String(c.name)}</th>)}</tr></thead><tbody>{previewRows.map((r,i)=><tr key={i}>{visibleColumns.map(c=><td key={c.id}>{String(r[Number(c.id.split('-')[1])]??'—')}</td>)}</tr>)}</tbody></table>{(!previewRows.length||!visibleColumns.length)&&<div className="evft-empty">Gösterilecek veri yok.</div>}</div><footer className="evft-footer"><small>{filteredPreviewRows.length} eşleşen satır</small><div className="evora-actions"><button className="evora-btn" aria-label="Önceki sayfa" disabled={!currentPage} onClick={()=>setPage(currentPage-1)}><ChevronLeft/></button><span>{currentPage+1} / {pageCount}</span><button className="evora-btn" aria-label="Sonraki sayfa" disabled={currentPage+1>=pageCount} onClick={()=>setPage(currentPage+1)}><ChevronRight/></button></div><small>25 satır / sayfa</small></footer></section></div></> : <div className="evft-empty evft-welcome"><FileSpreadsheet size={40}/><h2>Dosyanız hazır olduğunda başlayın</h2><p>Sütunları gizleyebilir, sıralayabilir ve Excel, Word veya yazdırma çıktısı alabilirsiniz.</p></div>}
        <div style={{display:'none'}}><PrintLayout ref={printRef} columns={columns} rows={rows}/></div>
        {busy&&<EvoraLoading message={isLoading?'Excel okunuyor…':`${exportBusy} hazırlanıyor…`} detail="Dosya verileri işleniyor."/>}
        {confirm&&<EvoraConfirm title="Çalışma alanı temizlensin mi?" message="Yüklenen tablo ve sütun düzeni kaldırılacak. Orijinal dosyanız değişmeyecek." danger confirmLabel="Temizle" onCancel={()=>setConfirm(false)} onConfirm={()=>{resetWorkspace();setConfirm(false);evoraToast('info','Çalışma alanı temizlendi.')}}/>}
    </div>;
}
