import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { MascotProvider } from "./context/MascotContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import "./index.css";

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <ThemeProvider>
      <MascotProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </MascotProvider>
    </ThemeProvider>
  </StrictMode>
);
