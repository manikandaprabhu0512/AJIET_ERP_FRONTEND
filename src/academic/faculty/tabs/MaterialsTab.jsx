import React, { useState } from "react";
import SubjectResourceWorkspace, {
  readResourceFileSelection,
} from "../components/SubjectResourceWorkspace";

const MATERIAL_UPLOAD_SLOTS = [
  { key: "notes", label: "Notes", fieldTitle: "Notes" },
  {
    key: "questionBank",
    label: "Question Bank with Solution",
    fieldTitle: "Question Bank with Solution",
  },
  { key: "tutorials", label: "Tutorials", fieldTitle: "Tutorials" },
  {
    key: "assignment1",
    label: "Assignment 1 Questions with Solution",
    fieldTitle: "Assignment 1 Questions with Solution",
  },
  {
    key: "assignment2",
    label: "Assignment 2 Questions with Solution",
    fieldTitle: "Assignment 2 Questions with Solution",
  },
];

export default function MaterialsTab({
  subject,
  authToken,
  facultyId,
  showToast,
}) {
  const [slotFiles, setSlotFiles] = useState({
    notes: null,
    questionBank: null,
    tutorials: null,
    assignment1: null,
    assignment2: null,
  });

  const handleFilePick = (slotKey, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    readResourceFileSelection(file, showToast, (picked) => {
      setSlotFiles((prev) => ({ ...prev, [slotKey]: picked }));
    });
  };

  const selectedCount = MATERIAL_UPLOAD_SLOTS.filter(
    (slot) => Boolean(slotFiles[slot.key]?.dataUrl),
  ).length;

  return (
    <SubjectResourceWorkspace
      category="materials"
      kicker="Course Learning Materials"
      heading="Materials"
      repositoryHeading="Saved Materials"
      emptyText="No study materials uploaded for this subject yet."
      columns={["Material Type"]}
      renderCells={(item) => (
        <td>
          <strong>{item.title}</strong>
        </td>
      )}
      previewSummaryItems={(item) => [
        ["Material Type", item.title],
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
            const chosenSlots = MATERIAL_UPLOAD_SLOTS.filter(
              (slot) => Boolean(slotFiles[slot.key]?.dataUrl),
            );
            if (chosenSlots.length === 0) {
              showToast?.("Please select at least one material file.");
              return;
            }
            const entries = chosenSlots.map((slot) => ({
              title: slot.label,
              subLabel: slot.label,
              description: "",
              file: slotFiles[slot.key],
            }));
            const ok = await uploadEntries(
              entries,
              `Uploaded ${entries.length} material file${entries.length === 1 ? "" : "s"}.`,
            );
            if (ok) {
              setSlotFiles({
                notes: null,
                questionBank: null,
                tutorials: null,
                assignment1: null,
                assignment2: null,
              });
            }
          }}
        >
          <div className="subject-resource-grid">
            {MATERIAL_UPLOAD_SLOTS.map((slot) => {
              const picked = slotFiles[slot.key];
              const inputId = `material-file-${slot.key}`;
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
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
                      onChange={(e) => handleFilePick(slot.key, e)}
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
              <span>{submitting ? "Uploading..." : "Upload Materials"}</span>
            </button>
          </div>
        </form>
      )}
    />
  );
}
