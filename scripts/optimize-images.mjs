import { mkdir } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import tasks from "./image-tasks.mjs";

const ROOT = process.cwd();

async function optimizeImage(task) {
  const outputPath = path.join(ROOT, task.output);
  await mkdir(path.dirname(outputPath), { recursive: true });

  let image = sharp(path.join(ROOT, task.input)).resize(task.width, task.height, {
    fit: task.fit,
    withoutEnlargement: true,
    background: { r: 255, g: 255, b: 255, alpha: 0 }
  });

  if (task.blur) {
    // Materialize the resize first so the blur radius is measured at that size.
    image = sharp(await image.blur(task.blur).toBuffer());
  }

  if (task.scaleTo) {
    image = image.resize(task.scaleTo.width, task.scaleTo.height);
  }

  image = task.format === "png" ? image.png(task.options) : image.webp(task.options);
  await image.toFile(outputPath);

  console.log(`optimized ${task.input} -> ${task.output}`);
}

await Promise.all(tasks.map(optimizeImage));
