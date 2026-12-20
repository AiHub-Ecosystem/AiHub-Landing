import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test("homepage owns its assets and links into the application", async ({
  page,
  request,
}) => {
  const failures: string[] = [];
  page.on("response", (response) => {
    if (response.status() >= 400) failures.push(response.url());
  });
  await page.goto("/");
  await expect(page).toHaveTitle("EduAI — Luyện viết IELTS thông minh hơn");
  await expect(
    page.getByRole("heading", { level: 1, name: /chuẩn giám khảo/ })
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Bắt đầu miễn phí/ })
  ).toHaveAttribute("href", "/app/register");
  await expect(
    page.getByRole("link", { name: /Dùng thử key ngay/ })
  ).toHaveAttribute("href", "#dung-thu");
  await page.evaluate(() => document.fonts.ready);
  expect(failures).toEqual([]);
  expect(await page.locator('[src^="/app/"]').count()).toBe(0);

  const css = readFileSync("public/meltano-source.css", "utf8");
  const resources = new Set(
    [...css.matchAll(/url\(["']?(\/[^"')\s]+)["']?\)/g)].map((m) => m[1])
  );
  for (const resource of resources) {
    const response = await request.get(resource);
    expect(response.ok(), resource).toBeTruthy();
  }
});

test("legacy links preserve tokens and response headers", async ({
  request,
}) => {
  for (const route of ["verify-email", "reset-password"]) {
    const query = "?token=old%2Btoken&returnTo=%2Fapp%2Fconsole";
    const response = await request.get(`/${route}${query}`, {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(308);
    const location = new URL(response.headers().location!);
    expect(location.pathname + location.search).toBe(`/app/${route}${query}`);
    expect(response.headers()["referrer-policy"]).toBe("no-referrer");
    expect(response.headers()["cache-control"]).toContain("no-store");
  }
  for (const [path, destination] of [
    ["/specs", "/app/product"],
    ["/product/example?source=landing", "/app/product/example?source=landing"],
    ["/login", "/app/login"],
  ]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers().location).toBe(destination);
  }
});
