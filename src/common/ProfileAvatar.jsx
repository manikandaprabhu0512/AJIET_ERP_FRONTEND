import { useState } from "react";

export default function ProfileAvatar({ src, alt, children }) {
  const [failedSource, setFailedSource] = useState(null);
  return src && src !== failedSource ? (
    <img
      src={src}
      alt={alt || "Profile photo"}
      referrerPolicy="no-referrer"
      onError={() => setFailedSource(src)}
      style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%", display: "block" }}
    />
  ) : children;
}
