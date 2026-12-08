import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CalendarDays, Clock } from "lucide-react";
import ajietLogo from "../assets/ajiet-logo.png";
import "./InstitutionalHeader.css";

export default function InstitutionalHeader({
  className = "",
  onLogoClick = null,
}) {
  const [now, setNow] = useState(() => new Date());
  const headerRef = useRef(null);
  const [headerSpace, setHeaderSpace] = useState(0);

  useLayoutEffect(() => {
    const header = headerRef.current;
    const updateSpace = () => {
      const style = getComputedStyle(header);
      setHeaderSpace(
        header.getBoundingClientRect().height +
          (parseFloat(style.marginTop) || 0) +
          (parseFloat(style.marginBottom) || 0),
      );
    };
    updateSpace();
    const observer = new ResizeObserver(updateSpace);
    observer.observe(header);
    window.addEventListener("resize", updateSpace);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateSpace);
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const date = now.toLocaleDateString("en-GB").replaceAll("/", "-");
  const time = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  return (
    <>
      <header ref={headerRef} className={`erp-masthead ${className}`.trim()}>
        <div className="masthead-main-row">
          <div className="masthead-logo-col">
            {onLogoClick ? (
              <button
                type="button"
                className="masthead-logo-btn"
                onClick={onLogoClick}
                title="Back to Login"
                aria-label="Back to Login"
              >
                <img
                  src={ajietLogo}
                  alt="AJIET Emblem"
                  className="masthead-logo-img"
                />
                <span className="masthead-mobile-name">AJIET</span>
              </button>
            ) : (
              <>
                <img
                  src={ajietLogo}
                  alt="AJIET Emblem"
                  className="masthead-logo-img"
                />
                <span className="masthead-mobile-name">AJIET</span>
              </>
            )}
          </div>
          <div className="masthead-text-col">
            <h1 className="masthead-college-name">
              A. J. INSTITUTE OF ENGINEERING &amp; TECHNOLOGY
            </h1>
            <p className="masthead-affiliations">
              Affiliated to Visvesvaraya Technological University, Belagavi
              &bull; Approved by AICTE, New Delhi &bull; Recognized by Govt. of
              Karnataka
            </p>
            <p className="masthead-campus-address">
              NH-66, Kottara Chowki, Mangaluru - 575006, Dakshina Kannada,
              Karnataka, India
            </p>
          </div>
          <div className="masthead-status-col">
            <div className="institutional-datetime">
              <div
                className="institutional-datetime-badge"
                aria-label={`Date: ${date}`}
              >
                <span>{date}</span>
              </div>
              <div
                className="institutional-datetime-badge"
                aria-label={`Time: ${time}`}
              >
                <span>{time}</span>
              </div>
            </div>
          </div>
        </div>
      </header>
      <div aria-hidden="true" style={{ height: headerSpace, flexShrink: 0 }} />
    </>
  );
}
