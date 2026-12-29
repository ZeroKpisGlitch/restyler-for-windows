// Writes THIRD-PARTY-LICENSES.txt: the licence of every library and font that ships inside ReStyleR.
// Run `npm run licenses` after adding or updating a dependency. Needs `npm install` and one Rust build first.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const cargo = (...args) =>
  execFileSync("cargo", [...args, "--manifest-path", join(root, "src-tauri/Cargo.toml")], { encoding: "utf8", maxBuffer: 1 << 28 });

/** The licence texts found in a package's folder. */
const textsIn = (folder) =>
  readdirSync(folder, { withFileTypes: true })
    .filter((file) => file.isFile() && /^(licen[cs]e|copying|notice|unlicense)/i.test(file.name) && !/\.(rs|js|json)$/i.test(file.name))
    .map((file) => readFileSync(join(folder, file.name), "utf8").replace(/\r\n/g, "\n").trim())
    .filter(Boolean);

/** Texts copied from the project's own repository, for packages that leave theirs out. */
const SAVED = {
  "webview2-com": "webview2-com", "webview2-com-macros": "webview2-com", "webview2-com-sys": "webview2-com",
  "alloc-stdlib": "alloc-stdlib", selectors: "selectors",
};
const textsFor = (name, folder) => {
  const texts = textsIn(folder);
  return texts.length || !SAVED[name] ? texts : [readFileSync(join(import.meta.dirname, "license-texts", `${SAVED[name]}.txt`), "utf8").replace(/\r\n/g, "\n").trim()];
};

const packages = [];

const shipped = new Set(
  cargo("tree", "--target", "x86_64-pc-windows-msvc", "-e", "normal", "--prefix", "none", "-f", "{p}")
    .split("\n").map((line) => line.split(" ").slice(0, 2).join(" ").replace(" v", " ")),
);
const metadata = JSON.parse(cargo("metadata", "--format-version", "1", "--filter-platform", "x86_64-pc-windows-msvc"));
for (const { name, version, license, repository, manifest_path } of metadata.packages) {
  if (name === "restyler" || !shipped.has(`${name} ${version}`)) continue;
  packages.push({ name, version, license, url: repository, texts: textsFor(name, join(manifest_path, "..")) });
}

// Every package that `dependencies` in package.json brings in, however deep.
const queue = Object.keys(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).dependencies);
for (const name of queue) {
  const folder = join(root, "node_modules", name);
  if (!existsSync(folder)) throw new Error(`${name} isn't installed. Run npm install first.`);
  const { version, license, homepage, repository, dependencies = {} } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
  packages.push({ name, version, license, url: repository?.url ?? homepage, texts: textsFor(name, folder) });
  for (const next of Object.keys(dependencies)) if (!queue.includes(next)) queue.push(next);
}

const unlicensed = packages.filter((item) => !item.license && !item.texts.length);
if (unlicensed.length) throw new Error(`No licence found for ${unlicensed.map((item) => item.name).join(", ")}`);

// Many packages share the same text, so print each text once under everything it covers.
const byText = new Map();
for (const item of packages) for (const text of item.texts) byText.set(text, [...(byText.get(text) ?? []), `${item.name} ${item.version}`]);
const rule = "=".repeat(80);
writeFileSync(join(root, "THIRD-PARTY-LICENSES.txt"), [
  "ReStyleR includes the software and font below. Each belongs to its authors and keeps its own licence.",
  "Artwork is listed in CREDITS.md. ReStyleR's own licence is in LICENSE.",
  "",
  ...packages.map((item) => `${item.name} ${item.version}: ${item.license ?? "see text"}${item.url ? `, ${item.url}` : ""}${item.texts.length ? "" : " (no licence text in the package)"}`),
  ...[...byText].flatMap(([text, names]) => ["", rule, names.join(", "), rule, "", text]),
  "",
].join("\n"));
console.log(`${packages.length} packages, ${byText.size} licence texts, ${packages.filter((item) => !item.texts.length).length} without a text of their own`);
