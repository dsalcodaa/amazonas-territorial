"""Monta site/data a partir de bruto/ e dos projetos já prontos (Observatório, WEBMAP-FOGO, Entorno das ruas).
Uso: python -X utf8 pipeline/02_montar.py [etapa ...]   Etapas: base eleicoes camadas ambiente setores cnefe faces"""
import collections, csv, io, json, sys, unicodedata, zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
BRUTO, DATA = RAIZ / "bruto", RAIZ / "site" / "data"
OBS = RAIZ.parent / "Omar_Eixos" / "observatorio"
FOGO = RAIZ.parent / "webmap-fogo" / "site" / "data"
ENTORNO = RAIZ.parent.parent / "NEX - ESTUDOS" / "2-ESTUDOS EM ANDAMENTO" / "04 - ENTORNO DAS RUAS CENSO 2022" / "2-TRATADOS" / "entorno_faces_am.gpkg"


def le(p): return json.loads(Path(p).read_text("utf-8"))
def le_js(p):
    s = Path(p).read_text("utf-8")
    return json.loads(s[s.index("=") + 1:].strip().rstrip(";"))
def grava(nome, obj):
    p = DATA / nome
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False), "utf-8")
def norma(s):
    s = unicodedata.normalize("NFD", s.upper())
    return " ".join("".join(c for c in s if c.isalnum() or c == " ").split())
def municipios(): return {str(m["id"]): m for m in le(BRUTO / "ibge_municipios.json")}
def por_nome(): return {norma(m["nome"]): c for c, m in municipios().items()}
def fc(feats): return {"type": "FeatureCollection", "features": feats}
def ponto(lon, lat, **p):
    return {"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lon, 5), round(lat, 5)]},
            "properties": {k: v for k, v in p.items() if v is not None}}


EIXOS = {
    "economico": "pib pib_pc ifdm ifdm_renda ifdm_edu ifdm_saude va_agro va_ind va_serv va_adm empresas pessoal_ocupado salario_medio ocupados_hab pam_valor pevs_valor aqui_valor rebanho_bovino",
    "politico": "eleitores eleit_mulheres eleit_jovens eleit_idosos eleit_superior eleit_sem_fund eleit_biometria eleit_pop",
    "ambiental": "desmatamento floresta focos",
    "social": "pop_censo pop_estimada densidade area domicilios moradores_dom pct_0_14 pct_60 envelhecimento razao_sexo pct_indigena pct_quilombola pct_parda pct_branca pct_preta renda_media renda_mediana alfabetizacao agua_rede esgoto_adequado lixo_coletado sem_banheiro",
    "infraestrutura": "km_ramais ip4 portos_snv flutuantes aerodromos cob_mor_qualquer cob_mor_4g cob_mor_5g cob_area_qualquer erbs erbs_10mil potencia_mw usinas_oper escolas escolas_estaduais escolas_rurais matriculas escolas_internet escolas_biblioteca cnes_estab ubs hospitais leitos_sus_hab",
    "urbano": "pop_fcu",
}


CURTO = {"pop_estimada": "População estimada", "pop_censo": "População no Censo", "ifdm": "Índice Firjan (IFDM)", "ifdm_renda": "IFDM emprego e renda", "ifdm_edu": "IFDM educação", "ifdm_saude": "IFDM saúde",
         "pib": "PIB", "va_agro": "Peso da agropecuária na economia", "va_ind": "Peso da indústria na economia", "va_serv": "Peso dos serviços na economia", "va_adm": "Peso da administração pública na economia",
         "salario_medio": "Salário médio formal", "eleitores": "Eleitores aptos", "desmatamento": "Desmatamento no ano", "floresta": "Floresta remanescente", "focos": "Focos de calor no ano",
         "renda_media": "Renda média do responsável pelo domicílio", "renda_mediana": "Renda mediana do responsável pelo domicílio", "alfabetizacao": "Alfabetização (15 anos ou mais)",
         "agua_rede": "Domicílios com água de rede", "esgoto_adequado": "Domicílios com esgoto em rede ou fossa ligada", "cob_mor_4g": "Moradores com 4G ou 5G", "cob_mor_5g": "Moradores com 5G",
         "cob_mor_qualquer": "Moradores com sinal de celular", "cob_area_qualquer": "Área com sinal de celular", "potencia_mw": "Potência elétrica instalada", "erbs": "Antenas de celular (ERBs)",
         "escolas": "Escolas em funcionamento", "km_ramais": "Ramais e vicinais", "pop_fcu": "Moradores em favelas e comunidades urbanas"}


def base():
    import openpyxl
    painel, terr = le(OBS / "dados/painel.json"), le_js(OBS / "dados/territorio.js")
    muns, ids = municipios(), {i["id"]: i for i in painel["indicadores"]}
    ind = {}
    for eixo, lista in EIXOS.items():
        for k in lista.split():
            i = ids[k]
            ind[k] = {"nome": CURTO.get(k, i["nome"]), "eixo": eixo, "unid": i["unidade"], "ref": str(i["ref"]), "fonte": i["fonte"], "url": i.get("fonte_url"),
                      "nota": "Base da SEINFRA-AM" if "fornecida pelo usuário" in (i.get("nota") or "") else i.get("nota"), "metodo": i.get("metodo"), "dir": i.get("polaridade"), "estado": i["estado"], "serie_estado": i.get("serie") or [],
                      "v": {c: v for c, v in i["municipios"].items() if v is not None}, "serie": i.get("serie_municipal") or {}}

    def novo(k, eixo, nome, unid, ref, fonte, url, v, estado=None, dir="neutra", nota=None, metodo=None):
        ind[k] = dict(nome=nome, eixo=eixo, unid=unid, ref=ref, fonte=fonte, url=url, nota=nota, metodo=metodo, dir=dir,
                      estado=estado, serie_estado=[], v=v, serie={})

    for arq, k in (("5938_37_all__n6", "pib"), ("6579_9324_all__n6", "pop_estimada")):
        s = collections.defaultdict(list)
        for r in le(OBS / f"bronze/publicos/sidra/{arq}.json")[1:]:
            if r["D1C"] in muns and r["V"].replace(".", "").isdigit(): s[r["D1C"]].append([int(r["D3C"]), float(r["V"])])
        ind[k]["serie"] = {c: sorted(x) for c, x in s.items()}

    # desocupação: Censo 2022, única fonte com todos os municípios
    des = collections.defaultdict(dict)
    for r in le(BRUTO / "desocupacao_2022.json")[0]["resultados"]:
        cat = next(iter(r["classificacoes"][0]["categoria"]))
        for s in r["series"]:
            v = s["serie"]["2022"]
            des[s["localidade"]["id"]][cat] = int(v) if v.isdigit() else None
    taxa = {c: round(100 * d["32446"] / d["32386"], 2) for c, d in des.items() if d.get("32446") is not None and d.get("32386")}
    novo("desocupacao", "economico", "Desemprego (14 anos ou mais)", "%", "2022", "IBGE, Censo Demográfico 2022 (SIDRA 6580)", "https://sidra.ibge.gov.br/tabela/6580",
         {c: v for c, v in taxa.items() if c != "13"}, taxa.get("13"), "menor_melhor",
         "O IBGE não calcula taxa anual por município. Este é o retrato da semana de referência do Censo 2022.", "Pessoas desocupadas ÷ pessoas na força de trabalho.")

    ws = openpyxl.load_workbook(BRUTO / "capag.xlsx", read_only=True, data_only=True)["Prévia da CAPAG"]
    it = ws.iter_rows(min_row=3, max_col=13, values_only=True)
    cab = next(it); assert cab[3] == "CAPAG" and cab[4] == "Indicador 1", cab
    capag = {str(r[0]): {"nota": r[3], "endiv": r[4], "n1": r[5], "poup": r[6], "n2": r[7], "liq": r[8], "n3": r[9], "origem": r[12]} for r in it if r[2] == "AM"}
    num = lambda x: x if isinstance(x, (int, float)) else None
    novo("endividamento", "economico", "Dívida sobre a receita anual", "%", "2025", "Tesouro Nacional, CAPAG Municípios (posição 01/09/2026)",
         "https://www.tesourotransparente.gov.br/ckan/dataset/capag-municipios", {c: round(100 * d["endiv"], 2) for c, d in capag.items() if num(d["endiv"]) is not None},
         None, "menor_melhor", "Limite do Senado para municípios: dívida consolidada líquida de 120% da receita. Este indicador usa a dívida bruta. Municípios sem ano-base 2025 usam 2024.", "Indicador 1 da CAPAG.")
    if (BRUTO / "siconfi_divida.json").exists():
        dcl = {}
        for c, d in le(BRUTO / "siconfi_divida.json").items():
            col = [i for i in d["itens"] if i["conta"].startswith("DÍVIDA CONSOLIDADA LÍQUIDA") and i["coluna"].startswith("Até o")]
            if col:
                dcl[c] = max(col, key=lambda i: i["coluna"])["valor"]
        novo("dcl", "economico", "Dívida consolidada líquida", "R$", "2025", "Tesouro Nacional, Siconfi (RGF, Anexo 02)", "https://siconfi.tesouro.gov.br", dcl, None, "menor_melhor",
             "Declarada pela prefeitura no fim do exercício. Valor negativo significa caixa maior que a dívida. Quem não enviou 2025 aparece com 2024.")

    est = le(DATA / "_estradas.json")
    F, U = "DNIT, SNV 202610A; SEINFRA-AM, SRE 2024", "https://www.gov.br/dnit"
    N = "Trechos classificados como planejados não entram: existem no papel, não no chão. Rateio por município feito pelo traçado do mapa."
    for k, nome, partes in (("km_federais", "Rodovias federais existentes", ["federais_exist"]), ("km_estaduais", "Rodovias estaduais existentes", ["estaduais_exist"]),
                            ("km_pav", "Rodovias pavimentadas", ["pav"]), ("km_plan", "Rodovias apenas planejadas", ["federais_plan", "estaduais_plan"])):
        v = {c: round(sum(d.get(p, 0) for p in partes), 1) for c, d in est.items()}
        novo(k, "infraestrutura", nome, "km", "2026", F, U, v, round(sum(v.values()), 1), nota=N if k != "km_plan" else "Trechos previstos nos sistemas viários federal e estadual, ainda sem estrada.")

    # plano diretor e gestão de risco (declarado pela prefeitura à MUNIC)
    def munic(ano, aba, campos):
        a = openpyxl.load_workbook(BRUTO / f"munic_{ano}.xlsx", read_only=True)[aba].iter_rows(values_only=True)
        c = [str(x).upper() for x in next(a)]
        return {str(r[0]): {k: r[c.index(k)] for k in campos} for r in a if str(r[0]) in muns}
    pd = munic(2025, "Legislação e instr planejamento", ["MLEG01", "MLEG011", "MLEG012", "MLEG013", "MLEG014"])
    pd21 = munic(2021, "Legislação e instr de planej", ["MLEG01"])
    gr = munic(2025, "Gestão de riscos e desastres", ["MGRD177", "MGRD181"])
    assert len(pd) == len(gr) == 62

    faces = le(DATA / "_faces.json") if (DATA / "_faces.json").exists() else None
    if faces:
        for k, nome in (("sem_calcada", "Moradores em rua sem calçada"), ("sem_pav", "Moradores em rua sem pavimento"), ("sem_bueiro", "Moradores em rua sem bueiro"),
                        ("sem_luz", "Moradores em rua sem poste de luz"), ("sem_arvore", "Moradores em rua sem árvore")):
            novo(k, "urbano", nome, "%", "2022", "IBGE, Censo 2022, entorno dos domicílios por face de quadra", "https://www.ibge.gov.br/estatisticas/sociais/populacao/22827-censo-demografico-2022.html",
                 {c: d[k] for c, d in faces["mun"].items() if d[k] is not None}, faces["estado"][k], "menor_melhor", "Só faces de quadra pesquisadas pelo IBGE em área urbana.", "Moradores com o problema ÷ moradores com o item declarado (agregado oficial por município).")
    amb = le(DATA / "_ambiente.json") if (DATA / "_ambiente.json").exists() else None
    if amb:
        A = amb["mun"]
        novo("pct_uc", "ambiental", "Território em unidade de conservação", "% da área", "2026", "MMA, CNUC; IBGE, malha municipal", "https://cnuc.mma.gov.br", {c: d["pct_uc"] for c, d in A.items()}, amb["estado"]["pct_uc"], nota="Cálculo sobre geometrias simplificadas. Sobreposições entre unidades contam uma vez.")
        novo("pct_ti", "ambiental", "Território em terra indígena", "% da área", "2026", "Funai; IBGE, malha municipal", "https://www.gov.br/funai", {c: d["pct_ti"] for c, d in A.items()}, amb["estado"]["pct_ti"], nota="Cálculo sobre geometrias simplificadas. Pode haver sobreposição com unidade de conservação.")
        n = "Setores mapeados em campo pelo SGB. Zero significa sem setor na base, não ausência de risco."
        novo("risco_setores", "ambiental", "Setores de risco alto ou muito alto", "setores", "vários anos", "Serviço Geológico do Brasil, setorização de risco", "https://geoservicos.sgb.gov.br", {c: d["risco"]["n"] for c, d in A.items()}, sum(d["risco"]["n"] for d in A.values()), "menor_melhor", n)
        novo("risco_pessoas", "ambiental", "Pessoas em setor de risco", "pessoas", "vários anos", "Serviço Geológico do Brasil, setorização de risco", "https://geoservicos.sgb.gov.br", {c: d["risco"]["pessoas"] for c, d in A.items()}, sum(d["risco"]["pessoas"] for d in A.values()), "menor_melhor", n + " Estimativa do SGB na data da vistoria.")
    cn = le(DATA / "_cnefe.json") if (DATA / "_cnefe.json").exists() else None
    if cn:
        novo("enderecos", "social", "Endereços cadastrados no CNEFE", "endereços", "2022", "IBGE, CNEFE 2022", "https://www.ibge.gov.br/estatisticas/sociais/populacao/38734-cadastro-nacional-de-enderecos-para-fins-estatisticos.html",
             {c: sum(d["especie"].values()) for c, d in cn.items()}, sum(sum(d["especie"].values()) for d in cn.values()))
    el = le(DATA / "eleicoes.json") if (DATA / "eleicoes.json").exists() else None
    if el:
        e = el["2026-presidente-1"]
        novo("comparecimento", "politico", "Comparecimento no 1º turno", "%", "2026", "TSE, resultados 2026", "https://dadosabertos.tse.jus.br",
             {c: round(100 * x[1] / x[0], 2) for c, x in e["pres"].items()}, round(100 * sum(x[1] for x in e["pres"].values()) / sum(x[0] for x in e["pres"].values()), 2))

    geo = le(FOGO / "municipios.geojson")
    def pontos(c):
        for x in c:
            if isinstance(x[0], (int, float)): yield x
            else: yield from pontos(x)
    for f in geo["features"]:
        c = f["properties"]["cod_ibge"]; P = list(pontos(f["geometry"]["coordinates"]))
        muns[c]["bbox"] = [min(p[0] for p in P), min(p[1] for p in P), max(p[0] for p in P), max(p[1] for p in P)]
        r = muns[c]["regiao-imediata"]
        f["id"] = int(c); f["properties"] = {"cod": c, "nome": muns[c]["nome"], "rgi": r["nome"], "rgint": r["regiao-intermediaria"]["nome"]}
    grava("municipios.geojson", geo)
    sedes = le(FOGO / "sedes.geojson")
    for f in sedes["features"]: f["properties"] = {"cod": f["properties"]["cod_ibge"], "nome": f["properties"]["nome"]}
    grava("sedes.geojson", sedes)

    redes = collections.defaultdict(collections.Counter); mats = collections.defaultdict(collections.Counter)
    for e in terr["escolas"]:
        for c in (e["mun"], "13"):
            redes[c][e["rede"]] += 1; mats[c][e["rede"]] += e["mat"] or 0
    bairros = collections.defaultdict(list); favelas = collections.defaultdict(list)
    for b in terr["bairros"]: bairros[b["mun"]].append([b["nome"], b.get("pop"), b.get("densidade")])
    for b in terr["comunidades"]: favelas[b["mun"]].append([b["nome"], b.get("pop"), b.get("dom")])
    campos = ("piramide", "cor", "esgoto", "lixo")
    eleitorado = terr["eleitorado"]
    saida = {"gerado": painel["gerado_em"][:10], "idades": terr["idades"], "ind": ind,
             "faixas_eleitor": eleitorado["faixas"], "cobertura": painel["cobertura_movel"], "mun": {}}
    # o arquivo guarda o eleitorado por município em alguma chave de dicionário com os 62 códigos
    ele_mun = next(v for v in eleitorado.values() if isinstance(v, dict) and "1302603" in v)
    for c in ["13", *muns]:
        t = terr["estado"] if c == "13" else terr["municipios"][c]
        e = eleitorado["estado"] if c == "13" else ele_mun[c]
        d = {k: t[k] for k in campos}
        d["eleitor"] = {k: e.get(k) for k in ("faixas", "escolaridade", "pct_mulheres")}
        d["escolas"], d["matriculas"] = redes[c], mats[c]
        if c != "13":
            r = muns[c]["regiao-imediata"]
            d.update(nome=muns[c]["nome"], bbox=muns[c]["bbox"], rgi=r["nome"], rgint=r["regiao-intermediaria"]["nome"], capag=capag.get(c), rural=terr["rural"].get(c),
                     bairros=sorted(bairros[c], key=lambda x: -(x[1] or 0)), favelas=sorted(favelas[c], key=lambda x: -(x[1] or 0)),
                     plano={"tem": pd[c]["MLEG01"], "ano": num(pd[c]["MLEG011"]), "revisao": num(pd[c]["MLEG013"]), "elaborando": pd[c]["MLEG014"] == "Sim", "tem2021": pd21[c]["MLEG01"]},
                     gestao_risco={"plano_reducao": gr[c]["MGRD177"], "mapeamento": gr[c]["MGRD181"]})
        if amb: d["amb"] = amb["estado"] if c == "13" else amb["mun"][c]
        if cn:
            d["cnefe"] = cn[c] if c != "13" else {"especie": dict(sum((collections.Counter(x["especie"]) for x in cn.values()), collections.Counter())), "logradouros": sum(x["logradouros"] for x in cn.values()), "top": []}
        if faces and c != "13": d["faces"] = faces["mun"].get(c)
        saida["mun"][c] = d
    grava("base.json", saida)
    dic = openpyxl.load_workbook(OBS / "bronze/publicos/censo/dicionario.xlsx", read_only=True)
    linhas = []
    for ws in dic:
        if ws.title.startswith("Dicionário"):
            for r in ws.iter_rows(min_row=2, values_only=True):
                r = [str(x or "") for x in r]
                linhas.append([r[-3], r[-2], r[-1]] if len(r) >= 3 else r)
    grava("dicionario.json", linhas)
    assert len(saida["mun"]) == 63 and round(ind["pop_censo"]["estado"]) == 3941613
    print("base: indicadores", len(ind), "| plano diretor sim:", sum(p["MLEG01"] == "Sim" for p in pd.values()), [(muns[c]["nome"], *p.values()) for c, p in pd.items() if p["MLEG01"] == "Sim"][:4], "| desocup AM", taxa.get("13"), "| dicionário", len(linhas))


def eleicoes():
    nomes, saida = por_nome(), {}
    abr = {"Presidente": "presidente", "Governador": "governador", "Senador": "senador", "Prefeito": "prefeito"}
    for ano in (2018, 2020, 2022, 2024, 2026):
        abre = lambda t: csv.DictReader(io.StringIO((BRUTO / f"{t}_munzona_{ano}_AM.csv").read_text("utf-8")), delimiter=";")
        for r in abre("votacao_candidato"):
            cargo = r["DS_CARGO"].title()
            if cargo not in abr or "SUPLEMENTAR" in r["DS_ELEICAO"].upper(): continue
            k = f"{ano}-{abr[cargo]}-{r['NR_TURNO']}"
            e = saida.setdefault(k, {"ano": ano, "cargo": cargo, "turno": int(r["NR_TURNO"]), "data": r["DT_ELEICAO"], "c": {}, "m": {}, "pres": {}})
            m, sq = nomes[norma(r["NM_MUNICIPIO"])], r["SQ_CANDIDATO"]
            v = int(r.get("QT_VOTOS_NOMINAIS_VALIDOS") or r["QT_VOTOS_NOMINAIS"])
            c = e["c"].setdefault(sq, {"n": r["NM_URNA_CANDIDATO"].title(), "p": r["SG_PARTIDO"], "t": 0, "s": ""})
            c["t"] += v
            if r["DS_SIT_TOT_TURNO"].upper().startswith("ELEITO"): c["s"] = "Eleito"
            e["m"].setdefault(m, collections.Counter())[sq] += v
        for r in abre("detalhe_votacao"):
            cargo = r["DS_CARGO"].title(); k = f"{ano}-{abr.get(cargo)}-{r['NR_TURNO']}"
            if k not in saida or "SUPLEMENTAR" in r["DS_ELEICAO"].upper(): continue
            p = saida[k]["pres"].setdefault(nomes[norma(r["NM_MUNICIPIO"])], [0, 0, 0, 0])
            for i, c in enumerate(("QT_APTOS", "QT_COMPARECIMENTO", "QT_VOTOS_BRANCOS")): p[i] += int(r[c])
            p[3] += int(r.get("QT_TOTAL_VOTOS_NULOS") or r["QT_VOTOS_NULOS"])
    for k, e in saida.items():
        ordem = sorted(e["c"], key=lambda s: -e["c"][s]["t"]); pos = {s: i for i, s in enumerate(ordem)}
        e["c"] = [[e["c"][s][x] for x in "npts"] for s in ordem]
        e["m"] = {m: [[pos[s], v] for s, v in c.most_common() if v > 0] for m, c in e["m"].items()}
        if e["cargo"] != "Prefeito": assert len(e["m"]) == 62, k
        print("eleicoes", k, len(e["m"]), e["c"][0][:3] if e["cargo"] != "Prefeito" else "")
    grava("eleicoes.json", saida)


def camadas():
    cam = le_js(OBS / "dados/camadas.js")
    import numpy as np
    P = [p for c in cam["pontos"].values() for p in c["itens"] if p.get("x") is not None and p.get("lon") is not None]
    fx = np.polyfit([p["x"] for p in P], [p["lon"] for p in P], 1); fy = np.polyfit([p["y"] for p in P], [p["lat"] for p in P], 1)
    assert max(abs(np.polyval(fx, [p["x"] for p in P]) - [p["lon"] for p in P])) < .002
    fora = {"x", "y", "lat", "lon", "d", "custo", "bairro"}  # custo de ramal é dado interno da SEINFRA: não sai
    meta = {}
    for k in ("locais_votacao", "escolas", "seguranca", "hospitais", "ip4", "portos", "flutuantes", "aerodromos", "usinas", "erbs"):
        c = cam["pontos"][k]
        f = [ponto(p["lon"], p["lat"], **{a: b for a, b in p.items() if a not in fora}) for p in c["itens"] if p.get("lon") is not None]
        grava(f"camadas/{k}.geojson", fc(f)); meta[k] = {"nome": c["nome"], "fonte": c["fonte"], "n": len(f)}
    for k in ("rod_federais", "hidrovias", "rod_estaduais", "ramais", "dutos"):
        c, f = cam["linhas"][k], []
        for i in c["itens"]:
            partes = [[[round(fx[0] * float(a) + fx[1], 4), round(fy[0] * float(b) + fy[1], 4)] for a, b in (q.split(",") for q in s.rstrip("Zz").split("L"))] for s in i["d"].split("M") if s]
            partes = [p for p in partes if len(p) > 1]
            if partes: f.append({"type": "Feature", "geometry": {"type": "MultiLineString", "coordinates": partes}, "properties": {a: b for a, b in i.items() if a not in fora and b is not None}})
        grava(f"camadas/{k}.geojson", fc(f)); meta[k] = {"nome": c["nome"], "fonte": c["fonte"], "n": len(f)}
    grava("camadas/meta.json", meta); print("camadas", {k: v["n"] for k, v in meta.items()})


def estradas():
    """Separa rodovia que existe da que só está planejada (PLA) e reparte os km por município pelo comprimento do traçado."""
    import geopandas as gpd
    mun = gpd.read_file(FOGO / "municipios.geojson")[["cod_ibge", "geometry"]].to_crs(5880); mun["geometry"] = mun.buffer(0)
    out = {c: collections.Counter() for c in mun.cod_ibge}; plan = []; tot = collections.Counter()
    for k, campo in (("rod_federais", "superficie"), ("rod_estaduais", "situacao")):
        arq = DATA / f"camadas/{k}.geojson"; d = le(arq); esf = k[4:]
        for i, f in enumerate(d["features"]): f["properties"]["_i"] = i
        g = gpd.GeoDataFrame.from_features(d["features"], crs=4326).to_crs(5880); g["L"] = g.length
        x = gpd.overlay(g, mun, how="intersection", keep_geom_type=True); x["a"] = x.length.clip(lower=1e-6)  # trecho curto demais vira ponto no arredondamento
        soma = x.groupby("_i").a.sum()
        for r in x.to_dict("records"):
            km = float(r["km"]) * r["a"] / soma[r["_i"]]; sit = r[campo]
            tot[esf] += km; out[r["cod_ibge"]][esf + ("_plan" if sit == "PLA" else "_exist")] += km
            if sit in ("PAV", "DUP"): out[r["cod_ibge"]]["pav"] += km
        for f in d["features"]: del f["properties"]["_i"]
        plan += [{**f, "properties": {**f["properties"], "esfera": esf[:-2].title() + "l"}} for f in d["features"] if f["properties"].get(campo) == "PLA"]
        grava(f"camadas/{k}.geojson", fc([f for f in d["features"] if f["properties"].get(campo) != "PLA"]))
    grava("camadas/rod_planejadas.geojson", fc(plan)); grava("_estradas.json", {c: {k: round(v, 1) for k, v in d.items()} for c, d in out.items()})
    e = sum(out.values(), collections.Counter()); print("estradas", {k: round(v) for k, v in e.items()}, dict(tot))
    assert abs(tot["federais"] - 6476) < 60 and abs(tot["estaduais"] - 3689) < 60


def ambiente():
    import geopandas as gpd
    from shapely.geometry import shape
    nomes = por_nome()
    mun = gpd.read_file(FOGO / "municipios.geojson")[["cod_ibge", "geometry"]].to_crs(5880); mun["geometry"] = mun.buffer(0)
    area = dict(zip(mun.cod_ibge, mun.area)); out = {c: {"uc": [], "ti": []} for c in area}; est = {}
    for k in ("uc", "ti"):
        g = gpd.read_file(FOGO / f"{k}.geojson"); (DATA / "camadas").mkdir(parents=True, exist_ok=True)
        (DATA / f"camadas/{k}.geojson").write_bytes((FOGO / f"{k}.geojson").read_bytes())
        g = g.to_crs(5880); g["geometry"] = g.buffer(0)
        x = gpd.overlay(g, mun, how="intersection", keep_geom_type=True); x["a"] = x.area
        for r in x.itertuples():
            pct = 100 * r.a / area[r.cod_ibge]
            if pct >= .05: out[r.cod_ibge][k].append([r.nome, r.categoria if k == "uc" else r.etnia, r.esfera if k == "uc" else r.fase, round(pct, 2)])
        u = x.dissolve("cod_ibge").area
        for c in out: out[c]["pct_" + k] = round(100 * u.get(c, 0) / area[c], 2); out[c][k].sort(key=lambda i: -i[3])
        est["pct_" + k] = round(100 * u.sum() / sum(area.values()), 2)
    for c in out: out[c]["risco"] = {"n": 0, "pessoas": 0, "domicilios": 0, "tipos": collections.Counter(), "graus": collections.Counter(), "lista": []}
    f = []
    for i in le(BRUTO / "risco_sgb.json")["features"]:
        p = i["properties"]
        if p["uf"] != "AM": continue
        c = nomes[norma(p["municipio"])]; r = out[c]["risco"]
        r["n"] += 1; r["pessoas"] += p["num_pess"] or 0; r["domicilios"] += p["num_domi"] or 0; r["tipos"][p["tipolo_g1"].strip()] += 1; r["graus"][p["grau_risco"]] += 1
        r["lista"].append([p["local"].strip(), p["tipolo_g1"].strip(), p["grau_risco"], p["num_pess"] or 0, (p["data_setor"] or "")[:4]])
        g = shape(i["geometry"]).simplify(.00001)
        f.append({"type": "Feature", "geometry": json.loads(json.dumps(g.__geo_interface__), parse_float=lambda x: round(float(x), 5)),
                  "properties": {"cod": c, "local": p["local"].strip(), "tipo": p["tipolo_g1"].strip(), "grau": p["grau_risco"], "pessoas": p["num_pess"], "ano": (p["data_setor"] or "")[:4], "obra": p["sug_interv"]}})
    for c in out: out[c]["risco"]["lista"].sort(key=lambda x: -x[3])
    est["risco"] = {"n": sum(d["risco"]["n"] for d in out.values()), "pessoas": sum(d["risco"]["pessoas"] for d in out.values()),
                    "tipos": sum((d["risco"]["tipos"] for d in out.values()), collections.Counter()), "graus": sum((d["risco"]["graus"] for d in out.values()), collections.Counter())}
    assert est["risco"]["n"] == len(f) == 800
    grava("camadas/risco.geojson", fc(f)); grava("_ambiente.json", {"mun": out, "estado": est}); print("ambiente", {k: v for k, v in est.items()})


def setores():
    import geopandas as gpd
    pop = {}
    z = zipfile.ZipFile(OBS / "bronze/publicos/censo/setor_basico.zip")
    with z.open(z.namelist()[0]) as f:
        r = csv.reader(io.TextIOWrapper(f, "latin-1"), delimiter=";"); c = [x.upper() for x in next(r)]
        a, b, d = c.index("CD_SETOR"), c.index("V0001"), c.index("V0007")
        for l in r:
            if l[a].startswith("13"): pop[l[a]] = (int(l[b]) if l[b].isdigit() else None, int(l[d]) if l[d].isdigit() else None)
    g = gpd.read_file(BRUTO / "setores_am.gpkg", columns=["CD_SETOR", "SITUACAO", "AREA_KM2", "CD_MUN", "NM_BAIRRO", "NM_FCU"], engine="pyogrio").to_crs(4326)
    g = g.dissolve("CD_SETOR", as_index=False)  # o IBGE repete a linha quando o setor tem várias partes
    tot = 0
    for m, x in g.groupby("CD_MUN"):
        # setor rural é enorme: tolera mais simplificação que o urbano
        geo = [q.simplify(.00005 if s == "Urbana" else .0015) for q, s in zip(x.geometry, x.SITUACAO)]
        f = []
        for r, q in zip(x.itertuples(), geo):
            p, dom = pop.get(r.CD_SETOR.rstrip("P"), (None, None)); tot += p or 0
            km = float(r.AREA_KM2)
            pr = {"id": r.CD_SETOR, "sit": r.SITUACAO if isinstance(r.SITUACAO, str) else "Água", "pop": p, "dom": dom, "dens": round(p / km, 1) if p is not None and km else None, "bairro": r.NM_BAIRRO if isinstance(r.NM_BAIRRO, str) and r.NM_BAIRRO != "." else None}
            f.append({"type": "Feature", "geometry": json.loads(json.dumps(q.__geo_interface__), parse_float=lambda v: round(float(v), 5)), "properties": {k: v for k, v in pr.items() if v is not None}})
        grava(f"setores/{m}.json", fc(f))
    print("setores", len(g), "população somada", tot); assert tot == 3941613


def cnefe():
    esp = collections.defaultdict(collections.Counter); rua = collections.defaultdict(collections.Counter); pts = collections.defaultdict(list)
    tipo = {"4": "Ensino", "5": "Saúde", "8": "Religioso"}
    with zipfile.ZipFile(BRUTO / "cnefe_am.zip").open("13_AM.csv") as f:
        r = csv.reader(io.TextIOWrapper(f, "utf-8", newline=""), delimiter=";"); c = {n: i for i, n in enumerate(next(r))}
        m, e, t1, t2, n, lo, la, d = (c[x] for x in ("COD_MUNICIPIO", "COD_ESPECIE", "NOM_TIPO_SEGLOGR", "NOM_TITULO_SEGLOGR", "NOM_SEGLOGR", "LONGITUDE", "LATITUDE", "DSC_ESTABELECIMENTO"))
        for l in r:
            esp[l[m]][l[e]] += 1
            rua[l[m]][" ".join(x for x in (l[t1], l[t2], l[n]) if x)] += 1
            if l[e] in tipo and l[lo]: pts[l[m]].append(ponto(float(l[lo]), float(l[la]), nome=l[d].title() or "Sem nome", tipo=tipo[l[e]]))
    for k, v in pts.items(): grava(f"cnefe/{k}.json", fc(v))
    grava("_cnefe.json", {k: {"especie": esp[k], "logradouros": len(rua[k]), "top": [x for x in rua[k].most_common(14) if "SEM DENOM" not in x[0]][:10]} for k in esp})
    print("cnefe", len(esp), sum(sum(x.values()) for x in esp.values())); assert len(esp) == 62


def compacta(feats):
    """Ruas em formato enxuto: nomes em índice e coordenadas inteiras (1e-5 grau) em diferença. app.js refaz o GeoJSON em abreFaces()."""
    nomes, locais, linhas = {}, {}, []
    for f in feats:
        p, partes = f["properties"], []
        for s in f["geometry"]["coordinates"]:
            q = [(round(a * 1e5), round(b * 1e5)) for a, b in s]
            partes.append([*q[0], *(v for u, w in zip(q, q[1:]) for v in (w[0] - u[0], w[1] - u[1]))])
        linhas.append([nomes.setdefault(p["n"], len(nomes)), locais.setdefault(p["l"], len(locais)), p["p"], "".join(str(p[k]) for k in "cvbia"), *partes])
    return {"n": list(nomes), "l": list(locais), "f": linhas}


def faces():
    import geopandas as gpd
    A = ["calcada", "pavimentacao", "bueiro", "iluminacao", "arvores", "rampa"]
    g = gpd.read_file(ENTORNO, columns=["cod_munici", "nm_tipo_lo", "nm_titulo_", "nm_nome_lo", "dsc_locali", "total_pess", *A], engine="pyogrio")
    # percentuais: agregado oficial do IBGE por município (o dado por face perde ~10% das faces e subestima os problemas)
    itens = {"sem_calcada": (["22"], ["21"]), "sem_pav": (["07"], ["06"]), "sem_bueiro": (["10"], ["09"]), "sem_luz": (["13"], ["12"]), "sem_arvore": (["30"], ["31", "32", "33"])}
    ag = ENTORNO.parent.parent / "1-BRUTOS/setores_ftp/Agregados_por_municipios_entorno_moradores_BR.csv"
    linhas = [r for r in csv.DictReader(io.StringIO(ag.read_text("latin-1")), delimiter=";") if r["CD_MUN"].startswith("13")]
    n = lambda r, cols: sum(int(r["V052" + c]) if r["V052" + c].isdigit() else 0 for c in cols)
    pct = lambda rs, k: (lambda a, b: round(100 * a / (a + b), 1) if a + b else None)(sum(n(r, itens[k][0]) for r in rs), sum(n(r, itens[k][1]) for r in rs))
    oficial = {r["CD_MUN"]: {k: pct([r], k) for k in itens} for r in linhas}
    est = {k: pct(linhas, k) for k in itens}; print("faces", len(g), est)
    for k, v in (("sem_calcada", 25.9), ("sem_pav", 11.0), ("sem_bueiro", 44.7), ("sem_luz", 6.2), ("sem_arvore", 55.2)): assert abs(est[k] - v) < .06, (k, est[k], v)
    m = g.cod_munici.astype(str); out = {}; semgeo = 0
    for c in sorted(m.unique()):
        i = m == c; out[c] = {**oficial[c], "n": int(i.sum())}; f = []
        for r in g[i].itertuples():
            if r.geometry is None: semgeo += 1; continue  # face sem traçado na malha do IBGE
            q = r.geometry.simplify(.00002)
            partes = [list(q.coords)] if q.geom_type == "LineString" else [list(h.coords) for h in q.geoms]
            f.append({"type": "Feature", "geometry": {"type": "MultiLineString", "coordinates": [[[round(a, 5), round(b, 5)] for a, b in s] for s in partes]},
                      "properties": {"n": " ".join(x for x in (r.nm_tipo_lo, r.nm_titulo_, r.nm_nome_lo) if isinstance(x, str) and x).title(), "l": r.dsc_locali.title() if isinstance(r.dsc_locali, str) else "", "p": int(float(r.total_pess or 0)),
                                     "c": int(r.calcada), "v": int(r.pavimentacao), "b": int(r.bueiro), "i": int(r.iluminacao), "a": int(r.arvores)}})
        grava(f"faces/{c}.json", compacta(f))
    print("faces sem traçado", semgeo)
    grava("_faces.json", {"mun": out, "estado": est})


if __name__ == "__main__":
    pedidas = sys.argv[1:] or ["eleicoes", "camadas", "ambiente", "setores", "cnefe", "faces", "base"]
    antes = [globals()[e] for e in pedidas if e != "base"]
    if "camadas" in pedidas:  # estradas lê e reescreve o que camadas gera
        camadas(); estradas(); antes = [f for f in antes if f not in (camadas, estradas)]
    erro = False
    with ProcessPoolExecutor(4) as p:
        for e, f in [(x.__name__, p.submit(x)) for x in antes]:
            try: f.result()
            except Exception as x: erro = True; print("FALHA", e, repr(x))
    if erro: sys.exit(1)
    if "base" in pedidas: base()
