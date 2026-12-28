import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

const page = createRoot(document.getElementById("root")!);
// The 3D version can be tried at /?next while the drawn one is still the game.
if (new URLSearchParams(location.search).has("next")) void import("./ui/Game").then(({ default: Game }) => page.render(<StrictMode><Game /></StrictMode>));
else page.render(<StrictMode><App /></StrictMode>);
