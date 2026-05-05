const roles = ["Base", "Surface", "Text", "Accent", "Support", "Warn"];
const roleKeys = ["base", "surface", "text", "accent", "support", "warn"];
const defaults = {
  seed: "#2f6fed",
  mode: "balanced",
  energy: 56,
  depth: 48,
  warmth: 0,
  name: "Indigo Signal",
};

let appTheme = loadAppTheme();
document.documentElement.dataset.appTheme = appTheme;

const state = {
  ...defaults,
  colors: [],
  locked: Array(6).fill(false),
  saved: loadSavedThemes(),
  nameTouched: false,
};

const els = {
  seedColor: document.querySelector("#seedColor"),
  appThemeBtn: document.querySelector("#appThemeBtn"),
  themeName: document.querySelector("#themeName"),
  activeThemeName: document.querySelector("#activeThemeName"),
  energyRange: document.querySelector("#energyRange"),
  depthRange: document.querySelector("#depthRange"),
  warmthRange: document.querySelector("#warmthRange"),
  energyValue: document.querySelector("#energyValue"),
  depthValue: document.querySelector("#depthValue"),
  warmthValue: document.querySelector("#warmthValue"),
  paletteGrid: document.querySelector("#paletteGrid"),
  exportCode: document.querySelector("#exportCode"),
  contrastGrid: document.querySelector("#contrastGrid"),
  contrastSummary: document.querySelector("#contrastSummary"),
  metricValue: document.querySelector("#metricValue"),
  metricNote: document.querySelector("#metricNote"),
  savedList: document.querySelector("#savedList"),
  toast: document.querySelector("#toast"),
};

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function wrapHue(hue) {
  return ((hue % 360) + 360) % 360;
}

function hexToRgb(hex) {
  const normalized = hex.replace("#", "");
  const value = parseInt(normalized, 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function rgbToHex({ r, g, b }) {
  return `#${[r, g, b]
    .map((value) => Math.round(clamp(value, 0, 255)).toString(16).padStart(2, "0"))
    .join("")}`;
}

function rgbToHsl({ r, g, b }) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h *= 60;
  }

  return { h, s: s * 100, l: l * 100 };
}

function hslToRgb({ h, s, l }) {
  h = wrapHue(h) / 360;
  s = clamp(s, 0, 100) / 100;
  l = clamp(l, 0, 100) / 100;

  if (s === 0) {
    const value = l * 255;
    return { r: value, g: value, b: value };
  }

  const hueToRgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: hueToRgb(p, q, h + 1 / 3) * 255,
    g: hueToRgb(p, q, h) * 255,
    b: hueToRgb(p, q, h - 1 / 3) * 255,
  };
}

function hslToHex(hsl) {
  return rgbToHex(hslToRgb(hsl));
}

function readableText(hex) {
  return contrastRatio(hex, "#111827") >= contrastRatio(hex, "#ffffff") ? "#111827" : "#ffffff";
}

function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const channels = [r, g, b].map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrastRatio(a, b) {
  const lighter = Math.max(relativeLuminance(a), relativeLuminance(b));
  const darker = Math.min(relativeLuminance(a), relativeLuminance(b));
  return (lighter + 0.05) / (darker + 0.05);
}

function makePalette() {
  const seedHsl = rgbToHsl(hexToRgb(state.seed));
  const energy = Number(state.energy);
  const depth = Number(state.depth);
  const warmth = Number(state.warmth);
  const saturation = clamp(seedHsl.s + (energy - 50) * 0.45, 36, 88);
  const dark = clamp(12 + depth * 0.17, 10, 31);
  const paper = clamp(98 - depth * 0.08, 88, 98);
  const mid = clamp(52 + energy * 0.1 - depth * 0.12, 40, 66);
  const hue = wrapHue(seedHsl.h + warmth * 0.35);
  const offsets = {
    balanced: [0, 24, 0, 0, 154, 34],
    analogous: [0, -18, 0, 22, 42, -36],
    contrast: [0, 0, 0, 180, 142, 28],
    triad: [0, 0, 0, 120, 240, 36],
  }[state.mode];

  const next = [
    hslToHex({ h: hue + offsets[0], s: clamp(saturation * 0.68, 24, 72), l: clamp(96 - depth * 0.1, 82, 96) }),
    hslToHex({ h: hue + offsets[1], s: clamp(saturation * 0.42, 16, 56), l: paper }),
    hslToHex({ h: hue + offsets[2], s: clamp(saturation * 0.38, 18, 58), l: dark }),
    hslToHex({ h: hue + offsets[3], s: saturation, l: mid }),
    hslToHex({ h: hue + offsets[4], s: clamp(saturation * 0.82, 34, 84), l: clamp(mid + 5, 42, 70) }),
    hslToHex({ h: hue + offsets[5], s: clamp(saturation * 0.9, 38, 88), l: clamp(46 + warmth * 0.12, 38, 58) }),
  ];

  state.colors = next.map((color, index) => (state.locked[index] && state.colors[index] ? state.colors[index] : color));
}

function generatedThemeName() {
  const { h, s, l } = rgbToHsl(hexToRgb(state.seed));
  const hueNames = [
    [18, "Crimson"],
    [42, "Amber"],
    [72, "Citrine"],
    [150, "Verdant"],
    [195, "Aqua"],
    [235, "Azure"],
    [275, "Violet"],
    [320, "Magenta"],
    [360, "Crimson"],
  ];
  const hueName = hueNames.find(([limit]) => h <= limit)?.[1] || "Chroma";
  const tone = l < 38 ? "Deep" : l > 64 ? "Light" : s > 70 ? "Vivid" : "Soft";
  const modeName = {
    balanced: "Balance",
    analogous: "Drift",
    contrast: "Contrast",
    triad: "Triad",
  }[state.mode];

  return `${tone} ${hueName} ${modeName}`;
}

function refreshGeneratedName() {
  if (state.nameTouched) return;
  state.name = generatedThemeName();
  els.themeName.value = state.name;
}

function randomHex() {
  const hue = Math.floor(Math.random() * 360);
  const sat = 48 + Math.floor(Math.random() * 36);
  const light = 42 + Math.floor(Math.random() * 18);
  return hslToHex({ h: hue, s: sat, l: light });
}

function themeObject() {
  return Object.fromEntries(roleKeys.map((key, index) => [key, state.colors[index]]));
}

function cssExport() {
  const theme = themeObject();
  return `:root {\n${Object.entries(theme)
    .map(([key, value]) => `  --color-${key}: ${value};`)
    .join("\n")}\n}`;
}

function jsonExport() {
  return JSON.stringify(
    {
      name: state.name,
      mode: state.mode,
      colors: themeObject(),
    },
    null,
    2,
  );
}

function applyPreviewVars() {
  const [base, surface, text, accent, support, warn] = state.colors;
  const root = document.documentElement;
  root.style.setProperty("--theme-bg", base);
  root.style.setProperty("--theme-surface", surface);
  root.style.setProperty("--theme-text", text);
  root.style.setProperty("--theme-accent", accent);
  root.style.setProperty("--theme-accent-2", support);
  root.style.setProperty("--theme-warning", warn);
  root.style.setProperty("--theme-muted", hslToHex({ ...rgbToHsl(hexToRgb(text)), l: 48, s: 22 }));
  root.style.setProperty("--theme-line", hslToHex({ ...rgbToHsl(hexToRgb(text)), l: 82, s: 15 }));
  root.style.setProperty("--theme-on-accent", readableText(accent));
}

function renderPalette() {
  els.paletteGrid.innerHTML = "";
  state.colors.forEach((color, index) => {
    const text = readableText(color);
    const swatch = document.createElement("article");
    swatch.className = "swatch";
    swatch.style.setProperty("--swatch", color);
    swatch.style.setProperty("--swatch-text", text);
    swatch.style.setProperty("--shade-opacity", text === "#ffffff" ? "0.68" : "0");
    swatch.innerHTML = `
      <div class="swatch-content">
        <span class="swatch-role">${roles[index]}</span>
        <input class="swatch-hex" aria-label="${roles[index]} hex value" value="${color.toUpperCase()}" maxlength="7" data-index="${index}" />
        <div class="swatch-actions">
          <button type="button" title="Copy ${roles[index]}" aria-label="Copy ${roles[index]}" data-action="copy" data-index="${index}">
            <i data-lucide="copy"></i>
          </button>
          <button class="${state.locked[index] ? "active" : ""}" type="button" title="${state.locked[index] ? "Unlock" : "Lock"} ${roles[index]}" aria-label="${state.locked[index] ? "Unlock" : "Lock"} ${roles[index]}" data-action="lock" data-index="${index}">
            <i data-lucide="${state.locked[index] ? "lock" : "unlock"}"></i>
          </button>
        </div>
      </div>
    `;
    els.paletteGrid.appendChild(swatch);
  });
  refreshIcons();
}

function renderContrast() {
  const pairs = [
    ["Text on Base", state.colors[2], state.colors[0]],
    ["Text on Surface", state.colors[2], state.colors[1]],
    ["Accent on Base", state.colors[3], state.colors[0]],
    ["Base on Accent", state.colors[0], state.colors[3]],
    ["Text on Support", state.colors[2], state.colors[4]],
    ["Warn on Surface", state.colors[5], state.colors[1]],
  ];

  const results = pairs.map(([label, foreground, background]) => ({
    label,
    ratio: contrastRatio(foreground, background),
  }));
  const passing = results.filter((item) => item.ratio >= 4.5).length;
  els.contrastSummary.textContent = `${passing}/${results.length} AA pairs`;
  els.metricValue.textContent = `${passing}/${results.length}`;
  els.metricNote.textContent = passing === results.length ? "all checks pass" : "contrast checks";
  els.contrastGrid.innerHTML = results
    .map((item) => {
      const pass = item.ratio >= 4.5;
      return `
        <div class="contrast-item">
          <span>${item.label}</span>
          <strong>${item.ratio.toFixed(2)}</strong>
          <span class="badge ${pass ? "pass" : "fail"}">${pass ? "AA" : "Tune"}</span>
        </div>
      `;
    })
    .join("");
}

function renderSaved() {
  if (!state.saved.length) {
    els.savedList.innerHTML = `<p class="empty-state">Saved palettes will appear here.</p>`;
    return;
  }

  els.savedList.innerHTML = state.saved
    .map(
      (theme, index) => `
        <article class="saved-theme">
          <div>
            <strong>${theme.name}</strong>
            <div class="saved-swatches">
              ${theme.colors.map((color) => `<span style="background:${color}"></span>`).join("")}
            </div>
          </div>
          <button type="button" data-load-saved="${index}">Load</button>
        </article>
      `,
    )
    .join("");
}

function render() {
  refreshGeneratedName();
  makePalette();
  els.energyValue.value = state.energy;
  els.depthValue.value = state.depth;
  els.warmthValue.value = state.warmth;
  els.activeThemeName.textContent = state.name || "Untitled Theme";
  els.exportCode.textContent = cssExport();
  applyPreviewVars();
  renderPalette();
  renderContrast();
  renderSaved();
}

function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`${label} copied`);
  } catch {
    showToast("Copy blocked by browser");
  }
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => els.toast.classList.remove("show"), 1900);
}

function saveThemes() {
  localStorage.setItem("chromaWorkshopThemes", JSON.stringify(state.saved));
}

function loadSavedThemes() {
  try {
    return JSON.parse(localStorage.getItem("chromaWorkshopThemes")) || [];
  } catch {
    return [];
  }
}

function loadAppTheme() {
  const savedTheme = localStorage.getItem("chromaWorkshopAppTheme");
  if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function setAppTheme(theme) {
  appTheme = theme;
  document.documentElement.dataset.appTheme = theme;
  localStorage.setItem("chromaWorkshopAppTheme", theme);
  const isDark = theme === "dark";
  els.appThemeBtn.innerHTML = `
    <i data-lucide="${isDark ? "sun" : "moon"}"></i>
    <span>${isDark ? "Light" : "Dark"}</span>
  `;
  els.appThemeBtn.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
  els.appThemeBtn.setAttribute("title", `Switch to ${isDark ? "light" : "dark"} mode`);
  refreshIcons();
}

function saveCurrentTheme() {
  const next = {
    name: state.name || "Untitled Theme",
    mode: state.mode,
    seed: state.seed,
    energy: state.energy,
    depth: state.depth,
    warmth: state.warmth,
    colors: [...state.colors],
  };
  state.saved = [next, ...state.saved.filter((theme) => theme.name !== next.name)].slice(0, 8);
  saveThemes();
  renderSaved();
  showToast("Theme saved");
}

function loadTheme(theme) {
  state.name = theme.name;
  state.mode = theme.mode;
  state.seed = theme.seed;
  state.energy = theme.energy;
  state.depth = theme.depth;
  state.warmth = theme.warmth;
  state.colors = [...theme.colors];
  state.locked = Array(6).fill(true);
  state.nameTouched = true;

  els.seedColor.value = state.seed;
  els.themeName.value = state.name;
  els.energyRange.value = state.energy;
  els.depthRange.value = state.depth;
  els.warmthRange.value = state.warmth;
  document.querySelectorAll(".segment").forEach((segment) => {
    segment.classList.toggle("active", segment.dataset.mode === state.mode);
  });
  render();
}

function setMode(mode) {
  state.mode = mode;
  document.querySelectorAll(".segment").forEach((segment) => {
    segment.classList.toggle("active", segment.dataset.mode === mode);
  });
  render();
}

document.querySelectorAll(".segment").forEach((segment) => {
  segment.addEventListener("click", () => setMode(segment.dataset.mode));
});

els.seedColor.addEventListener("input", (event) => {
  state.seed = event.target.value;
  render();
});

els.themeName.addEventListener("input", (event) => {
  state.name = event.target.value;
  state.nameTouched = true;
  render();
});

[
  [els.energyRange, "energy"],
  [els.depthRange, "depth"],
  [els.warmthRange, "warmth"],
].forEach(([input, key]) => {
  input.addEventListener("input", (event) => {
    state[key] = Number(event.target.value);
    render();
  });
});

document.querySelector("#randomSeedBtn").addEventListener("click", () => {
  state.seed = randomHex();
  state.locked = Array(6).fill(false);
  state.nameTouched = false;
  els.seedColor.value = state.seed;
  render();
});

document.querySelector("#resetBtn").addEventListener("click", () => {
  Object.assign(state, defaults);
  state.locked = Array(6).fill(false);
  state.nameTouched = false;
  els.seedColor.value = state.seed;
  els.themeName.value = state.name;
  els.energyRange.value = state.energy;
  els.depthRange.value = state.depth;
  els.warmthRange.value = state.warmth;
  setMode(state.mode);
});

document.querySelector("#shuffleUnlockedBtn").addEventListener("click", () => {
  state.seed = randomHex();
  state.nameTouched = false;
  els.seedColor.value = state.seed;
  render();
});

els.appThemeBtn.addEventListener("click", () => {
  setAppTheme(appTheme === "dark" ? "light" : "dark");
});

document.querySelector("#copyCssBtn").addEventListener("click", () => copyText(cssExport(), "CSS"));
document.querySelector("#copyJsonBtn").addEventListener("click", () => copyText(jsonExport(), "JSON"));
document.querySelector("#saveThemeBtn").addEventListener("click", saveCurrentTheme);
document.querySelector("#clearSavedBtn").addEventListener("click", () => {
  state.saved = [];
  saveThemes();
  renderSaved();
  showToast("Saved themes cleared");
});

document.querySelector("#downloadBtn").addEventListener("click", () => {
  const blob = new Blob([jsonExport()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${(state.name || "theme").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
  link.click();
  URL.revokeObjectURL(url);
});

els.paletteGrid.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const index = Number(button.dataset.index);
  if (button.dataset.action === "copy") {
    copyText(state.colors[index].toUpperCase(), roles[index]);
  }
  if (button.dataset.action === "lock") {
    state.locked[index] = !state.locked[index];
    render();
  }
});

els.paletteGrid.addEventListener("change", (event) => {
  if (!event.target.matches(".swatch-hex")) return;
  const value = event.target.value.trim();
  if (!/^#[0-9a-f]{6}$/i.test(value)) {
    event.target.value = state.colors[Number(event.target.dataset.index)].toUpperCase();
    showToast("Use a 6-digit hex value");
    return;
  }
  const index = Number(event.target.dataset.index);
  state.colors[index] = value.toLowerCase();
  state.locked[index] = true;
  render();
});

els.savedList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-load-saved]");
  if (!button) return;
  loadTheme(state.saved[Number(button.dataset.loadSaved)]);
});

setAppTheme(appTheme);
render();
