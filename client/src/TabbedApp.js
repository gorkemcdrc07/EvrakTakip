import BackgroundTaskHost from "./EvoraBackgroundTasks";
import {unifiedClient,verifyUnified,isLegacyTahakkuk,endUnifiedSession} from "./EvoraUnifiedAuth";
import { firstAllowedScreen } from "./services/permissionService";
import {careerEnabled} from './EvoraCareerScope.mjs';
import { RewardProvider, PersonalOverview, RewardPage } from "./EvoraRewards";
import { EvoraLoading } from "./EvoraFeedback";
import React, { useEffect, useState, Suspense } from "react";
import { useLocation, useNavigate, Navigate } from "react-router-dom";
import TopTabs from "./TopTabs";
import EvoraPush from "./EvoraPush";
import useTabStore from "./stores/tabStore";
import { screenRegistry } from "./screenRegistry";
import "./ets-v1.css";
import PermissionActionGuard from "./components/PermissionActionGuard";
import EvoraScreenBoundary from "./EvoraScreenBoundary";
import { PermissionProvider, usePermissions } from "./permissions/PermissionContext";
const EvrakTakipAssistant = React.lazy(() => import("./components/EvrakTakipAssistant"));

function TabbedAppContent() {
    const location = useLocation();
    const navigate = useNavigate();
    const tabs = useTabStore((s) => s.tabs);
    const activeTabId = useTabStore((s) => s.activeTabId);
    const openTab = useTabStore((s) => s.openTab);
    const { canAccessScreen, loading, access, username } = usePermissions();

    const landing=firstAllowedScreen(access);
    const currentPath=location.pathname.replace(/^\/app/, "") || landing;
    const careerAllowed=careerEnabled(access?.role,username)&&access?.active!==false;
    const career=careerAllowed&&currentPath==="/kariyer";
    const [careerOpened,setCareerOpened]=useState(career);
    useEffect(()=>{if(career)setCareerOpened(true);},[career]);
    useEffect(() => {
        const currentPath = location.pathname.replace(/^\/app/, "") || landing;
        const screen = screenRegistry[currentPath];

        if (loading) return;
        if (!landing) return;
        if(currentPath==="/kariyer"){if(!careerAllowed)navigate(`/app${landing}`,{replace:true});return;}
        if (location.pathname === "/app" || location.pathname === "/app/" || !screen || !canAccessScreen(currentPath)) { navigate(`/app${landing}`, { replace: true }); return; }
        if (screen) {
            openTab({
                path: currentPath,
                title: screen.title,
            });
        }
    }, [location.pathname, openTab, navigate, loading, canAccessScreen, landing, careerAllowed]);

    if (loading) return <EvoraLoading message="Çalışma alanınız hazırlanıyor…" />;
    if(!landing) return <div className="grid min-h-screen place-items-center p-6"><div className="text-center"><h2>Çalışma alanına erişilemiyor</h2><p>Yetkinizi kontrol etmek için yöneticinize başvurun.</p><button type="button" onClick={async()=>{useTabStore.setState({tabs:[],activeTabId:null});await endUnifiedSession();navigate("/login",{replace:true});}}>Çıkış yap</button></div></div>;
    const ready=canAccessScreen(currentPath) && tabs.some(t=>t.id===activeTabId && t.path===currentPath);

    return (
        <div className="ets-v1-shell flex h-screen flex-col overflow-hidden bg-[#f4f6f9] text-[#101827] dark:bg-[#0c111b] dark:text-gray-100">
            <PermissionActionGuard />
            {access.role==="admin" && <EvoraScreenBoundary><Suspense fallback={null}><EvrakTakipAssistant /></Suspense></EvoraScreenBoundary>}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <TopTabs pushControl={careerAllowed ? <EvoraPush key={username} client={unifiedClient} verify={c=>verifyUnified(c,username).then(v=>v.uid)} username={username} onboarding/> : null} />
            <BackgroundTaskHost />
            <main className="evbg-workspace min-h-0 flex-1 overflow-hidden">
                {careerAllowed && (career||careerOpened) && <div hidden={!career} style={{height:'100%'}}><RewardPage onBack={()=>{const from=location.state?.from;const path=typeof from==="string"?from.replace(/^\/app/, ""):"";navigate(`/app${screenRegistry[path]&&canAccessScreen(path)?path:landing}`)}}/></div>}
                {!career && !ready && <EvoraLoading message="Çalışma alanınız hazırlanıyor…" />}
                    {tabs.filter(tab=>canAccessScreen(tab.path)).map((tab) => {
                        const Screen = screenRegistry[tab.path]?.component;

                        if (!Screen) return null;
                        const allowed = canAccessScreen(tab.path);

                        return (
                            <div
                                key={tab.id}
                                className="h-full overflow-y-auto"
                                style={{
                                    display: !career && ready && activeTabId === tab.id ? "block" : "none",
                                }}
                            >
                                {allowed ? (tab.path==="/anasayfa" && careerAllowed && access.role!=="admin" ? <PersonalOverview/> : <EvoraScreenBoundary><Suspense fallback={<EvoraLoading message="Ekran hazırlanıyor…" blocking={false}/>}><Screen tabId={tab.id} /></Suspense></EvoraScreenBoundary>) : (
                                    <div className="grid min-h-[70vh] place-items-center bg-slate-50 p-6 dark:bg-[#0b1220]">
                                        <div className="max-w-md rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-sm dark:border-amber-500/20 dark:bg-[#111927]">
                                            <div className="text-3xl">🔒</div>
                                            <h2 className="mt-4 text-xl font-black text-slate-900 dark:text-white">Bu ekrana erişim yetkiniz yok</h2>
                                            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Ekran yetkiniz yönetici tarafından kapatılmış.</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
            </main>
            </div>
        </div>
    );
}


export default function TabbedApp() {
    const username=localStorage.getItem('username')||'';
    const logged=localStorage.getItem('auth')==='true'&&!!username;
    const legacy=logged&&isLegacyTahakkuk(username);
    const [verified,setVerified]=useState(null);
    useEffect(()=>{
        if(!logged||legacy)return;
        let active=true;let busy=false;
        const check=async()=>{if(busy)return;busy=true;try{await verifyUnified(unifiedClient,username);if(active)setVerified({username,ok:true});}catch{if(active){setVerified({username,ok:false});void endUnifiedSession();}}finally{busy=false;}};
        void check();const timer=setInterval(check,60000);
        const sub=unifiedClient?.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'&&active){setVerified({username,ok:false});}});
        return()=>{active=false;clearInterval(timer);sub?.data?.subscription?.unsubscribe();};
    },[logged,legacy,username]);
    if(!logged||(!legacy&&verified?.username===username&&!verified.ok))return <Navigate to="/login" replace/>;
    if(!legacy&&(verified?.username!==username||!verified.ok))return <EvoraLoading message="Güvenli oturum doğrulanıyor…"/>;
    return (<PermissionProvider><RewardProvider><TabbedAppContent /></RewardProvider></PermissionProvider>);
}
