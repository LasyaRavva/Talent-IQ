import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const sourceDist = path.join(rootDir, "frontend", "dist");
const targetDist = path.join(rootDir, "backend", "dist");

if (!fs.existsSync(sourceDist)) {
  console.error(`Frontend build directory not found at ${sourceDist}`);
  process.exit(1);
}

fs.rmSync(targetDist, { recursive: true, force: true });
fs.cpSync(sourceDist, targetDist, { recursive: true });

console.log(`Copied frontend build from ${sourceDist} to ${targetDist}`);
