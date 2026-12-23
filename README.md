# Amazonas Territorial (NEX)

Plataforma por município do Amazonas, com seis eixos em abas horizontais: Econômico, Político, Ambiental, Social, Infraestrutura e Urbano.

Site: https://dsalcodaa.github.io/amazonas-territorial/

## Abrir
Dois cliques em `ABRIR.bat` (liga o servidor local em http://127.0.0.1:8790/). O fundo do mapa precisa de internet.

## Atualizar os dados
1. `python -X utf8 pipeline/01_baixar.py`: baixa para `bruto/` e pula o que já existe. Para renovar uma fonte, apague o arquivo dela.
2. `python -X utf8 pipeline/02_montar.py`: gera `site/data`. Aceita etapas: `eleicoes camadas ambiente setores cnefe faces base`.

A pasta `bruto/` não vai para o repositório: o passo 1 a recria. O montador lê também `Omar_Eixos\observatorio`, `webmap-fogo\site\data` e o estudo 04 (Entorno das ruas). Ele para com erro se as conferências não fecharem: 62 municípios, população de 3.941.613 na soma dos setores, percentuais do entorno iguais ao agregado oficial, 800 setores de risco.

## Cuidados com os números
- Desemprego: só existe para todos os municípios no Censo 2022.
- Rodovias: trecho "planejado" (PLA) não é estrada. São 6.029 km, separados em indicador e camada próprios.
- Entorno das ruas: percentuais vêm do agregado oficial por município; o dado por face, usado no desenho, perde cerca de 10% das faces.
- Setores censitários: o GPKG do IBGE repete a linha quando o setor tem várias partes; unir por `CD_SETOR` antes de somar.
- Áreas de risco: zero na base do SGB não significa ausência de risco.
- Plano diretor: resposta da prefeitura à MUNIC 2025.
- Traçados de rodovias, ramais, hidrovias e dutos foram arredondados na origem (erro de até uns 130 m).
- Traçados de ramais e rodovias estaduais: base da SEINFRA-AM. O custo estimado dos ramais não é exportado.

## Falta
Texto dos planos diretores do interior e delegacias da Polícia Civil no interior.

## Publicar
`git push`: o GitHub Actions publica a pasta `site`.
