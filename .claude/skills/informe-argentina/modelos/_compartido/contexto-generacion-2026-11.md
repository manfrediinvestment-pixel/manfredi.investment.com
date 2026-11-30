# Contexto compartido — generación eléctrica argentina (CEPU, PAM; reutilizable para cualquier generadora) — corte 27-nov-2026

Búsqueda hecha UNA vez el 30-nov-2026 para los informes de CEPU y PAM. Cada dato con fecha y fuente.
Espejo de máquina: `contexto_generacion_2026_11.py` (mismos números; los dos `valuacion.py` importan de ahí).
Crudo, NAV de reservas y comparables E&P: `contexto-energia-2026-11.md`. Bancos y macro anterior: `contexto-2026-11.md`.

**Fecha de corte: viernes 27-nov-2026** (NYSE operó media rueda por Thanksgiving; el jueves 26 no hubo NYSE).
**Datos de las empresas al 3T26** (último trimestre reportado): Pampa 2-nov-2026, Central Puerto 11/12-nov-2026.

## 1. Macro y costo de capital al corte (un solo set para los dos modelos)

| Dato | Valor | Fecha | Fuente |
|---|---|---|---|
| Riesgo país EMBI | **960 pb** (máx. de noviembre: 1.094 el 24-nov) | 27-nov-2026 | api.argentinadatos.com |
| Promedio 90 días (31-ago → 27-nov) | **694 pb** (65 ruedas; mín. 485) | 27-nov-2026 | cálculo sobre argentinadatos |
| CCL (venta) | ARS 1.751,3 | 27-nov-2026 (publicado con fecha 28-nov) | argentinadatos /dolares/contadoconliqui |
| MEP / mayorista | ARS 1.661,9 / ARS 1.601,5 → brecha CCL/mayorista 9,4% | 27-nov-2026 | argentinadatos; Yahoo ARS=X 1.601,2 |
| CCL implícito PAM / CEPU | 1.779,8 (PAMP 4.500 × 25 / 63,21) / 1.713,2 (CEPU 1.876 × 10 / 10,95) | 27-nov-2026 | Yahoo; el de CEPU es más bajo porque NYSE cerró a las 13 h ET (media rueda) y BYMA siguió operando y bajó |
| Treasury 10Y | **4,94%** | 27-nov-2026 | Yahoo ^TNX |
| ERP maduro / CRP Argentina | 4,23% / 9,71% | ene-2026 | Damodaran `ctryprem` (ver contexto-2026-11.md) |
| Beta Power **global** desapalancada (corregida por caja) | **0,455** (486 empresas). EE.UU.: 0,315 (46, dominada por reguladas; no se usa). Emergentes: 0,461 | ene-2026 | Damodaran `betaGlobal.xls`, `betas.xls`, `betaemerg.xls` (5-ene-2026) |
| Beta E&P EE.UU. desapalancada (upstream de PAM) | 0,56 | ene-2026 | contexto-energia |

**Escenarios** (mismas reglas que los contextos anteriores; Base: spot → punto medio entre spot y 550):

| | Bear "ruptura" | Base "statu quo" | Bull "normalización" |
|---|---|---|---|
| Riesgo país año 1 → largo plazo | 1.500 → 1.000 | 960 → 755 | 960 → 500 |
| Régimen eléctrico | remuneración spot ×0,50 y FRA congelado (ancla: Res. SE 31/2020 + Res. 12/2019); hidro ×0,60; CAMMESA a 95 días | Res. 400/25 + 293/26 vigentes; CAMMESA a 46 días | +10% sobre la senda Base (liberalización 2029, contratos MAT a mejor precio); CAMMESA a 44 días |
| Gas para generación / upstream (USD/MMBtu) | 3,5 | 4,2 | 4,8 |
| Probabilidad | 30% | 45% | 25% |

Con el crudo (deck 63/70/85, probabilidades 25/45/30 de contexto-energia) se arma la misma matriz de 9 combinaciones
que en YPF y VIST. En generación el crudo entra por el costo marginal del invierno (GNL y gasoil).

## 2. Régimen regulatorio vigente

| Norma | Qué dice | Fuente |
|---|---|---|
| **Res. SE 400/2025** (B.O. 21-oct-2025; rige desde la transacción de nov-2025) | Normaliza el MEM: la remuneración pasa a USD; "Generación Asignada" (PPA existentes Res. 220/07, 21/16, 287/17, RenovAr, MATER…, hidro binacionales, nuclear) va a la demanda residencial con precios estabilizados; todo lo demás es "Generación Spot" con precio marginal. Potencia: PPAD de USD 12/MW-hora en horas de remuneración (factor KP 1,5 en verano e invierno) + **reserva de confiabilidad base USD 1.000/MW-mes** para térmicas existentes; **reserva adicional USD 9.000/MW-mes por hasta 10 años** para nueva generación o almacenamiento. Energía: **RMA = (CMg × FP − CVP) × FRA**, con mínimos de USD 2/MWh (CVP < 60) y USD 7/MWh (CVP ≥ 60). **FRA = 15% en 2025-26, 25% en 2027, 35% desde 2028**; si la unidad usa gas del pool de CAMMESA (Plan Gas) se multiplica por FRC = 0,8 (dos primeros años) y 0,5 desde 2028. Las unidades nuevas (desde 1-ene-2025) capturan FRA = 1. Los generadores gestionan su propio combustible (margen de hasta 25% sobre el CVP de referencia). Los contratos existentes siguen hasta su vencimiento y después las unidades pasan al spot | Boletín Oficial; 20-F 2025 de CEPU (Item 4, "Regulatory framework") |
| **Res. SE 293/2026** (21-oct-2026) | Topes al CVP declarado por quien gestiona su combustible: 75-125% del CVP de referencia en lo que queda de 2026, **50-117,5% en 2027** y **25-110% desde 2028**; con gas del "Gas Acuerdo", hasta 100%. Contratación en el MAT de térmicas anteriores a 2025: **20% de la generación hasta mar-2027, 60% abr-27 a mar-28, 80% abr-dic 2028, libre desde ene-2029** (un año antes que el cronograma original) | Comunicado 3T26 de Pampa (2-nov-2026); call 3T26 de CEPU |
| Res. SE 281/2026 (8-oct-2026) | +11% a la remuneración regulada de la generación que no entró a la Res. 400 (incluye HIDISA y HPPL de Pampa), desde oct-2026 | Comunicado 3T26 de Pampa |
| Res. SE (XDEM), 25-sep-2026 | Demanda extra-tendencial (≥ 0,5% de la demanda del MEM): "XDEM Producción" y "XDEM Data" (centros de datos/IA), con respaldo contractual ≥ 80% y potencia take-or-pay de 100%/115% | Comunicado 3T26 de Pampa |
| SerCA (27-nov-2026) | Procedimiento para convocar proyectos que reduzcan el riesgo de cortes en picos: contratos de servicio con CAMMESA por **15 años**, remuneración según oferta. Condiciones de cada llamado a definir | Infobae 27-nov-2026 |
| Piedra del Águila (concesión nueva, pliego 22-ago-2025) | USD 1.733/MW-mes (afectado por mantenimiento y disponibilidad) + energía USD 3,5/MWh despachada y 1,39 disponible; el precio se duplica de 18 a 23 h en dic-feb y jun-ago; puede contratar 5% en 2026-27, +5% cada dos años; ingresos en USD con ajuste anual por inflación | 20-F 2025 de CEPU |
| Plan Gas | Contratos de CAMMESA con productores (Plan Gas IV) hasta **31-dic-2028**; hasta entonces el gas del pool se asigna a los generadores. Precio Plan Gas USD 2,7-4,1/MMBtu según estación (contrato CEPU-Pluspetrol del 1-oct-2026, "el mismo precio que Pluspetrol tiene en el Plan Gas"). PIST durante el Plan Gas ~USD 3,5-3,7 | Call 3T26 de CEPU; 20-F 2025; Dinamicarg |
| MEGSA-CAMMESA (subastas para usinas, interrumpible) | PIST USD 2,20 (1ª quincena mar-26), 3,97 (2ª quincena may-26), 2,26 (12-oct → 1-nov-26) | Energía&Negocios |
| Compra de gas de Pampa (MEGSA, oct-2026) | 6 MMm3/d de gas asociado de áreas petroleras de Neuquén a **USD 2,25/MMBtu en el PIST**, contratos 2028-2035 | Comunicado 3T26 de Pampa |
| Gas realizado de Pampa | USD 5,0/MMBtu en el 3T26 (+12% i.a., pass-through del costo del gas propio atado al GNL en invierno); 4,2 en 9M26 | Comunicado 3T26 de Pampa |

**Supuestos del modelo sobre el régimen** (marcados así en los informes):
- Parte del margen spot de 2026 que es renta de energía (el resto es potencia en USD): **25%**. La renta escala con el
  FRA efectivo (ponderado por la proporción de combustible propio: CEPU 18% → 37% → 55% del 1T al 3T26; 2026 = 37%,
  2027 = 45%, 2028 = 55%, desde 2029 = 100% al terminar el Plan Gas) y con el Brent del deck / Brent 2026 (91,4),
  porque el GNL y el gasoil fijan el costo marginal del invierno. FRA efectivo: 2026 0,131 → 2027 0,223 → 2028 0,271
  → 2029+ 0,350. Factor sobre el margen spot (Base/Base): 2027 1,10 · 2028 1,16 · 2029+ 1,26.
- Bear: Res. SE 31/2020 pesificó y congeló la remuneración base en feb-2020; con el oficial de ARS 61,5 (feb-2020) a
  ARS 102,7 (dic-2021) su valor en USD cayó 40%. Res. 12/2019 (dic-2019) devolvió la gestión del combustible a
  CAMMESA. → margen spot × 0,50, FRA congelado en el nivel 2026, hidro × 0,60. Los PPA en USD se mantienen (en
  2019-2023 se siguieron pagando en USD).

## 3. CAMMESA: días de cobro y deuda

| Dato | Valor | Fuente |
|---|---|---|
| Plazo contractual | 42 días desde la factura | 20-F 2025 de CEPU (Item 11) |
| Desde mar-2024 | Paga en promedio **2 a 5 días después** del plazo de 42 días | 20-F 2025 de CEPU |
| Episodios de atraso | Más de 90 días después del fin de mes en años anteriores; dic-2023/ene-2024 se pagó con bonos AE38 (Res. 58/2024) | 20-F 2025 de CEPU; prensa 2024 |
| Distribuidoras con CAMMESA | Regímenes de regularización de deuda en 60-72 cuotas (cooperativas de Buenos Aires > USD 1.000 M desde mediados de 2026; SCPL Comodoro, 72 cuotas desde mayo-2026) | El Litoral; SCPL; Cadena 9 |
| Riesgo señalado por los bancos | BofA (12-nov-2026) identifica "demoras de pago de CAMMESA e intervención estatal sobre los precios" como los riesgos de su caso de CEPU | Cronista / iProfesional 469228 |

En el modelo: cuentas por cobrar = ingresos × días / 365 (ingresos/EBITDA: CEPU 2,82; PAM generación 2,20). Base 46
días; Bear 95 días → salida de caja de capital de trabajo en el año 1.

## 4. El sistema

| Dato | Valor | Fecha | Fuente |
|---|---|---|---|
| Potencia instalada del SADI | 43.839 MW | fin del 3T25 | Secretaría de Energía, informe trimestral 3T25 (último consolidado encontrado) |
| Renovables | ~6.960 MW (4.496 eólica + 2.464 solar), 19,6% de la demanda | dic-2025 | prensa sectorial |
| Demanda 3T26 | 36,7 TWh (+3,8% t/t, +4,1% i.a.); hidro +35,2% t/t por El Niño, térmica −15,7% | 3T26 | call 3T26 de CEPU |
| AlmaGBA (baterías AMBA) | 713 MW adjudicados, promedio ponderado USD 11.337/MW-mes, 15 años; CEPU: 150 MW (Nuevo Puerto) y 55 MW (Costanera) a USD 10.161-11.147/MW-mes; inversión total > USD 540 M | 2025 | Energía Estratégica; Econojournal; argentina.gob.ar |
| AlmaSADI | 700,5 MW adjudicados a cinco empresas (ofertas por 8.335 MW) | 2026 | argentina.gob.ar; iProfesional |
| Privatización de las térmicas de ENARSA y de la parte estatal | Pendiente; según Citi los socios privados actuales (Pampa, Central Puerto, AES, Enel, Orazul) tendrían derecho preferente | ago-2026 | Cronista 27-ago-2026; call 3T26 de CEPU |

## 5. Bloques por contrato (DCF por contrato) — supuestos marcados

| Empresa | Bloque | MW | EBITDA 2026E (USD M) | Vence | Post-contrato | Cómo se calibró |
|---|---|---|---|---|---|---|
| CEPU | Renovables RenovAr + MATER | 568,8 | 148,3 | 2039 (supuesto: RenovAr 20 años desde 2018-21) | 60% | segmento renovable 9M26 (ARS 161.197 M ÷ TC implícito del EBITDA) × 4/3 |
| CEPU | Baterías AlmaGBA | 205 | 0 → 26 desde 2027 | 2041 | 50% | guía de la empresa USD 25-27 M (call 3T26) |
| CEPU | Hidro Piedra del Águila | 1.440 | 60 (supuesto) | concesión 30 años | — | tarifa del pliego + ingresos hidro contratados del 3T26 (USD 22,5 M) |
| CEPU | Térmica con PPA / MAT USD | 1.100 (supuesto) | 178,2 | 2034 (supuesto) | 65% | convencional 324,4 × mix de ingresos térmicos sin combustible del 3T26 (contrato 167,3 vs spot 71,2) después de separar ~70 de margen de combustible |
| CEPU | Térmica spot Res. 400 | 3.824 | 146,2 | — | — | resto |
| PAM | Eólica MATER | 427 | 80 | 2035 (supuesto) | 60% | margen 9M26 USD 54/MWh × 1.196 GWh × 4/3 − estructura |
| PAM | Hidro regulada HPPL + HIDISA | 673 | 12 | 2029 (supuesto) | 0% | margen 9M26 sin HINISA (vencida 31-jul-2026) × 4/3 |
| PAM | Térmica con PPA / MAT USD | 1.434,5 | 228,6 | 2032 (supuesto) | 65% | 45% del EBITDA térmico (supuesto) |
| PAM | Térmica spot Res. 400 | 2.248,5 | 279,5 | — | — | resto (CTEB al 50%) |

EBITDA de generación 2026E: CEPU 532,7 (9M26 455,2 sin forestal/petróleo + guía 4T 75-80); PAM 600,1 (9M26 459 + 4T25
111 × 459/361). Capex de mantenimiento: USD 15 mil/MW térmico y 5 mil/MW hidro/renovable/baterías (supuesto).
Horizonte explícito 2027-2041 (cubre todos los vencimientos); terminal post-contratos al 2%.

## 6. Comparables de generación (EV/EBITDA TTM; stockanalysis.com, consultado el 30-nov-2026)

| Empresa | País | EV/EBITDA | Deuda/EBITDA |
|---|---|---|---|
| Vistra (VST) | EE.UU. | 7,71x | 2,77x |
| NRG Energy (NRG) | EE.UU. | 10,40x | 5,28x |
| Constellation (CEG) | EE.UU. | 11,24x | 2,43x |
| Enel Chile (ENIC) | Chile | 8,02x | 3,26x |
| Engie Brasil (EGIE3) | Brasil | 7,99x | 4,13x |
| Auren (AURE3) | Brasil | 9,16x | 6,52x |
| Celsia | Colombia | 7,97x | 3,88x |
| Talen (TLN) | EE.UU. | 36,9x — **excluida** (EBITDA TTM deprimido por adquisiciones) | |
| **CEPU / PAM** | — | ver cada `valuacion.py` | |

Descuento país con `multiplo_ajustado_por_pais` (Ke del par con CRP de su país: Chile 1,10%, Brasil 3,24%, Colombia 2,85%).

## 7. Datos de mercado y balance de las dos (27-nov-2026)

| | CEPU | PAM |
|---|---|---|
| ADR (NYSE) | USD 10,95 | USD 63,21 |
| Local (BYMA) | ARS 1.876 | ARS 4.500 |
| Ratio ADR | **10 acciones** (20-F 2025, portada: "American Depositary Shares, each representing 10 common shares") — verificado | **25 acciones** (20-F 2025: "Each ADS represents 25 common shares"; comunicado 3T26: 1.343,6 M acciones / 53,7 M ADS) — verificado |
| Acciones | 1.498,2 M en circulación (1.513,8 M emitidas − cartera) | 1.343,6 M (30-oct-2026) |
| Capitalización | USD 1.640,6 M | USD 3.397,2 M |
| Deuda / caja | 681,5 / 337,8 → deuda neta 343,7 (0,72x EBITDA LTM) | 2.766 / 1.035 → deuda neta 1.731 (+ CTEB al 50%: 58) |
| EBITDA ajustado | 3T26 185,3; 9M26 451,0; LTM 480,3; guía 2026 500-550 | 3T26 398 (generación 160, O&G 170, petroquímica 9, holding 59); 9M26 1.137 |
| Moneda funcional | USD desde 1-ene-2026 (nota 2.2.2; por la Res. 400/25) | USD |
| MW | 6.933 instalados (dic-2025) + 205 MW de baterías en obra | 5.207 instalados (CTEB al 100%) → 4.783 atribuibles |

Participaciones de PAM a mercado: TGS 26,9% (ajustado por tenencia, 6-K) × ADR 20,42 × 150,6 M ADR equivalentes = USD
827,0 M; Transener 26,3% × TRAN.BA ARS 2.466 ÷ CCL × 444,7 M acciones = USD 164,7 M.

## 8. Consenso (ventana: desde la ronda de resultados del 2T26, 27-ago, al corte)

| Casa | CEPU | PAM | Fecha | Fuente |
|---|---|---|---|---|
| BofA | **27** (desde 24 el 5-nov y 28 antes; Ke 16,6%, riesgo país 10%, EBITDA 2027E 695) | compra, sin número publicado (3-nov) | 12-nov-2026 | Cronista; iProfesional 469228; stockanalysis |
| Citi | **22** (compra, alto riesgo; alcista 27) | **121** (bajista 75, alcista 148; EBITDA 2026E ~1.600) | 27-ago-2026 | Cronista 27-ago-2026 |
| JPMorgan | — | **100** (neutral, desde 105) | 2-nov-2026 | MarketBeat; stockanalysis |
| Fuera de ventana (referencia) | Allaria 23,1 (21-mar); Morgan Stanley 23 (21-feb); S&P Global 5 analistas 27,38 (5-nov) | Allaria 150 (28-may); Morgan Stanley 94 (21-feb); S&P Global 11 analistas 118,45 (3-nov) | | iProfesional; Forbes Argentina; stockanalysis |

La ventana es de 92 días en vez de 90 para incluir la nota de Citi del 27-ago (la última de esa casa, sin cambios
después). No se cita research de Balanz.

## 9. Comparación cruzada (sale de `comparacion_cruzada()`; los dos informes leen `comparacion-generacion.json`)

Lo que no es generación en PAM se resta así: TGS y Transener a mercado; upstream a NAV de reservas Base/Base;
petroquímica 75, urea a costo 300, otras asociadas 250 (supuestos) y costo de holding capitalizado (−369).
En CEPU se restan forestal (272), petróleo (58) y asociadas (38) a valor de libros.

Correr `python contexto_generacion_2026_11.py` para ver la tabla.
