/** The page: its state, the operations the buttons and the assistant share, and drawing. */
import { Clock } from "./clock.js";
import { JOBS, LIMITS, TOOLS } from "./data.js";
import { Rules } from "./rules.js";

const refuse = (field, reason) => ({ ok: false, field, reason });
const byId = (id) => document.querySelector(`#${id}`);
const names = (ids) => ids.map((id) => Rules.tool(id).name);
const range = ({ start, end }) => `${Rules.label(start)} to ${Rules.label(end)}`;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

class Page {
  constructor() {
    this.today = Clock.today();
    this.loans = Rules.loans(this.today);
    this.dates = Rules.defaultDates(this.today);
    this.tray = [];
    this.safetyRead = new Set();
    this.reservation = null;
    this.job = "";
    this.version = 1;
    this.nodes = this.findNodes();
    this.listen();
    this.draw();
  }

  // ---- Operations. Each one returns { ok: false, field, reason } and changes nothing
  // when the library's rules refuse it.

  /** Everything the page shows, as copies. */
  getWall() {
    return {
      today: `${Rules.label(this.today)} (${this.today})`,
      openDays: "Tuesday to Saturday",
      limits: { ...LIMITS },
      dates: { ...this.dates },
      tools: Rules.wall(this.loans, this.dates.start, this.dates.end),
      tray: this.getTray(),
      version: this.version,
    };
  }

  getTray() {
    return {
      tools: [...this.tray],
      deposit: this.deposit(),
      outOnTheseDates: this.trayConflicts(),
      safetyNotesToRead: this.unreadNotes(),
      latestReservation: this.reservation && structuredClone(this.reservation),
    };
  }

  getGuide(job) {
    return Rules.guide(this.loans, job, this.dates.start, this.dates.end);
  }

  findDates(tools, days = 3) {
    const dates = Rules.findDates(this.today, this.loans, tools, days);
    if (dates.length) return { ok: true, dates };
    return refuse("tools", `These tools are not all free together in the next ${LIMITS.aheadDays} days.`);
  }

  setDates(start, end) {
    const problem = Rules.datesProblem(this.today, start, end);
    if (problem) return { ok: false, ...problem };
    this.dates = { start, end };
    this.changed();
    return { ok: true, dates: { ...this.dates }, tray: this.getTray(), version: this.version };
  }

  addToTray(tools) {
    const wanted = [...new Set(tools)];
    const already = wanted.filter((id) => this.tray.includes(id));
    if (already.length) return refuse("tools", `Already in the tray: ${names(already).join(", ")}.`);
    const out = this.loanOn(wanted);
    if (out) return refuse("tools", `${Rules.tool(out.tool).name} is out. It comes back on ${Rules.label(out.end)}.`);
    if (this.tray.length + wanted.length > LIMITS.tools) {
      return refuse("tools", `A loan is ${LIMITS.tools} tools at most. Your tray has ${this.tray.length}.`);
    }
    this.tray.push(...wanted);
    this.changed();
    return { ok: true, tray: this.getTray(), version: this.version };
  }

  removeFromTray(tool) {
    if (!this.tray.includes(tool)) return refuse("tool", `${Rules.tool(tool).name} is not in the tray.`);
    this.tray = this.tray.filter((id) => id !== tool);
    this.safetyRead.delete(tool);
    this.changed();
    return { ok: true, tray: this.getTray(), version: this.version };
  }

  /** The one check behind the button and the assistant's reservation. Changes nothing. */
  checkReservation(expectedVersion = this.version) {
    if (expectedVersion !== this.version) {
      return refuse("expectedVersion", "The tray or the dates changed. Read them again before you reserve.");
    }
    if (!this.tray.length) return refuse("tools", "The tray is empty. Take a tool off the wall first.");
    const out = this.loanOn(this.tray);
    if (out) {
      return refuse("tools", `${Rules.tool(out.tool).name} is out on these dates. It comes back on ${Rules.label(out.end)}.`);
    }
    const problem = Rules.datesProblem(this.today, this.dates.start, this.dates.end);
    if (problem) return { ok: false, ...problem };
    if (this.unreadNotes().length) {
      return refuse(
        "safety_note_unread",
        `Read the safety note for ${names(this.unreadNotes()).join(" and ")} and tick the box under your tray. Only you can tick it.`,
      );
    }
    return {
      ok: true,
      tools: names(this.tray),
      ...this.dates,
      dates: range(this.dates),
      deposit: this.deposit(),
    };
  }

  reserveTray(expectedVersion) {
    const check = this.checkReservation(expectedVersion);
    if (!check.ok) return check;
    const { start, end } = this.dates;
    this.reservation = {
      code: `PB-${String(1000 + Math.floor(Math.random() * 9000))}`,
      tools: check.tools, start, end, dates: check.dates, deposit: check.deposit,
    };
    for (const tool of this.tray) this.loans.push({ tool, start, end });
    this.tray = [];
    this.safetyRead.clear();
    this.changed();
    return { ok: true, reservation: structuredClone(this.reservation), version: this.version };
  }

  // ---- Helpers

  deposit() {
    return this.tray.reduce((sum, id) => sum + Rules.tool(id).deposit, 0);
  }

  loanOn(tools) {
    return tools
      .map((id) => Rules.loanDuring(this.loans, id, this.dates.start, this.dates.end))
      .find(Boolean);
  }

  trayConflicts() {
    return this.tray.filter((id) => this.loanOn([id]));
  }

  unreadNotes() {
    return this.tray.filter((id) => Rules.tool(id).safety && !this.safetyRead.has(id));
  }

  /** After every change, whoever made it: a message about the old state would mislead. */
  changed() {
    this.version += 1;
    for (const place of ["wall", "tray", "dates"]) this.nodes[`${place}-message`].textContent = "";
    this.nodes["wall-fix"].hidden = true;
    this.draw();
  }

  // ---- What a person does on the page

  findNodes() {
    const ids = [
      "pickup", "return", "dates-message", "job", "guide", "guide-title", "guide-warning",
      "guide-tools", "guide-buy", "guide-steps", "guide-add", "wall-message", "wall-fix",
      "tray-empty", "tray-list", "safety", "safety-list", "safety-read", "tray-dates",
      "tray-deposit", "tray-form", "tray-message", "slip", "slip-code", "slip-tools",
      "slip-dates", "slip-deposit",
    ];
    const nodes = Object.fromEntries(ids.map((id) => [id, byId(id)]));
    nodes.hooks = TOOLS.map(({ id }) => ({ id, button: byId(`hook-${id}`), tag: byId(`tag-${id}`) }));
    return nodes;
  }

  listen() {
    const { nodes } = this;
    nodes.pickup.addEventListener("change", () => this.pickDates("pickup"));
    nodes.return.addEventListener("change", () => this.pickDates("return"));
    nodes.job.addEventListener("change", () => {
      this.job = nodes.job.value;
      this.draw();
    });
    nodes["guide-add"].addEventListener("click", () => this.addGuideTools());
    nodes["wall-fix"].addEventListener("click", () => {
      const { start, end } = this.offer;
      this.say("wall", this.setDates(start, end), `Dates changed to ${range(this.dates)}.`);
    });
    nodes["safety-read"].addEventListener("change", () => {
      const read = nodes["safety-read"].checked;
      this.safetyRead = new Set(read ? this.tray.filter((id) => Rules.tool(id).safety) : []);
      this.changed();
    });
    nodes["tray-form"].addEventListener("submit", (event) => {
      event.preventDefault();
      const result = this.reserveTray(this.version);
      this.say("tray", result, result.ok ? `Reserved. Your code is ${result.reservation.code}.` : "");
    });
    for (const { id, button } of nodes.hooks) button.addEventListener("click", () => this.clickTool(id));
  }

  pickDates(changedField) {
    const start = this.nodes.pickup.value;
    let end = this.nodes.return.value;
    // A new pickup day moves the return day along when the old one no longer fits.
    if (changedField === "pickup" && Rules.isDate(start) && Rules.datesProblem(this.today, start, end)?.field === "end") {
      end = Rules.nextOpenDay(Rules.addDays(start, 3));
    }
    const result = this.setDates(start, end);
    this.nodes["dates-message"].textContent = result.ok ? "" : result.reason;
  }

  clickTool(id) {
    if (this.tray.includes(id)) {
      this.say("wall", this.removeFromTray(id), `${Rules.tool(id).name} is back on the wall.`);
      return;
    }
    const result = this.addToTray([id]);
    this.say("wall", result, `${Rules.tool(id).name} is in your tray.`);
    if (!result.ok && this.loanOn([id])) this.offerDates([...this.tray, id]);
  }

  addGuideTools() {
    const wanted = this.getGuide(this.job).tools
      .map((tool) => (tool.onWall ? tool.id : tool.useInstead?.id))
      .filter((id) => id && !this.tray.includes(id));
    this.say("wall", this.addToTray(wanted), `In your tray: ${names(wanted).join(", ")}.`);
  }

  offerDates(tools) {
    const found = this.findDates(tools, Rules.daysBetween(this.dates.start, this.dates.end));
    if (!found.ok) return;
    [this.offer] = found.dates;
    this.nodes["wall-fix"].textContent = `Change dates to ${this.offer.label}`;
    this.nodes["wall-fix"].hidden = false;
  }

  say(place, result, done) {
    this.nodes["wall-fix"].hidden = true;
    this.nodes[`${place}-message`].textContent = result.ok ? done : result.reason;
  }

  // ---- Drawing

  draw() {
    this.drawWall();
    this.drawGuide();
    this.drawTray();
    this.drawSlip();
  }

  drawWall() {
    const { nodes, dates } = this;
    nodes.pickup.value = dates.start;
    nodes.return.value = dates.end;
    nodes.pickup.setAttribute("min", this.today);
    nodes.return.setAttribute("min", Rules.addDays(dates.start, 1));
    const wanted = this.job ? this.getGuide(this.job).tools.flatMap((t) => [t.id, t.useInstead?.id]) : null;
    for (const { id, button, tag } of nodes.hooks) {
      const loan = this.loanOn([id]);
      const mine = this.tray.includes(id);
      const state = loan ? "out" : mine ? "mine" : "on";
      button.className = `hook ${state}${wanted && !wanted.includes(id) ? " aside" : ""}`;
      button.setAttribute("aria-pressed", String(mine));
      tag.textContent = loan ? `back ${Rules.label(loan.end)}` : mine ? "in your tray" : "";
      tag.hidden = !loan && !mine;
    }
  }

  drawGuide() {
    const { nodes } = this;
    nodes.job.value = this.job;
    nodes.guide.hidden = !this.job;
    if (!this.job) return;
    const guide = this.getGuide(this.job);
    nodes["guide-title"].textContent = guide.name;
    nodes["guide-warning"].hidden = !guide.warning;
    nodes["guide-warning"].textContent = guide.warning ?? "";
    nodes["guide-tools"].replaceChildren(...guide.tools.map((tool) => {
      let text = tool.name;
      if (tool.useInstead) text = `${tool.name} is out. Use the ${tool.useInstead.name.toLowerCase()}: ${tool.useInstead.how}`;
      else if (!tool.onWall) text = `${tool.name} is out on these dates.`;
      return element("li", tool.onWall ? "" : "missing", text);
    }));
    nodes["guide-buy"].textContent = guide.buy;
    nodes["guide-steps"].replaceChildren(...guide.steps.map((step) => element("li", "", step)));
    const missing = guide.tools.some((tool) => !tool.onWall && !tool.useInstead);
    const ready = guide.tools.every((tool) => this.tray.includes(tool.onWall ? tool.id : tool.useInstead?.id));
    nodes["guide-add"].hidden = missing || ready;
  }

  drawTray() {
    const { nodes, tray } = this;
    nodes["tray-empty"].hidden = tray.length > 0;
    nodes["tray-list"].replaceChildren(...tray.map((id) => this.trayRow(id)));
    const careful = tray.filter((id) => Rules.tool(id).safety);
    nodes.safety.hidden = !careful.length;
    nodes["safety-list"].replaceChildren(...careful.map((id) => {
      const row = element("li");
      row.append(element("strong", "", `${Rules.tool(id).name}: `), Rules.tool(id).safety);
      return row;
    }));
    nodes["safety-read"].checked = careful.length > 0 && !this.unreadNotes().length;
    nodes["tray-dates"].textContent = range(this.dates);
    nodes["tray-deposit"].textContent = `$${this.deposit()}`;
  }

  trayRow(id) {
    const { name, use, deposit } = Rules.tool(id);
    const row = element("li");
    const words = element("div");
    words.append(element("strong", "", name), element("span", "", this.loanOn([id]) ? "Out on these dates" : use));
    const remove = element("button", "quiet", "Hang it back");
    remove.type = "button";
    remove.setAttribute("aria-label", `Hang the ${name.toLowerCase()} back`);
    remove.addEventListener("click", () => this.say("tray", this.removeFromTray(id), `${name} is back on the wall.`));
    row.append(words, element("span", "money", `$${deposit}`), remove);
    return row;
  }

  drawSlip() {
    const { nodes, reservation } = this;
    nodes.slip.hidden = !reservation;
    if (!reservation) return;
    nodes["slip-code"].textContent = reservation.code;
    nodes["slip-tools"].textContent = reservation.tools.join(", ");
    nodes["slip-dates"].textContent = reservation.dates;
    nodes["slip-deposit"].textContent = `$${reservation.deposit}, paid at the desk and returned with the tools`;
  }
}

/** The page object the assistant's actions and site.js use. */
export class App {
  static page = new Page();

  static jobs = JOBS;
}
