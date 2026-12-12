import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { games } from "../games.js";

const out = "assets/compact";
await mkdir(out, { recursive: true });

// The full-size originals remain the sources for the game detail dialog.
for (const game of games) {
  await sharp(game.image).resize({ width: 480, withoutEnlargement: true })
    .webp({ quality: 84 }).toFile(`${out}/${game.id}.webp`);
}

// Match the desktop object positions, trimming only off-screen sky on phones.
for (const [scene, position] of [["day", .92], ["night", .92], ["squad", .83]]) {
  const art = sharp(`assets/${scene}.webp`);
  const { width, height } = await art.metadata();
  const target = Math.min(850, width);
  await art.extract({ left: Math.round((width - target) * position), top: 0, width: target, height })
    .webp({ quality: 88 }).toFile(`${out}/${scene}.webp`);
}
await sharp("founder-magzhan.webp").resize(720).webp({ quality: 86 }).toFile(`${out}/founder.webp`);
