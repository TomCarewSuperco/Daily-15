// Ready-made workouts, exercise suggestions and building your own.
const { chromium } = require("playwright");
const OUT = process.env.OUT || "tests/.out";
const BASE = process.env.BASE_URL || "http://127.0.0.1:8092/";
const seed = { version: 1, profile: { name: "", age: 36, sex: "male", heightCm: 177, startWeightKg: 86, targetWeightKg: 80, experience: "intermediate", activityLevel: "light", goal: "lose-fat", targetsCustomised: false,
  targets: { calories: 2000, proteinG: 144, carbsG: 169, fatG: 60, fibreG: 30, waterMl: 2500, steps: 7500, activeMinutes: 30 } } };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((s) => { if (!localStorage.getItem("daily15:v1")) localStorage.setItem("daily15:v1", JSON.stringify(s)); }, seed);
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const R = []; const ok = (n, c) => R.push(`${c ? "PASS" : "FAIL"} ${n}`);
  await p.goto(BASE);
  await p.getByRole("navigation").getByRole("button", { name: "Workouts", exact: true }).click();
  // Cardio from the top of the page: Run opens the form as a run, and it saves as one.
  await p.getByRole("button", { name: "Run", exact: true }).click();
  await p.getByRole("dialog").getByRole("spinbutton", { name: "Distance" }).fill("5");
  await p.getByRole("dialog").getByRole("button", { name: /^Save/ }).last().click();
  await p.waitForTimeout(300);
  const run = await p.evaluate(() => JSON.parse(localStorage.getItem("daily15:v1")).workouts.find((w) => w.category === "Running"));
  ok("run logged from the top of Workouts", !!run && run.distanceKm === 5);
  await p.getByRole("button", { name: "Log workout" }).click();
  ok("ready-made shown first", (await p.getByText("Full body, no equipment").count()) === 1);
  await p.getByRole("button", { name: "Dumbbells", exact: true }).click();
  ok("filter by equipment", (await p.getByText("Gym full body A").count()) === 0 && (await p.getByText("Upper body, dumbbells").count()) === 1);
  await p.screenshot({ path: OUT + "/workouts-readymade.png" });
  await p.getByText("Full body, dumbbells").click();
  ok("exercises filled", (await p.getByRole("textbox", { name: "Exercise name" }).count()) === 5);
  await p.getByRole("spinbutton", { name: "Set 1 weight" }).first().fill("16");
  await p.getByText(/how to/).first().click();
  ok("how-to with drawing", (await p.getByRole("img", { name: /Demonstration of goblet squat/i }).count()) === 1);
  await p.getByRole("button", { name: "Exercise", exact: true }).click();
  await p.getByRole("textbox", { name: "Exercise name" }).last().fill("lat");
  await p.getByRole("option", { name: /Lat pulldown/ }).click();
  ok("suggestion picked", (await p.getByRole("textbox", { name: "Exercise name" }).last().inputValue()) === "Lat pulldown");
  await p.screenshot({ path: OUT + "/workouts-form.png", fullPage: true });
  await p.getByRole("checkbox").last().click();
  await p.getByRole("button", { name: "Save workout" }).click();
  // The run logged at the start is left out of the counts below.
  const noRun = (x) => ({ ...x, workouts: x.workouts.filter((w) => w.category !== "Running") });
  let st = noRun(await p.evaluate(() => JSON.parse(localStorage.getItem("daily15:v1"))));
  ok("logged and saved as template", st.workouts.length === 1 && st.workouts[0].exercises.length === 6 && st.workouts[0].exercises[0].sets[0].weightKg === 16 && st.templates.length === 1);

  // Build a workout without logging it.
  await p.getByRole("button", { name: "Build" }).click();
  await p.getByPlaceholder("e.g. Upper body, Parkrun").fill("Garage kettlebell");
  await p.getByRole("textbox", { name: "Exercise name" }).fill("kettlebell sw");
  await p.getByRole("option", { name: /Kettlebell swing/ }).click();
  await p.getByRole("button", { name: "Save to My workouts" }).click();
  st = noRun(await p.evaluate(() => JSON.parse(localStorage.getItem("daily15:v1"))));
  ok("built workout saved, not logged", st.templates.length === 2 && st.workouts.length === 1 && st.templates[1].name === "Garage kettlebell");
  ok("listed under My workouts", (await p.getByText("Garage kettlebell").count()) === 1);
  // Guided session from a ready-made workout.
  await p.getByRole("button", { name: "Ready-made", exact: true }).click();
  await p.getByRole("button", { name: "Dumbbells", exact: true }).click();
  // Tapping a ready-made workout lists its exercises before starting.
  await p.getByRole("button", { name: /^Lower body, dumbbells/ }).click();
  const opened = p.locator("li", { hasText: "Lower body, dumbbells" });
  ok("ready-made workout opens to show its exercises", (await opened.getByText(/^1\. Goblet squat$/).count()) === 1 && (await opened.getByText(/\d × \d+/).count()) >= 3);
  await p.screenshot({ path: OUT + "/w-ready-open.png" });
  await p.locator("li", { hasText: "Lower body, dumbbells" }).getByRole("button", { name: "Start" }).click();
  await p.getByText("Warm up first").waitFor({ timeout: 5000 }).catch(() => {});
  ok("warm-up offered before the first set", (await p.getByText("Warm up first").count()) === 1 && (await p.getByText(/Five minutes of easy cardio/).count()) === 1);
  await p.getByRole("button", { name: "I'm warm: start the workout" }).click();
  ok("guided set shown", (await p.getByRole("heading", { name: "Goblet squat" }).count()) === 1);
  await p.getByRole("spinbutton", { name: "Weight (kg)" }).fill("16");
  await p.getByRole("button", { name: "Done set" }).click();
  ok("rest timer starts", (await p.getByText("Rest", { exact: true }).count()) === 1);
  await p.screenshot({ path: OUT + "/gym-rest.png" });
  await p.getByRole("button", { name: "Skip" }).click();
  ok("weight carried to next set", (await p.getByRole("spinbutton", { name: "Weight (kg)" }).inputValue()) === "16");
  await p.screenshot({ path: OUT + "/gym-set.png" });
  await p.getByRole("button", { name: "Done set" }).click();
  await p.getByRole("button", { name: "Skip" }).click();
  await p.getByRole("button", { name: "Finish early" }).click();
  ok("finish asks how it felt and suggests a cool-down", (await p.getByText("How did that feel?").count()) === 1 && (await p.getByText(/^Cool down:/).count()) === 1);
  await p.getByRole("radio", { name: "About right" }).click();
  await p.getByRole("button", { name: "Save workout" }).click();
  st = await p.evaluate(() => JSON.parse(localStorage.getItem("daily15:v1")));
  const gw = st.workouts.find((w) => w.name === "Lower body, dumbbells");
  ok("feeling saved with the workout", gw && gw.feeling === "right");
  ok("guided intensity comes from how it felt", gw && gw.intensity === "moderate" && !gw.unrated);
  ok("guided session logged with done sets only", !!gw && gw.exercises.length === 1 && gw.exercises[0].sets.length === 2 && gw.exercises[0].sets[0].weightKg === 16);
  // Next time: last time shown and a heavier weight suggested.
  await p.locator("li", { hasText: "Lower body, dumbbells" }).getByRole("button", { name: "Start" }).click();
  await p.getByRole("button", { name: "Skip warm-up" }).click();
  ok("last time and progression shown", (await p.getByText(/Last time: 2 × 10 at 16 kg/).count()) === 1 && (await p.getByRole("spinbutton", { name: "Weight (kg)" }).inputValue()) === "18");
  await p.getByRole("button", { name: "Close" }).click();

  // Logging by hand: choosing an exercise copies last time's weights as the starting point.
  await p.getByRole("button", { name: "Log workout" }).click();
  await p.getByRole("button", { name: "Blank", exact: true }).click();
  await p.getByRole("textbox", { name: "Exercise name" }).first().fill("goblet");
  await p.getByRole("option", { name: /Goblet squat/ }).click();
  const carried = await p.getByRole("spinbutton", { name: "Set 1 weight" }).inputValue();
  ok("hand-logged exercise starts from last time's weight", carried === "16");
  await p.getByRole("button", { name: "Close" }).first().click();

  // A session interrupted mid-way (phone locks, app closes) can be resumed with its weights.
  await p.getByRole("button", { name: "Ready-made", exact: true }).click();
  await p.getByRole("button", { name: "All", exact: true }).click();
  await p.locator("li", { hasText: "Gym full body A" }).getByRole("button", { name: "Start" }).click();
  await p.getByRole("button", { name: "Skip warm-up" }).click();
  await p.getByRole("spinbutton", { name: "Weight (kg)" }).fill("50");
  await p.getByRole("button", { name: "Done set" }).click();
  // Rest after a heavy squat starts at 2.5 minutes; a change is remembered for that exercise.
  const restSelect = p.getByRole("combobox", { name: "Rest after back squat" });
  ok("heavy lift rests 2.5 minutes", (await restSelect.inputValue()) === "150" && (await restSelect.count()) === 1);
  await restSelect.selectOption("180");
  ok("rest change remembered for the exercise", await p.evaluate(() => JSON.parse(localStorage.getItem("daily15:rest") || "{}")["back squat"] === 180));
  await p.reload();
  await p.getByRole("navigation").getByRole("button", { name: "Workouts", exact: true }).click();
  await p.getByText(/Unfinished: Gym full body A/).first().waitFor({ timeout: 5000 }).catch(() => {});
  const offered = (await p.getByText(/Unfinished: Gym full body A/).count()) >= 1;
  await p.getByRole("button", { name: "Resume" }).click();
  await p.getByRole("button", { name: "Skip", exact: true }).click().catch(() => {});
  const resumedWeight = await p.getByRole("spinbutton", { name: "Weight (kg)" }).inputValue();
  ok("interrupted session offered on return", offered);
  ok("resumed session keeps its weights and progress", resumedWeight === "50" && (await p.getByText(/1 of 12 sets/).count()) === 1);
  await p.getByRole("button", { name: "Finish early" }).click();
  await p.getByRole("button", { name: "Discard" }).click();
  await p.getByRole("button", { name: "Tap again to discard" }).click();
  ok("discarding clears the unfinished session", (await p.getByText(/^Unfinished:/).count()) === 0);

  // A new barbell exercise with no history starts from a guess from body weight and experience
  // (bench press: 0.4 x 86 kg x 1.4 for intermediate, to the nearest 2.5 kg).
  await p.getByRole("button", { name: "Ready-made", exact: true }).click();
  await p.locator("li", { hasText: "Gym full body A" }).getByRole("button", { name: "Start" }).click();
  await p.getByRole("button", { name: "Skip warm-up" }).click();
  await p.getByRole("spinbutton", { name: "Weight (kg)" }).fill("50");
  for (let i = 0; i < 3; i++) {
    await p.getByRole("button", { name: "Done set" }).click();
    await p.getByRole("button", { name: "Skip", exact: true }).click();
  }
  ok("next exercise starts from a guess from body weight", (await p.getByRole("spinbutton", { name: "Weight (kg)" }).inputValue()) === "47.5" && (await p.getByText(/^Bench press$/).count()) >= 1 && (await p.getByText(/47\.5 kg is a starting guess/).count()) >= 1);
  // 'No rest' goes straight to the next set; the setting is under 'How to' too.
  if (!(await p.getByRole("combobox", { name: "Rest after each set" }).count())) await p.getByRole("region", { name: "Bench press" }).getByRole("button", { name: "How to" }).click();
  await p.getByRole("combobox", { name: "Rest after each set" }).selectOption("0");
  await p.getByRole("button", { name: "Done set" }).click();
  ok("no rest skips the timer", (await p.getByRole("button", { name: "Skip", exact: true }).count()) === 0 && (await p.getByText(/4 of 12 sets/).count()) === 1);
  await p.getByRole("button", { name: "Finish early" }).click();
  await p.getByRole("button", { name: "Discard" }).click();
  await p.getByRole("button", { name: "Tap again to discard" }).click();

  // Timed exercises have a hold timer; stopping records the time held.
  await p.getByRole("button", { name: "Ready-made", exact: true }).click();
  await p.locator("li", { hasText: "Core, no equipment" }).getByRole("button", { name: "Start" }).click();
  await p.getByRole("button", { name: "Skip warm-up" }).click();
  ok("every exercise in the session is on one screen", (await p.getByRole("button", { name: /^Done .+ set 1$/ }).count()) >= 2);
  // Any set can be ticked in any order, unticked, and sets can be added.
  await p.getByRole("button", { name: "Done Plank set 1" }).click();
  const outOfOrder = (await p.getByText(/1 of 12 sets/).count()) === 1;
  await p.getByRole("button", { name: "Skip", exact: true }).click().catch(() => {});
  await p.getByRole("button", { name: "Undo Plank set 1" }).click();
  const undone = (await p.getByText(/0 of 12 sets/).count()) === 1;
  await p.getByRole("region", { name: "Dead bug" }).getByRole("button", { name: "Add a set" }).click();
  ok("sets ticked out of order, unticked and added", outOfOrder && undone && (await p.getByText(/0 of 13 sets/).count()) === 1);
  await p.getByRole("button", { name: /Start 20-second timer/ }).first().click();
  await p.waitForTimeout(2300);
  await p.getByRole("button", { name: /^Stop at/ }).click();
  ok("hold timer records the time held", (await p.getByRole("spinbutton", { name: "Seconds" }).inputValue()) === "2");
  await p.getByRole("button", { name: "Close" }).click();

  // Swapping mid-session: gym exercises for the same muscles, daily 15 for the same slot.
  await p.getByRole("button", { name: "Ready-made", exact: true }).click();
  await p.locator("li", { hasText: "Gym full body A" }).getByRole("button", { name: "Start" }).click();
  await p.getByRole("button", { name: "Skip warm-up" }).click();
  await p.getByRole("button", { name: "Swap this exercise" }).click();
  await p.getByRole("listitem").filter({ hasText: /^Goblet squat/ }).click();
  ok("gym exercise swapped mid-session", (await p.getByRole("heading", { name: "Goblet squat" }).count()) === 1);
  await p.getByRole("button", { name: "Close" }).click();
  // A gym session was logged today, so the card opens on Gym: it offers the next session and starts with the warm-up.
  ok("gym day opens after a gym session today", (await p.getByRole("tab", { name: "Gym", selected: true }).count()) === 1);
  await p.getByRole("button", { name: "Start gym session" }).click();
  ok("gym day starts with the warm-up", (await p.getByText("Warm up first").count()) === 1);
  await p.getByRole("button", { name: "Cancel" }).click();
  await p.getByRole("tab", { name: "Strength" }).click();
  await p.getByRole("button", { name: /Start guided workout|Continue guided workout|Go again/ }).first().click();
  await p.getByRole("button", { name: "Next exercise" }).click();
  const before15 = await p.locator("h2").first().textContent();
  await p.getByRole("button", { name: "Swap this exercise" }).click();
  await p.getByRole("listitem").first().click();
  const after15 = await p.locator("h2").first().textContent();
  ok("daily 15 exercise swapped for today", !!after15 && after15 !== before15);
  await p.getByRole("button", { name: "Close" }).click();

  // Finishing early: go back to the workout, or discard it without logging.
  const before = (await p.evaluate(() => JSON.parse(localStorage.getItem("daily15:v1")).workouts.length));
  await p.getByRole("button", { name: "Ready-made", exact: true }).click();
  await p.getByRole("button", { name: "All", exact: true }).click();
  await p.locator("li", { hasText: "Core, no equipment" }).getByRole("button", { name: "Start" }).click();
  await p.getByRole("button", { name: "Skip warm-up" }).click();
  await p.getByRole("button", { name: "Done set" }).click();
  await p.getByRole("button", { name: "Finish early" }).click();
  const oneSet = (await p.getByText(/^1 set in/).count()) === 1;
  await p.getByRole("button", { name: "Back to workout" }).click();
  const back = (await p.getByRole("button", { name: "Finish early" }).count()) === 1 && (await p.getByText(/^1 set in/).count()) === 0;
  await p.getByRole("button", { name: "Finish early" }).click();
  await p.getByRole("button", { name: "Discard" }).click();
  await p.getByRole("button", { name: "Tap again to discard" }).click();
  const after = (await p.evaluate(() => JSON.parse(localStorage.getItem("daily15:v1")).workouts.length));
  ok("finish screen says '1 set'", oneSet);
  ok("back to workout returns to the session", back);
  ok("discard closes without logging", after === before && (await p.getByText(/^1 set in/).count()) === 0);

  // A gym session without the phone: Weights logs time and effort, no exercises needed.
  await p.getByRole("button", { name: "Weights", exact: true }).click();
  await p.screenshot({ path: OUT + "/weights-quick.png" });
  await p.getByRole("dialog").getByRole("button", { name: /^Save/ }).last().click();
  await p.waitForTimeout(300);
  const wt = await p.evaluate(() => JSON.parse(localStorage.getItem("daily15:v1")).workouts.find((w) => w.name === "Mixed weights"));
  ok("mixed weights session logged without exercises", !!wt && wt.category === "Weight training" && wt.durationMin === 45 && wt.exercises.length === 0 && wt.kcalEstimated);

  // A swim: stroke, lengths of a 25 m pool, pace per 100 m.
  await p.getByRole("button", { name: "Swim", exact: true }).click();
  const dlg = p.getByRole("dialog");
  await dlg.getByRole("button", { name: "Breaststroke", exact: true }).click();
  await dlg.getByLabel("Duration").fill("40");
  await dlg.getByLabel("Lengths").fill("48");
  const shown = await dlg.getByText(/1,200 m · 3:20 \/100 m/).count();
  await p.screenshot({ path: OUT + "/swim.png", fullPage: true });
  await dlg.getByRole("button", { name: /^Save/ }).last().click();
  await p.waitForTimeout(300);
  const sw = await p.evaluate(() => JSON.parse(localStorage.getItem("daily15:v1")).workouts.find((w) => w.category === "Swimming"));
  ok("swim logged by stroke and lengths", shown === 1 && !!sw && sw.distanceKm === 1.2 && sw.swim?.stroke === "breaststroke" && sw.swim?.lengths === 48 && sw.swim?.poolM === 25 && sw.kcalEstimated);
  ok("day summary lists the swim", (await p.getByRole("list", { name: "Done today" }).getByText(/1,200 m breaststroke/).count()) === 1);
  ok("swim history shows metres, lengths and pace", (await p.getByText(/1,200 m breaststroke · 48 × 25 m · 3:20 \/100 m/).count()) > 0);

  // A ride: kind, distance, climbing and speed.
  await p.getByRole("button", { name: "Cycle", exact: true }).click();
  const rd = p.getByRole("dialog");
  await rd.getByLabel("Duration").fill("100");
  await rd.getByLabel("Distance").fill("42");
  await rd.getByLabel("Climb (optional)").fill("450");
  const speed = await rd.getByText(/25\.2 km\/h average · 11 m a km, hilly/).count();
  await rd.getByRole("button", { name: /^Save/ }).last().click();
  await p.waitForTimeout(300);
  const rw = await p.evaluate(() => JSON.parse(localStorage.getItem("daily15:v1")).workouts.find((w) => w.category === "Cycling"));
  ok("ride logged with kind, climb and speed", speed === 1 && !!rw && rw.distanceKm === 42 && rw.ride?.kind === "road" && rw.ride?.climbM === 450 && rw.kcalEstimated && rw.kcalBurned > 1000);
  ok("ride shows in the day summary", (await p.getByRole("list", { name: "Done today" }).getByText(/42 km road · 25\.2 km\/h · 450 m climbed/).count()) === 1);

  // Catching up: yesterday's 15 and a swim logged from the day picker.
  await p.reload();
  await p.getByRole("navigation").getByRole("button", { name: "Workouts", exact: true }).click();
  await p.getByRole("button", { name: "Previous day" }).click();
  const y = await p.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); });
  await p.getByRole("button", { name: "Mark all done" }).click();
  ok("yesterday's 15 marked done", await p.evaluate((k) => !!JSON.parse(localStorage.getItem("daily15:v1")).routineLogs[k]?.finished, y));
  await p.getByRole("button", { name: "Swim", exact: true }).click();
  ok("activity form opens on that day", (await p.locator("input[type=date]").inputValue()) === y);
  await p.keyboard.press("Escape");

  console.log(R.join("\n")); console.log("errors:", errs);
  if (R.some((r) => r.startsWith("FAIL")) || errs.length) process.exitCode = 1;
  await b.close();
})().catch((e) => { console.error("FAIL", e.stack.split("\n").slice(0,8).join("\n")); process.exit(1); });
