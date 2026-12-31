import test from "node:test";
import assert from "node:assert/strict";
import { load } from "../scripts/html.js";
import { table } from "../scripts/table.js";
test("外部資料の見出し、注釈、結合セル、強調と原典参照", () => {
  const $ = load(
    '<div class="mw-heading">球団</div><table class="wikitable"><tr><th rowspan="2">年</th><td colspan="2"><a title="記事">名前</a><sup>注釈</sup></td></tr><tr><td><strong>10</strong></td><td>20</td></tr></table><ul><li>背番号</li></ul>',
  );
  $("sup").remove();
  const t = $("table.wikitable").first();
  assert.equal(t.prevAll(".mw-heading").first().text(), "球団");
  assert.equal(t.next("ul").children().first().text(), "背番号");
  const [a, b] = table($, t);
  assert.equal(a[1].ref, "記事");
  assert.equal(a[1].v, "名前");
  assert.equal(a[1], a[2]);
  assert.equal(b[0].v, "年");
  assert.equal(b[1].top, true);
  assert.equal(b[2].top, false);
});
