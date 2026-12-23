/* Gráficos em SVG/HTML sem biblioteca. O atributo data-d guarda o texto do balão. */
const CORES = ["#0089a3", "#d9601a", "#5b4fc7", "#4f8a10", "#c2347a"], CINZA = "#8b9a9f";
const RAMPA = ["#cfe9ef", "#8fcbd8", "#3fa5bb", "#00758b", "#003f4c"];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = (v, d = 0) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });

function curto(v) {
  const a = Math.abs(v);
  return a >= 1e9 ? nf(v / 1e9, 1) + " bi" : a >= 1e6 ? nf(v / 1e6, 1) + " mi" : a >= 1e4 ? nf(v / 1e3) + " mil" : nf(v, a < 10 && v % 1 ? 1 : 0);
}
/** Valor de indicador com a unidade certa. */
function fmt(v, unid) {
  if (v == null) return "sem dado";
  if (unid === "R$ mil") return "R$ " + curto(v * 1000);
  if (unid === "R$") return "R$ " + (Math.abs(v) >= 1e6 ? curto(v) : nf(v));
  if (unid.startsWith("%")) return nf(v, 1) + "%";
  if (unid.startsWith("índice 0")) return nf(v, 3);
  if (Math.abs(v) >= 1e6) return curto(v);
  return nf(v, v % 1 && Math.abs(v) < 100 ? 1 : 0);
}
const refTxt = r => String(r).replace(/^(\d{4})-(\d\d)$/, "$2/$1");
const complemento = u => ["km²", "km", "MW", "hab/km²", "ha"].includes(u) || u.startsWith("por ") ? u : "";

/** series: [{nome, cor, pts:[[ano, valor]]}] */
function linha(series, unid, alt = 170) {
  series = series.filter(s => s.pts && s.pts.length > 1);
  if (!series.length) return '<p class="vazio">Sem série histórica para este território.</p>';
  const L = 520, e = 6, d = 84, t = 18, b = 24, xs = series.flatMap(s => s.pts.map(p => p[0])), ys = series.flatMap(s => s.pts.map(p => p[1]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...ys) || 1;
  const X = x => e + (x - x0) / (x1 - x0) * (L - e - d), Y = y => alt - b - y / y1 * (alt - b - t);
  const rotulo = series.map(q => `${q.nome}: de ${fmt(q.pts[0][1], unid)} em ${q.pts[0][0]} a ${fmt(q.pts.at(-1)[1], unid)} em ${q.pts.at(-1)[0]}`).join("; ");
  let s = `<svg class="graf" viewBox="0 0 ${L} ${alt}" role="img" aria-label="${esc(rotulo)}">`;
  for (const f of [0, .5, 1]) s += `<line x1="${e}" x2="${L - d}" y1="${Y(y1 * f)}" y2="${Y(y1 * f)}" stroke="#d5e1e4"/>` + (f ? `<text x="${e}" y="${Y(y1 * f) - 4}">${fmt(y1 * f, unid)}</text>` : "");
  for (const q of series) {
    const u = q.pts.at(-1);
    s += `<path d="M${q.pts.map(p => X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1)).join("L")}" fill="none" stroke="${q.cor}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="${X(u[0])}" cy="${Y(u[1])}" r="4.5" fill="${q.cor}" stroke="#f3f7f8" stroke-width="2"/><text class="forte" x="${X(u[0]) + 9}" y="${Y(u[1]) + 4}">${fmt(u[1], unid)}</text>`;
  }
  const anos = [...new Set(xs)].sort((a, c) => a - c), larg = (L - e - d) / Math.max(1, anos.length - 1);
  for (const a of anos) {
    const txt = series.map(q => { const p = q.pts.find(z => z[0] === a); return p ? (series.length > 1 ? esc(q.nome) + ": " : "") + fmt(p[1], unid) : ""; }).filter(Boolean).join("<br>");
    s += `<rect x="${X(a) - larg / 2}" y="0" width="${larg}" height="${alt - b}" fill="transparent" data-d="${esc(`<b>${a}</b>${txt}`)}"/>`;
  }
  s += `<text x="${e}" y="${alt - 6}">${x0}</text><text x="${L - d}" y="${alt - 6}" text-anchor="end">${x1}</text></svg>`;
  return s + (series.length > 1 ? chave(series.map(q => [q.nome, q.cor])) : "");
}
const chave = l => `<div class="chave">${l.map(([n, c, x]) => `<span><i style="background:${c}"></i>${esc(n)}${x ? " <b>" + esc(x) + "</b>" : ""}</span>`).join("")}</div>`;

/** itens: [{n, v, txt, cor, ref, dica, cod}]; ref = traço de comparação; cod = nome vira botão que abre o município */
function barras(itens, max, aqui) {
  if (!itens.length) return '<p class="vazio">Sem registro para este território.</p>';
  max = max || Math.max(...itens.map(i => Math.max(i.v, i.ref || 0))) || 1;
  return `<div class="barras">${itens.map(i => (i.cod ? `<button class="n${i.cod === aqui ? " aqui" : ""}" data-mun="${i.cod}">${esc(i.n)}</button>` : `<span class="n" title="${esc(i.n)}">${esc(i.n)}</span>`)
    + `<span class="t" ${i.dica ? `data-d="${esc(i.dica)}"` : ""}><i style="width:${Math.max(0, i.v / max * 100)}%;background:${i.cor || CORES[0]}"></i>${i.ref != null ? `<u style="left:${i.ref / max * 100}%"></u>` : ""}</span><span class="x">${esc(i.txt)}</span>`).join("")}</div>`;
}
/** partes: [[nome, valor]]; o que passar de 5 vira Outros */
function pilha(partes) {
  const t = partes.reduce((a, p) => a + p[1], 0);
  if (!t) return '<p class="vazio">Sem registro para este território.</p>';
  if (partes.length > CORES.length) {
    const o = [...partes].sort((a, b) => b[1] - a[1]);
    partes = [...o.slice(0, CORES.length), ["Outros", o.slice(CORES.length).reduce((a, p) => a + p[1], 0)]];
  }
  const q = partes.map(([n, v], i) => [n, CORES[i] || CINZA, nf(100 * v / t, 1) + "%", v]);
  return `<div class="pilha">${q.map(p => `<i style="flex:${p[3] / t};background:${p[1]}" data-d="${esc(`<b>${esc(p[0])}</b>${p[2]} (${nf(p[3])})`)}"></i>`).join("")}</div>${chave(q)}`;
}
function piramide(p, idades) {
  const L = 300, h = 17, meio = 50, c = L / 2, max = Math.max(...p.m, ...p.f), W = c - meio / 2 - 8, T = [...p.m, ...p.f].reduce((a, b) => a + b, 0);
  let s = `<svg class="graf" viewBox="0 0 ${L} ${idades.length * h + 20}" role="img" aria-label="Pirâmide etária"><text x="${c - meio / 2}" y="12" text-anchor="end">Homens</text><text x="${c + meio / 2}" y="12">Mulheres</text>`;
  idades.forEach((n, i) => {
    const y = 20 + (idades.length - 1 - i) * h, a = p.m[i] / max * W, b = p.f[i] / max * W;
    s += `<rect x="${c - meio / 2 - a}" y="${y}" width="${a}" height="${h - 3}" fill="${CORES[0]}"/><rect x="${c + meio / 2}" y="${y}" width="${b}" height="${h - 3}" fill="${CORES[1]}"/><text x="${c}" y="${y + 11}" text-anchor="middle">${n}</text>
    <rect x="0" y="${y}" width="${L}" height="${h}" fill="transparent" data-d="${esc(`<b>${n} anos</b>Homens: ${nf(p.m[i])}<br>Mulheres: ${nf(p.f[i])}<br>${nf(100 * (p.m[i] + p.f[i]) / T, 1)}% da população`)}"/>`;
  });
  return s + "</svg>";
}
