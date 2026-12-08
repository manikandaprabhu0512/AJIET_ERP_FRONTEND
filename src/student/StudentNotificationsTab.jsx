import { useRef, useState } from "react";
import { Bell, CheckCheck, Loader2, Search, X } from "lucide-react";
import FacultyNotificationCard from "../common/FacultyNotificationCard";
import { notificationIsRead } from "../utils/messagePresentation";
import Toast from "../common/Toast";
import "./StudentNotificationsTab.css";

export default function StudentNotificationsTab({
  messages = [],
  loading = false,
  error = "",
  onRetry,
  onMarkRead,
}) {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState([]);
  const [actionError, setActionError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const dialog = useRef(null);
  const visibleMessages = messages;
  const unread = visibleMessages.filter(
    (message) => !notificationIsRead(message),
  );
  const ordered = [...visibleMessages].sort(
    (a, b) => (Date.parse(b.sent_at) || 0) - (Date.parse(a.sent_at) || 0),
  );
  const filtered = ordered.filter(
    (message) =>
      (filter !== "unread" || !notificationIsRead(message)) &&
      [
        message.subject,
        message.body,
        message.faculty_name,
        message.subject_code,
        message.subject_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const selected = visibleMessages.find((message) => message.id === selectedId);
  const markRead = async (ids) => {
    setPending(ids);
    setActionError("");
    try {
      await Promise.all(ids.map((id) => onMarkRead?.(id)));
    } catch {
      dialog.current?.close();
      setActionError("Unable to update the read status. Please try again.");
    } finally {
      setPending([]);
    }
  };
  const open = (message) => {
    setSelectedId(message.id);
    dialog.current.showModal();
  };
  const close = () => {
    dialog.current.close();
    setSelectedId(null);
  };
  const resetFilters = () => {
    setQuery("");
    setFilter("all");
  };

  return (
    <div className="portal-messaging student-messaging-ui">
      <header className="portal-messaging-banner">
        <div>
          <h2>Notifications</h2>
          <p>Announcements and instructions from your subject faculty.</p>
        </div>
        <span className="portal-messaging-badge">
          <Bell size={15} />
          {unread.length} unread
        </span>
      </header>

      <section className="portal-messaging-panel">
        <div className="student-message-toolbar">
          <div
            className="student-message-filters"
            role="group"
            aria-label="Filter notifications"
          >
            <button
              type="button"
              aria-pressed={filter === "all"}
              className={filter === "all" ? "is-active" : ""}
              onClick={() => setFilter("all")}
            >
              All <span>{visibleMessages.length}</span>
            </button>
            <button
              type="button"
              aria-pressed={filter === "unread"}
              className={filter === "unread" ? "is-active" : ""}
              onClick={() => setFilter("unread")}
            >
              Unread <span>{unread.length}</span>
            </button>
          </div>
          <button
            type="button"
            className="portal-messaging-secondary"
            disabled={!unread.length || !!pending.length || loading}
            onClick={() => markRead(unread.map((message) => message.id))}
          >
            <CheckCheck size={16} />
            Mark all as read
          </button>
        </div>
        <div className="student-message-search">
          <Search size={18} />
          <input
            type="search"
            aria-label="Search notifications"
            placeholder="Search title, faculty, subject or message..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        {loading && !messages.length ? (
          <div className="portal-messaging-empty" role="status">
            <Loader2 size={27} className="animate-spin" />
            <h3>Loading notifications</h3>
            <p>Your faculty messages will appear here.</p>
          </div>
        ) : error ? (
          <div className="portal-messaging-empty" role="alert">
            <Bell size={28} />
            <h3>Unable to load notifications</h3>
            <p>{error}</p>
            <button
              type="button"
              className="portal-messaging-secondary"
              onClick={onRetry}
            >
              Try Again
            </button>
          </div>
        ) : !visibleMessages.length ? (
          <div className="portal-messaging-empty">
            <Bell size={32} />
            <h3>You're all caught up</h3>
            <p>
              Messages from faculty teaching your allotted subjects will appear
              here.
            </p>
          </div>
        ) : !filtered.length ? (
          <div className="portal-messaging-empty">
            <Search size={28} />
            <h3>
              {query.trim() ? "No matching messages" : "No unread messages"}
            </h3>
            <p>
              {query.trim()
                ? "Try another title, subject or faculty name."
                : "You have read all your faculty notifications."}
            </p>
            <button
              type="button"
              className="portal-messaging-link"
              onClick={resetFilters}
            >
              View all messages
            </button>
          </div>
        ) : (
          <>
            <p className="student-message-results">
              {filtered.length} message{filtered.length === 1 ? "" : "s"} ·
              Newest first
            </p>
            <div className="student-message-list">
              {filtered.map((message) => (
                <FacultyNotificationCard
                  key={message.id}
                  message={message}
                  onOpen={() => open(message)}
                  onMarkRead={() => markRead([message.id])}
                  busy={!!pending.length}
                />
              ))}
            </div>
          </>
        )}
      </section>
      <dialog
        ref={dialog}
        className="portal-message-dialog"
        aria-labelledby="student-message-detail-title"
        onClose={() => setSelectedId(null)}
      >
        <header className="portal-message-dialog-heading">
          <h2 id="student-message-detail-title">Faculty Message</h2>
          <button
            type="button"
            className="portal-message-close"
            onClick={close}
            aria-label="Close message"
          >
            <X size={21} />
          </button>
        </header>
        {selected && (
          <>
            <div className="portal-message-dialog-body">
              <FacultyNotificationCard message={selected} expanded />
            </div>
            <footer className="portal-message-dialog-footer">
              <span>Read-only notification. Replies are not available.</span>
              {!notificationIsRead(selected) ? (
                <button
                  type="button"
                  className="portal-messaging-secondary"
                  disabled={!!pending.length}
                  onClick={() => markRead([selected.id])}
                >
                  {pending.length ? "Updating..." : "Mark as Read"}
                </button>
              ) : (
                <span>Marked as read</span>
              )}
            </footer>
          </>
        )}
      </dialog>
      {actionError && (
        <Toast
          message={actionError}
          type="error"
          onClose={() => setActionError("")}
        />
      )}
    </div>
  );
}
