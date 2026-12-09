import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { DesktopCopilotOrbWindow } from "./components/Copilot/FloatingCopilotOrb";
import "./index.css";

const isCopilotOrbWindow =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("window") === "copilot-orb";

if (isCopilotOrbWindow && typeof document !== "undefined") {
  document.documentElement.classList.add("copilot-orb-window");
  document.body.classList.remove("bg-ag-canvas", "text-ag-primary");
  document.body.style.background = "transparent";
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {isCopilotOrbWindow ? <DesktopCopilotOrbWindow /> : <App />}
  </React.StrictMode>
);
