export function notificationTime(value) {
  const date = value && new Date(value);
  if (!date || Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export const notificationIsRead = (message) =>
  [true, 1, "1"].includes(message.is_read);

export function createMessagePreviewMeta() {
  return { id: crypto.randomUUID(), sent_at: new Date().toISOString() };
}
