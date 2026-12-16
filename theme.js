/* Per-device color themes for Gridiron Intel. No login required. */
(() => {
  "use strict";
  const KEY = "gridiron-intel-theme";
  const allowed = new Set(["original", "ocean", "crimson", "purple"]);
  const selector = document.getElementById("themeSelect");
  if (!selector) return;
  let saved = "original";
  try { saved = localStorage.getItem(KEY) || "original"; } catch (_) {}
  if (!allowed.has(saved)) saved = "original";
  function apply(theme) {
    const chosen = allowed.has(theme) ? theme : "original";
    document.documentElement.dataset.theme = chosen;
    selector.value = chosen;
    try { localStorage.setItem(KEY, chosen); } catch (_) {}
  }
  apply(saved);
  selector.addEventListener("change", () => apply(selector.value));
})();
