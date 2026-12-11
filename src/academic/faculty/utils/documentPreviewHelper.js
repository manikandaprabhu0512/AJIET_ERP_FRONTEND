import * as XLSX from "xlsx";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const decodeBase64ToBytes = (dataUrlOrBase64) => {
  const match = /^data:([^;]+);base64,(.+)$/i.exec(dataUrlOrBase64 || "");
  const base64 = (match ? match[2] : dataUrlOrBase64 || "").replace(/\s+/g, "");
  if (!base64) return { bytes: new Uint8Array(0), mimeType: match?.[1] || "" };
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return { bytes, mimeType: match?.[1] || "" };
};

const bytesToBase64 = (bytes) => {
  let bin = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin);
};

const inflateRaw = async (bytes) => {
  if (typeof DecompressionStream !== "function") return null;
  for (const format of ["deflate-raw", "deflate"]) {
    try {
      const stream = new Blob([bytes])
        .stream()
        .pipeThrough(new DecompressionStream(format));
      const buffer = await new Response(stream).arrayBuffer();
      return new Uint8Array(buffer);
    } catch {
      // try next format
    }
  }
  return null;
};

const readZipEntries = async (bytes) => {
  const entries = new Map();
  if (!bytes || bytes.length < 22) return entries;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  let eocdOffset = -1;
  const searchStart = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= searchStart; i -= 1) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return entries;

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  let cursor = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder("utf-8", { fatal: false });

  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (
      cursor + 46 > bytes.length ||
      view.getUint32(cursor, true) !== 0x02014b50
    ) {
      break;
    }
    const compressionMethod = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);
    const fileName = decoder.decode(
      bytes.subarray(cursor + 46, cursor + 46 + nameLen),
    );
    cursor += 46 + nameLen + extraLen + commentLen;

    if (
      localHeaderOffset + 30 > bytes.length ||
      view.getUint32(localHeaderOffset, true) !== 0x04034b50
    ) {
      continue;
    }
    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    if (dataStart + compressedSize > bytes.length) continue;

    const rawSlice = bytes.subarray(dataStart, dataStart + compressedSize);
    if (compressionMethod === 0) {
      entries.set(fileName, rawSlice);
    } else if (compressionMethod === 8) {
      const inflated = await inflateRaw(rawSlice);
      if (inflated) entries.set(fileName, inflated);
    }
  }

  return entries;
};

const imageMimeFromPath = (path) => {
  const lower = String(path || "").toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".bmp")) return "image/bmp";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return "";
};

const buildRelsMediaMap = (entries, relsPath, baseFolder) => {
  const mediaMap = new Map();
  const relBytes = entries.get(relsPath);
  if (!relBytes) return mediaMap;

  const xmlText = new TextDecoder("utf-8", { fatal: false }).decode(relBytes);
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  const relNodes = Array.from(doc.getElementsByTagName("Relationship"));

  for (const rel of relNodes) {
    const id = rel.getAttribute("Id") || "";
    const target = rel.getAttribute("Target") || "";
    if (!id || !target) continue;

    let normalized = target.replace(/^\/+/, "");
    if (!normalized.startsWith(`${baseFolder}/`) && !normalized.startsWith("word/") && !normalized.startsWith("ppt/")) {
      normalized = `${baseFolder}/${normalized.replace(/^(\.\.\/)+/, "")}`;
    } else if (target.startsWith("../")) {
      const parentParts = baseFolder.split("/").slice(0, -1);
      const relParts = target.split("/");
      let upCount = 0;
      while (relParts[upCount] === "..") upCount += 1;
      const basePrefix = parentParts.slice(0, Math.max(0, parentParts.length - (upCount - 1)));
      normalized = [...basePrefix, ...relParts.slice(upCount)].join("/");
    }

    const mime = imageMimeFromPath(normalized);
    const mediaBytes = entries.get(normalized);
    if (mime && mediaBytes && mediaBytes.length > 0) {
      mediaMap.set(id, `data:${mime};base64,${bytesToBase64(mediaBytes)}`);
    }
  }

  return mediaMap;
};

const getChildByLocalName = (node, name) =>
  Array.from(node?.childNodes || []).find((child) => child.localName === name) || null;

const getChildrenByLocalName = (node, name) =>
  Array.from(node?.childNodes || []).filter((child) => child.localName === name);

const getAttrValue = (node, attrLocalName) => {
  if (!node?.attributes) return "";
  for (const attr of Array.from(node.attributes)) {
    if (attr.localName === attrLocalName || attr.name === attrLocalName) {
      return attr.value;
    }
  }
  return "";
};

const isToggleEnabled = (propNode) => {
  if (!propNode) return false;
  const val = getAttrValue(propNode, "val").toLowerCase();
  return val !== "0" && val !== "false" && val !== "off";
};

const findDescendantImageIds = (node) => {
  const ids = [];
  const walk = (current) => {
    if (!current || current.nodeType !== 1) return;
    if (current.localName === "AlternateContent") {
      const choice = getChildByLocalName(current, "Choice");
      if (choice) walk(choice);
      else {
        const fallback = getChildByLocalName(current, "Fallback");
        if (fallback) walk(fallback);
      }
      return;
    }
    if (current.localName === "blip") {
      const embedId = getAttrValue(current, "embed") || getAttrValue(current, "link");
      if (embedId) ids.push(embedId);
    } else if (current.localName === "imagedata") {
      const relId = getAttrValue(current, "id") || getAttrValue(current, "relid");
      if (relId) ids.push(relId);
    }
    for (const child of Array.from(current.childNodes || [])) {
      walk(child);
    }
  };
  walk(node);
  return ids;
};

const renderDocxRun = (runNode, mediaMap) => {
  const rPr = getChildByLocalName(runNode, "rPr");
  const bold = isToggleEnabled(getChildByLocalName(rPr, "b"));
  const italic = isToggleEnabled(getChildByLocalName(rPr, "i"));
  const uNode = getChildByLocalName(rPr, "u");
  const underline =
    uNode && (getAttrValue(uNode, "val").toLowerCase() || "single") !== "none";
  const strike = isToggleEnabled(getChildByLocalName(rPr, "strike"));
  const szNode = getChildByLocalName(rPr, "sz");
  const szVal = Number(getAttrValue(szNode, "val"));
  const colorNode = getChildByLocalName(rPr, "color");
  const colorVal = getAttrValue(colorNode, "val");
  const vertNode = getChildByLocalName(rPr, "vertAlign");
  const vertVal = getAttrValue(vertNode, "val");

  let innerHtml = "";
  for (const child of Array.from(runNode.childNodes || [])) {
    if (child.nodeType !== 1) continue;
    const tag = child.localName;
    if (tag === "t" || tag === "delText") {
      innerHtml += escapeHtml(child.textContent || "");
    } else if (tag === "tab") {
      innerHtml += "&emsp;&emsp;";
    } else if (tag === "br" || tag === "cr") {
      const brType = getAttrValue(child, "type");
      innerHtml +=
        brType === "page"
          ? '<hr class="docx-page-break" />'
          : "<br />";
    } else if (tag === "drawing" || tag === "pict" || tag === "AlternateContent") {
      const imgIds = findDescendantImageIds(child);
      for (const id of imgIds) {
        const src = mediaMap.get(id);
        if (src) {
          innerHtml += `<img class="docx-inline-img" src="${src}" alt="Embedded document figure" />`;
        }
      }
    }
  }

  if (!innerHtml) return "";

  const styles = [];
  if (Number.isFinite(szVal) && szVal > 0) {
    styles.push(`font-size:${(szVal / 2).toFixed(1)}pt`);
  }
  if (/^[0-9a-f]{6}$/i.test(colorVal) && colorVal.toLowerCase() !== "ffffff") {
    styles.push(`color:#${colorVal}`);
  }
  if (bold) styles.push("font-weight:700");
  if (italic) styles.push("font-style:italic");
  const decorations = [];
  if (underline) decorations.push("underline");
  if (strike) decorations.push("line-through");
  if (decorations.length > 0) {
    styles.push(`text-decoration:${decorations.join(" ")}`);
  }

  let wrapped = styles.length > 0
    ? `<span style="${styles.join(";")}">${innerHtml}</span>`
    : innerHtml;

  if (vertVal === "superscript") wrapped = `<sup>${wrapped}</sup>`;
  else if (vertVal === "subscript") wrapped = `<sub>${wrapped}</sub>`;

  return wrapped;
};

const renderDocxParagraph = (pNode, mediaMap) => {
  const pPr = getChildByLocalName(pNode, "pPr");
  const pStyle = getAttrValue(getChildByLocalName(pPr, "pStyle"), "val");
  const jc = getAttrValue(getChildByLocalName(pPr, "jc"), "val");
  const numPr = getChildByLocalName(pPr, "numPr");

  let contentHtml = "";
  const appendInlineFrom = (parent) => {
    for (const child of Array.from(parent.childNodes || [])) {
      if (child.nodeType !== 1) continue;
      if (child.localName === "r") {
        contentHtml += renderDocxRun(child, mediaMap);
      } else if (
        child.localName === "hyperlink" ||
        child.localName === "smartTag" ||
        child.localName === "ins" ||
        child.localName === "sdt" ||
        child.localName === "sdtContent"
      ) {
        appendInlineFrom(child);
      } else if (child.localName === "AlternateContent") {
        const choice = getChildByLocalName(child, "Choice");
        if (choice) appendInlineFrom(choice);
      }
    }
  };
  appendInlineFrom(pNode);

  const align =
    jc === "center"
      ? "center"
      : jc === "right"
        ? "right"
        : jc === "both"
          ? "justify"
          : "left";

  const headingMatch = /^Heading([1-6])$/i.exec(pStyle || "");
  if (headingMatch) {
    const level = headingMatch[1];
    return `<h${level} class="docx-heading" style="text-align:${align}">${contentHtml || "&nbsp;"}</h${level}>`;
  }
  if (/^Title$/i.test(pStyle)) {
    return `<h1 class="docx-title" style="text-align:${align}">${contentHtml || "&nbsp;"}</h1>`;
  }
  if (/^Subtitle$/i.test(pStyle)) {
    return `<p class="docx-subtitle" style="text-align:${align}">${contentHtml || "&nbsp;"}</p>`;
  }
  if (numPr) {
    return `<div class="docx-list-item" style="text-align:${align}"><span class="docx-bullet">&bull;</span><div>${contentHtml || "&nbsp;"}</div></div>`;
  }
  return `<p class="docx-p" style="text-align:${align}">${contentHtml || "&nbsp;"}</p>`;
};

const renderDocxTable = (tblNode, mediaMap) => {
  const rows = getChildrenByLocalName(tblNode, "tr");
  if (rows.length === 0) return "";

  const rowsHtml = rows
    .map((trNode, rowIdx) => {
      const cells = getChildrenByLocalName(trNode, "tc");
      const cellsHtml = cells
        .map((tcNode) => {
          const tcPr = getChildByLocalName(tcNode, "tcPr");
          const gridSpanVal = Number(
            getAttrValue(getChildByLocalName(tcPr, "gridSpan"), "val"),
          );
          const colspanAttr =
            Number.isFinite(gridSpanVal) && gridSpanVal > 1
              ? ` colspan="${gridSpanVal}"`
              : "";
          const shdFill = getAttrValue(getChildByLocalName(tcPr, "shd"), "fill");
          const bgStyle =
            /^[0-9a-f]{6}$/i.test(shdFill) && shdFill.toLowerCase() !== "auto"
              ? ` style="background:#${shdFill};"`
              : "";

          const cellBody = renderDocxBlockChildren(tcNode, mediaMap);
          const tag = rowIdx === 0 ? "th" : "td";
          return `<${tag}${colspanAttr}${bgStyle}>${cellBody || "&nbsp;"}</${tag}>`;
        })
        .join("");
      return `<tr>${cellsHtml}</tr>`;
    })
    .join("");

  return `<div class="docx-table-wrap"><table class="docx-table"><tbody>${rowsHtml}</tbody></table></div>`;
};

function renderDocxBlockChildren(containerNode, mediaMap) {
  let out = "";
  for (const child of Array.from(containerNode?.childNodes || [])) {
    if (child.nodeType !== 1) continue;
    if (child.localName === "p") {
      out += renderDocxParagraph(child, mediaMap);
    } else if (child.localName === "tbl") {
      out += renderDocxTable(child, mediaMap);
    } else if (child.localName === "sdt" || child.localName === "sdtContent") {
      out += renderDocxBlockChildren(child, mediaMap);
    }
  }
  return out;
}

const wrapPreviewDocumentHtml = (bodyHtml, extraCss = "") => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #e2e8f0;
    color: #0f172a;
    font-family: "Segoe UI", Calibri, Arial, sans-serif;
    font-size: 14px;
    line-height: 1.55;
  }
  .preview-canvas {
    padding: 20px;
    min-height: 100vh;
  }
  .doc-sheet {
    max-width: 820px;
    margin: 0 auto 20px auto;
    background: #ffffff;
    border-radius: 6px;
    box-shadow: 0 2px 12px rgba(15, 23, 42, 0.1);
    padding: 34px 42px;
    overflow-wrap: anywhere;
  }
  .docx-title {
    margin: 0 0 12px 0;
    font-size: 22px;
    font-weight: 800;
    color: #0f294a;
  }
  .docx-subtitle {
    margin: 0 0 14px 0;
    font-size: 15px;
    color: #475569;
  }
  .docx-heading {
    margin: 16px 0 8px 0;
    color: #0f294a;
    line-height: 1.3;
  }
  .docx-p {
    margin: 0 0 7px 0;
    min-height: 1em;
  }
  .docx-list-item {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin: 0 0 6px 14px;
  }
  .docx-bullet {
    color: #334155;
    font-weight: 700;
    line-height: 1.45;
  }
  .docx-table-wrap {
    width: 100%;
    overflow-x: auto;
    margin: 12px 0;
  }
  .docx-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }
  .docx-table th,
  .docx-table td {
    border: 1px solid #cbd5e1;
    padding: 7px 9px;
    vertical-align: top;
    text-align: left;
  }
  .docx-table th {
    background: #f8fafc;
    font-weight: 700;
  }
  .docx-table .docx-p:last-child {
    margin-bottom: 0;
  }
  .docx-inline-img {
    max-width: 100%;
    height: auto;
    vertical-align: middle;
    margin: 4px 0;
    border-radius: 4px;
  }
  .docx-page-break {
    border: 0;
    border-top: 2px dashed #cbd5e1;
    margin: 22px 0;
  }
  .slide-card {
    max-width: 860px;
    margin: 0 auto 18px auto;
    background: #ffffff;
    border-radius: 10px;
    border: 1px solid #cbd5e1;
    box-shadow: 0 2px 10px rgba(15, 23, 42, 0.08);
    overflow: hidden;
  }
  .slide-banner {
    background: #0f294a;
    color: #ffffff;
    padding: 8px 16px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  .slide-body {
    padding: 24px 30px;
  }
  .sheet-title {
    margin: 0 0 10px 0;
    font-size: 14px;
    font-weight: 700;
    color: #0f294a;
  }
  .plain-text-pre {
    margin: 0;
    white-space: pre-wrap;
    word-break: break-word;
    font-family: Consolas, "Courier New", monospace;
    font-size: 13px;
    line-height: 1.55;
    color: #1e293b;
  }
  @media (max-width: 640px) {
    .preview-canvas { padding: 10px; }
    .doc-sheet { padding: 18px 16px; }
  }
  ${extraCss}
</style>
</head>
<body>
  <div class="preview-canvas">${bodyHtml}</div>
</body>
</html>`;

const renderDocxPreviewHtml = async (bytes) => {
  const entries = await readZipEntries(bytes);
  const docBytes = entries.get("word/document.xml");
  if (!docBytes) {
    return "";
  }

  const decoder = new TextDecoder("utf-8", { fatal: false });
  const mediaMap = buildRelsMediaMap(
    entries,
    "word/_rels/document.xml.rels",
    "word",
  );
  const doc = new DOMParser().parseFromString(
    decoder.decode(docBytes),
    "application/xml",
  );
  const bodyNode = doc.getElementsByTagName("w:body")[0] || doc.documentElement;
  const bodyHtml = renderDocxBlockChildren(bodyNode, mediaMap);
  if (!bodyHtml.trim()) {
    return wrapPreviewDocumentHtml(
      '<div class="doc-sheet"><p class="docx-p">This Word document has no readable text content.</p></div>',
    );
  }
  return wrapPreviewDocumentHtml(`<div class="doc-sheet">${bodyHtml}</div>`);
};

const renderPptxPreviewHtml = async (bytes) => {
  const entries = await readZipEntries(bytes);
  const slideEntries = Array.from(entries.keys())
    .map((name) => {
      const m = /^ppt\/slides\/slide(\d+)\.xml$/i.exec(name);
      return m ? { num: Number(m[1]), name } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.num - b.num);

  if (slideEntries.length === 0) return "";

  const decoder = new TextDecoder("utf-8", { fatal: false });
  const slideCards = slideEntries.map(({ num, name }) => {
    const xmlText = decoder.decode(entries.get(name));
    const doc = new DOMParser().parseFromString(xmlText, "application/xml");
    const relsMap = buildRelsMediaMap(
      entries,
      `ppt/slides/_rels/slide${num}.xml.rels`,
      "ppt/slides",
    );

    const paragraphs = Array.from(doc.getElementsByTagName("a:p"))
      .map((p) => {
        const text = Array.from(p.getElementsByTagName("a:t"))
          .map((t) => t.textContent || "")
          .join("")
          .trim();
        return text ? `<p class="docx-p">${escapeHtml(text)}</p>` : "";
      })
      .filter(Boolean)
      .join("");

    const slideImgs = Array.from(relsMap.values())
      .map((src) => `<img class="docx-inline-img" src="${src}" alt="Slide visual" />`)
      .join("");

    return `<section class="slide-card">
      <div class="slide-banner">Slide ${num} of ${slideEntries.length}</div>
      <div class="slide-body">${paragraphs || slideImgs ? `${paragraphs}${slideImgs}` : '<p class="docx-p">No text content on this slide.</p>'}</div>
    </section>`;
  });

  return wrapPreviewDocumentHtml(slideCards.join(""));
};

const renderSpreadsheetPreviewHtml = (bytes) => {
  const workbook = XLSX.read(bytes, { type: "array" });
  const sheetHtml = workbook.SheetNames.map((sheetName) => {
    const ws = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
    const tableRows = rows
      .filter((r) => Array.isArray(r) && r.some((cell) => String(cell).trim() !== ""))
      .map((row, rowIdx) => {
        const tag = rowIdx === 0 ? "th" : "td";
        return `<tr>${row
          .map((cell) => `<${tag}>${escapeHtml(cell)}</${tag}>`)
          .join("")}</tr>`;
      })
      .join("");
    return `<div class="doc-sheet">
      <h4 class="sheet-title">${escapeHtml(sheetName)}</h4>
      <div class="docx-table-wrap"><table class="docx-table"><tbody>${tableRows || "<tr><td>Empty sheet</td></tr>"}</tbody></table></div>
    </div>`;
  }).join("");
  return wrapPreviewDocumentHtml(sheetHtml);
};

const renderLegacyBinaryDocFallback = (bytes, fileName) => {
  // Attempt printable ASCII/Latin paragraph extraction for legacy binary .doc/.ppt
  const decoder = new TextDecoder("latin1");
  const raw = decoder.decode(bytes);
  const runs = raw.match(/[A-Za-z0-9][A-Za-z0-9 ,.;:!?()/'%&\-+\n\r]{12,}/g) || [];
  const filtered = runs
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(
      (line) =>
        line.length >= 12 &&
        !/^(Microsoft|Root Entry|WordDocument|SummaryInformation|DocumentSummaryInformation|CompObj|Times New Roman|Calibri|Arial|Cambria)/i.test(
          line,
        ),
    );

  if (filtered.length > 0) {
    const body = filtered
      .slice(0, 120)
      .map((line) => `<p class="docx-p">${escapeHtml(line)}</p>`)
      .join("");
    return wrapPreviewDocumentHtml(`<div class="doc-sheet">${body}</div>`);
  }

  return wrapPreviewDocumentHtml(
    `<div class="doc-sheet"><p class="docx-p"><strong>${escapeHtml(fileName)}</strong> is in a legacy binary format that cannot be rendered inline.</p></div>`,
  );
};

/**
 * Generates an isolated HTML preview document for Office, spreadsheet, and plain-text files.
 * Returns { kind: "image" | "pdf" | "html" | "unsupported", html?: string }.
 */
export async function buildResourcePreviewContent(fileData, fileName = "", mimeType = "") {
  const lowerName = String(fileName || "").toLowerCase();
  const lowerMime = String(mimeType || "").toLowerCase();

  if (
    /^data:image\//i.test(fileData) ||
    /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(lowerName)
  ) {
    return { kind: "image" };
  }

  if (
    /^data:application\/pdf/i.test(fileData) ||
    lowerName.endsWith(".pdf") ||
    lowerMime === "application/pdf"
  ) {
    return { kind: "pdf" };
  }

  if (!fileData) return { kind: "unsupported", html: "" };

  const { bytes } = decodeBase64ToBytes(fileData);
  if (bytes.length === 0) return { kind: "unsupported", html: "" };

  if (
    lowerName.endsWith(".docx") ||
    lowerMime.includes("wordprocessingml.document")
  ) {
    const html = await renderDocxPreviewHtml(bytes);
    if (html) return { kind: "html", html };
  }

  if (
    lowerName.endsWith(".pptx") ||
    lowerMime.includes("presentationml.presentation")
  ) {
    const html = await renderPptxPreviewHtml(bytes);
    if (html) return { kind: "html", html };
  }

  if (/\.(xlsx|xls|csv)$/i.test(lowerName)) {
    try {
      const html = renderSpreadsheetPreviewHtml(bytes);
      if (html) return { kind: "html", html };
    } catch {
      // fall through to text/binary handling
    }
  }

  if (/\.(txt|md|json|log)$/i.test(lowerName) || /^data:text\//i.test(fileData)) {
    const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    return {
      kind: "html",
      html: wrapPreviewDocumentHtml(
        `<div class="doc-sheet"><pre class="plain-text-pre">${escapeHtml(text)}</pre></div>`,
      ),
    };
  }

  if (/\.(doc|ppt)$/i.test(lowerName)) {
    return {
      kind: "html",
      html: renderLegacyBinaryDocFallback(bytes, fileName),
    };
  }

  return { kind: "unsupported", html: "" };
}
