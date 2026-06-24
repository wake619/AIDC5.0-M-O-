import { expect, test } from "@playwright/test";

test("restores URL navigation and renders one active module", async ({ page }) => {
  await page.goto("/?workspace=resources&section=energy-efficiency&scenario=governance-review");
  await expect(page).toHaveURL(/workspace=resources&section=energy-efficiency&scenario=governance-review/);
  await expect(page.locator(".grid-dashboard")).toHaveAttribute("data-active-section", "energy-efficiency");
  await expect(page.locator(".grid-dashboard")).toHaveCount(1);
  await expect(page.locator("#energy-efficiency")).toBeVisible();

  await page.getByRole("button", { name: "治理与响应", exact: true }).click();
  await expect(page).toHaveURL(/workspace=governance&section=alarms&scenario=shift-response/);
  await expect(page.locator(".grid-dashboard")).toHaveAttribute("data-active-section", "alarms");

  await page.goBack();
  await expect(page.locator(".grid-dashboard")).toHaveAttribute("data-active-section", "energy-efficiency");
});

test("supports scenario path and connection drawer interactions", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/workspace=command&section=overview&scenario=executive-briefing/);

  await page.getByRole("button", { name: "路径", exact: true }).click();
  await expect(page.getByText("交付场景", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "manager", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "连接与身份" })).toBeVisible();
  await expect(page.getByText("SECURE CONTEXT", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "关闭连接与身份面板" }).click();
  await expect(page.getByRole("dialog", { name: "连接与身份" })).toHaveCount(0);

  await page.getByRole("button", { name: "同步", exact: true }).click();
  await expect(page.locator(".status-message-card").getByText(/数据同步完成|只读数据刷新完成/)).toBeVisible();
  await page.getByRole("button", { name: "日报", exact: true }).click();
  await expect(page.locator(".status-message-card").getByText(/已生成/)).toBeVisible();
});

test("keeps mobile alarm actions visible without horizontal table scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 800 });
  await page.goto("/?section=alarms");

  const alarmCard = page.locator(".alarms-responsive-table tbody tr").first();
  await expect(alarmCard).toBeVisible();
  await expect(alarmCard.locator(".ops-action-buttons .btn")).toHaveCount(3);

  const metrics = await alarmCard.evaluate((card) => {
    const buttons = Array.from(card.querySelectorAll<HTMLButtonElement>(".ops-action-buttons .btn"));
    const tableScroller = card.closest(".ops-table-scroll");
    return {
      buttons: buttons.map((button) => {
        const box = button.getBoundingClientRect();
        return { left: box.left, right: box.right, width: box.width };
      }),
      scrollerWidth: tableScroller?.scrollWidth ?? 0,
      scrollerClientWidth: tableScroller?.clientWidth ?? 0
    };
  });

  expect(metrics.scrollerWidth).toBeLessThanOrEqual(metrics.scrollerClientWidth + 1);
  for (const button of metrics.buttons) {
    expect(button.left).toBeGreaterThanOrEqual(0);
    expect(button.right).toBeLessThanOrEqual(640);
    expect(button.width).toBeGreaterThan(100);
  }
});

test("renders mobile work orders as readable action cards", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 800 });
  await page.goto("/?section=workorders");

  const workOrderCard = page.locator(".workorders-responsive-table tbody tr:not(.ops-responsive-empty)").first();
  await expect(workOrderCard).toBeVisible();
  await expect(workOrderCard.locator("td[data-label='任务 / Task']")).toBeVisible();
  await expect(workOrderCard.locator(".ops-action-buttons .btn")).toHaveCount(3);

  const cardWidth = await workOrderCard.evaluate((card) => card.getBoundingClientRect().width);
  const dashboardWidth = await page.locator(".grid-dashboard").evaluate((dashboard) => dashboard.getBoundingClientRect().width);
  expect(cardWidth).toBeLessThanOrEqual(dashboardWidth);
});

test("supports knowledge atlas search, chapter navigation and image actions", async ({ page }) => {
  await page.goto("/?section=knowledge");
  await expect(page.locator("#knowledge")).toBeVisible();
  await expect(page.locator(".knowledge-topic-card")).toHaveCount(50);

  await page.getByPlaceholder("PUE、UPS、消防、液冷、巡检...").fill("ATS/STS");
  await expect(page.locator(".knowledge-topic-card")).toHaveCount(1);
  await expect(page.locator(".knowledge-detail-title").getByText("ATS/STS切换系统", { exact: true })).toBeVisible();

  await page.getByPlaceholder("PUE、UPS、消防、液冷、巡检...").fill("");
  await page.locator(".knowledge-filter-tabs").getByRole("button", { name: "F. 运营治理与持续改进", exact: true }).click();
  await expect(page.locator(".knowledge-topic-card")).toHaveCount(12);

  await page.locator(".knowledge-detail-toolbar").getByRole("button", { name: "下一张", exact: true }).click();
  await expect(page.locator(".knowledge-detail-title").getByText("变更管理", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "打开原图", exact: true })).toHaveAttribute("href", "/datacenter-training-images/40-change-management.webp");
  await expect(page.getByRole("link", { name: "下载图谱", exact: true })).toHaveAttribute("download", "");
});

for (const viewport of [
  { name: "desktop", width: 1280, height: 720, maxMainTop: 520 },
  { name: "compact", width: 1100, height: 800, maxMainTop: 520 },
  { name: "mobile", width: 640, height: 800, maxMainTop: 650 }
]) {
  test(`keeps ${viewport.name} layout within viewport`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");
    const metrics = await page.evaluate(() => ({
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      mainTop: document.querySelector(".grid-dashboard")?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY
    }));
    expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewportWidth);
    expect(metrics.mainTop).toBeLessThanOrEqual(viewport.maxMainTop);
  });
}
