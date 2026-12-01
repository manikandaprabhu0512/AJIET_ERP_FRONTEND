import { useState } from "react";
import "./RegistrationImageInput.css";

const acceptedTypes = ["image/jpeg", "image/png", "image/webp"];
const maximumBytes = 2 * 1024 * 1024;

export default function RegistrationImageInput({ id, label, file, onChange }) {
  const [error, setError] = useState("");

  function selectFile(event) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;

    if (!acceptedTypes.includes(selected.type) || !selected.size) {
      setError("Choose a JPEG, PNG, or WebP image.");
    } else if (selected.size > maximumBytes) {
      setError("Choose an image no larger than 2 MB.");
    } else {
      setError("");
      onChange(selected);
    }
  }

  return (
    <div className="registration-image-input">
      <label className="form-label" htmlFor={id}>{label} (optional)</label>
      <input
        id={id}
        type="file"
        accept={acceptedTypes.join(",")}
        aria-describedby={`${id}-hint`}
        onChange={selectFile}
      />
      <small id={`${id}-hint`}>JPEG, PNG, or WebP up to 2 MB</small>
      {file && (
        <div className="registration-image-selection">
          <span>{file.name}</span>
          <button
            type="button"
            onClick={() => { onChange(null); setError(""); }}
            aria-label={`Remove ${label.toLowerCase()}`}
          >
            Remove
          </button>
        </div>
      )}
      {error && <span className="registration-image-error" role="alert">{error}</span>}
    </div>
  );
}
