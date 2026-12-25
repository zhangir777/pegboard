/** The library's rules. No DOM and no page state, so the bridge can use them too. */
import { JOBS, LIMITS, LOAN_OFFSETS, OPEN_WEEKDAYS, TOOLS } from "./data.js";

const DAY = 86400000;
const LABEL = new Intl.DateTimeFormat("en-GB", {
  weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
});

export const Rules = {
  tool: (id) => TOOLS.find((tool) => tool.id === id),
  job: (id) => JOBS.find((job) => job.id === id),
  toolIds: () => TOOLS.map((tool) => tool.id),
  jobIds: () => JOBS.map((job) => job.id),

  addDays(iso, days) {
    return new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);
  },

  daysBetween(start, end) {
    return Math.round((Date.parse(end) - Date.parse(start)) / DAY);
  },

  /** "Tue 29 Dec" */
  label(iso) {
    return LABEL.format(new Date(iso)).replace(",", "");
  },

  isDate(iso) {
    return /^\d{4}-\d{2}-\d{2}$/.test(iso ?? "")
      && !Number.isNaN(Date.parse(iso))
      && new Date(iso).toISOString().slice(0, 10) === iso;
  },

  isOpen(iso) {
    return OPEN_WEEKDAYS.includes(new Date(iso).getUTCDay());
  },

  nextOpenDay(iso) {
    let day = iso;
    while (!Rules.isOpen(day)) day = Rules.addDays(day, 1);
    return day;
  },

  /** The dates the page starts with: the next open day, for about three days. */
  defaultDates(today) {
    const start = Rules.nextOpenDay(today);
    return { start, end: Rules.nextOpenDay(Rules.addDays(start, 3)) };
  },

  loans(today) {
    return LOAN_OFFSETS.map(({ tool, from, to }) => ({
      tool,
      start: Rules.addDays(today, from),
      end: Rules.nextOpenDay(Rules.addDays(today, to)),
    }));
  },

  /** The loan that keeps a tool off the wall on these dates, or undefined. */
  loanDuring(loans, tool, start, end) {
    return loans
      .filter((loan) => loan.tool === tool && loan.start <= end && loan.end >= start)
      .sort((a, b) => b.end.localeCompare(a.end))[0];
  },

  /** Why the desk cannot lend on these dates, as { field, reason }, or null. */
  datesProblem(today, start, end) {
    if (!Rules.isDate(start)) return { field: "start", reason: "Choose a pickup day." };
    if (!Rules.isDate(end)) return { field: "end", reason: "Choose a return day." };
    if (start < today) return { field: "start", reason: "The pickup day has passed." };
    if (Rules.daysBetween(today, start) > LIMITS.aheadDays) {
      return { field: "start", reason: `You can book up to ${LIMITS.aheadDays} days ahead.` };
    }
    for (const [field, day] of [["start", start], ["end", end]]) {
      if (!Rules.isOpen(day)) {
        const next = Rules.label(Rules.nextOpenDay(day));
        return { field, reason: `The desk is closed on ${Rules.label(day)}. The next open day is ${next}.` };
      }
    }
    if (end <= start) return { field: "end", reason: "The return day must come after the pickup day." };
    if (Rules.daysBetween(start, end) > LIMITS.days) {
      return { field: "end", reason: `A loan lasts ${LIMITS.days} days at most.` };
    }
    return null;
  },

  /** The first dates when every given tool is on the wall, soonest first. */
  findDates(today, loans, tools, days, count = 3) {
    const found = [];
    for (let ahead = 0; ahead <= LIMITS.aheadDays && found.length < count; ahead += 1) {
      const start = Rules.addDays(today, ahead);
      const end = Rules.nextOpenDay(Rules.addDays(start, days));
      if (Rules.datesProblem(today, start, end)) continue;
      if (tools.some((tool) => Rules.loanDuring(loans, tool, start, end))) continue;
      found.push({ start, end, label: `${Rules.label(start)} to ${Rules.label(end)}` });
    }
    return found;
  },

  /** What the wall shows for these dates. */
  wall(loans, start, end) {
    return TOOLS.map(({ id, name, deposit, use, safety }) => {
      const loan = Rules.loanDuring(loans, id, start, end);
      return {
        id, name, use, deposit,
        safetyNote: Boolean(safety),
        onWall: !loan,
        ...(loan && { backOn: Rules.label(loan.end) }),
      };
    });
  },

  /** A job guide, with what is on the wall for these dates and what can stand in. */
  guide(loans, jobId, start, end) {
    const job = Rules.job(jobId);
    const free = (id) => !Rules.loanDuring(loans, id, start, end);
    return {
      job: job.id,
      name: job.name,
      tools: job.tools.map((id) => {
        const swap = job.swap?.[id];
        return {
          id,
          name: Rules.tool(id).name,
          onWall: free(id),
          ...(!free(id) && swap && free(swap.tool) && {
            useInstead: { id: swap.tool, name: Rules.tool(swap.tool).name, how: swap.how },
          }),
        };
      }),
      buy: job.buy,
      steps: job.steps,
      ...(job.warning && { warning: job.warning }),
    };
  },
};
