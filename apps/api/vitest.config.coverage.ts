import { defineConfig, mergeConfig } from "vitest/config";
import e2e from "./vitest.config.e2e.js";

/** Coverage counts unit and end-to-end tests together. */
export default mergeConfig(
  e2e,
  defineConfig({ test: { include: ["src/**/*.spec.ts", "test/**/*.e2e-spec.ts"] } }),
);
