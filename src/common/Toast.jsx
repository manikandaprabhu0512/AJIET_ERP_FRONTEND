import { createPortal } from "react-dom";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import useAutoDismiss from "./popup/useAutoDismiss";
import "./Toast.css";

export default function Toast({ message, title, type = "info", onClose, duration = 10000 }) {
  useAutoDismiss(Boolean(message), onClose, message, duration);
  if (!message) return null;
  let host = document.getElementById("erp-toast-stack");
  if (!host) {
    host = document.createElement("div");
    host.id = "erp-toast-stack";
    document.body.appendChild(host);
  }
  const Icon = type === "success" ? CheckCircle2 : type === "error" ? AlertCircle : Info;
  return createPortal(
    <div className={`erp-floating-toast erp-floating-toast-${type}`} role="status" aria-live="polite">
      <Icon size={20} aria-hidden="true" />
      <div>{title && <strong>{title}</strong>}<p>{message}</p></div>
      <button type="button" onClick={onClose} aria-label="Close notification"><X size={18} aria-hidden="true" /></button>
    </div>, host,
  );
}
