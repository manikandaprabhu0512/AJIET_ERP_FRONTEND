import React, { useState } from "react";
import SubjectResourceWorkspace, {
  readResourceFileSelection,
} from "../components/SubjectResourceWorkspace";

const VTU_YEARS = Array.from({ length: 10 }, (_, idx) =>
  String(new Date().getFullYear() + 1 - idx),
);

const VTU_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function parseVtuYearMonth(subLabel) {
  const parts = String(subLabel || "").trim().split(/\s+/);
  if (parts.length >= 2 && /^\d{4}$/.test(parts[parts.length - 1])) {
    return {
      month: parts.slice(0, -1).join(" "),
      year: parts[parts.length - 1],
    };
  }
  return { month: parts[0] || "—", year: parts[1] || "—" };
}

export default function VtuQuestionPapersTab({
  subject,
  authToken,
  facultyId,
  showToast,
}) {
  const [vtuYear, setVtuYear] = useState(() => String(new Date().getFullYear()));
  const [vtuMonth, setVtuMonth] = useState("June");
  const [selectedFile, setSelectedFile] = useState(null);

  const handleFilePick = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    readResourceFileSelection(
      file,
      showToast,
      (picked) => setSelectedFile(picked),
      { pdfOnly: true },
    );
  };

  return (
    <SubjectResourceWorkspace
      category="vtu_question_papers"
      kicker="University Exam Archive"
      heading="VTU Question Papers"
      repositoryHeading="Saved VTU Question Papers"
      emptyText="No VTU question papers uploaded for this subject yet."
      columns={["Year", "Month"]}
      renderCells={(item) => {
        const meta = parseVtuYearMonth(item.subLabel);
        return (
          <>
            <td>
              <span className="delivery-period-pill">{meta.year}</span>
            </td>
            <td>
              <strong>{meta.month}</strong>
            </td>
          </>
        );
      }}
      previewSummaryItems={(item) => [
        ["Year & Month", item.subLabel],
        ["File Name", item.fileName],
      ]}
      subject={subject}
      authToken={authToken}
      facultyId={facultyId}
      showToast={showToast}
      renderForm={({ submitting, uploadEntries, UploadIcon }) => (
        <form
          className="subject-resource-form"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!selectedFile?.dataUrl) {
              showToast?.("Please select a PDF file.");
              return;
            }
            const ok = await uploadEntries(
              [
                {
                  title: `${subject?.code || "VTU"} Question Paper (${vtuMonth} ${vtuYear})`,
                  subLabel: `${vtuMonth} ${vtuYear}`,
                  description: "",
                  file: selectedFile,
                },
              ],
              "VTU Question Paper uploaded successfully.",
            );
            if (ok) setSelectedFile(null);
          }}
        >
          <div className="subject-resource-grid">
            <label>
              Year *
              <select
                value={vtuYear}
                onChange={(e) => setVtuYear(e.target.value)}
              >
                {VTU_YEARS.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Month *
              <select
                value={vtuMonth}
                onChange={(e) => setVtuMonth(e.target.value)}
              >
                {VTU_MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <label>
              PDF * (up to 3 MB)
              <div className="subject-resource-file-row">
                <label
                  htmlFor="vtu-resource-pdf"
                  className="btn-secondary-action subject-resource-upload-btn"
                >
                  <UploadIcon size={14} />
                  <span>{selectedFile ? selectedFile.name : "Choose PDF"}</span>
                </label>
                <input
                  id="vtu-resource-pdf"
                  type="file"
                  accept=".pdf"
                  onChange={handleFilePick}
                />
              </div>
            </label>
          </div>

          <div className="subject-form-actions">
            <button
              type="submit"
              className="subject-submit-button"
              disabled={submitting || !selectedFile?.dataUrl}
            >
              <UploadIcon size={15} />
              <span>
                {submitting ? "Uploading..." : "Upload VTU Question Paper"}
              </span>
            </button>
          </div>
        </form>
      )}
    />
  );
}
