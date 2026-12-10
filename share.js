/* Share Gridiron Intel or an individual matchup.
 * Uses the Web Share API on supported mobile/desktop browsers;
 * falls back to copying the public link to the clipboard.
 */
(() => {
  "use strict";
  const appButton = document.getElementById("shareApp");
  const gameButton = document.getElementById("shareGame");
  if (!appButton || !gameButton) return;

  const notice = document.createElement("div");
  notice.className = "shareToast";
  notice.setAttribute("role", "status");
  notice.setAttribute("aria-live", "polite");
  notice.hidden = true;
  document.body.append(notice);
  let toastTimer;

  function announce(message) {
    notice.textContent = message;
    notice.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { notice.hidden = true; }, 3500);
  }

  function shareInfo(forGame) {
    const base = new URL(location.pathname || "/", location.origin);
    base.search = "";
    base.hash = "";
    if (forGame) {
      const params = new URLSearchParams(location.hash.slice(1));
      if (params.has("game")) {
        base.hash = location.hash;
        const label = document.getElementById("dialogTitle")?.textContent?.trim();
        return {
          title: "Gridiron Intel — " + (label || "NFL matchup"),
          text: "Check out this NFL matchup on Gridiron Intel.",
          url: base.href
        };
      }
    }
    // For site-level shares, include Pro when that's the current screen,
    // but don't accidentally share a previous game-report hash.
    if (document.body.classList.contains("pro-mode")) base.hash = "pro";
    return {
      title: "Gridiron Intel — NFL Matchup Analytics",
      text: "Check out Gridiron Intel for NFL matchups and football analytics.",
      url: base.href
    };
  }

  async function copyLink(link) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(link);
        return true;
      } catch (_) { /* Try a selection-based copy. */ }
    }
    const input = document.createElement("textarea");
    input.value = link;
    input.readOnly = true;
    input.style.position = "fixed";
    input.style.opacity = "0";
    input.style.left = "-9999px";
    document.body.append(input);
    input.select();
    let success = false;
    try { success = document.execCommand("copy"); } catch (_) { success = false; }
    input.remove();
    return success;
  }

  async function share(forGame) {
    const payload = shareInfo(forGame);
    if (navigator.share) {
      try {
        await navigator.share(payload);
        announce("Share menu opened.");
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
        // Unsupported data types or unsupported environments fall back to copy.
      }
    }
    if (await copyLink(payload.url)) {
      announce(forGame ? "Matchup link copied!" : "Gridiron Intel link copied!");
    } else {
      // Browsers may deny clipboard permissions; make the link selectable.
      window.prompt("Copy this link to share Gridiron Intel:", payload.url);
    }
  }

  appButton.addEventListener("click", () => { void share(false); });
  gameButton.addEventListener("click", () => { void share(true); });
})();