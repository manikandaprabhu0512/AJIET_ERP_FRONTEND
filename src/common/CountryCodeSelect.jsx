import { useLayoutEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import countries from "../data/countryCallingCodes.json";
import "./CountryCodeSelect.css";

function CountryFlag({ country }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span className="country-flag-fallback">{country.code}</span>
  ) : (
    <img
      src={country.flag}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export default function CountryCodeSelect({
  name,
  value = "+91",
  onChange,
  onBlur,
  label = "Country calling code",
  disabled = false,
}) {
  const [selectedCode, setSelectedCode] = useState("IN");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState({
    position: "fixed",
    visibility: "hidden",
  });
  const triggerRef = useRef(null);
  const popupRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);
  const listId = useId();
  const selected =
    countries.find(
      (country) => country.code === selectedCode && country.dialCode === value,
    ) || countries.find((country) => country.dialCode === value);
  const filtered = countries.filter((country) =>
    `${country.name} ${country.code} ${country.dialCode}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = triggerRef.current.getBoundingClientRect();
      const width = Math.min(360, window.innerWidth - 24);
      const below = window.innerHeight - rect.bottom;
      const above = rect.top;
      const useAbove = below < 240 && above > below;
      setPosition({
        position: "fixed",
        width,
        left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
        top: useAbove ? undefined : rect.bottom + 6,
        bottom: useAbove ? window.innerHeight - rect.top + 6 : undefined,
        maxHeight: Math.max(
          100,
          Math.min(350, (useAbove ? above : below) - 18),
        ),
      });
    };
    place();
    searchRef.current?.focus({ preventScroll: true });
    const outside = (event) => {
      if (
        !triggerRef.current?.contains(event.target) &&
        !popupRef.current?.contains(event.target)
      )
        setOpen(false);
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  const activeCode = filtered[activeIndex]?.code;
  useLayoutEffect(() => {
    if (!open || !activeCode || !listRef.current) return;
    const list = listRef.current;
    const option = document.getElementById(`${listId}-${activeCode}`);
    if (!option) return;
    const listBounds = list.getBoundingClientRect();
    const optionBounds = option.getBoundingClientRect();
    // Only scroll the options list; never move the form or page.
    if (optionBounds.top < listBounds.top) {
      list.scrollTop -= listBounds.top - optionBounds.top;
    } else if (optionBounds.bottom > listBounds.bottom) {
      list.scrollTop += optionBounds.bottom - listBounds.bottom;
    }
  }, [open, activeCode, listId, position.maxHeight]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };
  const choose = (country) => {
    if (!country?.dialCode) return;
    setSelectedCode(country.code);
    onChange({ target: { name, value: country.dialCode, type: "select-one" } });
    close();
  };

  return (
    <div className="country-calling-code">
      <button
        type="button"
        disabled={disabled}
        ref={triggerRef}
        className="country-calling-code-trigger"
        aria-label={`${label}: ${selected?.name || ""} ${value}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onBlur={onBlur}
        onClick={() => {
          setQuery("");
          setActiveIndex(
            Math.max(
              0,
              countries.findIndex((country) => country.code === selected?.code),
            ),
          );
          setOpen((previous) => !previous);
        }}
      >
        {selected && <CountryFlag key={selected.code} country={selected} />}
        <span>{value}</span>
      </button>
      {open &&
        createPortal(
          <div
            className="country-code-popup"
            ref={popupRef}
            style={position}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                close();
              }
              if (event.key === "Tab") setOpen(false);
              if (["ArrowDown", "ArrowUp"].includes(event.key)) {
                event.preventDefault();
                setActiveIndex((index) =>
                  Math.max(
                    0,
                    Math.min(
                      filtered.length - 1,
                      index + (event.key === "ArrowDown" ? 1 : -1),
                    ),
                  ),
                );
              }
              if (event.key === "Enter") {
                event.preventDefault();
                choose(filtered[activeIndex]);
              }
            }}
          >
            <input
              ref={searchRef}
              type="search"
              placeholder="Search country or calling code"
              aria-label="Search countries"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={
                activeCode ? `${listId}-${activeCode}` : undefined
              }
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
            />
            <div
              role="listbox"
              ref={listRef}
              id={listId}
              aria-label={label}
              className="country-code-options"
            >
              {filtered.map((country, index) => (
                <button
                  key={country.code}
                  id={`${listId}-${country.code}`}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={selected?.code === country.code}
                  disabled={!country.dialCode}
                  className={
                    index === activeIndex
                      ? "country-code-option is-active"
                      : "country-code-option"
                  }
                  onClick={() => choose(country)}
                >
                  <CountryFlag country={country} />
                  <span aria-hidden="true"> </span>
                  <span className="country-code-name">{country.name}</span>
                  <span aria-hidden="true"> </span>
                  <span>{country.dialCode || "No calling code"}</span>
                </button>
              ))}
              {!filtered.length && (
                <p className="country-code-empty">No countries found.</p>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
