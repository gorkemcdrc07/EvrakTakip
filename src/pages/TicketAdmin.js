import React, { useEffect, useMemo, useRef, useState } from "react";
import { EvoraLoading, evoraToast } from "../EvoraFeedback";
import "../evora-management.css";
import useEvoraFitRows from "../hooks/useEvoraFitRows";
import { Inbox, Send, PlayCircle, RefreshCw, Search, ShieldCheck } from "lucide-react";
import Layout from "../components/Layout";
import DemoModeBanner from "../components/DemoModeBanner";
import useDarkMode from "../hooks/useDarkMode";
import { fetchAdminTickets, updateTicketAdmin, fetchTicketMessages, sendTicketMessage, markTicketSeen, startTicketWork } from "../services/ticketService";
import { formatTicketDate, isTicketAdmin, TICKET_STATUSES } from "../utils/ticketUtils";
import { supabase } from "../supabaseClient";

export default function TicketAdmin() {
    useDarkMode();
    const admin = isTicketAdmin();
    const [rows, setRows] = useState([]);
    const [selected, setSelected] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [q, setQ] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [adminNote, setAdminNote] = useState("");
    const [messages, setMessages] = useState([]);
    const [chatText, setChatText] = useState("");
    const [chatSending, setChatSending] = useState(false);
    const [chatLoading, setChatLoading] = useState(false);
    const selectedRef = useRef(null);
    const [page, setPage] = useState(1);
    const [tableRef,pageSize]=useEvoraFitRows(56,10);

    const load = async (background = false) => {
        if (!admin) return;
        if(!background) setLoading(true);
        try {
            const data = await fetchAdminTickets();
            setRows(data);
            setSelected((current) => current ? data.find((item) => item.id === current.id) || null : null);
        } catch (error) {
            evoraToast("error", error.message || "Ticket listesi alınamadı.");
        } finally {
            if(!background) setLoading(false);
        }
    };

    useEffect(() => {
        if (!admin) return undefined;
        load();
        const channel = supabase
            .channel("ticket-admin-page")
            .on("postgres_changes", { event: "*", schema: "public", table: "support_tickets" }, () => load(true))
            .subscribe();
        const localHandler = () => load(true);
        window.addEventListener("ticket:changed", localHandler);
        return () => {
            window.removeEventListener("ticket:changed", localHandler);
            supabase.removeChannel(channel);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [admin]);

    useEffect(() => {
        if (!admin || !selected?.id) return undefined;
        const channel = supabase.channel(`ticket-admin-chat-${selected.id}`)
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "support_ticket_messages", filter: `ticket_id=eq.${selected.id}` }, (payload) => {
                if(selectedRef.current === payload.new.ticket_id) setMessages((old) => old.some((m) => m.id === payload.new.id) ? old : [...old, payload.new]);
            }).subscribe();
        return () => { supabase.removeChannel(channel); };
    }, [admin, selected?.id]);


    const filtered = useMemo(() => {
        const needle = q.trim().toLocaleLowerCase("tr-TR");
        return rows.filter((row) => {
            const matchesStatus = statusFilter === "all" || row.status === statusFilter;
            const haystack = `${row.ticket_no} ${row.title} ${row.description} ${row.created_by_name} ${row.created_by_username}`.toLocaleLowerCase("tr-TR");
            return matchesStatus && (!needle || haystack.includes(needle));
        });
    }, [rows, q, statusFilter]);

    const openTicket = async (ticket) => {
        selectedRef.current = ticket.id;
        setSelected(ticket);
        setMessages([]); setChatText(""); setChatLoading(true);
        setAdminNote(ticket.admin_note || "");
        try {
            const nextMessages = await fetchTicketMessages(ticket.id);
            if (selectedRef.current !== ticket.id) return;
            setMessages(old => [...nextMessages, ...old.filter(m => !nextMessages.some(n=>n.id===m.id))]);
            if (!ticket.seen_at) {
                const updated = await markTicketSeen(ticket);
                setRows((old) => old.map((item) => item.id === updated.id ? updated : item));
                setSelected(current => current?.id === updated.id ? updated : current);
            }
        } catch (error) { evoraToast("error", error.message || "Ticket ayrıntıları alınamadı."); } finally { if(selectedRef.current===ticket.id) setChatLoading(false); }
    };

    const changeStatus = async (ticket, status, showSaving = true) => {
        if (showSaving) setSaving(true);
        try {
            const updated = await updateTicketAdmin(ticket.id, { status, ...(status === "resolved" ? { resolved_at: ticket.resolved_at || new Date().toISOString() } : {}) });
            setRows((old) => old.map((item) => item.id === updated.id ? updated : item));
            setSelected((current) => current?.id === updated.id ? updated : current);
            evoraToast("success", "Ticket durumu güncellendi.");
        } catch(error) { evoraToast("error", error.message || "Durum güncellenemedi."); } finally {
            if (showSaving) setSaving(false);
        }
    };

    const takeTicket = async () => {
        if (!selected) return;
        setSaving(true);
        try {
            const updated = await startTicketWork(selected);
            setRows((old) => old.map((item) => item.id === updated.id ? updated : item));
            setSelected(current=>current?.id===updated.id?updated:current);
            evoraToast("success", "Ticket işleme alındı.");
        } catch(error) { evoraToast("error",error.message || "Ticket işleme alınamadı."); } finally { setSaving(false); }
    };

    const sendAdminMessage = async (event) => {
        event?.preventDefault();
        if (!selected || !chatText.trim() || chatSending) return;
        setChatSending(true);
        try {
            const sent = await sendTicketMessage(selected, chatText, "admin");
            if (sent) setMessages((old) => old.some((m) => m.id === sent.id) ? old : [...old, sent]);
            setChatText("");
            evoraToast("success", "Mesaj gönderildi.");
        } catch(error) { evoraToast("error",error.message || "Mesaj gönderilemedi."); } finally { setChatSending(false); }
    };

    const saveNote = async () => {
        if (!selected) return;
        setSaving(true);
        try {
            const updated = await updateTicketAdmin(selected.id, { admin_note: adminNote.trim() || null });
            setRows((old) => old.map((item) => item.id === updated.id ? updated : item));
            setSelected(current=>current?.id===updated.id?updated:current);
            evoraToast("success", "Çözüm notu kaydedildi.");
        } catch(error) { evoraToast("error",error.message || "Not kaydedilemedi."); } finally {
            setSaving(false);
        }
    };

    if (!admin) {
        return <Layout><div className="grid min-h-[70vh] place-items-center bg-slate-50 p-6 dark:bg-[#0b1220]"><div className="max-w-md rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-sm dark:border-rose-500/20 dark:bg-[#111927]"><ShieldCheck size={34} className="mx-auto text-rose-500" /><h1 className="mt-4 text-xl font-black text-slate-900 dark:text-white">Bu alan sadece admin içindir</h1><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Ticket yönetim ekranına erişim yetkiniz bulunmuyor.</p></div></div></Layout>;
    }

    return <div className="evm-page evm-ticket"><DemoModeBanner/>
      <header className="evm-head"><div><small>EVORA / DESTEK</small><h1>Ticket Yönetimi</h1><p>Destek taleplerini, mesajları ve çözüm süreçlerini yönetin.</p></div><button className="evm-btn" disabled={loading || saving} onClick={async()=>{await load();}}><RefreshCw size={16}/> Yenile</button></header>
      <div className="evm-metrics">{[["all","Tüm talepler",rows.length],...Object.entries(TICKET_STATUSES).map(([k,v])=>[k,v.label,rows.filter(r=>r.status===k).length])].map(([k,l,n])=><button key={k} aria-pressed={statusFilter===k} onClick={()=>{setStatusFilter(k);setPage(1)}} className={statusFilter===k?"evm-metric active":"evm-metric"}><small>{l}</small><strong>{n}</strong></button>)}</div>
      <div className="evm-distribution" aria-label="Ticket durum dağılımı">{Object.entries(TICKET_STATUSES).map(([k,v],i)=><i key={k} title={v.label} style={{width:`${rows.length?rows.filter(r=>r.status===k).length/rows.length*100:0}%`,background:["#38bdf8","#f59e0b","#8b5cf6","#10b981","#64748b"][i]}}/>)}</div>
      <div className="evm-split evm-ticket-split"><section className="evm-panel evm-list"><div className="evm-toolbar"><Search size={16}/><input aria-label="Ticket ara" placeholder="Ticket no, başlık, kullanıcı ara…" value={q} onChange={e=>{setQ(e.target.value);setPage(1)}}/></div><div className="evm-table-scroll" ref={tableRef}><table className="evm-table"><thead><tr><th>Talep</th><th>Durum</th><th>Tarih</th></tr></thead><tbody>{filtered.slice((Math.min(page,Math.max(1,Math.ceil(filtered.length/pageSize)))-1)*pageSize,Math.min(page,Math.max(1,Math.ceil(filtered.length/pageSize)))*pageSize).map(r=><tr key={r.id} className={selected?.id===r.id?"active":""}><td><button className="evm-link" disabled={saving||chatSending} onClick={()=>openTicket(r)}><strong>{r.title}</strong><small>{r.ticket_no} · {r.created_by_name}</small></button></td><td><span className={'evm-status '+(TICKET_STATUSES[r.status]?.badge||'')}>{TICKET_STATUSES[r.status]?.label||r.status}</span><small className="evm-sub">{r.priority}</small></td><td>{formatTicketDate(r.created_at,false)}</td></tr>)}</tbody></table>{!filtered.length&&!loading&&<p className="evm-empty">Talep bulunamadı.</p>}</div><div className="evm-pagination"><small>{filtered.length} talep</small><div><button className="evm-btn" disabled={Math.min(page,Math.max(1,Math.ceil(filtered.length/pageSize)))<=1} onClick={()=>setPage(Math.max(1,Math.min(page,Math.max(1,Math.ceil(filtered.length/pageSize)))-1))}>‹</button><span>{Math.min(page,Math.max(1,Math.ceil(filtered.length/pageSize)))} / {Math.max(1,Math.ceil(filtered.length/pageSize))}</span><button className="evm-btn" disabled={page>=Math.ceil(filtered.length/pageSize)} onClick={()=>setPage(p=>p+1)}>›</button></div></div></section>
      <section className="evm-panel evm-detail">{selected?<><div className="evm-detail-head"><div><small>{selected.ticket_no} · {selected.category} · {selected.priority}</small><h2>{selected.title}</h2><p>{selected.created_by_name} (@{selected.created_by_username}) · {formatTicketDate(selected.created_at)}</p></div><select aria-label="Ticket durumu" value={selected.status} onChange={e=>changeStatus(selected,e.target.value)} disabled={saving}>{Object.entries(TICKET_STATUSES).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></div><div className="evm-detail-scroll"><div className="evm-section"><h3>Açıklama</h3><p className="evm-pre">{selected.description}</p><small>{selected.screen_title||"—"} · {selected.screen_path||"—"}</small>{selected.screenshot_urls?.length>0&&<div className="evm-attachments">{selected.screenshot_urls.map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Ekran görüntüsü ${i+1}`}/></a>)}</div>}</div><div className="evm-section"><div className="evm-line"><h3>İşlem akışı</h3>{!selected.started_at&&<button className="evm-btn primary" disabled={saving} onClick={takeTicket}><PlayCircle size={15}/> İşleme al</button>}</div><div className="evm-timeline">{[["Oluşturuldu",selected.created_at],["Görüldü",selected.seen_at],["İşleme alındı",selected.started_at],["Çözüldü",selected.resolved_at]].map(([label,d])=><div key={label}><span className={d?"done":""}>●</span><strong>{label}</strong><small>{d?formatTicketDate(d):"Bekleniyor"}</small></div>)}</div><small>Son güncelleme: {formatTicketDate(selected.updated_at)} · {selected.assigned_admin||"—"}</small></div><div className="evm-section"><h3>Canlı görüşme</h3><div className="evm-chat">{chatLoading?<EvoraLoading blocking={false} message="Mesajlar yükleniyor…"/>:messages.length?messages.map(m=><div key={m.id} className={m.sender_role==="admin"?"evm-bubble mine":"evm-bubble"}><small>{m.sender_role==="admin"?"Siz":m.sender_name||selected.created_by_name} · {formatTicketDate(m.created_at)}</small><p>{m.message}</p></div>):<p className="evm-empty">Henüz mesaj yok.</p>}</div><form className="evm-compose" onSubmit={sendAdminMessage}><textarea aria-label="Mesaj" value={chatText} onChange={e=>setChatText(e.target.value.slice(0,3000))} rows={2} placeholder="Kullanıcıya mesaj yaz…" onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendAdminMessage();}}}/><button className="evm-btn primary" disabled={chatSending||chatLoading||!chatText.trim()}><Send size={16}/> Gönder</button></form></div><div className="evm-section"><h3>Çözüm / Sabit not</h3><textarea aria-label="Çözüm notu" rows={3} value={adminNote} onChange={e=>setAdminNote(e.target.value)}/><button className="evm-btn primary" disabled={saving} onClick={saveNote}>Notu kaydet</button></div></div></>:<div className="evm-empty evm-center"><Inbox size={34}/><h2>Bir destek talebi seçin</h2><p>Mesajlar ve işlem detayları burada açılır.</p></div>}</section></div>
      {(loading||saving||chatSending)&&<EvoraLoading message={saving?"Ticket güncelleniyor…":chatSending?"Mesaj gönderiliyor…":"Ticket listesi yükleniyor…"}/>}
    </div>;
}
