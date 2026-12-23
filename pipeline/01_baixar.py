"""Baixa para bruto/ as fontes públicas que o Observatório ainda não tinha. Pula o que já existe."""
import csv, gzip, io, json, sys, time, traceback, urllib.parse, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BRUTO = Path(__file__).resolve().parent.parent / "bruto"
BRUTO.mkdir(exist_ok=True)


def pede(url, cab=None, metodo="GET", t=120):
    for n in range(4):
        try:
            req = urllib.request.Request(url, method=metodo, headers={"User-Agent": "Mozilla/5.0", **(cab or {})})
            with urllib.request.urlopen(req, timeout=t) as r:
                return r.read(), r.headers
        except Exception:
            if n == 3:
                raise
            time.sleep(3 * (n + 1))


def grava(nome, dados):
    tmp = BRUTO / (nome + ".parcial")
    tmp.write_bytes(dados)
    tmp.replace(BRUTO / nome)


class Remoto(io.RawIOBase):
    """Lê um arquivo HTTP por faixas, para abrir só um CSV de dentro de um zip grande."""
    def __init__(self, url):
        self.url, self.pos = url, 0
        self.tam = int(pede(url, metodo="HEAD")[1]["Content-Length"])
    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.pos
    def seek(self, p, de=0):
        self.pos = p if de == 0 else self.pos + p if de == 1 else self.tam + p
        return self.pos
    def readinto(self, b):
        if self.pos >= self.tam: return 0
        fim = min(self.pos + len(b), self.tam) - 1
        d, h = pede(self.url, {"Range": f"bytes={self.pos}-{fim}"})
        if "Content-Range" not in h: raise RuntimeError("servidor ignorou Range")
        b[:len(d)] = d
        self.pos += len(d)
        return len(d)


def tse(tipo, ano):
    nome = f"{tipo}_{ano}_AM.csv"
    if (BRUTO / nome).exists(): return
    z = zipfile.ZipFile(io.BufferedReader(Remoto(f"https://cdn.tse.jus.br/estatistica/sead/odsele/{tipo}/{tipo}_{ano}.zip"), 4 << 20))
    saida, cab = io.StringIO(), None
    for uf in ("AM", "BR"):  # BR traz a votação para presidente
        alvo = [n for n in z.namelist() if n.upper().endswith(f"_{uf}.CSV")]
        if not alvo: continue
        with z.open(alvo[0]) as f:
            r = csv.reader(io.TextIOWrapper(f, "latin-1", newline=""), delimiter=";")
            c = next(r); i = c.index("SG_UF")
            w = csv.writer(saida, delimiter=";")
            if cab is None: cab = c; w.writerow(c)
            assert c == cab, "cabeçalho diferente"
            w.writerows(l for l in r if l[i] == "AM")
    grava(nome, saida.getvalue().encode("utf-8"))


def direto(nome, url):
    if (BRUTO / nome).exists(): return
    d = pede(url, t=600)[0]
    grava(nome, gzip.decompress(d) if d[:2] == b"\x1f\x8b" else d)


def siconfi():
    if (BRUTO / "siconfi_divida.json").exists(): return
    muns = json.loads((BRUTO / "ibge_municipios.json").read_text("utf-8"))
    out = {}
    for m in muns:
        for ano in (2025, 2024):  # quadrimestral ou semestral (até 50 mil hab. pode optar)
            for per, p, dem in (("Q", 3, "RGF"), ("S", 2, "RGF"), ("S", 2, "RGF Simplificado")):
                q = urllib.parse.urlencode({"an_exercicio": ano, "in_periodicidade": per, "nr_periodo": p, "co_tipo_demonstrativo": dem,
                                            "no_anexo": "RGF-Anexo 02", "co_poder": "E", "id_ente": m["id"]})
                itens = json.loads(pede("https://apidatalake.tesouro.gov.br/ords/siconfi/tt/rgf?" + q)[0])["items"]
                time.sleep(.3)
                if itens: break
            if itens: break
        out[str(m["id"])] = {"ano": ano if itens else None, "itens": itens}
    grava("siconfi_divida.json", json.dumps(out, ensure_ascii=False).encode())


IBGE = "https://servicodados.ibge.gov.br/api/v3/agregados"
SGB = "https://geoservicos.sgb.gov.br/geoserver/ows?service=WFS&version=1.1.0&request=GetFeature&typeName=gestao-territorial:risco_geologico&outputFormat=application/json&srsName=EPSG:4326&bbox=-74,-10,-56,2.5,EPSG:4326"
GEO = "https://geoftp.ibge.gov.br/organizacao_do_territorio/malhas_territoriais/malhas_de_setores_censitarios__divisoes_intramunicipais/censo_2022/setores/gpkg/UF/AM/AM_setores_CD2022.gpkg"
CNEFE = "https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/UF/13_AM.zip"
MUNIC = "https://ftp.ibge.gov.br/Perfil_Municipios/"
CAPAG = "https://www.tesourotransparente.gov.br/ckan/dataset/9ff93162-409e-48b5-91d9-cf645a47fdfc/resource/9dbb54de-508e-4c25-b10f-f887e214d660/download/capag-municipios-posicao-2026-set-1.xlsx"

if __name__ == "__main__":
    direto("ibge_municipios.json", "https://servicodados.ibge.gov.br/api/v1/localidades/estados/13/municipios")
    tarefas = [("setores", direto, "setores_am.gpkg", GEO), ("cnefe", direto, "cnefe_am.zip", CNEFE), ("capag", direto, "capag.xlsx", CAPAG),
               ("risco", direto, "risco_sgb.json", SGB), ("meta trabalho", direto, "sidra_6580_meta.json", IBGE + "/6580/metadados"),
               ("desemprego", direto, "desocupacao_2022.json", IBGE + "/6580/periodos/2022/variaveis/1641?localidades=N6[N3[13]]|N3[13]&classificacao=629[32386,32446,32387]|2[6794]|58[95253]"),
               ("munic 2021", direto, "munic_2021.xlsx", MUNIC + "2021/Base_de_Dados/Base_MUNIC_2021_20240425.xlsx"),
               ("munic 2025", direto, "munic_2025.xlsx", MUNIC + "2025/Base_de_Dados/Base_MUNIC_2025.xlsx"),
               ("siconfi", siconfi)]
    tarefas += [(f"tse {t} {a}", tse, t, a) for a in (2018, 2020, 2022, 2024, 2026) for t in ("votacao_candidato_munzona", "detalhe_votacao_munzona")]
    def roda(t):
        try: t[1](*t[2:]); print("ok   ", t[0], flush=True); return True
        except Exception as e: print("FALHA", t[0], repr(e)[:200], flush=True); return False
    with ThreadPoolExecutor(6) as p: ok = list(p.map(roda, tarefas))
    sys.exit(0 if all(ok) else 1)
