// Joins the source files into one HTML page: dist/index.html
import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function build() {
  const result = await esbuild.build({
    entryPoints: [path.join(root, "src/app/main.js")],
    bundle: true, format: "iife", target: ["safari15", "chrome100"], write: false, minify: false, legalComments: "none",
  });
  const script = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
  const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
  const page = read("src/index.html").replace("/*STYLE*/", () => read("src/style.css")).replace("/*BODY*/", () => read("src/body.html")).replace("/*SCRIPT*/", () => script);
  fs.mkdirSync(path.join(root, "dist"), { recursive: true });
  fs.writeFileSync(path.join(root, "dist/index.html"), page);
  return { bytes: page.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = await build();
  console.log("dist/index.html", (r.bytes / 1024).toFixed(0) + " KB");
}
