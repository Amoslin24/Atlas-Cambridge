// Atlas Essence R11.1. Keep interpolation unrounded until display.
const make = (id, label, max, anchors = [], step = 1) => ({ id, label, max, anchors, step });
const parts = (prefix, max, nums = max.map((_, i) => i + 1), steps = []) =>
  max.map((m, i) => make(prefix + nums[i], `Part ${nums[i]}`, m, [], steps[i] || 1));
const skill = (id, label, fields, anchors = [], shield = null) => ({
  id,
  label,
  fields,
  anchors,
  shield,
  max: fields.reduce((a, f) => a + f.max, 0),
});
const W = (n) => parts("W", [n, n]);
const y = (r, l, rt, lt) => [
  skill("R", "Reading & Writing", parts("R", r), [], rt),
  skill("L", "Listening", parts("L", l), [], lt),
  skill("S", "Speaking", [make("S", "Raw score", null, [], 0.5)]),
];
const RULES = {
  Starters: y([5, 5, 5, 5, 5], [5, 5, 5, 5], [0, 13, 16, 19, 21], [0, 11, 13, 16, 18]),
  Movers: y([5, 6, 6, 5, 7, 10], [5, 5, 5, 5, 5], [0, 18, 24, 29, 33], [0, 11, 14, 18, 21]),
  Flyers: y([10, 5, 6, 10, 7, 5, 5], [5, 5, 5, 5, 5], [0, 24, 30, 36, 42], [0, 14, 17, 20, 23]),
  KET: [
    skill("R", "Reading", parts("R", [6, 7, 5, 6, 6]), [
      [7, 82],
      [13, 100],
      [20, 120],
      [28, 140],
    ]),
    skill("W", "Writing", W(15), [
      [8, 82],
      [12, 100],
      [18, 120],
      [26, 140],
    ]),
    skill("L", "Listening", parts("L", [5, 5, 5, 5, 5]), [
      [6, 82],
      [11, 100],
      [17, 120],
      [23, 140],
    ]),
    skill(
      "S",
      "Speaking",
      [make("S", "Weighted total", 45, [], 0.5)],
      [
        [10, 82],
        [18, 100],
        [27, 120],
        [41, 140],
      ],
    ),
  ],
  PET: [
    skill("R", "Reading", parts("R", [5, 5, 5, 5, 6, 6]), [
      [5, 102],
      [13, 120],
      [23, 140],
      [29, 160],
    ]),
    skill("W", "Writing", W(20), [
      [10, 102],
      [16, 120],
      [24, 140],
      [34, 160],
    ]),
    skill("L", "Listening", parts("L", [7, 6, 6, 6]), [
      [5, 102],
      [11, 120],
      [18, 140],
      [23, 160],
    ]),
    skill(
      "S",
      "Speaking",
      [make("S", "Weighted total", 30, [], 0.5)],
      [
        [7, 102],
        [12, 120],
        [18, 140],
        [27, 160],
      ],
    ),
  ],
  FCE: [
    skill("R", "Reading", parts("R", [8, 12, 12, 10], [1, 5, 6, 7], [1, 2, 2, 1]), [
      [10, 122],
      [16, 140],
      [24, 160],
      [37, 180],
    ]),
    skill("U", "Use of English", parts("U", [8, 8, 12], [2, 3, 4]), [
      [7, 122],
      [11, 140],
      [18, 160],
      [24, 180],
    ]),
    skill("W", "Writing", W(20), [
      [10, 122],
      [16, 140],
      [24, 160],
      [34, 180],
    ]),
    skill("L", "Listening", parts("L", [8, 10, 5, 7]), [
      [8, 122],
      [12, 140],
      [18, 160],
      [27, 180],
    ]),
    skill(
      "S",
      "Speaking",
      [make("S", "Weighted total", 60, [], 1)],
      [
        [14, 122],
        [24, 140],
        [36, 160],
        [54, 180],
      ],
    ),
  ],
};
const partLabel = (level, f) =>
  level === "KET" && f.id === "W1" ? "Part 6" : level === "KET" && f.id === "W2" ? "Part 7" : f.label;
const YLE = (l) => ["Starters", "Movers", "Flyers"].includes(l);
const bounds = { KET: [80, 150], PET: [102, 170], FCE: [122, 190] };
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const round = (n) => (n == null ? null : Math.round(n * 10) / 10);
function fields(exam) {
  return RULES[exam.level].flatMap((s) =>
    exam.kind === "official"
      ? [
          {
            id: s.id,
            label: s.label,
            skill: s.id,
            min: YLE(exam.level) ? 1 : bounds[exam.level][0],
            max: YLE(exam.level) ? 5 : bounds[exam.level][1],
            step: 1,
            questions: null,
          },
        ]
      : s.fields
          .map((f) => ({
            ...f,
            skill: s.id,
            min: 0,
            max: f.max === null ? exam.speakingMax || null : f.max,
            partLabel: partLabel(exam.level, f),
            label: s.label + " · " + partLabel(exam.level, f),
          }))
          .filter((f) => f.max !== null),
  );
}
function valid(f, v) {
  return (
    v === null ||
    v === undefined ||
    (typeof v === "number" &&
      Number.isFinite(v) &&
      v >= f.min &&
      v <= f.max &&
      Math.abs(v / f.step - Math.round(v / f.step)) < 1e-7)
  );
}
function estimate(raw, a) {
  if (!a.length || raw < a[0][0] || raw > a.at(-1)[0]) return null;
  for (let i = 1; i < a.length; i++) {
    let [x, y] = a[i - 1],
      [xx, yy] = a[i];
    if (raw <= xx) return y + ((raw - x) * (yy - y)) / (xx - x);
  }
  return null;
}

// Classroom estimate only. Default thresholds round the 3-component mean to
// the nearest whole shield with a minimum of one for a completed assessment.
export const speechBands = (e) => e.speechBands ?? [4.5, 7.5, 10.5, 13.5];
export const speechEnabled = (e) => YLE(e.level) && e.kind === "practice";
export function validBands(a) {
  return (
    Array.isArray(a) &&
    a.length === 4 &&
    a.every(
      (v, i) => Number.isFinite(v) && v > 0 && v <= 15 && Number.isInteger(2 * v) && (!i || v > a[i - 1]),
    )
  );
}
export function spoken(e, n) {
  return speechEnabled(e) && valid({ min: 0, max: 15, step: 0.5 }, n) && n != null && e.speakingMax === 15
    ? 1 + speechBands(e).filter((min) => n >= min).length
    : null;
}
function yleEstimate(exam, skill, raw, max) {
  if (skill.id === "S") return spoken(exam, raw);
  return skill.shield && skill.max === max && Number.isInteger(raw)
    ? skill.shield.filter((t) => raw >= t).length
    : null;
}
function calculate(exam, result) {
  const fs = fields(exam);
  if (!result || result.absent)
    return { skills: [], overall: null, complete: false, status: result?.absent ? "Absent" : "Not entered" };
  const vals = result.scores || {};
  const errors = Object.entries(vals).filter(([k, v]) => !fs.some((f) => f.id === k && valid(f, v)));
  if (errors.length) throw Error("Invalid score: " + errors[0][0]);
  const skills = RULES[exam.level].map((s) => {
    let f = fs.filter((f) => f.skill === s.id);
    let complete = f.length > 0 && f.every((x) => typeof vals[x.id] === "number");
    let raw = complete ? f.reduce((n, x) => n + vals[x.id], 0) : null,
      max = f.reduce((n, x) => n + x.max, 0);
    let value = raw,
      unit = exam.kind === "official" ? (YLE(exam.level) ? "shields" : "Scale") : "%";
    if (exam.kind !== "official") value = complete ? (raw / max) * 100 : null;
    let est =
      complete && exam.kind === "practice"
        ? YLE(exam.level)
          ? yleEstimate(exam, s, raw, max)
          : estimate(raw, s.anchors)
        : null;
    // Never extrapolate numeric scores past the published reference points.
    const limit =
      complete && exam.kind === "practice" && s.anchors.length && est == null
        ? raw < s.anchors[0][0]
          ? "低于 " + s.anchors[0][1]
          : "高于 " + s.anchors.at(-1)[1]
        : null;
    return { id: s.id, label: s.label, raw, max, value, unit, est, limit, complete };
  });
  let complete = skills.every((s) => s.complete);
  let overall = null;
  if (complete) {
    if (exam.kind === "official")
      overall = YLE(exam.level)
        ? skills.reduce((n, s) => n + s.value, 0)
        : Math.round(avg(skills.map((s) => s.value)));
    else overall = round(avg(skills.map((s) => s.value)));
  }
  return {
    skills,
    overall,
    complete,
    status: complete
      ? "Complete"
      : Object.values(vals).some((v) => typeof v === "number")
        ? "Partial"
        : "Not entered",
    estimatedOverall:
      complete && skills.every((s) => s.est !== null)
        ? YLE(exam.level)
          ? skills.reduce((n, s) => n + s.est, 0)
          : Math.round(avg(skills.map((s) => s.est)))
        : null,
  };
}
function comparable(a, b) {
  return (
    !!a &&
    !!b &&
    a.level === b.level &&
    a.kind === b.kind &&
    a.standard === b.standard &&
    JSON.stringify(fields(a)) === JSON.stringify(fields(b))
  );
}

export { RULES, YLE, fields, valid, avg, round, calculate, comparable };
