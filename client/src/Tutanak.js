import {awardCompletedOperation,operationOwner} from './EvoraOperationRewardsV130';
import {operationTripKey} from './EvoraOperationRewardModelV130.mjs';
import React, { useRef, useState } from "react";
import { saveAs } from "file-saver";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import htmlDocx from "html-docx-js/dist/html-docx";
import { useNavigate } from "react-router-dom";
import "./Tutanak.css";
import './evora-documents.css';
import { EvoraLoading, evoraToast } from './EvoraFeedback';
import { FileText, Upload, Download, Printer, ArrowLeft, CheckCircle2 } from 'lucide-react';

const COLORS = {
    yellow: "#ffff00",
    green: "#00ff00",
    red: "#ff0000",
    blue: "#0000c0",
    gray: "#bfbfbf",
};

export default function Tutanak() {
    const navigate = useNavigate();
    const contentRef = useRef(null);
    const fileInputRef = useRef(null);

    const [busy, setBusy] = useState("");
    const run = async (label, task, success) => {
        const rewardOwner=operationOwner();
        if (busy) return;
        setBusy(label);
        try {
            await new Promise(resolve => setTimeout(resolve, 50));
            await task();
            if(success&&String(form.seferNo||'').trim())void awardCompletedOperation('minutes',String(form.seferNo).split(/[\r\n,;]+/).map(operationTripKey).filter(Boolean),0,rewardOwner);
            if (success) evoraToast('success', success);
        } catch (error) {
            console.error(error);
            evoraToast('error', 'İşlem tamamlanamadı. Dosyayı ve bilgileri kontrol edin.');
        } finally { setBusy(""); }
    };
    const [dragActive, setDragActive] = useState(false);
    const [fileName, setFileName] = useState("");

    const [form, setForm] = useState({
        isveren: "Odak Tedarik Zinciri ve Lojistik A.Ş. (Alemdağ VD, 6340954050)",
        tasiyici: "",
        musteri: "",
        plaka: "",
        tarih: "",
        seferNo: "",
    });

    const safe = (value) => String(value || "---").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    const getValue = (row, keys) => {
        for (const key of keys) {
            const value = row[key];
            if (value !== undefined && value !== null && String(value).trim() !== "") {
                return String(value).trim();
            }
        }
        return "";
    };

    const formatDate = (value) => {
        if (!value) return "";
        if (typeof value === "number") {
            const parsed = XLSX.SSF.parse_date_code(value);
            if (parsed) {
                return `${String(parsed.d).padStart(2, "0")}.${String(parsed.m).padStart(2, "0")}.${parsed.y}`;
            }
        }
        const text = String(value).trim();
        if (/^\d{2}\.\d{2}\.\d{4}$/.test(text)) return text;
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return text.replaceAll("/", ".");
        const parsed = new Date(text);
        if (!Number.isNaN(parsed.getTime())) {
            return parsed.toLocaleDateString("tr-TR");
        }
        return text;
    };

    const fillFormFromRow = (row) => {
        const plaka = getValue(row, ["Plaka", "Araç Plaka", "Çekici", "Cekici"]);
        const dorse = getValue(row, ["Treyler", "Dorse"]);
        setForm({
            isveren: "Odak Tedarik Zinciri ve Lojistik A.Ş. (Alemdağ VD, 6340954050)",
            tasiyici: getValue(row, ["Tedarikçi Firma", "Tedarikci Firma", "Taşıyıcı", "Tasiyici", "Araç Ruhsat Sahibi"]),
            musteri: getValue(row, ["Müşteri Adı", "Musteri Adi", "Teslim Alan Firma", "Alıcı Firma", "Alici Firma"]),
            plaka: [plaka, dorse].filter(Boolean).join(" / "),
            tarih: formatDate(getValue(row, ["Sefer Tarihi", "Sevkiyat Sefer Tarihi", "Teslim Edilme Tarihi", "Tarih"])),
            seferNo: getValue(row, ["Sefer No", "Sevkiyat Sefer Numarası", "Sevkiyat Sefer Numarasi"]),
        });
    };

    const readExcelFile = async (file) => {
        if (!file) return;
        const fileLower = file.name.toLowerCase();
        const valid = [".xlsx", ".xls", ".csv"].some((ext) => fileLower.endsWith(ext));
        if (!valid) {
            evoraToast("warning", "Lütfen .xlsx, .xls veya .csv dosyası yükleyin.");
            return;
        }
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false });
        if (!rows.length) {
            evoraToast("warning", "Excel içinde veri bulunamadı.");
            return;
        }
        fillFormFromRow(rows[0]);
        setFileName(file.name);
        evoraToast("success", "Excel dosyasının ilk satırı forma aktarıldı.");
    };

    const handleDrop = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        const file = e.dataTransfer.files?.[0];
        if (file) await run("Excel okunuyor…", () => readExcelFile(file));
    };

    const handleFileSelect = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) await run("Excel okunuyor…", () => readExcelFile(file));
    };

    const updateField = (field, value) => {
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const mark = (value, color) => (
        <span className="tutanak-mark" style={{ backgroundColor: color }}>
            {value || "---"}
        </span>
    );

    const exportWord = () => {
        const wordHtml = `
<html>
<head>
<meta charset="utf-8" />
<style>
    @page { size: A4; margin: 1.15cm 1.35cm 1cm 1.35cm; }
    body { margin: 0; padding: 0; font-family: Arial, sans-serif; font-size: 9.5pt; color: #000; line-height: 1.18; }
    .title { text-align: center; font-weight: bold; font-size: 11pt; margin: 16px 0 34px 0; }
    table.info { width: 100%; border-collapse: collapse; margin-bottom: 4px; }
    table.info td { vertical-align: top; padding: 1px 0; font-size: 9.5pt; }
    .label { width: 190px; font-weight: bold; }
    .colon { width: 12px; font-weight: bold; }
    .mark { display: inline; padding: 1px 3px; color: #000; }
    .yellow { background: #ffff00; } .green { background: #00ff00; } .red { background: #ff0000; }
    .gray { background: #bfbfbf; } .blue { background: #0000c0; }
    .spacer { height: 11px; }
    .text { margin-top: 28px; text-align: justify; font-size: 9.5pt; }
    .text p { margin: 0 0 8px 0; text-indent: 34px; }
    table.sign { width: 100%; border-collapse: collapse; margin-top: 28px; }
    table.sign td { width: 50%; text-align: center; vertical-align: top; font-size: 9.5pt; }
    .muted { color: #d9d9d9; text-align: left; margin-top: 20px; line-height: 1.15; }
</style>
</head>
<body>
    <div class="title">TUTANAK</div>
    <table class="info">
        <tr><td class="label">İşveren</td><td class="colon">:</td><td>${safe(form.isveren)}</td></tr>
        <tr><td class="label">Taşıyıcı</td><td class="colon">:</td><td><span class="mark yellow">${safe(form.tasiyici)}</span></td></tr>
        <tr><td class="label">Müşteri(ler)</td><td class="colon">:</td><td><span class="mark green">${safe(form.musteri)}</span></td></tr>
        <tr><td colspan="3" class="spacer"></td></tr>
        <tr><td class="label">Taşıyan Araç/Araçlar Plaka No</td><td class="colon">:</td><td><span class="mark red">${safe(form.plaka)}</span></td></tr>
        <tr><td colspan="3" class="spacer"></td></tr>
        <tr><td class="label">Sevkiyat Sefer Tarihi/Tarihleri</td><td class="colon">:</td><td><span class="mark gray">${safe(form.tarih)}</span></td></tr>
        <tr><td class="label">Sevkiyat Sefer Numarası/Numaraları</td><td class="colon">:</td><td><span class="mark blue">${safe(form.seferNo)}</span></td></tr>
    </table>
    <div class="text">
        <p>Taşıyıcı, yukarıda bilgileri yazılı sevkiyat/sevkiyatlar konusu yükün/yüklerin Müşteri'ye teslim edildiğini İşveren'e bildirmiş olmasına rağmen, teslimatı tevsik eden ve Müşteri tarafından kaşelenmiş ve imzalanmış taşıma irsaliyesini henüz İşveren'e ibraz etmemiştir. Bu nedenle İşveren, yükün/yüklerin Müşteri'ye ayıpsız, eksiksiz ve zamanında teslim edilip edilmediği hususunu kendi kayıtları üzerinden teyit edememektedir.</p>
        <p>Taşıyıcı, taşıma faturasına/faturalarına konu tutarın/tutarların tamamen veya kısmen kendisine ödenmiş veya ödenecek olmasının, taşıma hizmetinden ve teslimattan kaynaklanacak sorumluluklarını ortadan kaldırmadığını kabul, beyan ve taahhüt eder. Bu doğrultuda Müşteri veya 3. kişiler tarafından İşveren'den talep edilecek ya da İşveren'e rücu edilecek tutarlar bakımından, İşveren'in Taşıyıcı'ya karşı rücu, takas/mahsup ve diğer hukuki yollara başvurma hakkı saklıdır.</p>
    </div>
    <table class="sign">
        <tr>
            <td><strong>İşveren</strong><br /><br />Odak Tedarik Zinciri ve Lojistik A.Ş.<div class="muted">Kaşe<br />İmza<br />Tarih</div></td>
            <td><strong>Taşıyıcı</strong><br /><br /><span class="mark yellow">${safe(form.tasiyici)}</span><div class="muted">Kaşe<br />İmza<br />Tarih</div></td>
        </tr>
    </table>
</body>
</html>`;
        const blob = htmlDocx.asBlob(wordHtml);
        saveAs(blob, `tutanak-${form.seferNo || "belge"}.docx`);
    };

    const exportPDF = async () => {
        const canvas = await html2canvas(contentRef.current, { scale: 2, backgroundColor: "#ffffff" });
        const imgData = canvas.toDataURL("image/png");
        const pdf = new jsPDF("p", "mm", "a4");
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
        pdf.save(`tutanak-${form.seferNo || "belge"}.pdf`);
    };

    const exportExcel = () => {
        const ws = XLSX.utils.json_to_sheet([{
            İşveren: form.isveren,
            Taşıyıcı: form.tasiyici,
            Müşteri: form.musteri,
            Plaka: form.plaka,
            "Sefer Tarihi": form.tarih,
            "Sefer No": form.seferNo,
        }]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Tutanak");
        XLSX.writeFile(wb, `tutanak-${form.seferNo || "belge"}.xlsx`);
    };

    const printPage = () => {
        const printWindow = window.open("", "_blank");
        if (!printWindow) { evoraToast("warning", "Yazdırma penceresi engellendi. Popuplara izin verin."); return; }
        printWindow.document.write(`
            <html>
                <head><title>Tutanak</title><style>@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0}.tutanak-page{   width:min(794px,100%);min-height:1123px;margin:0 auto;padding:62px 68px;background:#fff;color:#111827;   font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.48;   box-shadow:0 18px 55px rgba(15,23,42,.16),0 0 0 1px rgba(148,163,184,.25);   border-radius:3px } .tutanak-title{text-align:center;font-size:19px;font-weight:800;letter-spacing:.08em;margin-bottom:34px} .tutanak-row{display:grid;grid-template-columns:210px 14px minmax(0,1fr);gap:5px;align-items:start;margin:8px 0} .tutanak-label{font-weight:700}.tutanak-colon{text-align:center;font-weight:700} .tutanak-text{margin-top:30px;text-align:justify}.tutanak-text p{margin:0 0 18px} .tutanak-signatures{display:grid;grid-template-columns:1fr 1fr;gap:70px;margin-top:52px} .tutanak-signature{min-height:170px;text-align:center}.tutanak-muted{margin-top:24px;color:#64748b;line-height:1.8}    .tutanak-page{width:210mm;min-height:297mm;box-shadow:none;border-radius:0}</style></head>
                <body>${contentRef.current.innerHTML}</body>
            </html>`);
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
    };

    const fieldDefs = [
        { key: "tasiyici", label: "Taşıyıcı", accent: "#0ea5e9" },
        { key: "musteri", label: "Müşteri", accent: "#06b6d4" },
        { key: "plaka", label: "Araç Plakası", accent: "#14b8a6" },
        { key: "tarih", label: "Sefer Tarihi", accent: "#64748b" },
        { key: "seferNo", label: "Sefer Numarası", accent: "#0284c7" },
    ];

    const completedFields = fieldDefs.filter(({ key }) => String(form[key] || "").trim()).length;
    const completionPercent = Math.round((completedFields / fieldDefs.length) * 100);
    const documentReady = completedFields === fieldDefs.length;

    return (
      <div className="ev45-single">
        <header className="ev45-head"><div className="ev45-title"><div className="ev45-icon"><FileText size={23}/></div><div><span className="evora-eyebrow">EVORA / BELGE YÖNETİMİ</span><h1>Tutanak Oluştur</h1><p>Belge bilgilerini girin, canlı önizlemeyi kontrol edin ve çıktıyı alın.</p></div></div><button type="button" className="evora-btn" onClick={()=>navigate('/anasayfa')} disabled={!!busy}><ArrowLeft size={16}/> Ana sayfa</button></header>
        <div className="ev45-single-grid">
          <section className="ev45-form-panel">
            <div className="ev45-panel-head"><h2>Belge bilgileri</h2><span className={documentReady?'ev45-ready':'ev45-muted'}>{completedFields}/{fieldDefs.length} alan</span></div>
            <div className="ev45-form-body">
              <div className={`ev45-drop ${dragActive?'active':''}`} onDragOver={e=>{e.preventDefault();setDragActive(true)}} onDragLeave={()=>setDragActive(false)} onDrop={handleDrop}>
                <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFileSelect} hidden disabled={!!busy}/>
                <Upload size={22}/><div><strong>{fileName||'Excel dosyasını sürükleyin'}</strong><small>{fileName?'İlk satır aktarıldı · değiştirilebilir':'.xlsx, .xls, .csv · ilk satır okunur'}</small></div><button type="button" className="evora-btn" disabled={!!busy} onClick={()=>fileInputRef.current?.click()}>Dosya seç</button>
              </div>
              <div className="ev45-progress"><span style={{width:`${completionPercent}%`}}/></div>
              {fieldDefs.map(({key,label})=><label className="evora-label" key={key}>{label}<input className="evora-field" value={form[key]} onChange={e=>updateField(key,e.target.value)} placeholder={`${label} girin`} disabled={!!busy}/></label>)}
              <label className="evora-label">İşveren<input className="evora-field" value={form.isveren} onChange={e=>updateField('isveren',e.target.value)} disabled={!!busy}/></label>
            </div>
            <footer className="ev45-form-foot"><span className={documentReady?'ev45-ready':'ev45-muted'}>{documentReady?<><CheckCircle2 size={15}/> Belge hazır</>:'Eksik alanlar belgede --- olarak görünür.'}</span><div className="ev45-exports"><button type="button" className="evora-btn evora-btn--primary" disabled={!!busy} onClick={()=>run('Word hazırlanıyor…',exportWord,'Word çıktısı oluşturuldu.')}><Download size={16}/> Word</button><button type="button" className="evora-btn" disabled={!!busy} onClick={()=>run('PDF hazırlanıyor…',exportPDF,'PDF çıktısı oluşturuldu.')}><Download size={16}/> PDF</button><button type="button" className="evora-btn" disabled={!!busy} onClick={()=>run('Excel hazırlanıyor…',exportExcel,'Excel çıktısı oluşturuldu.')}><Download size={16}/> Excel</button><button type="button" className="evora-btn" disabled={!!busy} onClick={printPage}><Printer size={16}/> Yazdır</button></div></footer>
          </section>
          <section className="ev45-preview-panel"><div className="ev45-panel-head"><h2>Canlı belge önizlemesi</h2><span className="ev45-ready">● Canlı · A4</span></div><div className="ev45-preview-scroll"><div ref={contentRef}>
                                    <div className="tutanak-page">
                                        <div className="tutanak-title">TUTANAK</div>

                                        <div className="tutanak-row">
                                            <div className="tutanak-label">İşveren</div>
                                            <div className="tutanak-colon">:</div>
                                            <div>{form.isveren}</div>
                                        </div>
                                        <div className="tutanak-row">
                                            <div className="tutanak-label">Taşıyıcı</div>
                                            <div className="tutanak-colon">:</div>
                                            <div>{mark(form.tasiyici, COLORS.yellow)}</div>
                                        </div>
                                        <div className="tutanak-row">
                                            <div className="tutanak-label">Müşteri(ler)</div>
                                            <div className="tutanak-colon">:</div>
                                            <div>{mark(form.musteri, COLORS.green)}</div>
                                        </div>
                                        <br />
                                        <div className="tutanak-row">
                                            <div className="tutanak-label">Taşıyan Araç/Araçlar Plaka No</div>
                                            <div className="tutanak-colon">:</div>
                                            <div>{mark(form.plaka, COLORS.red)}</div>
                                        </div>
                                        <br />
                                        <div className="tutanak-row">
                                            <div className="tutanak-label">Sevkiyat Sefer Tarihi/Tarihleri</div>
                                            <div className="tutanak-colon">:</div>
                                            <div>{mark(form.tarih, COLORS.gray)}</div>
                                        </div>
                                        <div className="tutanak-row">
                                            <div className="tutanak-label">Sevkiyat Sefer Numarası/Numaraları</div>
                                            <div className="tutanak-colon">:</div>
                                            <div>{mark(form.seferNo, COLORS.blue)}</div>
                                        </div>

                                        <div className="tutanak-text">
                                            <p>
                                                Taşıyıcı, yukarıda bilgileri yazılı sevkiyat/sevkiyatlar konusu yükün/yüklerin Müşteri'ye teslim
                                                edildiğini İşveren'e bildirmiş olmasına rağmen, teslimatı tevsik eden ve Müşteri tarafından
                                                kaşelenmiş ve imzalanmış taşıma irsaliyesini henüz İşveren'e ibraz etmemiştir. Bu nedenle İşveren,
                                                yükün/yüklerin Müşteri'ye ayıpsız, eksiksiz ve zamanında teslim edilip edilmediği hususunu kendi
                                                kayıtları üzerinden teyit edememektedir.
                                            </p>
                                            <p>
                                                Taşıyıcı, taşıma faturasına/faturalarına konu tutarın/tutarların tamamen veya kısmen kendisine
                                                ödenmiş veya ödenecek olmasının, taşıma hizmetinden ve teslimattan kaynaklanacak sorumluluklarını
                                                ortadan kaldırmadığını kabul, beyan ve taahhüt eder. Bu doğrultuda Müşteri veya 3. kişiler
                                                tarafından İşveren'den talep edilecek ya da İşveren'e rücu edilecek tutarlar bakımından,
                                                İşveren'in Taşıyıcı'ya karşı rücu, takas/mahsup ve diğer hukuki yollara başvurma hakkı saklıdır.
                                            </p>
                                        </div>

                                        <div className="tutanak-signatures">
                                            <div className="tutanak-signature">
                                                <strong>İşveren</strong>
                                                <br /><br />
                                                Odak Tedarik Zinciri ve Lojistik A.Ş.
                                                <div className="tutanak-muted">Kaşe<br />İmza<br />Tarih</div>
                                            </div>
                                            <div className="tutanak-signature">
                                                <strong>Taşıyıcı</strong>
                                                <br /><br />
                                                {mark(form.tasiyici, COLORS.yellow)}
                                                <div className="tutanak-muted">Kaşe<br />İmza<br />Tarih</div>
                                            </div>
                                        </div>
                                    </div>
                                </div></div></section>
        </div>
        {busy&&<EvoraLoading message={busy} detail="Belge işlemi tamamlanıyor."/>}
      </div>
    );
}
