(function () {
  var mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
  function applySystemTheme() {
    var eff = !mq || mq.matches ? "dark" : "light";
    var root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(eff);
    root.style.colorScheme = eff;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", eff === "dark" ? "#0B0F14" : "#F6F8FA");
  }
  applySystemTheme();
  if (mq && typeof mq.addEventListener === "function") {
    mq.addEventListener("change", applySystemTheme);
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
