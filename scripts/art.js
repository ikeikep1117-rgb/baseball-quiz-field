import sharp from "sharp";
import fs from "node:fs";
const logo = fs.readFileSync("public/favicon.svg", "utf8");
const badge = Buffer.from(
  logo
    .replace("1040 610 480 280", "1010 480 540 540")
    .replace(
      "<defs>",
      '<rect x="1010" y="480" width="540" height="540" fill="#061832"/><defs>',
    ),
);
for (const n of [180, 192, 512])
  await sharp(badge, { density: 200 })
    .resize(n, n)
    .png()
    .toFile("public/icon-" + n + ".png");
const top = await sharp(Buffer.from(logo), { density: 160 })
  .resize(320)
  .png()
  .toBuffer();
const overlay = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#001331" opacity=".37"/><text x="600" y="368" font-family="Arial,sans-serif" font-weight="900" font-size="91" font-style="italic" fill="#fff" text-anchor="middle">Baseball Quiz Field</text><path d="M300 407l630-18 -32 10z" fill="#56d6ff"/></svg>',
);
await sharp("public/field.webp")
  .resize(1200, 630)
  .composite([{ input: overlay }, { input: top, top: 70, left: 440 }])
  .png()
  .toFile("public/og.png");
