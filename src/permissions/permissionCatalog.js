export const ACTION_DEFINITIONS = [
    { key: "create", label: "Yeni / Ekle", short: "Ekle" },
    { key: "save", label: "Kaydet", short: "Kaydet" },
    { key: "edit", label: "Düzenle", short: "Düzenle" },
    { key: "delete", label: "Sil", short: "Sil" },
    { key: "status", label: "Durum Değiştir", short: "Durum" },
    { key: "bulk", label: "Toplu İşlem", short: "Toplu" },
    { key: "upload", label: "Dosya Yükle", short: "Yükle" },
    { key: "export", label: "Excel / PDF / İndir", short: "Dışa Aktar" },
];

export const SCREEN_GROUPS = [
    {
        label: "Genel",
        screens: [
            { path: "/anasayfa", title: "Genel Bakış" },
        ],
    },
    {
        label: "Operasyon",
        screens: [
            { path: "/evrak-ekle", title: "Evrak Ekle" },
            { path: "/toplu-evraklar", title: "Tüm Evraklar" },
            { path: "/tahakkuk", title: "Tahakkuk" },
            { path: "/tahakkuk-takip", title: "Tahakkuk Takip" },
            { path: "/lokasyonlar", title: "Lokasyonlar" },
            { path: "/projeler", title: "Projeler" },
        ],
    },
    {
        label: "Kargo",
        screens: [
            { path: "/kargo-bilgisi-ekle", title: "Kargo Bilgisi Ekle" },
            { path: "/tum-kargo-bilgileri", title: "Tüm Kargolar" },
            { path: "/hedef-kargo", title: "Hedef Kargo" },
        ],
    },
    {
        label: "Raporlar",
        screens: [
            { path: "/evrak-raporlari", title: "Evrak Raporları" },
            { path: "/raporlar", title: "Reel Raporları" },
            { path: "/toplu-tutanak", title: "Toplu Tutanak" },
            { path: "/tutanak", title: "Tutanak" },
        ],
    },
    {
        label: "Araçlar",
        screens: [
            { path: "/ExcelDonusum", title: "Excel & Word" },
            { path: "/jpg-to-pdf", title: "JPG → PDF" },
            { path: "/pdf-sikistirma", title: "PDF Sıkıştırma" },
            { path: "/musteri-evraki", title: "Müşteri Evrakları" },
        ],
    },
    {
        label: "Yönetim",
        adminOnly: true,
        screens: [
            { path: "/ticket-yonetimi", title: "Ticket Yönetimi" },
            { path: "/yonetim-paneli", title: "Yönetim Paneli" },
            { path: "/audit-log", title: "Aktivite / Audit Log" },
        ],
    },
];

export const ALL_SCREENS = SCREEN_GROUPS.flatMap((group) =>
    group.screens.map((screen) => ({ ...screen, group: group.label, adminOnly: !!group.adminOnly }))
);

export const ADMIN_ONLY_PATHS = new Set(
    ALL_SCREENS.filter((screen) => screen.adminOnly).map((screen) => screen.path)
);

export const normalizeUsername = (value) =>
    String(value || "").trim().toLocaleLowerCase("tr-TR");

export const isAdminUsername = (value) => normalizeUsername(value) === "admin";

const blankActionSet = (value = true) =>
    Object.fromEntries(ACTION_DEFINITIONS.map((action) => [action.key, value]));

export const createAllScreenPermissions = (value = true) =>
    Object.fromEntries(ALL_SCREENS.map((screen) => [screen.path, value]));

export const createAllActionPermissions = (value = true) =>
    Object.fromEntries(
        ALL_SCREENS.map((screen) => [screen.path, blankActionSet(value)])
    );

// Existing login usernames (not display names). Only the existing admin account is administrator.
export const ROLE_LABELS = { admin:"ADMİN", evrak_takip:"EVRAK TAKİP", tahakkuk_takip:"TAHAKKUK TAKİP", kargo_takip:"KARGO TAKİP", user:"ROL ATANMAMIŞ" };
export const ROLE_ROSTER = Object.freeze({admin:"admin",yaren:"evrak_takip",ozge:"evrak_takip",rabia:"evrak_takip",aleynagncl:"tahakkuk_takip",canan:"tahakkuk_takip",cagla123:"tahakkuk_takip",didem:"tahakkuk_takip",merve:"tahakkuk_takip",refika:"kargo_takip"});
export const resolveRole=(username,storedRole)=>{
    const key=normalizeUsername(username);
    if(isAdminUsername(key))return "admin";
    if(["evrak_takip","tahakkuk_takip","kargo_takip","user"].includes(storedRole))return storedRole;
    return ROLE_ROSTER[key] || "user";
};
const shared=["/anasayfa","/ExcelDonusum","/jpg-to-pdf","/pdf-sikistirma"];
const rolePaths={evrak_takip:[...shared,"/evrak-ekle","/toplu-evraklar","/lokasyonlar","/projeler","/evrak-raporlari","/raporlar","/tutanak","/toplu-tutanak","/musteri-evraki","/tum-kargo-bilgileri","/hedef-kargo"],tahakkuk_takip:["/tahakkuk","/tahakkuk-takip"],kargo_takip:["/anasayfa","/kargo-bilgisi-ekle","/tum-kargo-bilgileri"],user:["/anasayfa"]};
export const createRoleAccess=(role)=>{
    const screens=createAllScreenPermissions(false),actions=createAllActionPermissions(false);
    for(const path of (role==="admin"?ALL_SCREENS.map(x=>x.path):rolePaths[role]||rolePaths.user)){
        screens[path]=true;actions[path]=blankActionSet(true);
    }
    if(role==="evrak_takip") for(const path of ["/tum-kargo-bilgileri","/hedef-kargo"]) actions[path]=blankActionSet(false);
    return {screens,actions};
};
export const createDefaultAccessForUser=(username)=>createRoleAccess(resolveRole(username));
export const getLegacyScreenPermissions=(username)=>createDefaultAccessForUser(username).screens;
// V3 explicitly saved personal grants are independent of role presets.
// Older rows retain their original restricted-role behavior until an admin saves them.
export const PERSONAL_POLICY_VERSION=3;
export const isEditableScreen=path=>ALL_SCREENS.some(s=>s.path===path&&!s.adminOnly);
export function effectiveRoleAccess(username,row){
    const explicit=row?.screen_permissions?.__evora_role_policy===PERSONAL_POLICY_VERSION;
    const key=normalizeUsername(username);
    const role=resolveRole(username,explicit?row?.role:(ROLE_ROSTER[key]||row?.role)), defaults=createRoleAccess(role);
    if(role!=="admin" && explicit){
        const screens=createAllScreenPermissions(false),actions=createAllActionPermissions(false);
        for(const {path} of ALL_SCREENS){
            screens[path]=isEditableScreen(path)&&row.screen_permissions?.[path]===true;
            for(const a of ACTION_DEFINITIONS) actions[path][a.key]=screens[path]&&row.action_permissions?.[path]?.[a.key]===true;
        }
        return {screens,actions,role};
    }
    if(role==="admin" || !row || row.role!==role) return {...defaults,role};
    const screens={...defaults.screens},actions=createAllActionPermissions(false);
    const updated=row.screen_permissions?.__evora_role_policy===2;
    for(const path of Object.keys(screens)){
        // Existing personal restrictions remain; the two newly assigned cargo views are enabled on legacy rows.
        const newCargoView=role==="evrak_takip" && ["/tum-kargo-bilgileri","/hedef-kargo"].includes(path) && !updated;
        screens[path]=defaults.screens[path] && (newCargoView || path==="/anasayfa" || row.screen_permissions?.[path]===true);
        for(const a of ACTION_DEFINITIONS) actions[path][a.key]=screens[path]&&defaults.actions[path][a.key]&&row.action_permissions?.[path]?.[a.key]===true;
    }
    return {screens,actions,role};
}

const textOf = (element) => {
    const iconClass = element?.querySelector?.("svg")?.getAttribute?.("class") || "";
    return `${element?.dataset?.permissionAction || ""} ${element?.getAttribute?.("aria-label") || ""} ${element?.getAttribute?.("title") || ""} ${element?.innerText || element?.value || ""} ${iconClass}`
        .toLocaleLowerCase("tr-TR")
        .replace(/\s+/g, " ")
        .trim();
};

export const detectActionFromElement = (element) => {
    const explicit = element?.dataset?.permissionAction;
    if (explicit && ACTION_DEFINITIONS.some((action) => action.key === explicit)) return explicit;

    const text = textOf(element);
    if (!text) return null;

    if (/dosya yükle|yükle|içe aktar|import|excel ile güncelle|dosya seç|upload|file-up/.test(text)) return "upload";
    if (/toplu|tümünü seç|listeyi seç|seçilenleri/.test(text)) return "bulk";
    if (/excel|pdf|word|indir|dışa aktar|export|yazdır|print|download|printer/.test(text)) return "export";
    if (/sil|kaldır|delete|çöp|🗑|trash/.test(text)) return "delete";
    if (/düzenle|edit|✏|pencil|square-pen/.test(text)) return "edit";
    if (/ödendi|ödenecek|bulunamadı|durum|status|tamamlandı|arşivle|✅|❌|⏳/.test(text)) return "status";
    if (/kaydet|onayla|tamamla|işle|save/.test(text)) return "save";
    if (/yeni kayıt|yeni kullanıcı|evrak ekle|ekle|oluştur|create|add|circle-plus|file-plus/.test(text)) return "create";

    return null;
};

export const REMOVED_SCREEN_PATHS = new Set(["/gorev-merkezi", "/operasyon-takvimi", "/rapor-merkezi"]);
