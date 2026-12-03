// Cadastro de interesse da Jornada Terra que Encanta 2027 (Visite Ceará) — página /ceara2027/.
// Grava na tabela jornada_cadastros do Supabase (criada por _fonte/supabase-jornada-ceara.sql) e avisa no canal NTFY_GERAL, se houver.
const U = "https://ouxzzduwjxmtixfftpsy.supabase.co/rest/v1/jornada_cadastros";
const K = "sb_publishable_oWqksOTQBirkVbz2GQ7mKA_UUhttXlt";
const limpa = (v, n) => String(v || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n);
module.exports = async (req, res) => {
  if (req.method !== "POST") { res.status(405).end(); return; }
  const origem = String(req.headers.origin || req.headers.referer || "");
  if (origem && !/danieldonato\.com\.br|vercel\.app|localhost/.test(origem)) { res.status(403).end(); return; }
  let b = req.body || {};
  if (Buffer.isBuffer(b)) b = b.toString("utf8");
  if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  const nome = limpa(b.nome, 80), tel = limpa(b.telefone, 20), dig = tel.replace(/\D/g, "");
  if (nome.length < 2 || dig.length < 10 || dig.length > 11) { res.status(400).json({ erro: "dados" }); return; }
  const d = { nome, whatsapp: dig, consentimento: true, dispositivo: limpa(b.dispositivo, 20) || null };
  try {
    const r = await fetch(U, { method: "POST", headers: { apikey: K, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(d) });
    if (!r.ok) { console.error("jornada", r.status, (await r.text()).slice(0, 300)); res.status(502).end(); return; }
    const topic = String(process.env.NTFY_GERAL || "").trim();
    if (/^[A-Za-z0-9_-]{6,64}$/.test(topic)) {
      try { await fetch("https://ntfy.sh/", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, title: "Jornada Terra que Encanta 2027 · novo cadastro", message: nome + " · " + tel, tags: ["sparkles"] }) }); } catch (e) {}
    }
    res.status(200).json({ ok: true });
  } catch (e) { console.error(e); res.status(502).end(); }
};
