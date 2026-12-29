import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  type App, clashesWith, filterApps, findConflicts, formatTotal, isStale, mustPay, setupConflicts, swapToFree, totals,
} from "./setup.ts";

const apps: App[] = JSON.parse(readFileSync(new URL("./catalogue.json", import.meta.url), "utf8"));
const pick = (...ids: string[]) => ids.map((id) => apps.find((app) => app.id === id)!);

test("catalogue entries are valid", () => {
  const ids = new Set(apps.map((app) => app.id));
  assert.equal(ids.size, apps.length, "ids are unique");
  for (const app of apps) {
    assert.match(app.homepage, /^https:\/\//, app.id);
    assert.match(app.pricing.source, /^https:\/\//, app.id);
    assert.match(app.pricing.lastChecked, /^\d{4}-\d\d-\d\d$/, `${app.id} needs lastChecked`);
    assert.equal(typeof app.pricing.confirmed, "boolean", `${app.id} needs confirmed`);
    if (app.install?.source === "winget") {
      assert.match(app.install.urlPrefix ?? "", /^https:\/\/[^/]+\//, `${app.id} needs urlPrefix`);
    }
    if (app.pricing.model !== "free") {
      if (app.pricing.confirmed) assert.ok(app.pricing.options?.length, `${app.id} needs a price`);
      for (const option of app.pricing.options ?? []) assert.match(option.currency, /^[A-Z]{3}$/, app.id);
      assert.ok(app.freeAlternatives?.length, `${app.id} needs a free alternative`);
    }
    if (app.pricing.model === "freemium") assert.ok(app.pricing.freeLacks, app.id);
    for (const alt of app.freeAlternatives ?? []) {
      assert.ok(ids.has(alt), `${app.id} -> ${alt} exists`);
      assert.equal(mustPay(pick(alt)[0]), false, `${alt} is free`);
    }
  }
});

test("free filter keeps freemium apps and drops trials", () => {
  const ids = filterApps(apps, "free").map((a) => a.id);
  assert.ok(ids.includes("raycast"));
  assert.ok(!ids.includes("startallback"));
});

test("totals keep currencies and billing periods apart", () => {
  const result = totals(pick("start11", "wallpaper-engine", "raycast", "rainmeter"));
  assert.deepEqual([result.free, result.paying], [2, 2]);
  assert.equal(formatTotal(result.cost), "£10 a year + US$4.99 once");
  assert.equal(formatTotal(totals([]).cost), "Nothing");
});

test("apps replacing the same part of Windows conflict", () => {
  assert.equal(findConflicts(pick("start11", "startallback", "lively"))[0].apps.length, 2);
  assert.equal(findConflicts(pick("start11", "rainmeter")).length, 0);
});

test("swapping to free leaves nothing to pay and no new conflicts", () => {
  for (const setup of [
    ["start11", "startallback", "wallpaper-engine"],
    ["start11", "seelen-ui"],
    ["wallpaper-engine", "lively"],
  ]) {
    const swapped = pick(...swapToFree(setup, apps));
    assert.equal(totals(swapped).paying, 0);
    assert.equal(findConflicts(swapped).length, 0);
  }
});

test("prices go stale after 90 days", () => {
  const pricing = { model: "paid", confirmed: true, source: "https://example.com/", lastChecked: "2026-01-01" } as const;
  assert.equal(isStale(pricing, new Date("2026-03-01")), false);
  assert.equal(isStale(pricing, new Date("2026-05-01")), true);
});

test("unconfirmed prices are reported with the total", () => {
  const [app] = pick("start11");
  const unknown: App = { ...app, pricing: { ...app.pricing, confirmed: false, options: undefined } };
  const result = totals([unknown]);
  assert.equal(result.paying, 1);
  assert.deepEqual(result.unconfirmed.map((a) => a.id), ["start11"]);
});

test("installed apps only count when they clash with the setup", () => {
  const [start11, seelen, startallback, rainmeter] = pick("start11", "seelen-ui", "startallback", "rainmeter");
  assert.deepEqual(setupConflicts([start11], [seelen, start11])[0].apps.map((a) => a.id), ["start11", "seelen-ui"]);
  assert.equal(setupConflicts([rainmeter], [seelen, startallback]).length, 0);
});

test("an app clashes with others in its slot but not with itself", () => {
  const [start11, seelen, lively] = pick("start11", "seelen-ui", "lively");
  assert.deepEqual(clashesWith(start11, [start11, seelen, lively]).map((a) => a.id), ["seelen-ui"]);
});