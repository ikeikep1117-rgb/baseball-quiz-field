import { chromium } from "playwright-core";
import catalog from "../quiz-catalog.json" with { type: "json" };
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const p = await browser.newPage({
  viewport: { width: 375, height: 812 },
  reducedMotion: "reduce",
});
const errors = [];
p.on("pageerror", (e) => errors.push(e.stack));
p.on("dialog", (d) => d.accept());
p.setDefaultTimeout(5000);
const button = (s) => p.getByRole("button", { name: s, exact: true }).first();
const go = (s) => button(s).click();
const fit = async () =>
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
try {
  await p.goto(process.env.BQF_URL || "http://127.0.0.1:5182/", {
    waitUntil: "networkidle",
    timeout: 30000,
  });
  if (await p.getByText("ユーザー名", { exact: true }).count()) {
    await p.getByLabel("ユーザー名").fill("テスト");
    await go("保存");
    await p.waitForLoadState("networkidle");
  }
  await button("選手特定").waitFor();
  for (const [width, height] of [
    [375, 812],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => document.fonts.ready);
    await fit();
    await p.screenshot({ path: ".local/home" + width + ".png" });
  }
  if (!process.env.BQF_URL) {
    await p.setViewportSize({ width: 375, height: 812 });
    for (const name of [
      "大会",
      "ランキング",
      "投稿クイズ",
      "交流",
      "お知らせ",
      "お問い合わせ",
      "管理",
      "設定",
    ]) {
      await go("メニュー");
      await p
        .locator("aside")
        .getByRole("button", { name, exact: true })
        .click();
      await p.waitForLoadState("networkidle");
      await p.waitForTimeout(300);
      assert.equal(await p.getByRole("alert").count(), 0, name);
      assert.equal(
        await p.getByText("読込中…", { exact: false }).count(),
        0,
        name,
      );
      await fit();
      await go("ホーム");
    }
    for (const { group, name: id } of catalog) {
      if ((await button(group).getAttribute("aria-expanded")) !== "true")
        await go(group);
      await p
        .locator("#choices")
        .getByRole("button", { name: id, exact: true })
        .click();
      await go("この設定で開始");
      await button("ギブアップ").waitFor();
      await fit();
      for (const [width, height] of [
        [430, 932],
        [768, 1024],
        [1024, 768],
        [1440, 900],
        [375, 812],
      ]) {
        await p.setViewportSize({ width, height });
        await fit();
      }
      if (id === "歴代タイトルホルダー") {
        await p.getByLabel("回答1").fill("松井");
        await p.getByText("2マス正解").waitFor();
      }
      await p.screenshot({ path: ".local/" + id + ".png" });
      await go("ギブアップ");
      await button("結果を共有").waitFor();
      await fit();
      await go("ホーム");
      console.log(id);
    }
    await go("特殊ゲーム");
    if ((await button("特殊ゲーム").getAttribute("aria-expanded")) !== "true")
      await go("特殊ゲーム");
    await p
      .locator("#choices")
      .getByRole("button", { name: "野球マス埋めクイズ", exact: true })
      .click();
    await go("巨大");
    await go("この設定で開始");
    await button("ギブアップ").waitFor();
    assert.equal(await p.locator("table.board button").count(), 132);
    for (const [width, height] of [
      [375, 812],
      [768, 1024],
      [1024, 768],
      [1440, 900],
    ]) {
      await p.setViewportSize({ width, height });
      await fit();
    }
    await go("ギブアップ");
    await button("結果を共有").waitFor();
    await go("ホーム");
    console.log("巨大盤 66組");
  }
  assert.deepEqual(errors, []);
  console.log("ブラウザ検査 OK");
} catch (e) {
  console.log(errors, (await p.locator("body").innerText()).slice(0, 650));
  throw e;
} finally {
  await browser.close();
}
