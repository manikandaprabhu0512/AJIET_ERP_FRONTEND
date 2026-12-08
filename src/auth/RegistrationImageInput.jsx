import { useState } from "react";
import { Camera, PenLine } from "lucide-react";
import "./RegistrationImageInput.css";

const acceptedTypes = ["image/jpeg", "image/png", "image/webp"];
const maxBytes = 2 * 1024 * 1024;

export default function RegistrationImageInput({ id, label, file, onChange, required = true, disabled = false }) {
  const [error, setError] = useState("");
  const isSignature = /signature/i.test(label);
  const Icon = isSignature ? PenLine : Camera;

  function selectFile(event) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;

    if (!acceptedTypes.includes(selected.type) || selected.size === 0) {
      setError("Choose a JPEG, PNG, or WebP image.");
    } else if (selected.size > maxBytes) {
      setError("Choose an image no larger than 2 MB.");
    } else {
      setError("");
      onChange(selected);
    }
  }

  return (
    <div className="registration-image-input form-field-group">
      <label className="form-label" htmlFor={id}>{label} {required ? <span className="text-danger" aria-hidden="true">*</span> : <small>(Optional)</small>}</label>
      <label className="registration-image-upload-bar" htmlFor={id}>
        <input
          id={id}
          type="file"
          accept={acceptedTypes.join(",")}
          aria-required={required}
          disabled={disabled}
          aria-describedby={`${id}-hint`}
          onChange={selectFile}
        />
        <span className="registration-image-upload-name">
          <Icon size={15} aria-hidden="true" />
          <span>{file?.name || `Attach ${label}`}</span>
        </span>
        <span className={`registration-image-upload-badge ${file ? "attached" : ""}`}>
          {file ? "Attached" : "Browse"}
        </span>
      </label>
      <small id={`${id}-hint`}>{required ? 'Required. ' : ''}JPEG, PNG, or WebP up to 2 MB</small>
      {file && (
        <div className="registration-image-selection">
          <button
            type="button"
            disabled={disabled}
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
