import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

async function htmlFiles(directory = ".") {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await htmlFiles(path));
    else if (entry.isFile() && entry.name.endsWith(".html")) files.push(path);
  }
  return files;
}

test("todas as páginas HTML com head possuem CSP", async () => {
  const files = await htmlFiles();
  const checked = [];
  for (const file of files) {
    const source = await readFile(file, "utf8");
    if (!/<head\b/i.test(source)) continue;
    checked.push(file);
    assert.match(
      source,
      /<meta\s+http-equiv=["']Content-Security-Policy["']/i,
      "CSP ausente em " + file
    );
  }
  assert.ok(checked.length > 0, "nenhuma página HTML foi verificada");
});

test("página principal mantém acesso ao Supabase", async () => {
  const home = await readFile("index.html", "utf8");
  assert.match(home, /Content-Security-Policy/i);
  assert.match(home, /https:\/\/xefeimjmvofeujcqlnuv\.supabase\.co/i);
});


test("todas as páginas HTML com head definem uma política de referência", async () => {
  const files = await htmlFiles();
  const checked = [];
  for (const file of files) {
    const source = await readFile(file, "utf8");
    if (!/<head\\b/i.test(source)) continue;
    checked.push(file);
    assert.match(
      source,
      /<meta\\s+name=["']referrer["']\\s+content=["'](?:strict-origin-when-cross-origin|no-referrer)["']/i,
      "política de referência ausente ou inesperada em " + file
    );
  }
  assert.ok(checked.length > 0, "nenhuma página HTML foi verificada");
});
