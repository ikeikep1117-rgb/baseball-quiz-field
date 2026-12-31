export const compact = (s) =>
  s.replace(/\[[^\]]*\]|\s+/g, "").replaceAll("丨", "ー");
export function table($, e) {
  const rows = [];
  $(e)
    .find("tr")
    .each((i, tr) => {
      let j = 0;
      rows[i] ??= [];
      $(tr)
        .children("th,td")
        .each((_, cell) => {
          const c = $(cell),
            v = {
              v: compact(c.text()),
              top: c.find("b,strong").length > 0,
              ref: c.find("a").first().attr("title"),
            };
          while (rows[i][j]) j++;
          const w = +c.attr("colspan") || 1,
            h = +c.attr("rowspan") || 1;
          for (let a = 0; a < h; a++) {
            rows[i + a] ??= [];
            for (let b = 0; b < w; b++) rows[i + a][j + b] = v;
          }
          j += w;
        });
    });
  return rows;
}
