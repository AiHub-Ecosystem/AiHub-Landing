import { NextResponse } from "next/server";
import { findOp, PLAYGROUND_LIMITS } from "@/data/playground-ops";
import {
  callSandbox,
  readSandboxConfig,
  reserve,
  resolvePath,
  validateBody,
} from "@/lib/eduai-sandbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function noStore(payload: unknown, status: number, headers: HeadersInit = {}) {
  return NextResponse.json(payload, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}

function fail(status: number, code: string, message: string) {
  return noStore({ error: { code, message, retryable: false } }, status);
}

function clientIp(request: Request) {
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim();
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",").at(-1)!.trim();
  return "unknown";
}

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Landing playground proxy: one allow-listed Sandbox call per request, made
 * with the server-held Sandbox key. Body: { op, param?, body? }.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return fail(403, "FORBIDDEN", "Yêu cầu không hợp lệ.");

  const config = readSandboxConfig();
  if (!config)
    return fail(
      503,
      "DEMO_NOT_CONFIGURED",
      "Demo tạm thời chưa sẵn sàng. Vui lòng thử lại sau."
    );

  let input: { op?: unknown; param?: unknown; body?: unknown };
  try {
    const text = await request.text();
    if (text.length > 40_000) throw new Error("too large");
    input = JSON.parse(text);
  } catch {
    return fail(400, "INVALID_REQUEST", "Yêu cầu không hợp lệ.");
  }

  const op = findOp(input.op);
  if (!op || !op.runnable)
    return fail(400, "UNKNOWN_OPERATION", "API này không chạy được ở đây.");
  const path = resolvePath(op, input.param);
  if (!path) return fail(400, "INVALID_REQUEST", "Thiếu hoặc sai mã ID.");
  const body = validateBody(op, input.body);
  if (!body.ok) return fail(400, "INVALID_REQUEST", "Body JSON không hợp lệ.");

  const ip = clientIp(request);
  const slot = reserve(ip, op.ai);
  if (slot.refused) {
    return noStore(
      {
        error: {
          code: "DEMO_LIMIT_REACHED",
          message:
            slot.refused === "ip"
              ? `Bạn đã dùng hết lượt demo hôm nay (${op.ai ? PLAYGROUND_LIMITS.aiPerIp + " lượt chấm AI" : PLAYGROUND_LIMITS.readPerIp + " lượt đọc"}). Đăng ký để nhận key riêng.`
              : "Demo chấm AI hôm nay đã hết lượt dùng chung. Đăng ký để nhận key riêng.",
          retryable: false,
        },
      },
      429,
      { "X-Demo-Remaining": "0" }
    );
  }

  try {
    const result = await callSandbox(op, path, body.text, ip, config);
    // Rejected before reaching the AI service: nothing was spent.
    if (result.status === 400 || result.status === 404) slot.release?.();
    return noStore(
      {
        endpoint: `${op.method} ${path}`,
        status: result.status,
        latency_ms: result.latencyMs,
        data: result.data,
      },
      200,
      { "X-Demo-Remaining": String(slot.remaining) }
    );
  } catch {
    slot.release?.();
    return fail(
      504,
      "UPSTREAM_UNAVAILABLE",
      "Không gọi được Sandbox lúc này. Vui lòng thử lại."
    );
  }
}
