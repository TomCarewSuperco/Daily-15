// Kinds of day: the suggestion, Pilates and yoga, recovery with breathing, and breathwork on its own.
const { chromium } = require("playwright");
const OUT = process.env.OUT || "tests/.out";
const BASE = process.env.BASE_URL || "http://127.0.0.1:8092/";
const key = (d) => d.toISOString().slice(0, 10);
const ago = (n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return key(d); };
const profile = { name: "", age: 36, sex: "male", heightCm: 177, startWeightKg: 86, targetWeightKg: 80, experience: "beginner", activityLevel: "light", goal: "lose-fat", targetsCustomised: false,
  targets: { calories: 2000, proteinG: 144, carbsG: 169, fatG: 60, fibreG: 30, waterMl: 2500, steps: 7500, activeMinutes: 30 } };
const logs = (entries) => Object.fromEntries(entries.map(([n, mode, extra]) => [ago(n), { date: ago(n), mode, completedIds: [], finished: true, ...extra }]));
(async () => {
  const b = await chromium.launch();
  const R = []; const ok = (n, c) => R.push(`${c ? "PASS" : "FAIL"} ${n}`);
  const errs = [];
  const open = async (seed) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((s) => { if (!localStorage.getItem("daily15:v1")) localStorage.setItem("daily15:v1", JSON.stringify(s)); }, seed);
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errs.push(e.message));
    await p.clock.install();
    await p.goto(BASE);
    return { ctx, p };
  };
  const nav = (p, name) => p.getByRole("navigation").getByRole("button", { name, exact: true }).click();

  // Two strength days in a row: Pilates is suggested, on Home and in Workouts.
  {
    const { ctx, p } = await open({ version: 1, profile, routineLogs: logs([[1, "standard"], [2, "standard"]]) });
    ok("home names today's Pilates", (await p.getByText(/Pilates: 13 exercises/).count()) === 1);
    await nav(p, "Workouts");
    await p.getByText("Suggested today: Pilates.").waitFor({ timeout: 5000 }).catch(() => {});
    ok("suggestion shown with its reason", (await p.getByText("Suggested today: Pilates.").count()) === 1 && (await p.getByText(/Two strength days in a row/).count()) === 1);
    ok("Pilates tab selected", (await p.getByRole("tab", { name: /Pilates/, selected: true }).count()) === 1);
    ok("no rounds or difficulty for Pilates", (await p.getByText("Rounds of the main exercises").count()) === 0);
    await p.screenshot({ path: OUT + "/days-pilates.png", fullPage: true });
    await p.getByRole("button", { name: /Start guided workout/ }).click();
    await p.getByText(/Pilates · 1 of 13/).waitFor();
    ok("Pilates player with a demo", (await p.getByRole("img", { name: /Demonstration of pilates breathing/ }).count()) === 1);
    ok("no swap or weights in Pilates", (await p.getByRole("button", { name: "Swap this exercise" }).count()) === 0);
    await p.getByRole("button", { name: "Close" }).click();
    await p.getByRole("tab", { name: /Yoga/ }).click();
    await p.getByRole("switch", { name: "Short version" }).click();
    ok("short yoga halves the times", (await p.getByText(/Half the yoga/).count()) === 1 && (await p.getByRole("listitem").filter({ hasText: "Downward dog" }).getByText("25 s").count()) === 1);
    await p.screenshot({ path: OUT + "/days-yoga-short.png", fullPage: true });
    await ctx.close();
  }

  // Recovery ends with slow breathing, paced by the circle.
  {
    const { ctx, p } = await open({ version: 1, profile, routineLogs: logs([[1, "standard", { feeling: "hard" }]]) });
    await nav(p, "Workouts");
    await p.getByText("Suggested today: Recovery.").waitFor({ timeout: 5000 }).catch(() => {});
    ok("hard day yesterday suggests recovery", (await p.getByText("Suggested today: Recovery.").count()) === 1);
    await p.getByRole("button", { name: /Start guided workout/ }).click();
    for (let i = 0; i < 5; i++) await p.getByRole("button", { name: "Next exercise" }).click();
    ok("recovery finishes with slow breathing", (await p.getByRole("heading", { name: "Slow breathing" }).count()) === 1);
    await p.getByRole("button", { name: "Start timer" }).click();
    await p.clock.runFor(1500);
    ok("pacer says breathe in", (await p.getByText("Breathe in", { exact: true }).count()) === 1);
    await p.clock.runFor(5000);
    ok("then breathe out", (await p.getByText("Breathe out", { exact: true }).count()) === 1);
    await p.screenshot({ path: OUT + "/days-breathing.png" });
    await ctx.close();
  }

  // Breathwork after the day's 15 is added on top, never over it.
  {
    const { ctx, p } = await open({ version: 1, profile, routineLogs: logs([[0, "standard", { seconds: 900 }]]) });
    await nav(p, "Workouts");
    await p.getByRole("button", { name: "Breathwork", exact: true }).click();
    await p.getByRole("button", { name: "Start Box breathing" }).click();
    await p.getByRole("heading", { name: "Box breathing" }).waitFor();
    await p.getByRole("button", { name: "Start timer" }).click();
    await p.clock.fastForward(181_000);
    await p.clock.runFor(1000);
    await p.getByText("Breathwork done.").waitFor();
    ok("breathwork finish", (await p.getByText("Added to today, on top of your 15.").count()) === 1);
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem("daily15:v1")));
    const t = Object.values(st.routineLogs).find((l) => l.seconds === 900);
    ok("the day's 15 kept, breathwork recorded as an extra", t && t.mode === "standard" && t.finished && JSON.stringify(t.extras) === '["breathe"]');
    await ctx.close();
  }

  console.log(R.join("\n")); console.log("errors:", errs);
  if (R.some((r) => r.startsWith("FAIL")) || errs.length) process.exitCode = 1;
  await b.close();
})().catch((e) => { console.error("FAIL", e.message.split("\n")[0]); process.exit(1); });
