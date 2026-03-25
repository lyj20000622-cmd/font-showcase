/**
 * Google Fonts + one system font, prepended before local manifest entries.
 * Loaded after manifest.js; read by showcase.js as window.__PINNED_FONTS.
 */
(function () {
  const unboundedWeights = [200, 300, 400, 500, 600, 700, 800, 900];
  const unboundedLabels = [
    "ExtraLight",
    "Light",
    "Regular",
    "Medium",
    "Semibold",
    "Bold",
    "ExtraBold",
    "Black",
  ];
  const unboundedVariants = unboundedWeights.map((w, i) => ({
    label: unboundedLabels[i] || String(w),
    fontWeight: String(w),
    fontStyle: "normal",
  }));

  const platypiW = [300, 400, 500, 600, 700, 800];
  const platypiNames = {
    300: "Light",
    400: "Regular",
    500: "Medium",
    600: "Semibold",
    700: "Bold",
    800: "ExtraBold",
  };
  const platypiHeadline = platypiW.map((w) => ({
    label: platypiNames[w],
    fontWeight: String(w),
    fontStyle: "normal",
  }));
  const platypiSubtitle = [];
  platypiW.forEach((w) => {
    platypiSubtitle.push({
      label: platypiNames[w],
      fontWeight: String(w),
      fontStyle: "normal",
    });
    platypiSubtitle.push({
      label: platypiNames[w] + " Italic",
      fontWeight: String(w),
      fontStyle: "italic",
    });
  });

  const single = (label, family, stack, specimenUrl) => ({
    label,
    webFontFamily: family,
    webFontStack: stack,
    googleFontsUrl: specimenUrl,
    cssFamily: "Web-" + family.replace(/\s+/g, "-"),
    file: "",
    url: "",
    format: "opentype",
    headlineVariants: [{ label: "Regular", fontWeight: "400", fontStyle: "normal" }],
    defaultHeadlineIndex: 0,
    subtitleVariants: [{ label: "Regular", fontWeight: "400", fontStyle: "normal" }],
    defaultSubtitleIndex: 0,
  });

  window.__PINNED_FONTS = [
    {
      id: "pinned-unbounded",
      label: "Unbounded",
      webFontFamily: "Unbounded",
      webFontStack: "sans-serif",
      googleFontsUrl: "https://fonts.google.com/specimen/Unbounded",
      cssFamily: "Web-Unbounded",
      file: "",
      url: "",
      format: "opentype",
      headlineVariants: unboundedVariants,
      defaultHeadlineIndex: 7,
      subtitleVariants: unboundedVariants,
      defaultSubtitleIndex: 2,
    },
    {
      id: "pinned-platypi",
      label: "Platypi",
      webFontFamily: "Platypi",
      webFontStack: "serif",
      googleFontsUrl: "https://fonts.google.com/specimen/Platypi",
      cssFamily: "Web-Platypi",
      file: "",
      url: "",
      format: "opentype",
      headlineVariants: platypiHeadline,
      defaultHeadlineIndex: 6,
      subtitleVariants: platypiSubtitle,
      defaultSubtitleIndex: 2,
    },
    {
      id: "pinned-instrument-serif",
      label: "Instrument Serif",
      webFontFamily: "Instrument Serif",
      webFontStack: "serif",
      googleFontsUrl: "https://fonts.google.com/specimen/Instrument+Serif",
      cssFamily: "Web-Instrument-Serif",
      file: "",
      url: "",
      format: "opentype",
      headlineVariants: [{ label: "Regular", fontWeight: "400", fontStyle: "normal" }],
      defaultHeadlineIndex: 0,
      subtitleVariants: [
        { label: "Regular", fontWeight: "400", fontStyle: "normal" },
        { label: "Italic", fontWeight: "400", fontStyle: "italic" },
      ],
      defaultSubtitleIndex: 0,
    },
    Object.assign(single("Caprasimo", "Caprasimo", "serif", "https://fonts.google.com/specimen/Caprasimo"), {
      id: "pinned-caprasimo",
    }),
    Object.assign(single("Jersey 25", "Jersey 25", "sans-serif", "https://fonts.google.com/specimen/Jersey+25"), {
      id: "pinned-jersey-25",
    }),
    Object.assign(single("VT323", "VT323", "monospace", "https://fonts.google.com/specimen/VT323"), {
      id: "pinned-vt323",
    }),
    {
      id: "pinned-bernard-mt-condensed",
      label: "Bernard MT Condensed",
      webFontFamily: "Bernard MT Condensed",
      webFontStack: '"Arial Narrow","Helvetica Neue",sans-serif',
      googleFontsUrl: "https://learn.microsoft.com/en-us/typography/font-list/bernard-mt-condensed",
      cssFamily: "Web-Bernard-MT-Condensed",
      file: "",
      url: "",
      format: "opentype",
      headlineVariants: [{ label: "Regular", fontWeight: "400", fontStyle: "normal" }],
      defaultHeadlineIndex: 0,
      subtitleVariants: [{ label: "Regular", fontWeight: "400", fontStyle: "normal" }],
      defaultSubtitleIndex: 0,
    },
  ];
})();
