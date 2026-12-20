import { afterEach, describe, expect, it } from "vitest";
import {
  buildOpCurl,
  buildOpPrompt,
  GROUPS,
  PLAYGROUND_OPS,
  SKILLS,
  findOp,
} from "@/data/playground-ops";
import {
  readSandboxConfig,
  resolvePath,
  validateBody,
} from "@/lib/eduai-sandbox";

const ORIG_KEY = process.env.EDUAI_SANDBOX_API_KEY;
const ORIG_BASE = process.env.EDUAI_SANDBOX_BASE_URL;

afterEach(() => {
  if (ORIG_KEY === undefined) delete process.env.EDUAI_SANDBOX_API_KEY;
  else process.env.EDUAI_SANDBOX_API_KEY = ORIG_KEY;
  if (ORIG_BASE === undefined) delete process.env.EDUAI_SANDBOX_BASE_URL;
  else process.env.EDUAI_SANDBOX_BASE_URL = ORIG_BASE;
});

describe("EduAI Sandbox playground catalog", () => {
  it("covers all 4 IELTS skills and all 3 product groups", () => {
    expect(SKILLS.map((s) => s.id)).toEqual([
      "writing",
      "speaking",
      "listening",
      "reading",
    ]);
    for (const sk of SKILLS) {
      expect(PLAYGROUND_OPS.filter((o) => o.skill === sk.id).length).toBeGreaterThan(0);
    }
    expect(GROUPS.map((g) => g.id)).toEqual(["library", "grading", "exercises"]);
    for (const g of GROUPS) {
      expect(PLAYGROUND_OPS.filter((o) => o.group === g.id).length).toBeGreaterThan(0);
    }
  });

  it("provides non-empty sample bodies for every runnable POST operation", () => {
    const runnablePosts = PLAYGROUND_OPS.filter(
      (o) => o.method === "POST" && o.runnable
    );
    expect(runnablePosts.length).toBeGreaterThanOrEqual(6);
    for (const op of runnablePosts) {
      expect(validateBody(op, op.body).ok).toBe(true);
    }
  });

  it("generates dynamic cURL and AI prompt matching the selected endpoint", () => {
    const op = findOp("listening_test")!;
    const curl = buildOpCurl(op, "4", "");
    expect(curl).toContain("https://sandbox.aihubproduction.com/v2/ielts/listening/tests/4");
    expect(curl).toContain("X-API-Key:");

    const postOp = findOp("micro_exercises")!;
    const prompt = buildOpPrompt(postOp, "", '{"topic":"education"}');
    expect(prompt).toContain("POST https://sandbox.aihubproduction.com/v2/ielts/writing/micro-exercises");
    expect(prompt).toContain("Idempotency-Key");
  });

  it("resolves path params safely and rejects traversal", () => {
    const op = findOp("listening_test")!;
    expect(resolvePath(op, "4")).toBe("/v2/ielts/listening/tests/4");
    expect(resolvePath(op, "../etc")).toBeNull();
    expect(resolvePath(op, "")).toBeNull();
  });

  it("refuses non-sandbox keys and non-sandbox hosts", () => {
    process.env.EDUAI_SANDBOX_API_KEY = "aihub_live_123456789012345678901234567890";
    process.env.EDUAI_SANDBOX_BASE_URL = "https://sandbox.aihubproduction.com";
    expect(readSandboxConfig()).toBeNull();

    process.env.EDUAI_SANDBOX_API_KEY = "aihub_sandbox_123456789012345678901234567890";
    process.env.EDUAI_SANDBOX_BASE_URL = "https://api.aihubproduction.com";
    expect(readSandboxConfig()).toBeNull();

    process.env.EDUAI_SANDBOX_BASE_URL = "https://sandbox.aihubproduction.com";
    expect(readSandboxConfig()).toEqual({
      key: "aihub_sandbox_123456789012345678901234567890",
      base: "https://sandbox.aihubproduction.com",
    });
  });
});
