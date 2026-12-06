// Shared plates: a table's order split between five people, logged as one estimated entry.
const { chromium } = require("playwright");
const OUT = process.env.OUT || "tests/.out";
const BASE = process.env.BASE_URL || "http://127.0.0.1:8092/";
const seed = { version: 1, profile: { name: "", age: 40, sex: "male", heightCm: 178, startWeightKg: 90, targetWeightKg: 82, experience: "beginner", activityLevel: "light", goal: "lose-fat", targetsCustomised: false,
  targets: { calories: 2000, proteinG: 148, carbsG: 200, fatG: 67, fibreG: 30, waterMl: 2750, steps: 7500, activeMinutes: 30 } } };
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"} ${msg}`); if (!ok) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript((s) => { if (!localStorage.getItem("daily15:v1")) localStorage.setItem("daily15:v1", JSON.stringify(s)); }, seed);
  await p.route(/openfoodfacts|food-lookup/, (r) => r.fulfill({ json: { products: [] } }));
  await p.goto(BASE);
  await p.getByRole("button", { name: "Nutrition" }).click();
  await p.getByRole("button", { name: "Add to lunch" }).click();
  await p.getByRole("button", { name: "Eating out" }).click();
  await p.getByRole("button", { name: /Shared plates/ }).click();
  const box = p.getByLabel("Add a dish");
  for (const [q, name] of [["fish fritter", /^Fish fritters with aioli/], ["confit duck", /^Confit duck leg/], ["sourdough whipped", /^Sourdough with whipped/]]) {
    await box.fill(q);
    await p.getByRole("button", { name }).first().click();
  }
  await p.getByRole("button", { name: /More Confit duck/ }).click();
  for (let i = 0; i < 3; i++) await p.getByRole("button", { name: "More people" }).click();
  const order = p.getByRole("list", { name: "The table's order" });
  check((await order.getByRole("listitem").count()) === 3, "three dishes on the table's order");
  const text = await p.getByText(/^The table: about/).textContent();
  check(/3,4\d\d/.test(text) && /about 69\d kcal/.test(text), `split between five: ${text}`);
  await p.screenshot({ path: OUT + "/shared.png", fullPage: true });
  await p.getByRole("button", { name: /Add my part/ }).click();
  await p.waitForTimeout(600);
  check((await p.getByText(/a 1\/5 share of Fish fritters/).count()) >= 1, "logged as one entry");
  check(errs.length === 0, `no page errors ${errs.join(" | ")}`);
  await b.close();
})();
