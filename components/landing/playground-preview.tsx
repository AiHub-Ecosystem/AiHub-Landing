"use client";

import type { PlaygroundOp } from "@/data/playground-ops";

const asRecord = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};

const str = (v: unknown) => (typeof v === "string" ? v : "");
const idStr = (v: unknown) =>
  typeof v === "string" || typeof v === "number" ? String(v) : "";

export function extractExerciseId(payload: unknown): string {
  const data = asRecord(asRecord(payload).data);
  const meta = asRecord(data.meta);
  const exercise = asRecord(data.exercise);
  return (
    idStr(data.exercise_id) ||
    idStr(data.id) ||
    idStr(meta.id) ||
    idStr(exercise.id)
  );
}

function findFirstArray(payload: unknown) {
  const data = asRecord(asRecord(payload).data);
  for (const [name, value] of Object.entries(data)) {
    if (Array.isArray(value)) {
      return { name, items: value.map(asRecord) };
    }
  }
  return null;
}

export type PreviewActions = {
  onPickTemplate: (kind: "task1" | "task2", item: Record<string, unknown>) => void;
  onOpenTestDetail: (targetOpId: "listening_test" | "reading_test", id: string) => void;
  onPracticeFromError: (err: {
    criterion: string;
    error_code: string;
    quote: string;
    explanation: string;
  }) => void;
  onGradeCreatedExercise: (exerciseId: string) => void;
};

export function PlaygroundPreview({
  op,
  status,
  data,
  actions,
}: {
  op: PlaygroundOp;
  status: number;
  data: unknown;
  actions: PreviewActions;
}) {
  if (status < 200 || status >= 300) {
    const err = asRecord(asRecord(data).error);
    return (
      <div className="al-pg-notice al-pg-notice-err">
        <div className="al-mono" style={{ fontSize: 12, color: "#f87171" }}>
          HTTP {status} · {str(err.code) || "ERROR"}
        </div>
        <p style={{ fontSize: 13.5, margin: 0 }}>
          {str(err.message) || "Không gọi được API. Chuyển sang tab Raw JSON để xem chi tiết."}
        </p>
      </div>
    );
  }

  const root = asRecord(asRecord(data).data);

  // 1. Kho đề IELTS — list endpoints
  if (op.group === "library") {
    const list = findFirstArray(data);
    if (list && list.items.length > 0 && !op.pathParam) {
      const templateKind =
        op.id === "writing_task1_templates"
          ? "task1"
          : op.id === "writing_task2_templates"
            ? "task2"
            : null;
      const detailTarget =
        op.id === "listening_tests"
          ? "listening_test"
          : op.id === "reading_tests"
            ? "reading_test"
            : null;

      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="al-mono al-muted" style={{ fontSize: 12 }}>
            Trả về {list.items.length} mục từ Kho đề thật (hiển thị 6 mục đầu)
          </div>
          <ul className="al-pg-list" aria-label="Danh sách từ Kho đề">
            {list.items.slice(0, 6).map((item, idx) => {
              const rawId = idStr(item.id) || idStr(item.question_id);
              const title =
                str(item.title) ||
                str(item.prompt_text) ||
                str(item.question) ||
                str(item.topic) ||
                `Mục #${idx + 1}`;
              const metaParts = [
                str(item.type_name),
                str(item.topic) && str(item.topic) !== title ? str(item.topic) : "",
                str(item.part) ? `Part ${str(item.part)}` : "",
                str(item.source_name) || str(item.source),
                str(item.difficulty),
                typeof item.total_questions === "number"
                  ? `${item.total_questions} câu`
                  : "",
              ].filter(Boolean);

              return (
                <li key={`${idx}-${rawId}`} className="al-pg-item">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, lineHeight: "20px" }}>
                      {title.length > 150 ? `${title.slice(0, 150)}…` : title}
                    </div>
                    {metaParts.length > 0 && (
                      <div className="al-mono al-muted" style={{ fontSize: 11.5, marginTop: 3 }}>
                        {metaParts.join(" · ")}
                        {rawId ? ` · #${rawId}` : ""}
                      </div>
                    )}
                  </div>
                  {templateKind && (
                    <button
                      type="button"
                      className="al-btn al-btn-primary al-btn-sm"
                      onClick={() => actions.onPickTemplate(templateKind, item)}
                    >
                      Chấm đề này →
                    </button>
                  )}
                  {detailTarget && rawId && (
                    <button
                      type="button"
                      className="al-btn al-btn-line al-btn-sm"
                      onClick={() => actions.onOpenTestDetail(detailTarget, rawId)}
                    >
                      Xem chi tiết →
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      );
    }

    // Detail endpoint (Listening / Reading test)
    const testObj = asRecord(root.test ?? root);
    const parts = Array.isArray(testObj.parts) ? testObj.parts.map(asRecord) : [];
    if (str(testObj.title) || parts.length > 0) {
      return (
        <div className="al-pg-card">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{str(testObj.title) || op.label}</div>
              <div className="al-mono al-muted" style={{ fontSize: 12, marginTop: 4 }}>
                {[
                  str(testObj.source),
                  typeof testObj.total_questions === "number"
                    ? `${testObj.total_questions} câu hỏi`
                    : "",
                  typeof testObj.estimated_minutes === "number"
                    ? `${testObj.estimated_minutes} phút`
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </div>
            <span className="al-badge al-b-stable">{parts.length} phần thi</span>
          </div>
          {parts.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
              {parts.slice(0, 6).map((p, i) => (
                <span key={i} className="al-panel al-pill" style={{ fontSize: 12 }}>
                  {str(p.title) || `Part ${idStr(p.part_number) || i + 1}`}
                </span>
              ))}
            </div>
          )}
        </div>
      );
    }
  }

  // 2. Chấm chữa IELTS
  if (op.group === "grading") {
    const overall =
      root.overall_band ??
      asRecord(root.scores).overall_band ??
      asRecord(root.band_scores).overall;
    const criteriaRaw = asRecord(
      root.criteria ?? root.criterion_scores ?? root.band_scores ?? root.scores
    );
    const criteriaEntries = Object.entries(criteriaRaw)
      .filter(([, v]) => typeof v === "number" || typeof v === "string" || typeof asRecord(v).band === "number")
      .slice(0, 4);

    if (overall !== undefined || criteriaEntries.length > 0) {
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="al-pg-bands">
            {overall !== undefined && (
              <div className="al-pg-band al-pg-band-main">
                <span className="al-mono al-muted" style={{ fontSize: 11 }}>
                  OVERALL BAND
                </span>
                <strong>{String(overall)}</strong>
              </div>
            )}
            {criteriaEntries.map(([k, v]) => {
              const score =
                typeof v === "number" || typeof v === "string"
                  ? String(v)
                  : String(asRecord(v).band ?? asRecord(v).score ?? "—");
              return (
                <div key={k} className="al-pg-band">
                  <span className="al-mono al-muted" style={{ fontSize: 11 }}>
                    {k}
                  </span>
                  <strong>{score}</strong>
                </div>
              );
            })}
          </div>
          <div className="al-pg-item">
            <div style={{ flex: 1, fontSize: 13.5 }}>
              <strong>Bước tiếp theo:</strong> Chuyển lỗi ngữ pháp từ bài chấm này sang sinh bài tập luyện cá nhân hoá.
            </div>
            <button
              type="button"
              className="al-btn al-btn-primary al-btn-sm"
              onClick={() =>
                actions.onPracticeFromError({
                  criterion: "grammatical_range_accuracy",
                  error_code: "GRA02",
                  quote: "The number of endangered species are increasing.",
                  explanation: "Chủ ngữ số ít 'The number of...' đi với động từ số ít.",
                })
              }
            >
              Sinh bài tập từ lỗi này →
            </button>
          </div>
        </div>
      );
    }
  }

  // 3. Bài tập IELTS
  if (op.group === "exercises") {
    const meta = asRecord(root.meta);
    const exId = extractExerciseId(data);
    const questions = Array.isArray(root.exercise)
      ? root.exercise.map(asRecord)
      : Array.isArray(root.questions)
        ? root.questions.map(asRecord)
        : [];
    if (exId || str(meta.instruction) || questions.length > 0) {
      return (
        <div className="al-pg-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div className="al-mono" style={{ fontSize: 12, color: "var(--al-focus)" }}>
              {[
                exId ? `ID: ${exId}` : "",
                str(meta.error_code),
                str(meta.difficulty),
                questions.length > 0 ? `${questions.length} câu` : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
            {exId && op.id !== "practice_exercise_grade" && (
              <button
                type="button"
                className="al-btn al-btn-primary al-btn-sm"
                onClick={() => actions.onGradeCreatedExercise(exId)}
              >
                Chấm câu trong bài này →
              </button>
            )}
          </div>
          {str(meta.instruction) && (
            <p style={{ fontSize: 14, fontWeight: 600, margin: "8px 0 0" }}>
              {str(meta.instruction)}
            </p>
          )}
          {str(meta.rationale_for_exercise) && (
            <p className="al-muted" style={{ fontSize: 13, margin: "4px 0 0" }}>
              {str(meta.rationale_for_exercise)}
            </p>
          )}
          {questions.length > 0 && (
            <ul className="al-pg-list" style={{ marginTop: 10 }}>
              {questions.slice(0, 3).map((q, i) => (
                <li key={i} className="al-pg-item">
                  <span style={{ fontSize: 13.5, lineHeight: "20px" }}>
                    <strong>Câu {idStr(q.question_no) || i + 1}:</strong>{" "}
                    {str(q.question_text) || str(q.prompt) || str(q.instruction)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }
  }

  // Fallback: raw JSON
  return (
    <pre className="al-mono al-pg-pre">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}
