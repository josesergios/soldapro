# SoldaPro

Assistente de bolso para soldagem, em português e inglês, que funciona sem internet. É uma PWA (página instalável no celular), sem dependências e sem passo de build.

> **Aviso.** O conteúdo técnico é material de apoio. Os resumos de normas, os limites de aceitação e as fórmulas foram escritos a partir de anotações de bancada e de conhecimento geral, **não** foram conferidos com os textos oficiais. Quem manda é sempre a WPS, o desenho e a edição em vigor da norma.

## O que tem

- **Calcular**: material → espessura → processo dá corrente, tensão, garganta, sentido da tocha e checklist da máquina.
- **Presets de oficina**: ajustes reais de bancada (111, 135, 136, 138, 141) por posição, com desenho; dá para criar os seus e marcar favoritos.
- **Posições e equivalências ISO ↔ AWS**: tabela completa (ISO em laranja, AWS em azul) e uma colinha a um toque, em qualquer tela.
- **Rótulos de consumíveis**: decifra E7018, ER70S-6, E71T-1M, E 42 4 B 42 H5, T 46 2 P M21 1 H5, G 42 4 M21 3Si1.
- **Normas**: resumos, busca e filtros; criar, editar e esconder as suas; anexar o seu PDF e lê-lo no app **com busca e índice**; leitor offline de textos oficiais gratuitos (NR-15, NR-18, NR-34, NASA-STD-5006A).
- **Qualidade**: critérios de aceitação ISO 5817 e AWS D1.1, guia de defeitos, rebarbar ou não, prova de soldador (ISO 9606-1).
- **Cálculos**: aporte térmico com cronómetro, pré-aquecimento (EN 1011-2, método B), consumo de arame e gás, **custo de soldagem por metro e por hora**.
- **Obras e registos**: horas (com cronómetro), metros, WPS, soldador e inspeção por trecho; exporta CSV para a fatura.
- **Notas** com foto e **backup** em JSON (notas, presets, normas, obras e registos).

Tudo o que o utilizador cria fica no aparelho (IndexedDB e localStorage). Opcionalmente, o utilizador pode ligar um backup automático ao seu próprio bucket Backblaze B2 (os PDF anexados não entram).

## Rodar

```
npm start
```

Abra http://localhost:5173. Testes: `npm test`.

Para instalar no celular é preciso servir a pasta por **HTTPS** (por exemplo, GitHub Pages) e escolher "Adicionar à tela inicial". Sem HTTPS o modo offline não ativa.

## Estrutura

| Pasta | Conteúdo |
| --- | --- |
| `seed_data/` | Dados técnicos em JSON (presets, consumíveis, posições, equivalências, critérios, defeitos, normas, rebarbar, glossário) |
| `docs/` | Textos oficiais gratuitos (PDF e texto extraído) |
| `vendor/pdfjs/` | pdf.js 6.5.438 (Mozilla, Apache-2.0), para ler os PDFs anexados |
| `js/` | Lógica: cálculos, decodificador, busca, armazenamento, desenhos |
| `js/views/` | Telas |
| `tests/` | Testes (`node --test`) |

Depois de alterar qualquer arquivo, suba a `VERSION` em `sw.js`; senão o app instalado continua com a versão antiga. Se mudar algo em `docs/`, suba também `DOCS`.

## Fontes dos textos em `docs/`

- NR-15, NR-18 e NR-34: Ministério do Trabalho e Emprego (gov.br), textos oficiais.
- NASA-STD-5006A: NASA Standards, distribuição pública.

As normas ISO, EN, AWS e ASME **não** estão incluídas: são pagas e protegidas por direitos de autor. O app traz apenas resumos próprios e permite anexar, no aparelho, o PDF que o utilizador possua.

## Bibliotecas de terceiros

- [pdf.js](https://github.com/mozilla/pdf.js) 6.5.438, da Mozilla, licença Apache-2.0 (texto em `vendor/pdfjs/LICENSE`). Só os ficheiros `pdf.min.mjs` e `pdf.worker.min.mjs`, tal como publicados no pacote npm `pdfjs-dist`.

## A validar antes de confiar

- Limites ISO 5817 e AWS D1.1, gamas da ISO 9606-1, fórmula de pré-aquecimento e valores por diâmetro de elétrodo.
- Decodificador de rótulos.
- Tabela de equivalências ISO 6947 ↔ AWS, baseada num cartaz de 2014; a ISO 6947 em vigor é de 2019.
- Valores de exemplo da calculadora de custo: o utilizador deve pôr os seus preços.

## Ainda não existe

Treino de posições, OCR de rótulos, sincronização entre aparelhos e leitura de PDF digitalizados (só imagem, sem texto).

## Licença

O código do SoldaPro está sob a [licença MIT](LICENSE). Isso **não** cobre o que tem condições próprias:

- `vendor/pdfjs/`: Apache-2.0 (Mozilla).
- `docs/`: textos oficiais publicados pelo Ministério do Trabalho e Emprego (NRs) e pela NASA; mantêm as suas condições de origem.
- Os resumos de normas ISO, EN, AWS, ASME e API são descrições próprias; as normas em si pertencem aos seus editores.
