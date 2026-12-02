import Toast from "../Toast";

export default function Alert({ isOpen = false, title = "Notice", message = "", type = "info", onClose = () => {} }) {
  return isOpen ? <Toast title={title} message={message || title} type={type} onClose={onClose} /> : null;
}
