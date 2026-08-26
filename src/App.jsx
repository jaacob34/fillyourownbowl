import { useState, useEffect, useRef } from "react";
import { Analytics } from "@vercel/analytics/react";

/* ============================================================
   FILL YOUR PLATE — the simple tracker
   Track two things: carb scoops and fat picks.
   Protein is a daily floor. Everything else is free.
   Storage: localStorage. Drop into src/App.jsx of a Vite React app.
   ============================================================ */

const BG = "#F5F7F3";
const ACC = "#5F7566";
const ACC_DARK = "#4C5F53";
const INK = "#2E332F";
const SOFT = "#8E9B92";
const HAIR = "#DCE4DD";
const CARD = "#FBFCFA";

// Same brackets as the guide. carbs/fats are the tracked dials;
// palms is the protein floor (a target to hit, not a cap).
const CLASSES = [
  { label: "Under 130 lb", palms: 5, carbs: [2, 3, 6, 8], fats: [2, 2, 3, 4] },
  { label: "130–170 lb", palms: 6, carbs: [2, 4, 7, 9], fats: [2, 2, 4, 5] },
  { label: "170–200 lb", palms: 7, carbs: [3, 5, 9, 11], fats: [3, 4, 5, 6] },
  { label: "200–230 lb", palms: 8, carbs: [4, 6, 10, 12], fats: [3, 4, 6, 7] },
  { label: "Over 230 lb", palms: 9, carbs: [4, 6, 10, 12], fats: [3, 5, 7, 8] },
];
const PHASES = ["Aggressive Cut", "Slow Cut", "Maintenance", "Lean Bulk"];
const FREE_MEALS = [1, 2, 3, 3];
const CAL_PER = { carb: 100, fat: 110 };
// Grams of the macro that equal one portion (4 cal/g carbs, 9 cal/g fat).
const GRAMS_PER = { carb: 25, fat: 12 };

const FOODS = {
  carb: {
    "Any of these = 1 scoop": [
      "Rice, any kind — ½ cup cooked",
      "Potato · sweet potato — ½ fist",
      "Pasta — ½ cup cooked",
      "Oats — ½ cup cooked",
      "Beans · lentils — ½ cup",
      "Quinoa — ½ cup cooked",
      "Bread — 1 slice",
      "Corn tortillas — 2 small",
      "Corn — 1 small ear",
      "Milk (skim–2%) — 1 cup",
      "Dried fruit — 2 tbsp",
      "Juice · smoothie — 1 cup",
    ],
  },
  fat: {
    "Any of these = 1 pick": [
      "1 tbsp oil",
      "1 tbsp butter or ghee",
      "½ avocado",
      "2 whole eggs",
      "1 oz any cheese",
      "20 almonds",
      "10 walnut halves",
      "30 pistachios",
      "12 cashews",
      "1 tbsp nut butter",
      "1 tbsp tahini",
      "2 tbsp chia seeds",
      "20 olives",
    ],
  },
  rich: {
    "Tap what you ate": [
      "Salmon · arctic char",
      "Trout · mackerel",
      "Sardines · herring",
      "Steak — sirloin, flank, strip",
      "85–90% lean ground beef",
      "Chicken thighs (skinless)",
      "Pork chops",
      "Lamb (lean cuts)",
      "3 whole eggs",
      "Full-fat Greek yogurt (¾ cup)",
      "4% cottage cheese · ricotta",
      "Tempeh",
    ],
  },
};

const FREE_FOODS = {
  "Protein — hit your floor, no ceiling": [
    "Chicken · turkey breast", "Lean beef · pork tenderloin", "All fish & shellfish",
    "Egg whites", "0–2% yogurt · cottage cheese", "Protein powder", "Tofu · tempeh · seitan",
  ],
  "Vegetables — genuinely unlimited": [
    "Every vegetable on earth", "Salad greens · broccoli · peppers", "Zucchini · cauliflower · mushrooms",
    "Shirataki noodles · zoodles", "Broth · pickles · kimchi",
  ],
  "Whole fruit — free, any kind": [
    "Apples · bananas · oranges", "Berries · grapes · cherries", "Melon · peaches · mango",
    "Most people land at 2–3 a day",
  ],
  "Enhancers — always free": [
    "All herbs & spices", "Hot sauce · mustard · salsa", "Vinegars · lemon · lime",
    "Soy sauce · zero-cal dressings",
  ],
};

const STORAGE_KEY = "fyb-tracker-v1"; // unchanged — existing users keep their data

const dstr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayStr = () => dstr(new Date());
const mondayStr = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dstr(d); };
const yesterdayStr = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dstr(d); };

const EMPTY = { carb: 0, fat: 0, proteinMet: false };

export default function Tracker() {
  const [state, setState] = useState(null);
  const [screen, setScreen] = useState("track");
  const [toast, setToast] = useState(null);
  const [sheet, setSheet] = useState(null); // "carb" | "fat" | "free"
  const [range, setRange] = useState("all"); // 30 | 90 | all
  const [weightDraft, setWeightDraft] = useState(null); // raw text while typing
  const [gramDraft, setGramDraft] = useState(""); // label grams in the sheet
  const [tourStep, setTourStep] = useState(null); // null = tour not running
  const timer = useRef(null);

  // Refs for the elements the spotlight highlights
  const refProtein = useRef(null);
  const refRich = useRef(null);
  const refCarb = useRef(null);
  const refCarbLabel = useRef(null);
  const refTrend = useRef(null);

  const [tourRect, setTourRect] = useState(null);
  const TOUR = [
    { ref: refProtein, title: "Your protein floor",
      body: "One tap at the end of the day. Did you hit your palms? Tick it. There's nothing to count up to — just don't go under." },
    { ref: refRich, title: "Salmon, steak, thighs, eggs",
      body: "These carry their fat with them. Tap the one you ate and it marks your protein floor and spends one fat pick, in one go." },
    { ref: refCarb, title: "The only two things you count",
      body: "Carb scoops and fat picks. Tap a circle when you eat one. Protein, vegetables and whole fruit aren't counted at all." },
    { ref: refCarbLabel, title: "Not sure what counts?",
      body: "Tap any category name to see the foods. Tap what you ate and it fills a circle for you — there's a grams box in there for packaged food too." },
    { ref: refTrend, title: "Where the adjusting happens",
      body: "Weigh in most mornings. After two weeks the app reads your trend and tells you plainly whether to change anything. Usually it's no." },
  ];

  // Measure the highlighted element whenever the step changes or the view moves.
  useEffect(() => {
    if (tourStep == null) { setTourRect(null); return; }
    const el = TOUR[tourStep]?.ref.current;
    if (!el) { setTourRect(null); return; }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const measure = () => {
      const r = el.getBoundingClientRect();
      setTourRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    const t = setTimeout(measure, 380); // let the smooth scroll settle
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [tourStep]);

  const endTour = () => {
    setTourStep(null);
    setState((s) => ({ ...s, tourSeen: true }));
  };
  const startTour = () => { setScreen("track"); setTimeout(() => setTourStep(0), 420); };

  useEffect(() => {
    let loaded = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) loaded = JSON.parse(raw);
    } catch (e) {
      console.error("Could not read saved data", e);
    }
    const DEFAULTS = {
      settings: null, date: todayStr(), tallies: { ...EMPTY },
      freeUsed: 0, weekStart: mondayStr(), streak: 0, lastComplete: null,
      history: {}, weights: {}, tourSeen: false,
    };
    const s = { ...DEFAULTS, ...(loaded || {}), tallies: { ...EMPTY, ...(loaded?.tallies || {}) } };
    if (!s.history) s.history = {};
    if (!s.weights) s.weights = {};

    if (s.date !== todayStr()) {
      if (s.tallies.carb > 0 || s.tallies.fat > 0 || s.tallies.proteinMet) {
        s.history[s.date] = {
          carb: s.tallies.carb, fat: s.tallies.fat, proteinMet: !!s.tallies.proteinMet,
          cals: s.tallies.carb * CAL_PER.carb + s.tallies.fat * CAL_PER.fat,
          complete: s.lastComplete === s.date,
        };
      }
      if (s.lastComplete !== yesterdayStr() && s.lastComplete !== todayStr()) s.streak = 0;
      s.date = todayStr();
      s.tallies = { ...EMPTY };
    }
    if (s.weekStart !== mondayStr()) { s.weekStart = mondayStr(); s.freeUsed = 0; }

    setState(s);
    if (!s.settings) setScreen("settings");
  }, []);

  useEffect(() => {
    if (!state) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { console.error("Could not save", e); }
  }, [state]);

  const say = (msg, undo) => {
    setToast({ msg, undo });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), undo ? 4000 : 2200);
  };

  if (!state) {
    return (
      <div style={{ minHeight: "100vh", background: BG, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ color: SOFT, fontFamily: "Georgia, serif", fontStyle: "italic" }}>Setting the table…</span>
      </div>
    );
  }

  const { settings } = state;
  const cl = settings ? CLASSES[settings.classIdx] : null;
  const targets = settings ? { carb: cl.carbs[settings.phaseIdx], fat: cl.fats[settings.phaseIdx] } : null;
  const proteinFloor = settings ? cl.palms : null;

  const dayDone = targets && state.tallies.proteinMet &&
    state.tallies.carb >= targets.carb && state.tallies.fat >= targets.fat;

  const markComplete = (next) => {
    const done = next.tallies.proteinMet && next.tallies.carb >= targets.carb && next.tallies.fat >= targets.fat;
    if (done && next.lastComplete !== todayStr()) {
      next.streak = next.lastComplete === yesterdayStr() ? next.streak + 1 : 1;
      next.lastComplete = todayStr();
    }
    return next;
  };

  // Functional updaters throughout: reading state.tallies from the render
  // closure drops taps when two land before a re-render.
  const setVal = (k, v) =>
    setState((s) => markComplete({ ...s, tallies: { ...s.tallies, [k]: Math.max(0, v) } }));

  const bump = (k) => {
    const before = { ...state.tallies };
    setState((s) => markComplete({ ...s, tallies: { ...s.tallies, [k]: s.tallies[k] + 1 } }));
    setSheet(null);
    say(`+1 ${k === "carb" ? "scoop" : "pick"}`, () => { setState((s) => ({ ...s, tallies: before })); setToast(null); });
  };

  const richPalm = () => {
    const before = { ...state.tallies };
    const fatWasFull = state.tallies.fat >= targets.fat;
    setState((s) => markComplete({ ...s, tallies: { ...s.tallies, fat: s.tallies.fat + 1, proteinMet: true } }));
    setSheet(null);
    say(
      fatWasFull ? "Protein met · that's over your fat picks" : "Rich protein: +1 pick, protein met",
      () => { setState((s) => ({ ...s, tallies: before })); setToast(null); }
    );
  };

  // Packaged food: label grams ÷ grams-per-portion, rounded to whole circles.
  const addFromGrams = (k, gramsText) => {
    const g = parseFloat(gramsText);
    if (!gramsText || isNaN(g) || g <= 0) return;
    const n = Math.max(1, Math.round(g / GRAMS_PER[k]));
    const before = { ...state.tallies };
    setState((s) => markComplete({ ...s, tallies: { ...s.tallies, [k]: s.tallies[k] + n } }));
    setSheet(null);
    setGramDraft("");
    const unit = k === "carb" ? (n === 1 ? "scoop" : "scoops") : n === 1 ? "pick" : "picks";
    say(`${g}g → +${n} ${unit}`, () => { setState((s) => ({ ...s, tallies: before })); setToast(null); });
  };

  const toggleProtein = () =>
    setState((s) => markComplete({ ...s, tallies: { ...s.tallies, proteinMet: !s.tallies.proteinMet } }));

  const useFree = () => {
    const allowed = FREE_MEALS[settings.phaseIdx];
    if (state.freeUsed >= allowed) { say("Free meals are spent this week"); return; }
    setState((s) => ({ ...s, freeUsed: s.freeUsed + 1 }));
    say("Free meal used — no tracking, enjoy it");
  };

  // The input holds raw text while typing — parsing every keystroke turns
  // "178." into 178 and swallows the decimal point.
  const commitWeight = (val) => {
    const n = parseFloat(val);
    setState((s) => {
      const w = { ...s.weights };
      if (!val || isNaN(n)) delete w[todayStr()]; else w[todayStr()] = n;
      return { ...s, weights: w };
    });
    setWeightDraft(null);
  };

  /* ---------------- SETTINGS ---------------- */
  if (screen === "settings") {
    const sel = settings || { classIdx: null, phaseIdx: null };
    const ready = sel.classIdx != null && sel.phaseIdx != null;
    return (
      <Shell>
        <Kicker>Set up</Kicker>
        <Title>Your Numbers</Title>
        <Sub>Pick once. Change any time.</Sub>
        <Rule />
        <SectionLabel>Weight class</SectionLabel>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 22 }}>
          {CLASSES.map((c, i) => (
            <Choice key={c.label} active={sel.classIdx === i}
              onClick={() => setState((s) => ({ ...s, settings: { ...(s.settings || { phaseIdx: null }), classIdx: i } }))}>
              {c.label}
            </Choice>
          ))}
        </div>
        <SectionLabel>Phase</SectionLabel>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
          {PHASES.map((p, i) => (
            <Choice key={p} active={sel.phaseIdx === i}
              onClick={() => setState((s) => ({ ...s, settings: { ...(s.settings || { classIdx: null }), phaseIdx: i } }))}>
              {p}
            </Choice>
          ))}
        </div>
        {ready && (
          <p style={{ color: SOFT, fontSize: 13, margin: "0 0 18px", fontStyle: "italic", fontFamily: "Georgia, serif" }}>
            {CLASSES[sel.classIdx].carbs[sel.phaseIdx]} scoops · {CLASSES[sel.classIdx].fats[sel.phaseIdx]} picks ·
            {" "}{CLASSES[sel.classIdx].palms} palms of protein · {FREE_MEALS[sel.phaseIdx]} free meal{FREE_MEALS[sel.phaseIdx] > 1 ? "s" : ""} a week
          </p>
        )}
        <button onClick={() => { if (!ready) return; setScreen("track"); if (!state.tourSeen) setTimeout(() => setTourStep(0), 420); }} disabled={!ready}
          style={{ width: "100%", padding: "14px 0", border: "none", borderRadius: 10, background: ready ? ACC : HAIR, color: ready ? "#fff" : SOFT, fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
          Start tracking
        </button>
        {state.tourSeen && (
          <button onClick={startTour}
            style={{ width: "100%", padding: "12px 0", marginTop: 10, background: "transparent", border: `1.5px solid ${HAIR}`, borderRadius: 10, color: SOFT, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
            Show me around again
          </button>
        )}
        <Footer>Two numbers. That's the whole diet.</Footer>
      </Shell>
    );
  }

  /* ---------------- HISTORY ---------------- */
  if (screen === "history") {
    const days = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const ds = dstr(d);
      const rec = i === 0
        ? { carb: state.tallies.carb, fat: state.tallies.fat, proteinMet: state.tallies.proteinMet,
            cals: state.tallies.carb * CAL_PER.carb + state.tallies.fat * CAL_PER.fat, complete: dayDone }
        : state.history[ds];
      days.push({ ds, isToday: i === 0, rec, weight: state.weights[ds] });
    }
    const ws = Object.entries(state.weights).sort(([a], [b]) => (a < b ? 1 : -1));
    const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    const recent = ws.slice(0, 7).map(([, v]) => v);
    const older = ws.slice(7, 14).map(([, v]) => v);
    const rA = avg(recent), oA = avg(older);
    // Need a real sample on both sides — comparing 7 days against 1 is noise.
    const enough = recent.length >= 4 && older.length >= 4;
    const delta = enough ? rA - oA : null;
    const cutting = settings.phaseIdx < 2, bulking = settings.phaseIdx === 3;
    let nudge = null;
    if (delta != null) {
      if (cutting && delta > -0.2) nudge = "Weight isn't moving down. Drop a free meal this week — if it's still flat in two weeks, shift one phase left.";
      else if (bulking && delta < 0.2) nudge = "Weight isn't moving up. Add a scoop, or shift one phase right.";
      else if (settings.phaseIdx === 2 && Math.abs(delta) > 1) {
        nudge = delta > 0
          ? "You're drifting up on maintenance. Drop a scoop, or shift one phase left."
          : "You're drifting down on maintenance. Add a scoop, or shift one phase right.";
      }
      else nudge = "The trend is going the right way. Change nothing.";
    }
    return (
      <Shell>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div><Kicker>Last 14 days</Kicker><Title>Your Trend</Title><Sub>The scale is the referee.</Sub></div>
          <button onClick={() => setScreen("track")} style={navBtn}>Done</button>
        </div>
        <Rule />
        <WeightChart weights={state.weights} range={range} setRange={setRange} />
        <div style={{ background: CARD, borderRadius: 12, padding: "14px 16px", marginBottom: 16 }}>
          <div style={{ fontWeight: 700, fontSize: 13, letterSpacing: 0.8, marginBottom: 8 }}>TODAY'S WEIGH-IN</div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <input inputMode="decimal" placeholder="lb"
              value={weightDraft ?? (state.weights[todayStr()] ?? "")}
              onChange={(e) => setWeightDraft(e.target.value)}
              onBlur={(e) => commitWeight(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
              style={{ width: 92, padding: "9px 11px", borderRadius: 8, border: `1.5px solid ${HAIR}`, background: "#fff", color: INK, fontSize: 15, fontWeight: 700, outline: "none" }} />
            <span style={{ color: SOFT, fontSize: 11.5, fontStyle: "italic", fontFamily: "Georgia, serif" }}>Mornings, same conditions.</span>
          </div>
        </div>
        {nudge ? (
          <div style={{ background: CARD, border: `1.5px solid ${ACC}`, borderRadius: 12, padding: "14px 16px", marginBottom: 18 }}>
            <div style={{ color: ACC, fontWeight: 700, fontSize: 12, letterSpacing: 1, marginBottom: 6 }}>
              TWO-WEEK TREND{delta != null ? ` · ${delta > 0 ? "+" : ""}${delta.toFixed(1)} lb` : ""}
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.45 }}>{nudge}</div>
          </div>
        ) : (
          <p style={{ color: SOFT, fontSize: 12.5, fontStyle: "italic", fontFamily: "Georgia, serif", marginBottom: 18 }}>
            Log weigh-ins for two weeks and a verdict appears here.
          </p>
        )}
        {days.map(({ ds, isToday, rec, weight }) => (
          <div key={ds} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: `1px solid ${HAIR}` }}>
            <span style={{ width: 100, fontSize: 12.5, fontWeight: isToday ? 700 : 400 }}>
              {isToday ? "Today" : new Date(ds + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
            </span>
            {rec ? (
              <>
                <span style={{ fontSize: 12, color: SOFT }}>
                  {rec.carb}/{targets.carb} · {rec.fat}/{targets.fat}{rec.proteinMet ? " · P✓" : ""}
                </span>
                <span style={{ marginLeft: "auto", fontSize: 12, color: SOFT }}>
                  {weight != null && <span style={{ marginRight: 10 }}>{weight} lb</span>}
                  <span style={{ color: rec.complete ? ACC : SOFT, fontWeight: rec.complete ? 700 : 400 }}>~{rec.cals} cal</span>
                </span>
              </>
            ) : (
              <span style={{ color: SOFT, fontSize: 12 }}>no data{weight != null && <span style={{ marginLeft: 10 }}>{weight} lb</span>}</span>
            )}
          </div>
        ))}
        <Footer>Adjust every two weeks, not every day.</Footer>
      </Shell>
    );
  }

  /* ---------------- TRACKER ---------------- */
  const total = state.tallies.carb * CAL_PER.carb + state.tallies.fat * CAL_PER.fat;
  const allowedFree = FREE_MEALS[settings.phaseIdx];

  return (
    <Shell>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <Kicker>Daily tally</Kicker>
          <Title>Fill Your Plate</Title>
          <Sub>{cl.label} · {PHASES[settings.phaseIdx]}</Sub>
        </div>
        <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
          <button ref={refTrend} onClick={() => setScreen("history")} style={navBtn}>Trend</button>
          <button onClick={() => setScreen("settings")} style={navBtn}>Edit</button>
        </div>
      </div>
      <Rule />

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <Pill>{state.streak} day streak</Pill>
        {dayDone ? <Pill solid>Day complete</Pill> : <Pill>{new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</Pill>}
      </div>

      {/* protein floor */}
      <button ref={refProtein} onClick={toggleProtein}
        style={{
          width: "100%", display: "flex", alignItems: "center", gap: 12, textAlign: "left",
          background: CARD, border: `1.5px solid ${state.tallies.proteinMet ? ACC : HAIR}`,
          borderRadius: 12, padding: "14px 16px", marginBottom: 18, cursor: "pointer",
        }}>
        <span style={{
          width: 28, height: 28, minWidth: 28, borderRadius: 7,
          border: `2px solid ${state.tallies.proteinMet ? ACC : HAIR}`,
          background: state.tallies.proteinMet ? ACC : "transparent",
          color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15,
        }}>{state.tallies.proteinMet ? "✓" : ""}</span>
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontWeight: 700, fontSize: 13, letterSpacing: 0.8, color: INK }}>PROTEIN FLOOR</span>
          <span style={{ display: "block", color: SOFT, fontSize: 12, marginTop: 2 }}>
            Hit {proteinFloor} palms today — no ceiling, just don't go under.
          </span>
        </span>
      </button>

      {/* rich protein — grouped with protein, opens its own list */}
      <button ref={refRich} onClick={() => setSheet("rich")}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
          background: CARD, border: `1.5px solid ${ACC}`, borderRadius: 12,
          padding: "13px 16px", marginBottom: 22, cursor: "pointer",
        }}>
        <span style={{ textAlign: "left" }}>
          <span style={{ display: "block", color: ACC_DARK, fontWeight: 700, fontSize: 13.5 }}>Rich protein</span>
          <span style={{ display: "block", color: SOFT, fontSize: 11.5, marginTop: 2 }}>
            Salmon, steak, thighs, eggs — spends a fat pick
          </span>
        </span>
        <span style={{ fontSize: 10, color: ACC, border: `1px solid ${ACC}`, borderRadius: 999, width: 16, height: 16, display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 700, flex: "none" }}>i</span>
      </button>
      {[
        { key: "carb", name: "Carb scoops", unit: "scoops" },
        { key: "fat", name: "Fat picks", unit: "picks" },
      ].map(({ key, name, unit }) => {
        const val = state.tallies[key], target = targets[key];
        const over = Math.max(0, val - target);
        return (
          <div key={key} ref={key === "carb" ? refCarb : null} style={{ marginBottom: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
              <button ref={key === "carb" ? refCarbLabel : null} onClick={() => setSheet(key)} style={{ display: "flex", alignItems: "center", gap: 6, background: "transparent", border: "none", padding: 0, cursor: "pointer", color: INK }}>
                <span style={{ fontWeight: 700, fontSize: 13, letterSpacing: 0.8 }}>{name.toUpperCase()}</span>
                <span style={{ fontSize: 10, color: ACC, border: `1px solid ${ACC}`, borderRadius: 999, width: 15, height: 15, display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>i</span>
              </button>
              <span style={{ color: val >= target ? ACC : SOFT, fontSize: 12, fontWeight: 700 }}>
                {val} / {target} <span style={{ fontWeight: 400, color: SOFT }}>{unit} · ~{val * CAL_PER[key]} cal</span>
              </span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
              {Array.from({ length: target + over }).map((_, i) => {
                const isOver = i >= target;
                const filled = i < val;
                return (
                  <button key={i} onClick={() => setVal(key, i < val ? i : i + 1)}
                    aria-label={`${name} ${i + 1}${isOver ? " (over target)" : ` of ${target}`}`}
                    style={{
                      width: 44, height: 44, borderRadius: "50%", padding: 0, cursor: "pointer",
                      border: `2px ${isOver ? "dashed" : "solid"} ${filled ? (isOver ? SOFT : ACC) : HAIR}`,
                      background: filled ? (isOver ? SOFT : ACC) : CARD,
                      transition: "background 120ms, border-color 120ms",
                    }} />
                );
              })}
              <button onClick={() => setVal(key, val + 1)}
                aria-label={`Add an extra ${unit.slice(0, -1)} over target`}
                style={{
                  height: 44, minWidth: 44, borderRadius: 22, padding: "0 14px", cursor: "pointer",
                  border: `2px dashed ${HAIR}`, background: "transparent", color: SOFT,
                  fontWeight: 700, fontSize: 13,
                }}>
                +
              </button>
            </div>
            {over > 0 && (
              <p style={{ color: SOFT, fontSize: 11, margin: "8px 0 0", fontStyle: "italic", fontFamily: "Georgia, serif" }}>
                {over} over target — logged, not judged. It counts in your history.
              </p>
            )}
          </div>
        );
      })}

      <button onClick={() => setSheet("free")}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
          background: CARD, border: `1px solid ${HAIR}`, borderRadius: 12,
          padding: "13px 16px", marginBottom: 20, cursor: "pointer",
        }}>
        <span style={{ textAlign: "left" }}>
          <span style={{ display: "block", fontWeight: 700, fontSize: 13, letterSpacing: 0.8, color: INK }}>FREE FOODS</span>
          <span style={{ display: "block", color: SOFT, fontSize: 11.5, marginTop: 2 }}>
            Protein · vegetables · whole fruit · seasonings
          </span>
        </span>
        <span style={{ fontSize: 10, color: ACC, border: `1px solid ${ACC}`, borderRadius: 999, width: 16, height: 16, display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 700, flex: "none" }}>i</span>
      </button>

      {/* estimate */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: CARD, border: `1px solid ${HAIR}`, borderRadius: 12, padding: "12px 16px", marginBottom: 16 }}>
        <span style={{ fontWeight: 700, fontSize: 13, letterSpacing: 0.8 }}>TRACKED TODAY</span>
        <span style={{ color: ACC, fontWeight: 700, fontSize: 18 }}>
          ~{total} <span style={{ fontSize: 12, fontWeight: 400, color: SOFT }}>cal</span>
        </span>
      </div>
      <p style={{ color: SOFT, fontSize: 11, margin: "-8px 0 20px", textAlign: "center", fontStyle: "italic", fontFamily: "Georgia, serif" }}>
        Scoops and picks only — the free foods aren't counted here.
      </p>

      {/* free meals */}
      <div style={{ background: CARD, borderRadius: 12, padding: "14px 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <span style={{ fontWeight: 700, fontSize: 13, letterSpacing: 0.8 }}>FREE MEALS THIS WEEK</span>
          <span style={{ color: SOFT, fontSize: 12 }}>{allowedFree - state.freeUsed} left</span>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {Array.from({ length: allowedFree }).map((_, i) => (
            <div key={i} style={{ width: 30, height: 30, borderRadius: "50%", border: `2px solid ${i < state.freeUsed ? ACC : HAIR}`, background: i < state.freeUsed ? ACC : "transparent" }} />
          ))}
          <button onClick={useFree} style={{ marginLeft: "auto", background: "transparent", border: `1.5px solid ${ACC}`, borderRadius: 8, color: ACC_DARK, fontWeight: 700, fontSize: 12, padding: "7px 12px", cursor: "pointer" }}>
            Use one
          </button>
        </div>
        <p style={{ color: SOFT, fontSize: 11.5, margin: "10px 0 0", fontStyle: "italic", fontFamily: "Georgia, serif" }}>
          The BBQ is the free meal. No plate, no tracking — eat like a person.
        </p>
      </div>

      <Footer>Protein first. Fill with volume. Count the scoops and picks.</Footer>

      {toast && (
        <div style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", background: INK, color: "#fff", borderRadius: 10, padding: "10px 16px", fontSize: 13, boxShadow: "0 4px 14px rgba(0,0,0,0.18)", display: "flex", gap: 14, alignItems: "center", maxWidth: "88%" }}>
          <span>{toast.msg}</span>
          {toast.undo && <button onClick={toast.undo} style={{ background: "transparent", border: "none", color: "#fff", textDecoration: "underline", fontWeight: 700, fontSize: 13, cursor: "pointer", padding: 0 }}>Undo</button>}
        </div>
      )}

      {sheet && (
        <Sheet onClose={() => { setSheet(null); setGramDraft(""); }}
          title={sheet === "free" ? "Free Foods" : sheet === "carb" ? "Carb Scoops" : sheet === "rich" ? "Rich Protein" : "Fat Picks"}
          sub={sheet === "free" ? "No counting. Eat these to appetite."
             : sheet === "carb" ? "Tap what you ate — ~100 cal each"
             : sheet === "rich" ? "A palm of any of these spends one fat pick"
             : "Tap what you ate — ~110 cal each"}>
          {Object.entries(sheet === "free" ? FREE_FOODS : FOODS[sheet]).map(([group, items]) => (
            <div key={group} style={{ marginBottom: 16 }}>
              <div style={{ color: ACC, fontWeight: 700, fontSize: 11.5, letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 }}>{group}</div>
              {items.map((it) =>
                sheet === "free" ? (
                  <div key={it} style={{ padding: "8px 0", borderBottom: `1px solid ${HAIR}`, fontSize: 13 }}>{it}</div>
                ) : (
                  <button key={it}
                    onClick={() => (sheet === "rich" ? richPalm() : bump(sheet))}
                    style={{ display: "flex", justifyContent: "space-between", width: "100%", textAlign: "left", background: CARD, border: `1px solid ${HAIR}`, borderRadius: 8, padding: "11px 12px", marginBottom: 6, cursor: "pointer", color: INK, fontSize: 13 }}>
                    <span>{it}</span>
                    <span style={{ color: ACC, fontWeight: 700, fontSize: 11 }}>{sheet === "rich" ? "+1 pick" : "+1"}</span>
                  </button>
                )
              )}
            </div>
          ))}
          {(sheet === "carb" || sheet === "fat") && (
            <div style={{ background: CARD, border: `1px solid ${HAIR}`, borderRadius: 10, padding: "14px 14px 12px", marginTop: 2 }}>
              <div style={{ color: ACC, fontWeight: 700, fontSize: 11.5, letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 }}>
                Packaged food?
              </div>
              <p style={{ color: SOFT, fontSize: 11.5, margin: "0 0 10px", fontStyle: "italic", fontFamily: "Georgia, serif" }}>
                Read the label. {GRAMS_PER[sheet]}g of {sheet === "carb" ? "carbs" : "fat"} = 1 {sheet === "carb" ? "scoop" : "pick"}.
              </p>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  inputMode="decimal"
                  placeholder={`g ${sheet === "carb" ? "carbs" : "fat"}`}
                  value={gramDraft}
                  onChange={(e) => setGramDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") addFromGrams(sheet, gramDraft); }}
                  style={{ width: 96, padding: "10px 11px", borderRadius: 8, border: `1.5px solid ${HAIR}`, background: "#fff", color: INK, fontSize: 15, fontWeight: 700, outline: "none" }}
                />
                <span style={{ color: SOFT, fontSize: 12, minWidth: 62 }}>
                  {(() => {
                    const g = parseFloat(gramDraft);
                    if (!gramDraft || isNaN(g) || g <= 0) return "";
                    const n = Math.max(1, Math.round(g / GRAMS_PER[sheet]));
                    return `= ${n} ${sheet === "carb" ? (n === 1 ? "scoop" : "scoops") : n === 1 ? "pick" : "picks"}`;
                  })()}
                </span>
                <button
                  onClick={() => addFromGrams(sheet, gramDraft)}
                  style={{ marginLeft: "auto", background: ACC, border: "none", borderRadius: 8, color: "#fff", fontWeight: 700, fontSize: 13, padding: "10px 16px", cursor: "pointer" }}
                >
                  Add
                </button>
              </div>
            </div>
          )}

          {sheet === "free" && (
            <p style={{ color: SOFT, fontSize: 12, fontStyle: "italic", fontFamily: "Georgia, serif", marginTop: 4 }}>
              The exception: dried fruit, juice and smoothies count as carb scoops — they slip past you in a way whole fruit never does.
            </p>
          )}
          {sheet === "rich" && (
            <p style={{ color: SOFT, fontSize: 12, fontStyle: "italic", fontFamily: "Georgia, serif", marginTop: 4 }}>
              These carry their fat with them, so a palm marks your protein floor and spends one pick. Leaner proteins are free — they're in the Free Foods list.
            </p>
          )}
        </Sheet>
      )}
      {tourStep != null && (
        <Spotlight
          rect={tourRect}
          step={tourStep}
          total={TOUR.length}
          title={TOUR[tourStep].title}
          body={TOUR[tourStep].body}
          onNext={() => (tourStep + 1 < TOUR.length ? setTourStep(tourStep + 1) : endTour())}
          onBack={() => tourStep > 0 && setTourStep(tourStep - 1)}
          onSkip={endTour}
        />
      )}
      <Analytics />
    </Shell>
  );
}

/* ---------- Spotlight tour overlay ---------- */
function Spotlight({ rect, step, total, title, body, onNext, onBack, onSkip }) {
  const PAD = 8;
  const dim = "rgba(46,51,47,0.62)";
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const vw = typeof window !== "undefined" ? window.innerWidth : 400;

  // Four panels around the cutout — simpler and steadier than an SVG mask.
  const box = rect
    ? { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }
    : null;

  // Put the card on whichever side has more room.
  const below = box ? box.top + box.height : vh / 2;
  const roomBelow = vh - below;
  const cardBelow = !box || roomBelow > 210;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100 }}>
      {box ? (
        <>
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, height: Math.max(0, box.top), background: dim }} />
          <div style={{ position: "fixed", top: box.top + box.height, left: 0, right: 0, bottom: 0, background: dim }} />
          <div style={{ position: "fixed", top: box.top, left: 0, width: Math.max(0, box.left), height: box.height, background: dim }} />
          <div style={{ position: "fixed", top: box.top, left: box.left + box.width, right: 0, height: box.height, background: dim }} />
          <div style={{
            position: "fixed", top: box.top, left: box.left, width: box.width, height: box.height,
            border: `2px solid ${ACC}`, borderRadius: 14, boxShadow: "0 0 0 3px rgba(95,117,102,0.25)",
            pointerEvents: "none",
          }} />
        </>
      ) : (
        <div style={{ position: "fixed", inset: 0, background: dim }} />
      )}

      <div style={{
        position: "fixed", left: 16, right: 16,
        ...(cardBelow
          ? { top: Math.min(vh - 200, (box ? box.top + box.height : vh / 2) + 14) }
          : { bottom: Math.min(vh - 200, vh - (box ? box.top : vh / 2) + 14) }),
        maxWidth: 420, margin: "0 auto",
        background: BG, borderRadius: 14, padding: "18px 18px 14px",
        boxShadow: "0 10px 30px rgba(0,0,0,0.22)",
      }}>
        <div style={{ color: ACC, fontWeight: 700, fontSize: 10.5, letterSpacing: 1.6, textTransform: "uppercase", marginBottom: 6 }}>
          Step {step + 1} of {total}
        </div>
        <h3 style={{ fontFamily: "Georgia, serif", fontSize: 19, margin: "0 0 6px", color: INK }}>{title}</h3>
        <p style={{ fontSize: 13, lineHeight: 1.5, color: INK, margin: "0 0 14px" }}>{body}</p>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button onClick={onSkip}
            style={{ background: "transparent", border: "none", color: SOFT, fontSize: 12.5, fontWeight: 700, cursor: "pointer", padding: "8px 2px" }}>
            Skip
          </button>
          <div style={{ display: "flex", gap: 5, marginLeft: "auto", marginRight: 4 }}>
            {Array.from({ length: total }).map((_, i) => (
              <span key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: i === step ? ACC : HAIR }} />
            ))}
          </div>
          {step > 0 && (
            <button onClick={onBack}
              style={{ background: "transparent", border: `1.5px solid ${HAIR}`, borderRadius: 8, color: SOFT, fontSize: 12.5, fontWeight: 700, cursor: "pointer", padding: "9px 14px" }}>
              Back
            </button>
          )}
          <button onClick={onNext}
            style={{ background: ACC, border: "none", borderRadius: 8, color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", padding: "10px 18px" }}>
            {step + 1 === total ? "Done" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Weight chart: raw dots + 7-day rolling average ---------- */
function WeightChart({ weights, range, setRange }) {
  const all = Object.entries(weights)
    .map(([ds, v]) => ({ t: new Date(ds + "T12:00:00").getTime(), v: Number(v), ds }))
    .filter((p) => !isNaN(p.v))
    .sort((a, b) => a.t - b.t);

  if (all.length === 0) {
    return (
      <div style={{ background: CARD, borderRadius: 12, padding: "22px 16px", marginBottom: 16, textAlign: "center" }}>
        <p style={{ color: SOFT, fontSize: 12.5, fontStyle: "italic", fontFamily: "Georgia, serif", margin: 0 }}>
          Your weight chart appears here once you log a weigh-in.
        </p>
      </div>
    );
  }

  // rolling average uses the full series, so a windowed view still shows a settled line
  const DAY = 86400000;
  const avgSeries = all.map((p) => {
    const win = all.filter((q) => q.t <= p.t && q.t > p.t - 7 * DAY);
    return { t: p.t, v: win.reduce((s, q) => s + q.v, 0) / win.length };
  });

  const cutoff = range === "all" ? -Infinity : Date.now() - Number(range) * DAY;
  const pts = all.filter((p) => p.t >= cutoff);
  const avg = avgSeries.filter((p) => p.t >= cutoff);

  // No weigh-ins inside the selected window — Math.min of an empty array is
  // Infinity, which turns every coordinate into NaN.
  if (pts.length === 0) {
    return (
      <div style={{ background: CARD, borderRadius: 12, padding: "18px 16px", marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <span style={{ fontWeight: 700, fontSize: 13, letterSpacing: 0.8, color: INK }}>WEIGHT</span>
          <div style={{ display: "flex", gap: 4 }}>
            {[["30", "30d"], ["90", "90d"], ["all", "All"]].map(([val, label]) => (
              <button key={val} onClick={() => setRange(val)}
                style={{
                  border: `1px solid ${range === val ? ACC : HAIR}`,
                  background: range === val ? ACC : "transparent",
                  color: range === val ? "#fff" : SOFT,
                  borderRadius: 999, padding: "3px 9px", fontSize: 11, fontWeight: 700, cursor: "pointer",
                }}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <p style={{ color: SOFT, fontSize: 12.5, fontStyle: "italic", fontFamily: "Georgia, serif", margin: 0, textAlign: "center" }}>
          No weigh-ins in this window. Try All.
        </p>
      </div>
    );
  }

  const W = 340, H = 150, PT = 14, PB = 22, PL = 34, PR = 8;
  const vals = [...pts.map((p) => p.v), ...avg.map((p) => p.v)];
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 2) { const mid = (hi + lo) / 2; lo = mid - 1; hi = mid + 1; }
  const pad = (hi - lo) * 0.15;
  lo -= pad; hi += pad;

  const t0 = pts.length > 1 ? pts[0].t : pts[0].t - 7 * DAY;
  const t1 = pts.length > 1 ? pts[pts.length - 1].t : pts[0].t + 7 * DAY;
  const x = (t) => PL + ((t - t0) / (t1 - t0 || 1)) * (W - PL - PR);
  const y = (v) => PT + (1 - (v - lo) / (hi - lo || 1)) * (H - PT - PB);

  const line = avg.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");

  // total change across the visible window
  const change = pts.length > 1 ? pts[pts.length - 1].v - pts[0].v : null;
  const fmtDate = (t) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });

  return (
    <div style={{ background: CARD, borderRadius: 12, padding: "14px 12px 10px", marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 4px 8px" }}>
        <span style={{ fontWeight: 700, fontSize: 13, letterSpacing: 0.8, color: INK }}>WEIGHT</span>
        <div style={{ display: "flex", gap: 4 }}>
          {[["30", "30d"], ["90", "90d"], ["all", "All"]].map(([val, label]) => (
            <button key={val} onClick={() => setRange(val)}
              style={{
                border: `1px solid ${range === val ? ACC : HAIR}`,
                background: range === val ? ACC : "transparent",
                color: range === val ? "#fff" : SOFT,
                borderRadius: 999, padding: "3px 9px", fontSize: 11, fontWeight: 700, cursor: "pointer",
              }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", overflow: "visible" }}>
        {/* horizontal guides + y labels */}
        {[hi, (hi + lo) / 2, lo].map((v, i) => (
          <g key={i}>
            <line x1={PL} y1={y(v)} x2={W - PR} y2={y(v)} stroke={HAIR} strokeWidth="1" />
            <text x={PL - 6} y={y(v) + 3.5} textAnchor="end" fontSize="9" fill={SOFT}>{v.toFixed(1)}</text>
          </g>
        ))}

        {/* raw daily weigh-ins */}
        {pts.map((p) => (
          <circle key={p.ds} cx={x(p.t)} cy={y(p.v)} r="2.6" fill={SOFT} opacity="0.55" />
        ))}

        {/* 7-day rolling average */}
        {avg.length > 1 && (
          <path d={line} fill="none" stroke={ACC} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        )}
        {avg.length > 0 && (
          <circle cx={x(avg[avg.length - 1].t)} cy={y(avg[avg.length - 1].v)} r="4" fill={ACC} />
        )}

        {/* x labels */}
        <text x={PL} y={H - 6} fontSize="9" fill={SOFT}>{fmtDate(t0)}</text>
        <text x={W - PR} y={H - 6} fontSize="9" fill={SOFT} textAnchor="end">{fmtDate(t1)}</text>
      </svg>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 4px 0" }}>
        <span style={{ color: SOFT, fontSize: 10.5, fontStyle: "italic", fontFamily: "Georgia, serif" }}>
          Line is your 7-day average · dots are daily
        </span>
        {change != null && (
          <span style={{ color: ACC, fontWeight: 700, fontSize: 12 }}>
            {change > 0 ? "+" : ""}{change.toFixed(1)} lb
          </span>
        )}
      </div>
    </div>
  );
}

/* ---------- primitives ---------- */
const navBtn = { background: CARD, border: `1px solid ${HAIR}`, borderRadius: 8, padding: "6px 12px", color: ACC, fontSize: 12, fontWeight: 700, cursor: "pointer" };

function Shell({ children }) {
  return (
    <div style={{ minHeight: "100vh", background: BG, fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif", color: INK }}>
      <div style={{ height: 8, background: ACC }} />
      <div style={{ maxWidth: 440, margin: "0 auto", padding: "26px 22px 40px" }}>{children}</div>
    </div>
  );
}
const Kicker = ({ children }) => <div style={{ color: ACC, fontWeight: 700, fontSize: 11, letterSpacing: 2.2, textTransform: "uppercase", marginBottom: 8 }}>{children}</div>;
const Title = ({ children }) => <h1 style={{ fontFamily: "Georgia, serif", fontWeight: 700, fontSize: 30, margin: "0 0 4px" }}>{children}</h1>;
const Sub = ({ children }) => <p style={{ fontFamily: "Georgia, serif", fontStyle: "italic", color: SOFT, fontSize: 13.5, margin: 0 }}>{children}</p>;
const Rule = () => <div style={{ height: 1, background: ACC, opacity: 0.85, margin: "14px 0 18px" }} />;
const SectionLabel = ({ children }) => <div style={{ color: ACC, fontWeight: 700, fontSize: 12, letterSpacing: 1.4, textTransform: "uppercase", margin: "0 0 10px" }}>{children}</div>;
const Footer = ({ children }) => <p style={{ textAlign: "center", color: SOFT, fontSize: 12, fontStyle: "italic", fontFamily: "Georgia, serif", marginTop: 26 }}>{children}</p>;
function Pill({ children, solid }) {
  return <span style={{ background: solid ? ACC : CARD, color: solid ? "#fff" : SOFT, border: solid ? "none" : `1px solid ${HAIR}`, borderRadius: 999, padding: "5px 12px", fontSize: 12, fontWeight: 700 }}>{children}</span>;
}
function Choice({ children, active, onClick }) {
  return (
    <button onClick={onClick} style={{ padding: "13px 8px", borderRadius: 10, cursor: "pointer", border: `1.5px solid ${active ? ACC : HAIR}`, background: active ? ACC : CARD, color: active ? "#fff" : INK, fontWeight: 700, fontSize: 13.5 }}>
      {children}
    </button>
  );
}
function Sheet({ title, sub, children, onClose }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(46,51,47,0.35)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 50 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: BG, width: "100%", maxWidth: 460, borderRadius: "16px 16px 0 0", padding: "20px 20px 30px", maxHeight: "78vh", overflowY: "auto" }}>
        <div style={{ width: 38, height: 4, borderRadius: 2, background: HAIR, margin: "0 auto 16px" }} />
        <h2 style={{ fontFamily: "Georgia, serif", fontSize: 22, margin: "0 0 3px" }}>{title}</h2>
        <p style={{ color: SOFT, fontSize: 12.5, fontStyle: "italic", fontFamily: "Georgia, serif", margin: "0 0 16px" }}>{sub}</p>
        {children}
        <button onClick={onClose} style={{ width: "100%", marginTop: 8, padding: "12px 0", borderRadius: 10, border: "none", background: ACC, color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>Close</button>
      </div>
    </div>
  );
}