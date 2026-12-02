import React, { useState, useEffect } from "react";
import { Mail } from "lucide-react";
import {
  sendFacultyMessageApi,
  getFacultyMessagesApi,
} from "../../../services/apiService";

const SAMPLE_STUDENT_USNS = [
  "4JK26CS001",
  "4JK26CS002",
  "4JK26CS003",
  "4JK26CS004",
  "4JK26CS005",
  "4JK26CS006",
  "4JK26CS007",
  "4JK26CS008",
];

export default function FacultyMessageTab({
  profileData,
  facultyDisplayName,
  showToast,
}) {
  const [messageRecipientMode, setMessageRecipientMode] = useState("all");
  const [selectedMessageUsns, setSelectedMessageUsns] = useState([]);
  const [messageUsnQuery, setMessageUsnQuery] = useState("");
  const [isMessageUsnDropdownOpen, setIsMessageUsnDropdownOpen] =
    useState(false);
  const [messageSubject, setMessageSubject] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [sentMessages, setSentMessages] = useState([]);

  useEffect(() => {
    if (!profileData.facultyId) return;
    getFacultyMessagesApi(profileData.facultyId)
      .then((messages) =>
        setSentMessages(
          messages.map((message) => ({
            ...message,
            sentAt: message.sentAt
              ? new Date(message.sentAt).toLocaleString()
              : "",
          })),
        ),
      )
      .catch(() => setSentMessages([]));
  }, [profileData.facultyId]);

  const filteredMessageUsns = SAMPLE_STUDENT_USNS.filter(
    (usn) =>
      !selectedMessageUsns.includes(usn) &&
      usn.toLowerCase().includes(messageUsnQuery.trim().toLowerCase()),
  );

  const handleSendMessage = async (event) => {
    event.preventDefault();
    const body = messageBody.trim();
    if (!body) {
      showToast("Enter a message before sending.");
      return;
    }
    if (
      messageRecipientMode === "selected" &&
      selectedMessageUsns.length === 0
    ) {
      showToast("Select at least one student USN.");
      return;
    }

    try {
      await sendFacultyMessageApi({
        facultyId: profileData.facultyId,
        facultyName: facultyDisplayName,
        department: profileData.department,
        subject: messageSubject.trim(),
        body,
        recipientMode: messageRecipientMode,
        recipients:
          messageRecipientMode === "all" ? [] : [...selectedMessageUsns],
      });
      const messages = await getFacultyMessagesApi(profileData.facultyId);
      setSentMessages(
        messages.map((message) => ({
          ...message,
          sentAt: message.sentAt
            ? new Date(message.sentAt).toLocaleString()
            : new Date().toLocaleString(),
        })),
      );
      setMessageSubject("");
      setMessageBody("");
      setSelectedMessageUsns([]);
      showToast("Message sent successfully.");
    } catch (err) {
      showToast(err.message || "Failed to send message.");
    }
  };

  return (
    <section className="erp-card-container faculty-message-page">
      <div className="erp-card-toolbar">
        <div>
          <h2 className="toolbar-heading">Message Students</h2>
          <p className="toolbar-subheading">
            Compose a message for all students or selected USNs.
          </p>
        </div>
      </div>

      <div className="message-page-content">
        <form className="message-composer" onSubmit={handleSendMessage}>
          <div className="message-section-heading">
            <h3>Recipients</h3>
            <span>Choose who should receive this message.</span>
          </div>

          <div className="message-recipient-modes">
            <label
              className={`message-recipient-mode ${messageRecipientMode === "all" ? "active" : ""}`}
            >
              <input
                type="radio"
                name="message-recipient-mode"
                value="all"
                checked={messageRecipientMode === "all"}
                onChange={() => setMessageRecipientMode("all")}
              />
              <span>
                <strong>All Students</strong>
                <small>Send to the entire student body</small>
              </span>
            </label>

            <label
              className={`message-recipient-mode ${messageRecipientMode === "selected" ? "active" : ""}`}
            >
              <input
                type="radio"
                name="message-recipient-mode"
                value="selected"
                checked={messageRecipientMode === "selected"}
                onChange={() => setMessageRecipientMode("selected")}
              />
              <span>
                <strong>Select by USN</strong>
                <small>Choose specific student recipients</small>
              </span>
            </label>
          </div>

          {messageRecipientMode === "selected" && (
            <div className="message-usn-picker">
              <div className="message-section-heading">
                <h3>Student USNs</h3>
                <span>{selectedMessageUsns.length} selected</span>
              </div>
              {selectedMessageUsns.length > 0 && (
                <div className="message-selected-usns">
                  {selectedMessageUsns.map((usn) => (
                    <span className="message-selected-usn" key={usn}>
                      {usn}
                      <button
                        type="button"
                        aria-label={`Remove ${usn}`}
                        onClick={() =>
                          setSelectedMessageUsns((previous) =>
                            previous.filter(
                              (selectedUsn) => selectedUsn !== usn,
                            ),
                          )
                        }
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="message-usn-dropdown">
                <input
                  type="search"
                  className="pub-form-input"
                  role="combobox"
                  aria-label="Search student USN"
                  aria-autocomplete="list"
                  aria-expanded={isMessageUsnDropdownOpen}
                  aria-controls="faculty-message-usn-options"
                  placeholder="Search or select a student USN"
                  value={messageUsnQuery}
                  onFocus={() => setIsMessageUsnDropdownOpen(true)}
                  onBlur={() => setIsMessageUsnDropdownOpen(false)}
                  onChange={(event) => setMessageUsnQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape")
                      setIsMessageUsnDropdownOpen(false);
                  }}
                />
                {isMessageUsnDropdownOpen && (
                  <div
                    className="message-usn-options"
                    id="faculty-message-usn-options"
                    role="listbox"
                    aria-label="Available student USNs"
                  >
                    {filteredMessageUsns.length > 0 ? (
                      filteredMessageUsns.map((usn) => (
                        <button
                          type="button"
                          className="message-usn-option"
                          role="option"
                          aria-selected="false"
                          key={usn}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            setSelectedMessageUsns((previous) => [
                              ...previous,
                              usn,
                            ]);
                            setMessageUsnQuery("");
                          }}
                        >
                          {usn}
                        </button>
                      ))
                    ) : (
                      <p className="message-usn-no-results">
                        No matching USNs found.
                      </p>
                    )}
                  </div>
                )}
              </div>
              <p className="message-sample-note">
                Sample USNs are shown for now; student recipients will be loaded
                from the roster later.
              </p>
            </div>
          )}

          <div className="message-composer-fields">
            <div className="pub-form-field">
              <label
                className="pub-field-label"
                htmlFor="faculty-message-subject"
              >
                Subject (optional)
              </label>
              <input
                id="faculty-message-subject"
                type="text"
                className="pub-form-input"
                value={messageSubject}
                onChange={(event) => setMessageSubject(event.target.value)}
                placeholder="Enter a subject"
              />
            </div>

            <div className="pub-form-field">
              <label className="pub-field-label" htmlFor="faculty-message-body">
                Message
              </label>
              <textarea
                id="faculty-message-body"
                className="pub-form-input"
                rows={6}
                required
                value={messageBody}
                onChange={(event) => setMessageBody(event.target.value)}
                placeholder="Type your message to students..."
              />
            </div>
          </div>

          <div className="message-composer-actions">
            <span>Messages are sent through the AJIET ERP database.</span>
            <button type="submit" className="btn-primary-action">
              <Mail size={15} />
              <span>Send Message</span>
            </button>
          </div>
        </form>

        <section className="message-history">
          <div className="message-section-heading">
            <h3>Sent Messages</h3>
            <span>{sentMessages.length}</span>
          </div>
          {sentMessages.length ? (
            <div className="message-history-list">
              {sentMessages.map((message) => (
                <article className="message-history-item" key={message.id}>
                  <div className="message-history-meta">
                    <strong>
                      {message.recipientMode === "all"
                        ? "All Students"
                        : `${message.recipients.length} selected USN${message.recipients.length === 1 ? "" : "s"}`}
                    </strong>
                    <time>{message.sentAt}</time>
                  </div>
                  {message.subject && <h4>{message.subject}</h4>}
                  <p>{message.body}</p>
                  {message.recipientMode === "selected" && (
                    <div className="message-history-usns">
                      {message.recipients.join(", ")}
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <p className="message-history-empty">
              No messages have been composed yet.
            </p>
          )}
        </section>
      </div>
    </section>
  );
}
