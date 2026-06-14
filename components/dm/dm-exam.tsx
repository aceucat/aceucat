"use client";

// components/dm/dm-exam.tsx
// Full-screen UCAT-style Decision Making exam player.
// Renders any DM question: yes_no (drag Yes/No onto each statement) and mcq.
// Questions are fetched from Supabase by mock id; answers/score are tracked
// in-session (attempts/progress persistence is auth-gated and handled later).

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calculator,
  ChevronRight,
  Flag,
  Lightbulb,
  LayoutGrid,
  LogOut,
  Printer,
} from "lucide-react";

import { getDmExam } from "@/lib/dm/api";
import type { DMExam, DMQuestion } from "@/lib/dm/types";
import styles from "./dm-exam.module.css";

type Ans =
  | { kind: "yes_no"; values: (("Yes" | "No") | null)[] }
  | { kind: "mcq"; choice: string | null };

function blankAnswer(q: DMQuestion): Ans {
  if (q.format === "yes_no") {
    return { kind: "yes_no", values: (q.payload.conclusions ?? []).map(() => null) };
  }
  return { kind: "mcq", choice: null };
}

function isAnswered(a: Ans): boolean {
  return a.kind === "yes_no" ? a.values.some((v) => v != null) : a.choice != null;
}

function fmtTime(total: number): string {
  const t = Math.max(0, total);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** UCAT-style marks for one question. yes_no: 2 / 1 / 0 ; mcq: 1 / 0. */
function markFor(q: DMQuestion, a: Ans): { earned: number; max: number; full: boolean } {
  if (q.format === "yes_no" && a.kind === "yes_no") {
    const correct = Array.isArray(q.correct) ? q.correct : [];
    let wrong = 0;
    correct.forEach((c, i) => {
      if (a.values[i] !== c) wrong += 1;
    });
    const earned = wrong === 0 ? 2 : wrong === 1 ? 1 : 0;
    return { earned, max: 2, full: wrong === 0 };
  }
  if (q.format === "mcq" && a.kind === "mcq") {
    const full = typeof q.correct === "string" && a.choice === q.correct;
    return { earned: full ? 1 : 0, max: 1, full };
  }
  return { earned: 0, max: q.format === "yes_no" ? 2 : 1, full: false };
}

export function DmExam({ mockId }: { mockId: string }) {
  const router = useRouter();

  const [exam, setExam] = useState<DMExam | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Ans[]>([]);
  const [flags, setFlags] = useState<boolean[]>([]);
  const [armed, setArmed] = useState<"Yes" | "No" | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [view, setView] = useState<"exam" | "results">("exam");

  // load
  useEffect(() => {
    let alive = true;
    getDmExam(mockId)
      .then((e) => {
        if (!alive) return;
        if (!e || e.questions.length === 0) {
          setError("This exam has no questions yet.");
          return;
        }
        setExam(e);
        setAnswers(e.questions.map(blankAnswer));
        setFlags(e.questions.map(() => false));
        setRemaining(e.timeLimitS);
      })
      .catch((err) => alive && setError(String(err?.message ?? err)));
    return () => {
      alive = false;
    };
  }, [mockId]);

  // timer — tick down once per second; render switches to results at zero
  const finish = useCallback(() => setView("results"), []);
  useEffect(() => {
    if (view !== "exam" || !exam || remaining <= 0) return;
    const t = setTimeout(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => clearTimeout(t);
  }, [remaining, view, exam]);

  const total = exam?.questions.length ?? 0;
  const q = exam?.questions[idx];
  const a = answers[idx];

  const setYesNo = useCallback(
    (row: number, value: "Yes" | "No" | null) => {
      setAnswers((prev) => {
        const next = prev.slice();
        const cur = next[idx];
        if (cur?.kind === "yes_no") {
          const values = cur.values.slice();
          values[row] = value;
          next[idx] = { kind: "yes_no", values };
        }
        return next;
      });
    },
    [idx],
  );

  const setMcq = useCallback(
    (letter: string) => {
      setAnswers((prev) => {
        const next = prev.slice();
        const cur = next[idx];
        if (cur?.kind === "mcq") {
          next[idx] = { kind: "mcq", choice: cur.choice === letter ? null : letter };
        }
        return next;
      });
    },
    [idx],
  );

  const go = useCallback(
    (i: number) => {
      setIdx(Math.max(0, Math.min(total - 1, i)));
      setArmed(null);
    },
    [total],
  );

  // keyboard nav
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (view !== "exam") return;
      if (navOpen) {
        if (e.key === "Escape") setNavOpen(false);
        return;
      }
      if (e.key === "ArrowRight") go(idx + 1);
      else if (e.key === "ArrowLeft") go(idx - 1);
      else if (e.key === "Escape") setArmed(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [idx, view, navOpen, go]);

  // ---- states ----
  if (error) {
    return (
      <div className={styles.shell}>
        <div className={styles.center}>
          <p style={{ fontSize: 18, fontWeight: 700 }}>Couldn&apos;t load this exam</p>
          <p style={{ color: "#5a6068" }}>{error}</p>
          <button className={styles.btn} onClick={() => router.push("/practice/decision-making")}>
            Back to Decision Making
          </button>
        </div>
      </div>
    );
  }
  if (!exam || !q || !a) {
    return (
      <div className={styles.shell}>
        <div className={styles.center}>
          <p style={{ fontSize: 18 }}>Loading exam…</p>
        </div>
      </div>
    );
  }

  if (view === "results" || remaining <= 0) {
    return <Results exam={exam} answers={answers} timeUsed={exam.timeLimitS - remaining} router={router} />;
  }

  const answeredCount = answers.filter(isAnswered).length;

  return (
    <div className={styles.shell}>
      {/* title bar */}
      <header className={styles.title}>
        <div className={styles.titleText}>{exam.title}</div>
        <div className={styles.page}>
          <Printer size={18} />
          <span>
            {idx + 1} of {total}
          </span>
        </div>
      </header>

      {/* tools bar */}
      <div className={styles.tools}>
        <button
          className={styles.tool}
          onClick={() => alert(q.explanation || "No explanation available for this question.")}
        >
          <Lightbulb size={15} /> Explain Answer
        </button>
        <button className={styles.tool} onClick={() => alert("Calculator — available in the full exam build.")}>
          <Calculator size={15} /> Calculator
        </button>
        <span className={styles.spacer} />
        <button
          className={`${styles.tool} ${flags[idx] ? styles.active : ""}`}
          onClick={() =>
            setFlags((f) => {
              const n = f.slice();
              n[idx] = !n[idx];
              return n;
            })
          }
        >
          <Flag size={15} /> Flag for Review
        </button>
      </div>

      {/* body */}
      <main className={styles.main}>
        <p className={styles.passage}>{q.passage}</p>

        {q.format === "yes_no" ? (
          <>
            <p className={styles.instruction}>
              Place &apos;Yes&apos; if the conclusion does follow. Place &apos;No&apos; if the conclusion
              does not follow.
            </p>
            <div className={styles.qarea}>
              <div className={styles.rows}>
                {(q.payload.conclusions ?? []).map((c, i) => {
                  const val = a.kind === "yes_no" ? a.values[i] : null;
                  return (
                    <div className={styles.row} key={i}>
                      <div className={styles.concl}>{c}</div>
                      <Drop
                        value={val}
                        onPlace={(v) => setYesNo(i, v)}
                        armed={armed}
                        onConsumeArmed={() => setArmed(null)}
                      />
                    </div>
                  );
                })}
              </div>

              <div className={styles.palette}>
                {(["Yes", "No"] as const).map((v) => (
                  <div
                    key={v}
                    className={`${styles.tile} ${armed === v ? styles.armed : ""}`}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", v);
                      e.dataTransfer.effectAllowed = "copy";
                    }}
                    onClick={() => setArmed((cur) => (cur === v ? null : v))}
                  >
                    {v}
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            {q.payload.prompt && <p className={styles.instruction}>{q.payload.prompt}</p>}
            <ul className={styles.mcqList}>
              {(q.payload.options ?? []).map((opt) => {
                const selected = a.kind === "mcq" && a.choice === opt.letter;
                return (
                  <li
                    key={opt.letter}
                    className={`${styles.mcqOpt} ${selected ? styles.selected : ""}`}
                    onClick={() => setMcq(opt.letter)}
                  >
                    <span className={styles.mcqRadio}>{selected && <span className={styles.mcqDot} />}</span>
                    <span className={styles.mcqLetter}>{opt.letter}</span>
                    <span>{opt.text}</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>

      {/* bottom bar */}
      <footer className={styles.foot}>
        <button
          className={styles.footItem}
          onClick={() => {
            if (confirm("End the exam and see your results?")) finish();
          }}
        >
          <LogOut size={17} /> End Exam
        </button>
        <div className={styles.footRight}>
          <span style={{ opacity: 0.85, fontSize: 15 }}>{fmtTime(remaining)}</span>
          <button className={styles.footItem} disabled={idx === 0} onClick={() => go(idx - 1)}>
            Previous
          </button>
          <button className={styles.footItem} onClick={() => setNavOpen(true)}>
            <LayoutGrid size={16} /> Navigator
          </button>
          <button className={styles.footItem} disabled={idx === total - 1} onClick={() => go(idx + 1)}>
            Next <ChevronRight size={16} />
          </button>
        </div>
      </footer>

      {/* navigator */}
      {navOpen && (
        <div
          className={styles.overlay}
          onClick={(e) => {
            if (e.target === e.currentTarget) setNavOpen(false);
          }}
        >
          <div className={styles.navPanel}>
            <h3>Navigator</h3>
            <p className={styles.navSub}>
              {answeredCount} of {total} answered. Answered questions are highlighted; flagged ones show a
              marker.
            </p>
            <div className={styles.navGrid}>
              {exam.questions.map((_, i) => {
                const cls = [
                  styles.navCell,
                  i === idx ? styles.current : "",
                  isAnswered(answers[i]) ? styles.answered : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <button
                    key={i}
                    className={cls}
                    onClick={() => {
                      go(i);
                      setNavOpen(false);
                    }}
                  >
                    {flags[i] && <Flag className={styles.navFlag} size={13} fill="currentColor" />}
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <div className={styles.navActions}>
              <button className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setNavOpen(false)}>
                Close
              </button>
              <button
                className={styles.btn}
                onClick={() => {
                  setNavOpen(false);
                  if (confirm("End the exam and see your results?")) finish();
                }}
              >
                End Exam
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- drop target (drag + click-to-place) ---------- */
function Drop({
  value,
  onPlace,
  armed,
  onConsumeArmed,
}: {
  value: "Yes" | "No" | null;
  onPlace: (v: "Yes" | "No" | null) => void;
  armed: "Yes" | "No" | null;
  onConsumeArmed: () => void;
}) {
  const [over, setOver] = useState(false);
  const cls = [styles.drop, over ? styles.over : "", value ? styles.filled : ""].filter(Boolean).join(" ");
  return (
    <div
      className={cls}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const v = e.dataTransfer.getData("text/plain");
        if (v === "Yes" || v === "No") onPlace(v);
      }}
      onClick={() => {
        if (armed) {
          onPlace(armed);
          onConsumeArmed();
        } else if (value) {
          onPlace(null);
        }
      }}
    >
      {value ?? ""}
    </div>
  );
}

/* ---------- results ---------- */
function Results({
  exam,
  answers,
  timeUsed,
  router,
}: {
  exam: DMExam;
  answers: Ans[];
  timeUsed: number;
  router: ReturnType<typeof useRouter>;
}) {
  const marks = exam.questions.map((q, i) => markFor(q, answers[i]));
  const earned = marks.reduce((s, m) => s + m.earned, 0);
  const max = marks.reduce((s, m) => s + m.max, 0);
  const fullyCorrect = marks.filter((m) => m.full).length;
  const answered = answers.filter(isAnswered).length;

  return (
    <div className={styles.shell}>
      <header className={styles.title}>
        <div className={styles.titleText}>{exam.title} — Results</div>
      </header>
      <div className={styles.results}>
        <h1>Exam complete</h1>
        <p className={styles.resultsSub}>Here&apos;s how you did. Scores are an in-app estimate.</p>

        <div className={styles.statRow}>
          <div className={styles.stat}>
            <div className={styles.statNum}>
              {earned}
              <span style={{ fontSize: 16, color: "#71787f" }}> / {max}</span>
            </div>
            <div className={styles.statLabel}>Marks</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statNum}>
              {fullyCorrect}
              <span style={{ fontSize: 16, color: "#71787f" }}> / {exam.questions.length}</span>
            </div>
            <div className={styles.statLabel}>Questions fully correct</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statNum}>
              {answered}
              <span style={{ fontSize: 16, color: "#71787f" }}> / {exam.questions.length}</span>
            </div>
            <div className={styles.statLabel}>Attempted</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statNum}>{fmtTime(timeUsed)}</div>
            <div className={styles.statLabel}>Time used</div>
          </div>
        </div>

        {exam.questions.map((q, i) => {
          const m = marks[i];
          const pill = m.full ? styles.pillOk : m.earned > 0 ? styles.pillPartial : styles.pillBad;
          const label = m.full ? "Correct" : m.earned > 0 ? "Partial" : "Incorrect";
          return (
            <div className={styles.reviewItem} key={q.id}>
              <div className={styles.reviewHead}>
                <span className={`${styles.pill} ${pill}`}>{label}</span>
                <span>
                  Q{i + 1} · {q.type}
                </span>
                <span style={{ marginLeft: "auto", color: "#71787f", fontWeight: 400 }}>
                  {m.earned} / {m.max} marks
                </span>
              </div>
              {q.explanation && <div className={styles.reviewExplain}>{q.explanation}</div>}
            </div>
          );
        })}

        <div className={styles.navActions} style={{ marginTop: 28 }}>
          <button
            className={`${styles.btn} ${styles.btnGhost}`}
            onClick={() => router.push("/practice/decision-making")}
          >
            Back to Decision Making
          </button>
          <button className={styles.btn} onClick={() => window.location.reload()}>
            Retake
          </button>
        </div>
      </div>
    </div>
  );
}
