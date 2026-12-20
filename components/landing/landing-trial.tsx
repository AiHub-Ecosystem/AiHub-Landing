"use client";

import { useRef, useState } from "react";
import {
  buildOpCurl,
  buildOpPrompt,
  GROUPS,
  PLAYGROUND_LIMITS,
  PLAYGROUND_OPS,
  resolveDisplayPath,
  SKILLS,
  type PlaygroundGroup,
  type PlaygroundOp,
  type PlaygroundSkill,
} from "@/data/playground-ops";
import {
  extractExerciseId,
  PlaygroundPreview,
} from "./playground-preview";

type ViewMode = "preview" | "json" | "curl" | "prompt";

const VIEW_MODES: { id: ViewMode; label: string }[] = [
  { id: "preview", label: "Xem trực quan" },
  { id: "json", label: "Raw JSON" },
  { id: "curl", label: "cURL" },
  { id: "prompt", label: "Prompt AI" },
];

const str = (v: unknown) => (typeof v === "string" ? v : "");
const asRecord = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  async function copy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
    } catch {
      setCopied(`${id}:failed`);
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), 2000);
  }
  return { copied, copy };
}

function defaultParamValue(op: PlaygroundOp) {
  if (!op.pathParam) return "";
  return /^\d+$/.test(op.pathParam.placeholder) ? op.pathParam.placeholder : "";
}

function defaultBodyText(op: PlaygroundOp) {
  if (op.method !== "POST" || !op.body) return "";
  return JSON.stringify(op.body, null, 2);
}

async function executeSandboxDemo(
  payload: Record<string, unknown>,
  fallbackEndpoint: string
) {
  const started = Date.now();
  const res = await fetch("/api/public-starter/demo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const fallbackLatency = Math.max(18, Date.now() - started);
  const remHeader = res.headers.get("X-Demo-Remaining");
  const nextRem =
    remHeader !== null && !Number.isNaN(Number(remHeader))
      ? Number(remHeader)
      : null;
  const data = await res.json();
  if (res.ok && typeof data?.status === "number") {
    return {
      nextRem,
      result: {
        endpoint:
          typeof data.endpoint === "string" ? data.endpoint : fallbackEndpoint,
        status: data.status as number,
        latencyMs:
          typeof data.latency_ms === "number"
            ? data.latency_ms
            : fallbackLatency,
        data: data.data as unknown,
      },
    };
  }
  return {
    nextRem,
    result: {
      endpoint: fallbackEndpoint,
      status: res.status,
      latencyMs: fallbackLatency,
      data: data as unknown,
    },
  };
}

export function TrialKey({
  apiKey,
  dailyLimit,
  perIpLimit,
}: {
  apiKey: string | null;
  prompt?: string;
  curl?: string;
  dailyLimit: number;
  perIpLimit: number;
}) {
  const [skill, setSkill] = useState<PlaygroundSkill>("writing");
  const [group, setGroup] = useState<PlaygroundGroup>("library");
  const [opId, setOpId] = useState<string>("writing_task1_templates");
  const [viewMode, setViewMode] = useState<ViewMode>("preview");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [params, setParams] = useState<Record<string, string>>({});
  const [bodies, setBodies] = useState<Record<string, string>>({});
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState<{ read: number; ai: number }>({
    read: PLAYGROUND_LIMITS.readPerIp,
    ai: PLAYGROUND_LIMITS.aiPerIp,
  });
  const [result, setResult] = useState<{
    endpoint: string;
    status: number;
    latencyMs: number;
    data: unknown;
    note?: string;
  } | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const { copied, copy } = useCopy();

  const stepOps = PLAYGROUND_OPS.filter(
    (o) => o.skill === skill && o.group === group
  );
  const selectedOp =
    PLAYGROUND_OPS.find((o) => o.id === opId) ?? stepOps[0] ?? PLAYGROUND_OPS[0];

  const paramValue = params[selectedOp.id] ?? defaultParamValue(selectedOp);
  const bodyText = bodies[selectedOp.id] ?? defaultBodyText(selectedOp);
  const resolvedEndpoint = `${selectedOp.method} ${resolveDisplayPath(selectedOp, paramValue)}`;

  const curlText = buildOpCurl(selectedOp, paramValue, bodyText, apiKey);
  const promptText = buildOpPrompt(selectedOp, paramValue, bodyText, apiKey);

  function label(id: string, idle: string) {
    if (copied === id) return "Đã copy ✓";
    if (copied === `${id}:failed`) return "Không copy được";
    return idle;
  }

  function selectStep(nextGroup: PlaygroundGroup) {
    setGroup(nextGroup);
    const sameSkillOp = PLAYGROUND_OPS.find(
      (o) => o.group === nextGroup && o.skill === skill
    );
    const first =
      sameSkillOp ?? PLAYGROUND_OPS.find((o) => o.group === nextGroup);
    if (first) {
      setSkill(first.skill);
      setOpId(first.id);
    }
    setResult(null);
    setClientError(null);
  }

  function selectSkill(nextSkill: PlaygroundSkill) {
    const first = PLAYGROUND_OPS.find(
      (o) => o.group === group && o.skill === nextSkill
    );
    if (!first) return;
    setSkill(nextSkill);
    setOpId(first.id);
    setResult(null);
    setClientError(null);
  }

  function selectOp(op: PlaygroundOp) {
    setSkill(op.skill);
    setGroup(op.group);
    setOpId(op.id);
    setDrawerOpen(false);
    setResult(null);
    setClientError(null);
  }

  function patchBody(targetId: string, patch: Record<string, unknown>) {
    const targetOp = PLAYGROUND_OPS.find((o) => o.id === targetId);
    setBodies((prev) => {
      const seed = prev[targetId] ?? (targetOp ? defaultBodyText(targetOp) : "{}");
      let parsed: Record<string, unknown> = {};
      try {
        parsed = asRecord(JSON.parse(seed));
      } catch {
        parsed = {};
      }
      return {
        ...prev,
        [targetId]: JSON.stringify({ ...parsed, ...patch }, null, 2),
      };
    });
  }

  async function runLiveDemo() {
    if (!selectedOp.runnable || running) return;
    setClientError(null);

    if (selectedOp.pathParam && !paramValue.trim()) {
      setClientError(`Vui lòng nhập ${selectedOp.pathParam.label}.`);
      return;
    }

    let parsedBody: unknown;
    if (selectedOp.method === "POST") {
      try {
        parsedBody = JSON.parse(bodyText);
      } catch {
        setClientError("Body JSON không hợp lệ. Kiểm tra lại cú pháp JSON.");
        return;
      }
    }

    setRunning(true);
    try {
      const outcome = await executeSandboxDemo(
        {
          op: selectedOp.id,
          ...(selectedOp.pathParam ? { param: paramValue.trim() } : {}),
          ...(selectedOp.method === "POST" ? { body: parsedBody } : {}),
        },
        resolvedEndpoint
      );
      if (outcome.nextRem !== null) {
        const nextRem = outcome.nextRem;
        setRemaining((prev) =>
          selectedOp.ai ? { ...prev, ai: nextRem } : { ...prev, read: nextRem }
        );
      }
      let note: string | undefined;
      if (
        outcome.result.status >= 200 &&
        outcome.result.status < 300 &&
        selectedOp.group === "exercises"
      ) {
        const exId = extractExerciseId(outcome.result.data);
        if (exId) {
          setParams((p) => ({ ...p, practice_exercise_grade: exId }));
          note = `Đã tự lưu ID bài tập (${exId}) cho bước "Chấm một câu của bài đã tạo".`;
        }
      }
      setResult({ ...outcome.result, note });
      if (viewMode === "curl" || viewMode === "prompt") {
        setViewMode("preview");
      }
    } catch {
      setResult({
        endpoint: resolvedEndpoint,
        status: 503,
        latencyMs: 0,
        data: { error: { code: "NETWORK", message: "Không kết nối được Sandbox." } },
      });
    } finally {
      setRunning(false);
    }
  }

  const copyableText =
    viewMode === "curl"
      ? curlText
      : viewMode === "prompt"
        ? promptText
        : result
          ? JSON.stringify(result.data, null, 2)
          : curlText;

  return (
    <section
      id="dung-thu"
      aria-labelledby="dt-h"
      style={{ padding: "0 24px 112px", scrollMarginTop: 96 }}
    >
      <div
        className="al-panel"
        style={{
          borderRadius: 28,
          padding: "36px clamp(18px, 3.5vw, 44px)",
          display: "flex",
          flexDirection: "column",
          gap: 22,
          boxShadow: "0 0 80px rgba(91,95,239,.22)",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: 16,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 680 }}>
            <p className="al-eyebrow">
              EduAI Sandbox Playground · 4 kỹ năng IELTS · 17 API v2
            </p>
            <h2
              id="dt-h"
              style={{
                fontSize: "clamp(28px, 3.8vw, 38px)",
                lineHeight: 1.15,
                letterSpacing: "-0.02em",
              }}
            >
              Trải nghiệm đủ 4 kỹ năng IELTS trực tiếp trên Sandbox
            </h2>
            <p className="al-muted" style={{ fontSize: 16, lineHeight: "24px" }}>
              Chọn kỹ năng bên dưới, đi qua vòng lặp{" "}
              <strong>Kho đề → Chấm chữa AI → Bài tập</strong>, hoặc xem tài liệu đầy đủ tại{" "}
              <a
                href="https://aihubproduction.com/app/docs/reference#description/introduction"
                target="_blank"
                rel="noreferrer"
                style={{ textDecoration: "underline" }}
              >
                API Reference ↗
              </a>
              .
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <span className="al-mono al-pg-quota">
              Đọc {remaining.read}/{PLAYGROUND_LIMITS.readPerIp} · AI {remaining.ai}/
              {PLAYGROUND_LIMITS.aiPerIp}
            </span>
            <button
              type="button"
              className="al-btn al-btn-line al-btn-sm"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((v) => !v)}
            >
              Tất cả 17 API {drawerOpen ? "▴" : "▾"}
            </button>
          </div>
        </div>

        {/* Optional Public Sandbox Key bar */}
        {apiKey && (
          <div className="al-pg-keybar">
            <span className="al-muted" style={{ fontSize: 13 }}>
              Public Sandbox Key ({dailyLimit} lượt chấm mỗi ngày · {perIpLimit} lượt/IP)
            </span>
            <code
              className="al-mono"
              data-testid="trial-key"
              style={{ flex: "1 1 220px", minWidth: 0, overflowWrap: "anywhere", fontSize: 13 }}
            >
              {apiKey}
            </code>
            <button
              type="button"
              className="al-btn al-btn-line al-btn-sm"
              onClick={() => copy("key", apiKey)}
            >
              {label("key", "Copy key")}
            </button>
            <a href="/app/console" className="al-btn al-btn-primary al-btn-sm">
              Console →
            </a>
          </div>
        )}

        {/* Drawer: All 17 APIs grouped by 3 product categories */}
        {drawerOpen && (
          <div className="al-pg-drawer" role="region" aria-label="Tất cả 17 API theo 3 nhóm sản phẩm">
            {GROUPS.map((g) => {
              const gOps = PLAYGROUND_OPS.filter((o) => o.group === g.id);
              return (
                <div key={g.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div className="al-mono" style={{ fontSize: 12, color: "var(--al-focus)", fontWeight: 600 }}>
                    {g.label} ({gOps.length})
                  </div>
                  {gOps.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className="al-pg-drawer-item"
                      aria-current={o.id === selectedOp.id ? "true" : undefined}
                      onClick={() => selectOp(o)}
                    >
                      <span
                        className="al-mono"
                        style={{
                          fontSize: 10.5,
                          fontWeight: 600,
                          color: o.method === "GET" ? "#4ade80" : "#60a5fa",
                          minWidth: 34,
                        }}
                      >
                        {o.method}
                      </span>
                      <span style={{ flex: 1, textAlign: "left" }}>{o.label}</span>
                      {!o.runnable && (
                        <span className="al-mono al-muted" style={{ fontSize: 10.5 }}>
                          Console
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {/* 1. QUY TRÌNH LMS 3 BƯỚC (Kho đề → Chấm chữa AI → Bài tập) */}
        <div
          role="tablist"
          aria-label="Luồng sản phẩm 3 bước"
          className="al-pg-steps"
        >
          {GROUPS.map((g) => {
            const opsForStep = PLAYGROUND_OPS.filter((o) => o.group === g.id);
            const active = group === g.id;
            return (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={active}
                className="al-pg-step"
                onClick={() => selectStep(g.id)}
              >
                <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong>{g.shortLabel}</strong>
                  <span className="al-mono al-muted" style={{ fontSize: 11.5 }}>
                    {opsForStep.length} API
                  </span>
                </span>
                <span className="al-muted" style={{ fontSize: 12 }}>
                  {g.id === "library"
                    ? "Writing · Speaking · Listening · Reading"
                    : g.id === "grading"
                      ? "Writing · Speaking · Band 4 tiêu chí"
                      : "Writing · Sinh & chấm bài luyện từ lỗi"}
                </span>
              </button>
            );
          })}
        </div>

        {/* 2. KỸ NĂNG TRONG BƯỚC ĐANG CHỌN */}
        <div
          role="tablist"
          aria-label="Kỹ năng IELTS trong bước hiện tại"
          className="al-pg-skills"
        >
          {SKILLS.filter((sk) =>
            PLAYGROUND_OPS.some((o) => o.group === group && o.skill === sk.id)
          ).map((sk) => {
            const count = PLAYGROUND_OPS.filter(
              (o) => o.group === group && o.skill === sk.id
            ).length;
            const active = skill === sk.id;
            return (
              <button
                key={sk.id}
                type="button"
                role="tab"
                aria-selected={active}
                className="al-pg-skill"
                onClick={() => selectSkill(sk.id)}
              >
                <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong>{sk.label}</strong>
                  <span className="al-mono al-muted" style={{ fontSize: 11.5 }}>
                    {count} API
                  </span>
                </span>
                <span className="al-muted" style={{ fontSize: 12 }}>
                  {group === "library"
                    ? "Đọc dữ liệu thật · miễn phí"
                    : group === "grading"
                      ? sk.id === "speaking"
                        ? "Chấm qua file audio (Console)"
                        : "Chấm AI · trả band & lỗi"
                      : "Tạo & chấm bài tập từ lỗi"}
                </span>
              </button>
            );
          })}
        </div>

        {/* 3. WORKSPACE FOR SELECTED STEP & API */}
        <div className="al-pg-workspace">
          {/* Sub-API picker inside the active step (only shown cleanly as compact pills) */}
          {stepOps.length > 1 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              {stepOps.map((op) => (
                <button
                  key={op.id}
                  type="button"
                  className="al-tab"
                  aria-pressed={selectedOp.id === op.id}
                  onClick={() => selectOp(op)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    minHeight: 34,
                    padding: "0 12px",
                    opacity: op.runnable ? 1 : 0.78,
                  }}
                >
                  <span
                    className="al-mono"
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: op.method === "GET" ? "#4ade80" : "#60a5fa",
                    }}
                  >
                    {op.method}
                  </span>
                  <span>{op.label}</span>
                  {!op.runnable && (
                    <span className="al-badge al-b-beta" style={{ fontSize: 10 }}>
                      Console
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Endpoint execution bar */}
          <div className="al-pg-bar">
            <div className="al-mono" style={{ fontSize: 13, overflowWrap: "anywhere", flex: "1 1 280px" }}>
              <strong style={{ color: selectedOp.method === "GET" ? "#4ade80" : "#60a5fa" }}>
                {selectedOp.method}
              </strong>{" "}
              <span>{resolveDisplayPath(selectedOp, paramValue)}</span>
              <span className="al-muted" style={{ marginLeft: 8, fontSize: 12 }}>
                · {selectedOp.ai ? "AI · tốn quota" : "Miễn phí"}
              </span>
              {result && (
                <span className="al-muted" style={{ fontSize: 12 }}>
                  {" · "}HTTP{" "}
                  <strong
                    style={{
                      color:
                        result.status >= 200 && result.status < 300
                          ? "#4ade80"
                          : "#f87171",
                    }}
                  >
                    {result.status}
                  </strong>
                  {result.latencyMs > 0 && <> · {result.latencyMs}ms</>}
                </span>
              )}
            </div>
            {selectedOp.runnable ? (
              <button
                type="button"
                disabled={running}
                className="al-btn al-btn-primary al-btn-sm"
                onClick={runLiveDemo}
              >
                {running ? "Đang gọi Sandbox…" : "▶ Gọi thử trên Sandbox"}
              </button>
            ) : (
              <a href="/app/console" className="al-btn al-btn-primary al-btn-sm">
                Mở Speaking trong Console →
              </a>
            )}
          </div>

          {selectedOp.note && (
            <p className="al-muted" style={{ margin: 0, fontSize: 13 }}>
              {selectedOp.note}
            </p>
          )}

          {/* Path Param */}
          {selectedOp.pathParam && selectedOp.runnable && (
            <label style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", fontSize: 13 }}>
              <span className="al-muted">
                {selectedOp.pathParam.label} (<code>{selectedOp.pathParam.name}</code>):
              </span>
              <input
                type="text"
                value={paramValue}
                placeholder={selectedOp.pathParam.placeholder}
                onChange={(e) =>
                  setParams((prev) => ({ ...prev, [selectedOp.id]: e.target.value }))
                }
                className="al-mono al-pg-input"
              />
            </label>
          )}

          {/* Editable POST JSON body */}
          {selectedOp.method === "POST" && selectedOp.runnable && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="al-muted" style={{ fontSize: 13 }}>
                  Request Body (JSON — sửa trực tiếp được)
                </span>
                {bodies[selectedOp.id] !== undefined && (
                  <button
                    type="button"
                    className="al-btn al-btn-line al-btn-sm"
                    style={{ minHeight: 28, padding: "0 10px", fontSize: 11.5 }}
                    onClick={() =>
                      setBodies((prev) => {
                        const next = { ...prev };
                        delete next[selectedOp.id];
                        return next;
                      })
                    }
                  >
                    Khôi phục mẫu
                  </button>
                )}
              </div>
              <textarea
                value={bodyText}
                onChange={(e) =>
                  setBodies((prev) => ({ ...prev, [selectedOp.id]: e.target.value }))
                }
                rows={7}
                spellCheck={false}
                className="al-mono al-pg-textarea"
              />
            </div>
          )}

          {clientError && (
            <p role="alert" style={{ margin: 0, fontSize: 13.5, color: "#f87171" }}>
              {clientError}
            </p>
          )}

          {/* View Mode Bar: Smart Preview | Raw JSON | cURL | Prompt AI */}
          <div className="al-pg-viewbar">
            <div role="tablist" aria-label="Chế độ xem" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {VIEW_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={viewMode === m.id}
                  className="al-tab"
                  style={{ minHeight: 34, padding: "0 12px", fontSize: 12.5 }}
                  onClick={() => setViewMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="al-btn al-btn-line al-btn-sm"
              style={{ minHeight: 34, padding: "0 12px", fontSize: 12 }}
              onClick={() => copy("view", copyableText)}
            >
              {label(
                "view",
                viewMode === "curl"
                  ? "Copy cURL"
                  : viewMode === "prompt"
                    ? "Copy prompt"
                    : "Copy JSON"
              )}
            </button>
          </div>

          {result?.note && (
            <p className="al-muted" style={{ margin: 0, fontSize: 13 }}>
              ✓ {result.note}
            </p>
          )}

          {/* Output Area */}
          {viewMode === "curl" ? (
            <pre className="al-mono al-pg-pre" data-testid="trial-text">
              {curlText}
            </pre>
          ) : viewMode === "prompt" ? (
            <pre className="al-mono al-pg-pre" data-testid="trial-text">
              {promptText}
            </pre>
          ) : !result ? (
            <pre className="al-mono al-pg-pre">
              {selectedOp.runnable
                ? `// Bấm "▶ Gọi thử trên Sandbox" để nhận dữ liệu thật từ ${resolvedEndpoint}\n// Host: https://sandbox.aihubproduction.com (API key được giữ an toàn trên server)`
                : `// ${selectedOp.note ?? "Endpoint này cần thử trong Developer Console."}\n// Chuyển sang tab "cURL" hoặc "Prompt AI" ở trên để xem mẫu gọi API.`}
            </pre>
          ) : viewMode === "json" ? (
            <pre className="al-mono al-pg-pre">
              {JSON.stringify(result.data, null, 2)}
            </pre>
          ) : (
            <PlaygroundPreview
              op={selectedOp}
              status={result.status}
              data={result.data}
              actions={{
                onPickTemplate(kind, item) {
                  if (kind === "task2") {
                    patchBody("writing_task2_grade", {
                      question: str(item.question),
                      topic: str(item.topic) || "general",
                    });
                    selectOp(PLAYGROUND_OPS.find((o) => o.id === "writing_task2_grade")!);
                  } else {
                    patchBody("writing_task1_grade", {
                      question: str(item.question),
                      chart_type: str(item.type_name) || "Bar Chart",
                      image_url: str(item.image_url),
                    });
                    selectOp(PLAYGROUND_OPS.find((o) => o.id === "writing_task1_grade")!);
                  }
                },
                onOpenTestDetail(targetOpId, id) {
                  setParams((p) => ({ ...p, [targetOpId]: id }));
                  selectOp(PLAYGROUND_OPS.find((o) => o.id === targetOpId)!);
                },
                onPracticeFromError(err) {
                  patchBody("micro_exercises", {
                    criterion: err.criterion,
                    error_code: err.error_code,
                    comments: [{ quote: err.quote, explanation: err.explanation }],
                  });
                  selectOp(PLAYGROUND_OPS.find((o) => o.id === "micro_exercises")!);
                },
                onGradeCreatedExercise(exId) {
                  setParams((p) => ({ ...p, practice_exercise_grade: exId }));
                  selectOp(
                    PLAYGROUND_OPS.find((o) => o.id === "practice_exercise_grade")!
                  );
                },
              }}
            />
          )}
        </div>

        <p role="status" aria-live="polite" className="al-sr-only">
          {copied && !copied.endsWith(":failed") ? "Đã copy vào clipboard" : ""}
        </p>
      </div>
    </section>
  );
}
