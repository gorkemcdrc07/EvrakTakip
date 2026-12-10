import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { History, Search, X, RefreshCw, Plus, Edit3, Trash2, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { EvoraLoading, evoraToast } from './EvoraFeedback';
import './evora-tahakkuk-history.css';

const number = n => n.toLocaleString('tr-TR');
const kindLabels = { EKLEME:'Ekleme', GUNCELLEME:'Düzenleme', SILME:'Silme' };
const kindClass = k => ({EKLEME:'add', GUNCELLEME:'edit', SILME:'delete'}[k] || 'other');

export default function TahakkukHistory({firm, rows, filtered, users, query, setQuery, type, setType, user, setUser, loading, error, reload, close, kindOf, changesOf, valueOf, fields, format, statuses}) {
    const [page, setPage] = useState(1);
    const [fit, setFit] = useState(10);
    const [size, setSize] = useState('auto');
    const [selected, setSelected] = useState(null);
    const tableArea = useRef(null);
    const panel = useRef(null);
    const closeRef = useRef(null);
    const detailRef = useRef(null);
    const closeCallback = useRef(close);
    closeCallback.current = close;
    const sizeNow = size === 'auto' ? fit : Number(size);
    const totalPages = Math.max(1, Math.ceil(filtered.length / sizeNow));
    const current = Math.min(page, totalPages);
    const pageRows = filtered.slice((current - 1) * sizeNow, current * sizeNow);
    const detail = filtered.find(r => r.id === selected);
    const detailChanges = detail ? changesOf(detail) : [];
    const counts = { EKLEME:0, GUNCELLEME:0, SILME:0 };
    rows.forEach(r => { const k = kindOf(r); if (Object.prototype.hasOwnProperty.call(counts,k)) counts[k]++; });
    useEffect(() => { setPage(1); setSelected(null); }, [query,type,user,size]);
    useLayoutEffect(() => {
        const el = tableArea.current;
        if (!el) return;
        const measure = () => { const header = el.querySelector('thead'); const row = el.querySelector('tbody tr'); const rh = row?.getBoundingClientRect().height || 54; setFit(Math.max(1,Math.floor((el.clientHeight - (header?.offsetHeight || 39) - 2) / rh))); };
        measure();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
        ro?.observe(el); window.addEventListener('resize',measure);
        return () => { ro?.disconnect(); window.removeEventListener('resize',measure); };
    }, [loading, Boolean(detail)]);
    useEffect(() => { if (tableArea.current) tableArea.current.scrollTop = 0; }, [current,query,type,user,size]);
    useEffect(() => { if (detailRef.current) detailRef.current.scrollTop = 0; }, [selected]);
    useEffect(() => {
        const previous = document.activeElement;
        closeRef.current?.focus();
        const keydown = e => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeCallback.current(); }
            if (e.key === 'Tab' && panel.current) {
                const els = [...panel.current.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]')].filter(el => el.getClientRects().length);
                if (!els.length) return;
                if (e.shiftKey && (document.activeElement === els[0] || !panel.current.contains(document.activeElement))) { e.preventDefault(); els[els.length-1].focus(); }
                else if (!e.shiftKey && (document.activeElement === els[els.length-1] || !panel.current.contains(document.activeElement))) { e.preventDefault(); els[0].focus(); }
            }
        };
        document.addEventListener('keydown',keydown,true);
        return () => { document.removeEventListener('keydown',keydown,true); if(previous?.isConnected) previous.focus(); };
    }, []);
    const refresh = async () => { try { await reload(); evoraToast('success','İşlem geçmişi güncellendi.'); } catch(e) { evoraToast('error','İşlem geçmişi yenilenemedi.'); } };
    const snapshot = r => kindOf(r) === 'SILME' ? (r.eski_veri || {}) : {...(r.eski_veri || {}), ...(r.yeni_veri || {})};
    const firmName = r => r.firma_adi || r.yeni_veri?.tedarikci_firma || r.eski_veri?.tedarikci_firma || 'Firma bilinmiyor';
    const statusLabel = v => statuses[v]?.label || valueOf(v);
    const badge = r => <span className={'ev40-kind ev40-'+kindClass(kindOf(r))}><i/>{kindLabels[kindOf(r)] || kindOf(r)}</span>;
    const metrics = [['all','Toplam işlem',rows.length,History],['EKLEME','Ekleme',counts.EKLEME,Plus],['GUNCELLEME','Düzenleme',counts.GUNCELLEME,Edit3],['SILME','Silme',counts.SILME,Trash2]];
    return <div className="ev40-overlay"><motion.section ref={panel} role="dialog" aria-modal="true" aria-labelledby="ev40-title" className="ev40-modal" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:8}} transition={{duration:.18}}>
      <header className="ev40-head"><div className="ev40-heading"><div className="ev40-head-icon"><History size={22}/></div><div><div className="evora-eyebrow">EVORA / FİNANS OPERASYONLARI</div><h2 id="ev40-title">Tahakkuk İşlem Geçmişi</h2><p>{firm?.tedarikci_firma || 'Tüm firmalar'} · Kayıt ve değişiklik takip merkezi</p></div></div><button ref={closeRef} type="button" className="evora-btn evora-btn--ghost" onClick={close} aria-label="İşlem geçmişini kapat"><X/></button></header>
      <div className="ev40-summary"><div className="ev40-metrics">{metrics.map(([key,label,n,Icon])=><button key={key} type="button" aria-pressed={type===key} className={'ev40-metric ev40-'+kindClass(key)+(type===key?' is-active':'')} onClick={()=>setType(key)}><Icon size={21}/><span>{label}<strong>{number(n)}</strong></span></button>)}</div><div className="ev40-distribution"><div><strong>İşlem dağılımı</strong><small>{number(rows.length)} kayıt</small></div><div className="ev40-track" role="img" aria-label={`Ekleme ${counts.EKLEME}, düzenleme ${counts.GUNCELLEME}, silme ${counts.SILME}`} >{Object.entries(counts).map(([k,v])=><span key={k} className={'ev40-'+kindClass(k)} style={{width:`${rows.length?v/rows.length*100:0}%`}}/>)}</div><div className="ev40-legend">{Object.entries(counts).map(([k,v])=><span key={k} className={'ev40-'+kindClass(k)}><i/>{kindLabels[k]} %{rows.length?Math.round(v/rows.length*100):0}</span>)}</div></div></div>
      <div className="ev40-filters"><label className="ev40-search"><Search size={17}/><input className="evora-field" aria-label="İşlem geçmişinde ara" placeholder="Firma, kullanıcı, açıklama veya değişiklik ara…" value={query} onChange={e=>setQuery(e.target.value)}/></label><select className="evora-field" aria-label="İşlem türü" value={type} onChange={e=>setType(e.target.value)}><option value="all">Tüm işlemler</option><option value="EKLEME">Eklemeler</option><option value="GUNCELLEME">Düzenlemeler</option><option value="SILME">Silmeler</option></select><select className="evora-field" aria-label="Kullanıcı" value={user} onChange={e=>setUser(e.target.value)}><option value="all">Tüm kullanıcılar</option>{users.map(u=><option key={u} value={u}>{u}</option>)}</select>{(query||type!=='all'||user!=='all')&&<button type="button" className="evora-btn" onClick={()=>{setQuery('');setType('all');setUser('all');}}>Temizle</button>}<button type="button" className="evora-btn" disabled={loading} onClick={refresh}><RefreshCw/> Yenile</button></div>
      <div className="ev40-work"><div className="ev40-table-area" ref={tableArea} aria-busy={loading}>{loading?<EvoraLoading blocking={false} message="İşlem geçmişi yükleniyor…"/>:error?<div className="ev40-empty ev40-error" role="alert">{error}</div>:<><table className="ev40-table"><colgroup><col style={{width:'16%'}}/><col style={{width:'12%'}}/><col style={{width:'20%'}}/><col style={{width:'20%'}}/><col style={{width:'23%'}}/><col style={{width:'9%'}}/></colgroup><thead><tr><th>Tarih / saat</th><th>İşlem</th><th>Firma</th><th>Kullanıcı</th><th>Açıklama</th><th>Detay</th></tr></thead><tbody>{pageRows.map(r=><tr key={r.id} className={selected===r.id?'is-selected':''}><td title={format(r.islem_tarihi,true)}>{format(r.islem_tarihi,true)}</td><td>{badge(r)}</td><td className="ev40-firm" title={firmName(r)}>{firmName(r)}</td><td title={r.kullanici_adi || 'Belirtilmemiş'}>{r.kullanici_adi || 'Belirtilmemiş'}</td><td title={valueOf(snapshot(r).aciklama)}>{valueOf(snapshot(r).aciklama)}</td><td><button type="button" className="evora-btn evora-btn--ghost ev40-eye" aria-label={`${firmName(r)} işlem detayları`} aria-pressed={selected===r.id} onClick={()=>setSelected(old=>old===r.id?null:r.id)}><Eye size={16}/></button></td></tr>)}</tbody></table>{!filtered.length&&<div className="ev40-empty">Arama veya filtreye uygun işlem bulunamadı.</div>}</>}</div>
      {detail&&!loading&&!error&&<aside className="ev40-detail" aria-label="Seçili işlem detayları"><div className="ev40-detail-head"><div><small>İŞLEM DETAYI</small><h3>{firmName(detail)}</h3></div><button type="button" className="evora-btn evora-btn--ghost" aria-label="Detayı kapat" onClick={()=>setSelected(null)}><X/></button></div><div className="ev40-detail-body" ref={detailRef}><div className="ev40-detail-meta">{badge(detail)}<span>{format(detail.islem_tarihi,true)}</span></div><dl><dt>Kullanıcı</dt><dd>{detail.kullanici_adi || 'Belirtilmemiş'}</dd><dt>Ödeme günü</dt><dd>{format(snapshot(detail).odeme_gunu)}</dd><dt>Durum</dt><dd>{statusLabel(snapshot(detail).durum)}</dd><dt>Tahakkuk tarihi</dt><dd>{format(snapshot(detail).tarih)}</dd></dl><div className="ev40-note"><small>Kullanıcı açıklaması</small><p>{valueOf(snapshot(detail).aciklama)}</p>{detail.aciklama&&<><small>İşlem notu</small><p>{valueOf(detail.aciklama)}</p></>}</div><h4>{kindOf(detail)==='EKLEME'?'Oluşturulan kaydın tüm alanları':kindOf(detail)==='SILME'?'Silinmeden önceki kayıt':'Değişen alanlar: önce / sonra'}</h4><div className="ev40-changes">{detailChanges.length?detailChanges.map(({field,old,next})=><div className="ev40-change" key={field}><strong>{fields[field]||field}</strong><div><span><small>Eski değer</small><p>{valueOf(old)}</p></span><span><small>Yeni değer</small><p>{valueOf(next)}</p></span></div></div>):<p>Alan detayı kayıtlı değil.</p>}</div><p className="ev40-audit">İşlem ID: {detail.id} · Tahakkuk ID: {detail.tahakkuk_id||'—'}<br/>{detail.kullanici_id?`Oturum kimliği kaydı: ${detail.kullanici_id} (ayrıca doğrulanmalı)`:'Doğrulanmış oturum kimliği kaydedilmemiş'}</p></div></aside>}
      </div>
      <footer className="ev40-footer"><span>{filtered.length?number((current-1)*sizeNow+1):0}–{number(Math.min(current*sizeNow,filtered.length))} / {number(filtered.length)} işlem</span><div><button type="button" className="evora-btn" aria-label="Önceki sayfa" disabled={current<=1||loading} onClick={()=>{setPage(current-1);setSelected(null);}}><ChevronLeft/></button><strong>{current} / {totalPages}</strong><button type="button" className="evora-btn" aria-label="Sonraki sayfa" disabled={current>=totalPages||loading} onClick={()=>{setPage(current+1);setSelected(null);}}><ChevronRight/></button></div><label>Satır <select className="evora-field" value={size} onChange={e=>setSize(e.target.value)}><option value="auto">Otomatik ({fit})</option><option value="25">25</option><option value="50">50</option><option value="100">100</option></select></label></footer><p className="ev40-disclaimer">Kullanıcı isimleri kayıt verisinden gelir; doğrulanmış oturum kimliği yerine geçmez.</p>
    </motion.section></div>;
}
