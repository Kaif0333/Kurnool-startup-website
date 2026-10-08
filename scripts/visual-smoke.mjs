import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const baseUrl = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3000";
const cases = [
  { name: "home-desktop", path: "/", width: 1440, height: 960 },
  { name: "events-mobile", path: "/events", width: 390, height: 844 },
  { name: "onboarding-desktop", path: "/onboarding", width: 1440, height: 960 },
  { name: "event-detail-desktop", path: "/events/kurnool-founder-circle", width: 1440, height: 960 },
  { name: "admin-guard-desktop", path: "/admin", width: 1440, height: 960 },
];

await mkdir(".artifacts/visual", { recursive: true });
const browser = await chromium.launch({ headless: true });
const results = [];

for (const testCase of cases) {
  const page = await browser.newPage({ viewport: { width: testCase.width, height: testCase.height }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const response = await page.goto(`${baseUrl}${testCase.path}`, { waitUntil: "domcontentloaded", timeout: 30_000 });
  await new Promise((resolve) => setTimeout(resolve, 1_500));
  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  await page.screenshot({ path: `.artifacts/visual/${testCase.name}.png`, fullPage: true });
  results.push({ name: testCase.name, status: response?.status() ?? 0, horizontalOverflow, errors });
  await page.close();
}

await browser.close();
console.log(JSON.stringify(results, null, 2));
