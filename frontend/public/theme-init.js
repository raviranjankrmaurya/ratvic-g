(function () {
  var mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
  function readExplicit() {
    var m = document.cookie.match(/(?:^|;\s*)ratvic_theme=([^;]+)/);
    var v = m && m[1] ? m[1].toLowerCase() : "";
    return v === "light" || v === "dark" ? v : "";
  }
  function applyTheme() {
    var explicit = readExplicit();
    var eff = explicit || (!mq || mq.matches ? "dark" : "light");
    var root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(eff);
    root.dataset.themePref = eff;
    root.style.colorScheme = eff;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", eff === "dark" ? "#111820" : "#F5F7FA");
  }
  applyTheme();
})();
