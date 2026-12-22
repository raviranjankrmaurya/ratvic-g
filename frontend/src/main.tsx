// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import "@fontsource-variable/lexend-deca";
import "@fontsource-variable/open-sans";
import "@fontsource-variable/roboto-mono";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { initializePublicAnalytics } from "./lib/analytics";
import "./index.css";

initializePublicAnalytics();

window.addEventListener("vite:preloadError", () => {
  if (!window.sessionStorage.getItem("ratvic_preload_reloaded")) {
    window.sessionStorage.setItem("ratvic_preload_reloaded", "1");
    window.location.reload();
  }
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
