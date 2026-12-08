import * as XLSX from "xlsx";

const MODULE_HEADING_PATTERN =
  /^(module|unit|chapter|part)\s*[-:.]?\s*(\d+|[ivx]+)\b[:\-\s]*(.*)$/i;
const LAB_HEADING_PATTERN =
  /^(?:practical(?:\s+component)?(?:\s*\/\s*list\s+of\s+experiments?)?|lab(?:oratory)?\s*(?:component|exercises?|experiments?|sessions?|programs?)?|list\s+of\s+experiments?|experiments?)\b[:\-\s]*(.*)$/i;
const EXPERIMENT_LINE_PATTERN =
  /^(?:exp(?:eriment)?|expt|lab|program|exercise|sl\.?\s*no\.?)\s*[-:.#]?\s*\d+[:.\-\s]+(.+)$/i;
const NOISE_LINE_PATTERN =
  /^(?:course\s+outcomes?|co\s*\d+|teaching\s+hours?|total\s+hours?|cie\s+marks?|see\s+marks?|exam\s+hours?|credits?|text\s*books?|reference\s*books?|web\s*links?|e-books?|moocs?|assessment\s+details?|page\s+\d+|sl\.?\s*no\.?)\b/i;
const WATERMARK_OR_STAMP_PATTERN =
  /^(?:[@#*~_=|<>]{1,4}\s*[a-z0-9\-/]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s\-/]?\d{2,4})$/i;

const decodeLatin1 = (bytes) => {
  let out = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return out;
};

const inflateBytes = async (bytes, format) => {
  if (typeof DecompressionStream !== "function") return null;
  try {
    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream(format));
    const buffer = await new Response(stream).arrayBuffer();
    return new Uint8Array(buffer);
  } catch {
    return null;
  }
};

const unescapePdfString = (raw) =>
  raw
    .replace(/\\([\\()nrtbf])/g, (_, ch) => {
      switch (ch) {
        case "n":
          return "\n";
        case "r":
          return "\n";
        case "t":
          return " ";
        case "b":
        case "f":
          return " ";
        default:
          return ch;
      }
    })
    .replace(/\\([0-7]{1,3})/g, (_, oct) =>
      String.fromCharCode(parseInt(oct, 8)),
    );

const decodeHexCodePoint = (hex) => {
  const clean = String(hex || "").replace(/\s+/g, "");
  if (!clean) return "";
  let out = "";
  for (let i = 0; i < clean.length; i += 4) {
    const chunk = clean.slice(i, i + 4);
    const code = parseInt(chunk.padEnd(4, "0"), 16);
    if (Number.isFinite(code) && code >= 0x20) {
      out += String.fromCharCode(code);
    }
  }
  return out;
};

const parseCMapMappings = (cmapText, unicodeMap) => {
  const bfcharBlocks = cmapText.matchAll(/beginbfchar([\s\S]*?)endbfchar/g);
  for (const block of bfcharBlocks) {
    const pairs = block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g);
    for (const pair of pairs) {
      const src = pair[1].toLowerCase();
      const dst = decodeHexCodePoint(pair[2]);
      if (dst) unicodeMap.set(src, dst);
    }
  }

  const bfrangeBlocks = cmapText.matchAll(/beginbfrange([\s\S]*?)endbfrange/g);
  for (const block of bfrangeBlocks) {
    const lines = block[1].split(/\r?\n/);
    for (const line of lines) {
      const simple = line.match(
        /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/,
      );
      if (simple) {
        const start = parseInt(simple[1], 16);
        const end = parseInt(simple[2], 16);
        const dstStart = parseInt(simple[3], 16);
        const width = simple[1].length;
        if (end >= start && end - start <= 512) {
          for (let code = start; code <= end; code += 1) {
            const key = code.toString(16).padStart(width, "0").toLowerCase();
            const ch = String.fromCharCode(dstStart + (code - start));
            if (ch.charCodeAt(0) >= 0x20) {
              unicodeMap.set(key, ch);
            }
          }
        }
      }
    }
  }
};

const decodePdfHexString = (hexRaw, unicodeMap) => {
  const hex = hexRaw.replace(/\s+/g, "").toLowerCase();
  if (!hex) return "";

  if (unicodeMap && unicodeMap.size > 0 && hex.length % 4 === 0) {
    let mapped4 = "";
    let hits = 0;
    for (let i = 0; i < hex.length; i += 4) {
      const key = hex.slice(i, i + 4);
      if (unicodeMap.has(key)) {
        mapped4 += unicodeMap.get(key);
        hits += 1;
      }
    }
    if (hits > 0 && hits * 4 >= hex.length * 0.4) {
      return mapped4;
    }
  }

  if (unicodeMap && unicodeMap.size > 0 && hex.length % 2 === 0) {
    let mapped2 = "";
    let hits = 0;
    for (let i = 0; i < hex.length; i += 2) {
      const key = hex.slice(i, i + 2);
      if (unicodeMap.has(key)) {
        mapped2 += unicodeMap.get(key);
        hits += 1;
      }
    }
    if (hits > 0 && hits * 2 >= hex.length * 0.4) {
      return mapped2;
    }
  }

  // Fallback for UTF-16BE or ASCII hex strings
  if (hex.length >= 4 && hex.length % 4 === 0 && hex.startsWith("00")) {
    let utf16 = "";
    for (let i = 0; i < hex.length; i += 4) {
      const code = parseInt(hex.slice(i, i + 4), 16);
      if (code >= 0x20 && code <= 0x7e) utf16 += String.fromCharCode(code);
    }
    if (utf16.trim()) return utf16;
  }

  let ascii = "";
  for (let i = 0; i < hex.length; i += 2) {
    const byte = parseInt(hex.slice(i, i + 2), 16);
    if (byte >= 0x20 && byte <= 0x7e) ascii += String.fromCharCode(byte);
  }
  return ascii;
};

const extractTextTokensFromPdfArray = (arrayBody, unicodeMap) => {
  let joined = "";
  const tokenRegex = /\((?:\\.|[^\\()])*\)|<([0-9A-Fa-f\s]+)>/g;
  for (const token of arrayBody.matchAll(tokenRegex)) {
    if (token[0].startsWith("(")) {
      joined += unescapePdfString(token[0].slice(1, -1));
    } else {
      joined += decodePdfHexString(token[1], unicodeMap);
    }
  }
  return joined;
};

const extractTextFromPdfOperatorStream = (streamText, unicodeMap) => {
  const lines = [];
  let currentLine = "";

  const flushLine = () => {
    const cleaned = currentLine.replace(/\s+/g, " ").trim();
    if (cleaned) lines.push(cleaned);
    currentLine = "";
  };

  const opRegex =
    /\((?:\\.|[^\\()])*\)\s*(?:Tj|'|")|<([0-9A-Fa-f\s]+)>\s*(?:Tj|'|")|\[([\s\S]*?)\]\s*TJ|([-.\d]+\s+[-.\d]+\s+T[dD]|T\*|ET)/g;

  for (const match of streamText.matchAll(opRegex)) {
    const full = match[0];
    if (match[3] !== undefined) {
      if (full === "T*" || full === "ET") {
        flushLine();
      } else {
        const yMatch = match[3].match(/[-.\d]+\s+([-.\d]+)\s+T[dD]/);
        if (yMatch && Math.abs(parseFloat(yMatch[1])) >= 2) {
          flushLine();
        }
      }
      continue;
    }

    if (match[1] !== undefined) {
      currentLine += decodePdfHexString(match[1], unicodeMap);
    } else if (match[2] !== undefined) {
      currentLine += extractTextTokensFromPdfArray(match[2], unicodeMap);
    } else {
      const inner = full.replace(/\)\s*(?:Tj|'|")$/, "").slice(1);
      currentLine += unescapePdfString(inner);
    }
  }
  flushLine();
  return lines.join("\n");
};

const extractPdfText = async (arrayBuffer) => {
  const bytes = new Uint8Array(arrayBuffer);
  const raw = decodeLatin1(bytes);
  const streamRegex = /stream(?:\r\n|\n|\r)([\s\S]*?)(?:\r\n|\n|\r)?endstream/g;
  const decodedStreams = [];
  const unicodeMap = new Map();

  for (const match of raw.matchAll(streamRegex)) {
    const content = match[1];
    const startOffset = match.index + match[0].indexOf(content);
    const streamBytes = bytes.subarray(
      startOffset,
      startOffset + content.length,
    );

    const inflated =
      (await inflateBytes(streamBytes, "deflate")) ||
      (await inflateBytes(streamBytes, "deflate-raw"));
    const decoded = inflated
      ? new TextDecoder("utf-8", { fatal: false }).decode(inflated)
      : content;

    if (decoded.includes("beginbfchar") || decoded.includes("beginbfrange")) {
      parseCMapMappings(decoded, unicodeMap);
    } else {
      decodedStreams.push(decoded);
    }
  }

  const segments = decodedStreams
    .map((decoded) => extractTextFromPdfOperatorStream(decoded, unicodeMap))
    .filter((text) => text.trim().length > 0);

  return segments
    .join("\n")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
};

const parseXmlTextParagraphs = (xmlText) => {
  if (typeof DOMParser === "function") {
    const doc = new DOMParser().parseFromString(xmlText, "application/xml");
    const paragraphs = Array.from(doc.getElementsByTagName("w:p"));
    const lines = paragraphs
      .map((para) =>
        Array.from(para.getElementsByTagName("w:t"))
          .map((node) => node.textContent || "")
          .join("")
          .trim(),
      )
      .filter(Boolean);
    if (lines.length > 0) return lines.join("\n");
  }

  const lines = [];
  for (const paraMatch of xmlText.matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)) {
    const paraText = Array.from(
      paraMatch[0].matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g),
    )
      .map((m) => m[1])
      .join("")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .trim();
    if (paraText) lines.push(paraText);
  }
  return lines.join("\n");
};

const extractDocxText = async (arrayBuffer) => {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  // Locate End of Central Directory (PK\x05\x06) from the end of file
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
  if (eocdOffset === -1) return "";

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  let cursor = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder("utf-8");

  for (let entryIndex = 0; entryIndex < totalEntries; entryIndex += 1) {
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

    if (fileName === "word/document.xml") {
      const localNameLen = view.getUint16(localHeaderOffset + 26, true);
      const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const entryBytes = bytes.subarray(dataStart, dataStart + compressedSize);

      let xmlBytes = null;
      if (compressionMethod === 0) {
        xmlBytes = entryBytes;
      } else if (compressionMethod === 8) {
        xmlBytes = await inflateBytes(entryBytes, "deflate-raw");
      }
      if (!xmlBytes) return "";
      const xmlText = decoder.decode(xmlBytes);
      return parseXmlTextParagraphs(xmlText);
    }

    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return "";
};

const extractSpreadsheetText = (arrayBuffer) => {
  const workbook = XLSX.read(arrayBuffer, { type: "array" });
  const lines = [];
  workbook.SheetNames.forEach((sheetName) => {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
    rows.forEach((row) => {
      if (!Array.isArray(row)) return;
      const cells = row
        .map((cell) => String(cell || "").trim())
        .filter((cell) => cell && !/^\d+$/.test(cell));
      if (cells.length > 0) {
        lines.push(cells.join(" - "));
      }
    });
  });
  return lines.join("\n");
};

const cleanTopicSegment = (segment) =>
  String(segment || "")
    .replace(/^[\s\-•*\u2022]+/, "")
    .replace(/^\(?\d{1,2}\)?[.)]\s+/, "")
    .replace(/^[a-z]\)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();

const splitDenseLineIntoTopics = (line) => {
  if (line.includes(";")) {
    return line.split(";").map(cleanTopicSegment).filter(Boolean);
  }
  if (line.length > 110 && line.includes(",")) {
    const parts = line.split(",").map(cleanTopicSegment).filter(Boolean);
    if (parts.length > 1 && parts.every((part) => part.length >= 6)) {
      return parts;
    }
  }
  return [cleanTopicSegment(line)].filter(Boolean);
};

const isValidTopicText = (topic) =>
  topic.length >= 4 &&
  /[a-zA-Z]{3,}/.test(topic) &&
  !NOISE_LINE_PATTERN.test(topic) &&
  !WATERMARK_OR_STAMP_PATTERN.test(topic) &&
  !/^hours?\s*[:-]?\s*\d+$/i.test(topic) &&
  !/^https?:\/\//i.test(topic);

export const extractSyllabusTopics = (
  rawText,
  { sessionType = "Theory" } = {},
) => {
  const rawLines = String(rawText || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  // Exclude repeated page headers/footers/watermarks (e.g. "@#Nov2024" on every page)
  const lineCounts = new Map();
  rawLines.forEach((line) => {
    const key = line.toLowerCase();
    lineCounts.set(key, (lineCounts.get(key) || 0) + 1);
  });
  const lines = rawLines.filter(
    (line) =>
      (lineCounts.get(line.toLowerCase()) || 0) < 3 &&
      !WATERMARK_OR_STAMP_PATTERN.test(line),
  );

  const theoryTopics = [];
  const labTopics = [];
  let inLabSection = false;
  let inReferenceSection = false;
  let currentModule = "Module 1";
  let currentLabLabel = "Lab Sessions";

  for (const line of lines) {
    if (
      /^(?:text\s*books?|reference\s*books?|web\s*links?|suggested\s+learning\s+resources?)\b/i.test(
        line,
      )
    ) {
      inReferenceSection = true;
      continue;
    }

    const labHeadingMatch = line.match(LAB_HEADING_PATTERN);
    if (labHeadingMatch) {
      inLabSection = true;
      inReferenceSection = false;
      currentLabLabel = "Lab Sessions";
      const trailing = cleanTopicSegment(labHeadingMatch[1]);
      if (trailing.length >= 6 && isValidTopicText(trailing)) {
        labTopics.push({ moduleLabel: currentLabLabel, topic: trailing });
      }
      continue;
    }

    const moduleMatch = line.match(MODULE_HEADING_PATTERN);
    if (moduleMatch) {
      inReferenceSection = false;
      inLabSection = false;
      currentModule = `Module ${moduleMatch[2].toUpperCase()}`;
      const trailing = cleanTopicSegment(moduleMatch[3]);
      if (trailing.length >= 5 && isValidTopicText(trailing)) {
        splitDenseLineIntoTopics(trailing).forEach((topic) => {
          if (isValidTopicText(topic)) {
            theoryTopics.push({ moduleLabel: currentModule, topic });
          }
        });
      }
      continue;
    }

    if (inReferenceSection || NOISE_LINE_PATTERN.test(line)) {
      continue;
    }

    const expMatch = line.match(EXPERIMENT_LINE_PATTERN);
    if (expMatch) {
      const topic = cleanTopicSegment(expMatch[1]);
      if (isValidTopicText(topic)) {
        labTopics.push({
          moduleLabel: `Lab Expt ${labTopics.length + 1}`,
          topic,
        });
      }
      continue;
    }

    const subTopics = splitDenseLineIntoTopics(line).filter(isValidTopicText);

    const targetList = inLabSection ? labTopics : theoryTopics;
    const targetLabel = inLabSection ? currentLabLabel : currentModule;
    subTopics.forEach((topic) => {
      targetList.push({ moduleLabel: targetLabel, topic });
    });
  }

  if (sessionType === "Lab") {
    if (labTopics.length > 0) return labTopics;
    return theoryTopics.map((item, idx) => ({
      moduleLabel: `Lab Session ${idx + 1}`,
      topic: item.topic,
    }));
  }

  return theoryTopics.length > 0 ? theoryTopics : labTopics;
};

export const buildLessonPlanEntries = ({
  topics = [],
  totalHours = 1,
  sessionType = "Theory",
  subjectName = "",
  fileName = "",
}) => {
  const safeHours = Math.max(1, Math.min(120, Math.round(Number(totalHours) || 1)));

  if (!Array.isArray(topics) || topics.length === 0) {
    const sourceLabel = subjectName || fileName || "Syllabus";
    const moduleCount = sessionType === "Lab" ? safeHours : Math.min(5, safeHours);
    const entries = Array.from({ length: safeHours }, (_, idx) => {
      const moduleIndex =
        sessionType === "Lab"
          ? idx + 1
          : Math.min(moduleCount, Math.floor((idx * moduleCount) / safeHours) + 1);
      return {
        hourNo: idx + 1,
        sessionType,
        moduleLabel:
          sessionType === "Lab"
            ? `Experiment ${moduleIndex}`
            : `Module ${moduleIndex}`,
        plannedTopic:
          sessionType === "Lab"
            ? `${sourceLabel} - Lab Experiment ${idx + 1}`
            : `${sourceLabel} - Module ${moduleIndex} (Hour ${idx + 1})`,
        actualTopic: "",
        status: "",
        remarks: "",
      };
    });
    return { entries, extractedTopicCount: 0, usedFallback: true };
  }

  const entries = [];
  if (topics.length >= safeHours) {
    for (let hourIndex = 0; hourIndex < safeHours; hourIndex += 1) {
      const start = Math.floor((hourIndex * topics.length) / safeHours);
      const end = Math.max(
        start + 1,
        Math.floor(((hourIndex + 1) * topics.length) / safeHours),
      );
      const slice = topics.slice(start, end);
      entries.push({
        hourNo: hourIndex + 1,
        sessionType,
        moduleLabel: slice[0]?.moduleLabel || `Hour ${hourIndex + 1}`,
        plannedTopic: slice.map((item) => item.topic).join("; "),
        actualTopic: "",
        status: "",
        remarks: "",
      });
    }
  } else {
    const baseHoursPerTopic = Math.floor(safeHours / topics.length);
    const extraHours = safeHours % topics.length;
    let currentHour = 1;
    topics.forEach((item, topicIndex) => {
      const span = baseHoursPerTopic + (topicIndex < extraHours ? 1 : 0);
      for (let part = 0; part < span; part += 1) {
        const suffix =
          span === 1
            ? ""
            : sessionType === "Lab"
              ? ` (Part ${part + 1})`
              : part === 0
                ? ""
                : ` (Cont. ${part + 1})`;
        entries.push({
          hourNo: currentHour,
          sessionType,
          moduleLabel: item.moduleLabel || `Hour ${currentHour}`,
          plannedTopic: `${item.topic}${suffix}`,
          actualTopic: "",
          status: "",
          remarks: "",
        });
        currentHour += 1;
      }
    });
  }

  return {
    entries,
    extractedTopicCount: topics.length,
    usedFallback: false,
  };
};

export const generateLessonPlanFromFile = async ({
  file,
  totalHours,
  sessionType = "Theory",
  subjectName = "",
}) => {
  const name = String(file?.name || "").toLowerCase();
  let rawText = "";

  if (name.endsWith(".xlsx") || name.endsWith(".xls") || name.endsWith(".csv")) {
    const buffer = await file.arrayBuffer();
    rawText = extractSpreadsheetText(buffer);
  } else if (name.endsWith(".docx")) {
    const buffer = await file.arrayBuffer();
    rawText = await extractDocxText(buffer);
  } else if (name.endsWith(".pdf")) {
    const buffer = await file.arrayBuffer();
    rawText = await extractPdfText(buffer);
  } else {
    rawText = await file.text();
  }

  const topics = extractSyllabusTopics(rawText, { sessionType });
  return {
    ...buildLessonPlanEntries({
      topics,
      totalHours,
      sessionType,
      subjectName,
      fileName: file?.name || "",
    }),
    generatedAt: new Date().toISOString(),
  };
};
