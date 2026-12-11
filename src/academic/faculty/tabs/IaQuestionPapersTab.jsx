import React, { useState } from "react";
import SubjectResourceWorkspace, {
  readResourceFileSelection,
} from "../components/SubjectResourceWorkspace";

const IA_OPTIONS = ["IA1", "IA2"];

const IA_UPLOAD_SLOTS = [
  { key: "questionPaper", label: "Question Paper", fieldTitle: "Question Paper" },
  { key: "scheme", label: "Scheme", fieldTitle: "Scheme" },
  { key: "scrutiny", label: "Scrutiny", fieldTitle: "Scrutiny" },
  { key: "assessment", label: "Assessment", fieldTitle: "Assessment" },
];

export default function IaQuestionPapersTab({
  subject,
  authToken,
  facultyId,
  showToast,
}) {
  const [selectedIa, setSelectedIa] = useState("IA1");
  const [slotFiles, setSlotFiles] = useState({
    questionPaper: null,
    scheme: null,
    scrutiny: null,
    assessment: null,
  });

  const handleSlotFilePick = (slotKey, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    readResourceFileSelection(file, showToast, (picked) => {
      setSlotFiles((prev) => ({ ...prev, [slotKey]: picked }));
    });
  };

  const selectedCount = IA_UPLOAD_SLOTS.filter(
    (slot) => Boolean(slotFiles[slot.key]?.dataUrl),
  ).length;

  return (
    <SubjectResourceWorkspace
      category="ia_question_papers"
      kicker="Internal Assessment Bank"
      heading="IA Question Papers"
      repositoryHeading="Saved IA Documents"
      emptyText="No IA question papers or assessment files uploaded yet."
      columns={["IA", "Document Type"]}
      renderCells={(item) => (
        <>
          <td>
            <span className="delivery-period-pill">{item.subLabel || "—"}</span>
          </td>
          <td>
            <strong>{item.title}</strong>
          </td>
        </>
      )}
      previewSummaryItems={(item) => [
        ["IA Assessment", item.subLabel],
        ["Document Type", item.title],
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
            const chosenSlots = IA_UPLOAD_SLOTS.filter(
              (slot) => Boolean(slotFiles[slot.key]?.dataUrl),
            );
            if (chosenSlots.length === 0) {
              showToast?.("Please select at least one file before submitting.");
              return;
            }
            const entries = chosenSlots.map((slot) => ({
              title: slot.label,
              subLabel: selectedIa,
              description: `${selectedIa} - ${slot.label}`,
              file: slotFiles[slot.key],
            }));
            const ok = await uploadEntries(
              entries,
              `Uploaded ${entries.length} document${entries.length === 1 ? "" : "s"} for ${selectedIa}.`,
            );
            if (ok) {
              setSlotFiles({
                questionPaper: null,
                scheme: null,
                scrutiny: null,
                assessment: null,
              });
            }
          }}
        >
          <div className="subject-resource-grid">
            <label>
              Select IA
              <select
                value={selectedIa}
                onChange={(e) => setSelectedIa(e.target.value)}
              >
                {IA_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            {IA_UPLOAD_SLOTS.map((slot) => {
              const picked = slotFiles[slot.key];
              const inputId = `iaqp-upload-${slot.key}`;
              return (
                <label key={slot.key}>
                  {slot.fieldTitle}
                  <div className="subject-resource-file-row">
                    <label
                      htmlFor={inputId}
                      className="btn-secondary-action subject-resource-upload-btn"
                    >
                      <UploadIcon size={14} />
                      <span>{picked ? picked.name : "Choose File"}</span>
                    </label>
                    <input
                      id={inputId}
                      type="file"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                      onChange={(e) => handleSlotFilePick(slot.key, e)}
                    />
                  </div>
                </label>
              );
            })}
          </div>

          <div className="subject-form-actions">
            <button
              type="submit"
              className="subject-submit-button"
              disabled={submitting || selectedCount === 0}
            >
              <UploadIcon size={15} />
              <span>
                {submitting ? "Uploading..." : `Upload ${selectedIa} Files`}
              </span>
            </button>
          </div>
        </form>
      )}
    />
  );
}
