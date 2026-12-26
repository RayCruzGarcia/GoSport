module.exports = async function handler(req, res) {
  const allowed = new Set([
    "esp.1", "uefa.champions", "uefa.europa", "uefa.europa.conf",
    "esp.copa_del_rey", "eng.1", "ger.1", "ita.1", "fra.1",
    "por.1", "ned.1", "sco.1", "usa.1", "ksa.1"
  ]);
  const league = String(req.query.league || "");
  const date = String(req.query.date || "");
  if (!allowed.has(league)) return res.status(400).json({ error: "Competición no permitida" });
  if (!/^\d{8}$/.test(date)) return res.status(400).json({ error: "Fecha inválida; usa AAAAMMDD" });
  try {
    const url = new URL("https://site.api.espn.com/apis/site/v2/sports/soccer/" + league + "/scoreboard");
    url.searchParams.set("dates", date);
    url.searchParams.set("limit", "100");
    const upstream = await fetch(url.toString(), {
      headers: { "accept": "application/json", "user-agent": "GoSport/1.0 calendar" }
    });
    if (!upstream.ok) return res.status(502).json({ error: "La fuente de partidos respondió " + upstream.status });
    const data = await upstream.json();
    res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=60");
    res.setHeader("Access-Control-Allow-Origin", "*");
    return res.status(200).json({
      league: data.leagues?.[0]?.name || league,
      date: data.day?.date || date,
      events: data.events || [],
      source: "ESPN scoreboard"
    });
  } catch (error) {
    return res.status(502).json({ error: "No se pudo consultar la fuente de partidos" });
  }
};