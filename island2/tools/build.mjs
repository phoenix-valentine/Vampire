// Joins the island's source into one HTML file: island2/dist/castaway.html
import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = await esbuild.build({
  entryPoints: [path.join(root, "src/game.js")],
  bundle: true, format: "iife", target: ["safari15", "chrome100"], write: false, minify: false, legalComments: "none",
});
const script = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const style = fs.readFileSync(path.join(root, "src/style.css"), "utf8");
const page = fs.readFileSync(path.join(root, "src/page.html"), "utf8").replace("/*STYLE*/", () => style).replace("/*SCRIPT*/", () => script);
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(path.join(root, "dist/castaway.html"), page);
console.log(`built castaway.html, ${(page.length / 1024).toFixed(1)} KB`);
