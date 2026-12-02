import { Navigation } from "./components/navigation/navigation";
import { Title } from "./components/title/title";
import "./style.css";
import { start } from "./routes";
import { RootLayout } from "./layout/root-layout";
import { initApp } from "crs-arch";

async function bootstrap(): Promise<void> {
  await initApp("app", [Navigation, Title, RootLayout]);
  start();
}

void bootstrap();
