// Tests cover pure modules only: run them in Node, without the Cloudflare plugin
// (it would open a remote Workers AI session for nothing).
import { defineConfig } from "vitest/config";

export default defineConfig({ test: { include: ["src/**/*.test.ts"] } });
