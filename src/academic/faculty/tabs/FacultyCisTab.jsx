import React, { useEffect, useState } from "react";
import { Download, Upload, FileText, RefreshCw } from "lucide-react";
import Toast from "../../../common/Toast";
import {
  cisRequest,
  downloadCisTemplate,
  downloadSubmittedCis,
} from "../../../services/apiService";
import "./FacultyCisTab.css";
export default function FacultyCisTab({ subject, authToken }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [file, setFile] = useState(null),
    [toast, setToast] = useState(null),
    [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    let loading = false;
    async function load() {
      if (loading) return;
      loading = true;
      try {
        const r = await cisRequest(authToken, "/" + subject.allocation_id, {
          signal: c.signal,
        });
        if (!c.signal.aborted) {
          setData(r);
          setError("");
        }
      } catch (e) {
        if (!c.signal.aborted) setError(e.message);
      } finally {
        loading = false;
      }
    }
    load();
    const timer = setInterval(load, 20000);
    window.addEventListener("focus", load);
    return () => {
      c.abort();
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [authToken, subject.allocation_id, refresh]);
  const locked = ["Submitted", "Approved"].includes(data?.submission?.status);
  async function task(fn) {
    setBusy(true);
    try {
      await fn();
      setRefresh((v) => v + 1);
    } catch (e) {
      setToast({ message: e.message, type: "error" });
    } finally {
      setBusy(false);
    }
  }
  async function saveSource(source) {
    if (!source) return;
    if (!/\.(pdf|txt)$/i.test(source.name) || source.size > 5 * 1024 * 1024) {
      setToast({
        message: "Choose a PDF or TXT syllabus up to 5 MB.",
        type: "error",
      });
      return;
    }
    await task(async () => {
      const body = new FormData();
      body.append("document", source);
      await cisRequest(authToken, "/" + subject.allocation_id + "/source", {
        method: "POST",
        body,
      });
      setToast({
        message: "Syllabus saved for this subject.",
        type: "success",
      });
    });
  }
  return (
    <section className="faculty-cis">
      <div className="faculty-cis-heading">
        <FileText size={24} />
        <div>
          <h3>Course Information Sheet</h3>
          <p>
            {subject.code} · {subject.name} · {subject.academic_year} ·{" "}
            {subject.section}
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary-action"
          disabled={busy}
          onClick={() => setRefresh((v) => v + 1)}
          aria-label="Refresh CIS status"
        >
          <RefreshCw size={16} />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading CIS...</p>}
      {data && (
        <>
          <div className="faculty-cis-status">
            <strong>
              Status:{" "}
              {data.submission
                ? data.submission.status === "Submitted"
                  ? "Pending Approval"
                  : data.submission.status
                : "Not Submitted"}
            </strong>
            {data.submission && (
              <span>
                Revision {data.submission.revision} · {data.submission.fileName}
              </span>
            )}
          </div>
          {data.submission?.remarks && (
            <div className="faculty-cis-remarks">
              <strong>HOD Remarks</strong>
              <p>{data.submission.remarks}</p>
            </div>
          )}
          {!locked && (
            <>
              <div className="faculty-cis-step">
                <h4>1. Subject Syllabus</h4>
                <p>
                  {data.source
                    ? "Saved syllabus: " + data.source.fileName
                    : "Attach the syllabus used for this subject's lesson plan to prefill the CIS."}
                </p>
                {data.source?.needsExtraction && (
                  <p>
                    The saved syllabus will be extracted with AI when you
                    download the CIS. This may take a minute.
                  </p>
                )}
                {data.source?.mismatchWarning && (
                  <p role="status" className="faculty-cis-mismatch">{data.source.mismatchWarning}</p>
                )}
                {data.source && !data.source.needsExtraction && (
                  <p>
                    {data.source.modules} theory modules ·{" "}
                    {data.source.outcomes} course outcomes ·{" "}
                    {data.source.experiments} experiments
                  </p>
                )}
                {data.source &&
                  !data.source.needsExtraction &&
                  !data.source.outcomes && (
                    <p role="status">
                      No course outcomes were found. The document will contain
                      blank outcome rows for faculty entry.
                    </p>
                  )}
                <label className="faculty-cis-file-label">
                  {data.source ? "Replace Syllabus" : "Attach Syllabus"}
                  <input
                    type="file"
                    accept=".pdf,.txt"
                    disabled={busy}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      saveSource(f);
                    }}
                  />
                </label>
              </div>
              <div className="faculty-cis-step">
                <h4>2. Download and Complete in Word</h4>
                <p>
                  Download the prefilled CIS. Complete the blank fields,
                  mappings and checkboxes in Word, then save it as DOCX.
                </p>
                <button
                  type="button"
                  className="subject-submit-button"
                  disabled={busy || !data.source}
                  onClick={() =>
                    task(() =>
                      downloadCisTemplate(
                        authToken,
                        subject.allocation_id,
                        subject.code,
                      ),
                    )
                  }
                >
                  <Download size={16} /> Download Prefilled CIS.docx
                </button>
              </div>
              <div className="faculty-cis-step">
                <h4>3. Upload Completed CIS</h4>
                <label className="faculty-cis-file-label">
                  Completed Word Document
                  <input
                    type="file"
                    accept=".docx"
                    disabled={busy}
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                </label>
                <p>
                  DOCX only, up to 5 MB. The department HOD will review this
                  uploaded document.
                </p>
                <button
                  type="button"
                  className="subject-submit-button"
                  disabled={busy || !file}
                  onClick={() =>
                    task(async () => {
                      if (
                        !/\.docx$/i.test(file.name) ||
                        file.size > 5 * 1024 * 1024
                      )
                        throw Error("Choose a completed DOCX up to 5 MB.");
                      const body = new FormData();
                      body.append("document", file);
                      await cisRequest(
                        authToken,
                        "/" + subject.allocation_id + "/submit",
                        { method: "POST", body },
                      );
                      setFile(null);
                      setToast({
                        message: "CIS submitted to HOD for approval.",
                        type: "success",
                      });
                    })
                  }
                >
                  <Upload size={16} />
                  {busy
                    ? "Working..."
                    : data.submission?.status === "Rejected"
                      ? "Resubmit Corrected CIS"
                      : "Submit CIS for Approval"}
                </button>
              </div>
            </>
          )}
          {data.submission && (
            <div className="faculty-cis-step">
              <h4>Submitted Document</h4>
              <p>
                {locked
                  ? "The submitted CIS is view-only. Corrections can be uploaded after rejection."
                  : "Download your last submitted revision."}
              </p>
              <button
                type="button"
                className="btn-secondary-action"
                disabled={busy}
                onClick={() =>
                  task(async () => {
                    await downloadSubmittedCis(authToken, data.submission.id);
                  })
                }
              >
                <Download size={16} /> Download{" "}
                {data.submission.status === "Approved"
                  ? "Approved"
                  : "Submitted"}{" "}
                CIS
              </button>
            </div>
          )}
        </>
      )}
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
    </section>
  );
}
