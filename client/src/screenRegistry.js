import { lazy } from "react";

const Anasayfa = lazy(() => import("./Anasayfa"));
const Lokasyonlar = lazy(() => import("./Lokasyonlar"));
const Projeler = lazy(() => import("./Projeler"));
const TopluEvraklar = lazy(() => import("./TopluEvraklar"));
const EvrakEkle = lazy(() => import("./EvrakEkle"));
const KargoBilgisiEkle = lazy(() => import("./KargoBilgisiEkle"));
const TumKargoBilgileri = lazy(() => import("./TumKargoBilgileri"));
const Tutanak = lazy(() => import("./Tutanak"));
const Raporlar = lazy(() => import("./Raporlar"));
const HedefKargo = lazy(() => import("./hedefKargo"));
const EvrakRaporlari = lazy(() => import("./EvrakRaporlari"));
const ExcelDonusum = lazy(() => import("./ExcelDonusum"));
const TopluTutanak = lazy(() => import("./TopluTutanak"));
const Tahakkuk = lazy(() => import("./Tahakkuk"));
const TahakkukTakip = lazy(() => import("./pages/TahakkukTakip"));
const JpgToPdf = lazy(() => import("./pages/JpgToPdf"));
const PdfSikistirma = lazy(() => import("./pages/PdfSikistirma"));
const MusteriEvraklari = lazy(() => import("./pages/musteriEvraklari"));
const TicketAdmin = lazy(() => import("./pages/TicketAdmin"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const AuditLog = lazy(() => import("./pages/AuditLog"));


export const screenRegistry = {
    "/anasayfa": { title: "Anasayfa", component: Anasayfa },
    "/lokasyonlar": { title: "Lokasyonlar", component: Lokasyonlar },
    "/projeler": { title: "Projeler", component: Projeler },
    "/toplu-evraklar": { title: "Tüm Evraklar", component: TopluEvraklar },
    "/evrak-ekle": { title: "Evrak Ekle", component: EvrakEkle },
    "/kargo-bilgisi-ekle": { title: "Kargo Bilgisi Ekle", component: KargoBilgisiEkle },
    "/tum-kargo-bilgileri": { title: "Tüm Kargo Bilgileri", component: TumKargoBilgileri },
    "/tutanak": { title: "Tutanak", component: Tutanak },
    "/raporlar": { title: "Reel Raporları", component: Raporlar },
    "/toplu-tutanak": { title: "Toplu Tutanak", component: TopluTutanak },
    "/hedef-kargo": { title: "Hedef Kargo", component: HedefKargo },
    "/evrak-raporlari": { title: "Evrak Raporları", component: EvrakRaporlari },
    "/ExcelDonusum": { title: "Excel & Word", component: ExcelDonusum },
    "/tahakkuk": { title: "Tahakkuk", component: Tahakkuk },
    "/tahakkuk-takip": { title: "Tahakkuk Takip", component: TahakkukTakip },
    "/jpg-to-pdf": { title: "JPG TO PDF", component: JpgToPdf },
    "/pdf-sikistirma": { title: "PDF Sıkıştırma", component: PdfSikistirma },
    "/musteri-evraki": { title: "Müşteri Evrakları", component: MusteriEvraklari },
    "/ticket-yonetimi": { title: "Ticket Yönetimi", component: TicketAdmin },
    "/yonetim-paneli": { title: "Yönetim Paneli", component: AdminPanel },
    "/audit-log": { title: "Aktivite / Audit Log", component: AuditLog },

};
