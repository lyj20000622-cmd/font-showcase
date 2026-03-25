(function () {
  const PER_PAGE = 10;
  const BASE_MANIFEST = window.__FONT_MANIFEST;
  const PINNED_FONTS = Array.isArray(window.__PINNED_FONTS) ? window.__PINNED_FONTS : [];

  if (!Array.isArray(BASE_MANIFEST) || BASE_MANIFEST.length === 0) {
    document.body.innerHTML =
      '<p style="padding:2rem">Missing <code>manifest.js</code>. Run <code>node generate-manifest.mjs</code> in the project root, then reload.</p>';
    return;
  }

  let uploadedFonts = [];

  function getFullManifest() {
    return PINNED_FONTS.concat(uploadedFonts).concat(BASE_MANIFEST);
  }

  const subtitleEl = document.getElementById("subtitle");
  const sampleEl = document.getElementById("sample");
  const sizeEl = document.getElementById("size");
  const sizeValEl = document.getElementById("sizeVal");
  const subtitleScaleEl = document.getElementById("subtitleScale");
  const subtitleScaleValEl = document.getElementById("subtitleScaleVal");
  const tabsEl = document.getElementById("tabs");
  const panelsEl = document.getElementById("panels");
  const applyModal = document.getElementById("applyModal");
  const applyModalFamily = document.getElementById("applyModalFamily");
  const applyModalMain = document.getElementById("applyModalMain");
  const applyModalSub = document.getElementById("applyModalSub");
  const fontUploadInput = document.getElementById("fontUpload");
  const fontUploadBtn = document.getElementById("fontUploadBtn");
  const loadedHeadlineVar = new Set();
  const loadedSubtitleVar = new Set();
  const APPLY_MODAL_CLOSE_MS = 450;
  let applyModalCloseTimer = null;

  let pages = [];
  let panelNodes = [];

  function applyModalPrefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function closeApplyModal() {
    if (!applyModal || applyModal.hidden) return;
    if (applyModalCloseTimer) {
      clearTimeout(applyModalCloseTimer);
      applyModalCloseTimer = null;
    }
    applyModal.classList.remove("is-open");
    if (applyModalPrefersReducedMotion()) {
      applyModal.hidden = true;
      document.body.style.overflow = "";
      return;
    }
    document.body.style.overflow = "hidden";
    applyModalCloseTimer = setTimeout(function () {
      applyModalCloseTimer = null;
      applyModal.hidden = true;
      document.body.style.overflow = "";
    }, APPLY_MODAL_CLOSE_MS);
  }

  function isWebFontEntry(entry) {
    return Boolean(entry && entry.webFontFamily);
  }

  function openApplyModal(entry, selectH, selectS) {
    if (!applyModal || !applyModalMain || !applyModalSub || !applyModalFamily) return;
    const hIdx = Number(selectH.value);
    const sIdx = Number(selectS.value);
    if (hIdx < 0 || !entry.headlineVariants[hIdx]) return;
    const subs = getSubtitleVariants(entry);
    if (sIdx < 0 || !subs[sIdx]) return;
    applyModalFamily.textContent = entry.label;
    applyModalMain.textContent = sampleEl.value.length ? sampleEl.value : " ";
    applyModalSub.textContent = subtitleEl.value.trim() ? subtitleEl.value : " ";

    if (isWebFontEntry(entry)) {
      const hv = entry.headlineVariants[hIdx];
      const sv = subs[sIdx];
      applyWebFontToEl(applyModalMain, entry, hv, true);
      applyWebFontToEl(applyModalSub, entry, sv, false);
    } else {
      ensureHeadlineVariant(entry, hIdx);
      ensureSubtitleVariant(entry, sIdx);
      applyLocalHeadlineToEl(applyModalMain, entry, hIdx);
      applyLocalSubtitleToEl(applyModalSub, entry, sIdx);
    }

    if (applyModalCloseTimer) {
      clearTimeout(applyModalCloseTimer);
      applyModalCloseTimer = null;
    }
    applyModal.classList.remove("is-open");
    applyModal.hidden = false;
    document.body.style.overflow = "hidden";
    if (applyModalPrefersReducedMotion()) {
      applyModal.classList.add("is-open");
      return;
    }
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        applyModal.classList.add("is-open");
      });
    });
  }

  function escCssUrl(s) {
    return String(s).replace(/'/g, "\\'");
  }

  function basename(relPath) {
    const parts = relPath.split("/");
    return parts[parts.length - 1] || "font";
  }

  function applyWebFontToEl(el, entry, variant, enforceUprightHeadline) {
    el.style.fontFamily = "'" + escCssUrl(entry.webFontFamily) + "', " + entry.webFontStack;
    el.style.fontWeight = variant.fontWeight != null ? String(variant.fontWeight) : "400";
    el.style.fontStyle = enforceUprightHeadline ? "normal" : variant.fontStyle || "normal";
    if (variant.fontVariationSettings) {
      el.style.fontVariationSettings = variant.fontVariationSettings;
    } else if (enforceUprightHeadline) {
      el.style.fontVariationSettings = '"ital" 0, "slnt" 0';
    } else {
      el.style.fontVariationSettings = "";
    }
  }

  function applyLocalHeadlineToEl(el, entry, vIdx) {
    const fam = entry.cssFamily + "-H" + vIdx;
    el.style.fontFamily = "'" + escCssUrl(fam) + "', serif";
    el.style.fontWeight = "400";
    el.style.fontStyle = "normal";
    el.style.fontVariationSettings = '"ital" 0, "slnt" 0';
  }

  function applyLocalSubtitleToEl(el, entry, sIdx) {
    const fam = entry.cssFamily + "-S" + sIdx;
    el.style.fontFamily = "'" + escCssUrl(fam) + "', serif";
    el.style.fontWeight = "400";
    el.style.fontStyle = "normal";
    el.style.fontVariationSettings = "";
  }

  function getSubtitleVariants(entry) {
    if (Array.isArray(entry.subtitleVariants) && entry.subtitleVariants.length > 0) {
      return entry.subtitleVariants;
    }
    if (entry.headlineVariants && entry.headlineVariants.length > 0) {
      return entry.headlineVariants;
    }
    return [{ label: "Default", file: entry.file, url: entry.url, format: entry.format }];
  }

  function defaultSubtitleIndex(entry, subs) {
    if (
      entry.defaultSubtitleIndex != null &&
      entry.defaultSubtitleIndex >= 0 &&
      entry.defaultSubtitleIndex < subs.length
    ) {
      return entry.defaultSubtitleIndex;
    }
    return 0;
  }

  function ensureHeadlineVariant(entry, vIdx) {
    if (isWebFontEntry(entry)) return;
    const key = entry.id + ":h:" + vIdx;
    if (loadedHeadlineVar.has(key)) return;
    loadedHeadlineVar.add(key);
    const v = entry.headlineVariants[vIdx];
    if (!v) return;
    const fam = entry.cssFamily + "-H" + vIdx;
    const style = document.createElement("style");
    style.setAttribute("data-headline-var", key);
    style.textContent =
      "@font-face{font-family:'" +
      escCssUrl(fam) +
      "';src:url('" +
      escCssUrl(v.url) +
      "') format('" +
      v.format +
      "');font-display:swap;}";
    document.head.appendChild(style);
  }

  function ensureSubtitleVariant(entry, sIdx) {
    if (isWebFontEntry(entry)) return;
    const subs = getSubtitleVariants(entry);
    const v = subs[sIdx];
    if (!v) return;
    const key = entry.id + ":s:" + sIdx;
    if (loadedSubtitleVar.has(key)) return;
    loadedSubtitleVar.add(key);
    const fam = entry.cssFamily + "-S" + sIdx;
    const style = document.createElement("style");
    style.setAttribute("data-sub-var", key);
    style.textContent =
      "@font-face{font-family:'" +
      escCssUrl(fam) +
      "';src:url('" +
      escCssUrl(v.url) +
      "') format('" +
      v.format +
      "');font-display:swap;}";
    document.head.appendChild(style);
  }

  function setPreviewSize(px) {
    document.documentElement.style.setProperty("--preview-size", px + "px");
    sizeValEl.textContent = String(px);
  }

  function setSubtitleScale(percent) {
    document.documentElement.style.setProperty("--subtitle-mult", String(percent / 100));
    subtitleScaleValEl.textContent = String(percent);
  }

  function createFontCard(entry) {
    const variants = entry.headlineVariants || [];
    if (variants.length === 0) return null;

    const subs = getSubtitleVariants(entry);
    const subDefIdx = defaultSubtitleIndex(entry, subs);

    const defaultHIdx =
      entry.defaultHeadlineIndex != null
        ? Math.min(entry.defaultHeadlineIndex, variants.length - 1)
        : variants.length - 1;

    const card = document.createElement("article");
    card.className = "card";
    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = entry.label;

    const stack = document.createElement("div");
    stack.className = "preview-stack";

    const preview = document.createElement("div");
    preview.className = "preview preview-main";
    preview.style.fontWeight = "400";
    preview.textContent = sampleEl.value.length ? sampleEl.value : " ";

    const subLine = document.createElement("div");
    subLine.className = "preview-subtitle";
    subLine.style.fontWeight = "400";
    subLine.style.fontStyle = "normal";
    subLine.textContent = subtitleEl.value.trim() ? subtitleEl.value : " ";

    stack.appendChild(preview);
    stack.appendChild(subLine);

    const weightWrap = document.createElement("div");
    weightWrap.className = "card-weight-controls";

    const row = document.createElement("div");
    row.className = "card-weight-row";

    const colH = document.createElement("div");
    colH.className = "card-weight-col";
    const selHId = "hw-" + entry.id;
    const labelH = document.createElement("label");
    labelH.className = "card-weight-col-label";
    labelH.setAttribute("for", selHId);
    labelH.textContent = "Headline weight";
    const selectH = document.createElement("select");
    selectH.id = selHId;
    selectH.className = "card-weight-select";
    selectH.setAttribute("aria-label", "Headline weight for " + entry.label);
    variants.forEach((v, i) => {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = v.label;
      selectH.appendChild(opt);
    });
    colH.appendChild(labelH);
    colH.appendChild(selectH);

    const colS = document.createElement("div");
    colS.className = "card-weight-col";
    const selSId = "sw-" + entry.id;
    const labelS = document.createElement("label");
    labelS.className = "card-weight-col-label";
    labelS.setAttribute("for", selSId);
    labelS.textContent = "Subtitle weight";
    const selectS = document.createElement("select");
    selectS.id = selSId;
    selectS.className = "card-weight-select";
    selectS.setAttribute("aria-label", "Subtitle weight for " + entry.label);
    subs.forEach((v, i) => {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = v.label;
      selectS.appendChild(opt);
    });
    colS.appendChild(labelS);
    colS.appendChild(selectS);

    row.appendChild(colH);
    row.appendChild(colS);
    weightWrap.appendChild(row);

    const downloads = document.createElement("div");
    downloads.className = "card-downloads";
    const aHeavy = document.createElement("a");
    aHeavy.className = "card-download card-download--headline";
    aHeavy.textContent = "Download";

    const btnApply = document.createElement("button");
    btnApply.type = "button";
    btnApply.className = "card-apply";
    btnApply.textContent = "Apply";

    function wireDownloadForWeb() {
      aHeavy.classList.remove("card-download--inactive");
      if (entry.googleFontsUrl) {
        aHeavy.href = entry.googleFontsUrl;
        aHeavy.target = "_blank";
        aHeavy.rel = "noopener noreferrer";
        aHeavy.removeAttribute("download");
        aHeavy.title = "Open font page";
      } else {
        aHeavy.removeAttribute("href");
        aHeavy.removeAttribute("target");
        aHeavy.removeAttribute("rel");
        aHeavy.removeAttribute("download");
        aHeavy.classList.add("card-download--inactive");
        aHeavy.title = "";
      }
    }

    function wireDownloadForLocal(v) {
      aHeavy.classList.remove("card-download--inactive");
      aHeavy.href = v.url;
      aHeavy.setAttribute("download", basename(v.file));
      aHeavy.removeAttribute("target");
      aHeavy.removeAttribute("rel");
      aHeavy.title = "";
    }

    function applyHeadlineVariant(hIdx) {
      const i = Number(hIdx);
      if (i < 0 || i >= variants.length) return;
      if (isWebFontEntry(entry)) {
        applyWebFontToEl(preview, entry, variants[i], true);
        wireDownloadForWeb();
      } else {
        ensureHeadlineVariant(entry, i);
        applyLocalHeadlineToEl(preview, entry, i);
        wireDownloadForLocal(variants[i]);
      }
    }

    function applySubtitleVariant(sIdx) {
      const j = Number(sIdx);
      if (j < 0 || j >= subs.length) return;
      if (isWebFontEntry(entry)) {
        applyWebFontToEl(subLine, entry, subs[j], false);
      } else {
        ensureSubtitleVariant(entry, j);
        applyLocalSubtitleToEl(subLine, entry, j);
      }
    }

    selectH.addEventListener("change", function () {
      applyHeadlineVariant(selectH.value);
    });
    selectS.addEventListener("change", function () {
      applySubtitleVariant(selectS.value);
    });

    selectH.value = String(defaultHIdx);
    selectS.value = String(subDefIdx);
    applyHeadlineVariant(defaultHIdx);
    applySubtitleVariant(subDefIdx);

    btnApply.addEventListener("click", function () {
      openApplyModal(entry, selectH, selectS);
    });

    downloads.appendChild(aHeavy);
    downloads.appendChild(btnApply);

    card.appendChild(title);
    card.appendChild(stack);
    card.appendChild(weightWrap);
    card.appendChild(downloads);
    return card;
  }

  function renderPanel(pageIndex) {
    const page = pages[pageIndex];
    const panel = document.createElement("div");
    panel.className = "panel";
    panel.id = "panel-" + pageIndex;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-hidden", "true");
    const grid = document.createElement("div");
    grid.className = "grid";

    page.forEach((entry) => {
      const card = createFontCard(entry);
      if (card) grid.appendChild(card);
    });

    panel.appendChild(grid);
    return panel;
  }

  function refreshGrids(forceTabIndex) {
    const manifest = getFullManifest();
    const prevTab = tabsEl.querySelector('.tab[aria-selected="true"]');
    let keepIndex = 0;
    if (prevTab && prevTab.id && /^tab-\d+$/.test(prevTab.id)) {
      keepIndex = Number(prevTab.id.slice(4)) || 0;
    }

    pages = [];
    for (let i = 0; i < manifest.length; i += PER_PAGE) {
      pages.push(manifest.slice(i, i + PER_PAGE));
    }

    tabsEl.innerHTML = "";
    panelsEl.innerHTML = "";

    pages.forEach((_, i) => {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "tab";
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", i === 0 ? "true" : "false");
      tab.setAttribute("aria-controls", "panel-" + i);
      tab.id = "tab-" + i;
      const start = i * PER_PAGE + 1;
      const end = Math.min((i + 1) * PER_PAGE, manifest.length);
      tab.textContent = "Group " + (i + 1);
      tab.title = "Fonts " + start + "–" + end + " of " + manifest.length;
      tab.addEventListener("click", function () {
        activateTab(i);
      });
      tabsEl.appendChild(tab);
    });

    pages.forEach(function (_, i) {
      panelsEl.appendChild(renderPanel(i));
    });

    panelNodes = panelsEl.querySelectorAll(".panel");
    const chosen =
      forceTabIndex != null
        ? Math.max(0, Math.min(forceTabIndex, pages.length - 1))
        : Math.max(0, Math.min(keepIndex, pages.length - 1));
    activateTab(chosen);
  }

  function activateTab(index) {
    tabsEl.querySelectorAll(".tab").forEach(function (t, i) {
      t.setAttribute("aria-selected", i === index ? "true" : "false");
    });
    panelNodes.forEach(function (p, i) {
      const on = i === index;
      p.classList.toggle("active", on);
      p.setAttribute("aria-hidden", on ? "false" : "true");
    });
  }

  function syncPreviewText() {
    const text = sampleEl.value;
    panelsEl.querySelectorAll(".preview-main").forEach(function (el) {
      el.textContent = text.length ? text : " ";
    });
  }

  function syncSubtitleText() {
    const t = subtitleEl.value.trim();
    panelsEl.querySelectorAll(".preview-subtitle").forEach(function (el) {
      el.textContent = t.length ? subtitleEl.value : " ";
    });
  }

  function formatFromFilename(name) {
    const m = /\.(ttf|otf|woff2|woff)$/i.exec(name);
    if (!m) return "opentype";
    const ext = m[1].toLowerCase();
    if (ext === "ttf") return "truetype";
    if (ext === "otf") return "opentype";
    if (ext === "woff2") return "woff2";
    return "woff";
  }

  function buildUploadedEntry(file, uniqueSuffix) {
    const url = URL.createObjectURL(file);
    const fmt = formatFromFilename(file.name);
    const label = file.name.replace(/\.(otf|ttf|woff2?)$/i, "").replace(/[-_]+/g, " ");
    const id =
      "up" + Date.now().toString(36) + "x" + String(uniqueSuffix) + "x" + Math.random().toString(36).slice(2, 8);
    const cssFamily = "Showcase-" + id;
    const variant = { label: "Uploaded", file: file.name, url: url, format: fmt };
    return {
      id: id,
      label: label,
      folder: "",
      file: file.name,
      url: url,
      format: fmt,
      cssFamily: cssFamily,
      headlineVariants: [variant],
      defaultHeadlineIndex: 0,
      subtitleVariants: [variant],
      defaultSubtitleIndex: 0,
      regularFile: null,
      regularUrl: null,
      regularFormat: null,
      regularCssFamily: null,
    };
  }

  subtitleEl.addEventListener("input", syncSubtitleText);
  sampleEl.addEventListener("input", syncPreviewText);
  sizeEl.addEventListener("input", function () {
    setPreviewSize(Number(sizeEl.value));
  });
  subtitleScaleEl.addEventListener("input", function () {
    setSubtitleScale(Number(subtitleScaleEl.value));
  });

  refreshGrids();
  setPreviewSize(Number(sizeEl.value));
  setSubtitleScale(Number(subtitleScaleEl.value));
  syncSubtitleText();

  if (fontUploadBtn && fontUploadInput) {
    fontUploadBtn.addEventListener("click", function () {
      fontUploadInput.click();
    });
    fontUploadInput.addEventListener("change", function () {
      const list = Array.prototype.slice.call(this.files || []);
      this.value = "";
      let added = false;
      list.forEach(function (file, idx) {
        if (!file || !/\.(otf|ttf|woff2?)$/i.test(file.name)) return;
        uploadedFonts.push(buildUploadedEntry(file, idx));
        added = true;
      });
      if (added) {
        refreshGrids(0);
        syncPreviewText();
        syncSubtitleText();
      }
    });
  }

  if (applyModal) {
    applyModal.querySelectorAll("[data-apply-close]").forEach(function (node) {
      node.addEventListener("click", closeApplyModal);
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && applyModal && !applyModal.hidden) {
      closeApplyModal();
    }
  });
})();
