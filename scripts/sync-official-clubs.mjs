import fs from "node:fs/promises";

const registryPath = new URL("../data/official-clubs.json", import.meta.url);
const outputPath = new URL("../data/official-clubs-sync.json", import.meta.url);
const registry = JSON.parse(await fs.readFile(registryPath, "utf8"));

function decode(s = "") {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}
function strip(html = "") {
  return decode(html.replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}
function meta(html) {
  const tag = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]*>/i)?.[0] || "";
  return decode(tag.match(/content=["']([^"']*)/i)?.[1] || "");
}
async function syncClub(club) {
  const checkedAt = new Date().toISOString();
  const sources = [club.squad || club.website, club.fallbackSquad].filter(Boolean);
  let lastError = null;
  for (const sourceUrl of sources) {
    try {
      const response = await fetch(sourceUrl, {
        headers: { "user-agent": "GoSportOfficialSync/1.0 (+https://gosport-github-restored.vercel.app)" },
        redirect: "follow",
        signal: AbortSignal.timeout(25000)
      });
      const html = await response.text();
      if (!response.ok) throw new Error("HTTP " + response.status);
      const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, "").trim() || "");
      const description = meta(html, "description") || meta(html, "og:description");
      const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)/i)?.[1] || response.url;
      const text = strip(html).slice(0, 9000);
      const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)]
        .map(m => strip(m[1])).filter(Boolean).slice(0, 35);
      const jsonLd = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
        .map(m => { try { return JSON.parse(m[1]); } catch { return null; } }).filter(Boolean).slice(0, 8);
      return { name: club.name, sourceUrl, finalUrl: response.url, canonical, checkedAt,
        status: "ok", httpStatus: response.status, title, description, headings, jsonLd, text,
        fallbackUsed: sourceUrl === club.fallbackSquad };
    } catch (error) {
      lastError = String(error?.message || error).slice(0, 300);
    }
  }
  return { name: club.name, sourceUrl: sources[0], checkedAt, status: "error", error: lastError || "No se pudo leer ninguna fuente" };
}

const results = await Promise.all(registry.clubs.map(syncClub));
const ok = results.filter(x => x.status === "ok").length;
await fs.writeFile(outputPath, JSON.stringify({
  version: 1, competition: registry.competition, season: registry.season,
  syncedAt: new Date().toISOString(), total: results.length, successful: ok,
  failed: results.length - ok, clubs: results
}, null, 2) + "\n");
console.log(`GoSport official club sync: ${ok}/${results.length} successful`);
for (const row of results) console.log(`${row.status.toUpperCase()} ${row.name}: ${row.finalUrl || row.error}`);
if (ok === 0) process.exitCode = 1;
