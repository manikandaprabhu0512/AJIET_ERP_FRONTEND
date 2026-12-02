import { useEffect, useState } from "react";

export default function RegistrationImagePreview({ file, label, className = "" }) {
  const [source, setSource] = useState(null);
  useEffect(() => {
    if (!file) {
      setSource(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setSource(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!file) return null;

  return (
    <figure className={`student-registration-image-preview ${className}`}>
      <figcaption>{label}</figcaption>
      <div className="student-registration-preview-frame">
        {file && source ? <img src={source} alt={label} /> : <span>No image selected</span>}
      </div>
    </figure>
  );
}
