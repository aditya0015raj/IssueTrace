import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { Transform } from "node:stream";
import tar from "tar-stream";
import {
  filesToCheck,
  strings,
  inspectLinks,
  compareLocales,
  resolvePath,
} from "../src/scan.js";

function limit(bytes) {
  return new Transform({
    transform(chunk, encoding, done) {
      bytes -= chunk.length;
      if (bytes < 0) return done(Error("Archive too large"));
      done(null, chunk);
    },
  });
}
export function inspectAssets(path, source, paths) {
  const findings = [];
  for (const [i, line] of source.split("\n").entries()) {
    if (line.length > 3000 || /^\s*(?:\/\/|\/\*|\*|<!--)/.test(line)) continue;
    for (const m of line.matchAll(
      /(?:\bfrom\s+|\bimport\s+|\brequire\(\s*|\burl\(\s*|\bsrc\s*=\s*|@import\s+)["'](\.{1,2}\/[^"'?#\s$(){}]+\.(?:css|scss|less|svg|png|jpe?g|webp|gif|woff2?))["']/gi,
    )) {
      const target = resolvePath(path, m[1]);
      if (
        !target ||
        paths.has(target) ||
        (/\.s?css$/.test(target) &&
          paths.has(target.replace(/([^/]+)$/, "_$1")))
      )
        continue;
      findings.push({
        kind: "Missing asset",
        path,
        line: i + 1,
        title:
          "Missing " + target.split("/").pop() + " in " + path.split("/").pop(),
        detail:
          "The relative reference " +
          m[1] +
          " resolves to " +
          target +
          ", absent from this archive.",
        step: "Check the import spelling and case. Confirm whether a build step generates the file, then verify the affected view.",
        expected: "The image, font or stylesheet should load correctly.",
        code: line.trim().slice(0, 240),
      });
    }
  }
  return findings;
}
// Inspect entries as data only. Never extract files, follow symlinks or execute project code.
export async function inspectArchive(stream, signal) {
  const files = new Map(),
    paths = new Set(),
    entries = tar.extract();
  let skipped = 0,
    size = 0,
    front = 0,
    count = 0;
  entries.on("entry", (header, entry, next) => {
    const path = header.name.slice(header.name.indexOf("/") + 1);
    if (++count > 65000) return entries.destroy(Error("Too many entries"));
    if (header.type !== "directory") paths.add(path);
    const frontend =
      /\.(?:[cm]?[jt]sx?|vue|svelte|html?|scss|css|less)$/i.test(path) &&
      !path.endsWith(".min.js");
    const eligible = frontend || filesToCheck([{ path }]).length;
    const read =
      eligible &&
      header.type === "file" &&
      header.size <= 1500000 &&
      size + header.size < 48000000;
    if (eligible && !read) skipped++;
    if (read) {
      size += header.size;
      if (frontend) front++;
    }
    const parts = [];
    entry.on("data", (chunk) => {
      if (read) parts.push(chunk);
    });
    entry.on("error", (e) => entries.destroy(e));
    entry.on("end", () => {
      if (read) files.set(path, Buffer.concat(parts).toString("utf8"));
      next();
    });
    entry.resume();
  });
  await pipeline(
    stream,
    limit(40000000),
    createGunzip(),
    limit(180000000),
    entries,
    { signal },
  );
  const locales = new Map(),
    findings = [];
  for (const [path, body] of files) {
    if (path.endsWith(".json")) {
      try {
        locales.set(path, strings(JSON.parse(body)));
      } catch {
        skipped++;
      }
    } else if (/\.(?:md|mdx|markdown)$/i.test(path))
      findings.push(...inspectLinks(path, body, paths).slice(0, 100));
    else findings.push(...inspectAssets(path, body, paths).slice(0, 100));
  }
  findings.push(...compareLocales(locales).slice(0, 100));
  return {
    count: paths.size,
    checked: files.size,
    front,
    skipped,
    capped: findings.length >= 100,
    findings: findings.slice(0, 100),
  };
}
