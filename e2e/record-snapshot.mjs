/**
 * Captures the live site into e2e/snapshot/ so the hermetic suite has a real,
 * deterministic page to replay.
 *
 * Re-run this when the canary suite starts failing — that is the signal the
 * site's markup moved and the snapshot has gone stale.
 *
 *   yarn e2e:record
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { SITE_URL, SNAPSHOT, SNAPSHOT_ASSETS } from "./harness.mjs";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const stylesheets = new Map();
page.on("response", async (response) => {
  if (response.request().resourceType() !== "stylesheet" || !response.ok()) {
    return;
  }
  const name = path.basename(new URL(response.url()).pathname);
  stylesheets.set(name, await response.body());
});
await page.goto(SITE_URL, { waitUntil: "networkidle", timeout: 60000 });
const html = await page.content();
await browser.close();

fs.mkdirSync(path.dirname(SNAPSHOT), { recursive: true });
fs.writeFileSync(SNAPSHOT, html);
// Replace, never accumulate: stale hashed stylesheets would pile up otherwise.
fs.rmSync(SNAPSHOT_ASSETS, { recursive: true, force: true });
fs.mkdirSync(SNAPSHOT_ASSETS, { recursive: true });
for (const [name, body] of stylesheets) {
  fs.writeFileSync(path.join(SNAPSHOT_ASSETS, name), body);
}
console.log(`Recorded ${html.length} bytes of ${SITE_URL} to ${SNAPSHOT}`);
