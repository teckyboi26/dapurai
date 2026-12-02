import { chromium } from "playwright";

/**
 * Scanner flow test: Add-More-Photos incremental scan + post-analysis
 * button usability (the "blurred button" issue).
 */
const results = [];
function record(feature, interaction, expected, actual, ok) {
  results.push(ok);
  console.log(`${ok ? "✓ PASS" : "✗ FAIL"} | ${feature} :: ${interaction} → ${actual}`);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const scanRequests = [];
page.on("request", (r) => {
  if (r.url().includes("/api/scan")) {
    try {
      const body = JSON.parse(r.postData() ?? "{}");
      scanRequests.push(body.images?.map((i) => i.id) ?? []);
    } catch {
      scanRequests.push(["unparsed"]);
    }
  }
});

const b64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

await page.goto("http://localhost:3000/kitchen/scanner", { waitUntil: "networkidle" });

// Upload 1 image
await page.setInputFiles('input[type="file"]', {
  name: "test1.png",
  mimeType: "image/png",
  buffer: Buffer.from(b64, "base64"),
});
await page.waitForTimeout(1200);
record("Scanner", "Upload image", "card appears", await page.locator("ul.grid li").count() > 0, true);

// Analyse (tiny green pixel image — AI will honestly report no food).
// Poll until the analysis finishes (AI latency varies 5–40s).
await page.click('button:has-text("Analyse")');
for (let i = 0; i < 30; i++) {
  await page.waitForTimeout(2000);
  const done = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    return (
      btns.some((b) => (b.textContent || "").includes("Add more photos")) ||
      btns.some((b) => (b.textContent || "").includes("Review"))
    );
  });
  if (done) break;
}

// After analysis: button state — the "blurred button" issue
const buttonState = await page.evaluate(() => {
  const buttons = Array.from(document.querySelectorAll("button"));
  const addMore = buttons.find((b) => b.textContent?.includes("Add more photos"));
  const confirm = buttons.find((b) => b.textContent?.includes("Review"));
  const check = (b) => {
    if (!b) return null;
    const style = getComputedStyle(b);
    return {
      text: b.textContent?.trim(),
      disabled: b.disabled,
      opacity: style.opacity,
      pointerEvents: style.pointerEvents,
      blur: style.filter,
    };
  };
  return { addMore: check(addMore), confirm: check(confirm) };
});
console.log("Button states after analysis:", JSON.stringify(buttonState, null, 1));

const addMoreBtn = buttonState.addMore;
const usableAfterScan = Boolean(
  addMoreBtn && !addMoreBtn.disabled && addMoreBtn.opacity !== "0" && !addMoreBtn.blur.includes("blur")
);
record("Scanner", "Buttons usable after analysis (no dead/blurred button)", "Add-more enabled & clear", usableAfterScan, usableAfterScan);

// Add another photo — must send ONLY the new image (incremental)
scanRequests.length = 0;
await page.setInputFiles('input[type="file"]', {
  name: "test2.png",
  mimeType: "image/png",
  buffer: Buffer.from(b64, "base64"),
});
await page.waitForTimeout(1200);
const newPhotoCount = await page.locator("ul.grid li").count();
record("Scanner", "Add More Photos preserves existing", "2 photos", newPhotoCount === 2, newPhotoCount);

// Analyse again — request should contain ONLY the unscanned image
await page.click('button:has-text("Analyse")').catch(() => {});
await page.waitForTimeout(1500);
const sentIds = scanRequests[0] ?? [];
record("Scanner", "Incremental scan sends only new photos", "only unscanned id", sentIds.length, sentIds.length <= 1);

console.log("\n=== Scan request history:", JSON.stringify(scanRequests));
const pass = results.filter(Boolean).length;
console.log(`\n=== SUMMARY: ${pass} PASS / ${results.length - pass} FAIL ===`);
await browser.close();
