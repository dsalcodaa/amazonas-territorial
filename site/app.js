/* Amazonas Territorial. Estado na URL: #/<município ou am>/<eixo> */
const $ = id => document.getElementById(id);
const AM = "13", LIMITES = [[-73.9, -9.9], [-56.0, 2.4]];
const EIXOS = {
  geral: { nome: "Visão geral", aba: "pop_estimada", txt: "habitantes", tema: "pop_estimada", nums: [] },
  economico: { nome: "Econômico", aba: "pib", txt: "de PIB", tema: "pib_pc", nums: ["pib", "pib_pc", "ifdm", "desocupacao", "endividamento", "salario_medio"] },
  politico: { nome: "Político", aba: "eleitores", txt: "eleitores", tema: "_eleicao", nums: ["eleitores", "comparecimento", "eleit_mulheres", "eleit_jovens", "eleit_idosos", "eleit_superior"] },
  ambiental: { nome: "Ambiental", aba: "pct_ti", txt: "em terra indígena", tema: "desmatamento", nums: ["pct_uc", "pct_ti", "desmatamento", "focos", "risco_setores", "risco_pessoas"] },
  social: { nome: "Social", aba: "alfabetizacao", txt: "alfabetizados", tema: "renda_media", nums: ["pop_estimada", "densidade", "renda_media", "alfabetizacao", "esgoto_adequado", "pct_indigena"] },
  infraestrutura: { nome: "Infraestrutura", aba: "cob_mor_4g", txt: "com sinal 4G", tema: "cob_mor_4g", nums: ["km_pav", "km_plan", "cob_mor_4g", "potencia_mw", "escolas", "hospitais"] },
  urbano: { nome: "Urbano", aba: "pop_fcu", txt: "em favelas", tema: "sem_calcada", nums: ["pop_fcu", "sem_calcada", "sem_pav", "sem_bueiro", "sem_luz", "sem_arvore"] },
};
const TEMAS_EXTRA = { politico: [["_eleicao", "Mais votado na eleição escolhida"]], social: [["_regioes", "Regiões intermediárias do IBGE"]], urbano: [["_plano", "Situação do plano diretor"]] };
/* t: p ponto, l linha, a área. mun: só abre com município escolhido (arquivo próprio) */
const CAMADAS = {
  locais_votacao: { e: "politico", n: "Locais de votação", t: "p", cor: "#c2347a", raio: ["interpolate", ["linear"], ["sqrt", ["coalesce", ["get", "eleitores"], 0]], 0, 2, 100, 11], on: 1, soMun: 1 },
  uc: { e: "ambiental", n: "Unidades de conservação", t: "a", cor: "#4f8a10", on: 1 },
  ti: { e: "ambiental", n: "Terras indígenas", t: "a", cor: "#d9601a", on: 1 },
  risco: { e: "ambiental", n: "Setores de risco (SGB)", t: "a", cor: "#c2347a", on: 1, centro: 1 },
  setores: { e: "social", n: "Setores censitários", t: "a", mun: 1, on: 1 },
  cnefe: { e: "social", n: "Ensino, saúde e templos (CNEFE)", t: "p", cor: ["match", ["get", "tipo"], "Ensino", "#5b4fc7", "Saúde", "#c2347a", "#d9601a"], amostra: "#5b4fc7", mun: 1 },
  rod_federais: { e: "infraestrutura", n: "Rodovias federais", t: "l", cor: "#c2347a", larg: 3, on: 1 },
  rod_estaduais: { e: "infraestrutura", n: "Rodovias estaduais", t: "l", cor: "#d9601a", larg: 2.6, on: 1 },
  rod_planejadas: { e: "infraestrutura", n: "Rodovias só planejadas", t: "l", cor: "#7b888d", larg: 1.6, traco: [2, 2] },
  ramais: { e: "infraestrutura", n: "Ramais e vicinais", t: "l", cor: "#8a6d00", larg: 1.4 },
  hidrovias: { e: "infraestrutura", n: "Hidrovias", t: "l", cor: "#1f5fd0", larg: 2, traco: [3, 1.5], on: 1 },
  dutos: { e: "infraestrutura", n: "Gasodutos e oleodutos", t: "l", cor: "#3b3f42", larg: 1.8, traco: [2, 2] },
  ip4: { e: "infraestrutura", n: "Portos IP4 (DNIT)", t: "p", cor: "#1f5fd0", on: 1 },
  portos: { e: "infraestrutura", n: "Portos do SNV", t: "p", cor: "#0b2f73" },
  flutuantes: { e: "infraestrutura", n: "Terminais flutuantes", t: "p", cor: "#4aa3ff" },
  aerodromos: { e: "infraestrutura", n: "Aeródromos públicos", t: "p", cor: "#5b4fc7", on: 1 },
  usinas: { e: "infraestrutura", n: "Usinas de energia", t: "p", cor: "#e0a100" },
  erbs: { e: "infraestrutura", n: "Antenas de celular", t: "p", cor: "#5f6b73" },
  escolas: { e: "infraestrutura", n: "Escolas", t: "p", cor: "#4f8a10" },
  seguranca: { e: "infraestrutura", n: "Polícia e bombeiros", t: "p", cor: "#7a1f1f" },
  hospitais: { e: "infraestrutura", n: "Hospitais", t: "p", cor: "#d62f2f" },
  faces: { e: "urbano", n: "Ruas por quadra", t: "l", mun: 1, larg: ["interpolate", ["linear"], ["zoom"], 11, .8, 16, 4.5], on: 1 },
};
const RUA = { c: ["Calçada", "com calçada", "sem calçada"], v: ["Pavimento", "com pavimento", "sem pavimento"], b: ["Bueiro", "com bueiro", "sem bueiro"], i: ["Iluminação", "com poste de luz", "sem poste de luz"], a: ["Árvores", "com árvore", "sem árvore"] };
const ROTULO_PROP = { eleitores: "Eleitores", secoes: "Seções", bairro_tse: "Bairro", zona: "Zona", etnia: "Povo", fase: "Situação", categoria: "Categoria", esfera: "Esfera", area_ha: "Área (ha)", tipo: "Tipo", grau: "Grau", pessoas: "Pessoas", ano: "Vistoria", obra: "Intervenção sugerida", rodovia: "Rodovia", trecho: "Trecho", superficie: "Superfície", situacao: "Situação", km: "Extensão ou posição (km)", revestimento: "Revestimento", rede: "Rede", matriculas: "Matrículas", leitos: "Leitos", leitos_sus: "Leitos SUS", uti: "UTI", combustivel: "Combustível", potencia_mw: "Potência (MW)", tecnologia: "Tecnologia", unidade: "Unidade", status: "Situação", rio: "Rio", localidade: "Localidade", pista_m: "Pista (m)", sit: "Situação", pop: "Moradores", dom: "Domicílios", dens: "Moradores por km²", bairro: "Bairro", l: "Localidade", p: "Moradores" };

let B, EL, mapa, geo, sedes;
const S = { cod: AM, eixo: "geral", tema: "pop_estimada", ano: null, d3: false, eleicao: "2026-presidente-1", rua: "c", ligadas: new Set(Object.keys(CAMADAS).filter(k => CAMADAS[k].on)) };
const pega = async (u, tentativas = 3) => { // conexão lenta costuma cair no meio de arquivo grande
  for (let n = 1; ; n++) {
    try { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return await r.json(); }
    catch (e) { if (n === tentativas) throw e; await new Promise(ok => setTimeout(ok, 800 * n)); }
  }
};
/** refaz o GeoJSON das ruas a partir do formato enxuto de compacta(), em 02_montar.py */
const abreFaces = d => ({ type: "FeatureCollection", features: d.f.map(([n, l, p, a, ...partes]) => ({
  type: "Feature", properties: { n: d.n[n], l: d.l[l], p, c: +a[0], v: +a[1], b: +a[2], i: +a[3], a: +a[4] },
  geometry: { type: "MultiLineString", coordinates: partes.map(q => { let x = 0, y = 0; const o = []; for (let i = 0; i < q.length; i += 2) o.push([(x += q[i]) / 1e5, (y += q[i + 1]) / 1e5]); return o; }) },
})) });
const M = c => B.mun[c], I = k => B.ind[k], nome = c => c === AM ? "Amazonas" : M(c).nome, ehMun = () => S.cod !== AM;
const COD = () => Object.keys(B.mun).filter(c => c !== AM);
const mediana = l => { l = [...l].sort((a, b) => a - b); const n = l.length; return n ? (l[(n - 1) >> 1] + l[n >> 1]) / 2 : null; };
const val = (k, c = S.cod) => c === AM ? I(k).estado ?? mediana(Object.values(I(k).v)) : I(k).v[c];
const ordem = k => Object.entries(I(k).v).sort((a, b) => b[1] - a[1]);
const posicao = (k, c) => { const v = I(k).v[c]; return v == null ? null : 1 + Object.values(I(k).v).filter(x => x > v).length; };
const txt = (k, c) => fmt(val(k, c), I(k).unid);

/* ---------- mapa ---------- */
const rasters = (id, url, maxzoom, attribution) => ({ [id]: { type: "raster", tiles: [url], tileSize: 256, maxzoom, attribution } });
function criaMapa() {
  mapa = new maplibregl.Map({
    container: "mapa", bounds: LIMITES, fitBoundsOptions: { padding: 30 }, maxPitch: 65, attributionControl: { compact: true },
    style: { version: 8, sources: {
      ...rasters("claro", "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", 16, "Esri, HERE, Garmin, © OpenStreetMap"),
      ...rasters("nomes", "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}", 16, ""),
      ...rasters("satelite", "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", 18, "Esri, Maxar, Earthstar Geographics") },
    layers: [{ id: "papel", type: "background", paint: { "background-color": "#e3ecee" } }, { id: "satelite", type: "raster", source: "satelite", layout: { visibility: "none" } }, { id: "claro", type: "raster", source: "claro" }] },
  });
  mapa.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
  mapa.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");
  return new Promise(ok => mapa.once("load", ok));
}
function montaMapa() {
  mapa.addSource("mun", { type: "geojson", data: geo });
  const cor = ["coalesce", ["feature-state", "cor"], "#c9d3d6"];
  mapa.addLayer({ id: "mun", type: "fill", source: "mun", paint: { "fill-color": cor, "fill-opacity": .82 } });
  mapa.addLayer({ id: "mun-linha", type: "line", source: "mun", paint: { "line-color": "#fff", "line-width": 1 } });
  mapa.addLayer({ id: "mun-3d", type: "fill-extrusion", source: "mun", layout: { visibility: "none" }, paint: { "fill-extrusion-color": cor, "fill-extrusion-height": ["coalesce", ["feature-state", "alt"], 0], "fill-extrusion-opacity": .92 } });
  mapa.addLayer({ id: "sel", type: "line", source: "mun", filter: ["==", "cod", ""], paint: { "line-color": "#d9601a", "line-width": 3 } });
  mapa.addLayer({ id: "sobre", type: "line", source: "mun", filter: ["==", "cod", ""], paint: { "line-color": "#003f4c", "line-width": 2.5 } });
  mapa.addLayer({ id: "nomes", type: "raster", source: "nomes" });
  const pol = () => S.d3 ? "mun-3d" : "mun";
  // no estado, clicar em área protegida abre o município; dentro dele, abre a ficha da área
  const det = () => Object.keys(CAMADAS).filter(k => ehMun() || CAMADAS[k].t !== "a").map(k => "c-" + k).filter(k => mapa.getLayer(k) && mapa.getLayoutProperty(k, "visibility") !== "none");
  mapa.on("mousemove", e => {
    const d = det(), p = d.length ? mapa.queryRenderedFeatures(e.point, { layers: d })[0] : null;
    const f = mapa.queryRenderedFeatures(e.point, { layers: [pol()] })[0];
    mapa.getCanvas().style.cursor = p || f ? "pointer" : "";
    mapa.setFilter("sobre", ["==", "cod", f && !p ? f.properties.cod : ""]);
    if (p) balao(tituloFeicao(p) + "<br>Clique para ver os detalhes", e.originalEvent);
    else if (f) balao(`<b>${esc(f.properties.nome)}</b>${textoTema(f.properties.cod)}`, e.originalEvent);
    else balao();
  });
  mapa.on("mouseout", () => { balao(); mapa.setFilter("sobre", ["==", "cod", ""]); });
  mapa.on("click", e => {
    const d = det(), p = d.length ? mapa.queryRenderedFeatures(e.point, { layers: d })[0] : null;
    if (p) return new maplibregl.Popup({ maxWidth: "300px" }).setLngLat(e.lngLat).setHTML(ficha(p)).addTo(mapa);
    const f = mapa.queryRenderedFeatures(e.point, { layers: [pol()] })[0];
    if (f && f.properties.cod !== S.cod) vai(f.properties.cod);
  });
}
const camadaDe = f => f.layer.id.slice(2);
function tituloFeicao(f) {
  const p = f.properties, k = camadaDe(f);
  if (k === "setores") return `<b>Setor ${p.sit === "Urbana" ? "urbano" : "rural"}</b>${p.pop == null ? "sem dado" : nf(p.pop) + " moradores"}`;
  if (k === "faces") return `<b>${esc(p.n || "Rua sem nome")}</b>${estadoRua(p, S.rua)}`;
  return `<b>${esc(p.nome || p.local || p.rodovia || p.trecho || CAMADAS[k].n)}</b>${esc(CAMADAS[k].n)}`;
}
const estadoRua = (p, a) => p[a] === 0 ? RUA[a][0] + " não declarado" : a === "a" ? RUA.a[p.a === 1 ? 2 : 1] : RUA[a][p[a] === 1 ? 1 : 2];
function ficha(f) {
  const p = f.properties, k = camadaDe(f);
  if (k === "faces") return `<b>${esc(p.n || "Rua sem nome")}</b>${nf(p.p)} moradores neste lado da quadra<br>` + Object.keys(RUA).map(a => estadoRua(p, a)).join("<br>");
  const t = p.nome || p.local || p.rodovia || p.trecho || CAMADAS[k].n;
  return `<b>${esc(t)}</b>${esc(CAMADAS[k].n)}<br>` + Object.entries(p).filter(([c, v]) => ROTULO_PROP[c] && v !== t && String(v).trim() && v !== "null").map(([c, v]) => `${ROTULO_PROP[c]}: ${esc(typeof v === "number" ? nf(v, v % 1 ? 1 : 0) : v)}`).join("<br>");
}

/* ---------- pintura ---------- */
const temSerie = k => !k.startsWith("_") && Object.keys(I(k).serie).length > 30;
let quebrasCache = {};
function quebras(k) { // quintis sobre a série toda, para a cor significar o mesmo em qualquer ano
  if (quebrasCache[k]) return quebrasCache[k];
  const l = (temSerie(k) ? Object.values(I(k).serie).flat().map(p => p[1]) : Object.values(I(k).v)).sort((a, b) => a - b);
  const q = [.2, .4, .6, .8].map(f => l[Math.floor(f * (l.length - 1))]);
  return quebrasCache[k] = [...new Set(q)].filter(x => x > l[0] || l[0] === 0);
}
const valorMapa = c => { const i = I(S.tema); if (S.ano == null) return i.v[c]; const p = (i.serie[c] || []).find(x => x[0] === S.ano); return p ? p[1] : null; };
const corVal = (k, v) => { const q = quebras(k), n = q.filter(x => v > x).length; return RAMPA[q.length === 4 ? n : Math.round(n * 4 / Math.max(1, q.length))]; };
const planoSit = c => { const p = M(c).plano; if (p.tem !== "Sim") return 0; const a = p.revisao || p.ano; return !a ? 3 : 2026 - a > 10 ? 1 : 2; };
const PLANO = [["Sem plano diretor", "#d9601a"], ["Lei ou revisão com mais de 10 anos", "#e8b26b"], ["Lei ou revisão nos últimos 10 anos", "#0089a3"], ["Tem plano, ano não informado", CINZA]];
const REG = () => [...new Set(COD().map(c => M(c).rgint))].sort();

/** entidades coloridas da eleição: 5 primeiras; prefeito agrupa por partido do mais votado */
function eleicaoCores(k = S.eleicao) {
  const e = EL[k];
  if (e.cargo !== "Prefeito") return e.c.slice(0, 5).map((c, i) => ({ id: i, n: `${c[0]} (${c[1]})`, cor: CORES[i], t: c[2] }));
  const q = {}; for (const m of Object.values(e.m)) if (m[0]) { const p = e.c[m[0][0]][1]; q[p] = (q[p] || 0) + 1; }
  return Object.entries(q).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([p, n], i) => ({ id: p, n: p, cor: CORES[i], t: n }));
}
function vencedor(c, k = S.eleicao) {
  const e = EL[k], m = e.m[c]; if (!m || !m.length) return null;
  const t = m.reduce((a, x) => a + x[1], 0), x = e.c[m[0][0]];
  return { i: m[0][0], nome: x[0], part: x[1], v: m[0][1], pct: 100 * m[0][1] / t };
}
const nomeEleicao = k => { const e = EL[k]; return `${e.cargo} ${e.ano}, ${e.turno}º turno`; };
function textoTema(c) {
  if (S.tema === "_eleicao") { const v = vencedor(c); return v ? `${esc(v.nome)} (${esc(v.part)}): ${nf(v.pct, 1)}% dos votos válidos` : "Sem disputa neste turno"; }
  if (S.tema === "_plano") return PLANO[planoSit(c)][0];
  if (S.tema === "_regioes") return `Região intermediária: ${esc(M(c).rgint)}<br>Região imediata: ${esc(M(c).rgi)}`;
  const v = valorMapa(c); return `${esc(I(S.tema).nome)}<br>${fmt(v, I(S.tema).unid)} ${complemento(I(S.tema).unid)}`;
}
function pinta() {
  const t = S.tema, cores = t === "_eleicao" ? eleicaoCores() : null, regs = REG();
  const max = t[0] === "_" ? 0 : Math.max(...(temSerie(t) ? Object.values(I(t).serie).flat().map(p => p[1]) : Object.values(I(t).v)));
  for (const c of COD()) {
    let cor = "#c9d3d6", alt = 0;
    if (cores) { const v = vencedor(c); if (v) { const e = EL[S.eleicao].cargo === "Prefeito" ? cores.find(x => x.id === v.part) : cores[v.i]; cor = e ? e.cor : CINZA; alt = v.pct / 100; } }
    else if (t === "_plano") cor = PLANO[planoSit(c)][1];
    else if (t === "_regioes") cor = CORES[regs.indexOf(M(c).rgint)];
    else { const v = valorMapa(c); if (v != null) { cor = corVal(t, v); alt = Math.max(0, v) / max; } }
    mapa.setFeatureState({ source: "mun", id: +c }, { cor, alt: 4000 + alt * 380000 });
  }
  legenda(cores, regs);
}
function legenda(cores, regs) {
  const t = S.tema; let h;
  const cat = l => `<div class="leg-c">${l.map(([n, c]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join("")}</div>`;
  if (cores) h = `<div class="leg-t">${EL[S.eleicao].cargo === "Prefeito" ? "Partido do mais votado" : "Mais votado"}: ${esc(nomeEleicao(S.eleicao))}</div>` + cat([...cores.map(c => [c.n, c.cor]), ["Outros", CINZA]]);
  else if (t === "_plano") h = '<div class="leg-t">Plano diretor (declarado ao IBGE em 2025)</div>' + cat(PLANO);
  else if (t === "_regioes") h = '<div class="leg-t">Regiões intermediárias</div>' + cat(regs.map((r, i) => [r, CORES[i]]));
  else {
    const q = quebras(t), i = I(t), lim = q.map(x => fmt(x, i.unid));
    const c = q.length === 4 ? RAMPA : [...q, 0].map((_, n) => RAMPA[Math.round(n * 4 / Math.max(1, q.length))]);
    h = `<div class="leg-t">${esc(i.nome)}${S.ano == null ? ` (${esc(refTxt(i.ref))})` : ""}</div><div class="leg-e">` + c.map((x, n) => `<div><i style="background:${x}"></i>${n === 0 ? "até " + lim[0] : n === c.length - 1 ? "acima de " + lim[n - 1] : "até " + lim[n]}</div>`).join("") + "</div>";
  }
  $("legenda").innerHTML = h;
}

/* ---------- linha do tempo ---------- */
let relogio;
function paraRelogio() { clearInterval(relogio); relogio = null; $("play").textContent = "▶"; }
const anosDe = k => [...new Set(Object.values(I(k).serie).flat().map(p => p[0]))].sort((a, b) => a - b);
function preparaTempo() {
  paraRelogio();
  const on = temSerie(S.tema); $("tempo").hidden = !on;
  if (!on) { S.ano = null; return; }
  const a = anosDe(S.tema), ref = +String(I(S.tema).ref).slice(0, 4);
  S.ano = a.includes(ref) ? ref : a.at(-1);
  $("ano").min = 0; $("ano").max = a.length - 1; $("ano").value = a.indexOf(S.ano); $("ano-txt").textContent = S.ano;
}
function poeAno(i) { const a = anosDe(S.tema); S.ano = a[i]; $("ano").value = i; $("ano-txt").textContent = S.ano + (S.tema === "focos" && S.ano === 2026 ? " (até nov.)" : ""); pinta(); }
$("ano").oninput = e => { paraRelogio(); poeAno(+e.target.value); };
$("play").onclick = () => {
  if (relogio) return paraRelogio();
  $("play").textContent = "❚❚"; const n = anosDe(S.tema).length;
  if (+$("ano").value === n - 1) poeAno(0);
  relogio = setInterval(() => { const i = +$("ano").value + 1; if (i >= n) return paraRelogio(); poeAno(i); }, 750);
};

/* ---------- camadas de detalhe ---------- */
const corRua = () => ["case", ["==", ["get", S.rua], 0], "#a3adb0", S.rua === "a" ? ["==", ["get", "a"], 1] : ["==", ["get", S.rua], 2], "#d9601a", "#0089a3"];
const DENS = ["case", ["has", "dens"], ["step", ["get", "dens"], RAMPA[0], 10, RAMPA[1], 1000, RAMPA[2], 5000, RAMPA[3], 12000, RAMPA[4]], "#c9d3d6"];
const baixadas = {};
async function mostraCamadas() {
  const cod = S.cod;
  for (const [k, c] of Object.entries(CAMADAS)) {
    const id = "c-" + k, ver = c.e === S.eixo && S.ligadas.has(k) && (!(c.mun || c.soMun) || ehMun());
    if (!ver) { for (const x of [id, id + "-b"]) if (mapa.getLayer(x)) mapa.setLayoutProperty(x, "visibility", "none"); continue; }
    const arq = c.mun ? `data/${k}/${cod}.json` : `data/camadas/${k}.geojson`;
    if (baixadas[k] !== arq) {
      let d;
      const aviso = document.createElement("p"); aviso.textContent = `Carregando ${c.n.toLowerCase()}…`; aviso.setAttribute("role", "status"); $("lista-camadas").append(aviso);
      try { d = await pega(arq); if (k === "faces") d = abreFaces(d); } catch { $("lista-camadas").insertAdjacentHTML("beforeend", `<p>Não foi possível abrir “${esc(c.n)}”. Recarregue a página.</p>`); continue; }
      finally { aviso.remove(); }
      if (cod !== S.cod || c.e !== S.eixo) return; // o usuário já mudou de lugar
      baixadas[k] = arq;
      if (mapa.getSource(id)) mapa.getSource(id).setData(d); else criaCamada(id, k, c, d);
    }
    for (const x of [id, id + "-b"]) if (mapa.getLayer(x)) mapa.setLayoutProperty(x, "visibility", "visible");
    if (c.t === "p" && !c.mun) mapa.setFilter(id, ehMun() ? ["==", ["get", "mun"], cod] : null);
    if (k === "risco") for (const x of [id, id + "-b"]) mapa.setFilter(x, ehMun() ? ["==", ["get", "cod"], cod] : null);
    if (k === "faces") mapa.setPaintProperty(id, "line-color", corRua());
  }
}
function criaCamada(id, k, c, data) {
  mapa.addSource(id, { type: "geojson", data });
  const antes = c.t === "a" ? "mun-linha" : undefined;
  if (c.t === "a") {
    mapa.addLayer({ id, type: "fill", source: id, paint: { "fill-color": k === "setores" ? DENS : c.cor, "fill-opacity": k === "setores" ? .72 : k === "risco" ? .6 : .38 } }, antes);
    mapa.addLayer({ id: id + "-b", type: "line", source: id, paint: { "line-color": k === "setores" ? "#fff" : c.cor, "line-width": k === "setores" ? .5 : k === "risco" ? ["interpolate", ["linear"], ["zoom"], 5, 6, 11, 2] : 1 } }, antes);
  } else if (c.t === "l") mapa.addLayer({ id, type: "line", source: id, layout: { "line-cap": c.traco ? "butt" : "round", "line-join": "round" }, paint: { "line-color": c.cor || corRua(), "line-width": c.larg, ...(c.traco ? { "line-dasharray": c.traco } : {}) } });
  else mapa.addLayer({ id, type: "circle", source: id, paint: { "circle-color": c.cor, "circle-radius": c.raio || ["interpolate", ["linear"], ["zoom"], 5, 3.5, 12, 7], "circle-stroke-color": "#fff", "circle-stroke-width": 1.2, "circle-opacity": .9 } });
}
function listaCamadas() {
  const l = Object.entries(CAMADAS).filter(([, c]) => c.e === S.eixo);
  $("camadas").hidden = !l.length;
  let h = l.filter(([, c]) => !(c.mun || c.soMun) || ehMun()).map(([k, c]) => `<label><input type="checkbox" data-c="${k}" ${S.ligadas.has(k) ? "checked" : ""}><i class="${c.t}" style="background:${k === "setores" ? RAMPA[2] : k === "faces" ? CORES[0] : c.amostra || c.cor}"></i>${esc(c.n)}</label>`).join("");
  if (S.eixo === "urbano" && ehMun()) h += `<select id="rua" aria-label="Item da rua">${Object.entries(RUA).map(([k, r]) => `<option value="${k}" ${k === S.rua ? "selected" : ""}>${r[0]}</option>`).join("")}</select>` + chave([["Tem", CORES[0]], ["Não tem", CORES[1]], ["Não declarado", "#a3adb0"]]);
  if (S.eixo === "social" && ehMun() && S.ligadas.has("setores")) h += "<p>Moradores por km²</p>" + chave([["até 10", RAMPA[0]], ["até 1 mil", RAMPA[1]], ["até 5 mil", RAMPA[2]], ["até 12 mil", RAMPA[3]], ["mais", RAMPA[4]]]);
  if (["urbano", "social", "politico"].includes(S.eixo) && !ehMun()) h += `<p>Escolha um município para ver ${{ urbano: "as ruas quadra a quadra", social: "os setores censitários", politico: "os locais de votação" }[S.eixo]}.</p>`;
  $("lista-camadas").innerHTML = h;
  if ($("rua")) $("rua").onchange = e => { S.rua = e.target.value; mapa.setPaintProperty("c-faces", "line-color", corRua()); };
}
$("lista-camadas").addEventListener("change", e => { const k = e.target.dataset.c; if (!k) return; e.target.checked ? S.ligadas.add(k) : S.ligadas.delete(k); if (k === "setores") { listaCamadas(); veu(); } mostraCamadas(); });

/** com município aberto, o resto do estado recua e o detalhe aparece */
function veu() {
  const detalhe = ehMun() && (S.eixo === "urbano" || (S.eixo === "social" && S.ligadas.has("setores")) || S.eixo === "ambiental");
  const camadaPol = !ehMun() && S.eixo === "ambiental" && (S.ligadas.has("uc") || S.ligadas.has("ti"));
  const sat = $("fundo").value === "satelite"; // no satélite a cor vira véu para a imagem aparecer
  mapa.setPaintProperty("mun", "fill-opacity", ehMun() ? ["case", ["==", ["get", "cod"], S.cod], detalhe ? .04 : sat ? .12 : .6, .3] : sat ? .45 : camadaPol ? .6 : .82);
  mapa.setFilter("sel", ["==", "cod", ehMun() ? S.cod : ""]);
  mapa.setLayoutProperty("mun", "visibility", S.d3 ? "none" : "visible");
  mapa.setLayoutProperty("mun-3d", "visibility", S.d3 ? "visible" : "none");
  mapa.setFilter("mun-3d", null);
}
function enquadra() {
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches, op = { duration: calmo ? 0 : 1300, pitch: S.d3 ? 52 : 0, bearing: S.d3 ? -12 : 0 };
  if (!ehMun()) return mapa.fitBounds(LIMITES, { padding: 30, ...op });
  const sede = sedes.features.find(f => f.properties.cod === S.cod);
  if (S.eixo === "urbano" && sede && !S.d3) return mapa.flyTo({ center: sede.geometry.coordinates, zoom: S.cod === "1302603" ? 11.6 : 13.2, ...op });
  const b = M(S.cod).bbox; mapa.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: { top: 130, bottom: 110, left: 40, right: 60 }, ...op });
}
$("b3d").onclick = () => { S.d3 = !S.d3; $("b3d").setAttribute("aria-pressed", S.d3); veu(); enquadra(); };
$("fundo").onchange = e => { const f = e.target.value; for (const x of ["claro", "satelite"]) mapa.setLayoutProperty(x, "visibility", x === f ? "visible" : "none"); mapa.setLayoutProperty("nomes", "visibility", f === "nenhum" ? "none" : "visible"); veu(); };

/* ---------- painel ---------- */
const bloco = (t, corpo, sub, fonte) => `<section class="bloco"><h3>${t}</h3>${sub ? `<p class="sub">${sub}</p>` : ""}${corpo}${fonte ? `<p class="fonte">Fonte: ${esc(fonte)}</p>` : ""}</section>`;
const obj = o => Object.entries(o || {}).filter(p => p[1] > 0);
function compara(k) {
  if (!ehMun()) return I(k).estado == null ? "mediana dos municípios" : `referência ${esc(refTxt(I(k).ref))}`;
  const p = posicao(k, S.cod); return p ? `${p}º de ${Object.keys(I(k).v).length}` + (I(k).unid.startsWith("%") || I(k).estado == null ? `, ${I(k).estado == null ? "mediana" : "AM"} ${txt(k, AM)}` : "") : "não informado";
}
const numeros = l => `<div class="numeros">${l.map(k => `<button data-tema="${k}" aria-pressed="${k === S.tema}" ${I(k).nota ? `data-d="${esc(esc(I(k).nota))}"` : ""}><span class="r">${esc(I(k).nome)}</span><span class="v">${txt(k)} <small>${val(k) == null ? "" : complemento(I(k).unid)}</small></span><span class="p">${compara(k)}</span></button>`).join("")}</div>`;
const serieDe = k => ehMun() ? I(k).serie[S.cod] : I(k).serie_estado?.length ? I(k).serie_estado : anosDe(k).map(a => [a, mediana(Object.values(I(k).serie).flatMap(s => s.filter(p => p[0] === a).map(p => p[1])))]);
function graficoSerie(k, titulo, sub) { return bloco(titulo, linha([{ nome: nome(S.cod), cor: CORES[0], pts: serieDe(k) }], I(k).unid), (I(k).estado == null && !ehMun() ? "Mediana dos municípios. " : "") + (sub || ""), I(k).fonte); }
function ranking() {
  const k = S.tema; if (k[0] === "_") return "";
  return bloco(`Ranking dos municípios: ${esc(I(k).nome)}`, `<div class="rank" tabindex="0">${barras(ordem(k).map(([c, v], i) => ({ n: `${i + 1}. ${M(c).nome}`, v, txt: fmt(v, I(k).unid), cod: c, cor: c === S.cod ? CORES[1] : CORES[0] })), 0, S.cod)}</div>`, `Referência ${esc(refTxt(I(k).ref))}. Clique em um número acima para trocar o indicador, ou em um nome para abrir o município.`, I(k).fonte);
}
const tabela = (cab, l) => l.length ? `<table><thead><tr>${cab.map((c, i) => `<th class="${i && /%|Pessoas|Moradores|Valor|Votos/.test(c) ? "num" : ""}">${c}</th>`).join("")}</tr></thead><tbody>${l.map(r => `<tr>${r.map((x, i) => `<td class="${i && /%|Pessoas|Moradores|Valor|Votos/.test(cab[i]) ? "num" : ""}">${x}</td>`).join("")}</tr>`).join("")}</tbody></table>` : '<p class="vazio">Nenhum registro na base para este território.</p>';
const soma = o => Object.values(o).reduce((a, b) => a + b, 0);

const PAINEL = {
  geral() {
    const c = S.cod, m = M(c);
    const frase = ehMun() ? `${txt("pop_estimada")} habitantes em ${nf(val("area"))} km². Fica na região imediata de ${esc(m.rgi)}, região intermediária de ${esc(m.rgint)}.` : `${txt("pop_estimada")} de habitantes em 62 municípios e ${nf(val("area") / 1e6, 2)} milhão de km². Clique em um município no mapa para abrir as janelas dele.`;
    const tres = { economico: ["pib", "pib_pc", "ifdm"], politico: ["eleitores", "comparecimento", "eleit_jovens"], ambiental: ["pct_uc", "pct_ti", "desmatamento"], social: ["renda_media", "alfabetizacao", "esgoto_adequado"], infraestrutura: ["cob_mor_4g", "potencia_mw", "escolas"], urbano: ["pop_fcu", "sem_calcada", "sem_pav"] };
    let h = `<p class="frase">${frase}</p>` + bloco("Leitura por eixo", Object.entries(tres).map(([e, l]) => `<button class="resumo-eixo" data-eixo="${e}"><b>${EIXOS[e].nome}</b><span>${l.map(k => `<span><small>${esc(I(k).nome)}</small><strong>${txt(k)}</strong>${!ehMun() && I(k).estado == null ? "<small>mediana dos municípios</small>" : ""}</span>`).join("")}</span></button>`).join(""), "Abra um eixo para ver gráficos, mapa e fontes.");
    if (ehMun()) { const v = COD().filter(x => M(x).rgi === m.rgi).sort((a, b) => val("pop_estimada", b) - val("pop_estimada", a)); h += bloco(`Vizinhos na região imediata de ${esc(m.rgi)}`, barras(v.map(x => ({ n: M(x).nome, v: val("pop_estimada", x), txt: txt("pop_estimada", x), cod: x, cor: x === c ? CORES[1] : CORES[0] })), 0, c), "População estimada em 2026", I("pop_estimada").fonte); }
    return h + graficoSerie("pop_estimada", "População estimada") + ranking();
  },
  economico() {
    const m = M(S.cod), va = [["Agropecuária", "va_agro"], ["Indústria", "va_ind"], ["Serviços", "va_serv"], ["Administração pública", "va_adm"]].map(([n, k]) => [n, Math.max(0, val(k) ?? 0)]);
    const maior = [...va].sort((a, b) => b[1] - a[1])[0];
    let h = `<p class="frase">${maior[0]} responde por ${nf(maior[1], 1)}% do que ${ehMun() ? "o município" : "o estado"} produz.</p>` + numeros(EIXOS.economico.nums);
    h += bloco("Do que a economia vive", pilha(va), `Participação no valor adicionado (${esc(I("va_agro").ref)})`, I("va_agro").fonte);
    h += graficoSerie("pib", "PIB ano a ano", "Preços correntes, sem descontar a inflação.") + graficoSerie("ifdm", "Índice Firjan de Desenvolvimento Municipal", "De 0 a 1. Até 0,4 é baixo; de 0,4 a 0,6, regular; de 0,6 a 0,8, moderado; acima, alto.");
    if (ehMun()) {
      const c = m.capag, d = val("dcl");
      if (c) h += bloco("Contas da prefeitura", `<div class="notas"><div><b>${esc(c.nota)}</b>Nota final (CAPAG)</div><div><b>${esc(c.n1)}</b>Endividamento</div><div><b>${esc(c.n2)}</b>Poupança corrente</div><div><b>${esc(c.n3)}</b>Liquidez</div></div>` + (d != null ? `<p style="margin-top:9px">${d >= 0 ? `Dívida consolidada líquida de <b>${fmt(d, "R$")}</b>.` : `A prefeitura declara ter <b>${fmt(-d, "R$")}</b> em caixa acima do que deve.`}</p>` : ""), "Nota do Tesouro para a capacidade de pagamento. A ou B é requisito para tomar crédito com garantia da União.", I("endividamento").fonte + "; Siconfi");
      const r = m.rural || {}; h += '<div class="duas">' + bloco("Principais lavouras", barras((r.pam_valor || []).slice(0, 6).map(([n, v]) => ({ n, v, txt: fmt(v, "R$ mil") }))), "Valor da produção", "IBGE, Produção Agrícola Municipal") + bloco("Extrativismo", barras((r.pevs_valor || []).slice(0, 6).map(([n, v]) => ({ n, v, txt: fmt(v, "R$ mil") }))), "Valor da produção", "IBGE, PEVS") + "</div>";
    } else { const q = {}; for (const c of COD()) { const n = M(c).capag?.nota || "sem nota"; q[n] = (q[n] || 0) + 1; } h += bloco("Nota de crédito das prefeituras (CAPAG)", barras(Object.entries(q).sort().map(([n, v]) => ({ n: n.length < 3 ? "Nota " + n : n, v, txt: nf(v) }))), "Quantos municípios têm cada nota do Tesouro.", I("endividamento").fonte); }
    return h + ranking();
  },
  politico() {
    const e = EL[S.eleicao], cores = eleicaoCores(), pref = e.cargo === "Prefeito", corDe = i => pref ? cores.find(x => x.id === e.c[i][1])?.cor || CINZA : CORES[i] || CINZA;
    const el = M(S.cod).eleitor, v = ehMun() ? vencedor(S.cod) : null;
    const op = Object.keys(EL).sort((a, b) => b.localeCompare(a)).map(k => `<option value="${k}" ${k === S.eleicao ? "selected" : ""}>${esc(nomeEleicao(k))}${k.endsWith("prefeito-2") ? " (só Manaus)" : ""}</option>`).join("");
    let res;
    if (ehMun()) { const l = e.m[S.cod] || [], t = l.reduce((a, x) => a + x[1], 0); res = barras(l.slice(0, 8).map(([i, q]) => ({ n: `${e.c[i][0]} (${e.c[i][1]})`, v: q, txt: nf(100 * q / t, 1) + "%", cor: corDe(i), dica: `${nf(q)} votos${e.c[i][3] ? "<br>Eleito" : ""}` }))); }
    else if (pref) res = barras(cores.map(c => ({ n: c.n, v: c.t, txt: `${c.t} municípios`, cor: c.cor })));
    else { const t = e.c.reduce((a, x) => a + x[2], 0); res = barras(e.c.slice(0, 8).map((x, i) => ({ n: `${x[0]} (${x[1]})`, v: x[2], txt: nf(100 * x[2] / t, 1) + "%", cor: corDe(i), dica: `${nf(x[2])} votos no Amazonas` }))); }
    const pres = k => { const l = ehMun() ? [EL[k].pres[S.cod]].filter(Boolean) : Object.values(EL[k].pres); return l.length ? 100 * l.reduce((a, x) => a + x[1], 0) / l.reduce((a, x) => a + x[0], 0) : null; };
    const comp = ["2018-presidente-1", "2020-prefeito-1", "2022-presidente-1", "2024-prefeito-1", "2026-presidente-1"].map(k => [EL[k].ano, pres(k)]).filter(p => p[1] != null);
    let h = `<p class="frase">${txt("eleitores")} eleitores aptos em 2026; ${txt("comparecimento")} votaram no 1º turno.</p>` + numeros(EIXOS.politico.nums);
    h += bloco("Resultado das eleições", `<select id="sel-eleicao" aria-label="Eleição">${op}</select><div style="margin-top:12px">${res}</div>` + (e.cargo === "Senador" && e.ano !== 2022 ? '<p class="fonte">Duas vagas: cada eleitor votou em dois nomes.</p>' : ""), "A escolha também muda o mapa. Percentual dos votos válidos.", `TSE, votação por município e zona, ${e.data}. Eleições suplementares não entram`);
    if (ehMun()) h += bloco("Quem venceu aqui", tabela(["Eleição", "Mais votado", "Votos"], Object.keys(EL).sort((a, b) => b.localeCompare(a)).map(k => [k, vencedor(S.cod, k)]).filter(x => x[1]).map(([k, x]) => [`<button class="link" data-eleicao="${k}">${esc(nomeEleicao(k))}</button>`, `${esc(x.nome)} (${esc(x.part)})`, nf(x.pct, 1) + "%"])), "Mais votado no município em cada disputa desde 2018.");
    h += bloco("Comparecimento no 1º turno", linha([{ nome: nome(S.cod), cor: CORES[0], pts: comp }], "%", 140), "", "TSE, detalhe da votação");
    h += '<div class="duas">' + bloco("Idade do eleitor", barras(el.faixas.map((x, i) => ({ n: B.faixas_eleitor[i] + " anos", v: x, txt: nf(100 * x / soma(el.faixas), 1) + "%", dica: nf(x) + " eleitores" })))) + bloco("Escolaridade do eleitor", barras(obj(el.escolaridade).map(([n, x]) => ({ n, v: x, txt: nf(100 * x / soma(el.escolaridade), 1) + "%", dica: nf(x) + " eleitores" })))) + "</div>";
    return h + ranking();
  },
  ambiental() {
    const a = M(S.cod).amb, r = a.risco;
    let h = `<p class="frase">${nf(val("pct_uc"), 1)}% do território está em unidade de conservação e ${nf(val("pct_ti"), 1)}% em terra indígena. As duas áreas podem se sobrepor.</p>` + numeros(EIXOS.ambiental.nums);
    h += graficoSerie("desmatamento", "Desmatamento por ano", "Área derrubada em cada ano, em km².") + graficoSerie("focos", "Focos de calor por ano", "2026 vai até novembro.");
    h += bloco("Áreas de risco mapeadas", r.n ? barras(obj(r.tipos).sort((x, y) => y[1] - x[1]).map(([n, v]) => ({ n, v, txt: nf(v) }))) + `<p style="margin-top:8px">${nf(r.graus["Muito alto"] || 0)} setores de risco muito alto e ${nf(r.graus["Alto"] || 0)} de risco alto, com ${nf(r.pessoas)} pessoas.</p>` : '<p class="vazio">Nenhum setor deste município na base do SGB. Isso não prova que não há risco.</p>', "Setores vistoriados em campo pelo Serviço Geológico do Brasil, por tipo de ameaça.", "SGB, setorização de risco geológico");
    if (ehMun()) {
      if (r.n) h += bloco("Setores com mais gente", tabela(["Local", "Ameaça", "Grau", "Pessoas"], r.lista.slice(0, 8).map(x => [esc(x[0]), esc(x[1]), esc(x[2]), nf(x[3])])));
      h += bloco("Unidades de conservação", tabela(["Unidade", "Esfera", "% do município"], a.uc.slice(0, 12).map(x => [esc(titulo(x[0])), esc(x[2]), nf(x[3], 1)])), "", "MMA, CNUC") + bloco("Terras indígenas", tabela(["Terra", "Povo", "Situação", "% do município"], a.ti.slice(0, 12).map(x => [esc(x[0]), esc(x[1]), esc(x[2]), nf(x[3], 1)])), "", "Funai");
      const g = M(S.cod).gestao_risco; h += bloco("O que a prefeitura declara ter", tabela(["Instrumento", "Resposta em 2025"], [["Mapeamento de áreas de risco de enchente", esc(g.mapeamento)], ["Plano Municipal de Redução de Riscos", esc(g.plano_reducao)]]), "", "IBGE, MUNIC 2025");
    }
    return h + ranking();
  },
  social() {
    const m = M(S.cod), cn = m.cnefe, ESP = { 1: "Domicílio particular", 2: "Domicílio coletivo", 3: "Agropecuário", 4: "Ensino", 5: "Saúde", 6: "Outras finalidades", 7: "Em construção", 8: "Religioso" };
    let h = `<p class="frase">${nf(val("pct_0_14"), 1)}% têm até 14 anos e ${nf(val("pct_60"), 1)}% têm 60 ou mais. Em cada domicílio moram ${nf(val("moradores_dom"), 1)} pessoas, em média.</p>` + numeros(EIXOS.social.nums);
    h += '<div class="duas">' + bloco("Idade e sexo", piramide(m.piramide, B.idades), "Moradores em 2022") + bloco("Cor ou raça", barras(obj(m.cor).sort((a, b) => b[1] - a[1]).map(([n, v]) => ({ n, v, txt: nf(100 * v / soma(m.cor), 1) + "%", dica: nf(v) + " pessoas" }))), "Autodeclarada em 2022") + "</div>";
    h += bloco("Para onde vai o esgoto", pilha(obj(m.esgoto)), "Domicílios em 2022") + bloco("O que se faz com o lixo", pilha(obj(m.lixo)), "Domicílios em 2022", "IBGE, Censo 2022, agregados por setores");
    const residencial = cn.especie[1] || 0, resto = Object.entries(cn.especie).filter(([k]) => k !== "1").sort((a, b) => b[1] - a[1]);
    h += bloco("O que existe nos endereços", `<p style="margin-bottom:8px">${nf(soma(cn.especie))} endereços, dos quais ${nf(residencial)} são domicílios particulares. O restante se divide assim:</p>` + barras(resto.map(([k, v]) => ({ n: ESP[k], v, txt: nf(v) }))), "", "IBGE, CNEFE 2022");
    if (ehMun()) {
      h += bloco("Logradouros com mais endereços", barras(cn.top.slice(0, 8).map(([n, v]) => ({ n: titulo(n), v, txt: nf(v) }))), `${nf(cn.logradouros)} nomes de logradouro diferentes. Ruas com o mesmo nome em bairros distintos somam juntas.`, "IBGE, CNEFE 2022");
      if (m.bairros.length) h += bloco("Bairros mais populosos", barras(m.bairros.slice(0, 10).map(([n, v]) => ({ n, v: v || 0, txt: nf(v || 0) }))), `${m.bairros.length} bairros na malha do IBGE`, "IBGE, Censo 2022");
    }
    return h + ranking();
  },
  infraestrutura() {
    const m = M(S.cod), cb = ehMun() ? B.cobertura.municipios[S.cod] : B.cobertura.estado, tr = [["Federais", "km_federais"], ["Estaduais", "km_estaduais"], ["Pavimentadas (as duas)", "km_pav"], ["Só planejadas", "km_plan"], ["Ramais e vicinais", "km_ramais"]];
    let h = `<p class="frase">${nf(val("cob_mor_4g"), 1)}% dos moradores têm sinal 4G ou 5G, mas só ${nf(val("cob_area_qualquer"), 1)}% da área tem algum sinal de celular.</p>` + numeros(EIXOS.infraestrutura.nums);
    h += '<div class="duas">' + bloco("Estradas", barras(tr.map(([n, k]) => ({ n, v: val(k) || 0, txt: nf(val(k) || 0, 0) + " km" }))), "Trecho planejado não conta como estrada existente.", "DNIT e SEINFRA-AM") + bloco("Portos e aeródromos", barras([["Portos IP4", "ip4"], ["Portos do SNV", "portos_snv"], ["Terminais flutuantes", "flutuantes"], ["Aeródromos públicos", "aerodromos"]].map(([n, k]) => ({ n, v: val(k) || 0, txt: nf(val(k) || 0) }))), "Quantidade", "DNIT, SEINFRA-AM e ANAC") + "</div>";
    h += bloco("Celular por operadora", barras(Object.entries(cb).filter(([k]) => k !== "Todas").map(([o, t]) => ({ n: o, v: t["4G5G"]?.[1] ?? 0, txt: nf(t["4G5G"]?.[1] ?? 0, 1) + "%" })).sort((a, b) => b.v - a.v), 100), "Moradores com cobertura 4G ou 5G. Estimativa da Anatel com dados declarados pelas operadoras.", B.cobertura.fonte);
    h += '<div class="duas">' + bloco("Escolas por rede", pilha(obj(m.escolas)), `${nf(soma(m.escolas))} escolas em funcionamento`, "INEP, Censo Escolar 2024") + bloco("Matrículas por rede", pilha(obj(m.matriculas)), `${nf(soma(m.matriculas))} matrículas`, "INEP, Censo Escolar 2024") + "</div>";
    h += bloco("Energia e saúde", tabela(["Item", "Valor"], ["usinas_oper", "potencia_mw", "erbs", "cnes_estab", "ubs", "hospitais", "leitos_sus_hab"].map(k => [esc(I(k).nome), `${txt(k)} ${complemento(I(k).unid)}`])), "A base de segurança não traz as delegacias da Polícia Civil no interior: o mapa mostra as unidades da PM e dos bombeiros.", "ANEEL, EPE, Ministério da Saúde, SSP-AM");
    return h + ranking();
  },
  urbano() {
    const m = M(S.cod); let h = "";
    if (ehMun()) {
      const p = m.plano, s = planoSit(S.cod), pop = val("pop_censo"), obr = pop > 20000;
      h = `<p class="frase">${nf(val("pop_fcu") || 0, 1)}% da população vive em favelas e comunidades urbanas. O mapa mostra cada lado de quadra da sede.</p>` + numeros(EIXOS.urbano.nums);
      h += bloco("Plano diretor", `<div class="aviso ${s < 2 ? "ruim" : ""}"><b>${PLANO[s][0]}</b>${p.tem === "Sim" ? `Lei de ${p.ano ?? "ano não informado"}. ${p.revisao ? `Última revisão em ${p.revisao}.` : "Sem revisão declarada."} O Estatuto da Cidade manda revisar a cada 10 anos.` : obr ? `Com ${nf(pop)} moradores no Censo 2022, o município passa dos 20 mil que tornam o plano obrigatório.` : `Com ${nf(pop)} moradores no Censo 2022, o critério de população não obriga o município a ter plano.`}${p.elaborando ? " A prefeitura diz que está elaborando." : ""}</div>`, "", "IBGE, MUNIC 2025, resposta da prefeitura; Lei 10.257/2001, arts. 40 e 41");
    } else {
      const q = [0, 0, 0, 0]; COD().forEach(c => q[planoSit(c)]++); const falta = COD().filter(c => !planoSit(c) && val("pop_censo", c) > 20000);
      h = `<p class="frase">${q[0]} dos 62 municípios declaram não ter plano diretor.</p>` + numeros(EIXOS.urbano.nums);
      h += bloco("Situação dos planos diretores", barras(PLANO.map(([n, cor], i) => ({ n, v: q[i], txt: nf(q[i]), cor })).filter(x => x.v)) + `<p style="margin-top:10px">Têm mais de 20 mil moradores e nenhum plano: ${falta.map(c => `<button class="link" data-mun="${c}">${esc(M(c).nome)}</button>`).join(", ")}.</p><p style="margin-top:8px"><button class="link" data-tema="_plano">Ver no mapa</button></p>`, "O Estatuto da Cidade exige plano acima de 20 mil habitantes e revisão a cada 10 anos.", "IBGE, MUNIC 2025; Censo 2022");
    }
    const it = [["Sem calçada", "sem_calcada"], ["Sem pavimento", "sem_pav"], ["Sem bueiro", "sem_bueiro"], ["Sem poste de luz", "sem_luz"], ["Sem árvore", "sem_arvore"]];
    h += bloco("O que falta na rua de casa", barras(it.map(([n, k]) => ({ n, v: val(k) || 0, txt: txt(k), cor: CORES[1], ref: ehMun() ? val(k, AM) : null, dica: `Amazonas: ${txt(k, AM)}` })), 100), "Percentual dos moradores de área urbana pesquisada." + (ehMun() ? " O traço preto é a média do Amazonas." : ""), I("sem_calcada").fonte);
    if (ehMun()) h += bloco("Favelas e comunidades urbanas", tabela(["Nome", "Moradores"], m.favelas.slice(0, 12).map(x => [esc(x[0]), x[1] == null ? "sem dado" : nf(x[1])])), m.favelas.length > 12 ? `As 12 maiores de ${m.favelas.length}` : "", "IBGE, Censo 2022");
    return h + ranking();
  },
};
const titulo = s => String(s).toLowerCase().replace(/(^|[\s\-/(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/ (De|Da|Do|Das|Dos|E) /g, x => x.toLowerCase());

function painel(topo = true) {
  $("painel").innerHTML = `<h2>${esc(nome(S.cod))}${S.eixo === "geral" ? "" : ": " + EIXOS[S.eixo].nome.toLowerCase()}</h2>` + PAINEL[S.eixo]();
  if (topo) $("painel").scrollTop = 0;
  $("painel").setAttribute("aria-labelledby", "aba-" + S.eixo);
  const s = $("sel-eleicao"); if (s) s.onchange = () => poeEleicao(s.value, true);
  const a = document.querySelector(".rank .aqui"); if (a) a.closest(".rank").scrollTop = a.offsetTop - a.closest(".rank").offsetTop - 130;
}
function poeEleicao(k, foco) { S.eleicao = k; S.tema = "_eleicao"; $("tema").value = "_eleicao"; preparaTempo(); pinta(); const y = $("painel").scrollTop; painel(false); $("painel").scrollTop = y; if (foco) $("sel-eleicao").focus(); }
function poeTema(k) {
  S.tema = k; $("tema").value = k; preparaTempo(); pinta();
  const y = $("painel").scrollTop, f = document.activeElement?.dataset?.tema; painel(false); $("painel").scrollTop = y;
  if (f) document.querySelector(`#painel [data-tema="${f}"]`)?.focus({ preventScroll: true });
}
$("tema").onchange = e => poeTema(e.target.value);
$("painel").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.tema) poeTema(b.dataset.tema); else if (b.dataset.mun) vai(b.dataset.mun); else if (b.dataset.eixo) vai(S.cod, b.dataset.eixo); else if (b.dataset.eleicao) poeEleicao(b.dataset.eleicao);
});
function abas() {
  $("eixos").innerHTML = Object.entries(EIXOS).map(([k, e]) => `<button role="tab" id="aba-${k}" data-e="${k}" aria-controls="painel" aria-selected="${k === S.eixo}" tabindex="${k === S.eixo ? 0 : -1}"><b>${e.nome}</b><span>${txt(e.aba)} ${e.txt}</span></button>`).join("");
}
$("eixos").addEventListener("click", e => { const b = e.target.closest("button"); if (b) vai(S.cod, b.dataset.e); });
$("eixos").addEventListener("keydown", e => {
  const l = Object.keys(EIXOS), i = l.indexOf(S.eixo), n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: l.length - 1 }[e.key];
  if (n == null) return; e.preventDefault(); vai(S.cod, l[(n + l.length) % l.length]); setTimeout(() => $("aba-" + S.eixo).focus(), 30);
});
function temas() {
  const op = (k, n) => `<option value="${k}">${esc(n)}</option>`, l = Object.entries(B.ind);
  $("tema").innerHTML = S.eixo === "geral" ? Object.entries(EIXOS).slice(1).map(([e, x]) => `<optgroup label="${x.nome}">${l.filter(i => i[1].eixo === e).map(([k, i]) => op(k, i.nome)).join("")}</optgroup>`).join("")
    : (TEMAS_EXTRA[S.eixo] || []).map(x => op(...x)).join("") + l.filter(i => i[1].eixo === S.eixo).map(([k, i]) => op(k, i.nome)).join("");
  $("tema").value = S.tema;
}

/* ---------- navegação ---------- */
const vai = (cod, eixo = S.eixo) => { const h = `#/${cod === AM ? "am" : cod}/${eixo}`; if (location.hash === h) rota(); else location.hash = h; };
let primeira = true;
function rota() {
  const [, c, e] = location.hash.split("/"), cod = c && B.mun[c] && c !== AM ? c : AM, eixo = Object.hasOwn(EIXOS, e || "") ? e : "geral";
  const mudouLugar = cod !== S.cod || (ehMun() && cod === S.cod && (eixo === "urbano") !== (S.eixo === "urbano")), mudouEixo = eixo !== S.eixo || primeira;
  S.cod = cod; S.eixo = eixo; if (mudouEixo) S.tema = EIXOS[eixo].tema;
  $("busca").value = cod === AM ? "Todo o Amazonas" : nome(cod); $("estado").hidden = cod === AM;
  document.title = `${nome(cod)}, ${EIXOS[eixo].nome.toLowerCase()} | Amazonas Territorial NEX`;
  document.querySelectorAll(".maplibregl-popup").forEach(p => p.remove());
  abas(); if (mudouEixo) { temas(); preparaTempo(); } painel(); pinta(); listaCamadas(); veu(); mostraCamadas();
  if (mudouLugar) enquadra(); primeira = false;
}
$("estado").onclick = () => vai(AM);

/* busca */
const limpa = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
let marcada = 0;
function abreLista(q = "") {
  const l = [[AM, "Todo o Amazonas", ""], ...COD().map(c => [c, M(c).nome, M(c).rgi])].filter(x => limpa(x[1]).includes(limpa(q)));
  marcada = 0; $("lista").hidden = false; $("busca").setAttribute("aria-expanded", "true");
  $("lista").innerHTML = l.length ? l.map((x, i) => `<li role="option" id="op${i}" data-c="${x[0]}" aria-selected="${!i}">${esc(x[1])}<small>${esc(x[2])}</small></li>`).join("") : "<li>Nenhum município com esse nome</li>";
  $("busca").setAttribute("aria-activedescendant", "op0");
}
function fechaLista() { $("lista").hidden = true; $("busca").setAttribute("aria-expanded", "false"); $("busca").value = S.cod === AM ? "Todo o Amazonas" : nome(S.cod); }
$("busca").onfocus = e => { e.target.select(); abreLista(); };
$("busca").oninput = e => abreLista(e.target.value);
$("busca").onblur = () => setTimeout(fechaLista, 150);
$("busca").onkeydown = e => {
  const l = [...$("lista").querySelectorAll("li[data-c]")];
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!l.length) return; l[marcada]?.setAttribute("aria-selected", "false"); marcada = (marcada + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length; l[marcada].setAttribute("aria-selected", "true"); l[marcada].scrollIntoView({ block: "nearest" }); e.target.setAttribute("aria-activedescendant", l[marcada].id); }
  else if (e.key === "Enter" && l[marcada]) { vai(l[marcada].dataset.c); e.target.blur(); }
  else if (e.key === "Escape") e.target.blur();
};
$("lista").onmousedown = e => { const li = e.target.closest("li[data-c]"); if (li) vai(li.dataset.c); };

/* balão */
function balao(h, e) {
  const d = $("dica"); d.hidden = !h; if (!h) return; d.innerHTML = h;
  const r = d.getBoundingClientRect(); d.style.left = Math.min(innerWidth - r.width - 8, e.clientX + 14) + "px"; d.style.top = (e.clientY + 18 + r.height > innerHeight ? e.clientY - r.height - 12 : e.clientY + 18) + "px";
}
$("painel").addEventListener("mousemove", e => { const t = e.target.closest("[data-d]"); balao(t?.dataset.d, e); });
$("painel").addEventListener("mouseleave", () => balao());

/* fontes */
let dic;
$("abrir-fontes").onclick = async () => {
  $("fontes").showModal(); if ($("fontes-corpo").innerHTML) return;
  $("fontes-corpo").innerHTML = "<p>Os números foram reunidos de bases públicas. Cada linha traz a referência e o cuidado de leitura.</p>" + Object.entries(EIXOS).slice(1).map(([e, x]) => `<h3>${x.nome}</h3>` + tabela(["Indicador", "Referência", "Fonte", "Cuidado"], Object.values(B.ind).filter(i => i.eixo === e).map(i => [esc(i.nome), esc(refTxt(i.ref)), /^https:/.test(i.url || "") ? `<a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.fonte)}</a>` : esc(i.fonte), esc(i.nota || "")]))).join("")
    + '<h3>Dicionário do Censo 2022 (agregados por setores)</h3><p>Procure por tema, código ou descrição.</p><input id="dic-q" type="search" aria-label="Procurar no dicionário" placeholder="Exemplo: indígena"><div id="dic-r"></div>';
  $("dic-q").oninput = async e => {
    dic = dic || await pega("data/dicionario.json"); const q = limpa(e.target.value.trim()); if (q.length < 2) return $("dic-r").innerHTML = "";
    const r = dic.filter(l => limpa(l.join(" ")).includes(q)); $("dic-r").innerHTML = `<p>${nf(r.length)} variáveis${r.length > 80 ? ", mostrando 80" : ""}</p>` + tabela(["Tema", "Código", "Descrição"], r.slice(0, 80).map(l => l.map(esc)));
  };
};
$("fechar-fontes").onclick = () => $("fontes").close();

(async () => {
  try {
    [B, EL, geo, sedes] = await Promise.all(["base.json", "eleicoes.json", "municipios.geojson", "sedes.geojson"].map(f => pega("data/" + f)));
    await criaMapa(); montaMapa(); addEventListener("hashchange", rota); rota();
    if (ehMun()) enquadra();
  } catch (e) { console.error(e); $("painel").innerHTML = '<p class="vazio">Os dados não abriram. Use o arquivo ABRIR.bat, que liga o servidor local, em vez de abrir a página direto.</p>'; }
})();
