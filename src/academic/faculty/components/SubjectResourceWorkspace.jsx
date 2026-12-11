import React, { useEffect, useState } from "react";
import {
  Eye,
  FileText,
  Maximize2,
  Minimize2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  addFacultySubjectResourceApi,
  deleteFacultySubjectResourceApi,
  getFacultySubjectResourceFileApi,
  getFacultySubjectResourcesApi,
} from "../../../services/apiService";
import { buildResourcePreviewContent } from "../utils/documentPreviewHelper";

const MAX_RESOURCE_BYTES = 3 * 1024 * 1024;
const DEFAULT_ALLOWED_EXT = /\.(pdf|doc|docx|ppt|pptx|png|jpe?g|webp|gif)$/i;

export function formatResourceFileSize(bytes) {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function readResourceFileSelection(
  file,
  showToast,
  onLoaded,
  { pdfOnly = false } = {},
) {
  if (!file) return;
  if (pdfOnly) {
    if (!/\.pdf$/i.test(file.name)) {
      showToast?.("Please select a valid PDF file.");
      return;
    }
  } else if (!DEFAULT_ALLOWED_EXT.test(file.name)) {
    showToast?.("Select a valid PDF, Word, PowerPoint, or image file.");
    return;
  }
  if (file.size === 0 || file.size > MAX_RESOURCE_BYTES) {
    showToast?.("File size must be 3 MB or smaller.");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = typeof reader.result === "string" ? reader.result : "";
    onLoaded({ name: file.name, size: file.size, dataUrl });
  };
  reader.onerror = () => {
    showToast?.("Could not read the selected file.");
  };
  reader.readAsDataURL(file);
}

/**
 * Shared repository workspace for subject-specific uploaded resources:
 * lists saved items, provides View (inline image/PDF preview) and Delete,
 * and supplies an upload helper tied to the current subject allocation.
 */
export default function SubjectResourceWorkspace({
  category,
  kicker,
  heading,
  repositoryHeading,
  emptyText,
  columns,
  renderCells,
  previewSummaryItems,
  subject,
  authToken,
  facultyId,
  showToast,
  renderForm,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [previewItem, setPreviewItem] = useState(null);
  const [isLargePreview, setIsLargePreview] = useState(false);
  const [previewState, setPreviewState] = useState({
    loading: false,
    fileData: "",
    fileName: "",
    mimeType: "",
    error: "",
  });
  const [previewBlobUrl, setPreviewBlobUrl] = useState("");
  const [parsedPreview, setParsedPreview] = useState({
    parsing: false,
    kind: "",
    html: "",
  });

  useEffect(() => {
    let active = true;
    const loadResources = async () => {
      if (!authToken || !subject?.code || !facultyId) {
        if (active) {
          setItems([]);
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      setErrorMsg("");
      try {
        const list = await getFacultySubjectResourcesApi(
          {
            facultyId,
            subjectCode: subject.code,
            academicYear: subject.academic_year || "",
            semester: subject.semester ? String(subject.semester) : "",
            section: subject.section || "",
            category,
          },
          authToken,
        );
        if (active) setItems(list);
      } catch (err) {
        if (active) setErrorMsg(err.message || "Unable to load resources.");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadResources();
    return () => {
      active = false;
    };
  }, [
    authToken,
    category,
    facultyId,
    subject?.code,
    subject?.academic_year,
    subject?.semester,
    subject?.section,
  ]);

  useEffect(() => {
    const raw = previewState.fileData;
    let url = "";
    const match = /^data:([^;]+);base64,(.+)$/i.exec(raw || "");
    if (match) {
      try {
        const bin = atob(match[2]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
        url = URL.createObjectURL(new Blob([bytes], { type: match[1] }));
      } catch {
        url = "";
      }
    }
    Promise.resolve().then(() => setPreviewBlobUrl(url));
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [previewState.fileData]);

  useEffect(() => {
    let active = true;
    const fileData = previewState.fileData;
    if (!fileData) {
      Promise.resolve().then(() => {
        if (active) setParsedPreview({ parsing: false, kind: "", html: "" });
      });
      return () => {
        active = false;
      };
    }

    Promise.resolve().then(() => {
      if (active) setParsedPreview({ parsing: true, kind: "", html: "" });
    });

    buildResourcePreviewContent(
      fileData,
      previewState.fileName,
      previewState.mimeType,
    )
      .then((res) => {
        if (active) {
          setParsedPreview({
            parsing: false,
            kind: res.kind,
            html: res.html || "",
          });
        }
      })
      .catch(() => {
        if (active) {
          setParsedPreview({ parsing: false, kind: "unsupported", html: "" });
        }
      });

    return () => {
      active = false;
    };
  }, [previewState.fileData, previewState.fileName, previewState.mimeType]);

  useEffect(() => {
    if (!previewItem) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (isLargePreview) setIsLargePreview(false);
      else setPreviewItem(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewItem, isLargePreview]);

  const uploadEntries = async (entries, successMessage) => {
    setSubmitting(true);
    try {
      const createdEntries = [];
      for (const entry of entries) {
        const created = await addFacultySubjectResourceApi(
          {
            allocationId: subject?.allocation_id ? String(subject.allocation_id) : "",
            facultyId,
            subjectCode: subject?.code,
            academicYear: subject?.academic_year || "",
            semester: subject?.semester ? String(subject.semester) : "",
            section: subject?.section || "",
            category,
            title: entry.title,
            subLabel: entry.subLabel || "",
            description: entry.description || "",
            fileName: entry.file.name,
            fileSize: entry.file.size,
            fileData: entry.file.dataUrl,
          },
          authToken,
        );
        createdEntries.push({ ...created, _cachedFileData: entry.file.dataUrl });
      }
      setItems((prev) => [...createdEntries, ...prev]);
      showToast?.(successMessage);
      return true;
    } catch (err) {
      showToast?.(err.message || "Failed to upload resource.");
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenPreview = async (item) => {
    setPreviewItem(item);
    setIsLargePreview(false);
    if (item._cachedFileData) {
      setPreviewState({
        loading: false,
        fileData: item._cachedFileData,
        fileName: item.fileName,
        mimeType: item.mimeType,
        error: "",
      });
      return;
    }
    setPreviewState({
      loading: true,
      fileData: "",
      fileName: item.fileName,
      mimeType: item.mimeType,
      error: "",
    });
    try {
      const res = await getFacultySubjectResourceFileApi(item.id, authToken);
      setPreviewState({
        loading: false,
        fileData: res.fileData || "",
        fileName: res.fileName || item.fileName,
        mimeType: res.mimeType || item.mimeType,
        error: "",
      });
    } catch (err) {
      setPreviewState({
        loading: false,
        fileData: "",
        fileName: item.fileName,
        mimeType: item.mimeType,
        error: err.message || "Unable to load preview.",
      });
    }
  };

  const handleClosePreview = () => {
    setIsLargePreview(false);
    setPreviewItem(null);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Remove this uploaded file?")) return;
    try {
      await deleteFacultySubjectResourceApi(id, authToken);
      setItems((prev) => prev.filter((item) => item.id !== id));
      if (previewItem?.id === id) handleClosePreview();
      showToast?.("Resource removed.");
    } catch (err) {
      showToast?.(err.message || "Unable to delete resource.");
    }
  };

  const isImg =
    parsedPreview.kind === "image" ||
    /^data:image\//i.test(previewState.fileData) ||
    /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(previewState.fileName);
  const isPdf =
    parsedPreview.kind === "pdf" ||
    /^data:application\/pdf/i.test(previewState.fileData) ||
    /\.pdf$/i.test(previewState.fileName);
  const isRichHtml = parsedPreview.kind === "html" && Boolean(parsedPreview.html);
  const canOpenLarge = Boolean(
    !previewState.loading &&
      !previewState.error &&
      !parsedPreview.parsing &&
      (isImg || (isPdf && previewBlobUrl) || isRichHtml),
  );

  const renderPreviewBody = () => {
    if (previewState.loading || parsedPreview.parsing) {
      return <div className="achievement-doc-empty">Loading preview...</div>;
    }
    if (previewState.error) {
      return <div className="achievement-doc-empty">{previewState.error}</div>;
    }
    if (isImg && previewState.fileData) {
      return (
        <div
          className={`achievement-doc-image-wrap ${
            isLargePreview ? "is-large" : ""
          }`}
        >
          <img
            src={previewState.fileData}
            alt={previewItem.title}
            className="achievement-doc-preview-img"
          />
        </div>
      );
    }
    if (isPdf && previewBlobUrl) {
      return (
        <iframe
          src={previewBlobUrl}
          title={previewItem.title}
          className="achievement-doc-preview-frame"
        />
      );
    }
    if (isRichHtml) {
      return (
        <iframe
          srcDoc={parsedPreview.html}
          sandbox=""
          title={previewItem.title}
          className="achievement-doc-preview-frame"
        />
      );
    }
    return (
      <div className="achievement-doc-file-card">
        <FileText size={20} />
        <span>
          Inline preview is not available for this file format (
          {previewState.fileName || previewItem.fileName}).
        </span>
      </div>
    );
  };

  const totalColumns = columns.length + 4;
  const summaryFields = previewItem ? previewSummaryItems(previewItem) : [];

  return (
    <div className="obe-tab-stack">
      <section className="subject-entry-section">
        <div className="subject-entry-heading">
          <div>
            <span className="subject-entry-kicker">{kicker}</span>
            <h3>{heading}</h3>
          </div>
          <span className="delivery-period-pill">
            {subject?.code} · {items.length} Uploaded
          </span>
        </div>

        {renderForm({ submitting, uploadEntries, UploadIcon: Upload })}
      </section>

      <section className="subject-entry-section">
        <div className="subject-entry-heading">
          <div>
            <span className="subject-entry-kicker">Uploaded Repository</span>
            <h3>{repositoryHeading}</h3>
          </div>
        </div>

        <div className="erp-table-responsive">
          <table className="erp-data-table obe-table subject-resource-table">
            <thead>
              <tr>
                <th className="subject-resource-col-sl">Sl. No.</th>
                {columns.map((col) => (
                  <th key={col}>{col}</th>
                ))}
                <th className="subject-resource-col-file">File Name</th>
                <th className="subject-resource-col-size">Size</th>
                <th className="subject-resource-col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={totalColumns}>
                    Loading {heading.toLowerCase()}...
                  </td>
                </tr>
              ) : errorMsg ? (
                <tr>
                  <td colSpan={totalColumns}>{errorMsg}</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={totalColumns}>{emptyText}</td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="subject-resource-col-sl">{idx + 1}</td>
                    {renderCells(item)}
                    <td className="subject-resource-col-file">{item.fileName}</td>
                    <td className="subject-resource-col-size">
                      {formatResourceFileSize(item.fileSize)}
                    </td>
                    <td className="subject-resource-col-actions">
                      <div className="subject-resource-row-actions">
                        <button
                          type="button"
                          className="btn-secondary-action subject-resource-view-btn"
                          onClick={() => handleOpenPreview(item)}
                        >
                          <Eye size={14} />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          className="obe-icon-remove subject-resource-delete-btn"
                          aria-label={`Delete ${item.title}`}
                          title="Delete"
                          onClick={() => handleDelete(item.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {previewItem && (
        <div
          className={`faculty-modal-overlay ${
            isLargePreview ? "subject-resource-large-overlay" : ""
          }`}
          role="dialog"
          aria-modal="true"
          onClick={handleClosePreview}
        >
          <div
            className={`faculty-modal-card achievement-details-modal ${
              isLargePreview ? "subject-resource-large-modal" : ""
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header-bar">
              <div className="subject-resource-modal-title">
                <h3>{previewItem.title}</h3>
                {isLargePreview && (
                  <span className="subject-resource-modal-file-pill">
                    {previewState.fileName || previewItem.fileName}
                  </span>
                )}
              </div>
              <div className="subject-resource-modal-header-controls">
                {isLargePreview && (
                  <button
                    type="button"
                    className="subject-resource-header-btn"
                    onClick={() => setIsLargePreview(false)}
                  >
                    <Minimize2 size={14} />
                    <span>Exit Large Screen</span>
                  </button>
                )}
                <button
                  type="button"
                  className="modal-close-btn"
                  aria-label="Close document preview"
                  onClick={handleClosePreview}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {isLargePreview ? (
              <div className="subject-resource-large-body">
                {renderPreviewBody()}
              </div>
            ) : (
              <>
                <div className="achievement-details-grid">
                  {summaryFields.map(([label, val]) => (
                    <div className="achievement-detail-item" key={label}>
                      <span>{label}</span>
                      <strong>{val || "—"}</strong>
                    </div>
                  ))}
                  <div className="achievement-detail-item achievement-doc-preview-card">
                    <div className="achievement-doc-preview-header">
                      <div>
                        <span>Document Preview</span>
                        <strong>
                          {previewState.fileName || previewItem.fileName}
                        </strong>
                      </div>
                      {canOpenLarge && (
                        <div className="achievement-doc-preview-actions">
                          <button
                            type="button"
                            className="btn-secondary-action subject-resource-open-btn"
                            onClick={() => setIsLargePreview(true)}
                          >
                            <Maximize2 size={14} />
                            <span>Open</span>
                          </button>
                        </div>
                      )}
                    </div>
                    {renderPreviewBody()}
                  </div>
                </div>
                <div className="modal-footer-bar">
                  <button
                    type="button"
                    className="btn-secondary-action"
                    onClick={handleClosePreview}
                  >
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
