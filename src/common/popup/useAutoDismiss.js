import { useEffect, useRef } from "react";

export default function useAutoDismiss(isOpen, onClose, message, duration = 10000) {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!isOpen || duration <= 0) return;
    const timer = setTimeout(() => closeRef.current(), duration);
    return () => clearTimeout(timer);
  }, [isOpen, message, duration]);
}
