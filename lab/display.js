// Keep form nodes, canonical option values and grading data intact when switching languages.
let translate = (s) => s;
let en = false;
let doc;
const languageKey = "merit-language",
  paletteKey = "merit-palette";
const palettes = { cream: ["米白橙", "Cream"], ink: ["黑白灰", "Mono"], indigo: ["靛蓝", "Indigo"], pine: ["松绿", "Pine"] };
export const t = (s) => (en ? translate(s) : s);
export const ask = (s) => confirm(t(s));
export const language =
  '<button type="button" class="language" data-language translate="no"></button>';
export const controls =
  '<select data-palette class="palette" translate="no">' +
  Object.keys(palettes).map(key => `<option value="${key}"></option>`).join("") + "</select>" +
  language;

const originals = new WeakMap();
function localize(el, prop, get, set) {
  const current = get();
  if (!current) return;
  let state = originals.get(el);
  const old = state?.[prop];
  if (!old && !en) return;
  const original = old?.output === current ? old.source : current;
  const prefix = el.dataset?.studentName;
  const output =
    prefix && original.startsWith(prefix + " ")
      ? prefix + " " + t(original.slice(prefix.length + 1))
      : t(original);
  if (current === output) return;
  if (!state) {
    state = {};
    originals.set(el, state);
  }
  state[prop] = { source: original, output };
  set(output);
}
function paint(node) {
  if (node.nodeType === 3) {
    if (!en && !originals.has(node)) return;
    if (
      !node.parentElement ||
      node.parentElement.closest(
        'textarea,script,style,#set option,#rosterSet option:not([value=""]):not([value="|"]),[translate="no"],#printed,.avatar,#pickedFile b,#pickedFile option',
      )
    )
      return;
    if (!/[\u4e00-\u9fff]/.test(node.data) && !originals.has(node)) return;
    localize(
      node,
      "text",
      () => node.data,
      (value) => (node.data = value),
    );
    return;
  }
  if (node.nodeType !== 1) return;
  if (node.hasAttribute("data-language")) {
    const label = en ? "中文" : "English";
    if (node.textContent !== label) node.textContent = label;
    node.title = en ? "切换到中文" : "Switch to English";
    node.lang = en ? "zh-CN" : "en";
    return;
  }
  if (node.hasAttribute("data-palette")) {
    node.setAttribute("aria-label", en ? "Colour scheme" : "配色");
    for (const option of node.options) {
      const label = palettes[option.value][Number(en)];
      if (option.textContent !== label) option.textContent = label;
    }
    node.value = doc.documentElement.dataset.palette;
    return;
  }
  if (node.getAttribute("translate") === "no") return;
  for (const key of ["title", "aria-label", "placeholder", "alt"]) {
    if (node.hasAttribute(key))
      localize(
        node,
        key,
        () => node.getAttribute(key),
        (value) => node.setAttribute(key, value),
      );
  }
  if (
    node.id === "feedback" &&
    node.hasAttribute("data-suggestion") &&
    !node.dataset.edited
  ) {
    node.value = t(node.defaultValue);
    const printed = doc.querySelector("#printed");
    if (printed && printed.textContent !== node.value)
      printed.textContent = node.value;
  }
  for (const n of node.childNodes) paint(n);
}
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function keep(key, v) {
  try {
    localStorage.setItem(key, v);
  } catch {}
}
function palette(next) {
  doc.documentElement.dataset.palette = Object.hasOwn(palettes, next) ? next : "cream";
  doc.querySelectorAll("select[data-palette]").forEach(paint);
}
async function setLanguage(next, save) {
  if (next) {
    try {
      translate = (await import("./english.js")).english;
    } catch {
      if (save)
        doc.defaultView.alert(
          "English could not load. Please check your connection and try again.",
        );
      next = false;
    }
  }
  en = next;
  doc.documentElement.lang = en ? "en" : "zh-CN";
  doc.title = t("Merit · 剑桥成绩工作台");
  if (save) keep(languageKey, en ? "en" : "zh");
  paint(doc.body);
}
export async function setupDisplay() {
  doc = document;
  const params = new URLSearchParams(location.search);
  palette(params.get("theme") || read(paletteKey) || "cream");
  function clearOverride(key) {
    const url = new URL(location.href);
    if (!url.searchParams.has(key)) return;
    url.searchParams.delete(key);
    doc.defaultView.history.replaceState(null, "", url);
  }
  doc.addEventListener("change", ({target}) => {
    if (!target.matches("select[data-palette]")) return;
    palette(target.value);
    keep(paletteKey, target.value);
    clearOverride("theme");
  });
  const watcher = new doc.defaultView.MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const n of m.addedNodes) if (n.isConnected) paint(n);
      if (m.type === "characterData" && m.target.isConnected) paint(m.target);
    }
  });
  watcher.observe(doc.body, {
    subtree: true,
    childList: true,
    characterData: true,
  });
  doc.addEventListener("input", (e) => {
    if (e.target.id === "feedback") e.target.dataset.edited = "1";
  });
  doc.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-language]");
    if (!btn) return;
    btn.disabled = true;
    try {
      await setLanguage(!en, true);
      clearOverride("lang");
    } finally {
      btn.disabled = false;
    }
  });
  await setLanguage((params.get("lang") || read(languageKey)) === "en", false);
}
