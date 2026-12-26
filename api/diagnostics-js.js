const fs = require("fs");
const vm = require("vm");

module.exports = function handler(req, res) {
  try {
    const html = fs.readFileSync(process.cwd() + "/index.html", "utf8");
    const start = html.indexOf("<script>");
    const end = html.indexOf("</script>", start + 8);
    if (start < 0 || end < 0) return res.status(500).json({ ok: false, error: "No se encontró el script principal" });
    new vm.Script(html.slice(start + 8, end), { filename: "index.html:inline-script" });
    return res.status(200).json({ ok: true, message: "El JavaScript principal supera la comprobación de sintaxis." });
  } catch (error) {
    return res.status(200).json({ ok: false, name: error.name, error: error.message, stack: String(error.stack || "").split("\n").slice(0, 4) });
  }
};