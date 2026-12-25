// Registers the page's own operations with the agent runtime.
// agent-manifest.json loads this module. Each action calls the method that the page's
// buttons call, so the assistant and a visitor follow the same rules.
import { App } from "./js/page.js";
import { JOBS, LIMITS, TOOLS } from "./js/data.js";

const TOOL_IDS = TOOLS.map((tool) => tool.id);
const JOB_IDS = JOBS.map((job) => job.id);

const DATE = { type: "string", format: "date", description: "YYYY-MM-DD" };
const TOOL_LIST = { type: "array", items: { type: "string", enum: TOOL_IDS }, minItems: 1, maxItems: LIMITS.tools };

function schema(properties = {}, required = Object.keys(properties)) {
  return { type: "object", properties, required, additionalProperties: false };
}

class SiteActions {
  static registerActions(actions) {
    for (const action of SiteActions.all()) actions.register(action);
  }

  static all() {
    return [
      {
        name: "get_tool_wall",
        description: "Read today's date, open days, limits, the chosen dates, every tool (what it does, deposit, if it is on the wall or when it is back), the visitor's tray, its version and the latest reservation. Changes nothing. Call it before answering about tools or the tray, and again in each turn that needs it: the visitor also uses the page.",
        effect: "read",
        inputSchema: schema(),
        execute: () => App.page.getWall(),
      },
      {
        name: "get_job_guide",
        description: "Read the guide for one home job: the tools, which of them are out on the chosen dates and what to use instead, what to buy, the steps and any warning. Changes nothing. Call it when the visitor describes a job.",
        effect: "read",
        inputSchema: schema({ job: { type: "string", enum: JOB_IDS } }),
        execute: ({ job }) => App.page.getGuide(job),
      },
      {
        name: "find_dates",
        description: "Find the first dates when all the given tools are on the wall together. Changes nothing. Call it when a tool is out on the chosen dates or the visitor asks when they can have it.",
        effect: "read",
        inputSchema: schema(
          { tools: TOOL_LIST, days: { type: "integer", minimum: 1, maximum: LIMITS.days, description: "Days of the loan, default 3" } },
          ["tools"],
        ),
        execute: ({ tools, days }) => App.page.findDates(tools, days),
      },
      {
        name: "set_dates",
        description: "Call it only when the visitor asks for these dates. Set the pick-up and return dates on the page. The tray stays. Returns the wall for the new dates, or ok false with a reason.",
        effect: "write",
        inputSchema: schema({ start: DATE, end: DATE }),
        execute: ({ start, end }) => App.page.setDates(start, end),
      },
      {
        name: "add_to_tray",
        description: "Call it only when the visitor asks. Move tools from the wall to the visitor's tray: all of them, or none if one is out. Returns the tray and its new version. Does not reserve anything.",
        effect: "write",
        inputSchema: schema({ tools: TOOL_LIST }),
        execute: ({ tools }) => App.page.addToTray(tools),
      },
      {
        name: "remove_from_tray",
        description: "Call it only when the visitor asks. Hang one tool from the tray back on the wall. Returns the tray and its new version.",
        effect: "write",
        inputSchema: schema({ tool: { type: "string", enum: TOOL_IDS } }),
        execute: ({ tool }) => App.page.removeFromTray(tool),
      },
      {
        name: "reserve_tray",
        description: "Call it only when the visitor asks to reserve. Reserve everything in the tray for the chosen dates and return the code. First call website_get_tool_wall again in the same turn for the version. If a safety note is unread, ask the visitor to read and tick it on the page: you cannot.",
        effect: "irreversible",
        inputSchema: schema({ expectedVersion: { type: "integer", minimum: 0, description: "The version from website_get_tool_wall" } }),
        execute: ({ expectedVersion }) => App.page.reserveTray(expectedVersion),
      },
    ];
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
