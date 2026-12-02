import { chromium } from "playwright";

// Reproduce the Add Ingredient error with full console/network capture.
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];

page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("pageerror", (err) => pageErrors.push(err.message));
page.on("requestfailed", (req) => failedRequests.push(req.url()));

await page.goto("http://localhost:3000/kitchen/ingredients", { waitUntil: "networkidle" });

// Open the Add dialog
await page.click('button:has-text("Add")');
await page.waitForTimeout(500);
console.log("Dialog open:", await page.locator('[data-slot="dialog-content"]').count() > 0);

// Fill the form
await page.fill("#ing-name", "Test Kangkung");
await page.fill("#ing-qty", "2 bunches");
await page.waitForTimeout(300);

// Select category via Base UI Select — click trigger, then option
const selectTriggers = page.locator('[data-slot="select-trigger"]');
console.log("Select triggers found:", await selectTriggers.count());

// Submit
await page.click('button:has-text("Add ingredient")');
await page.waitForTimeout(1000);

console.log("\n=== CONSOLE ERRORS ===");
consoleErrors.forEach((e) => console.log(" ", e));
console.log("=== PAGE ERRORS ===");
pageErrors.forEach((e) => console.log(" ", e));
console.log("=== FAILED REQUESTS ===");
failedRequests.forEach((r) => console.log(" ", r));

// Was the ingredient added to the list?
const itemVisible = await page.locator('li:has-text("Test Kangkung")').count();
console.log("\nIngredient in list:", itemVisible > 0);

// localStorage check
const stored = await page.evaluate(() => localStorage.getItem("dapurai:inventory"));
console.log("localStorage inventory:", stored);

await browser.close();
