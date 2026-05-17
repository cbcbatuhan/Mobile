import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Repo kökündeki package-lock (Supabase CLI) Next’in workspace kökünü yanlış seçmesin diye. */
const webRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  turbopack: {
    root: webRoot,
  },
};

export default nextConfig;
