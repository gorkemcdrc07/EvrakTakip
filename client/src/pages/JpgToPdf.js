// src/pages/JpgToPdf.jsx
import React, { useCallback, useMemo, useRef, useState } from "react";
import useDarkMode from "../hooks/useDarkMode";
import { EvoraLoading, evoraToast } from '../EvoraFeedback';
import EvoraConfirm from '../EvoraConfirm';
import '../evora-file-tools.css';
import { UploadCloud, Image, Trash2, ArrowUp, ArrowDown, Download } from 'lucide-react';
import { jsPDF } from "jspdf";

function readAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = reject;
        r.readAsDataURL(file);
    });
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

export default function JpgToPdf() {
    useDarkMode();
    const [confirm,setConfirm]=useState(false);
    const [operation,setOperation]=useState("");
    const inputRef = useRef(null);

    const [items, setItems] = useState([]); // { id, file, name, url, w, h }
    const [dragOver, setDragOver] = useState(false);
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState(0);
    const setToast = React.useCallback(({type,msg}) => evoraToast(type,msg), []);

    const onPick = () => inputRef.current?.click();

    const addFiles = useCallback(async (files) => {
        const arr = Array.from(files || []).filter((f) =>
            /image\/(jpeg|jpg|png)/i.test(f.type)
        );

        if (!arr.length) {
            setToast({ open: true, type: "error", msg: "Lütfen JPG/PNG görsel seç." });
            return;
        }

        setOperation("Görseller okunuyor…");
        setBusy(true);
        setProgress(0);

        try {
            const mapped = [];
            for (let i = 0; i < arr.length; i++) {
                const f = arr[i];
                const url = await readAsDataURL(f);
                const img = await loadImage(url);

                mapped.push({
                    id: `${Date.now()}_${i}_${Math.random().toString(16).slice(2)}`,
                    file: f,
                    name: f.name,
                    url,
                    w: img.naturalWidth || img.width,
                    h: img.naturalHeight || img.height,
                });

                setProgress(Math.round(((i + 1) / arr.length) * 100));
            }

            setItems((prev) => [...prev, ...mapped]);
            setToast({ open: true, type: "success", msg: "Görseller eklendi." });
        } catch (e) {
            console.error(e);
            setToast({ open: true, type: "error", msg: "Görseller okunamadı." });
        } finally {
            setBusy(false);
            setTimeout(() => setProgress(0), 350);
        }
    }, [setToast]);

    const onInputChange = async (e) => {
        await addFiles(e.target.files);
        e.target.value = "";
    };

    const onDrop = async (e) => {
        e.preventDefault();
        setDragOver(false);
        if (!busy) await addFiles(e.dataTransfer.files);
    };

    const moveItem = (idx, dir) => {
        setItems((prev) => {
            const next = [...prev];
            const to = idx + dir;
            if (to < 0 || to >= next.length) return prev;
            const [it] = next.splice(idx, 1);
            next.splice(to, 0, it);
            return next;
        });
    };

    const removeItem = (id) => setItems((prev) => prev.filter((x) => x.id !== id));
    const clearAll = () => setItems([]);

    const estInfo = useMemo(() => {
        if (!items.length) return null;
        const mb = items.reduce((s, it) => s + (it.file.size || 0), 0) / (1024 * 1024);
        return `${items.length} görsel • ~${mb.toFixed(1)} MB`;
    }, [items]);

    const makePdf = async () => {
        if (!items.length) {
            setToast({ open: true, type: "error", msg: "Önce görsel ekle." });
            return;
        }

        setOperation("PDF oluşturuluyor…");
        setBusy(true);
        setProgress(0);

        try {
            const pdf = new jsPDF({ unit: "pt", format: "a4" });
            const pageW = pdf.internal.pageSize.getWidth();
            const pageH = pdf.internal.pageSize.getHeight();

            for (let i = 0; i < items.length; i++) {
                const it = items[i];
                const img = await loadImage(it.url);

                const margin = 28;
                const maxW = pageW - margin * 2;
                const maxH = pageH - margin * 2;

                const ratio = Math.min(maxW / img.width, maxH / img.height);
                const w = img.width * ratio;
                const h = img.height * ratio;

                const x = (pageW - w) / 2;
                const y = (pageH - h) / 2;

                if (i > 0) pdf.addPage();
                const type = /png/i.test(it.file.type) ? "PNG" : "JPEG";
                pdf.addImage(it.url, type, x, y, w, h, undefined, "FAST");

                setProgress(Math.round(((i + 1) / items.length) * 100));
            }

            const fileName = `images_${new Date().toISOString().slice(0, 10)}.pdf`;
            pdf.save(fileName);

            setToast({ open: true, type: "success", msg: "PDF oluşturuldu ve indirildi." });
        } catch (e) {
            console.error(e);
            setToast({ open: true, type: "error", msg: "PDF oluşturulamadı." });
        } finally {
            setBusy(false);
            setTimeout(() => setProgress(0), 350);
        }
    };

    const totalMb = useMemo(
        () => items.reduce((sum, it) => sum + (it.file?.size || 0), 0) / (1024 * 1024),
        [items]
    );



    return <div className="evora-workspace evft-page"><header className="evft-head"><div><div className="evora-eyebrow">EVORA / DOSYA ARAÇLARI</div><h1>JPG → PDF</h1><p>Görselleri sıraya koyun, tek bir A4 PDF dosyası oluşturun.</p></div><button className="evora-btn" disabled={busy||!items.length} onClick={()=>setConfirm(true)}><Trash2/> Temizle</button></header>
    <input ref={inputRef} type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" multiple hidden disabled={busy} onChange={onInputChange}/>
    <button className={`evft-drop ${dragOver?'is-drag':''} ${items.length?'is-compact':''}`} disabled={busy} onClick={onPick} onDragOver={e=>{e.preventDefault();setDragOver(true)}} onDragLeave={()=>setDragOver(false)} onDrop={onDrop}><UploadCloud/><span><strong>Görselleri buraya bırakın</strong><small>JPG, JPEG, PNG · Birden fazla dosya seçilebilir.</small></span><span className="evft-pick">Görsel ekle</span></button>
    <div className="evft-metrics"><span><strong>{items.length}</strong> sayfa</span><span><strong>{totalMb.toFixed(2)} MB</strong> kaynak boyutu</span><small>A4 · Her görsel ayrı sayfaya, oranı korunarak yerleştirilir.</small></div>
    <section className="evft-panel evft-grow"><div className="evft-panel-head"><strong>Sayfa sırası</strong><small>Yukarı / aşağı oklarıyla düzenleyin.</small></div><div className="evft-scroll evft-image-grid">{items.map((it,i)=><article key={it.id} className="evft-image"><div className="evft-image-preview"><img src={it.url} alt={it.name}/><span>{i+1}</span></div><strong title={it.name}>{it.name}</strong><small>{it.w} × {it.h} px</small><div className="evora-actions"><button className="evora-btn" aria-label="Yukarı taşı" disabled={busy||i===0} onClick={()=>moveItem(i,-1)}><ArrowUp/></button><button className="evora-btn" aria-label="Aşağı taşı" disabled={busy||i===items.length-1} onClick={()=>moveItem(i,1)}><ArrowDown/></button><button className="evora-btn evora-btn--danger" aria-label="Görseli kaldır" disabled={busy} onClick={()=>{removeItem(it.id);evoraToast('info','Görsel listeden kaldırıldı.')}}><Trash2/></button></div></article>)}{!items.length&&<div className="evft-empty"><Image size={40}/><h2>Henüz görsel eklenmedi</h2><p>Eklediğiniz görseller burada sayfa önizlemesi olarak görünecek.</p></div>}</div><footer className="evft-footer"><small>{estInfo||'Görsel seçerek başlayın.'}</small><button className="evora-btn evora-btn--primary" disabled={busy||!items.length} onClick={makePdf}><Download/> PDF oluştur ve indir</button></footer></section>
    {busy&&<EvoraLoading message={operation} detail={`%${progress} tamamlandı`}/>}{confirm&&<EvoraConfirm title="Tüm görseller kaldırılsın mı?" message="Liste temizlenecek; orijinal görselleriniz silinmeyecek." danger confirmLabel="Temizle" onCancel={()=>setConfirm(false)} onConfirm={()=>{clearAll();setConfirm(false);evoraToast('info','Görsel listesi temizlendi.')}}/>}</div>;
}
