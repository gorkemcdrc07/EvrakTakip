import { useEffect } from "react";
import { evoraToast } from "../EvoraFeedback";
import { useLocation } from "react-router-dom";
import { detectActionFromElement } from "../permissions/permissionCatalog";
import { usePermissions } from "../permissions/PermissionContext";

export default function PermissionActionGuard() {
    const location = useLocation();
    const { canUseAction } = usePermissions();

    useEffect(() => {
        const path = location.pathname.replace(/^\/app/, "") || "/anasayfa";

        const deny = () => {
            evoraToast("warning", "Bu işlem yönetici tarafından kısıtlanmış. Yetki gerekiyorsa yöneticinizle iletişime geçin.", "Bu işlem için yetkiniz yok");
        };

        const onClickCapture = (event) => {
            const target = event.target?.closest?.("button,[role='button'],a,input[type='button'],input[type='submit']");
            if (!target || target.dataset?.permissionIgnore === "true" || target.closest?.('[data-permission-scope="global"]')) return;
            const action = detectActionFromElement(target);
            if (!action || canUseAction(path, action)) return;

            event.preventDefault();
            event.stopPropagation();
            event.nativeEvent?.stopImmediatePropagation?.();
            deny(action);
        };

        const onSubmitCapture = (event) => {
            const form = event.target;
            if (form?.dataset?.permissionIgnore === "true" || form?.closest?.('[data-permission-scope="global"]')) return;
            if (canUseAction(path, "save")) return;
            event.preventDefault();
            event.stopPropagation();
            deny("save");
        };

        const onFileChangeCapture = (event) => {
            if (event.target?.type !== "file") return;
            if (event.target?.closest?.('[data-permission-scope="global"]')) return;
            if (canUseAction(path, "upload")) return;
            event.preventDefault();
            event.stopPropagation();
            event.target.value = "";
            deny("upload");
        };

        document.addEventListener("click", onClickCapture, true);
        document.addEventListener("submit", onSubmitCapture, true);
        document.addEventListener("change", onFileChangeCapture, true);
        return () => {
            document.removeEventListener("click", onClickCapture, true);
            document.removeEventListener("submit", onSubmitCapture, true);
            document.removeEventListener("change", onFileChangeCapture, true);
        };
    }, [location.pathname, canUseAction]);

    return null;
}
