import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  Eye,
  Loader2,
  Mail,
  Search,
  Users,
  X,
} from "lucide-react";
import FacultyNotificationCard from "../../../common/FacultyNotificationCard";
import {
  notificationTime,
  createMessagePreviewMeta,
} from "../../../utils/messagePresentation";
import {
  getMessageClassesApi,
  getMessageClassRosterApi,
  sendFacultyMessageApi,
  getFacultyMessagesApi,
} from "../../../services/apiService";
import "./FacultyMessageTab.css";

export default function FacultyMessageTab({
  authToken,
  facultyDisplayName,
  showToast,
}) {
  const [classId, setClassId] = useState("");
  const [mode, setMode] = useState("all");
  const [selectedUsns, setSelectedUsns] = useState([]);
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState(null);
  const [classesState, setClassesState] = useState({
    key: "",
    items: [],
    error: "",
  });
  const [classReload, setClassReload] = useState(0);
  const [rosterState, setRosterState] = useState({
    key: "",
    students: [],
    error: "",
  });
  const [rosterReload, setRosterReload] = useState(0);
  const [historyState, setHistoryState] = useState({
    key: "",
    messages: [],
    error: "",
  });
  const [historyReload, setHistoryReload] = useState(0);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const requestRef = useRef(null);
  const classesKey = `${authToken}|${classReload}`;
  const historyKey = `${authToken}|${historyReload}`;
  const rosterKey = `${authToken}|${classId}|${rosterReload}`;
  const classesLoading = classesState.key !== classesKey;
  const classes = classesState.key === classesKey ? classesState.items : [];
  const classesError =
    classesState.key === classesKey ? classesState.error : "";
  const historyLoading = historyState.key !== historyKey;
  const sentMessages = historyState.messages;
  const rosterLoading = Boolean(classId && rosterState.key !== rosterKey);
  const rosterError = rosterState.key === rosterKey ? rosterState.error : "";
  useEffect(() => {
    const controller = new AbortController();
    getMessageClassesApi(authToken, controller.signal)
      .then((items) => {
        const mapped = items.map((item) => ({
          ...item,
          id: String(item.id),
          code: item.subject_code,
          name: item.subject_name,
          academicYear: item.academic_year,
        }));
        setClassesState({ key: classesKey, items: mapped, error: "" });
        setClassId((current) =>
          mapped.some((item) => item.id === current) ? current : "",
        );
      })
      .catch((error) => {
        if (error.name !== "AbortError")
          setClassesState({ key: classesKey, items: [], error: error.message });
      });
    return () => controller.abort();
  }, [authToken, classesKey]);
  useEffect(() => {
    if (!classId) return;
    const controller = new AbortController();
    getMessageClassRosterApi(classId, authToken, controller.signal)
      .then((students) =>
        setRosterState({ key: rosterKey, students, error: "" }),
      )
      .catch((error) => {
        if (error.name !== "AbortError")
          setRosterState({
            key: rosterKey,
            students: [],
            error: error.message,
          });
      });
    return () => controller.abort();
  }, [authToken, classId, rosterKey]);
  useEffect(() => {
    const controller = new AbortController();
    getFacultyMessagesApi(authToken, controller.signal)
      .then((messages) =>
        setHistoryState({ key: historyKey, messages, error: "" }),
      )
      .catch((error) => {
        if (error.name !== "AbortError")
          setHistoryState((current) => ({
            ...current,
            key: historyKey,
            error: error.message,
          }));
      });
    return () => controller.abort();
  }, [authToken, historyKey]);
  const dialog = useRef(null);
  const activeClass = classes.find((item) => item.id === classId);
  const roster =
    activeClass && rosterState.key === rosterKey ? rosterState.students : [];
  const filtered = roster.filter((student) =>
    `${student.usn} ${student.name}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const recipients =
    mode === "all"
      ? roster
      : roster.filter((student) => selectedUsns.includes(student.usn));
  const toggle = (usn) =>
    setSelectedUsns((current) =>
      current.includes(usn)
        ? current.filter((value) => value !== usn)
        : [...current, usn],
    );

  const review = (event) => {
    event.preventDefault();
    if (!activeClass || !recipients.length || !body.trim()) return;
    const fingerprint = JSON.stringify({
      classId,
      mode,
      selected: mode === "all" ? [] : [...selectedUsns].sort(),
      title: title.trim(),
      body: body.trim(),
    });
    if (requestRef.current?.fingerprint !== fingerprint)
      requestRef.current = { fingerprint, ...createMessagePreviewMeta() };
    setSendError("");
    setPreview({
      ...requestRef.current,
      allocationId: Number(classId),
      faculty_name: facultyDisplayName || "Faculty",
      subject: title.trim(),
      body: body.trim(),
      subject_code: activeClass.code,
      subject_name: activeClass.name,
      section: activeClass.section,
      semester: activeClass.semester,
      academic_year: activeClass.academicYear,
      is_read: false,
      recipients: [...recipients],
      mode,
    });
    dialog.current.showModal();
  };
  const sendMessage = async () => {
    if (sending || !preview) return;
    setSending(true);
    setSendError("");
    try {
      const result = await sendFacultyMessageApi(
        {
          allocationId: preview.allocationId,
          requestId: preview.id,
          subject: preview.subject,
          body: preview.body,
          recipientMode: preview.mode,
          recipients:
            preview.mode === "selected"
              ? preview.recipients.map((student) => student.usn)
              : [],
        },
        authToken,
      );
      dialog.current.close();
      setTitle("");
      setBody("");
      setSelectedUsns([]);
      setPreview(null);
      requestRef.current = null;
      setHistoryReload((value) => value + 1);
      showToast?.(result.message);
    } catch (error) {
      setSendError(
        error.message ||
          "Message delivery could not be confirmed. Retry to check the same request without sending a duplicate.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="portal-messaging faculty-messaging-ui">
      <header className="portal-messaging-banner">
        <div>
          <h2>Message Students</h2>
          <p>Share announcements with students in your allotted subjects.</p>
        </div>
      </header>
      {classesError ? (
        <div className="portal-messaging-notice" role="alert">
          <span>{classesError}</span>
          <button
            type="button"
            className="portal-messaging-link"
            onClick={() => setClassReload((value) => value + 1)}
          >
            Try Again
          </button>
        </div>
      ) : !classesLoading && !classes.length ? (
        <div className="portal-messaging-notice">
          No subjects have been allotted to you yet. Ask your HOD to complete
          subject allotment before messaging students.
        </div>
      ) : null}
      <form className="portal-messaging-panel" onSubmit={review}>
        <div className="portal-messaging-heading">
          <h3>Compose a Message</h3>
          <span className="portal-messaging-badge">
            {recipients.length} recipients
          </span>
        </div>
        <div className="portal-messaging-field">
          <label htmlFor="faculty-message-class">
            Allotted Subject &amp; Class <span>*</span>
          </label>
          <select
            id="faculty-message-class"
            required
            value={classId}
            disabled={classesLoading || !classes.length}
            onChange={(event) => {
              setClassId(event.target.value);
              setSelectedUsns([]);
              setQuery("");
            }}
          >
            <option value="">
              {classesLoading
                ? "Loading allotted classes..."
                : "Select an allotted subject and class"}
            </option>
            {classes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code} - {item.name} | {item.section} | {item.academicYear}
              </option>
            ))}
          </select>
        </div>
        {activeClass && (
          <div className="faculty-message-class-summary">
            <BookOpen size={18} />
            <div>
              <strong>{activeClass.name}</strong>
              <span>
                Semester {activeClass.semester} | {activeClass.section} |{" "}
                {activeClass.academicYear}
              </span>
            </div>
            <span>{roster.length} students</span>
          </div>
        )}
        {activeClass &&
          (rosterLoading ? (
            <div className="portal-messaging-notice" role="status">
              <Loader2 size={17} className="animate-spin" />
              Loading registered students...
            </div>
          ) : rosterError ? (
            <div className="portal-messaging-notice" role="alert">
              <span>{rosterError}</span>
              <button
                type="button"
                className="portal-messaging-link"
                onClick={() => setRosterReload((value) => value + 1)}
              >
                Refresh Roster
              </button>
            </div>
          ) : !roster.length ? (
            <div className="portal-messaging-notice">
              No registered students match this subject's semester, section and
              academic year.
            </div>
          ) : null)}
        <fieldset className="faculty-message-audience">
          <legend>Who should receive this message?</legend>
          <div className="faculty-message-modes">
            <label className={mode === "all" ? "is-selected" : ""}>
              <input
                type="radio"
                name="faculty-message-mode"
                checked={mode === "all"}
                onChange={() => setMode("all")}
              />
              <div>
                <strong>Entire Class</strong>
                <small>All students in the selected subject and section</small>
              </div>
            </label>
            <label className={mode === "selected" ? "is-selected" : ""}>
              <input
                type="radio"
                name="faculty-message-mode"
                checked={mode === "selected"}
                onChange={() => setMode("selected")}
              />
              <div>
                <strong>Selected Students</strong>
                <small>Choose students from the allotted class roster</small>
              </div>
            </label>
          </div>
        </fieldset>
        {mode === "selected" && (
          <section
            className="faculty-message-roster"
            aria-label="Student recipients"
          >
            <div className="faculty-message-roster-heading">
              <strong>Choose Students</strong>
              <span>
                {selectedUsns.length} of {roster.length} selected
              </span>
            </div>
            <div className="faculty-message-search">
              <Search size={17} />
              <input
                type="search"
                aria-label="Search students by name or USN"
                placeholder="Search by name or USN"
                disabled={!activeClass || rosterLoading || !!rosterError}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            {activeClass ? (
              <>
                <div className="faculty-message-roster-actions">
                  <button
                    type="button"
                    className="portal-messaging-link"
                    disabled={!filtered.length}
                    onClick={() =>
                      setSelectedUsns((current) => [
                        ...new Set([
                          ...current,
                          ...filtered.map((student) => student.usn),
                        ]),
                      ])
                    }
                  >
                    Select {query.trim() ? "matching" : "all"}
                  </button>
                  <button
                    type="button"
                    className="portal-messaging-link"
                    disabled={!selectedUsns.length}
                    onClick={() => setSelectedUsns([])}
                  >
                    Clear selection
                  </button>
                </div>
                <div className="faculty-message-students">
                  {filtered.length ? (
                    filtered.map((student) => (
                      <label key={student.usn}>
                        <input
                          type="checkbox"
                          checked={selectedUsns.includes(student.usn)}
                          onChange={() => toggle(student.usn)}
                        />
                        <div>
                          <strong>{student.name}</strong>
                          <span>{student.usn}</span>
                        </div>
                        {selectedUsns.includes(student.usn) && (
                          <Check size={17} aria-hidden="true" />
                        )}
                      </label>
                    ))
                  ) : (
                    <p>No students match your search.</p>
                  )}
                </div>
              </>
            ) : (
              <p className="faculty-message-roster-placeholder">
                Select an allotted subject to see its student roster.
              </p>
            )}
          </section>
        )}
        <div className="faculty-message-compose-fields">
          <div className="portal-messaging-field">
            <label htmlFor="faculty-message-title">
              Message Title <small>(Optional)</small>
            </label>
            <input
              id="faculty-message-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={160}
              placeholder="e.g. IA 1 revision and preparation"
            />
            <small>{title.length}/160 characters</small>
          </div>
          <div className="portal-messaging-field">
            <label htmlFor="faculty-message-body">
              Message <span>*</span>
            </label>
            <textarea
              id="faculty-message-body"
              rows={7}
              required
              maxLength={4000}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Write your announcement or instructions..."
            />
            <small>
              {body.length}/4,000 characters | Students receive this as a
              notification and cannot reply.
            </small>
          </div>
        </div>
        <div className="faculty-message-recipient-summary">
          <Users size={17} />
          <span>
            {!activeClass
              ? "Choose an allotted subject and class to continue."
              : mode === "all"
                ? `To: all ${roster.length} students in ${activeClass.code}, ${activeClass.section}`
                : `To: ${recipients.length} selected student${recipients.length === 1 ? "" : "s"} in ${activeClass.code}, ${activeClass.section}`}
          </span>
        </div>
        <div className="portal-messaging-actions">
          <button
            type="button"
            className="portal-messaging-secondary"
            disabled={!title && !body}
            onClick={() => {
              setTitle("");
              setBody("");
            }}
          >
            Clear Draft
          </button>
          <button
            type="submit"
            className="portal-messaging-primary"
            disabled={
              !activeClass ||
              rosterLoading ||
              !!rosterError ||
              !recipients.length ||
              !body.trim()
            }
          >
            <Eye size={17} />
            Review Message
          </button>
        </div>
      </form>
      <section className="portal-messaging-panel">
        <div className="portal-messaging-heading">
          <h3>Sent Messages</h3>
          <span className="portal-messaging-badge">{sentMessages.length}</span>
        </div>
        {historyLoading ? (
          <div className="portal-messaging-empty" role="status">
            <Loader2 size={24} className="animate-spin" />
            Loading sent messages...
          </div>
        ) : historyState.error ? (
          <div className="portal-messaging-empty" role="alert">
            <p>{historyState.error}</p>
            <button
              type="button"
              className="portal-messaging-secondary"
              onClick={() => setHistoryReload((value) => value + 1)}
            >
              Refresh History
            </button>
          </div>
        ) : sentMessages.length ? (
          <div className="faculty-message-preview-history">
            {sentMessages.map((item) => (
              <article key={item.id}>
                <div>
                  <strong>{item.subject || "Message from faculty"}</strong>
                  <time>{notificationTime(item.sent_at)}</time>
                </div>
                <p>
                  {item.subject_code} | {item.section} | {item.academic_year} |{" "}
                  {item.recipient_count} recipients
                </p>
                <p className="faculty-message-history-body">{item.body}</p>
                <span className="portal-messaging-badge">
                  {item.recipient_mode === "all"
                    ? "Entire Class"
                    : "Selected Students"}{" "}
                  | {item.read_count}/{item.recipient_count} read
                </span>
                <details className="faculty-message-review-recipients">
                  <summary>View recipients ({item.recipient_count})</summary>
                  <ul>
                    {item.recipients.map((student) => (
                      <li key={student.usn}>
                        {student.name} <span>{student.usn}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              </article>
            ))}
          </div>
        ) : (
          <div className="portal-messaging-empty">
            <Mail size={30} />
            <h3>No messages sent yet</h3>
            <p>Sent notifications and their recipients will appear here.</p>
          </div>
        )}
      </section>
      <dialog
        ref={dialog}
        onCancel={(event) => {
          if (sending) event.preventDefault();
        }}
        className="portal-message-dialog"
        aria-labelledby="faculty-review-title"
      >
        <header className="portal-message-dialog-heading">
          <h2 id="faculty-review-title">Review Student Notification</h2>
          <button
            type="button"
            className="portal-message-close"
            onClick={() => dialog.current.close()}
            aria-label="Close preview"
            disabled={sending}
          >
            <X size={21} />
          </button>
        </header>
        {preview && (
          <>
            <div className="portal-message-dialog-body">
              <p className="faculty-message-review-audience">
                <strong>
                  {preview.mode === "all"
                    ? "Entire class"
                    : "Selected students"}
                </strong>{" "}
                | {preview.recipients.length} recipient
                {preview.recipients.length === 1 ? "" : "s"} | {preview.section}
              </p>
              {sendError && (
                <p className="faculty-message-send-error" role="alert">
                  {sendError}
                </p>
              )}
              <FacultyNotificationCard message={preview} expanded preview />
              <details className="faculty-message-review-recipients">
                <summary>View recipients ({preview.recipients.length})</summary>
                <ul>
                  {preview.recipients.map((student) => (
                    <li key={student.usn}>
                      {student.name} <span>{student.usn}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
            <footer className="portal-message-dialog-footer">
              <span>
                Students receive an in-app notification and cannot reply.
              </span>
              <div className="faculty-message-review-actions">
                <button
                  type="button"
                  className="portal-messaging-secondary"
                  onClick={() => dialog.current.close()}
                  disabled={sending}
                >
                  Back to Edit
                </button>
                <button
                  type="button"
                  className="portal-messaging-primary"
                  onClick={sendMessage}
                  disabled={sending}
                >
                  {sending ? "Sending..." : "Send Message"}
                </button>
              </div>
            </footer>
          </>
        )}
      </dialog>
    </div>
  );
}
