import React, { useEffect, useMemo, useRef, useState } from "react";
import useDarkMode from "../hooks/useDarkMode";
import { EvoraLoading, evoraToast } from '../EvoraFeedback';
import EvoraConfirm from '../EvoraConfirm';
import '../evora-file-tools.css';
import { UploadCloud, FileText, Trash2, Download } from 'lucide-react';

function humanMB(bytes) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function PdfSikistirma() {
    useDarkMode();
    const [confirm,setConfirm]=useState(false);
    const inputRef = useRef(null);

    const [file, setFile] = useState(null);
    const [quality, setQuality] = useState(60); // 10..95
    const [busy, setBusy] = useState(false);
    const setToast = React.useCallback(({type,msg}) => evoraToast(type,msg), []);
    const [progress, setProgress] = useState(0);

    const [resultBytes, setResultBytes] = useState(null);
    const [resultBlob, setResultBlob] = useState(null);
    const [resultUrl, setResultUrl] = useState("");
    const [dragOver, setDragOver] = useState(false);
    const [engineStatus, setEngineStatus] = useState("unknown");

    const meta = useMemo(() => {
        if (!file) return null;
        return `${file.name} • ${humanMB(file.size)}`;
    }, [file]);

    const savingInfo = useMemo(() => {
        if (!file || resultBytes == null) return null;
        const diff = file.size - resultBytes;
        const pct = file.size > 0 ? Math.round((diff / file.size) * 100) : 0;
        return { diff, pct };
    }, [file, resultBytes]);

    const pick = () => inputRef.current?.click();

    const onFile = (f) => {
        if (!f) return;
        if (f.type !== "application/pdf" && !(f.type === "" && /\.pdf$/i.test(f.name))) {
            setToast({ open: true, type: "error", msg: "Lütfen PDF dosyası seç." });
            return;
        }
        if (resultUrl) URL.revokeObjectURL(resultUrl);
        setFile(f);
        setResultBytes(null);
        setResultBlob(null);
        setResultUrl("");
        setProgress(0);
        evoraToast("success", "PDF dosyası seçildi.");
    };

    const onChange = (e) => {
        onFile(e.target.files?.[0]);
        e.target.value = "";
    };

    const clear = () => {
        if (resultUrl) URL.revokeObjectURL(resultUrl);
        setFile(null);
        setResultBytes(null);
        setResultBlob(null);
        setResultUrl("");
        setQuality(60);
        setProgress(0);
    };

    const onDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        if (busy) return;
        onFile(e.dataTransfer.files?.[0]);
    };

    const downloadResult = () => {
        if (!resultBlob) return;
        const url = resultUrl || URL.createObjectURL(resultBlob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `compressed_${file?.name || "document.pdf"}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        evoraToast("success", "PDF indirme işlemi başlatıldı.");
    };

    // Gerçek sıkıştırma: backend Ghostscript
    const compress = async () => {
        if (!file) {
            setToast({ open: true, type: "error", msg: "Önce bir PDF dosyası yükleyin." });
            return;
        }

        if (resultUrl) URL.revokeObjectURL(resultUrl);
        setResultBlob(null);
        setResultBytes(null);
        setResultUrl("");
        setBusy(true);
        setProgress(8);

        try {
            const form = new FormData();
            form.append("file", file);
            form.append("quality", String(quality));

            setProgress(22);

            const configuredPdfApi = process.env.REACT_APP_PDF_API_URL?.replace(/\/$/, "");
            const configuredMainApi = process.env.REACT_APP_API_BASE_URL?.replace(/\/$/, "");
            const apiBase = configuredPdfApi
                ? (configuredPdfApi.endsWith("/api") ? configuredPdfApi : `${configuredPdfApi}/api`)
                : configuredMainApi
                    ? configuredMainApi
                    : window.location.hostname === "localhost"
                        ? "http://localhost:5000/api"
                        : `${window.location.origin}/api`;

            const resp = await fetch(`${apiBase}/pdf/compress`, {
                method: "POST",
                body: form,
            });

            setProgress(58);

            if (!resp.ok) {
                const err = await resp.json().catch(() => null);
                if (err?.code === "GHOSTSCRIPT_NOT_FOUND") setEngineStatus("missing");
                throw new Error(err?.message || `Sıkıştırma servisi hata verdi (${resp.status}).`);
            }

            setEngineStatus("ready");
            const blob = await resp.blob();
            setProgress(86);

            const url = URL.createObjectURL(blob);
            setResultBlob(blob);
            setResultUrl(url);
            setResultBytes(blob.size);

            setProgress(100);

            const diff = file.size - blob.size;
            const pct = file.size > 0 ? Math.round((diff / file.size) * 100) : 0;

            setToast({
                open: true,
                type: diff > 0 ? "success" : "info",
                msg: diff > 0
                    ? `PDF küçültüldü: ${humanMB(file.size)} → ${humanMB(blob.size)} • %${pct} kazanç`
                    : "Bu PDF zaten sıkıştırılmış görünüyor; daha küçük bir çıktı üretilemedi.",
            });
        } catch (e) {
            console.error(e);
            const offline =
                /Failed to fetch|NetworkError|Load failed/i.test(String(e?.message || ""));
            setToast({
                open: true,
                type: "error",
                msg: offline
                    ? "PDF sıkıştırma API’sine ulaşılamadı. Canlı ortamda REACT_APP_API_BASE_URL, local ortamda backend servisini kontrol edin."
                    : (e?.message || "Sıkıştırma işlemi başarısız oldu."),
            });
        } finally {
            setBusy(false);
        }
    };



    const presets = [
        { label: "Maksimum Küçült", value: 35, note: "Dosya boyutu öncelikli", dpi: "≈ 92 DPI" },
        { label: "Dengeli", value: 60, note: "Önerilen ayar", dpi: "≈ 128 DPI" },
        { label: "Kalite Öncelikli", value: 85, note: "Görüntü kalitesini daha çok korur", dpi: "≈ 168 DPI" },
    ];

    const activePreset =
        quality <= 42 ? presets[0] :
        quality <= 72 ? presets[1] :
        presets[2];

    useEffect(()=>()=>{if(resultUrl) URL.revokeObjectURL(resultUrl);},[resultUrl]);

    return <div className="evora-workspace evft-page"><header className="evft-head"><div><div className="evora-eyebrow">EVORA / DOSYA ARAÇLARI</div><h1>PDF Sıkıştırma</h1><p>PDF boyutunu azaltın, kaliteyi seçin ve sonucu karşılaştırın.</p></div><button className="evora-btn" disabled={busy||!file} onClick={()=>setConfirm(true)}><Trash2/> Temizle</button></header>
    <input ref={inputRef} type="file" accept="application/pdf,.pdf" hidden disabled={busy} onChange={onChange}/><button className={`evft-drop ${dragOver?'is-drag':''} ${file?'is-compact':''}`} disabled={busy} onClick={pick} onDragOver={e=>{e.preventDefault();setDragOver(true)}} onDragLeave={()=>setDragOver(false)} onDrop={onDrop}><UploadCloud/><span><strong>{file?file.name:'PDF dosyanızı buraya bırakın'}</strong><small>{meta||'Tek PDF dosyası seçin.'}</small></span><span className="evft-pick">{file?'Değiştir':'Dosya seç'}</span></button>
    <div className="evft-split evft-compress evft-grow"><section className="evft-panel"><div className="evft-panel-head"><strong>Sıkıştırma ayarları</strong><small>Ghostscript</small></div><div className="evft-scroll evft-pad"><div className="evft-presets">{presets.map(p=><button key={p.value} className={`evft-preset ${activePreset.value===p.value?'is-active':''}`} disabled={busy} onClick={()=>setQuality(p.value)}><strong>{p.label}</strong><small>{p.note} · {p.dpi}</small></button>)}</div><label className="evft-range">Kalite ayarı <strong>{quality}%</strong><input type="range" min="10" max="95" value={quality} disabled={busy} onChange={e=>setQuality(Number(e.target.value))}/></label><p className="evora-note">Düşük kalite daha küçük dosya üretebilir. Sonuç PDF içeriğine göre değişir.</p>{engineStatus==='missing'&&<p className="evora-error-note">Sunucuda Ghostscript bulunamadı. Sıkıştırma servisini kontrol edin.</p>}</div><footer className="evft-footer"><small>{file?'Dosya hazır':'Önce PDF seçin'}</small><button className="evora-btn evora-btn--primary" disabled={busy||!file} onClick={compress}>PDF sıkıştır</button></footer></section>
    <section className="evft-panel"><div className="evft-panel-head"><strong>Boyut karşılaştırması</strong><small>{resultBytes!=null?'Sonuç hazır':'Sonuç bekleniyor'}</small></div><div className="evft-scroll evft-pad">{file&&resultBytes!=null?<><div className="evft-result"><span>Orijinal<strong>{humanMB(file.size)}</strong></span><span>Çıktı<strong>{humanMB(resultBytes)}</strong></span><span>Değişim<strong style={{color:savingInfo?.diff>0?'var(--ev-ok)':'var(--ev-warn)'}}>{savingInfo?.diff>0?`%${savingInfo.pct} azalma`:savingInfo?.diff<0?`%${Math.abs(savingInfo.pct)} artış`:'Değişmedi'}</strong></span></div><div className="evft-bars">{[['Orijinal',file.size],['Çıktı',resultBytes]].map(([label,n])=><div key={label}><small>{label} · {humanMB(n)}</small><div><i style={{width:`${n/Math.max(file.size,resultBytes,1)*100}%`}}/></div></div>)}</div><p className="evora-note">{savingInfo?.diff>0?'Sıkıştırılmış PDF hazır.':'Daha küçük bir çıktı elde edilmedi. Orijinal dosyayı saklamanız önerilir.'}</p></>:<div className="evft-empty"><FileText size={40}/><h2>PDF sonucu burada görünecek</h2><p>Dosya seçip sıkıştırmayı başlatın.</p></div>}</div><footer className="evft-footer"><small>Orijinal dosya değişmez.</small><button className="evora-btn evora-btn--primary" disabled={busy||!resultBlob} onClick={downloadResult}><Download/> PDF indir</button></footer></section></div>
    {busy&&<EvoraLoading message="PDF sıkıştırılıyor…" detail={`İşlem aşaması: %${progress} (yaklaşık)`}/>}{confirm&&<EvoraConfirm title="Dosya temizlensin mi?" message="Seçilen PDF ve oluşturulan sonuç çalışma alanından kaldırılacak." danger confirmLabel="Temizle" onCancel={()=>setConfirm(false)} onConfirm={()=>{clear();setConfirm(false);evoraToast('info','Çalışma alanı temizlendi.')}}/>}</div>;
}
