import React, { useEffect, useRef, useState } from "react";
import { getFacultyTimetableApi, uploadFacultyTimetableApi } from "../../../services/apiService";
import { Check } from "lucide-react";

export default function FacultyTimetableTab({
  timetableUploads,
  setTimetableUploads,
  authToken,
  showToast,
}) {
  const [timetableAcademicYear, setTimetableAcademicYear] = useState("2026-27");
  const [timetableSemester, setTimetableSemester] = useState("Odd");

  const [savedTimetables, setSavedTimetables] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const toast = useRef(showToast);
  toast.current = showToast;
  const timetableKey = `${timetableAcademicYear}-${timetableSemester}`;
  const selectedTimetableFile = timetableUploads[timetableKey];
  const savedTimetable = savedTimetables[timetableKey];
  const isTimetableSubmitted = Boolean(savedTimetable && !selectedTimetableFile);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setLoadError(false);
    getFacultyTimetableApi(timetableAcademicYear, timetableSemester, authToken, controller.signal)
      .then((record) => {
        if (active) setSavedTimetables((prev) => ({ ...prev, [timetableKey]: record }));
      })
      .catch((error) => {
        if (active && error.name !== "AbortError") {
          setLoadError(true);
          toast.current(error.message);
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [timetableAcademicYear, timetableSemester, timetableKey, authToken]);

  const handleTimetableUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["application/pdf", "image/png", "image/jpeg"].includes(file.type) || file.size > 5 * 1024 * 1024 || !file.size) {
      showToast("Choose a PDF, PNG, or JPEG timetable up to 5 MB.");
      return;
    }
    setTimetableUploads((prev) => ({ ...prev, [timetableKey]: file }));
  };

  const handleSubmitTimetable = async () => {
    if (!selectedTimetableFile || saving || loading) return;
    setSaving(true);
    try {
      const record = await uploadFacultyTimetableApi(timetableAcademicYear, timetableSemester, selectedTimetableFile, authToken);
      setSavedTimetables((prev) => ({ ...prev, [timetableKey]: record }));
      setTimetableUploads((prev) => {
        const next = { ...prev };
        delete next[timetableKey];
        return next;
      });
      showToast(`Time table saved for ${timetableAcademicYear} (${timetableSemester} Semester).`);
    } catch (error) {
      showToast(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="erp-card-container timetable-card">
      <div className="erp-card-toolbar">
        <div>
          <h2 className="toolbar-heading">Time Table</h2>
          <p className="toolbar-subheading">
            Select an academic year and semester to see or update its timetable.
          </p>
        </div>
      </div>

      <div className="timetable-form">
        <div className="timetable-controls">
          <div className="pub-form-field">
            <label
              className="pub-field-label"
              htmlFor="timetable-academic-year"
            >
              Academic Year
            </label>
            <select
              id="timetable-academic-year"
              className="pub-form-input pub-form-select"
              value={timetableAcademicYear}
              disabled={saving}
              onChange={(event) => setTimetableAcademicYear(event.target.value)}
            >
              <option value="2026-27">2026-27</option>
              <option value="2025-26">2025-26</option>
              <option value="2024-25">2024-25</option>
              <option value="2023-24">2023-24</option>
            </select>
          </div>

          <div className="pub-form-field">
            <label className="pub-field-label" htmlFor="timetable-semester">
              Semester
            </label>
            <select
              id="timetable-semester"
              className="pub-form-input pub-form-select"
              value={timetableSemester}
              disabled={saving}
              onChange={(event) => setTimetableSemester(event.target.value)}
            >
              <option value="Odd">Odd</option>
              <option value="Even">Even</option>
            </select>
          </div>

          <div className="pub-form-field timetable-upload-field">
            <label className="pub-field-label" htmlFor="timetable-file">
              Upload Time Table
            </label>
            <input
              id="timetable-file"
              className="pub-form-input"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={handleTimetableUpload}
              disabled={saving || loading || loadError}
            />
            <span className="timetable-upload-hint">PDF, PNG, or JPEG up to 5 MB. Click Submit to save.</span>
          </div>
        </div>

        <div className="timetable-actions">
          <p className="timetable-file-status" aria-live="polite">
            {loading ? "Loading saved timetable..." : loadError ? "Unable to load timetable. Reopen this tab to retry."
              : selectedTimetableFile ? `Selected: ${selectedTimetableFile.name} (not submitted)`
              : savedTimetable ? `Uploaded: ${savedTimetable.fileName}`
              : "No timetable uploaded for this academic year and semester."}
            {isTimetableSubmitted && (
              <span className="timetable-submitted-status">Submitted</span>
            )}
          </p>
          <div className="timetable-action-buttons">
            <button
              type="button"
              className="btn-primary-action"
              onClick={handleSubmitTimetable}
              disabled={loading || saving || loadError || !selectedTimetableFile || isTimetableSubmitted}
            >
              <Check size={14} />
              <span>{saving ? "Uploading..." : isTimetableSubmitted ? "Submitted" : savedTimetable ? "Replace Timetable" : "Submit"}</span>
            </button>
          </div>
        </div>
        {!loading && !loadError && (
          selectedTimetableFile || savedTimetable ? (
            <TimetablePreview
              key={timetableKey}
              file={selectedTimetableFile}
              record={savedTimetable}
              label={`${timetableAcademicYear} | ${timetableSemester} Semester`}
            />
          ) : (
            <div className="timetable-preview-empty">
              No timetable uploaded for {timetableAcademicYear} ({timetableSemester} Semester).
              Select a file and submit it to display it here.
            </div>
          )
        )}
      </div>
    </section>
  );
}

function TimetablePreview({ file, record, label }) {
  const [draft, setDraft] = useState(null);
  const [imageError, setImageError] = useState(false);
  useEffect(() => {
    if (!file) { setDraft(null); return; }
    const url = URL.createObjectURL(file);
    setDraft({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const source = file ? (draft?.file === file ? draft.url : null) : record?.url;
  const mime = file?.type || record?.mimeType;
  const isPdf = mime === "application/pdf" || (!mime && /\.pdf$/i.test(record?.fileName || ""));
  useEffect(() => { setImageError(false); }, [source]);
  return (
    <figure className="timetable-preview">
      <figcaption>
        <strong>{label}</strong>
        <span>{file ? "Preview | Not submitted" : "Saved timetable"}</span>
      </figcaption>
      {!source ? <p role="status">Preparing preview...</p> : isPdf ? (
        <object className="timetable-pdf-preview" data={source} type="application/pdf" aria-label={`Timetable for ${label}`}>
          <p>Your browser cannot display this PDF. <a href={source} target="_blank" rel="noopener noreferrer">Open the timetable PDF</a>.</p>
        </object>
      ) : imageError ? (
        <p role="alert">Unable to display the timetable. <a href={source} target="_blank" rel="noopener noreferrer">Open the uploaded file</a>.</p>
      ) : (
        <img className="timetable-image-preview" src={source} alt={`Timetable for ${label}`} onError={() => setImageError(true)} />
      )}
    </figure>
  );
}
