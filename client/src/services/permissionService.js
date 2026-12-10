import { supabase, isDemoMode } from "../supabaseClient";
import { unifiedClient, verifyUnified, isLegacyTahakkuk } from "../EvoraUnifiedAuth";
import { careerUsername } from "../EvoraCareerScope.mjs";
import {
    ACTION_DEFINITIONS,
    resolveRole, effectiveRoleAccess, PERSONAL_POLICY_VERSION,
    ADMIN_ONLY_PATHS,
    REMOVED_SCREEN_PATHS,
    ALL_SCREENS,
    createAllActionPermissions,
    createAllScreenPermissions,
    isAdminUsername,
    normalizeUsername,
} from "../permissions/permissionCatalog";

export const fetchUserAccess = async (username) => {
    const userKey = normalizeUsername(username);

    if (isDemoMode()) {
        return {
            username: userKey || "demo",
            active: true,
            role: "admin",
            configured: true,
            screen_permissions: createAllScreenPermissions(true),
            action_permissions: createAllActionPermissions(true),
        };
    }

    if (isAdminUsername(userKey)) {
        return {
            username: userKey,
            active: true,
            role: "admin",
            configured: true,
            screen_permissions: createAllScreenPermissions(true),
            action_permissions: createAllActionPermissions(true),
        };
    }

    try {
        const {data,error}=await supabase.from("app_user_access").select("*").eq("username",userKey).maybeSingle();
        if(error)throw error;
        const e=effectiveRoleAccess(userKey,data);
        return {username:userKey,active:data?.active!==false,role:e.role,configured:!!data,screen_permissions:e.screens,action_permissions:e.actions};
    }catch(error){
        // Fail closed for operations if access data cannot be verified.
        console.warn("Yetki profili okunamadı:",error?.message||error);
        const e={screens:createAllScreenPermissions(false),actions:createAllActionPermissions(false)};
        return {username:userKey,active:true,role:"user",configured:false,unavailable:true,screen_permissions:e.screens,action_permissions:e.actions};
    }
};

export const canAccessScreenFromAccess = (access, path) => {
    if (!access || access.active===false || REMOVED_SCREEN_PATHS.has(path)) return false;
    if (isAdminUsername(access.username)) return true;
    
    if (ADMIN_ONLY_PATHS.has(path)) return false;
    return access.screen_permissions?.[path] === true;
};

export const firstAllowedScreen = (access) => {
    const preferred=access?.role==="tahakkuk_takip"?"/tahakkuk":"/anasayfa";
    if(canAccessScreenFromAccess(access,preferred))return preferred;
    return ALL_SCREENS.find(s=>canAccessScreenFromAccess(access,s.path))?.path || null;
};

export const canUseActionFromAccess = (access, path, action) => {
    if (!access || access.active===false || REMOVED_SCREEN_PATHS.has(path)) return false;
    if (isAdminUsername(access.username)) return true;
    if (!canAccessScreenFromAccess(access, path)) return false;
    if (!ACTION_DEFINITIONS.some((item) => item.key === action)) return true;

    const pathActions = access.action_permissions?.[path];
    if (!pathActions) return false;
    return pathActions[action] === true;
};

const adminWriter=async()=>{
    if(isDemoMode()) return supabase;
    await verifyUnified(unifiedClient,"admin");
    return unifiedClient;
};

export const fetchAdminUsers = async () => {
    await adminWriter();
    const [{ data: loginRows, error: loginError }, { data: accessRows, error: accessError }] = await Promise.all([
        supabase.from("login").select("kullaniciAdi,kullanici"),
        supabase.from("app_user_access").select("*"),
    ]);

    if (loginError) throw loginError;
    if (accessError) throw accessError;

    const accessMap = new Map((accessRows || []).map((row) => [normalizeUsername(row.username), row]));

    return (loginRows || [])
        .map((row) => {
            const username = normalizeUsername(row.kullaniciAdi);
            const configured = accessMap.get(username);
            const fallback = effectiveRoleAccess(username,configured);
            const admin = isAdminUsername(username);

            return {
                id: row.id ?? username,
                originalUsername: row.kullaniciAdi,
                username,
                displayName: row.kullanici || row.kullaniciAdi,
                password: "",
                role: fallback.role,
                active: admin ? true : configured?.active !== false,
                configured: !!configured || admin,
                screens: admin
                    ? createAllScreenPermissions(true)
                    : fallback.screens,
                actions: admin
                    ? createAllActionPermissions(true)
                    : fallback.actions,
            };
        })
        .sort((a, b) => a.displayName.localeCompare(b.displayName, "tr-TR", { sensitivity: "base" }));
};

const ensurePermissionShape = (screens = {}, actions = {}) => {
    const normalizedScreens = createAllScreenPermissions(false);
    const normalizedActions = createAllActionPermissions(false);

    ALL_SCREENS.forEach((screen) => {
        normalizedScreens[screen.path] = !!screens[screen.path];
        ACTION_DEFINITIONS.forEach((action) => {
            normalizedActions[screen.path][action.key] = !!actions?.[screen.path]?.[action.key];
        });
    });

    return { normalizedScreens, normalizedActions };
};

export const saveAdminUser = async ({ isNew, originalUsername, originalDisplayName, username, displayName, password, role, active, screens, actions }) => {
    const writer=await adminWriter();
    const cleanUsername = normalizeUsername(username);
    if (!cleanUsername) throw new Error("Kullanıcı adı boş olamaz.");
    if (!String(displayName || "").trim()) throw new Error("Ad soyad boş olamaz.");
    if (isNew && !String(password || "").trim()) throw new Error("Şifre boş olamaz.");
    if (isAdminUsername(cleanUsername)) throw new Error("Ana admin hesabının yetkileri korunur.");
    if (!isNew && String(password || "").trim() && !isLegacyTahakkuk(cleanUsername) && !isDemoMode()) throw new Error("Güvenli hesap şifreleri Supabase Auth üzerinden yönetilir.");
    if(!isNew && normalizeUsername(originalUsername)!==cleanUsername)throw new Error("Ödül geçmişini korumak için kullanıcı adı değiştirilemez.");
    const effectiveRole=resolveRole(cleanUsername,role);
    const e=effectiveRoleAccess(cleanUsername,{role:effectiveRole,screen_permissions:{...screens,__evora_role_policy:PERSONAL_POLICY_VERSION},action_permissions:actions});
    const {normalizedScreens,normalizedActions}=ensurePermissionShape(e.screens,e.actions);

    const { data: duplicateRows, error: duplicateError } = await supabase
        .from("login")
        .select("kullaniciAdi")
        .ilike("kullaniciAdi", cleanUsername);
    if (duplicateError) throw duplicateError;
    const duplicateExists = (duplicateRows || []).some((row) =>
        normalizeUsername(row.kullaniciAdi) === cleanUsername &&
        (isNew || normalizeUsername(row.kullaniciAdi) !== normalizeUsername(originalUsername))
    );
    if (duplicateExists) throw new Error("Bu kullanıcı adı zaten kullanılıyor.");

    if (isNew) {
        const { error } = await supabase.from("login").insert([{
            kullaniciAdi: cleanUsername,
            kullanici: String(displayName).trim(),
            sifre: String(password),
        }]);
        if (error) throw error;
    } else {
        // A permission-only edit must never reset a password or rewrite the login row.
        const changes={};
        if(String(displayName).trim()!==String(originalDisplayName||"").trim()) changes.kullanici=String(displayName).trim();
        if(String(password||"").trim()) changes.sifre=String(password);
        if(Object.keys(changes).length){
            const { error } = await supabase.from("login").update(changes).eq("kullaniciAdi", originalUsername);
            if (error) throw error;
        }
    }

    const { data:savedAccess, error: accessError } = await writer.from("app_user_access").upsert({
        username: cleanUsername,
        role: effectiveRole,
        active: active !== false,
        screen_permissions: {...normalizedScreens,__evora_role_policy:PERSONAL_POLICY_VERSION},
        action_permissions: normalizedActions,
        updated_at: new Date().toISOString(),
    }, { onConflict: "username" }).select("username,role,active,screen_permissions,action_permissions").single();
    if (accessError) throw accessError;
    if(savedAccess?.username!==cleanUsername || savedAccess?.screen_permissions?.__evora_role_policy!==PERSONAL_POLICY_VERSION) throw new Error("Yetki kaydı doğrulanamadı.");
    const verified=effectiveRoleAccess(cleanUsername,savedAccess);
    if(verified.role!==effectiveRole || savedAccess.active!==(active!==false) || ALL_SCREENS.some(({path})=>verified.screens[path]!==normalizedScreens[path] || ACTION_DEFINITIONS.some(({key})=>verified.actions[path][key]!==normalizedActions[path][key]))) throw new Error("Kaydedilen yetkiler beklenen değerlerle eşleşmiyor.");

    window.dispatchEvent(new Event("permissions:changed"));
};

export const deleteAdminUser = async (username) => {
    const writer=await adminWriter();
    const cleanUsername = normalizeUsername(username);
    if (isAdminUsername(cleanUsername)) throw new Error("Ana admin kullanıcısı silinemez.");
    if(careerUsername(cleanUsername)) throw new Error("Bağlı Auth hesabı silinemez. Kullanıcıyı pasife alın.");

    const { error: accessError } = await writer.from("app_user_access").delete().eq("username", cleanUsername);
    if (accessError) throw accessError;

    const { error: loginError } = await supabase.from("login").delete().eq("kullaniciAdi", username);
    if (loginError) throw loginError;
};
