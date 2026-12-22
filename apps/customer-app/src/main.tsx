// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import "@fontsource-variable/lexend-deca";
import "@fontsource-variable/open-sans";
import "@fontsource-variable/roboto-mono";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
