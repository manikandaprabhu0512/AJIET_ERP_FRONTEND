import { BookOpen, Check, Mail, ArrowUpRight } from "lucide-react";
import "./Messaging.css";
import {
  notificationTime,
  notificationIsRead,
} from "../utils/messagePresentation";

export default function FacultyNotificationCard({
  message,
  onOpen,
  onMarkRead,
  busy = false,
  expanded = false,
  preview = false,
}) {
  const read = notificationIsRead(message);
  return (
    <article
      className={`portal-message-card${read ? "" : " is-unread"}${expanded ? " is-expanded" : ""}`}
    >
      <div className="portal-message-avatar" aria-hidden="true">
        <Mail size={20} />
      </div>
      <div className="portal-message-content">
        <div className="portal-message-meta">
          <strong>
            {message.faculty_name || message.facultyName || "Faculty"}
          </strong>
          <time dateTime={message.sent_at || undefined}>
            {notificationTime(message.sent_at)}
          </time>
        </div>
        <div className="portal-message-title-row">
          <h3>{message.subject || "Message from faculty"}</h3>
          <span className={`portal-message-status${read ? " is-read" : ""}`}>
            {preview ? "Preview" : read ? "Read" : "Unread"}
          </span>
        </div>
        {(message.subject_code || message.subject_name) && (
          <p className="portal-message-course">
            <BookOpen size={14} />
            {[message.subject_code, message.subject_name]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {(message.section || message.semester || message.academic_year) && (
          <p className="portal-message-class">
            {[
              message.semester && `Semester ${message.semester}`,
              message.section,
              message.academic_year,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        <p className={`portal-message-body${expanded ? "" : " is-excerpt"}`}>
          {message.body}
        </p>
        {!preview && (onOpen || (!read && onMarkRead)) && (
          <div className="portal-message-card-actions">
            {onOpen && (
              <button type="button" onClick={onOpen}>
                Read message <ArrowUpRight size={15} />
              </button>
            )}
            {!read && onMarkRead && (
              <button type="button" onClick={onMarkRead} disabled={busy}>
                <Check size={15} />
                {busy ? "Updating..." : "Mark as read"}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
