// Energy balance: measured maintenance on Progress, using it as the target, and the label in Profile.
const { chromium } = require("playwright");
const OUT = process.env.OUT || "tests/.out";
const BASE = process.env.BASE_URL || "http://127.0.0.1:8092/";
const key = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString("en-CA"); };

/** A person who burns 2,800 kcal a day, eats about 2,150 and logs three meals a day for `days` days. */
function seed(days) {
  const foods = [], weights = [], routineLogs = {}, foodDiaryDone = [];
  let kg = 92;
  for (let n = days; n >= 1; n--) {
    const kcal = 2150 + ((n * 37) % 300) - 150;
    [["breakfast", 0.25], ["lunch", 0.35], ["dinner", 0.4]].forEach(([meal, share]) => foods.push({ id: `f${n}${meal}`, date: key(n), meal, name: "Meal", portion: "1", kcal: Math.round(kcal * share), protein: 45, carbs: 80, fat: 25, fibre: 10, estimated: false }));
    if (n % 3) foodDiaryDone.push(key(n));
    routineLogs[key(n)] = { date: key(n), mode: "standard", completedIds: [], finished: true };
    weights.push({ id: `w${n}`, date: key(n), kg: Math.round((kg + (((n * 53) % 9) - 4) / 10) * 10) / 10 });
    kg -= (2800 - kcal) / 7700;
  }
  return { version: 1, foods, weights, routineLogs, foodDiaryDone, activity: {}, profile: { name: "", age: 40, sex: "male", heightCm: 180, startWeightKg: 92, targetWeightKg: 84, experience: "beginner", activityLevel: "light", goal: "lose-fat", targetsCustomised: false, targets: { calories: 2050, proteinG: 150, carbsG: 200, fatG: 68, fibreG: 30, waterMl: 2750, steps: 8000, activeMinutes: 30 } } };
}

(async () => {
  const b = await chromium.launch();
  const R = []; const ok = (n, c, info = "") => R.push(`${c ? "PASS" : "FAIL"} ${n}${c ? "" : ` ${info}`}`);
  const errs = [];
  const open = async (state) => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    p.on("pageerror", (e) => errs.push(e.message));
    await p.addInitScript((s) => { if (!localStorage.getItem("daily15:v1")) localStorage.setItem("daily15:v1", JSON.stringify(s)); }, state);
    await p.goto(BASE);
    await p.getByRole("navigation").getByRole("button", { name: "Progress", exact: true }).click();
    await p.getByText("Your energy balance", { exact: true }).waitFor({ timeout: 5000 }).catch(() => {});
    return p;
  };

  // Early days: the formula, and when counting starts.
  const early = await open(seed(10));
  ok("early: formula shown", (await early.getByText(/your target comes from a formula/).count()) === 1);
  ok("early: says when it starts counting", (await early.getByText(/starts counting on/).count()) === 1);

  // Seven weeks in: measured.
  const p = await open(seed(50));
  const card = (await p.getByText("Your energy balance", { exact: true }).locator("xpath=ancestor::*[contains(@class,'rounded')][1]").textContent()) ?? "";
  ok("measured: range shown", /Likely between [\d,]+ and [\d,]+/.test(card), card.slice(0, 300));
  ok("measured: formula, measured and using", /formula/.test(card) && /measured/.test(card) && /using/.test(card));
  const m = card.match(/burned about ([\d,]+) kcal a day/);
  const burn = m ? Number(m[1].replace(/,/g, "")) : 0;
  ok("measured: close to the true 2,800", Math.abs(burn - 2800) < 250, String(burn));
  await p.screenshot({ path: OUT + "/energy-card.png", fullPage: true });
  const use = p.getByRole("button", { name: /^Use [\d,]+ kcal$/ });
  ok("measured: offers a target", (await use.count()) === 1);
  const label = (await use.textContent()) ?? "";
  await use.click();
  ok("measured: target fits after using it", (await p.getByText(/is based on this/).count()) === 1);
  await p.getByRole("navigation").getByRole("button", { name: "Profile", exact: true }).click();
  await p.getByRole("spinbutton", { name: "Calories" }).waitFor();
  ok("profile: based on your data", (await p.getByText("Based on your data").count()) === 1);
  const kcal = await p.getByRole("spinbutton", { name: "Calories" }).inputValue();
  ok("profile: target matches", label.replace(/\D/g, "") === kcal, `${label} vs ${kcal}`);
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(R.join("\n"));
  if (R.some((r) => r.startsWith("FAIL"))) process.exitCode = 1;
  await b.close();
})().catch((e) => { console.error("FAIL", e.stack); process.exit(1); });
