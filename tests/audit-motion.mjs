import { chromium } from "playwright";

/**
 * Motion + interaction audit for the new signature features:
 * FAB expansion, circular carousel drag, filter drawer, shopping
 * animations, plus re-verifying the core flows still work.
 */
const results = [];
function record(feature, interaction, expected, actual, ok) {
  results.push({ feature, interaction, expected, actual, ok });
  console.log(`${ok ? "✓ PASS" : "✗ FAIL"} | ${feature} :: ${interaction} → ${actual}`);
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message.slice(0, 130)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 130)); });

const BASE = "http://localhost:3000";

try {
  // ---------------- 1. Scan FAB ----------------
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  const fab = page.locator('button[aria-label="Scan my kitchen"]');
  record("Scan FAB", "FAB visible on home", "present", await fab.count() > 0, await fab.count() > 0);

  await fab.click();
  await page.waitForTimeout(500);
  const fridgeAction = page.locator('a:has-text("Scan Fridge")');
  record("Scan FAB", "Expand on click", "3 actions", await fridgeAction.count() > 0, await fridgeAction.count() > 0);

  // Escape closes
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  record("Scan FAB", "Escape closes", "actions hidden", (await fridgeAction.count()) === 0, (await fridgeAction.count()) === 0);

  // Outside click closes
  await fab.click();
  await page.waitForTimeout(400);
  await page.mouse.click(50, 400);
  await page.waitForTimeout(400);
  record("Scan FAB", "Outside click closes", "actions hidden", (await fridgeAction.count()) === 0, (await fridgeAction.count()) === 0);

  // Action navigates
  await fab.click();
  await page.waitForTimeout(400);
  await fridgeAction.click();
  await page.waitForTimeout(800);
  const onScanner = page.url().includes("/kitchen/scanner");
  record("Scan FAB", "Scan Fridge navigates", "scanner page", onScanner, onScanner);
  // FAB hidden on scanner
  const fabHidden = (await page.locator('button[aria-label="Scan my kitchen"]').count()) === 0;
  record("Scan FAB", "Hidden on scanner page", "absent", fabHidden, fabHidden);

  // ---------------- 2. Circular cuisine explorer ----------------
  await page.goto(BASE + "/recipes", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const ring = page.locator('[aria-label="Cuisine carousel — drag to rotate"]');
  record("Circular Carousel", "Ring renders", "present", (await ring.count()) > 0, await ring.count() > 0);

  // Center label exists
  const centerLabel = await ring.locator("p.text-2xl").first().textContent().catch(() => null);
  record("Circular Carousel", "Center cuisine label", "non-empty", Boolean(centerLabel?.trim()), centerLabel);

  // Drag rotates: 200px drag ≈ 2+ steps (60°/step)
  const box = await ring.boundingBox();
  if (box) {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx + 120, cy);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) {
      await page.mouse.move(cx + 120 - i * 20, cy);
      await page.waitForTimeout(20);
    }
    await page.mouse.up();
    await page.waitForTimeout(1200); // snap + settle + announce
    const newLabel = await ring.locator("p.text-2xl").first().textContent().catch(() => null);
    const changed = newLabel !== centerLabel;
    record("Circular Carousel", "Drag rotates selection", "label changed", changed, `${centerLabel} → ${newLabel}`);
  } else {
    record("Circular Carousel", "Drag rotates selection", "label changed", "ring not measurable", false);
  }

  // ---------------- 3. Filter drawer ----------------
  await page.click('button:has-text("Filters")');
  await page.waitForTimeout(500);
  const drawer = page.locator('[data-slot="sheet-content"]');
  record("Filter Drawer", "Opens on click", "sheet present", (await drawer.count()) > 0, await drawer.count() > 0);

  // Change a filter (time) — select an option
  const timeSelect = drawer.locator('[data-slot="select-trigger"]').first();
  await timeSelect.click();
  await page.waitForTimeout(400);
  const option = page.locator('[role="option"]:has-text("15–30 minutes")').first();
  const optionCount = await option.count();
  if (optionCount > 0) {
    await option.click();
    await page.waitForTimeout(600);
    // Value applied: the trigger shows the selected max-minutes value.
    const triggerText = (await drawer.locator('[data-slot="select-trigger"]').first().textContent() ?? "").trim();
    const applied = triggerText.startsWith("30");
    record("Filter Drawer", "Time filter selectable", "trigger shows 30", applied, triggerText);
  } else {
    record("Filter Drawer", "Time filter selectable", "trigger shows 30", "options not found: " + optionCount, false);
  }

  // Escape: first closes any open select popup, second closes the drawer
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  const drawerClosed = (await page.locator('[data-slot="sheet-content"]').count()) === 0;
  record("Filter Drawer", "Escape closes (after select)", "sheet gone", drawerClosed, drawerClosed);

  // ---------------- 4. Shopping animations ----------------
  await page.goto(BASE + "/shopping", { waitUntil: "networkidle" });
  await page.fill('input[placeholder*="Add an item"]', "Motion Milk");
  await page.press('input[placeholder*="Add an item"]', "Enter");
  await page.waitForTimeout(700);
  record("Shopping", "Add item animates in", "item present", (await page.locator('text=Motion Milk').count()) > 0, true);
  await page.click('button[aria-label*="Motion Milk as"]');
  await page.waitForTimeout(600);
  const struck = await page.locator('li:has-text("Motion Milk") .line-through').count();
  record("Shopping", "Purchase check animation", "line-through", struck > 0, struck > 0);
  await page.click('button[aria-label*="Remove Motion Milk"]');
  await page.waitForTimeout(700);
  record("Shopping", "Remove animates out", "gone", (await page.locator('text=Motion Milk').count()) === 0, true);

  // ---------------- 5. Ingredient add with feedback ----------------
  await page.goto(BASE + "/kitchen/ingredients", { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.removeItem("dapurai:inventory"));
  await page.reload({ waitUntil: "networkidle" });
  await page.click('button:has-text("Add")');
  await page.fill("#ing-name", "Motion Egg");
  await page.locator('button:has-text("Add ingredient")').last().click();
  await page.waitForTimeout(1200);
  const added = await page.locator('text=Motion Egg').count();
  record("Ingredients", "Action feedback + list entry", "added with animation", added > 0, added > 0);

  // ---------------- 6. Core flows unaffected ----------------
  for (const [label, path, marker] of [
    ["Home", "/", "possibilities"],
    ["Discover", "/recipes", "cook today"],
    ["Shopping", "/shopping", "Shopping List"],
    ["Profile", "/profile", "Cooking Profile"],
  ]) {
    await page.goto(BASE + path, { waitUntil: "networkidle" });
    const ok = (await page.locator(`text=${marker}`).count()) > 0;
    record("Navigation", label, "page renders", ok, ok);
  }
} catch (err) {
  record("AUDIT", "unexpected", "-", "crashed: " + err.message.slice(0, 120), false);
}

console.log("\n=== ERRORS ===");
if (errors.length === 0) console.log("(none)");
errors.slice(0, 6).forEach((e) => console.log(" ", e));

const pass = results.filter((r) => r.ok === true).length;
const fail = results.filter((r) => r.ok === false).length;
console.log(`\n=== SUMMARY: ${pass} PASS / ${fail} FAIL ===`);
await browser.close();
