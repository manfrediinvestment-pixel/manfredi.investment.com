"""Espejo de máquina de contexto-2026-11.md (fechas y fuentes en el .md). Corte: 20-nov-2026."""
import json, os

FECHA_CORTE = "2026-11-20"

# --- Macro ---
RP_SPOT = 1070          # pb, EMBI 20-nov-2026
RP_PROM_90D = 653       # pb, 24-ago → 20-nov-2026
RP_NORMALIZACION = 550  # pb, nivel de "normalización" que discute el mercado (skill)
CCL = 1806.2            # venta, 20/21-nov
MEP = 1743.1
OFICIAL_MAYORISTA = 1564.8
IPC_OCT26_MM = 0.022
IPC_12M = 0.332
REEXP_JUN_OCT26 = 1.021 * 1.017 * 1.019 * 1.022   # jul-ago-sep-oct 2026 (INDEC)
REM_IPC_12M = 0.218
REM_PBI_2026 = 0.007

# --- Costo de capital ---
RF = 0.0491             # UST 10Y 20-nov-2026
ERP = 0.0423            # Damodaran ctryprem ene-2026
CRP_DAMODARAN_AR = 0.0971
BETA_BANCOS = 0.76      # Damodaran Bank (Money Center) EE.UU., ene-2026
INFL_USA = 0.025
CRP_PEERS = {"BR": 0.0324, "MX": 0.0246, "CO": 0.0285, "PE": 0.0207, "CL": 0.0110}

# --- Escenarios macro (riesgo país año 1 → largo plazo, pb) y probabilidades ---
# Base: spot → punto medio entre spot y 550. Bear anclado en PASO 2019 (872 → 1.472 → >2.000 en sep-19).
# Probabilidades: año preelectoral (oct-2027) y estrés de noviembre → más peso a la cola mala.
ESCENARIOS = {
    "bear": {"rp1": 1500, "rp_lp": 1000, "p": 0.30},
    "base": {"rp1": RP_SPOT, "rp_lp": (RP_SPOT + RP_NORMALIZACION) / 2, "p": 0.45},
    "bull": {"rp1": RP_SPOT, "rp_lp": 500, "p": 0.25},
}

# --- Comparables Latam (23-nov-2026): P/BV, P/E fwd, ROE, país ---
PEERS = {
    "Itaú Unibanco":   (1.91, 7.95, 0.210, "BR"),
    "Bradesco":        (0.78, 5.08, 0.142, "BR"),
    "Banorte":         (2.12, 8.28, 0.249, "MX"),
    "Bancolombia":     (1.80, 7.29, 0.191, "CO"),
    "Credicorp":       (2.45, 10.36, 0.199, "PE"),
    "Banco de Chile":  (3.27, 13.87, 0.211, "CL"),
    "Santander Chile": (3.01, 11.73, 0.233, "CL"),
}
PARES_LOCALES = {  # P/BV (PN jun-26 reexpresado), P/E 2T26 anualizado, ROE 2T26
    "BBVA Argentina": (0.71, 5.9, 0.121),
    "Supervielle":    (0.55, 12.8, 0.044),
}

# --- Consenso (USD por ADR), ventana 22-ago → 20-nov-2026 ---
CCL_IMPLICITO = 1802.1
CONSENSO = {
    "GGAL": [("Morgan Stanley", "12/13-oct-2026", 70.0), ("UBS", "12/13-oct-2026", 45.0),
             ("Santander", "12/13-oct-2026", 103.0),
             ("Allaria", "27-oct-2026", 15500 * 10 / CCL_IMPLICITO)],
    "BMA": [("Morgan Stanley", "12/13-oct-2026", 108.0), ("UBS", "12/13-oct-2026", 90.0),
            ("Santander", "12/13-oct-2026", 150.0),
            ("Allaria", "27-oct-2026", 22600 * 10 / CCL_IMPLICITO),
            ("Citi", "13-nov-2026", 15500 * 10 / CCL_IMPLICITO)],
}


def serie():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "serie-trimestral.json")
    return json.load(open(p, encoding="utf-8"))["filas"]


# ======================================================================================================
# Sección 10 del .md — actualización 1-dic-2026 (corte del informe de LOMA): macro del día + construcción
# ======================================================================================================
MACRO_0112 = dict(
    fecha_corte="2026-12-01",
    rp_spot=969,                 # pb, EMBI 1-dic-2026 (argentinadatos; 27-nov 960, 30-nov 985)
    rp_prom_90d=708,             # pb, 2-sep → 1-dic-2026 (65 ruedas; mín. 485, máx. 1.094 el 24-nov)
    rp_max_nov=1094,
    ccl=1752.6,                  # venta 1-dic-2026 (argentinadatos)
    oficial_mayorista=1610.0,    # 1-dic-2026 (Yahoo ARS=X 1.609,99; argentinadatos mayorista)
    rf=0.05054,                  # UST 10Y 1-dic-2026 (Yahoo ^TNX 5,054)
)
MACRO_0112["escenarios"] = {     # mismas reglas que ESCENARIOS (Base: spot → punto medio entre spot y 550)
    "bear": {"rp1": 1500, "rp_lp": 1000, "p": 0.30},
    "base": {"rp1": MACRO_0112["rp_spot"], "rp_lp": (MACRO_0112["rp_spot"] + RP_NORMALIZACION) / 2, "p": 0.45},
    "bull": {"rp1": MACRO_0112["rp_spot"], "rp_lp": 500, "p": 0.25},
}

# Construcción, cemento y crédito hipotecario (fuentes y fechas en el .md, sección 10)
CONSTRUCCION = dict(
    # AFCP (Asociación de Fabricantes de Cemento Portland), despacho total (mercado interno + exportación)
    afcp_anual_mt={2023: 12.48, 2024: 9.494, 2025: 10.089},   # 2023 = 2024 / (1 − 23,9%): derivado
    afcp_oct26_t=886_987, afcp_oct26_ia=-0.089, afcp_oct26_mm=-0.080,   # peor octubre desde 2021
    afcp_sep26_t=964_097, afcp_sep26_ia=0.045,                           # cortó 5 meses de baja interanual
    afcp_3t26_ia=-0.039,                                                 # jul −8,2%, ago −8,2%, sep +4,5% (call 3T26)
    afcp_ene_oct26_mt=8.1, afcp_ene_oct26_ia=-0.038,
    loma_share_2025=0.436,                                               # 20-F 2025 (estimación de la empresa)
    # INDEC ISAC (publicado 6-nov-2026)
    isac_sep26_ia=0.051, isac_sep26_mm_desest=0.078, isac_ene_sep26=0.013,
    # Índice Construya (despachos de insumos al sector privado; publicado nov-2026)
    construya_oct26_ia=-0.09, construya_oct26_mm_desest=-0.0353, construya_ene_oct26=-0.023,
    # Crédito hipotecario (BCRA, Informe Monetario Mensual / informes privados con datos del BCRA)
    hipotecarios_oct26_mm_real=0.038, hipotecarios_oct26_ia_real=0.286,
    licitaciones_fgs=[("7-sep-2026", 200_000), ("6-oct-2026", 200_000)],   # ARS M, plazos fijos UVA del FGS
    licitacion_spread_uva=0.0479,                                         # UVA + 4,79% a 5 años (6-oct)
    programa_hipotecas_ars_bn=2.0, programa_hipotecas_n=(17_000, 18_000),
    # Obra pública nacional
    presupuesto_2026_ird_real=0.107,       # Inversión Real Directa presupuestada 2026 vs 2025, real (ASAP)
    inversion_publica_2024_real=-0.751,    # 2024 vs 2023 (OPC, citado por prensa)
)

# Costo de la energía para un consumidor industrial (gas y electricidad). Lo que viene de los contextos de
# energía y de generación se IMPORTA de ahí en cada valuacion.py (deck de Brent, gas por escenario, factor del spot
# de la Res. 400/25); acá van solo los precios que paga la industria.
ENERGIA_INDUSTRIA = dict(
    guma_usd_mwh={"oct-2025": 68.0, "may-jul 2025": 90.0, "may-jul 2026": 166.0, "jun-2026": 189.0,
                  "jul-2026": 168.6, "oct-2026": 64.5},                 # CAMMESA (all-in Gran Usuario)
    guma_2027_proyeccion=(70.0, 80.0),                                   # Stoeppelwerth vía Shale24 (pronóstico)
    gnl_invierno_2026_usd_mmbtu=(23.0, 27.0),                            # vs ~12 en 2025 (Infobae, jul-2026)
    gas_local_industria_usd_mmbtu=(2.0, 4.0),                            # contratos firmes con productores
)
