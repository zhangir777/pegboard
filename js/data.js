/** The library's tools, job guides and loans. All of it is made up for this demo. */

export const LIMITS = { tools: 3, days: 7, aheadDays: 30 };

/** Days of the week the desk is open: Tuesday to Saturday (0 is Sunday). */
export const OPEN_WEEKDAYS = [2, 3, 4, 5, 6];

/** `safety` marks a tool that can hurt you: a person must read the note first. */
export const TOOLS = [
  { id: "hammer", name: "Claw hammer", deposit: 10, use: "Drives and pulls nails." },
  {
    id: "drill", name: "Cordless drill", deposit: 40, use: "Drills holes and drives screws. Two batteries and a bit set.",
    safety: "Wear eye protection. Check the wall for pipes and cables before you drill.",
  },
  { id: "level", name: "Spirit level", deposit: 10, use: "Shows when a line is level or plumb. 60 cm." },
  { id: "wrench", name: "Adjustable wrench", deposit: 10, use: "Turns nuts up to 30 mm wide." },
  { id: "pliers", name: "Slip-joint pliers", deposit: 10, use: "Grips pipes, nuts and wire." },
  {
    id: "handsaw", name: "Hand saw", deposit: 15, use: "Cuts boards and laths by hand.",
    safety: "Clamp the board. Keep your free hand away from the line of the cut.",
  },
  { id: "tape", name: "Tape measure", deposit: 5, use: "Measures up to 5 m." },
  { id: "screwdrivers", name: "Screwdriver set", deposit: 10, use: "Three drivers: large slotted, medium cross, small cross." },
  {
    id: "jigsaw", name: "Jigsaw", deposit: 40, use: "Cuts curves and straight lines in wood up to 6 cm thick.",
    safety: "Wear eye and ear protection. Unplug it before you change the blade.",
  },
  {
    id: "sander", name: "Palm sander", deposit: 30, use: "Smooths wood and filled walls. Comes with a dust bag.",
    safety: "Wear a dust mask and open a window. Never sand paint that may contain lead.",
  },
  {
    id: "heatgun", name: "Heat gun", deposit: 30, use: "Softens old paint and vinyl.",
    safety: "The nozzle stays hot after you switch it off. Keep it away from paper, curtains and gas pipes.",
  },
  { id: "studfinder", name: "Stud finder", deposit: 15, use: "Finds the wooden studs behind drywall." },
  { id: "knife", name: "Filling knife", deposit: 5, use: "Spreads filler and scrapes soft paint." },
  { id: "caulkgun", name: "Sealant gun", deposit: 5, use: "Pushes sealant out of a standard cartridge." },
];

/** `swap` names another tool that does the job when the first one is out, and how. */
export const JOBS = [
  {
    id: "shelf", name: "Hang a shelf", tools: ["drill", "level", "studfinder"],
    buy: "Screws, and wall plugs if you miss a stud",
    steps: [
      "Find two studs and mark their centres.",
      "Hold the bracket up, level it and mark the holes.",
      "Drill pilot holes narrower than the screws, then drive the screws into the studs.",
    ],
  },
  {
    id: "tap", name: "Fix a dripping tap", tools: ["wrench", "screwdrivers"],
    buy: "A washer or cartridge that matches the old one",
    swap: { wrench: { tool: "pliers", how: "Wrap the nut in a cloth so the jaws do not scratch it." } },
    steps: [
      "Turn the water off and open the tap until it runs dry.",
      "Take the handle off and undo the nut under it.",
      "Fit the new washer or cartridge, then put the tap back together.",
    ],
  },
  {
    id: "drywall", name: "Patch a hole in drywall", tools: ["knife", "sander"],
    buy: "Mesh tape, filler and touch-up paint",
    steps: [
      "Cover the hole with mesh tape.",
      "Spread a thin coat of filler past the edges and let it dry. Add a second coat.",
      "Sand it flush, wipe off the dust and paint.",
    ],
  },
  {
    id: "bath", name: "Reseal a bath", tools: ["caulkgun", "knife"],
    buy: "Bathroom sealant and masking tape",
    steps: [
      "Scrape out the old sealant and dry the gap.",
      "Tape both sides, fill the bath with water and run one steady bead.",
      "Smooth it, pull the tape off while it is wet and let it cure before you drain the bath.",
    ],
  },
  {
    id: "board", name: "Cut a board to length", tools: ["handsaw", "tape"],
    buy: "Nothing",
    swap: { handsaw: { tool: "jigsaw", how: "Clamp a straight piece of wood next to the line as a guide." } },
    steps: [
      "Measure twice and draw the line all the way across.",
      "Clamp the board with the line just past the edge of the bench.",
      "Cut on the waste side of the line and hold the end as it comes off.",
    ],
  },
  {
    id: "paint", name: "Strip old paint", tools: ["heatgun", "knife"],
    buy: "A lead test kit",
    warning: "Test for lead first. If the paint contains lead, do not heat it, sand it or scrape it dry: ask a professional.",
    steps: [
      "Hold the gun a few centimetres away and keep it moving until the paint bubbles.",
      "Scrape the soft paint off along the grain.",
      "Let the wood cool before you finish it.",
    ],
  },
];

/**
 * Loans by other neighbours, as days from today, so the wall always looks alive.
 * The rules move the last day to the next day the desk is open.
 */
export const LOAN_OFFSETS = [
  { tool: "drill", from: -3, to: 1 },
  { tool: "sander", from: -1, to: 4 },
  { tool: "handsaw", from: -2, to: 2 },
  { tool: "wrench", from: -1, to: 3 },
  { tool: "level", from: 7, to: 10 },
  { tool: "heatgun", from: 8, to: 12 },
  { tool: "drill", from: 11, to: 14 },
  { tool: "studfinder", from: 13, to: 17 },
  { tool: "jigsaw", from: 15, to: 18 },
];
