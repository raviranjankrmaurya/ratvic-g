(function () {
  var root = document.documentElement;
  root.classList.remove("light");
  root.classList.add("dark");
  root.style.colorScheme = "dark";
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", "#0B0F14");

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
