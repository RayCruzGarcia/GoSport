import fs from "node:fs/promises";

const registry = JSON.parse(await fs.readFile(new URL("../data/official-clubs.json", import.meta.url), "utf8"));
const dataPath = new URL("../data/official-squads.json", import.meta.url);
const previous = JSON.parse(await fs.readFile(dataPath, "utf8").catch(() => '{"clubs":[]}'));
const prior = new Map((previous.clubs || []).map(c => [c.name, c]));

function clean(value = "") {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
function absolute(value, base) {
  try { return new URL(value, base).href; } catch { return null; }
}
function parsePlayers(html, base, club) {
  const players = [], seen = new Set();
  const anchors = [...html.matchAll(/<a\b([^>]*href=["']([^"']+)["'][^>]*)>([\s\S]*?)<\/a>/gi)];
  for (const match of anchors) {
    const href = absolute(match[2], base);
    if (!href) continue;
    const url = new URL(href);
    const path = url.pathname.toLowerCase();
    const inner = match[3] || "";
    const imgMatch = inner.match(/<img\b[^>]*(?:src|data-src)=["']([^"']+)["'][^>]*>/i);
    const alt = inner.match(/<img\b[^>]*alt=["']([^"']*)["'][^>]*>/i)?.[1] || "";
    const normalProfile = club.name === "Real Sociedad"
      ? path.startsWith("/es/equipo/jugador/")
      : /\/jugadores\/|\/jugador\/|\/player\/|\/equipo\/jugador\/|\/primer-equipo\/jugador\/|\/equipos\/jugadores\/|\/plantilla\//.test(path);
    const osasunaProfile = club.name === "CA Osasuna" && url.hostname === "www.osasuna.es" && /^\/[a-z0-9-]+$/.test(path) && /title=["']/.test(match[1]);
    const specialProfile = (club.name === "Valencia CF" && Boolean(imgMatch)) || osasunaProfile;
    if (!normalProfile && !specialProfile) continue;
    const image = imgMatch ? absolute(imgMatch[1], base) : null;
    const visible = clean(inner).replace(/\b(Portero|Defensa|Delantero|Centrocampista|Mediocampista|Atacante)\b/gi, " ")
      .replace(/\b(Spain|Argentina|England|France|Brazil|Netherlands|Germany|Portugal|Uruguay|North Macedonia)\b/gi, " ")
      .replace(/^\d+\s*/, "").replace(/\b\d{1,2}\b/g, " ").replace(/\s+/g, " ").trim();
    const anchorTitle = match[1].match(/title=["']([^"']+)["']/i)?.[1] || "";
    let name = club.name === "RC Celta" ? decode(path.split("/").filter(Boolean).pop() || "").replace(/-/g, " ") : clean(alt).replace(/^\\d+[-_ ]*/, "").replace(/[-_]+/g, " ").trim();
    if (club.name === "CA Osasuna" && anchorTitle) name = clean(anchorTitle);
    if (club.name === "CA Osasuna" && /jagoba|alkiza/i.test(name)) continue;
    if (club.name === "FC Barcelona" && /blue|red|banner|fitxes/i.test(name)) name = visible;
    if (club.name === "RC Celta" && (!name || name === "Ver ficha")) name = decode(path.split("/").filter(Boolean).pop() || "").replace(/-/g, " ");
    if (!name || name === "#" || name.toLowerCase() === "null" || name.length > 50) name = visible;
    name = name.replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, "$1 $2");
    if (/tickets|sponsor|partner|store|shop|entradas|tienda|patrocinador|camiseta|buscar|entrar|escudo|plantilla|mouri|entrenador|coach/i.test(name)) continue;
    if (!name || name.length < 2 || name.length > 50 || /tickets|sponsor|partner|store|shop|entradas|tienda|patrocinador|camiseta|buscar|entrar|escudo|plantilla|mouri|entrenador|coach/i.test(name)) continue;
    if (seen.has(href)) continue;
    seen.add(href);
    const number = (clean(inner).match(/\b(\d{1,2})\b/) || [])[1] || null;
    players.push({ name, number, image, url: href, position: null });
  }
  return players;
}

const results = await Promise.all(registry.clubs.map(async club => {
  const checkedAt = new Date().toISOString();
  const sources = [club.squad || club.website, club.fallbackSquad].filter(Boolean);
  let lastError = null, lastResult = null;
  for (const sourceUrl of sources) {
    try {
      const response = await fetch(sourceUrl, {
        headers: { "user-agent": "GoSportOfficialSync/1.0 (+https://gosport-github-restored.vercel.app)" },
        redirect: "follow", signal: AbortSignal.timeout(25000)
      });
      const html = await response.text();
      if (!response.ok) throw new Error("HTTP " + response.status);
      const players = parsePlayers(html, response.url, club);
      lastResult = { club, checkedAt, sourceUrl, finalUrl: response.url, players, status: "ok" };
      if (players.length) return lastResult;
    } catch (error) {
      lastError = String(error?.message || error).slice(0, 250);
    }
  }
  if (lastResult) return lastResult;
  return { club, checkedAt, sourceUrl: sources[0], players: [], status: "error", error: lastError || "No se pudo leer ninguna fuente" };
}));

const clubs = results.map(result => {
  const old = prior.get(result.club.name) || {};
  const fresh = result.players;
  return {
    ...old,
    name: result.club.name,
    sourceUrl: result.sourceUrl,
    checkedAt: result.checkedAt,
    status: fresh.length ? "synced" : (old.players?.length ? "retained" : "source-only"),
    manager: result.club.manager || old.manager || null,
    managerSource: result.club.managerSource || old.managerSource || null,
    players: fresh.length ? fresh : (old.players || [])
  };
});
const output = {
  version: 1, competition: registry.competition, season: registry.season,
  syncedAt: new Date().toISOString(), clubs
};
await fs.writeFile(dataPath, JSON.stringify(output, null, 2) + "\n");
const freshCount = results.filter(x => x.players.length).length;
console.log("GoSport official squads: " + freshCount + "/" + results.length + " pages returned player cards.");
for (const result of results) console.log((result.players.length ? "SYNCED " : "NO NEW PLAYERS ") + result.club.name + ": " + result.players.length);
if (results.every(x => x.status === "error")) process.exitCode = 1;
