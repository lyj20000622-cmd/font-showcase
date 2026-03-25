#!/usr/bin/env node
/**
 * Scans fonts/ (one subfolder per family): heaviest upright for headlines,
 * plus a regular/book/roman cut for subtitle (when available).
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fontsRoot = path.join(__dirname, "fonts");
const outPath = path.join(__dirname, "manifest.js");

function listFontsInFamily(dir) {
  const out = [];
  function walk(d) {
    let entries;
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(otf|ttf)$/i.test(e.name)) {
        out.push(path.relative(dir, p).split(path.sep).join("/"));
      }
    }
  }
  walk(dir);
  return out;
}

/** Prefer Regular / Roman / Book / Medium upright for subtitle. */
function pickRegularFontRelPath(dir, heavyRelPath) {
  const fonts = listFontsInFamily(dir);
  if (fonts.length === 0) return null;

  const rank = (relPath) => {
    const l = relPath.toLowerCase();
    let score = 15;
    if (
      /\bitalic\b|\boblique\b|\bobl\b|[^a-z]it\.(otf|ttf)$/i.test(l) ||
      /-it\.(otf|ttf)$/i.test(l)
    ) {
      score -= 120;
    }
    if (/\bxblack\b|\bblack\b/i.test(l)) score -= 90;
    if (/\bheavy\b/i.test(l)) score -= 85;
    if (/extrabold|extra\s*bold|(^|[^a-z])xbold/i.test(l)) score -= 80;
    if (/ultrabold|ultra\s*bold/i.test(l)) score -= 78;
    if (/\bultra\b/i.test(l) && !/light|thin/i.test(l)) score -= 75;
    if (/\bbold\b/i.test(l) && !/semibold/i.test(l)) score -= 55;
    if (/semibold|\bdemi\b/i.test(l)) score -= 35;
    if (/medium/i.test(l)) score += 55;
    if (/regular|roman|(^|[^a-z])book|ltstd\.otf$/i.test(l) || /-regular\./i.test(l)) score += 100;
    if (/\blight\b/i.test(l) && !/bold|black/i.test(l)) score += 40;
    return score;
  };

  const sorted = [...fonts].sort((a, b) => {
    const d = rank(b) - rank(a);
    if (d !== 0) return d;
    return a.localeCompare(b);
  });

  const best = sorted[0];
  if (heavyRelPath && best === heavyRelPath && sorted.length > 1) {
    return sorted[1];
  }
  return best;
}

function encodeFontUrl(folderName, relPath) {
  const parts = [folderName, ...relPath.split("/")].map((s) => encodeURIComponent(s));
  return "fonts/" + parts.join("/");
}

function formatForExt(filename) {
  const base = filename.split("/").pop() || filename;
  return /\.ttf$/i.test(base) ? "truetype" : "opentype";
}

function displayName(folderName) {
  return folderName
    .replace(/^\d+\.\s*/, "")
    .replace(/\s+\[[^\]]+\]\s*$/, "")
    .trim();
}

function isItalicPath(relPath) {
  const l = relPath.toLowerCase();
  /* Catch ExtraBoldItalic, LtIt, etc. (\bitalic\b misses substrings like "extrabolditalic") */
  if (/italic/i.test(l)) return true;
  if (/\boblique\b|\bobl\b|obl\.(otf|ttf)$|obl$/i.test(l)) return true;
  if (/[^a-z]it\.(otf|ttf)$/i.test(l) || /-it\.(otf|ttf)$/i.test(l)) return true;
  return false;
}

function basenameOnly(relPath) {
  const seg = relPath.split("/").pop() || relPath;
  return seg.replace(/\.(otf|ttf)$/i, "");
}

/**
 * Classify upright font file → sort order (light→heavy) + short label for UI.
 */
function classifyHeadlineWeight(relPath) {
  const base = basenameOnly(relPath);
  const l = base.toLowerCase().replace(/\s+/g, "");
  let order = 48;
  let label = null;

  const tryMatch = (re, ord, lab) => {
    if (label !== null) return;
    if (re.test(l) || re.test(base)) {
      order = ord;
      label = lab;
    }
  };

  tryMatch(/\bxblack|xblk/i, 100, "Black");
  tryMatch(/\bblack\b|\bblk\b|(?<![a-z])blk(?![a-z])/i, 98, "Black");
  tryMatch(/\bheavy\b/i, 93, "Heavy");
  tryMatch(/extrabold|extra\s*bold|exbd|(?<!semi)xbold/i, 87, "Extrabold");
  tryMatch(/ultrabold|ultra\s*bold|ultbd|ultrabd/i, 85, "Ultrabold");
  tryMatch(/\bbold\b|\bbd\.|(?<![a-z])bd(?![a-z])/i, 73, "Bold");
  tryMatch(/semibold|semi\s*bold|smbd|demi/i, 63, "Semibold");
  tryMatch(/\bmedium\b|\bmed\.|(?<![a-z])md(?![a-z])/i, 53, "Medium");
  tryMatch(/roman|regular|(?<![a-z])book(?![a-z])|(?<![a-z])reg(?![a-z])/i, 43, "Regular");
  tryMatch(/\blight\b|\blt\.|(?<![a-z])lt(?![a-z])/i, 28, "Light");
  tryMatch(/\bthin\b|\bthn\b/i, 15, "Thin");

  if (!label) {
    label = base.replace(/[_]+/g, " ").slice(0, 36);
    order = 47;
  }

  return { order, label };
}

/**
 * All non-italic .otf/.ttf in family, sorted light → heavy; labels deduped for select.
 */
function buildHeadlineVariants(folderName, dir) {
  const fonts = listFontsInFamily(dir).filter((f) => !isItalicPath(f));
  if (fonts.length === 0) return [];

  const rows = fonts.map((file) => {
    const { order, label } = classifyHeadlineWeight(file);
    return { file, order, label };
  });

  rows.sort((a, b) => a.order - b.order || a.file.localeCompare(b.file));

  const labelUses = new Map();
  const variants = rows.map(({ file, label }) => {
    const n = (labelUses.get(label) || 0) + 1;
    labelUses.set(label, n);
    const displayLabel = n > 1 ? `${label} · ${basenameOnly(file)}` : label;
    return {
      label: displayLabel,
      file,
      url: encodeFontUrl(folderName, file),
      format: formatForExt(file),
    };
  });

  return variants;
}

/**
 * All font files (including italic) for subtitle weight picker; sorted light → heavy.
 */
function buildSubtitleVariants(folderName, dir) {
  const fonts = listFontsInFamily(dir);
  if (fonts.length === 0) return [];

  const rows = fonts.map((file) => {
    const { order, label } = classifyHeadlineWeight(file);
    const italic = isItalicPath(file);
    const sortOrder = order + (italic ? 0.45 : 0);
    const displayLabel = italic ? `${label} Italic` : label;
    return { file, order: sortOrder, label: displayLabel };
  });

  rows.sort((a, b) => a.order - b.order || a.file.localeCompare(b.file));

  const labelUses = new Map();
  return rows.map(({ file, label }) => {
    const n = (labelUses.get(label) || 0) + 1;
    labelUses.set(label, n);
    const displayLabel = n > 1 ? `${label} · ${basenameOnly(file)}` : label;
    return {
      label: displayLabel,
      file,
      url: encodeFontUrl(folderName, file),
      format: formatForExt(file),
    };
  });
}

function indexOfSubtitleDefault(subtitleVariants, regularFile) {
  if (!subtitleVariants.length) return 0;
  const byFile = subtitleVariants.findIndex((v) => v.file === regularFile);
  if (byFile >= 0) return byFile;
  const uprightReg = subtitleVariants.findIndex(
    (v) => v.label.startsWith("Regular") && !v.label.includes("Italic")
  );
  if (uprightReg >= 0) return uprightReg;
  const anyReg = subtitleVariants.findIndex((v) => /\bRegular\b/.test(v.label));
  return anyReg >= 0 ? anyReg : 0;
}

const dirs = fs
  .readdirSync(fontsRoot, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

const entries = [];
let idx = 0;
for (const folder of dirs) {
  const full = path.join(fontsRoot, folder);
  const baseFamily = "Showcase-" + String(idx).padStart(3, "0");
  const headlineVariants = buildHeadlineVariants(folder, full);
  if (headlineVariants.length === 0) continue;

  const defaultHeadlineIndex = headlineVariants.length - 1;
  const defVar = headlineVariants[defaultHeadlineIndex];
  const regFile = pickRegularFontRelPath(full, defVar.file);
  const regSame = !regFile || regFile === defVar.file;
  const regularFile = regSame ? defVar.file : regFile;
  const regularUrl = encodeFontUrl(folder, regularFile);
  const regularFormat = formatForExt(regularFile);

  const subtitleVariants = buildSubtitleVariants(folder, full);
  const defaultSubtitleIndex = indexOfSubtitleDefault(subtitleVariants, regularFile);

  entries.push({
    id: "f" + String(idx).padStart(3, "0"),
    label: displayName(folder),
    folder,
    file: defVar.file,
    url: defVar.url,
    format: defVar.format,
    cssFamily: baseFamily,
    headlineVariants,
    defaultHeadlineIndex,
    subtitleVariants,
    defaultSubtitleIndex,
    regularFile,
    regularUrl,
    regularFormat,
    regularCssFamily: regSame ? null : baseFamily + "-Reg",
  });
  idx++;
}

const json = JSON.stringify(entries, null, 2);
const body = `// Auto-generated by generate-manifest.mjs — do not edit by hand
window.__FONT_MANIFEST = ${json};
`;
fs.writeFileSync(outPath, body, "utf8");
console.log("Wrote", outPath, "with", entries.length, "families.");
