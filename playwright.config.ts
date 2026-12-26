import { defineConfig } from "@playwright/test";

// Real web app, real backend, throw-away database. Port 3001 has no backend on purpose.
const windows = process.platform === "win32";
const backendDir = process.env.BACKEND_DIR ?? "../oldbook-be";

export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 30_000,
  reporter: "line",
  use: { baseURL: "http://localhost:3000", locale: "vi-VN" },
  webServer: [
    {
      command: `${windows ? ".\\mvnw.cmd" : "./mvnw"} -q spring-boot:test-run`,
      cwd: backendDir,
      url: "http://localhost:8080/actuator/health",
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: "npm start",
      env: { PORT: "3000", CONTACT_PHONE: "0900 000 000", CONTACT_ZALO: "0900000000", CONTACT_EMAIL: "tiem@example.com" },
      url: "http://localhost:3000/icon.svg",
      reuseExistingServer: false,
    },
    {
      command: "npm start",
      url: "http://localhost:3001/icon.svg",
      env: { PORT: "3001", BACKEND_URL: "http://localhost:3999" },
      reuseExistingServer: false,
    },
  ],
});
