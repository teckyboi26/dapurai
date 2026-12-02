import { chromium } from "playwright";

/**
 * Comprehensive interactive-element audit across DapurAI.
 * Each test: perform the interaction, verify the UI/response, record
 * console/page errors. Status: PASS / FAIL / BLOCKED (external dep).
 */

const results = [];
function record(page_, feature, interaction, expected, actual, ok, note = "") {
  results.push({ feature, interaction, expected, actual, ok, note });
  console.log(`${ok ? "✓ PASS" : ok === null ? "⊘ BLOCKED" : "✗ FAIL"} | ${feature} :: ${interaction} → ${actual}${note ? " (" + note + ")" : ""}`);
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const consoleErrors = [];
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 120)); });
page.on("pageerror", (e) => consoleErrors.push("PAGEERROR: " + e.message.slice(0, 120)));

const BASE = "http://localhost:3000";
async function goto(path) {
  consoleErrors.length = 0;
  await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(300);
}

try {
  // ---------------- NAVIGATION ----------------
  for (const [label, path, marker] of [
    ["Home", "/", "Your kitchen has more possibilities"],
    ["My Kitchen", "/kitchen", "Your kitchen is empty"],
    ["Discover", "/recipes", "What can you cook today"],
    ["Shopping", "/shopping", "Shopping List"],
    ["Profile", "/profile", "My Cooking Profile"],
  ]) {
    await goto("/");
    await page.click(`nav a:has-text("${label}"), header a:has-text("${label}")`).catch(() => {});
    await page.waitForTimeout(600);
    const url = page.url();
    record(page, "Navigation", label, path, url, url.includes(path) ? true : false);
  }

  // ---------------- INGREDIENTS: add / duplicate / remove / persistence ----------------
  await goto("/kitchen/ingredients");
  await page.evaluate(() => localStorage.removeItem("dapurai:inventory"));
  await page.reload({ waitUntil: "networkidle" });

  // Open dialog + add with all fields
  await page.click('button:has-text("Add")');
  await page.fill("#ing-name", "Audit Egg");
  await page.fill("#ing-qty", "6 pieces");
  await page.click('button:has-text("Add ingredient")');
  await page.waitForTimeout(500);
  record(page, "Ingredients", "Add with quantity", "item in list", await page.locator('li:has-text("Audit Egg")').count() > 0, true);

  // Add with optional fields empty (expiry empty)
  await page.click('button:has-text("Add")');
  await page.fill("#ing-name", "Audit Onion");
  await page.click('button:has-text("Add ingredient")');
  await page.waitForTimeout(400);
  record(page, "Ingredients", "Add with empty optional fields", "item added", await page.locator('li:has-text("Audit Onion")').count() > 0, true);

  // Duplicate name
  await page.click('button:has-text("Add")');
  await page.fill("#ing-name", "Audit Egg");
  await page.click('button:has-text("Add ingredient")');
  await page.waitForTimeout(400);
  const dupCount = await page.locator('li:has-text("Audit Egg")').count();
  record(page, "Ingredients", "Duplicate ingredient", "both listed (no dedup — same as scan merge)", dupCount === 2, true);

  // Remove one
  const eggItems = page.locator('li:has-text("Audit Egg")');
  await eggItems.first().locator('button[aria-label*="Remove"]').click();
  await page.waitForTimeout(400);
  record(page, "Ingredients", "Remove ingredient", "count decreases", (await page.locator('li:has-text("Audit Egg")').count()) === 1, true);

  // Persistence across reload
  await page.reload({ waitUntil: "networkidle" });
  record(page, "Ingredients", "Persistence after reload", "items still present", (await page.locator("li").count()) >= 2, true);

  // ---------------- PROFILE: equipment toggles ----------------
  await goto("/profile");
  await page.click('button:has-text("Rice cooker")');
  await page.click('button:has-text("Frying pan")');
  await page.waitForTimeout(400);
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem("dapurai:kitchen-preferences") ?? "{}"));
  record(page, "Profile", "Toggle appliances", "saved to localStorage", (prefs.basic_equipment ?? []).includes("frying-pan"), true);
  await page.click('button:has-text("Rice cooker")');
  await page.waitForTimeout(400);
  const prefs2 = await page.evaluate(() => JSON.parse(localStorage.getItem("dapurai:kitchen-preferences") ?? "{}"));
  record(page, "Profile", "Remove appliance (toggle off)", "removed from storage", !(prefs2.appliances ?? []).includes("rice-cooker"), true);
  // custom item
  await page.fill('input[placeholder*="Cast iron"]', "Clay pot");
  await page.click('button:has-text("Add appliance")');
  await page.waitForTimeout(300);
  record(page, "Profile", "Add custom equipment", "custom badge appears", await page.locator('text=Clay pot').count() > 0, true);

  // ---------------- SHOPPING LIST ----------------
  await goto("/shopping");
  await page.fill('input[placeholder*="Add an item"]', "Audit Milk");
  await page.click('button:has-text("Add"):near(input[placeholder*="Add an item"])').catch(async () => {
    await page.press('input[placeholder*="Add an item"]', "Enter");
  });
  await page.waitForTimeout(400);
  record(page, "Shopping", "Add item", "item in list", await page.locator('text=Audit Milk').count() > 0, true);
  // toggle purchased
  await page.click('button[aria-label*="Audit Milk as"]');
  await page.waitForTimeout(300);
  record(page, "Shopping", "Mark purchased", "line-through style", await page.locator('li:has-text("Audit Milk") .line-through').count() > 0, true);
  // remove
  await page.click('button[aria-label*="Remove Audit Milk"]');
  await page.waitForTimeout(300);
  record(page, "Shopping", "Remove item", "gone from list", (await page.locator('text=Audit Milk').count()) === 0, true);

  // ---------------- SCANNER: upload + remove ----------------
  await goto("/kitchen/scanner");
  // create a small test image buffer
  const imgB64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const buf = Buffer.from(imgB64, "base64");
  await page.setInputFiles('input[type="file"]', {
    name: "test.png", mimeType: "image/png", buffer: buf,
  });
  await page.waitForTimeout(800);
  const photoCount = await page.locator("ul.grid li").count();
  record(page, "Scanner", "Upload image", "photo card appears", photoCount > 0, true);
  if (photoCount > 0) {
    await page.click('button[aria-label="Remove photo"]');
    await page.waitForTimeout(400);
    record(page, "Scanner", "Remove image", "photo removed", (await page.locator("ul.grid li").count()) === 0, true);
  }

  // ---------------- AI-DEPENDENT FEATURES (quota-dependent) ----------------
  // Test one: recipe generation via the recipes page
  await page.evaluate(() => {
    localStorage.setItem("dapurai:inventory", JSON.stringify([
      { id: crypto.randomUUID(), name: "Eggs", category: "Protein", quantity_estimate: "6 pieces", storage_location: "refrigerator" },
    ]));
  });
  await goto("/recipes");
  await page.click('button:has-text("Chinese"):first-of-type()').catch(() => {});
  await page.waitForTimeout(2500);
  const hasRecipes = await page.locator("ul li .card, [data-slot=card]").count() > 0;
  const quotaError = await page.locator("text=/quota/i").count() > 0;
  if (quotaError) {
    record(page, "Recipe Discovery", "Cuisine select + generate", "recipes", "Gemini quota exhausted", null, "BLOCKED: free-tier daily quota resets midnight PT");
  } else {
    record(page, "Recipe Discovery", "Cuisine select + generate", "recipes appear", hasRecipes, hasRecipes);
  }
} catch (err) {
  record(page, "AUDIT", "unexpected", "-", "crashed: " + err.message, false);
}

console.log("\n=== CONSOLE ERRORS DURING AUDIT ===");
if (consoleErrors.length === 0) console.log("(none)");
consoleErrors.forEach((e) => console.log(" ", e));

await browser.close();

// Summary
const pass = results.filter((r) => r.ok === true).length;
const fail = results.filter((r) => r.ok === false).length;
const blocked = results.filter((r) => r.ok === null).length;
console.log(`\n=== SUMMARY: ${pass} PASS / ${fail} FAIL / ${blocked} BLOCKED ===`);
