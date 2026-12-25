// The reads this site shares with other agent sites, through its action bridge.
// When another site's assistant calls Pegboard, the bridge loads this module in a hidden
// frame on Pegboard's origin. The frame has no page, so nothing here can see a visitor's
// tray or dates. It shares only what the public page shows, so every site may call it.
import { Clock } from "../js/clock.js";
import { JOBS, LIMITS, OPEN_WEEKDAYS, TOOLS } from "../js/data.js";
import { Rules } from "../js/rules.js";

const DATE = { type: "string", format: "date", description: "YYYY-MM-DD" };
const DATES = { start: DATE, end: DATE };
const SHARED = { effect: "read", availability: "bridge", callerOrigins: ["*"] };

class BridgeActions {
  static registerActions(actions) {
    actions.register({
      ...SHARED,
      name: "get_tool_wall",
      description: "Read today's date, open days, limits and every tool (what it does, deposit, if it is on the wall or when it is back) for the given dates, or for the next open days. Changes nothing.",
      inputSchema: { type: "object", properties: DATES, additionalProperties: false },
      execute: BridgeActions.wall,
    });
    actions.register({
      ...SHARED,
      name: "get_job_guide",
      description: "Read the guide for one home job: the tools, which are out on the given dates and what to use instead, what to buy, the steps and any warning. Changes nothing.",
      inputSchema: {
        type: "object",
        properties: { job: { type: "string", enum: JOBS.map((job) => job.id) }, ...DATES },
        required: ["job"],
        additionalProperties: false,
      },
      execute: BridgeActions.guide,
    });
    actions.register({
      ...SHARED,
      name: "find_dates",
      description: "Find the first dates when all the given tools are on the wall together. Changes nothing.",
      inputSchema: {
        type: "object",
        properties: {
          tools: { type: "array", items: { type: "string", enum: TOOLS.map((tool) => tool.id) }, minItems: 1, maxItems: LIMITS.tools },
          days: { type: "integer", minimum: 1, maximum: LIMITS.days, description: "Days of the loan, default 3" },
        },
        required: ["tools"],
        additionalProperties: false,
      },
      execute: BridgeActions.findDates,
    });
  }

  /** The dates to answer for, checked by the page's own rule. */
  static dates({ start, end }) {
    const today = Clock.today();
    const next = Rules.defaultDates(today);
    const dates = start || end ? { start: start || end, end: end || start } : next;
    return { today, loans: Rules.loans(today), dates, problem: Rules.datesProblem(today, dates.start, dates.end) };
  }

  static wall(args) {
    const { today, loans, dates, problem } = BridgeActions.dates(args);
    if (problem) return { ok: false, ...problem };
    return { ok: true, today, openWeekdays: OPEN_WEEKDAYS, limits: LIMITS, dates, tools: Rules.wall(loans, dates.start, dates.end) };
  }

  static guide(args) {
    const { loans, dates, problem } = BridgeActions.dates(args);
    if (problem) return { ok: false, ...problem };
    return { ok: true, dates, ...Rules.guide(loans, args.job, dates.start, dates.end) };
  }

  static findDates({ tools, days = 3 }) {
    const today = Clock.today();
    const dates = Rules.findDates(today, Rules.loans(today), tools, days);
    if (dates.length) return { ok: true, tools, days, dates };
    return { ok: false, field: "tools", reason: `These tools are not all free together in the next ${LIMITS.aheadDays} days.` };
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
