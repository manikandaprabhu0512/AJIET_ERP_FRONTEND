import Toast from "../Toast";

export default function SingleLinePopup({ isOpen = false, message = "", onClose = () => {}, duration = 10000 }) {
  return isOpen ? <Toast message={message} onClose={onClose} duration={duration} /> : null;
}
