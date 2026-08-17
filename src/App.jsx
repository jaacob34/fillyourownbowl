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

export default function FillYourBowlTracker() {
  const [state, setState] = useState(null); // null = loading
  const [screen, setScreen] = useState("track"); // track | settings
  const [toast, setToast] = useState(null);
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

    const s = loaded || {
      settings: null,
      date: todayStr(),
      tallies: { ...EMPTY_TALLIES },
      freeUsed: 0,
      weekStart: mondayStr(),
      streak: 0,
      lastComplete: null,
    };

    // day rollover
    if (s.date !== todayStr()) {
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

  const showToast = (msg) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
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

  const richPalm = () => {
    if (state.tallies.protein >= targets.protein && state.tallies.fat >= targets.fat) {
      showToast("Protein and fat are both full for today");
      return;
    }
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
    showToast("Rich palm: +1 protein, +1 fat");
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
        <button
          onClick={() => setScreen("settings")}
          aria-label="Change weight class or phase"
          style={{ background: CARD, border: `1px solid ${HAIR}`, borderRadius: 8, padding: "6px 12px", color: ACC, fontSize: 12, fontWeight: 700, cursor: "pointer", marginTop: 6 }}
        >
          Edit
        </button>
      </div>
      <Rule />

      {/* streak / status */}
      <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
        <Pill>{state.streak} day streak</Pill>
        {isComplete ? <Pill solid>Day complete</Pill> : <Pill>{new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</Pill>}
      </div>

      {/* tally rows */}
      {rows.map(({ key, name, note }) => {
        const target = targets[key];
        const val = state.tallies[key];
        const overflow = key === "veg" && val > target ? val - target : 0;
        return (
          <div key={key} style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 13, letterSpacing: 0.8, color: INK }}>{name.toUpperCase()}</span>
              <span style={{ color: val >= target ? ACC : SOFT, fontSize: 12, fontWeight: 700 }}>
                {val} / {target} <span style={{ fontWeight: 400, color: SOFT }}>{note}</span>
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

      <Footer>Protein first. Fill with volume. Count the scoops and picks.</Footer>

      {toast && (
        <div style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", background: INK, color: "#fff", borderRadius: 10, padding: "10px 18px", fontSize: 13, boxShadow: "0 4px 14px rgba(0,0,0,0.18)", maxWidth: "88%", textAlign: "center" }}>
          {toast}
        </div>
      )}
    </Shell>
  );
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