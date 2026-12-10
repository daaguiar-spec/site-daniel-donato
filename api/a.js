// Link curto da apresentação personalizada: /a/CODIGO
// Busca a proposta e redireciona para /apresentacao/ com cliente, contato, consultor e WhatsApp preenchidos.
const SB = "https://ouxzzduwjxmtixfftpsy.supabase.co";
const KEY = "sb_publishable_oWqksOTQBirkVbz2GQ7mKA_UUhttXlt";

async function busca(codigo) {
  for (let i = 0; i < 2; i++) {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 3000);
    try {
      const r = await fetch(`${SB}/rest/v1/rpc/proposta_ver`, {
        method: "POST", signal: ctrl.signal,
        headers: { apikey: KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ p_codigo: codigo, p_registrar: false })
      });
      clearTimeout(t);
      if (r.ok) { const p = await r.json(); if (p && p.codigo) return p; return null; }
    } catch (e) { clearTimeout(t); }
  }
  return null;
}

module.exports = async (req, res) => {
  const q = req.query || {};
  const codigo = String(q.c || "").replace(/[^a-z0-9]/gi, "").slice(0, 40);
  const tipo = q.t === "p" ? "p" : "a";
  res.setHeader("Cache-Control", "no-store");
  if (!codigo) { res.statusCode = 302; res.setHeader("Location", "/apresentacao/"); res.end(); return; }
  if (tipo === "p") { res.statusCode = 302; res.setHeader("Location", "/proposta/?p=" + codigo + (q.ver === "contrato" ? "&ver=contrato" : "")); res.end(); return; }
  const p = await busca(codigo);
  const u = new URLSearchParams();
  if (p) {
    if (p.cliente) u.set("cliente", String(p.cliente).slice(0, 80));
    const contato = p.dados && p.dados.contato; if (contato) u.set("contato", String(contato).slice(0, 60));
    if (p.vendedor) u.set("vendedor", String(p.vendedor).slice(0, 60));
    if (p.fone) u.set("fone", String(p.fone).replace(/\D/g, "").slice(0, 15));
  }
  u.set("proposta", codigo);
  res.statusCode = 302; res.setHeader("Location", "/apresentacao/?" + u.toString()); res.end();
};
