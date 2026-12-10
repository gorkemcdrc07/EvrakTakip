import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import useTabStore from "../stores/tabStore";
import { screenRegistry } from "../screenRegistry";
import { usePermissions } from "../permissions/PermissionContext";
import { LayoutDashboard, FilePlus2, Files, MapPinned, FolderKanban, ChartNoAxesCombined, Truck, ClipboardCheck, FileSpreadsheet, ImageDown, FileArchive, ReceiptText, ChevronDown, Sparkles, ShieldCheck, UserCog, ListTodo, CalendarClock, History, FileClock, CalendarCheck2, Menu, X } from "lucide-react";

const groups = [
    { label: "Genel Bakış", items: [["/anasayfa", "Genel Bakış", LayoutDashboard]] },
    { label: "Evrak ve Operasyon", items: [["/evrak-ekle", "Evrak Ekle", FilePlus2], ["/toplu-evraklar", "Tüm Evraklar", Files], ["/tahakkuk", "Tahakkuk", ReceiptText], ["/tahakkuk-takip", "Tahakkuk Takip", CalendarCheck2], ["/lokasyonlar", "Lokasyonlar", MapPinned], ["/projeler", "Projeler", FolderKanban]] },
    { label: "Kargo", items: [["/kargo-bilgisi-ekle", "Kargo Bilgisi Ekle", Truck], ["/tum-kargo-bilgileri", "Tüm Kargolar", ClipboardCheck], ["/hedef-kargo", "Hedef Kargo", Sparkles]] },
    { label: "Raporlar", items: [["/evrak-raporlari", "Evrak Raporları", ChartNoAxesCombined], ["/raporlar", "Reel Raporları", ChartNoAxesCombined], ["/toplu-tutanak", "Toplu Tutanak", FileArchive], ["/tutanak", "Tutanak", ReceiptText]] },
    { label: "Araçlar", items: [["/ExcelDonusum", "Excel & Word", FileSpreadsheet], ["/jpg-to-pdf", "JPG → PDF", ImageDown], ["/pdf-sikistirma", "PDF Sıkıştırma", FileArchive], ["/musteri-evraki", "Müşteri Evrakları", Files]] },
    { label: "Yönetim", items: [["/gorev-merkezi", "İş / Görev Merkezi", ListTodo], ["/operasyon-takvimi", "Operasyon Takvimi", CalendarClock], ["/ticket-yonetimi", "Ticket Yönetimi", ShieldCheck], ["/yonetim-paneli", "Yönetim Paneli", UserCog], ["/audit-log", "Aktivite / Audit Log", History], ["/rapor-merkezi", "Otomatik Rapor Merkezi", FileClock]] },
];

export default function EtsTopNavigation() {
    const navigate = useNavigate();
    const openTab = useTabStore(s => s.openTab);
    const tabs = useTabStore(s => s.tabs);
    const activeTabId = useTabStore(s => s.activeTabId);
    const { canAccessScreen } = usePermissions();
    const [openGroup, setOpenGroup] = useState(null);
    const [mobileOpen, setMobileOpen] = useState(false);
    const root = useRef(null);
    const activePath = tabs.find(t => t.id === activeTabId)?.path;
    const visible = groups.map(g => ({ ...g, items: g.items.filter(([path]) => canAccessScreen(path)) })).filter(g => g.items.length);
    useEffect(() => {
        const outside = e => { if (!root.current?.contains(e.target)) { setOpenGroup(null); setMobileOpen(false); } };
        const escape = e => { if (e.key === "Escape") { setOpenGroup(null); setMobileOpen(false); } };
        document.addEventListener("pointerdown", outside);
        document.addEventListener("keydown", escape);
        return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
    }, []);
    useEffect(() => { setOpenGroup(null); setMobileOpen(false); }, [activePath]);
    const go = (path) => {
        if (!canAccessScreen(path) || !screenRegistry[path]) return;
        openTab({ path, title: screenRegistry[path].title });
        navigate(`/app${path}`);
        setOpenGroup(null); setMobileOpen(false);
    };
    return <div className="ets-v1-nav" ref={root}>
        <button type="button" className="ets-v1-brand" onClick={() => go(canAccessScreen("/anasayfa") ? "/anasayfa" : visible[0]?.items[0]?.[0])} aria-label="ETS ana ekran">
            <span className="ets-v1-brand-mark"><img src="/ets-logo.webp" alt="" /></span>
            <span><strong>ETS</strong><small>EVRAK TAKİP SİSTEMİ</small></span>
        </button>
        <button type="button" className="ets-v1-mobile-toggle" onClick={() => setMobileOpen(v => !v)} aria-expanded={mobileOpen} aria-controls="ets-v1-navigation">{mobileOpen ? <X size={18}/> : <Menu size={18}/>} Menü</button>
        <nav id="ets-v1-navigation" className={`ets-v1-nav-links ${mobileOpen ? "is-expanded" : ""}`} aria-label="Ana menü">
            {visible.map(group => {
                const single = group.items.length === 1;
                const Icon = group.items[0][2];
                const active = group.items.some(([path]) => path === activePath);
                return <div className="ets-v1-nav-group" key={group.label}>
                    <button type="button" className={`ets-v1-nav-button ${active ? "is-active" : ""}`} onClick={() => single ? go(group.items[0][0]) : setOpenGroup(v => v === group.label ? null : group.label)} aria-expanded={single ? undefined : openGroup === group.label} aria-current={single && active ? "page" : undefined}><Icon size={17}/><span>{single ? group.items[0][1] : group.label}</span>{!single && <ChevronDown size={13}/>}</button>
                    {!single && openGroup === group.label && <div className="ets-v1-dropdown"><div className="ets-v1-dropdown-label">{group.label}</div>{group.items.map(([path, title, ItemIcon]) => <button type="button" key={path} onClick={() => go(path)} className={activePath === path ? "is-active" : ""} aria-current={activePath === path ? "page" : undefined}><ItemIcon size={17}/><span>{title}</span></button>)}</div>}
                </div>;
            })}
        </nav>
        <span className="ets-v1-workspace"><span/> Operasyon merkezi</span>
    </div>;
}
