import { expect, test } from "@playwright/test";
import { waitForHydration } from "./hydration";

test("Home renders the landing with its own nav and hides the shared site chrome", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: /chuẩn giám khảo/ })
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Chính" })).toBeVisible();
  // The mirror header and footer stay in the DOM but must not show.
  await expect(page.locator("header:not(.al-nav-bar)")).toBeHidden();
  await expect(page.locator("footer:not(.al-footer)")).toBeHidden();
});

test("Product tabs switch on click and on arrow keys", async ({ page }) => {
  await page.goto("/");
  await waitForHydration(page);
  const tabs = page.getByRole("tablist", { name: "Sản phẩm" });
  await page
    .getByRole("button", { name: "Tạm dừng tự chuyển sản phẩm" })
    .click();

  await tabs.getByRole("tab", { name: /Chấm Speaking/ }).click();
  await expect(
    tabs.getByRole("tab", { name: /Chấm Speaking/ })
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("tabpanel").getByRole("heading", { name: "Chấm Speaking" })
  ).toBeVisible();

  await page.keyboard.press("ArrowDown");
  await expect(tabs.getByRole("tab", { name: /Tạo bài tập/ })).toBeFocused();
  await expect(
    page.getByRole("tabpanel").getByRole("heading", { name: "Tạo bài tập" })
  ).toBeVisible();
});

test("Integration sample switches language", async ({ page }) => {
  await page.goto("/");
  await waitForHydration(page);
  const samples = page.getByRole("tablist", { name: "Ngôn ngữ ví dụ" });
  await expect(page.getByText("curl -X POST", { exact: false })).toBeVisible();
  await samples.getByRole("tab", { name: "Python" }).click();
  await expect(page.getByText("import os, uuid, requests")).toBeVisible();
});

test("The LMS Sandbox Playground switches steps, skills, and code views", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await waitForHydration(page);

  await page.getByRole("link", { name: /Dùng thử key ngay/ }).click();
  const trial = page.locator("#dung-thu");
  await expect(trial.getByRole("tab", { name: /1\. Kho đề/ })).toHaveAttribute(
    "aria-selected",
    "true"
  );
  const skills = trial.getByRole("tablist", {
    name: "Kỹ năng IELTS trong bước hiện tại",
  });
  await expect(skills.getByRole("tab", { name: /Writing/ })).toBeVisible();
  await expect(skills.getByRole("tab", { name: /Speaking/ })).toBeVisible();
  await expect(skills.getByRole("tab", { name: /Listening/ })).toBeVisible();
  await expect(skills.getByRole("tab", { name: /Reading/ })).toBeVisible();

  await trial.getByRole("tab", { name: "Prompt AI" }).click();
  const text = trial.getByTestId("trial-text");
  await expect(text).toContainText("Bạn là trợ lý tích hợp EduAI IELTS API");
  await trial.getByRole("button", { name: "Copy prompt" }).click();
  await expect(trial.getByRole("button", { name: "Đã copy ✓" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("sandbox.aihubproduction.com");

  await trial.getByRole("tab", { name: "cURL" }).click();
  await expect(text).toContainText("curl https://sandbox.");
});
