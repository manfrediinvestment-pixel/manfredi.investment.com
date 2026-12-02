# Contexto compartido — bancos argentinos (GGAL, BMA, BBAR, SUPV) — corte 20-nov-2026

Búsqueda hecha UNA vez el 23-nov-2026 para los informes de GGAL y BMA. Cada dato con fecha y fuente.
Espejo de máquina: `contexto_2026_11.py` (mismos números; los `valuacion.py` importan de ahí).
Serie histórica: `serie-trimestral.json`, generada por `construir_serie.py` (fuentes en su docstring).

**Fecha de corte: viernes 20-nov-2026** (último día con mercado local abierto; el lunes 23-nov fue
feriado en Argentina y solo operaron los ADR: GGAL USD 26,62, BMA USD 51,70, riesgo país ~1.035 pb).

## 1. Macro a la fecha de corte

| Dato | Valor | Fecha | Fuente |
|---|---|---|---|
| Riesgo país EMBI (spot) | **1.070 pb** (+236 pb en el día; máximo desde 24-oct-2024) | 20-nov-2026 | api.argentinadatos.com (serie EMBI JP Morgan); Ámbito "Crece la tensión financiera: el riesgo país saltó 15% y llegó a 1.070 puntos" |
| Riesgo país, promedio 90 días (24-ago → 20-nov) | **653 pb** (mín. 485, máx. 1.070; 65 ruedas) | 20-nov-2026 | cálculo sobre la serie de argentinadatos |
| Riesgo país, rebote | 1.035 pb | 23-nov-2026 | Infobae "Sin operaciones en el mercado local, el riesgo país cayó 30 puntos…" |
| Riesgo país, mínimo del año | ~400 pb | 10-jul-2026 | argentinahoy.com (rango 12 meses 402-925 hasta 5-nov) |
| CCL (venta) | **ARS 1.806,2** | 20/21-nov-2026 | argentinadatos /cotizaciones/dolares/contadoconliqui |
| CCL implícito GGAL / BMA | 1.802,1 / 1.803,0 | 20-nov-2026 | cálculo: local × 10 / ADR (Yahoo: GGAL.BA 4.557,5 / GGAL 25,29; BMA.BA 8.990 / BMA 49,86) |
| MEP (venta) | ARS 1.743,1 | 20/21-nov-2026 | argentinadatos /dolares/bolsa |
| Oficial mayorista (A3500 aprox.) | ARS 1.564,8 | 20-nov-2026 | Yahoo ARS=X; minorista BNA 1.600 (argentinadatos) |
| Brecha CCL / mayorista | **15,2%** | 20-nov-2026 | cálculo |
| IPC octubre-2026 | 2,2% m/m; 33,2% interanual | publicado 12-nov-2026 | INDEC vía argentinadatos /indices/inflacion |
| REM (oct-2026, publicado 5-nov) | IPC oct esperado 1,8%; 2026 dic/dic 30,4%; próximos 12 meses 21,8%; PBI 2026 +0,7%; tasa ~24% a dic | 5-nov-2026 | BCRA REM oct-2026; Bloomberg Línea; Ámbito |
| Tasa de referencia | Sin tasa de política formal (esquema de agregados monetarios, fase de remonetización 2026). Badlar bancos privados promedio 2T26: 21,48% | 2T26 | BCRA; 6-K Galicia 25-ago-2026 (tabla "Inflation, exchange rate and interest rates") |
| FMI | Acuerdo técnico por la 3ª revisión; aprobación del Directorio a principios de dic-2026 → desembolso ~USD 900 M. Pagos al FMI 2026: USD 4.483 M; 2027: USD 7.840 M. Reservas < USD 50.000 M tras un pago | nov-2026 | Forbes Argentina (n101221); iProfesional 467665; C5N |
| Financiamiento 2027 | El FT estima que faltan "casi USD 10.000 M" para cubrir la deuda de 2027 | nov-2026 | Financial Times citado por Forbes Argentina |
| Elecciones | Presidenciales y legislativas: oct-2027 (primarias ago-2027, régimen a confirmar). Legislativas de medio término: 26-oct-2025 (RP 1.222 a sep-25 → 571 a dic-25) | — | calendario electoral; serie argentinadatos |
| Qué pasó en noviembre | Riesgo país +29% en el mes; bonos y acciones en caída por dudas sobre el financiamiento 2027, actividad débil ("recesión estadística"), contagio político tras la elección de Brasil y salida de Wall Street de acciones de IA. Bancos en NY en la semana al 20-nov: SUPV −22,6%, BBAR −16,9%, GGAL −14,5%, BMA −11,5% | 20/21-nov-2026 | Ámbito; iProfesional 469257 y 469569; KCH FM; El Destape 23-nov |
| Merval | 2.848.945 pts ≈ USD 1.577 al CCL | 23-nov-2026 (Yahoo ^MERV) | Yahoo; la serie histórica del Merval en USD NO se pudo bajar (BYMA open data sin respuesta; Yahoo solo desde jul-2026): se usa el panel de ADR bancarios en USD como serie de ciclo |

### IPC INDEC — inflación trimestral (12 trimestres + oct-2026)

| Trim. | % | Trim. | % | Trim. | % |
|---|---|---|---|---|---|
| 4T23 | 53,3 | 4T24 | 8,0 | 4T25 | 7,8 |
| 1T24 | 51,5 | 1T25 | 8,5 | 1T26 | 9,5 |
| 2T24 | 18,6 | 2T25 | 6,0 | 2T26 | 6,7 |
| 3T24 | 12,2 | 3T25 | 6,0 | 3T26 | 5,8 |

Oct-2026: 2,2%. Reexpresión jun-26 → oct-26 (jul 2,1 · ago 1,7 · sep 1,9 · oct 2,2): **× 1,0814**.
Fuente: INDEC vía argentinadatos (coincide con la tabla del 6-K de Galicia: 1T26 9,44%, 2T26 6,76%).

## 2. Costo de capital

| Dato | Valor | Fecha | Fuente |
|---|---|---|---|
| Treasury 10Y | **4,91%** (4,92% el 23-nov) | 20-nov-2026 | Yahoo ^TNX |
| Prima de mercado maduro (ERP) | **4,23%** | tabla 5-ene-2026 | Damodaran `ctryprem.xlsx` (fuente original, NYU Stern) |
| Argentina en `ctryprem` | Moody's **Caa1**; default spread 6,37%; **CRP 9,71%**; ERP total 13,94%; alícuota 35% | tabla 5-ene-2026 (calificaciones actualizadas 16-feb-2026) | Damodaran `ctryprem.xlsx`, hoja "ERPs by country", fila 12 — **confirmado en la fuente original** |
| Tabla jul-2026 | ERP total ~14,87%, madura 4,17% — **NO confirmada**: el archivo publicado en la web de Damodaran sigue siendo el de ene-2026; solo aparece en una nota secundaria (elitecurrensea) | jul-2026 | se reporta como referencia, no se usa |
| CRP de los pares (misma tabla) | Brasil 3,24% (Ba1) · México 2,46% (Baa2) · Colombia 2,85% (Baa3) · Perú 2,07% (Baa1) · Chile 1,10% (A2) · EE.UU. 0 | ene-2026 | Damodaran `ctryprem.xlsx` |
| Beta del sector | Bank (Money Center) EE.UU. **0,76** (15 empresas); global 0,70; emergentes 0,59 | ene-2026 | Damodaran `betas.xls`, `betaGlobal.xls`, `betaemerg.xls` |
| Inflación EE.UU. largo plazo (Regla 7) | 2,5% | supuesto | — |

## 3. Sistema bancario

| Dato | Valor | Fecha | Fuente |
|---|---|---|---|
| Irregularidad crédito al sector privado | **7,50%** (−0,25 pp en el mes); familias **12,20%** (−0,61 pp; ~+5 pp interanual); empresas **3,82%** | sep-2026 (publicado 20-nov) | BCRA Informe sobre Bancos sep-2026 vía Cronista/El Intransigente |
| Cobertura con previsiones | 88,2% de la cartera irregular | sep-2026 | ídem |
| Refinanciaciones a familias | 3,9% del crédito a hogares (máximo en 15 años); parte de la baja de mora es pase a cuentas de orden | sep-2026 | ídem |
| ROE del sistema (12 meses) | **6,9%** (ROA 1,6%); jul-2026: 5,7% | ago-2026 (publicado 16-oct) | BCRA Informe sobre Bancos ago-2026 |
| Mora jul-2026 (ADEBA) | 7,7% | jul-2026 | ADEBA, "Informe de bancos septiembre 2026" |
| Depósitos privados | −0,3% real m/m, +1,1% real i.a. | ago-2026 | BCRA |
| Crédito | Empresas creciendo (industria); familias −1,1% real en jul-2026, más en tarjetas | jul/ago-2026 | BCRA |
| Préstamos/depósitos, exposición al sector público, capital, dolarización del sistema | no encontrados en esta búsqueda para sep-2026: se usan los de cada banco (6-K 2T26) | — | — |
| Bancos Latam vs. locales | Locales ~1x P/BV vs. ~2x región (PPI, 2026) | 2026 | skill `references/fuentes-y-analistas.md` |

## 4. Comparables Latam en USD (precios 23-nov-2026; balances 30-sep-2026)

| Banco | Ticker | P/BV | P/E fwd | ROE (TTM) | Nota de cálculo |
|---|---|---|---|---|---|
| Itaú Unibanco | ITUB / ITUB4 | **1,91x** | 7,95x | 21,0% | cap. BRL 437,9 mil M / PN 229,3 mil M |
| Bradesco | BBD / BBDC4 | **0,78x** | 5,08x | 14,2% | 153,1 / 195,0 mil M BRL |
| Banorte | GFNORTEO | **2,12x** | 8,28x | 24,9% | priceToBook de Yahoo (moneda local) |
| Bancolombia | CIB | **1,80x** | 7,29x | 19,1% | cap. USD 19,88 mil M / PN COP 38,78 bn ÷ 3.505,5 |
| Credicorp | BAP | **2,45x** | 10,36x | 19,9% | cap. USD 27,99 mil M / PN PEN 39,63 mil M ÷ 3,463 |
| Banco de Chile | BCH / CHILE | **3,27x** | 13,87x | 21,1% | 19.027 / 5.824 mil M CLP |
| Santander Chile | BSAC / BSANTANDER | **3,01x** | 11,73x | 23,3% | 14.859 / 4.943 mil M CLP |
| **Mediana Latam (7)** | | **2,12x** | **8,28x** | **21,0%** | |
| BBVA Argentina | BBAR | 0,71x | 5,9x* | 12,1%** | PN jun-26 × 1,0814 |
| Supervielle | SUPV | 0,55x | 12,8x* | ~4% | ídem |

Fuente: Yahoo Finance quoteSummary + fundamentals-timeseries (23-nov-2026); FX Yahoo (COP 3.505,5; PEN 3,463).
\* P/E sobre la ganancia del 2T26 anualizada y reexpresada. \*\* ROE 2T26 de BBVA Argentina citado por
Citi (iProfesional 13-nov-2026). GGAL y BMA se calculan en sus `valuacion.py`.

## 5. Consenso — precios objetivo del ADR (ventana 90 días: 22-ago → 20-nov-2026)

| Casa | Fecha | GGAL (USD/ADR) | BMA (USD/ADR) | Fuente |
|---|---|---|---|---|
| Morgan Stanley | 12/13-oct-2026 | **70** | **108** | iProfesional 466835 (18-oct) |
| UBS | 12/13-oct-2026 | **45** (desde 60; neutral) | **90** (desde 130; compra, preferido) | Forbes Argentina n100664 (19-oct); iProfesional 466835 |
| Santander | 12/13-oct-2026 | **103** | **150** | iProfesional 466835 |
| Allaria (local) | 27-oct-2026 | ARS 15.500 → **86,0** | ARS 22.600 → **125,4** | iProfesional 467421; convertido × 10 / CCL implícito 1.802 |
| Citi (local) | 13-nov-2026 | compra, sin número publicado | ARS 15.500 → **86,0** | iProfesional 468851 |
| Goldman Sachs | 10-ago-2026 (**fuera de ventana**) | 46 (neutral) | 105 (compra) | Forbes Argentina n95169; el 13-nov recortó targets sin publicar números |
| JPMorgan | jun-2026 (**fuera de ventana**) | 85 (2027) | 132 | iProfesional 458765 |
| Promedio Yahoo (referencia) | 23-nov-2026 | 61,89 (9 analistas) | 102,09 (8 analistas) | Yahoo financialData |

Casi todos los targets son **anteriores** al salto del riesgo país de noviembre (de ~600 a 1.070 pb).
No se encontraron targets de BofA, BTG ni JPM dentro de la ventana. No se cita research de Balanz.

Estimaciones del 3T26 (resultados pendientes: **Macro 25-nov-2026** después del cierre, call 30-nov;
Galicia ~24/26-nov, fecha no confirmada): Citi (13-nov) Galicia ARS 272.527 M (+5% vs. consenso),
Macro ARS 188.511 M (consenso 219.521 M). Goldman: ganancia recurrente real −15% t/t Galicia, −19% Macro;
NIM Macro 17,6% → 16,3%, Galicia 14,3% → 13,2%; ROE 3T26 Macro 11,2%, Galicia 9,4%; mora 9,6% Galicia,
6,1% Macro.

## 6. Serie histórica trimestral (dic-2016 → sep-2026)

En `serie-trimestral.json`: riesgo país, CCL, índice IPC, ADR GGAL y BMA, P/BV en pesos de GGAL y BMA
(desde dic-2018). Riesgo país a cada cierre, CCL y ADRs: argentinadatos + Yahoo. P/BV: precio local ×
acciones / patrimonio nominal (SEC XBRL 20-F 2018-2024 + 6-K/Yahoo 2025-2026; interpolación geométrica;
sep-2026 estimado con IPC). **Antes de 2020 el patrimonio no está reexpresado (NIC 29 en bancos rige
desde ene-2020)**: para la reversión se usa 1T20 → 3T26 (27 trimestres).

## 7. Regulación común

- **Dividendos de bancos**: Com. "A" 8410 (BCRA, 19-mar-2026) — hasta el 31-dic-2026, con autorización
  previa, distribuir hasta el **60%** de las utilidades de 2025 en **3 cuotas mensuales** desde mayo
  (mismo porcentaje que 2025; 40% en 2023). Fuente: BCRA A8410.pdf; Cronista; Bloomberg Línea.
- **Giro al exterior**: Com. "A" 8226 (14-abr-2025) — los no residentes pueden girar dividendos de
  ejercicios iniciados desde 1-ene-2025; utilidades retenidas de años anteriores siguen con límites
  (vigente a nov-2026 según skill; los dividendos de bancos 2026 corresponden a ejercicio 2025 → girables).
- **Encajes**: Com. "A" 8397 (exigencia de efectivo desde 6-feb-2026); "A" 8423 (integración diaria
  mínima en pesos ≥ 65%). Préstamos con depósitos en dólares: "A" 8446 amplía a financiaciones con
  garantía en moneda extranjera. Cuentas sueldo en USD: "A" 8460.
- **MSCI**: jun-2026 mantuvo a Argentina como **standalone**, sin consulta de reclasificación; Morgan
  Stanley ve la reclasificación a emergente recién hacia 2028; Rava, no antes de 2027. Próxima revisión
  anual: jun-2027.
- **Impuesto a los dividendos**: retención 7% (art. 97 Ley de Ganancias), según el 6-K de Macro.

## Actualización 24-nov-2026 (corte de los informes de YPF y VIST)

Solo se actualizan las variables que se mueven día a día; el resto del archivo sigue vigente. Espejo de
máquina: `contexto_energia_2026_11.py` (bloque "Macro actualizada").

| Dato | Valor | Fecha | Fuente |
|---|---|---|---|
| Riesgo país EMBI | **1.035 pb** (último publicado al cierre del 24-nov; 20-nov: 1.070) | 23-nov-2026 | api.argentinadatos.com |
| Riesgo país, promedio 90 días (26-ago → 23-nov) | **663 pb** (mín. 485, máx. 1.070; 64 ruedas) | 23-nov-2026 | cálculo sobre argentinadatos |
| CCL (venta) | ARS 1.806,2 | 24-nov-2026 | argentinadatos /dolares/contadoconliqui |
| CCL implícito YPF / VIST | 1.808,6 (YPFD 5.735 × 10 / 31,71) / 1.812,9 (CEDEAR 29.980 × 3 / 49,61) | 24-nov-2026 | cálculo sobre Yahoo |
| MEP (venta) | ARS 1.743,1 | 24-nov-2026 | argentinadatos /dolares/bolsa |
| Oficial mayorista | ARS 1.580 (Yahoo ARS=X: 1.592) | 24-nov-2026 | argentinadatos /dolares/mayorista |
| Brecha CCL / mayorista | 14,3% | 24-nov-2026 | cálculo |
| Treasury 10Y | **4,90%** | 24-nov-2026 | Yahoo ^TNX |
| Escenarios recalculados con las mismas reglas | Bear 1.500 → 1.000 (30%) · Base 1.035 → 792,5 (45%) · Bull 1.035 → 500 (25%) | 24-nov-2026 | `contexto_energia_2026_11.ESCENARIOS` |

## 8. Actualización 27-nov-2026 — bancos al 3T26 (corte del informe de SUPV)

Espejo de máquina: `contexto_bancos_3t26.py` (tabla `comparacion()` → `comparacion-bancos.json`). La macro al
27-nov NO se busca de nuevo: es la de `contexto-generacion-2026-11.md` (PAM/CEPU): riesgo país **960 pb**
(prom. 90 d 694; máx. de nov 1.094 el 24-nov), CCL 1.751,3, mayorista 1.601,5, UST 10Y 4,94%. Escenarios con
las mismas reglas: Bear 1.500 → 1.000 (30%) · Base 960 → 755 (45%) · Bull 960 → 500 (25%).

### 8.1 Los tres bancos al 3T26 (montos en ARS de sep-2026)

| Dato | GGAL | BMA | SUPV | Fuente |
|---|---|---|---|---|
| ADR / local, 27-nov | 28,08 / 4.982,5 | 52,38 / 9.225 | 5,02 / 1.771 | Yahoo (NYSE/Nasdaq, BYMA) |
| Ratio ADR | 10 | 10 | **5** (verificado: 1.771 × 5 / 5,02 = 1.764 ≈ CCL 1.751) | 20-F / cálculo |
| Acciones en circulación | 1.606,3 M | 639,4 M | 437,7 M (442,7 emitidas − 4,9 en cartera) | 6-K 3T26 |
| PN atribuible 30-sep | 9.832.161 M | 6.731.977 M | 1.250.507 M | 6-K 3T26 |
| Ganancia 3T26 | 229.002 M | 77.980 M | 6.827 M | 6-K 3T26 / comunicado |
| ROE 3T26 / 9M26 | 9,3% / 8,0% | 4,6% / 9,3% | 2,2% / 0,1% (aj. 6,1%, estructural 7,2%) | ídem |
| Mora (NPL) / cobertura | 9,7% / 96% (Galicia + Naranja X) | 6,4% / 104% | 5,4% / 93% (consumo 8,6%) | ídem |
| Costo de riesgo | 9,6% | 6,9% | 4,6% | ídem |
| Capital | 23,5% capital total | 34,2% total = Tier 1 | **13,5% CET1** (2T26: 14,2%) | ídem |
| Eficiencia | 39,4% | 40,1% | 61,3% | ídem |
| Préstamos netos | 23.212.420 M | 11.969 mil M | 4.394.365 M | ídem |
| Personales + tarjetas / préstamos privados | 29,3% | 40,0% | 22,3% | tablas de préstamos por producto |
| Fechas de publicación | 24-nov-2026 | 25/27-nov-2026 | comunicado 16-nov; estados 30-nov-2026 | SEC EDGAR |

Lectura: Supervielle **no** tiene hoy más peso de personales + tarjetas que Macro (rotó a empresas: préstamos
comerciales +24,6% a/a, retail −19,4% a/a), pero es **más sensible a la mora**: presta 3,5 veces su
patrimonio (GGAL 2,4; BMA 1,8), tiene el capital más bajo (CET1 13,5%) y 31,5% de los personales en Stage 2.
Cada +100 pb de costo de riesgo le resta ~2,3 pp de ROE (GGAL 1,5; BMA 1,2).

### 8.2 Supervielle — datos propios

- Exposición al sector público: el comunicado informa una baja de 9,3% (AR$ 201,0 mil M) en "cartera de
  inversiones del sector público y pases" → saldo ≈ AR$ 1.960 mil M ≈ 157% del PN (estimado).
- Capital computable no publicado en el 6-K: se estima como PN − intangibles (AR$ 974,5 mil M) para medir la
  distancia al 15% "cómodo".
- Guía: ROE reportado 2026 recortado a 1-2% (ajustado 5-6%); meta de mediano plazo 15-20% presentada varias
  veces y no cumplida; "Supervielle Day" (visión a 5 años) el 23-nov-2026, sin cifras publicadas que
  encontráramos. Indemnizaciones 9M26: AR$ 85,2 mil M; dotación −16% vs dic-2025.

### 8.3 Consenso SUPV (ventana 90 días: 29-ago → 27-nov-2026)

| Casa | Fecha | Precio objetivo ADR (USD) | Fuente |
|---|---|---|---|
| Morgan Stanley | 12/13-oct-2026 | 12,50 | Bloomberg Línea ("Cuánto pueden subir las acciones de Galicia, Macro, Supervielle y BBVA") |
| UBS | 12/13-oct-2026 | 8,50 (desde 11,50; neutral) | ecosistemastartup.com ("UBS recorta precios de bancos argentinos") |
| BofA | 16-nov-2026 | 8,10 (desde 10; neutral) | Bloomberg Línea ("Supervielle sale del rojo en el tercer trimestre…") |
| Itaú BBA | 17-nov-2026 | 15,00 (outperform) | ídem |
| Fuera de ventana | UBS 11,50 (10-jul); consenso Bloomberg 12,44 (previo a los recortes) | — | pricetargets.com; notas varias |

Comparables Latam y beta: los de las secciones 2 y 4 (23-nov), sin cambios.

## 9. Actualización 27-nov-2026 — Cresud (CRESY), holding agro + IRSA

Macro: la misma del punto 8 (corte 27-nov). Modelo: `modelos/cresy/valuacion.py` (todo el bloque DATOS con
fuente). Serie: `cresy_adr` y `cresy_pbv` en `serie-trimestral.json` (3T19 → 3T26).

| Dato | Valor | Fecha | Fuente |
|---|---|---|---|
| ADR / local | USD 8,60 / ARS 1.517 → CCL implícito 1.764 (ratio **10**, verificado contra CCL 1.751) | 27-nov-2026 | Yahoo; 20-F FY2026 ("Each ADS represents 10 common shares") |
| Acciones en circulación | 709.308.309 | 30-sep-2026 | 6-K 1T FY27 (20-nov-2026) |
| Tenencia en IRSA | 55,14% al 30-sep; **53,36%** después del dividendo en acciones de IRSA (15,1 M de acciones) | 30-sep / nov-2026 | 6-K 1T FY27; presentación institucional IQ 2027 p. 3; 6-K 22-oct-2026 |
| IRSA: acciones / ADR | 846.115.922 / USD 11,43 (1 ADS = 10) → cap. USD 967 M | 14-oct / 27-nov-2026 | SEC dei; Yahoo |
| BrasilAgro: tenencia / acciones / ADR | 35,4% (20-F al 30-jun: 35,22%) / 102.683.444 / USD 3,15 (AGRO3 BRL 17,46 ÷ 5,6503) | 27-nov-2026 | presentación IQ27; SEC dei; Yahoo |
| NAV publicado por la compañía | IRSA 1.231 + BrasilAgro 243 + campos Argentina 346 (valuación interna) + otras inversiones y activos biológicos 225 = GAV 2.045; deuda neta ajustada 313 → NAV 1.733; P/NAV 0,37x | 30-sep-2026 | presentación IQ27 p. 23 |
| Deuda de la holding | bruta USD 390,7 M, caja 11,4, neta 379,3; granos 43,8 → ajustada 335,6; después del dividendo **313** | 30-sep / nov-2026 | 6-K 1T FY27; presentación IQ27 p. 22 |
| Vencimientos | FY27 83,8 · FY28 65,0 · FY29 178,5 · FY30 63,4 (USD M) | 30-sep-2026 | presentación IQ27 p. 22 |
| Dividendo | ARS 81.200 M en efectivo + 15,1 M de acciones de IRSA (ARS 34.800 M); ARS 1.144,85 + 0,2129 acciones de IRSA por ADS; pago 5-nov (ADS 12-nov) | aprobado 22-oct-2026 | 6-K 22-oct-2026; presentación IQ27 p. 24 |
| Hectáreas en Argentina (propias + concesión) | agrícolas 63.982 · ganaderas 139.662 · reservas 323.293 (incluye 132.000 de concesión y 85.000 de ovinos) | 30-sep-2026 | 6-K 1T FY27 |
| Resultado 1T FY27 | ganancia ARS 26.331 M (atribuible 2.655 M); EBITDA ajustado 130.401 M (+66%); pérdida por revaluación de propiedades de IRSA | 30-sep-2026 | 6-K 9-nov y 20-nov-2026 |
| Segmento "producción agropecuaria" | resultado operativo FY26 −ARS 18.480 M; FY25 +21.774 M | jun-2026 | 20-F FY2026 |
| Accionistas | Eduardo S. Elsztain 39,2% · directores 4,5% · ANSES (FGS) 5,0% · Kopernik 6,7% · otros 44,6% | 30-jun-2026 | 20-F FY2026, Item 7.A |
| Beta | Damodaran EE.UU. ene-2026, desapalancada y corregida por caja: Farming/Agriculture 0,846, Real Estate (Operations & Services) 0,858 → 0,852, re-apalancada con deuda neta / capitalización (0,51) → 1,14 | ene-2026 | betas.xls |
| Consenso | 2 analistas: USD 15,01 y 16,00 (promedio 15,505); StockAnalysis 15,86 (2 analistas, 23-oct) | sep-oct 2026 | Investing.com; StockAnalysis. TipRanks (10,50) es un modelo automático, no un analista: excluido |

### 8.4 Actualización de GGAL y BMA al 3T26 (30-nov-2026)

Los dos `valuacion.py` pasan al motor de SUPV (`contexto_bancos_3t26.py`, corte 27-nov) con los datos del 3T26 de la
tabla 8.1 y, para el mapa de exposición: Galicia — financiaciones al sector privado en moneda extranjera 39.8%
(ARS 10.37 de 26.04 billones), depósitos en USD ~39% (saldos promedio), activos que rinden interés en USD 30.4%,
exposición neta al sector público ARS 8.28 billones (−14% t/t), posición global neta en moneda extranjera ARS 18,074 M;
Naranja X mora 17.8% (19.7%), cobertura 96.7%. Macro — depósitos en USD 34.4% del total, financiaciones en USD 25.5% del
sector privado, transaccionales 45.0%, líquidos/depósitos 75%, mora consumo 8.7% / comercial 0.5% (sistema 12.2% /
3.8%). Año 1 del Base: 11% en los dos (antes 12%). La serie suma el PN del 30-sep-2026 de los dos.
Resultado: GGAL USD 48.44 (antes 46.85), RP implícito 1,188 pb; BMA USD 79.80 (antes 76.59), RP implícito 1,126 pb.
Consenso: sin precios objetivo nuevos con fecha después de los balances (búsqueda del 30-nov); se mantienen los de la
sección 5, todos dentro de la ventana de 90 días al 27-nov.

## 10. Actualización 1-dic-2026 — construcción y cemento (corte del informe de LOMA)

Espejo de máquina: `MACRO_0112`, `CONSTRUCCION` y `ENERGIA_INDUSTRIA` en `contexto_2026_11.py`. Modelo:
`modelos/loma/valuacion.py`. El costo de la energía del modelo NO se carga acá: se importa del deck de Brent de
`contexto_energia_2026_11.py` (63 / 70 / 85, curva dic-27 75,74) y del gas por escenario de
`contexto_generacion_2026_11.py` (`GAS_DECK` 3,5 / 4,2 / 4,8 USD/MMBtu).

### 10.1 Macro al 1-dic-2026

| Dato | Valor | Fecha | Fuente |
|---|---|---|---|
| Riesgo país (EMBI) | 969 pb (30-nov 985; 27-nov 960; máximo de noviembre 1.094 el 24-nov) | 1-dic-2026 | argentinadatos |
| Promedio 90 días | 708 pb (65 ruedas, 2-sep → 1-dic; mín. 485, máx. 1.094) | 1-dic-2026 | cálculo propio |
| CCL / mayorista | 1.752,6 / 1.610 → brecha 8,9% | 1-dic-2026 | argentinadatos; Yahoo ARS=X 1.609,99 |
| Treasury 10Y | 5,054% | 1-dic-2026 | Yahoo ^TNX |
| Escenarios | Bear 1.500 → 1.000 (30%) · Base 969 → 759,5 (45%) · Bull 969 → 500 (25%) | regla de la sección 1 | Base: spot → punto medio entre spot y 550 |

### 10.2 Cemento, construcción y crédito

| Dato | Valor | Fecha | Fuente |
|---|---|---|---|
| Despachos de cemento AFCP, octubre | 886.987 t; −8,9% i.a., −8% m/m; peor octubre desde 2021 | publicado 3/4-nov-2026 | AFCP vía cdnoticias (11-nov-2026), Olavarría Hoy, BAE Negocios |
| AFCP, septiembre | 964.097 t; +4,5% i.a. (cortó cinco meses de baja interanual) | oct-2026 | AFCP vía Global Cement / prensa |
| AFCP, enero-octubre | ~8,1 Mt; −3,8% i.a. | nov-2026 | ídem |
| AFCP anual | 2023 ~12,48 Mt (derivado) · 2024 9.494.332 t (−23,9%, el más bajo de la serie desde 2019) · 2025 10.088.508 t (+5,6%) | ene-2025 / ene-2026 | AFCP vía prensa |
| Industria en el 3T26 (según LOMA) | −3,9% i.a.: julio y agosto −8,2%, septiembre +4,5% i.a. y +18% t/t | 6-nov-2026 | conferencia del 3T26 de Loma Negra |
| Participación de Loma Negra | 43,6% del mercado en 2025 | abr-2026 | 20-F 2025 (estimación de la empresa con datos de AFCP) |
| ISAC (INDEC), septiembre | +5,1% i.a.; +7,8% m/m desestacionalizado; enero-septiembre +1,3% | 6-nov-2026 | INDEC, Indicadores de coyuntura de la actividad de la construcción |
| Índice Construya, octubre | −9% i.a.; −3,53% m/m desestacionalizado; enero-octubre −2,3%; cinco meses de baja | nov-2026 | Grupo Construya |
| Industria (UIA), octubre | caída; acumulado del año −2,6% | nov-2026 | UIA |
| Crédito hipotecario, octubre | +3,8% real m/m; +28,6% real i.a. | nov-2026 | BCRA, Informe Monetario Mensual (vía eduardogerman.com) |
| Fondeo de hipotecas | licitaciones del FGS-ANSES de ARS 200.000 M cada una el 7-sep y el 6-oct-2026 (la segunda a UVA + ~4,79%); programa de ARS 2 billones para 17-18 mil hipotecas | sep-oct 2026 | BCRA / ANSES vía prensa |
| Obra pública | Presupuesto 2026: Inversión Real Directa +10,7% real (proyectado); 2024: inversión pública −75,1% real vs. 2023 (OPC); a oct-2026 programas de infraestructura −73% a −100% vs. 2023 (CEPA, fuente secundaria) | 2025-2026 | ASAP; OPC; CEPA |

Lectura para el modelo: el volumen de 2026 de LOMA (~4,90 Mt) sigue 23% por debajo de 2023 (6,4 Mt) y 27% por
debajo de 2022 (6,72 Mt). La recuperación depende de obra privada y crédito hipotecario (que crecen) y no de obra
pública (que no vuelve). Base = +4%/año 2027-31 (vuelve a ~6 Mt en 2031); Bull = +7%/año 2027-30 (RIGI); Bear =
−15% en 2027 (como 2024) y +3%/año.

### 10.3 Energía para la industria (Loma Negra: energía = 19% del costo de ventas 2025)

| Dato | Valor | Fecha | Fuente |
|---|---|---|---|
| Estructura del costo de ventas 2025 | salarios 17,2% · depreciación 13,4% · energía térmica 11,4% · mantenimiento 10,2% · fletes 10,0% · contratistas 9,1% · energía eléctrica 7,7% · envases 4,1% | abr-2026 | 20-F 2025 de Loma Negra |
| Energía / costo de ventas | 19% en 2025 (21% en 2024, 24% en 2023) | abr-2026 | ídem |
| Combustibles de los hornos | gas natural (predomina), coque de petróleo, carbón, fuel oil y coprocesamiento; contratos de gas con YPF, Pluspetrol, Ecogas, Trafigura, Camuzzi y otros, con vencimientos entre abr-2026 y 2028 | abr-2026 | ídem |
| Electricidad | ~60% comprada a CAMMESA y ~40% por contratos privados (renovables: Genneia a 20 años desde 2016, Aluar a 20 años desde 2018, uno nuevo a 5 años desde sep-2026); la Res. SE 400/25 puede sumar volatilidad | abr-2026 | ídem |
| Precio monómico Gran Usuario (GUMA) | oct-2026 USD 64,5/MWh (oct-2025 68); invierno may-jul 2026 ~166 (2025 ~90); junio 189, récord de la serie; julio 168,6 | nov-2026 | CAMMESA vía Shale24 / Energía Estratégica |
| GUMA 2027 (pronóstico) | ~USD 70-80/MWh | nov-2026 | analista vía Shale24 (es un pronóstico, no un dato) |
| Gas | GNL importado en el invierno 2026 USD 23-27/MMBtu; gas local para industria USD 2-4 (proyección de invierno 5,3); la industria absorbió el sobrecosto del GNL | jul-nov 2026 | Infobae; Econojournal |

Cómo entra al modelo de LOMA: energía por tonelada LTM = 11,3 (térmica) + 7,6 (eléctrica) USD/t (participaciones
del 20-F sobre el costo de ventas LTM en USD). Térmica: 75% gas (`GAS_DECK` del escenario de crudo / 4,2) + 25%
Brent (`brent_año` / 91,4). Eléctrica: 40% contratos fijos en USD + 60% CAMMESA, que sigue al Brent. Con el deck
Base, la energía baja de ~18,9 USD/t (LTM, con el invierno caro de 2026) a ~17,2; con el Bull del crudo sube a ~19,6.
Para Loma Negra el crudo "Bull" es el escenario malo.
