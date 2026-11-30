import { defineConfig as defineLovableConfig } from "@lovable.dev/vite-tanstack-config";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default process.env.VERCEL === "1"
  ? defineConfig({
      define: { "import.meta.env.VITE_API_URL": JSON.stringify(process.env.VITE_API_URL || "/api") },
      plugins: [tsconfigPaths(), tailwindcss(), tanstackStart(), nitro({ preset: "vercel" }), react()],
    })
  : defineLovableConfig();
