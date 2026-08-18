import { useState, useEffect, useRef } from "react";

// ---- Aligned · Fill Your Bowl palette ----
const BG = "#F5F7F3";
const ACC = "#5F7566";
const ACC_DARK = "#4C5F53";
const INK = "#2E332F";
const SOFT = "#8E9B92";
const HAIR = "#DCE4DD";
const CARD = "#FBFCFA";

// ---- Bracket data (mirrors the guide) ----
const CLASSES = [
  { label: "Under 130 lb", palms: 5, veg: 4, fruit: [1, 2, 2, 2], carbs: [2, 3, 6, 8], fats: [2, 2, 3, 4] },
  { label: "130–170 lb", palms: 6, veg: 5, fruit: [2, 2, 2, 3], carbs: [2, 4, 7, 9], fats: [2, 2, 4, 5] },
  { label: "170–200 lb", palms: 7, veg: 6, fruit: [2, 2, 3, 3], carbs: [3, 5, 9, 11], fats: [3, 4, 5, 6] },
  { label: "200–230 lb", palms: 8, veg: 6, fruit: [2, 2, 3, 3], carbs: [4, 6, 10, 12], fats: [3, 4, 6, 7] },
  { label: "Over 230 lb", palms: 9, veg: 7, fruit: [2, 2, 3, 3], carbs: [4, 6, 10, 12], fats: [3, 5, 7, 8] },
];
const PHASES = ["Aggressive Cut", "Slow Cut", "Maintenance", "Lean Bulk"];
const FREE_MEALS = [1, 2, 3, 3];
const CAL_EST = [
  ["~1,250", "~1,400", "~1,750", "~2,050"],
  ["~1,450", "~1,650", "~2,200", "~2,550"],
  ["~1,850", "~2,150", "~2,700", "~3,050"],
  ["~2,050", "~2,350", "~3,050", "~3,350"],
  ["~2,200", "~2,650", "~3,300", "~3,600"],
];

const STORAGE_KEY = "fyb-tracker-v1";

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const mondayStr = () => {
  const d = new Date();
  const day = d.getDay();
  const diff = (day + 6) % 7; // days since Monday
  d.setDate(d.getDate() - diff);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const yesterdayStr = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const EMPTY_TALLIES = { protein: 0, veg: 0, fruit: 0, carb: 0, fat: 0 };

// ---- Calorie estimate per portion (matches the guide) ----
const CAL_PER = { protein: 125, veg: 30, fruit: 70, carb: 100, fat: 110 };

// ---- Food lists (tap a category to see these) ----
const FOODS = {
  protein: {
    lean: ["Chicken breast", "Turkey breast", "96%+ lean ground poultry", "Pork tenderloin",
      "Venison · bison · elk", "Shrimp · scallops", "Crab · lobster", "Mussels · clams · oysters",
      "Cod · tilapia · haddock", "Flounder · sole", "Mahi mahi · halibut", "Tuna (fresh or canned in water)",
      "Egg whites", "0% Greek yogurt · skyr", "0–2% cottage cheese", "Protein powder (1 scoop)",
      "Extra-firm tofu · seitan"],
    rich: ["Salmon · arctic char", "Trout · mackerel", "Sardines · herring",
      "Steak: sirloin · flank · strip", "85–90% lean ground beef", "Chicken thighs (skinless)",
      "Pork chops", "Lamb (lean cuts)", "3 whole eggs", "Full-fat Greek yogurt (¾ cup)", "Tempeh"],
  },
  veg: {
    vegetables: ["Broccoli", "Cabbage", "Lettuce · romaine", "Spinach · kale", "Arugula", "Mushroom",
      "Cucumber", "Cauliflower", "Zucchini", "Eggplant", "Tomatoes", "Bell peppers", "Celery",
      "Asparagus", "Green beans", "Brussels sprouts", "Bok choy", "Snap peas · okra",
      "Carrots · onion", "Pumpkin · squash", "Kimchi · pickles"],
    ultra: ["Shirataki noodles & rice", "Zucchini noodles", "Broth · bouillon", "Seaweed snacks",
      "Sugar-free jell-o"],
  },
  fruit: {
    low: ["Strawberries", "Watermelon", "Cantaloupe · honeydew", "Peach", "Grapefruit", "Papaya",
      "Blackberries"],
    daily: ["Apple", "Orange", "Raspberries", "Blueberries", "Pineapple", "Kiwi"],
  },
  carb: {
    scoops: ["Rice, any kind — ½ cup cooked", "Potato · sweet potato — ½ fist",
      "Pasta — ½ cup cooked", "Oats — ½ cup cooked", "Beans · lentils — ½ cup",
      "Quinoa — ½ cup cooked", "Bread — 1 slice", "Corn tortillas — 2 small",
      "Corn — 1 small ear", "Milk (skim–2%) — 1 cup"],
  },
  fat: {
    picks: ["1 tbsp oil", "1 tbsp butter or ghee", "½ avocado", "2 whole eggs", "1 oz any cheese",
      "20 almonds", "10 walnut halves", "30 pistachios", "12 cashews", "1 tbsp nut butter",
      "1 tbsp tahini", "2 tbsp chia seeds", "1.5 tbsp flaxseed", "20 olives"],
  },
};


export default function FillYourBowlTracker() {
  const [state, setState] = useState(null); // null = loading
  const [screen, setScreen] = useState("track"); // track | settings
  const [toast, setToast] = useState(null);
  const [foodSheet, setFoodSheet] = useState(null); // key of category being viewed, or null
  const toastTimer = useRef(null);

  // ---- Load ----
  useEffect(() => {
    let loaded = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) loaded = JSON.parse(raw);
    } catch (e) {
      // Saved data was unreadable — start fresh rather than crash.
      console.error("Could not read saved data", e);
    }

    // Merge against defaults so data saved by an older version never crashes
    // the app when new fields are added. Existing streaks/settings are kept.
    const DEFAULTS = {
      settings: null,
      date: todayStr(),
      tallies: { ...EMPTY_TALLIES },
      freeUsed: 0,
      weekStart: mondayStr(),
      streak: 0,
      lastComplete: null,
      history: {},   // { "YYYY-MM-DD": { tallies, cals, complete } }
      weights: {},   // { "YYYY-MM-DD": number }
    };
    const s = { ...DEFAULTS, ...(loaded || {}), tallies: { ...EMPTY_TALLIES, ...(loaded?.tallies || {}) } };
    if (!s.history) s.history = {};
    if (!s.weights) s.weights = {};

    // day rollover — archive the finished day before clearing it
    if (s.date !== todayStr()) {
      const hadAnything = Object.values(s.tallies).some((v) => v > 0);
      if (hadAnything) {
        s.history[s.date] = {
          tallies: { ...s.tallies },
          cals: Object.keys(CAL_PER).reduce((sum, k) => sum + (s.tallies[k] || 0) * CAL_PER[k], 0),
          complete: s.lastComplete === s.date,
        };
      }
      if (s.lastComplete !== yesterdayStr() && s.lastComplete !== todayStr()) s.streak = 0;
      s.date = todayStr();
      s.tallies = { ...EMPTY_TALLIES };
    }
    // week rollover
    if (s.weekStart !== mondayStr()) {
      s.weekStart = mondayStr();
      s.freeUsed = 0;
    }

    setState(s);
    if (!s.settings) setScreen("settings");
  }, []);

  // ---- Save ----
  useEffect(() => {
    if (!state) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Storage full or blocked (private browsing) — the app keeps working in memory.
      console.error("Could not save", e);
    }
  }, [state]);

  const showToast = (msg, undo) => {
    setToast({ msg, undo });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), undo ? 4000 : 2200);
  };

  if (!state) {
    return (
      <div style={{ minHeight: "100vh", background: BG, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ color: SOFT, fontFamily: "Georgia, serif", fontStyle: "italic" }}>Setting the table…</span>
      </div>
    );
  }

  const { settings } = state;
  const targets = settings
    ? (() => {
        const cl = CLASSES[settings.classIdx];
        const p = settings.phaseIdx;
        return { protein: cl.palms, veg: cl.veg, fruit: cl.fruit[p], carb: cl.carbs[p], fat: cl.fats[p] };
      })()
    : null;

  const isComplete =
    targets &&
    ["protein", "veg", "fruit", "carb", "fat"].every((k) => state.tallies[k] >= targets[k]);

  const markCompleteIfNeeded = (next) => {
    const t = targets;
    const done = ["protein", "veg", "fruit", "carb", "fat"].every((k) => next.tallies[k] >= t[k]);
    if (done && next.lastComplete !== todayStr()) {
      next.streak = next.lastComplete === yesterdayStr() ? next.streak + 1 : 1;
      next.lastComplete = todayStr();
    }
    return next;
  };

  const setTally = (key, val) => {
    const cap = key === "veg" ? 99 : targets[key];
    const v = Math.max(0, Math.min(val, cap));
    setState((s) => markCompleteIfNeeded({ ...s, tallies: { ...s.tallies, [key]: v } }));
  };

  // Undo restores the exact tallies snapshot from before the action.
  const undoTo = (snapshot) => {
    setState((s) => ({ ...s, tallies: { ...snapshot } }));
    setToast(null);
  };

  const tapFood = (key) => {
    const before = { ...state.tallies };
    setTally(key, state.tallies[key] + 1);
    showToast(`+1 ${CAT_META[key].title.toLowerCase()}`, () => undoTo(before));
  };

  const richPalm = () => {
    if (state.tallies.protein >= targets.protein && state.tallies.fat >= targets.fat) {
      showToast("Protein and fat are both full for today");
      return;
    }
    const before = { ...state.tallies };
    setState((s) =>
      markCompleteIfNeeded({
        ...s,
        tallies: {
          ...s.tallies,
          protein: Math.min(s.tallies.protein + 1, targets.protein),
          fat: Math.min(s.tallies.fat + 1, targets.fat),
        },
      })
    );
    showToast("Rich palm: +1 protein, +1 fat", () => undoTo(before));
  };

  const logWeight = (val) => {
    const n = parseFloat(val);
    setState((s) => {
      const w = { ...s.weights };
      if (!val || isNaN(n)) delete w[todayStr()];
      else w[todayStr()] = n;
      return { ...s, weights: w };
    });
  };

  const useFreeMeal = () => {
    const allowed = FREE_MEALS[settings.phaseIdx];
    if (state.freeUsed >= allowed) {
      showToast("Free meals are spent for this week");
      return;
    }
    setState((s) => ({ ...s, freeUsed: s.freeUsed + 1 }));
    showToast("Free meal used — enjoy it, no tracking");
  };

  // ================= SETTINGS =================
  if (screen === "settings") {
    const sel = settings || { classIdx: null, phaseIdx: null };
    return (
      <Shell>
        <Kicker>Aligned · Set up</Kicker>
        <Title>Your Numbers</Title>
        <Sub>Pick once. Change any time.</Sub>
        <Rule />

        <SectionLabel>Weight class</SectionLabel>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 22 }}>
          {CLASSES.map((cl, i) => (
            <Choice key={cl.label} active={sel.classIdx === i} onClick={() => setState((s) => ({ ...s, settings: { ...(s.settings || { phaseIdx: null }), classIdx: i } }))}>
              {cl.label}
            </Choice>
          ))}
        </div>

        <SectionLabel>Phase</SectionLabel>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
          {PHASES.map((ph, i) => (
            <Choice key={ph} active={sel.phaseIdx === i} onClick={() => setState((s) => ({ ...s, settings: { ...(s.settings || { classIdx: null }), phaseIdx: i } }))}>
              {ph}
            </Choice>
          ))}
        </div>
        {sel.classIdx != null && sel.phaseIdx != null && (
          <p style={{ color: SOFT, fontSize: 13, margin: "4px 0 18px", fontStyle: "italic", fontFamily: "Georgia, serif" }}>
            {CAL_EST[sel.classIdx][sel.phaseIdx]} calories · {FREE_MEALS[sel.phaseIdx]} free meal{FREE_MEALS[sel.phaseIdx] > 1 ? "s" : ""} a week
          </p>
        )}

        <button
          onClick={() => sel.classIdx != null && sel.phaseIdx != null && setScreen("track")}
          disabled={sel.classIdx == null || sel.phaseIdx == null}
          style={{
            width: "100%", padding: "14px 0", border: "none", borderRadius: 10,
            background: sel.classIdx != null && sel.phaseIdx != null ? ACC : HAIR,
            color: sel.classIdx != null && sel.phaseIdx != null ? "#fff" : SOFT,
            fontWeight: 700, fontSize: 15, cursor: "pointer", letterSpacing: 0.3,
          }}
        >
          Start tracking
        </button>
        <Footer>Same bowl. Same foods. Change one number.</Footer>
      </Shell>
    );
  }

  // ================= TRACKER =================
  const rows = [
    { key: "protein", name: "Protein", note: "palms" },
    { key: "veg", name: "Veggies", note: "min. cups — then unlimited" },
    { key: "fruit", name: "Fruit", note: "cups / pieces" },
    { key: "carb", name: "Carbs", note: "scoops" },
    { key: "fat", name: "Fats", note: "picks" },
  ];
  const allowedFree = FREE_MEALS[settings.phaseIdx];

  // ================= HISTORY =================
  if (screen === "history") {
    const days = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const isToday = i === 0;
      const rec = isToday
        ? {
            tallies: state.tallies,
            cals: rows.reduce((sum, r) => sum + state.tallies[r.key] * CAL_PER[r.key], 0),
            complete: isComplete,
          }
        : state.history[ds];
      days.push({ ds, isToday, rec, weight: state.weights[ds] });
    }

    // two-week trend: newest 7 weigh-ins vs the 7 before them
    const wEntries = Object.entries(state.weights).sort(([a], [b]) => (a < b ? 1 : -1));
    const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
    const rAvg = avg(wEntries.slice(0, 7).map(([, v]) => v));
    const oAvg = avg(wEntries.slice(7, 14).map(([, v]) => v));
    const delta = rAvg != null && oAvg != null ? rAvg - oAvg : null;
    const cutting = settings.phaseIdx === 0 || settings.phaseIdx === 1;
    const bulking = settings.phaseIdx === 3;
    let nudge = null;
    if (delta != null) {
      if (cutting && delta > -0.2) nudge = "Weight isn't moving down. Drop one free meal this week — if it's still flat in another two weeks, shift one phase column left.";
      else if (bulking && delta < 0.2) nudge = "Weight isn't moving up. Add a carb scoop, or shift one phase column right.";
      else nudge = "The trend is going the right way. Change nothing.";
    }

    return (
      <Shell>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <Kicker>Aligned · Last 14 days</Kicker>
            <Title>Your Trend</Title>
            <Sub>The scale is the referee.</Sub>
          </div>
          <button onClick={() => setScreen("track")}
            style={{ background: CARD, border: `1px solid ${HAIR}`, borderRadius: 8, padding: "6px 12px", color: ACC, fontSize: 12, fontWeight: 700, cursor: "pointer", marginTop: 6 }}>
            Done
          </button>
        </div>
        <Rule />

        <div style={{ background: CARD, borderRadius: 12, padding: "14px 16px", marginBottom: 16 }}>
          <div style={{ fontWeight: 700, fontSize: 13, letterSpacing: 0.8, color: INK, marginBottom: 8 }}>TODAY'S WEIGH-IN</div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <input
              inputMode="decimal"
              placeholder="lb"
              value={state.weights[todayStr()] ?? ""}
              onChange={(e) => logWeight(e.target.value)}
              style={{ width: 92, padding: "9px 11px", borderRadius: 8, border: `1.5px solid ${HAIR}`, background: "#fff", color: INK, fontSize: 15, fontWeight: 700, outline: "none" }}
            />
            <span style={{ color: SOFT, fontSize: 11.5, fontStyle: "italic", fontFamily: "Georgia, serif" }}>
              First thing in the morning, same conditions.
            </span>
          </div>
        </div>

        {nudge ? (
          <div style={{ background: CARD, border: `1.5px solid ${ACC}`, borderRadius: 12, padding: "14px 16px", marginBottom: 18 }}>
            <div style={{ color: ACC, fontWeight: 700, fontSize: 12, letterSpacing: 1, marginBottom: 6 }}>
              TWO-WEEK TREND{delta != null ? ` · ${delta > 0 ? "+" : ""}${delta.toFixed(1)} lb` : ""}
            </div>
            <div style={{ fontSize: 13, color: INK, lineHeight: 1.45 }}>{nudge}</div>
          </div>
        ) : (
          <p style={{ color: SOFT, fontSize: 12.5, fontStyle: "italic", fontFamily: "Georgia, serif", marginBottom: 18 }}>
            Log weigh-ins for two weeks and a trend verdict appears here.
          </p>
        )}

        {days.map(({ ds, isToday, rec, weight }) => {
          const label = isToday
            ? "Today"
            : new Date(ds + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
          return (
            <div key={ds} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: `1px solid ${HAIR}` }}>
              <span style={{ width: 100, fontSize: 12.5, fontWeight: isToday ? 700 : 400, color: INK }}>{label}</span>
              {rec ? (
                <>
                  <span style={{ display: "flex", gap: 3 }}>
                    {rows.map((r) => (
                      <span key={r.key} style={{ width: 9, height: 9, borderRadius: "50%", background: rec.tallies[r.key] >= targets[r.key] ? ACC : HAIR }} />
                    ))}
                  </span>
                  <span style={{ marginLeft: "auto", fontSize: 12, color: SOFT }}>
                    {weight != null && <span style={{ marginRight: 10 }}>{weight} lb</span>}
                    <span style={{ color: rec.complete ? ACC : SOFT, fontWeight: rec.complete ? 700 : 400 }}>~{rec.cals} cal</span>
                  </span>
                </>
              ) : (
                <span style={{ color: SOFT, fontSize: 12 }}>
                  no data{weight != null && <span style={{ marginLeft: 10 }}>{weight} lb</span>}
                </span>
              )}
            </div>
          );
        })}
        <Footer>Adjust every two weeks, not every day.</Footer>
      </Shell>
    );
  }


  return (
    <Shell>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <Kicker>Aligned · Daily tally</Kicker>
          <Title>Fill Your Bowl</Title>
          <Sub>
            {CLASSES[settings.classIdx].label} · {PHASES[settings.phaseIdx]}
          </Sub>
        </div>
        <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
          <button
            onClick={() => setScreen("history")}
            aria-label="See your trend and log weight"
            style={{ background: CARD, border: `1px solid ${HAIR}`, borderRadius: 8, padding: "6px 12px", color: ACC, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
          >
            Trend
          </button>
          <button
            onClick={() => setScreen("settings")}
            aria-label="Change weight class or phase"
            style={{ background: CARD, border: `1px solid ${HAIR}`, borderRadius: 8, padding: "6px 12px", color: ACC, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
          >
            Edit
          </button>
        </div>
      </div>
      <Rule />

      {/* streak / status */}
      <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
        <Pill>{state.streak} day streak</Pill>
        {isComplete ? <Pill solid>Day complete</Pill> : <Pill>{new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</Pill>}
      </div>

      {/* overall calorie total */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: CARD, border: `1px solid ${HAIR}`, borderRadius: 12, padding: "12px 16px", marginBottom: 18 }}>
        <span style={{ fontWeight: 700, fontSize: 13, letterSpacing: 0.8, color: INK }}>TODAY'S ESTIMATE</span>
        <span style={{ color: ACC, fontWeight: 700, fontSize: 18 }}>
          ~{rows.reduce((sum, r) => sum + state.tallies[r.key] * CAL_PER[r.key], 0)} <span style={{ fontSize: 12, fontWeight: 400, color: SOFT }}>cal</span>
        </span>
      </div>

      {/* tally rows */}
      {rows.map(({ key, name, note }) => {
        const target = targets[key];
        const val = state.tallies[key];
        const overflow = key === "veg" && val > target ? val - target : 0;
        const subtotal = val * CAL_PER[key];
        return (
          <div key={key} style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
              <button
                onClick={() => setFoodSheet(key)}
                aria-label={`See ${name} food list`}
                style={{
                  display: "flex", alignItems: "center", gap: 6, background: "transparent", border: "none",
                  padding: 0, cursor: "pointer", color: INK,
                }}
              >
                <span style={{ fontWeight: 700, fontSize: 13, letterSpacing: 0.8 }}>{name.toUpperCase()}</span>
                <span style={{
                  fontSize: 10, color: ACC, border: `1px solid ${ACC}`, borderRadius: 999,
                  width: 15, height: 15, display: "inline-flex", alignItems: "center", justifyContent: "center",
                  fontWeight: 700, lineHeight: 1,
                }}>i</span>
              </button>
              <span style={{ color: val >= target ? ACC : SOFT, fontSize: 12, fontWeight: 700 }}>
                {val} / {target} <span style={{ fontWeight: 400, color: SOFT }}>{note}</span>
                <span style={{ color: SOFT, fontWeight: 400 }}> · ~{subtotal} cal</span>
              </span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {Array.from({ length: target }).map((_, i) => {
                const filled = i < val;
                return (
                  <button
                    key={i}
                    onClick={() => setTally(key, i < val ? i : i + 1)}
                    aria-label={`${name} ${i + 1} of ${target}, ${filled ? "filled" : "empty"}`}
                    style={{
                      width: 36, height: 36, borderRadius: "50%",
                      border: `2px solid ${filled ? ACC : HAIR}`,
                      background: filled ? ACC : CARD,
                      cursor: "pointer", transition: "background 120ms, border-color 120ms",
                      padding: 0,
                    }}
                  />
                );
              })}
              {key === "veg" && val >= target && (
                <button
                  onClick={() => setTally("veg", val + 1)}
                  aria-label="Add extra veggies"
                  style={{ height: 36, borderRadius: 18, border: `2px dashed ${ACC}`, background: "transparent", color: ACC, fontWeight: 700, fontSize: 12, padding: "0 12px", cursor: "pointer" }}
                >
                  {overflow > 0 ? `+${overflow} extra` : "+ more"}
                </button>
              )}
            </div>
          </div>
        );
      })}

      {/* rich palm */}
      <button
        onClick={richPalm}
        style={{
          width: "100%", padding: "13px 0", marginTop: 2, marginBottom: 10,
          background: CARD, border: `1.5px solid ${ACC}`, borderRadius: 10,
          color: ACC_DARK, fontWeight: 700, fontSize: 14, cursor: "pointer",
        }}
      >
        Rich protein palm &nbsp;·&nbsp; +1 protein +1 fat
      </button>
      <p style={{ color: SOFT, fontSize: 11.5, margin: "0 0 22px", textAlign: "center" }}>
        Salmon, steak, thighs, whole eggs — they carry their fat with them.
      </p>

      {/* free meals */}
      <div style={{ background: CARD, borderRadius: 12, padding: "14px 16px", marginBottom: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <span style={{ fontWeight: 700, fontSize: 13, letterSpacing: 0.8, color: INK }}>FREE MEALS THIS WEEK</span>
          <span style={{ color: SOFT, fontSize: 12 }}>{allowedFree - state.freeUsed} left</span>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {Array.from({ length: allowedFree }).map((_, i) => (
            <div key={i} style={{ width: 30, height: 30, borderRadius: "50%", border: `2px solid ${i < state.freeUsed ? ACC : HAIR}`, background: i < state.freeUsed ? ACC : "transparent" }} />
          ))}
          <button
            onClick={useFreeMeal}
            style={{ marginLeft: "auto", background: "transparent", border: `1.5px solid ${ACC}`, borderRadius: 8, color: ACC_DARK, fontWeight: 700, fontSize: 12, padding: "7px 12px", cursor: "pointer" }}
          >
            Use one
          </button>
        </div>
        <p style={{ color: SOFT, fontSize: 11.5, margin: "10px 0 0", fontStyle: "italic", fontFamily: "Georgia, serif" }}>
          The BBQ is the free meal. No bowl, no tracking — eat like a person.
        </p>
      </div>

      <button
        onClick={() => shareDay(state, targets, rows, CLASSES[settings.classIdx].label, PHASES[settings.phaseIdx])}
        style={{
          width: "100%", padding: "12px 0", marginTop: 14,
          background: "transparent", border: `1.5px solid ${HAIR}`, borderRadius: 10,
          color: SOFT, fontWeight: 700, fontSize: 13, cursor: "pointer",
        }}
      >
        Save today as an image
      </button>

      <Footer>Protein first. Fill with volume. Count the scoops and picks.</Footer>

      {toast && (
        <div style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", background: INK, color: "#fff", borderRadius: 10, padding: "10px 16px", fontSize: 13, boxShadow: "0 4px 14px rgba(0,0,0,0.18)", maxWidth: "88%", display: "flex", alignItems: "center", gap: 14 }}>
          <span>{toast.msg}</span>
          {toast.undo && (
            <button
              onClick={toast.undo}
              style={{ background: "transparent", border: "none", color: "#fff", textDecoration: "underline", fontWeight: 700, fontSize: 13, cursor: "pointer", padding: 0 }}
            >
              Undo
            </button>
          )}
        </div>
      )}

      {foodSheet && (
        <FoodSheet
          catKey={foodSheet}
          onClose={() => setFoodSheet(null)}
          onPick={(isRich) => {
            if (foodSheet === "protein" && isRich) richPalm();
            else tapFood(foodSheet);
          }}
        />
      )}
    </Shell>
  );
}

const CAT_META = {
  protein: { title: "Protein", cal: "~125 cal · a palm" },
  veg: { title: "Veggies", cal: "~30 cal · a cup — minimum, then unlimited" },
  fruit: { title: "Fruit", cal: "~70 cal · a cup or piece" },
  carb: { title: "Carbs", cal: "~100 cal · a scoop" },
  fat: { title: "Fats", cal: "~110 cal · a pick" },
};

function FoodSheet({ catKey, onClose, onPick }) {
  const meta = CAT_META[catKey];
  const groups = FOODS[catKey];
  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "rgba(46,51,47,0.35)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 50 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: BG, width: "100%", maxWidth: 460, borderRadius: "16px 16px 0 0", padding: "20px 20px 30px", maxHeight: "78vh", overflowY: "auto" }}
      >
        <div style={{ width: 38, height: 4, borderRadius: 2, background: HAIR, margin: "0 auto 16px" }} />
        <h2 style={{ fontFamily: "Georgia, serif", fontSize: 22, margin: "0 0 3px", color: INK }}>{meta.title}</h2>
        <p style={{ color: SOFT, fontSize: 12.5, fontStyle: "italic", fontFamily: "Georgia, serif", margin: "0 0 16px" }}>{meta.cal}</p>

        {Object.entries(groups).map(([groupKey, items]) => {
          const isRichGroup = catKey === "protein" && groupKey === "rich";
          return (
            <div key={groupKey} style={{ marginBottom: 18 }}>
              <div style={{ color: ACC, fontWeight: 700, fontSize: 11.5, letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 }}>
                {groupKey === "lean" ? "Lean — 1 palm = 1 protein" :
                 groupKey === "rich" ? "Rich — 1 palm = 1 protein + 1 fat" :
                 groupKey === "vegetables" ? "Vegetables" :
                 groupKey === "ultra" ? "Ultra low-cal" :
                 groupKey === "low" ? "Fruits" :
                 groupKey === "daily" ? "Daily, not infinite" :
                 groupKey === "scoops" ? "Any of these = 1 scoop" :
                 groupKey === "picks" ? "Any of these = 1 pick" : groupKey}
              </div>
              {items.map((it) => (
                <button
                  key={it}
                  onClick={() => onPick(isRichGroup)}
                  style={{
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    width: "100%", textAlign: "left", background: CARD, border: `1px solid ${HAIR}`,
                    borderRadius: 8, padding: "10px 12px", marginBottom: 6, cursor: "pointer",
                    color: INK, fontSize: 13,
                  }}
                >
                  <span>{it}</span>
                  <span style={{ color: ACC, fontWeight: 700, fontSize: 11 }}>
                    {isRichGroup ? "+1 +1" : "+1"}
                  </span>
                </button>
              ))}
            </div>
          );
        })}

        <button
          onClick={onClose}
          style={{ width: "100%", marginTop: 6, padding: "12px 0", borderRadius: 10, border: "none", background: ACC, color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" }}
        >
          Close
        </button>
      </div>
    </div>
  );
}

// ---- Share: draw the day onto a canvas and download it ----
function shareDay(state, targets, rows, classLabel, phaseLabel) {
  const W = 1080, H = 1350;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d");

  g.fillStyle = BG; g.fillRect(0, 0, W, H);
  g.fillStyle = ACC; g.fillRect(0, 0, W, 26);

  g.fillStyle = ACC;
  g.font = "bold 30px Helvetica, Arial, sans-serif";
  g.fillText("ALIGNED · FILL YOUR BOWL", 80, 140);

  g.fillStyle = INK;
  g.font = "bold 84px Georgia, serif";
  g.fillText("Today", 80, 250);

  g.fillStyle = SOFT;
  g.font = "italic 32px Georgia, serif";
  g.fillText(`${classLabel} · ${phaseLabel}`, 80, 300);

  g.strokeStyle = ACC; g.lineWidth = 2;
  g.beginPath(); g.moveTo(80, 340); g.lineTo(W - 80, 340); g.stroke();

  let y = 430;
  rows.forEach((r) => {
    const val = state.tallies[r.key];
    const target = targets[r.key];
    g.fillStyle = INK;
    g.font = "bold 34px Helvetica, Arial, sans-serif";
    g.fillText(r.name.toUpperCase(), 80, y);

    g.fillStyle = val >= target ? ACC : SOFT;
    g.font = "bold 34px Helvetica, Arial, sans-serif";
    g.textAlign = "right";
    g.fillText(`${val} / ${target}`, W - 80, y);
    g.textAlign = "left";

    // circles
    let cx = 80;
    for (let i = 0; i < target; i++) {
      g.beginPath();
      g.arc(cx + 18, y + 46, 17, 0, Math.PI * 2);
      g.fillStyle = i < val ? ACC : BG;
      g.fill();
      g.strokeStyle = i < val ? ACC : HAIR;
      g.lineWidth = 4;
      g.stroke();
      cx += 48;
    }
    y += 150;
  });

  const total = rows.reduce((sum, r) => sum + state.tallies[r.key] * CAL_PER[r.key], 0);
  g.strokeStyle = HAIR; g.lineWidth = 2;
  g.beginPath(); g.moveTo(80, y - 40); g.lineTo(W - 80, y - 40); g.stroke();
  g.fillStyle = INK;
  g.font = "bold 38px Helvetica, Arial, sans-serif";
  g.fillText("TODAY'S ESTIMATE", 80, y + 20);
  g.fillStyle = ACC;
  g.font = "bold 46px Helvetica, Arial, sans-serif";
  g.textAlign = "right";
  g.fillText(`~${total} cal`, W - 80, y + 20);
  g.textAlign = "left";

  g.fillStyle = SOFT;
  g.font = "italic 28px Georgia, serif";
  g.fillText(`${state.streak} day streak`, 80, y + 80);
  g.font = "italic 26px Georgia, serif";
  g.fillText("fillyourownbowl.vercel.app", 80, H - 80);

  cv.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fill-your-bowl-${state.date}.png`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

// ---- Layout primitives (the guide's design language) ----
function Shell({ children }) {
  return (
    <div style={{ minHeight: "100vh", background: BG, fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif", color: INK }}>
      <div style={{ height: 8, background: ACC }} />
      <div style={{ maxWidth: 440, margin: "0 auto", padding: "26px 22px 40px" }}>{children}</div>
    </div>
  );
}
const Kicker = ({ children }) => (
  <div style={{ color: ACC, fontWeight: 700, fontSize: 11, letterSpacing: 2.2, textTransform: "uppercase", marginBottom: 8 }}>{children}</div>
);
const Title = ({ children }) => (
  <h1 style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 700, fontSize: 30, margin: "0 0 4px", color: INK }}>{children}</h1>
);
const Sub = ({ children }) => (
  <p style={{ fontFamily: "Georgia, serif", fontStyle: "italic", color: SOFT, fontSize: 13.5, margin: 0 }}>{children}</p>
);
const Rule = () => <div style={{ height: 1, background: ACC, opacity: 0.85, margin: "14px 0 18px" }} />;
const SectionLabel = ({ children }) => (
  <div style={{ color: ACC, fontWeight: 700, fontSize: 12, letterSpacing: 1.4, textTransform: "uppercase", margin: "0 0 10px" }}>{children}</div>
);
const Footer = ({ children }) => (
  <p style={{ textAlign: "center", color: SOFT, fontSize: 12, fontStyle: "italic", fontFamily: "Georgia, serif", marginTop: 26 }}>{children}</p>
);
function Pill({ children, solid }) {
  return (
    <span style={{ background: solid ? ACC : CARD, color: solid ? "#fff" : SOFT, border: solid ? "none" : `1px solid ${HAIR}`, borderRadius: 999, padding: "5px 12px", fontSize: 12, fontWeight: 700 }}>
      {children}
    </span>
  );
}
function Choice({ children, active, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "13px 8px", borderRadius: 10, cursor: "pointer",
        border: `1.5px solid ${active ? ACC : HAIR}`,
        background: active ? ACC : CARD,
        color: active ? "#fff" : INK,
        fontWeight: 700, fontSize: 13.5, transition: "background 120ms",
      }}
    >
      {children}
    </button>
  );
}