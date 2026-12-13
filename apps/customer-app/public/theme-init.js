(function () {
  var mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
  function readPref() {
    var m = document.cookie.match(/(?:^|;\s*)ratvic_theme=([^;]+)/);
    var v = m && m[1] ? m[1].toLowerCase() : "system";
    return v === "light" || v === "dark" || v === "system" ? v : "system";
  }
  function applyTheme() {
    var pref = readPref();
    var eff = pref === "system" ? (!mq || mq.matches ? "dark" : "light") : pref;
    var root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(eff);
    root.dataset.themePref = pref;
    root.style.colorScheme = eff;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", eff === "dark" ? "#0B0F14" : "#F5F7F9");
  }
  applyTheme();
  if (mq) {
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", applyTheme);
    } else if (typeof mq.addListener === "function") {
      mq.addListener(applyTheme);
    }
  }
  var fontLink = document.getElementById("ratvic-fonts");
  if (fontLink) {
    if (fontLink.sheet) {
      fontLink.rel = "stylesheet";
    } else {
      fontLink.addEventListener(
        "load",
        function () {
          fontLink.rel = "stylesheet";
        },
        { once: true }
      );
      window.setTimeout(function () {
        if (fontLink.rel !== "stylesheet") {
          fontLink.rel = "stylesheet";
        }
      }, 1500);
    }
  }
})();
