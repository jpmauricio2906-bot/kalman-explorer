import React from "react";
import { createRoot } from "react-dom/client";
import KalmanExplorer from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <KalmanExplorer />
  </React.StrictMode>
);
