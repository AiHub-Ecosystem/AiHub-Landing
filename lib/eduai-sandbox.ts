import { createHash, randomUUID } from "node:crypto";
import {
  findOp,
  PLAYGROUND_LIMITS,
  type PlaygroundOp,
} from "@/data/playground-ops";

/**
 * Server-only gateway from the landing playground to the EduAI Sandbox API.
 * The key stays in the environment and never reaches the browser.
 */
const PATH_PARAM = /^[A-Za-z0-9_-]{1,80}$/;
const MAX_BODY_CHARS = 30_000;

export function readSandboxConfig() {
  const key = process.env.EDUAI_SANDBOX_API_KEY?.trim() ?? "";
  const base = (
    process.env.EDUAI_SANDBOX_BASE_URL ?? "https://sandbox.aihubproduction.com"
  ).replace(/\/+$/, "");
  // A Production key would spend real money from a public page.
  if (!/^aihub_sandbox_[A-Za-z0-9_-]{20,}$/.test(key)) return null;
  if (!/^https:\/\/sandbox\.|^http:\/\/(localhost|127\.0\.0\.1)/.test(base))
    return null;
  return { key, base };
}

export function resolvePath(op: PlaygroundOp, param: unknown) {
  if (!op.pathParam) return op.path;
  if (typeof param !== "string" || !PATH_PARAM.test(param)) return null;
  return op.path.replace(`{${op.pathParam.name}}`, encodeURIComponent(param));
}

export function validateBody(op: PlaygroundOp, body: unknown) {
  if (op.method === "GET") return { ok: true as const, text: undefined };
  if (typeof body !== "object" || body === null || Array.isArray(body))
    return { ok: false as const };
  const text = JSON.stringify(body);
  if (text.length > MAX_BODY_CHARS) return { ok: false as const };
  return { ok: true as const, text };
}

/** A stable, anonymous id per visitor, accepted as a Declared User ID. */
export function visitorId(ip: string) {
  const salt = process.env.EDUAI_SANDBOX_API_KEY ?? "landing";
  return `landing-${createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 20)}`;
}

type Counter = { day: string; read: number; ai: number };
const perIp = new Map<string, Counter>();
const shared = { day: "", ai: 0 };

const today = () => new Date().toISOString().slice(0, 10);

function counterFor(ip: string) {
  const day = today();
  const c = perIp.get(ip);
  if (c && c.day === day) return c;
  const fresh = { day, read: 0, ai: 0 };
  perIp.set(ip, fresh);
  if (perIp.size > 5000) perIp.clear();
  return fresh;
}

/** Reserves one call. Returns the refusal, or a `release` to undo it. */
export function reserve(ip: string, ai: boolean) {
  const c = counterFor(ip);
  if (shared.day !== c.day) {
    shared.day = c.day;
    shared.ai = 0;
  }
  if (ai) {
    if (c.ai >= PLAYGROUND_LIMITS.aiPerIp)
      return { refused: "ip" as const, remaining: 0 };
    if (shared.ai >= PLAYGROUND_LIMITS.aiShared)
      return { refused: "shared" as const, remaining: 0 };
    c.ai += 1;
    shared.ai += 1;
  } else {
    if (c.read >= PLAYGROUND_LIMITS.readPerIp)
      return { refused: "ip" as const, remaining: 0 };
    c.read += 1;
  }
  return {
    refused: null,
    remaining: ai
      ? PLAYGROUND_LIMITS.aiPerIp - c.ai
      : PLAYGROUND_LIMITS.readPerIp - c.read,
    release() {
      if (ai) {
        c.ai = Math.max(0, c.ai - 1);
        shared.ai = Math.max(0, shared.ai - 1);
      } else c.read = Math.max(0, c.read - 1);
    },
  };
}

export async function callSandbox(
  op: PlaygroundOp,
  path: string,
  bodyText: string | undefined,
  ip: string,
  config: { key: string; base: string }
) {
  const started = Date.now();
  const res = await fetch(`${config.base}${path}`, {
    method: op.method,
    headers: {
      Accept: "application/json",
      "X-API-Key": config.key,
      "X-User-Identity": visitorId(ip),
      "X-Correlation-Id": `landing_${randomUUID()}`,
      ...(op.method === "POST"
        ? {
            "Content-Type": "application/json",
            "Idempotency-Key": randomUUID(),
          }
        : {}),
    },
    body: bodyText,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(op.ai ? 100_000 : 20_000),
  });
  const text = await res.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    data = { error: { code: "BAD_UPSTREAM", message: "Phản hồi không hợp lệ." } };
  }
  return { status: res.status, latencyMs: Date.now() - started, data };
}

export { findOp };
