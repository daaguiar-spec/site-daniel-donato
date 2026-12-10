/* Funções usadas pela página da proposta e pelo painel. Não precisa editar. */
(function(){
var P = window.PROPOSTA_UTIL = {};

P.SB = 'https://ouxzzduwjxmtixfftpsy.supabase.co';
P.KEY = 'sb_publishable_oWqksOTQBirkVbz2GQ7mKA_UUhttXlt';

P.STATUS = {
  rascunho:           { t: 'Rascunho',              c: 'cinza' },
  enviada:            { t: 'Enviada',               c: 'azul'  },
  visualizada:        { t: 'Visualizada',           c: 'azul'  },
  em_ajuste:          { t: 'Pediu ajuste',          c: 'laranja' },
  aprovada:           { t: 'Proposta aceita',       c: 'verde' },
  contrato_liberado:  { t: 'Contrato enviado',      c: 'ouro'  },
  contrato_em_ajuste: { t: 'Ajuste no contrato',    c: 'laranja' },
  assinado:           { t: 'Contrato assinado',     c: 'verde' },
  recusada:           { t: 'Recusada',              c: 'cinza' },
  arquivada:          { t: 'Arquivada',             c: 'cinza' }
};

P.esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
P.num = function(v){ var n = typeof v === 'number' ? v : parseFloat(String(v || '0').replace(/\./g,'').replace(',', '.')); return isFinite(n) ? n : 0; };
P.brl = function(v){ return P.num(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
P.data = function(iso){ if(!iso) return ''; var d = new Date(iso); return isNaN(d) ? String(iso) : d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }); };
P.dataHora = function(iso){ if(!iso) return ''; var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }); };
P.hoje = function(){ return new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long', year: 'numeric' }); };

P.subtotal = function(d){ return (d.itens || []).reduce(function(a, i){ return a + P.num(i.valor); }, 0); };
P.total = function(d){ return Math.max(0, P.subtotal(d) - P.num(d.desconto)); };
/* ---------- proposta com opções (Palestra / Treinamento / Imersão) ---------- */
P.opcoesValidas = function(d){
  d = d || {};
  if (!d.opcoes || !d.opcoes.ativo) return [];
  return (d.opcoes.lista || []).map(function(o, i){ var c = P.copia(o); c.i = i; return c; })
    .filter(function(o){ return String(o.nome || '').trim() && P.num(o.valor) > 0; });
};
P.dadosOpcao = function(d, o){
  var x = P.copia(d || {}), det = x.detalhes || {};
  x.itens = [{ nome: o.nome, descricao: [o.carga_horaria, o.participantes].filter(Boolean).join(' · '), valor: P.num(o.valor) }];
  x.desconto = P.num(o.desconto);
  x.detalhes = Object.assign({}, det, { carga_horaria: o.carga_horaria || det.carga_horaria, participantes: o.participantes || det.participantes });
  x.solucao = o.nome + (d.solucao ? ' – ' + d.solucao : '');
  x.opcaoEscolhida = o.nome;
  return x;
};
P.opcaoDe = function(prop){
  var vs = P.opcoesValidas(prop && prop.dados); if (!vs.length) return null;
  var idx = prop.aceite && prop.aceite.opcao;
  return vs.filter(function(o){ return o.i === idx; })[0] || (vs.length === 1 ? vs[0] : null) || vs.filter(function(o){ return o.recomendada; })[0] || vs[0];
};
/* dados "valendo": com opções, usa a opção escolhida (ou a recomendada, antes do aceite) */
P.efetivo = function(prop){
  var o = P.opcaoDe(prop); return o ? P.dadosOpcao(prop.dados, o) : (prop.dados || {});
};
P.pct = function(n){ return String(Math.round(P.num(n) * 10) / 10).replace('.', ',') + '%'; };
/* parcelas em R$ (valores fixos; a última é o restante) só valem sem opções */
P.parcelasEmReais = function(d){ return (d || {}).pagamentoTipo === 'rs' && !(d.opcoes && d.opcoes.ativo && P.opcoesValidas(d).length > 1); };
P.parcelas = function(d){
  var t = P.total(d), lista = d.pagamento || [], soma = 0;
  if (P.parcelasEmReais(d)) return lista.map(function(p, i){
    var v = i === lista.length - 1 ? Math.round((t - soma) * 100) / 100 : Math.round(P.num(p.valor) * 100) / 100;
    soma += v; return { percentual: t ? Math.round(v / t * 1000) / 10 : 0, quando: p.quando || '', valor: v };
  });
  return lista.map(function(p, i){
    var v = i === lista.length - 1 ? Math.round((t - soma) * 100) / 100 : Math.round(t * P.num(p.percentual)) / 100;
    soma += v; return { percentual: P.num(p.percentual), quando: p.quando || '', valor: v };
  });
};
P.validade = function(d, publicado){
  if (d.validade) return P.data(d.validade);
  var dias = P.num(d.validadeDias); if (!dias || !publicado) return '';
  var x = new Date(publicado); x.setDate(x.getDate() + dias); return P.data(x.toISOString());
};

/* valor por extenso (reais e centavos) */
var U = ['','um','dois','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze','catorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
var D = ['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
var C = ['','cento','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];
function ate999(n){
  if (n === 0) return ''; if (n === 100) return 'cem';
  var c = Math.floor(n / 100), r = n % 100, p = [];
  if (c) p.push(C[c]);
  if (r < 20) { if (r) p.push(U[r]); }
  else { var d = Math.floor(r / 10), u = r % 10; p.push(D[d] + (u ? ' e ' + U[u] : '')); }
  return p.join(' e ');
}
function inteiro(n){
  if (n === 0) return 'zero';
  var grupos = [], esc = [['',''],['mil','mil'],['milhão','milhões'],['bilhão','bilhões']], i = 0;
  while (n > 0 && i < esc.length) { grupos.push(n % 1000); n = Math.floor(n / 1000); i++; }
  var partes = [];
  for (var g = grupos.length - 1; g >= 0; g--) {
    var v = grupos[g]; if (!v) continue;
    var t = (g === 1 && v === 1) ? 'mil' : ate999(v) + (g ? ' ' + (v === 1 ? esc[g][0] : esc[g][1]) : '');
    partes.push({ t: t, v: v, g: g });
  }
  return partes.map(function(p, k){
    if (k === 0) return p.t;
    var ultimo = k === partes.length - 1;
    return (ultimo && (p.v < 100 || p.v % 100 === 0) ? ' e ' : ' ') + p.t;
  }).join('');
}
P.extenso = function(v){
  v = Math.round(P.num(v) * 100) / 100;
  var r = Math.floor(v), c = Math.round((v - r) * 100), out = [];
  if (r) { var t = inteiro(r); out.push(t + ((r % 1000000 === 0) ? ' de' : '') + (r === 1 ? ' real' : ' reais')); }
  if (c) out.push(inteiro(c) + (c === 1 ? ' centavo' : ' centavos'));
  return out.length ? out.join(' e ') : 'zero real';
};

/* despesas de viagem: quem paga (minha conta / contratante / dividido / sem viagem) */
P.VIAGEM_ITENS = [['passagens','passagens'],['hospedagem','hospedagem'],['alimentacao','alimentação'],['transporte','transporte local']];
P.VIAGEM_LEGADO = 'Para serviços realizados fora de Fortaleza/CE, as despesas de deslocamento, hospedagem e alimentação da CONTRATADA ficarão a cargo da CONTRATANTE, salvo se previsto de outra forma na proposta comercial.';
function listaPt(a){ return a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1] : (a[0] || ''); }
function maiusc(x){ return x ? x.charAt(0).toUpperCase() + x.slice(1) : x; }
P.viagemModo = function(d){
  var v = (d || {}).viagem; if (!v || !v.modo) return '';
  if (v.modo !== 'dividido') return v.modo;
  var n = (v.contratante || []).length; return !n ? 'minha' : n >= P.VIAGEM_ITENS.length ? 'contratante' : 'dividido';
};
P.viagemPartes = function(d){
  var sel = ((d || {}).viagem || {}).contratante || [];
  return { deles: P.VIAGEM_ITENS.filter(function(x){ return sel.indexOf(x[0]) > -1; }).map(function(x){ return x[1]; }),
           meus: P.VIAGEM_ITENS.filter(function(x){ return sel.indexOf(x[0]) < 0; }).map(function(x){ return x[1]; }) };
};
P.VIAGEM_ORIGEM = 'Fortaleza/CE';
P.viagemOrigem = function(d){ var v = (d || {}).viagem || {}; return String(v.origem == null ? P.VIAGEM_ORIGEM : v.origem).trim(); };
function trecho(d){ var v = d.viagem || {}, o = P.viagemOrigem(d), de = String(v.destino || '').trim(); return o && de ? o + ' ⇄ ' + de : ''; }
function trechoC(d){ var v = d.viagem || {}, o = P.viagemOrigem(d), de = String(v.destino || '').trim(); return o && de ? 'trecho ' + o + ' – ' + de + ', ida e volta' : (o ? 'saindo de ' + o : ''); }
function pessoas(d){ return String(((d.viagem || {}).pessoas) || '').trim(); }
function logi(d){ return String(((d.viagem || {}).logistica) || '').trim().replace(/\.$/, ''); }
P.viagemTextoCliente = function(d){
  var m = P.viagemModo(d), pt = P.viagemPartes(d), tr = trecho(d), o = P.viagemOrigem(d), ps = pessoas(d), lg = logi(d);
  var quem = ps ? ' para ' + ps : ' do palestrante', fim = lg ? ' ' + maiusc(lg) + '.' : '';
  if (m === 'minha') return 'Já incluídas no valor as despesas de deslocamento' + (tr ? ' de ' + o + ' a ' + d.viagem.destino.trim() + ' (ida e volta)' : (o ? ' saindo de ' + o : '')) + ', hospedagem e alimentação' + quem + ', sem custo adicional para o contratante.' + fim;
  if (m === 'contratante') return 'Passagens aéreas' + (tr ? ' de ida e volta ' + tr : (o ? ' saindo de ' + o : '')) + ', hospedagem, alimentação e transporte local' + quem + ' ficam por conta do contratante.' + fim;
  if (m === 'dividido'){
    var deles = pt.deles.map(function(x){ return x === 'passagens' && tr ? 'passagens (ida e volta ' + tr + ')' : x; });
    var plD = pt.deles.length > 1 || pt.deles[0] === 'passagens', plM = pt.meus.length > 1 || pt.meus[0] === 'passagens';
    return maiusc(listaPt(deles)) + quem + ' ' + (plD ? 'ficam' : 'fica') + ' por conta do contratante. ' + maiusc(listaPt(pt.meus)) + (plM ? ' já estão incluídos' : ' já está incluído') + ' no valor.' + fim;
  }
  return '';
};
P.viagemContrato = function(d){
  var m = P.viagemModo(d), pt = P.viagemPartes(d), tc = trechoC(d), ps = pessoas(d), lg = logi(d);
  var pq = ps ? ', para ' + ps + ',' : '', lgc = lg ? ', prevendo ' + lg.charAt(0).toLowerCase() + lg.slice(1) : '';
  if (m === 'minha') return 'As despesas de deslocamento' + (tc ? ' (' + tc + ')' : '') + ', hospedagem e alimentação da CONTRATADA' + pq + ' já estão incluídas no valor total, sem custo adicional para a CONTRATANTE.';
  if (m === 'contratante') return 'As despesas de passagens' + (tc ? ' (' + tc + ')' : '') + ', hospedagem, alimentação e transporte local da CONTRATADA' + pq + ' ficarão a cargo da CONTRATANTE, que as providenciará com antecedência, em comum acordo com a CONTRATADA' + lgc + '.';
  if (m === 'dividido'){
    var deles = pt.deles.map(function(x){ return x === 'passagens' && tc ? 'passagens (' + tc + ')' : x; });
    return 'As despesas de ' + listaPt(deles) + ' da CONTRATADA' + pq + ' ficarão a cargo da CONTRATANTE, que as providenciará com antecedência, em comum acordo com a CONTRATADA' + lgc + '. As demais despesas de viagem já estão incluídas no valor total.';
  }
  if (m === 'sem') return '';
  return P.VIAGEM_LEGADO;
};
var ORD = ['primeiro','segundo','terceiro','quarto','quinto','sexto','sétimo','oitavo','nono','décimo'];
/* ajusta o parágrafo de viagem no texto de uma cláusula (contratos antigos têm o texto fixo) */
P.ajustaViagem = function(texto, d){
  var t = String(texto || ''), m = P.viagemModo(d);
  if (m) t = t.replace(/^(\s*Parágrafo\s+\S+\s*[–-]\s*)Para serviços realizados fora de .*$/mi, '$1{{despesas_viagem}}');
  if (m === 'sem' && /\{\{\s*despesas_viagem\s*\}\}/.test(t)){
    var ls = t.split('\n').filter(function(l){ return !/^\s*Parágrafo\s+\S+\s*[–-]\s*\{\{\s*despesas_viagem\s*\}\}\s*$/i.test(l); });
    var n = 0; t = ls.map(function(l){ return l.replace(/^(\s*Parágrafo\s+)(\S+)(\s*[–-])/i, function(a, x, o, y){ if (ORD.indexOf(o.toLowerCase()) < 0) return a; return x + (ORD[n++] || o) + y; }); }).join('\n');
  }
  return t;
};

/* troca {{campos}} do contrato */
P.campos = function(prop, modelo){
  var d = P.efetivo(prop), det = d.detalhes || {}, ct = prop.contratante || {}, cd = (modelo && modelo.contratada) || {}, pgc = (modelo && modelo.pagamento) || {};
  var lista = P.parcelas(d);
  var parc = lista.map(function(p){ return P.pct(p.percentual) + ' (' + P.brl(p.valor) + ') ' + p.quando; });
  var pg = parc.length > 1 ? parc.slice(0, -1).join('; ') + ' e ' + parc[parc.length - 1] : (parc[0] || '');
  var ROM = ['I','II','III','IV','V','VI','VII','VIII','IX','X'];
  var itens = lista.map(function(p, i){ return (ROM[i] || (i + 1)) + '. ' + P.brl(p.valor) + ' (' + P.extenso(p.valor) + '), correspondentes a ' + P.pct(p.percentual) + ' do valor total, ' + p.quando + (i === lista.length - 1 ? '.' : ';'); }).join('\n');
  function semPonto(x){ return String(x || '').trim().replace(/[.;]+$/, ''); }
  var banco = [pgc.titular, pgc.pixExibido ? 'Chave Pix (' + (pgc.pixTipo || 'chave') + '): ' + pgc.pixExibido : '', pgc.banco ? 'Banco: ' + pgc.banco : '', pgc.agencia ? 'Agência: ' + pgc.agencia : '', pgc.conta ? 'Conta: ' + pgc.conta : ''].filter(Boolean).join(' · ');
  return {
    contratante_razao: ct.razao, contratante_cnpj: ct.cnpj, contratante_endereco: ct.endereco,
    contratante_representante: ct.representante, contratante_cpf: ct.cpf,
    contratante_cargo: (prop.aceite && prop.aceite.cargo) || 'representante legal',
    contratada_razao: cd.razao, contratada_cnpj: cd.cnpj, contratada_endereco: cd.endereco, contratada_representante: cd.representante,
    contratada_qualificacao: cd.qualificacao, contato_comprovante: cd.comprovantes,
    solucao: d.solucao, data_evento: det.data_evento, local: det.local, carga_horaria: det.carga_horaria,
    participantes: det.participantes, formato: det.formato,
    valor_total: P.brl(P.total(d)), valor_extenso: P.extenso(P.total(d)), pagamento: pg, parcelas_lista: itens, forma_pagamento: d.formaPagamento,
    dados_bancarios: banco, despesas_viagem: P.viagemContrato(d),
    inclui: (d.inclui || []).filter(Boolean).map(semPonto).join('; '),
    estrutura: (d.estrutura || []).filter(Boolean).map(semPonto).join('; '),
    cidade_foro: (prop.contrato && prop.contrato.cidadeForo) || (modelo && modelo.cidadeForo), data_hoje: P.hoje()
  };
};
P.preenche = function(texto, campos, html){
  return String(texto || '').split(/(\{\{\s*[a-z_]+\s*\}\})/g).map(function(parte){
    var m = parte.match(/^\{\{\s*([a-z_]+)\s*\}\}$/);
    if (!m) return html ? P.esc(parte).replace(/\n/g, '<br>') : parte;
    var v = campos[m[1]];
    if (v == null || String(v).trim() === '') return html ? '<mark class="falta">[a preencher]</mark>' : '[a preencher]';
    return html ? '<span class="campo">' + P.esc(v).replace(/\n/g, '<br>') + '</span>' : String(v);
  }).join('');
};

/* compara versões para destacar o que mudou */
P.igual = function(a, b){ return JSON.stringify(a == null ? null : a) === JSON.stringify(b == null ? null : b); };
P.mudancas = function(atual, anterior){
  var m = { itens: {}, campos: {}, clausulas: {}, alguma: false };
  if (!anterior) return m;
  var a = atual.dados || {}, b = anterior.dados || {};
  (a.itens || []).forEach(function(it, i){
    var velho = (b.itens || [])[i];
    if (!velho || !P.igual(it, velho)) { m.itens[i] = velho ? { antes: velho } : { novo: true }; m.alguma = true; }
  });
  ['desconto','pagamento','formaPagamento','inclui','naoInclui','estrutura','experiencia','objetivos','resultados','opcoes','motivoDesconto','detalhes','solucao','apresentacao','observacoes','viagem'].forEach(function(k){
    if (!P.igual(a[k], b[k])) { m.campos[k] = true; m.alguma = true; }
  });
  if (P.total(a) !== P.total(b)) { m.campos.total = { antes: P.total(b) }; m.alguma = true; }
  if (atual.contrato && anterior.contrato) {
    var ca = atual.contrato.clausulas || [], cb = anterior.contrato.clausulas || [];
    ca.forEach(function(c, i){ if (!cb[i] || !P.igual(c, cb[i])) { m.clausulas[i] = true; m.alguma = true; } });
    if (!P.igual(atual.contrato.abertura, anterior.contrato.abertura)) { m.campos.abertura = true; m.alguma = true; }
  }
  return m;
};

P.destaque = function(t){ return P.esc(t).replace(/\*([^*]+)\*/g, '<em>$1</em>'); };

/* ---------- Pix copia e cola (BR Code estático, padrão do Banco Central) ---------- */
function tlv(id, v){ v = String(v); return id + ('0' + v.length).slice(-2) + v; }
function semAcento(t, n){ return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 .\-]/g, '').toUpperCase().trim().slice(0, n); }
P.crc16 = function(str){
  var crc = 0xFFFF;
  for (var i = 0; i < str.length; i++){
    crc ^= str.charCodeAt(i) << 8;
    for (var j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return ('000' + crc.toString(16).toUpperCase()).slice(-4);
};
P.pix = function(cfg, valor, txid){
  var chave = String(cfg.pixChave || '').trim(); if (!chave) return '';
  var p = tlv('00', '01') + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', chave)) + tlv('52', '0000') + tlv('53', '986');
  if (P.num(valor) > 0) p += tlv('54', P.num(valor).toFixed(2));
  p += tlv('58', 'BR') + tlv('59', semAcento(cfg.nome || 'RECEBEDOR', 25)) + tlv('60', semAcento(cfg.cidade || 'FORTALEZA', 15));
  p += tlv('62', tlv('05', String(txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'));
  p += '6304';
  return p + P.crc16(p);
};

P.copia = function(o){ return JSON.parse(JSON.stringify(o || {})); };
})();
