const fs = require("fs");
const vm = require("vm");
module.exports = function handler(req, res) {
  try {
    const html = fs.readFileSync(process.cwd() + "/index.html", "utf8");
    const start = html.indexOf("<script>");
    const end = html.indexOf("</script>", start + 8);
    if (start < 0 || end < 0) return res.status(500).json({ ok: false, error: "No se encontró el script principal" });
    const source = html.slice(start + 8, end);
    new vm.Script(source, { filename: "index.html:inline-script" });
    return res.status(200).json({ ok: true });
  } catch (error) {
    const stack = String(error.stack || "").split("\n");
    const k = stack.findIndex(x => x.startsWith(error.name + ":"));
    const sourceLine = stack[k - 2] || "";
    const caretLine = stack[k - 1] || "";
    const column = caretLine.indexOf("^");
    return res.status(200).json({ ok: false, error: error.message, sourceLine: sourceLine.slice(Math.max(0,column-220),column+220), column, stack: stack.slice(k-3,k+2).map(x=>x.slice(0,500)) });
  }
};