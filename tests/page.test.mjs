// The library's rules, the page's own buttons and the shared bridge reads.
// Every test gets a fresh page. Today is Friday 25 December 2026, so by hand:
// drill is out 22-26 Dec and 5-8 Jan, wrench 24-29 Dec, sander 24-29 Dec,
// handsaw 23-29 Dec, level 1-5 Jan, heat gun 2-6 Jan, stud finder 7-12 Jan.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { Clock } from "../js/clock.js";
import { Rules } from "../js/rules.js";
import { StubDocument } from "./stub_document.mjs";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const newDocument = () => { globalThis.document = StubDocument.fromHtml(html, "http://localhost:8080/"); };
Clock.today = () => "2026-12-25";
newDocument();
const { App } = await import("../js/page.js");
const site = await import("../site-actions.js");
const bridge = await import("../bridge/bridge-actions.js");

function fresh(today = "2026-12-25") {
  Clock.today = () => today;
  newDocument();
  App.page = new App.page.constructor();
  return App.page;
}

const $ = (id) => document.getElementById(id);
const click = (id) => $(id).dispatch("click");

/** The operation is refused with this field and words, and nothing on the page changes. */
function refused(page, operation, field, words) {
  const state = JSON.stringify(page.getWall());
  const shown = JSON.stringify(document.snapshot());
  const result = operation();
  assert.equal(result.ok, false);
  assert.equal(result.field, field);
  assert.match(result.reason, words);
  assert.equal(JSON.stringify(page.getWall()), state);
  assert.equal(JSON.stringify(document.snapshot()), shown);
}

async function runner(module, scope) {
  const registry = new ActionRegistry();
  await module.registerActions({ register: registry.register.bind(registry, scope) });
  return async (name, args = {}) => {
    const entry = registry.catalog(scope).find((action) => action.name === name);
    const plan = registry.prepare({ kind: "action", action: entry.ref, arguments: args });
    return (await registry.execute(plan, async () => true, "test"))[0].result;
  };
}
const siteScope = { base: "http://localhost:8080", network: "pegboard" };
const bridgeScope = { base: "http://localhost:8080", network: "bridge" };

test("the page opens on the next open days and shows what is out", () => {
  const page = fresh();
  assert.deepEqual(page.getWall().dates, { start: "2026-12-25", end: "2026-12-29" });
  const out = page.getWall().tools.filter((tool) => !tool.onWall).map((tool) => tool.id).sort();
  assert.deepEqual(out, ["drill", "handsaw", "sander", "wrench"]);
  assert.equal($("tag-drill").textContent, "back Sat 26 Dec");
  assert.equal($("tag-hammer").hidden, true);
  assert.equal($("slip").hidden, true);
});

test("dates follow every desk rule, up to the limit", () => {
  const page = fresh();
  refused(page, () => page.setDates("2026-12-24", "2026-12-26"), "start", /has passed/);
  refused(page, () => page.setDates("2026-12-27", "2026-12-29"), "start", /closed on Sun 27 Dec.*Tue 29 Dec/);
  refused(page, () => page.setDates("2026-12-26", "2026-12-28"), "end", /closed on Mon 28 Dec/);
  refused(page, () => page.setDates("2026-12-30", "2026-12-30"), "end", /after the pickup day/);
  refused(page, () => page.setDates("2026-12-30", "2026-12-29"), "end", /after the pickup day/);
  refused(page, () => page.setDates("2026-12-29", "2027-01-06"), "end", /7 days at most/);
  refused(page, () => page.setDates("2026-02-30", "2026-12-29"), "start", /Choose a pickup day/);
  assert.equal(page.setDates("2026-12-29", "2027-01-05").ok, true);
  const later = fresh("2026-12-24");
  refused(later, () => later.setDates("2027-01-24", "2027-01-26"), "start", /30 days ahead/);
  assert.equal(later.setDates("2027-01-23", "2027-01-26").ok, true);
});

test("the tray takes three tools that are on the wall", () => {
  const page = fresh();
  refused(page, () => page.addToTray(["drill"]), "tools", /Cordless drill.*out|drill is out/i);
  refused(page, () => page.addToTray(["hammer", "wrench"]), "tools", /is out/);
  refused(page, () => page.addToTray(["hammer", "tape", "level", "knife"]), "tools", /3 tools at most/);
  assert.equal(page.addToTray(["hammer", "tape", "level"]).tray.deposit, 25);
  refused(page, () => page.addToTray(["hammer"]), "tools", /Already in the tray/);
  refused(page, () => page.addToTray(["knife"]), "tools", /3 tools at most/);
  refused(page, () => page.removeFromTray("knife"), "tool", /not in the tray/);
  assert.deepEqual(page.removeFromTray("tape").tray.tools, ["hammer", "level"]);
  assert.equal($("tray-deposit").textContent, "$20");
});

test("a reservation is refused until every rule is met, and only a person ticks the note", () => {
  const page = fresh();
  refused(page, () => page.reserveTray(page.version), "tools", /empty/);
  page.addToTray(["jigsaw", "level"]);
  refused(page, () => page.reserveTray(page.version + 1), "expectedVersion", /changed/);
  refused(page, () => page.reserveTray(page.version), "safety_note_unread", /tick the box/);
  assert.equal($("safety").hidden, false);
  $("safety-read").checked = true;
  $("safety-read").dispatch("change");
  page.setDates("2026-12-30", "2027-01-02");
  refused(page, () => page.reserveTray(page.version), "tools", /level is out on these dates/i);
  page.setDates("2026-12-29", "2026-12-31");
  const { reservation } = page.reserveTray(page.version);
  assert.equal(reservation.deposit, 50);
  assert.equal($("slip").hidden, false);
  assert.equal($("slip-code").textContent, reservation.code);
  assert.equal(page.getWall().tools.find((tool) => tool.id === "jigsaw").onWall, false);
  refused(page, () => page.addToTray(["level"]), "tools", /out/);
});

test("a new careful tool needs its own note read", () => {
  const page = fresh();
  page.addToTray(["jigsaw"]);
  $("safety-read").checked = true;
  $("safety-read").dispatch("change");
  assert.deepEqual(page.getTray().safetyNotesToRead, []);
  page.addToTray(["heatgun"]);
  assert.deepEqual(page.getTray().safetyNotesToRead, ["heatgun"]);
  assert.equal($("safety-read").checked, false);
});

test("found dates are the first ones the page then accepts", () => {
  const page = fresh();
  const { dates } = page.findDates(["drill", "level"], 3);
  assert.deepEqual([dates[0].start, dates[0].end], ["2027-01-09", "2027-01-12"]);
  for (const { start, end } of dates) {
    const next = fresh();
    assert.equal(next.setDates(start, end).ok, true);
    assert.equal(next.addToTray(["drill", "level"]).ok, true);
  }
});

test("buttons: take a tool, hang it back, and get offered dates for one that is out", () => {
  const page = fresh();
  click("hook-hammer");
  assert.deepEqual(page.getTray().tools, ["hammer"]);
  assert.match($("wall-message").textContent, /in your tray/);
  click("hook-hammer");
  assert.deepEqual(page.getTray().tools, []);
  click("hook-drill");
  assert.match($("wall-message").textContent, /is out/);
  assert.equal($("wall-fix").hidden, false);
  assert.equal($("wall-fix").textContent, "Change dates to Tue 29 Dec to Sat 2 Jan");
  click("wall-fix");
  assert.deepEqual(page.getWall().dates, { start: "2026-12-29", end: "2027-01-02" });
  assert.equal($("wall-fix").hidden, true);
  click("hook-drill");
  assert.deepEqual(page.getTray().tools, ["drill"]);
});

test("a job guide offers a stand-in and fills the tray", () => {
  const page = fresh();
  $("job").value = "tap";
  $("job").dispatch("change");
  assert.equal($("guide").hidden, false);
  assert.equal(page.getGuide("tap").tools[0].useInstead.id, "pliers");
  click("guide-add");
  assert.deepEqual(page.getTray().tools, ["pliers", "screwdrivers"]);
  assert.equal($("guide-add").hidden, true);
});

test("a change by the assistant clears a message about the old state", () => {
  const page = fresh();
  click("hook-drill");
  assert.notEqual($("wall-message").textContent, "");
  page.addToTray(["hammer"]);
  assert.equal($("wall-message").textContent, "");
  assert.equal($("wall-fix").hidden, true);
});

test("the assistant's reads change nothing", async () => {
  const page = fresh();
  page.addToTray(["jigsaw"]);
  const run = await runner(site, siteScope);
  const before = [JSON.stringify(document.snapshot()), JSON.stringify(page.getWall())];
  const wall = await run("get_tool_wall");
  await run("get_job_guide", { job: "shelf" });
  await run("find_dates", { tools: ["drill"], days: 7 });
  wall.tray.tools.push("hammer");
  assert.deepEqual([JSON.stringify(document.snapshot()), JSON.stringify(page.getWall())], before);
});

test("the bridge answers like the page and knows nothing of the visitor's tray", async () => {
  const page = fresh();
  const run = await runner(bridge, bridgeScope);
  const wall = await run("get_tool_wall");
  assert.deepEqual(wall.tools, page.getWall().tools);
  assert.equal("tray" in wall, false);
  assert.deepEqual((await run("find_dates", { tools: ["drill", "level"] })).dates, page.findDates(["drill", "level"]).dates);
  const closed = await run("get_tool_wall", { start: "2026-12-27", end: "2026-12-29" });
  assert.equal(closed.ok, false);
  assert.match(closed.reason, /closed/);
  assert.equal((await run("get_job_guide", { job: "tap" })).tools[0].useInstead.id, "pliers");
});

test("the rules hold on every weekday the page can open on", () => {
  for (let day = 0; day < 7; day += 1) {
    const today = Rules.addDays("2026-12-25", day);
    const { start, end } = Rules.defaultDates(today);
    assert.equal(Rules.datesProblem(today, start, end), null, today);
  }
});
