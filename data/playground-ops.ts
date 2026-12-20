import { WRITING_TASK2_REQUEST } from "@/data/writing-task2-request";

/**
 * The EduAI Sandbox API operations the landing playground can call, grouped
 * both by 4 IELTS skills (Writing, Speaking, Listening, Reading) and by
 * 3 product groups (Kho đề IELTS, Chấm chữa IELTS, Bài tập IELTS) per API
 * Reference v2.
 * Client-safe: no secrets. The server route re-checks every id against this
 * list, so the browser can only ask for what is declared here.
 */
export type PlaygroundGroup = "library" | "grading" | "exercises";
export type PlaygroundSkill = "writing" | "speaking" | "listening" | "reading";

export type PlaygroundOp = {
  id: string;
  skill: PlaygroundSkill;
  group: PlaygroundGroup;
  label: string;
  method: "GET" | "POST";
  /** `{id}` / `{exercise_id}` is replaced by `pathParam`. */
  path: string;
  /** Sends work to the AI service (costs quota); reads are free. */
  ai: boolean;
  /** False when the call needs a file (audio) a landing page cannot take. */
  runnable: boolean;
  pathParam?: { name: string; label: string; placeholder: string };
  body?: unknown;
  note?: string;
};

export const SKILLS: {
  id: PlaygroundSkill;
  label: string;
  sub: string;
}[] = [
  { id: "writing", label: "Writing", sub: "Kho đề · Chấm AI · Bài tập" },
  { id: "speaking", label: "Speaking", sub: "Kho đề · Chấm AI" },
  { id: "listening", label: "Listening", sub: "Kho đề chuẩn" },
  { id: "reading", label: "Reading", sub: "Kho đề chuẩn" },
];

export const GROUPS: {
  id: PlaygroundGroup;
  step: number;
  label: string;
  shortLabel: string;
  hint: string;
}[] = [
  {
    id: "library",
    step: 1,
    label: "Kho đề IELTS",
    shortLabel: "1. Kho đề",
    hint: "Đề Writing, câu hỏi Speaking, đề Listening và Reading. Đọc dữ liệu thật, miễn phí.",
  },
  {
    id: "grading",
    step: 2,
    label: "Chấm chữa IELTS",
    shortLabel: "2. Chấm chữa AI",
    hint: "Chấm band 4 tiêu chí và bắt từng lỗi cụ thể. Mỗi lượt chấm dùng quota thật.",
  },
  {
    id: "exercises",
    step: 3,
    label: "Bài tập IELTS",
    shortLabel: "3. Bài tập",
    hint: "Sinh bài tập từ lỗi của học viên rồi chấm câu trả lời. Mỗi lượt dùng quota thật.",
  },
];

const COMMENTS_GRA = [
  {
    quote: "The number of endangered species are increasing.",
    explanation: "The singular subject phrase requires a singular verb.",
  },
];
const COMMENTS_CC = [
  {
    quote: "People should protect forests. Because forests are important.",
    explanation: "The ideas are connected with a sentence fragment.",
  },
];
const ENV_PROMPT =
  "Some people believe communities should protect the natural environment. Discuss the problems and possible solutions.";
const ERROR_GRA = {
  criterion: "grammatical_range_accuracy",
  error_code: "GRA02",
  prompt: ENV_PROMPT,
  question_type: "problem_solution",
  comments: COMMENTS_GRA,
};
const ERROR_CC = {
  criterion: "coherence_cohesion",
  error_code: "CC03",
  prompt: ENV_PROMPT,
  question_type: "problem_solution",
  comments: COMMENTS_CC,
};

const TASK1_SAMPLE_BODY = {
  question:
    "The chart below shows the employment rates across six countries in 1995 and 2005. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
  chart_type: "Bar Chart",
  image_url:
    "https://s3.wispace.app/wispace/uploads/task1-images/20260228_091404_32d71a81-498e-42aa-b2fc-c78d23e05e70.png",
  essay:
    "The bar chart compares employment rates in six countries in 1995 and 2005. Overall, employment rose across all six nations over the ten-year period, with Iceland and Switzerland consistently recording the highest rates while Australia and New Zealand showed notable gains. In 1995, Switzerland led with around 75% of its working-age population employed, followed closely by Iceland and the United Kingdom. By 2005, Iceland overtook Switzerland to reach the highest level at over 80%, and employment in the remaining countries also climbed steadily.",
  language: "vi",
};

export const PLAYGROUND_OPS: PlaygroundOp[] = [
  // Kho đề IELTS (8)
  {
    id: "writing_task1_templates",
    skill: "writing",
    group: "library",
    label: "Đề Writing Task 1",
    method: "GET",
    path: "/v2/ielts/writing/task1/templates",
    ai: false,
    runnable: true,
  },
  {
    id: "writing_task2_templates",
    skill: "writing",
    group: "library",
    label: "Đề Writing Task 2",
    method: "GET",
    path: "/v2/ielts/writing/task2/templates",
    ai: false,
    runnable: true,
  },
  {
    id: "speaking_library",
    skill: "speaking",
    group: "library",
    label: "Chủ đề Speaking",
    method: "GET",
    path: "/v2/ielts/speaking/library",
    ai: false,
    runnable: true,
  },
  {
    id: "speaking_questions",
    skill: "speaking",
    group: "library",
    label: "Câu hỏi Speaking",
    method: "GET",
    path: "/v2/ielts/speaking/questions",
    ai: false,
    runnable: true,
  },
  {
    id: "listening_tests",
    skill: "listening",
    group: "library",
    label: "Danh sách đề Listening",
    method: "GET",
    path: "/v2/ielts/listening/tests",
    ai: false,
    runnable: true,
  },
  {
    id: "listening_test",
    skill: "listening",
    group: "library",
    label: "Chi tiết đề Listening",
    method: "GET",
    path: "/v2/ielts/listening/tests/{id}",
    ai: false,
    runnable: true,
    pathParam: { name: "id", label: "ID đề", placeholder: "4" },
  },
  {
    id: "reading_tests",
    skill: "reading",
    group: "library",
    label: "Danh sách đề Reading",
    method: "GET",
    path: "/v2/ielts/reading/tests",
    ai: false,
    runnable: true,
  },
  {
    id: "reading_test",
    skill: "reading",
    group: "library",
    label: "Chi tiết đề Reading",
    method: "GET",
    path: "/v2/ielts/reading/tests/{id}",
    ai: false,
    runnable: true,
    pathParam: { name: "id", label: "ID đề", placeholder: "32" },
  },

  // Chấm chữa IELTS (5)
  {
    id: "writing_task2_grade",
    skill: "writing",
    group: "grading",
    label: "Chấm Writing Task 2",
    method: "POST",
    path: "/v2/ielts/writing/task2/grade",
    ai: true,
    runnable: true,
    body: WRITING_TASK2_REQUEST,
  },
  {
    id: "writing_task1_grade",
    skill: "writing",
    group: "grading",
    label: "Chấm Writing Task 1",
    method: "POST",
    path: "/v2/ielts/writing/task1/grade",
    ai: true,
    runnable: true,
    note: "Đề và biểu đồ mẫu lấy từ Kho đề Task 1 (hoặc bấm 'Chấm đề này' từ bước Kho đề).",
    body: TASK1_SAMPLE_BODY,
  },
  {
    id: "speaking_questions_grade",
    skill: "speaking",
    group: "grading",
    label: "Chấm Speaking (câu hỏi)",
    method: "POST",
    path: "/v2/ielts/speaking/questions/grade",
    ai: true,
    runnable: false,
    note: "Cần file ghi âm (.wav / .mp3) tải lên trước. Thử trực tiếp trong Console.",
  },
  {
    id: "speaking_parts_grade",
    skill: "speaking",
    group: "grading",
    label: "Chấm Speaking (phần thi)",
    method: "POST",
    path: "/v2/ielts/speaking/parts/grade",
    ai: true,
    runnable: false,
    note: "Tổng hợp từ kết quả chấm từng câu Speaking. Thử trong Console.",
  },
  {
    id: "speaking_tests_grade",
    skill: "speaking",
    group: "grading",
    label: "Chấm Speaking (cả bài thi)",
    method: "POST",
    path: "/v2/ielts/speaking/tests/grade",
    ai: true,
    runnable: false,
    note: "Chấm trọn bài Speaking 3 phần từ các bản ghi âm. Thử trong Console.",
  },

  // Bài tập IELTS (4)
  {
    id: "micro_exercises",
    skill: "writing",
    group: "exercises",
    label: "Tạo bài tập nhỏ",
    method: "POST",
    path: "/v2/ielts/writing/micro-exercises",
    ai: true,
    runnable: true,
    body: {
      topic: "Environmental protection",
      writing_task: 2,
      criterion: ERROR_GRA.criterion,
      error_code: ERROR_GRA.error_code,
      prompt: ERROR_GRA.prompt,
      question_type: ERROR_GRA.question_type,
      comments: COMMENTS_GRA,
      exercise_type: "multiple_choice_single",
    },
  },
  {
    id: "long_writing_exercises",
    skill: "writing",
    group: "exercises",
    label: "Tạo bài viết dài",
    method: "POST",
    path: "/v2/ielts/writing/long-writing-exercises",
    ai: true,
    runnable: true,
    body: {
      topic: "Environmental protection",
      writing_task: 2,
      errors: [ERROR_CC, ERROR_GRA],
    },
  },
  {
    id: "micro_exercises_grade",
    skill: "writing",
    group: "exercises",
    label: "Chấm bài tập nhỏ",
    method: "POST",
    path: "/v2/ielts/writing/micro-exercises/grade",
    ai: true,
    runnable: true,
    body: {
      exercise_type: "short_writing",
      instruction: "Viết lại câu cho đúng ngữ pháp.",
      question_no: 1,
      question_text: "The number of endangered species are increasing.",
      question_image: null,
      hint: ["Chủ ngữ số ít 'The number of ...' đi với động từ số ít"],
      sample_answer: "The number of endangered species is increasing.",
      ai_grading_rubric: "Đúng ngữ pháp hòa hợp chủ - vị, giữ nguyên nghĩa.",
      note: "",
      user_answer: "The number of endangered species is increasing.",
    },
  },
  {
    id: "practice_exercise_grade",
    skill: "writing",
    group: "exercises",
    label: "Chấm một câu của bài đã tạo",
    method: "POST",
    path: "/v2/ielts/writing/practice-exercises/{exercise_id}/grades",
    ai: true,
    runnable: true,
    pathParam: {
      name: "exercise_id",
      label: "ID bài tập",
      placeholder: "lấy từ kết quả Tạo bài tập",
    },
    body: {
      question_no: 1,
      user_answer: "The number of endangered species is increasing.",
    },
  },
];

export const PLAYGROUND_LIMITS = {
  /** Per IP, per UTC day. Reads are free, AI calls use real Sandbox quota. */
  readPerIp: 60,
  aiPerIp: 3,
  aiShared: 30,
} as const;

export function findOp(id: unknown) {
  return PLAYGROUND_OPS.find((op) => op.id === id);
}

export function resolveDisplayPath(op: PlaygroundOp, param: string) {
  if (!op.pathParam) return op.path;
  const trimmed = param.trim();
  return op.path.replace(
    `{${op.pathParam.name}}`,
    trimmed || `<${op.pathParam.name}>`
  );
}

export function buildOpCurl(
  op: PlaygroundOp,
  param: string,
  bodyText: string,
  apiKey?: string | null
) {
  const path = resolveDisplayPath(op, param);
  const key = apiKey || "<KEY_SANDBOX_CUA_BAN>";
  const lines = [
    `curl ${op.method === "POST" ? "-X POST " : ""}https://sandbox.aihubproduction.com${path} \\`,
    `  -H 'X-API-Key: ${key}' \\`,
    `  -H 'X-User-Identity: demo-user-1'`,
  ];
  if (op.method === "POST") {
    lines[lines.length - 1] += " \\";
    lines.push(
      `  -H "Idempotency-Key: $(uuidgen)" \\`,
      `  -H 'Content-Type: application/json' \\`,
      `  -d '${(bodyText || "{}").replace(/'/g, `'\\''`)}'`
    );
  }
  return lines.join("\n");
}

export function buildOpPrompt(
  op: PlaygroundOp,
  param: string,
  bodyText: string,
  apiKey?: string | null
) {
  const path = resolveDisplayPath(op, param);
  const groupLabel = GROUPS.find((g) => g.id === op.group)?.label ?? op.group;
  const keyLine = apiKey
    ? `- X-API-Key: ${apiKey} (Sandbox)`
    : `- X-API-Key: process.env.EDUAI_SANDBOX_API_KEY`;
  const parts = [
    `Bạn là trợ lý tích hợp EduAI IELTS API (${groupLabel} · ${op.label}).`,
    `Endpoint: ${op.method} https://sandbox.aihubproduction.com${path}`,
    `Headers bắt buộc:`,
    keyLine,
    `- X-User-Identity: <mã học viên ẩn danh>`,
    ...(op.method === "POST"
      ? [`- Idempotency-Key: <UUID v4 mỗi lần gửi>`, `- Content-Type: application/json`]
      : []),
    ...(op.method === "POST" && bodyText.trim()
      ? ["", "Request body mẫu:", bodyText.trim()]
      : []),
    "",
    "Hãy viết hàm TypeScript gọi endpoint này từ backend (không lộ API key ra browser), xử lý lỗi 400/429 và trả về dữ liệu đã chuẩn hóa.",
  ];
  return parts.join("\n");
}
