import React from "react";
import "./Footer.css";

/**
 * Universal Unified Institutional ERP Footer for all AJIET pages
 */
export default function Footer({
  showNotice = true,
}) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="erp-system-footer">
      <div className="footer-top-row">
        <div className="footer-credits">
          <span className="footer-copyright-text">
            © {currentYear} A. J. Institute of Engineering &amp; Technology,
            Mangaluru. All Rights Reserved.
          </span>
          <span className="footer-developer-text">Developed by AJIET</span>
        </div>
      </div>
      {showNotice && (
        <div className="footer-bottom-notice">
          Notice: This software is intended exclusively for authorized students,
          faculty, and administrative staff of AJIET. Unauthorized access or
          attempt to circumvent security is strictly prohibited.
        </div>
      )}
    </footer>
  );
}
