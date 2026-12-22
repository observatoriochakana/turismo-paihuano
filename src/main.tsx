import { createRoot } from "react-dom/client";
import App from "./App.tsx";
// Side-effect import: starts listening for the browser install prompt immediately
import "./lib/install-prompt.ts";

createRoot(document.getElementById("root")!).render(<App />);
