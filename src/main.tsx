import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import { launch } from "./app/launch.ts";
import { keepOffline } from "./app/offline.ts";
import { Catch } from "./ui/Trouble.tsx";
import "./styles.css";

launch();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Catch>
      <App />
    </Catch>
  </StrictMode>,
);
keepOffline().catch((error: unknown) => console.warn("the app will not work offline", error));
