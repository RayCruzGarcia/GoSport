module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  try {
    const upstream = await fetch("https://gosport-laliga-data-7z5hygfyb-raynoldcg96-3662.vercel.app/api/players", {
      headers: { "accept": "application/json", "user-agent": "GoSport/1.0 data-proxy" }
    });
    if (!upstream.ok) {
      return res.status(502).json({ error: "La fuente de jugadores respondió " + upstream.status });
    }
    const data = await upstream.json();
    if (!Array.isArray(data.players) || !data.players.length) {
      return res.status(502).json({ error: "La fuente no devolvió jugadores" });
    }
    return res.status(200).json(data);
  } catch (error) {
    return res.status(502).json({ error: "No se pudo conectar con la fuente de jugadores" });
  }
};