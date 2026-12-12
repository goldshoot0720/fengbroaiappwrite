const { test, expect } = require("@playwright/test");

const topLevelMenus = [
  /鋒兄首頁/,
  /鋒兄管理/,
  /^鋒兄工具$/,
  /^設定$/,
];

const groupedChildren = {
  鋒兄首頁: [/^首頁$/],
  鋒兄管理: [
    /^訂閱$/,
    /^試用\/首購$/,
    /^重灌$/,
    /^額度$/,
    /^食品\/商品$/,
    /^Udemy$/,
    /^常用$/,
    /^銀行$/,
    /^筆記$/,
    /^音樂$/,
    /^圖片$/,
    /^影片$/,
    /^文件$/,
    /^例行$/,
  ],
  鋒兄工具: [
    /^金融$/,
    /^新聞$/,
    /^比價$/,
    /^鋒兄購物$/,
    /^手機$/,
    /^Tube$/,
    /^播客$/,
    /^圖片\+語音=影片$/,
    /^PNG\/JPEG$/,
    /^影片合併$/,
    /^Ｙ站Ｂ站$/,
  ],
  設定: [/鋒兄設定/, /鋒兄關於/],
};

async function getDesktopTopNav(page) {
  const nav = page.locator("#desktop-top-nav");
  await expect(nav).toBeVisible({ timeout: 20000 });
  return nav;
}

test.use({ viewport: { width: 1440, height: 900 } });

test("desktop top menu smoke test", async ({ page }) => {
  const pageErrors = [];
  const apiFailures = [];

  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });

  page.on("response", (response) => {
    const url = response.url();
    if (url.includes("/api/") && response.status() >= 500) {
      apiFailures.push(`${response.status()} ${url}`);
    }
  });

  await page.goto("/");
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(1200);

  const topNav = await getDesktopTopNav(page);
  await expect(topNav.getByRole("group", { name: "顯示設定" })).toBeVisible();

  for (const label of topLevelMenus) {
    const button = topNav.getByRole("button", { name: label }).first();
    await expect(button, `選單應可見: ${label}`).toBeVisible({ timeout: 10000 });
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await page.waitForTimeout(450);
    await expect(page.locator("main")).toBeVisible();
  }

  for (const [group, children] of Object.entries(groupedChildren)) {
    const exactGroups = ["鋒兄工具", "設定"];
    await topNav.getByRole("button", { name: exactGroups.includes(group) ? new RegExp(`^${group}$`) : group }).first().click();
    await page.waitForTimeout(250);
    for (const label of children) {
      const button = topNav.getByRole("button", { name: label }).first();
      await expect(button, `子選單應可見: ${label}`).toBeVisible({ timeout: 10000 });
      await button.scrollIntoViewIfNeeded();
      await button.click();
      await page.waitForTimeout(450);
      await expect(page.locator("main")).toBeVisible();
      await expect(page.locator("main h1 .module-title-icon svg").first()).toBeVisible();
    }
  }

  expect(pageErrors, `Uncaught page errors:\n${pageErrors.join("\n")}`).toEqual([]);
  expect(apiFailures, `API failures:\n${apiFailures.join("\n")}`).toEqual([]);
});

test("trial-purchase and reinstall pages are reachable from the management menu", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(800);

  const topNav = await getDesktopTopNav(page);
  await topNav.getByRole("button", { name: /鋒兄管理/ }).click();
  await page.waitForTimeout(250);

  await topNav.getByRole("button", { name: /^試用\/首購$/ }).click();
  await page.waitForTimeout(700);
  await expect(page.locator("main")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /鋒兄試用／首購|尚未設定 Appwrite/ }).first()
  ).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole("button", { name: "匯出 CSV" })).toBeVisible();
  await expect(page.getByRole("button", { name: "匯入 CSV" })).toBeVisible();

  const addRecord = page.getByRole("button", { name: /新增紀錄/ });
  if (await addRecord.isVisible().catch(() => false)) {
    await addRecord.click();
    await expect(page.getByLabel("服務名稱")).toBeVisible();
    await expect(page.getByLabel("試用／首購／到期日（扣款日）")).toBeVisible();
    await expect(page.getByLabel("試用狀態")).toBeVisible();
    await expect(page.getByLabel("首購狀態")).toBeVisible();
    await page.getByRole("button", { name: "取消" }).click();
  }

  await topNav.getByRole("button", { name: /^重灌$/ }).click();
  await page.waitForTimeout(700);
  await expect(
    page.getByRole("heading", { name: /鋒兄重灌|尚未設定 Appwrite/ }).first()
  ).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole("button", { name: "匯出 CSV" })).toBeVisible();
  await expect(page.getByRole("button", { name: "匯入 CSV" })).toBeVisible();

  const addSoftware = page.getByRole("button", { name: /新增軟體/ });
  if (await addSoftware.isVisible().catch(() => false)) {
    await addSoftware.click();
    await expect(page.getByLabel("服務名稱")).toBeVisible();
    await expect(page.getByLabel("使用系統", { exact: true })).toBeVisible();
    await expect(page.getByLabel("授權方式")).toBeVisible();
    await expect(page.getByLabel("訂閱制軟體")).toBeVisible();
    await page.getByLabel("訂閱制軟體").selectOption("yes");
    await expect(page.getByLabel("訂閱週期")).toBeVisible();
    await expect(page.getByLabel("訂閱費用")).toBeVisible();
    await page.getByLabel("授權方式").selectOption("paid_serial");
    await expect(page.getByLabel("付費序號", { exact: true })).toBeVisible();
    await expect(page.getByLabel("查看密碼", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "取消" }).click();
  }

  await topNav.getByRole("button", { name: /^額度$/ }).click();
  await page.waitForTimeout(700);
  await expect(
    page.getByRole("heading", { name: /鋒兄額度|尚未設定 Appwrite/ }).first()
  ).toBeVisible({ timeout: 15000 });

  const addQuota = page.getByRole("button", { name: /新增紀錄/ });
  if (await addQuota.isVisible().catch(() => false)) {
    await addQuota.click();
    const serviceType = page.locator("#quota-form").getByLabel("服務類型");
    await expect(page.getByLabel("服務名稱")).toBeVisible();
    await expect(serviceType).toBeVisible();
    await expect(page.getByLabel("額度剩餘次數")).toBeVisible();
    await serviceType.selectOption("ai");
    await page.getByLabel("服務名稱").fill("ChatGPT");
    await expect(page.getByLabel("剩餘積分")).toBeVisible();
    await expect(page.getByLabel("額度剩餘點數")).toBeHidden();
    await expect(page.getByLabel("5 小時剩餘比例（%）")).toBeVisible();
    await expect(page.getByLabel("一週到期（西元年／月／日）")).toBeVisible();
    await page.getByRole("button", { name: "取消" }).click();
  }

  await topNav.getByRole("button", { name: /^設定$/ }).click();
  await page.waitForTimeout(250);
  await topNav.getByRole("button", { name: /鋒兄關於/ }).click();
  await page.waitForTimeout(700);
  await expect(page.getByText("進站人次", { exact: true })).toBeVisible();
  await expect(page.getByText("連續進站天數", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /功能模組/ }).click();
  await expect(page.getByText("鋒兄試用／首購")).toBeVisible();
  await expect(page.getByText("鋒兄重灌")).toBeVisible();
  await expect(page.getByText("鋒兄額度")).toBeVisible();
});

test("settings page has one-click csv and all-menu backup actions", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(800);

  const topNav = await getDesktopTopNav(page);
  await topNav.getByRole("button", { name: /^設定$/ }).click();
  await page.waitForTimeout(250);
  await topNav.getByRole("button", { name: /鋒兄設定/ }).click();
  await page.waitForTimeout(700);

  await expect(page.getByRole("heading", { name: "鋒兄設定" })).toBeVisible({ timeout: 15000 });
  const backupToggle = page.getByRole("button", { name: /選單備份／還原/ });
  await expect(backupToggle).toBeVisible();
  if ((await backupToggle.getAttribute("aria-expanded")) !== "true") {
    await backupToggle.click();
  }
  await expect(page.getByRole("button", { name: "一鍵匯出 CSV" })).toBeVisible();
  await expect(page.getByRole("button", { name: "一鍵匯入 CSV" })).toBeVisible();
  await expect(page.getByRole("button", { name: "一鍵匯出全部" })).toBeVisible();
  await expect(page.getByRole("button", { name: "一鍵匯入全部" })).toBeVisible();

  page.once("dialog", async (dialog) => {
    await dialog.accept();
  });
  await page.getByRole("button", { name: "一鍵匯出 CSV" }).click();
  await expect(page.getByText("上次結果")).toBeVisible({ timeout: 90000 });
});

test("subscription currency dropdown", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(1200);

  const topNav = await getDesktopTopNav(page);
  await topNav.getByRole("button", { name: /鋒兄管理/ }).click();
  await page.waitForTimeout(250);
  await topNav.getByRole("button", { name: /^訂閱$/ }).click();
  await page.waitForTimeout(1000);

  // 開啟新增表單
  const addButton = page.getByRole("button", { name: /新增|加入|建立/ }).first();
  if (await addButton.isVisible().catch(() => false)) {
    await addButton.click();
    await page.waitForTimeout(800);
  }

  const currencyTrigger = page
    .locator('[aria-label="幣別"]')
    .or(page.getByRole("combobox").filter({ hasText: /TWD|台幣|幣別|選擇幣別/ }))
    .first();

  await expect(currencyTrigger).toBeVisible({ timeout: 15000 });
  await currencyTrigger.click();
  await page.waitForTimeout(400);

  await expect(page.getByRole("option", { name: /USD/ }).first()).toBeVisible({ timeout: 5000 });
  await expect(page.getByRole("option", { name: /TWD/ }).first()).toBeVisible();
  await page.getByRole("option", { name: /USD/ }).first().click();
  await page.waitForTimeout(300);
});
