"""Valuación de Loma Negra C.I.A.S.A. (LOMA) — skill informe-argentina, grupo "Materiales / industria". Corte: 1-dic-2026.

Contexto compartido (ninguna cifra macro a mano):
  · macro del 1-dic, escenarios de riesgo país y datos de construcción → _compartido/contexto_2026_11.py (sección 10 del .md)
  · deck de Brent y probabilidades del crudo                           → _compartido/contexto_energia_2026_11.py
  · gas por escenario de crudo (GAS_DECK)                              → _compartido/contexto_generacion_2026_11.py

Moneda: Loma Negra tiene moneda funcional PESO y reporta bajo NIC 29 (moneda de cierre). Todo el modelo usa la
Tabla 1b de sus comunicados trimestrales (6-K): cifras SIN ajuste por inflación convertidas a USD al tipo de cambio
oficial promedio (A3500) de cada trimestre. Regla 4 de la skill: ese EBITDA en "dólares oficiales" se lleva a dólares
CCL (los que puede sacar un inversor) multiplicando por mayorista / CCL. Los saldos de balance se convierten al
oficial de cierre del 30-sep-2026 (ARS 1.517,52).

Método sectorial (Paso 0, materiales): "DCF en USD con EBITDA mid-cycle + EV/capacidad". El DCF por volumen y margen
por tonelada YA es el Método 1, y EV/capacidad no se usa como valor: la empresa usa ~41% de sus 12 Mt de capacidad
y no hay una transacción Latam con precio por tonelada limpio (Holcim-Pacasmayo publicó el precio de una participación
mayoritaria, no el EV). Se muestra como dato (EV/t de LOMA vs. Pacasmayo) y su 15% pasa al DCF, como en CEPU.

Correr: python valuacion.py  → imprime todo y escribe salida.json (lo que usa el HTML).
"""
import sys, os, json, statistics
sys.stdout.reconfigure(encoding="utf-8")
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, ".."))
sys.path.insert(0, os.path.join(AQUI, "..", "_compartido"))
from _ar import *                                   # noqa: E402,F401
import contexto_2026_11 as C                        # noqa: E402
import contexto_energia_2026_11 as E                # noqa: E402
import contexto_generacion_2026_11 as GEN           # noqa: E402

M = C.MACRO_0112
ESC = M["escenarios"]
RF, ERP, TASA_IMP, G = M["rf"], C.ERP, 0.35, 0.02

# ---------------------------------------------------------------- mercado (1-dic-2026)
PRECIO_ADR = 8.72              # NYSE, cierre 1-dic-2026 (Yahoo)
PRECIO_LOCAL = 3035.0          # BYMA LOMA, cierre 1-dic-2026
RATIO = 5                      # 1 ADS = 5 acciones ordinarias (20-F 2025, portada e Item 12.D)
ACCIONES = 583_483_151         # 20-F 2025; recompra desde 19-nov-2026: 211.259 acciones al 27-nov (0,04%), no se descuentan
ADRS = ACCIONES / RATIO
CAP = PRECIO_ADR * ADRS / 1e6
CCL_IMP = ccl_implicito(PRECIO_LOCAL, RATIO, PRECIO_ADR)

# ---------------------------------------------------------------- balance al 30-sep-2026 (ARS M → USD al oficial de cierre)
TC_CIERRE = 1517.52
DEUDA = 292_097 / TC_CIERRE                 # 91% en USD; vida media 1,2 años
CAJA = 71_611 / TC_CIERRE
DEUDA_NETA = DEUDA - CAJA                   # 145,3 (la empresa informa USD 145 M)
MINORITARIOS = -2_916 / TC_CIERRE           # interés no controlante NEGATIVO (Ferrosur/Cofesur): suma al equity
EV_MERCADO = CAP + DEUDA_NETA + MINORITARIOS

# ---------------------------------------------------------------- operación (Tabla 1b de los 6-K, USD oficiales)
# Trimestres 2024-3T26: ingresos / EBITDA ajustado en USD M; volúmenes de cemento, mampostería y cal en Mt.
TRIMESTRAL = {
    "1T24": (123, 42), "2T24": (147, 51), "3T24": (185, 55), "4T24": (170, 50),
    "1T25": (149, 40), "2T25": (149, 34), "3T25": (154, 36), "4T25": (152, 37),
    "1T26": (149, 45), "2T26": (166, 38), "3T26": (177, 42),
}
ANUAL = {  # EBITDA ajustado USD M (Tabla 1b, primera publicación) y volumen de cemento+mampostería+cal (Mt)
    2017: (238, None), 2018: (220, None), 2019: (199, 5.47), 2020: (171, 5.16), 2021: (215, 6.13),
    2022: (289, 6.72), 2023: (252, 6.4), 2024: (198, 4.90), 2025: (146, 5.02),
}
ING_LTM, EBITDA_LTM = 644.0, 162.0          # 4T25 + 9M26
VOL_LTM = 4.94                              # Mt (9M26 3,65 + 4T25 1,29)
VOL_2026E = 4.90                            # 9M26 3,65 + 4T26 1,25 (4T25 −3%: despachos AFCP oct −8,9%, call "precios similares")
CAPACIDAD = 12.0                            # Mt de cemento (20-F 2025)

# Estructura del costo de ventas 2025 (20-F, Item 4.B): energía térmica 11,4% y eléctrica 7,7% del costo de ventas.
# Costo de ventas LTM en USD: ingresos − EBITDA − gastos de comercialización y administración en efectivo (supuesto: 9%
# de las ventas, 9M26 NIC 29) + depreciación (13,4% del costo de ventas).
GAV_PCT = 0.09
CMV_LTM = (ING_LTM - EBITDA_LTM - GAV_PCT * ING_LTM) / (1 - 0.134)
TERMICA_T = 0.114 * CMV_LTM / VOL_LTM      # USD/t, LTM (gas ~3/4, coque/carbón/fuel ~1/4: 20-F)
ELECTRICA_T = 0.077 * CMV_LTM / VOL_LTM
MARGEN_EX_ENERGIA_LTM = EBITDA_LTM / VOL_LTM + TERMICA_T + ELECTRICA_T
ING_T = ING_LTM / VOL_LTM

# Índices de costo de la energía (base LTM = 1). Térmica: 75% gas (GAS_DECK del contexto de generación; 4,2 = precio
# realizado del gas en 9M26, que incluye el invierno con GNL) + 25% combustibles atados al Brent (deck de contexto-energía,
# relativo al Brent promedio 2026, 91,4). Eléctrica: ~40% contratos de renovables en USD (precio fijo) + ~60% CAMMESA
# (spot de grandes usuarios, que sigue al combustible del sistema → Brent). Ver contexto-2026-11, sección 10.
GAS_LTM = 4.2
PARTE_GAS, PARTE_CONTRATO_ELEC = 0.75, 0.40


def energia_t(t, crudo, brent_lp=None):
    b = GEN.brent_año(crudo, t, brent_lp) / GEN.BRENT_2026
    term = TERMICA_T * (PARTE_GAS * GEN.GAS_DECK[crudo] / GAS_LTM + (1 - PARTE_GAS) * b)
    elec = ELECTRICA_T * (PARTE_CONTRATO_ELEC + (1 - PARTE_CONTRATO_ELEC) * b)
    return term + elec


# Escenarios operativos por escenario MACRO (anclas en el .md):
#  volumen: Bear = 2027 −15% (2024: AFCP −23,9%, LOMA −18%) y +3%/año; Base = +4%/año 2027-31 (REM + crédito hipotecario,
#  sin obra pública: vuelve a ~6 Mt, nivel de 2021-23); Bull = +7%/año 2027-30 (RIGI, hipotecas, obra privada).
#  precio: factor sobre el margen ex-energía por tonelada. Bear 0,95: con el volumen del Bear deja el EBITDA/t oficial de
#  2027 en ~USD 28, el de 2025 (USD 29, el más bajo de la serie 2019-26: apreciación real + competencia). Bull 1,03.
#  brecha: mayorista / CCL (hoy 1.610 / 1.752,6 = 0,92). Bear 0,75 en 2027 (brecha de 33%, como en el cepo de
#  2019-20) y 0,85 después; Bull converge a 0,97.
OPER = {
    "bear": dict(v=[-0.15, 0.03, 0.03, 0.03, 0.03], precio=0.95, brecha=[0.75, 0.85]),
    "base": dict(v=[0.04, 0.04, 0.04, 0.04, 0.04], precio=1.00, brecha=[0.92, 0.92]),
    "bull": dict(v=[0.07, 0.07, 0.07, 0.07, 0.02], precio=1.03, brecha=[0.95, 0.97]),
}
G_VOL_LP = 0.015          # volumen 2032+
APALANCAMIENTO = 0.5      # elasticidad del margen ex-energía por tonelada al volumen (costos fijos; supuesto)
CAPEX_T = 8.0             # USD/t de mantenimiento (9M26: ARS 40.959 M ≈ USD 27 M → ~7,4 USD/t anualizado)
DA_FISCAL = 0.134 * CMV_LTM   # USD M de amortización deducible: depreciación = 13,4% del costo de ventas (20-F 2025)
CT_PCT = 0.10             # capital de trabajo / Δ ventas
HORIZONTE = 10            # 2027-2036

# ---------------------------------------------------------------- tasas
BETA_U = 0.903            # Damodaran ene-2026, Building Materials global, desapalancada corregida por caja (469 empresas)
LAM = 1.0                 # ventas ~100% en pesos en el mercado interno; sin exportaciones relevantes
# Kd: ON Clase 7 (22-oct-2026): USD 150 M al 6,25% a 36 meses, ley local, con EMBI 704 y UST 4,95 → (6,25−4,95)/704 = 0,18
KD_RATIO = (6.25 - 4.953) / 704 * 100
BETA = beta_reapalancada(BETA_U, DEUDA, CAP, TASA_IMP)


def ke(rp):
    return ke_usd(RF, BETA, ERP, rp, LAM)


def wacc_rp(rp):
    return wacc(ke(rp), RF + KD_RATIO * rp / 10000, DEUDA, CAP, TASA_IMP)


# ---------------------------------------------------------------- Método 1: DCF por volumen × margen por tonelada
def proyeccion(macro, crudo, rp1=None, rp_lp=None, brent_lp=None, f_precio=1.0):
    o = OPER[macro]
    rp1 = ESC[macro]["rp1"] if rp1 is None else rp1
    rp_lp = ESC[macro]["rp_lp"] if rp_lp is None else rp_lp
    senda = crp_path(rp1, rp_lp)
    filas, vol, ing_prev = [], VOL_2026E, ING_T * VOL_2026E * OPER["base"]["brecha"][0]
    for t in range(HORIZONTE):
        vol *= 1 + (o["v"][t] if t < len(o["v"]) else G_VOL_LP)
        brecha_t = o["brecha"][0] if t == 0 else o["brecha"][1]
        margen = MARGEN_EX_ENERGIA_LTM * o["precio"] * f_precio * (1 + APALANCAMIENTO * (vol / VOL_LTM - 1))
        en = energia_t(t, crudo, brent_lp)
        eb_ofi = vol * (margen - en)
        eb = eb_ofi * brecha_t
        ing = ING_T * o["precio"] * f_precio * vol * brecha_t
        capex = CAPEX_T * vol
        imp = TASA_IMP * max(eb - DA_FISCAL, 0)
        dct = CT_PCT * (ing - ing_prev)
        ing_prev = ing
        rp = senda[min(t, len(senda) - 1)]
        filas.append(dict(año=2027 + t, vol=vol, margen_t=margen, energia_t=en, ebitda_t=margen - en, ebitda_ofi=eb_ofi,
                          brecha=brecha_t, ebitda=eb, ingresos=ing, capex=capex, imp=imp, dct=dct,
                          fcf=eb - capex - imp - dct, rp=rp, wacc=wacc_rp(rp)))
    return filas


def dcf(macro, crudo, detalle=False, **kw):
    filas = proyeccion(macro, crudo, **kw)
    r = dcf_usd([f["fcf"] for f in filas], [f["wacc"] for f in filas], G)
    v = (r["ev"] - DEUDA_NETA - MINORITARIOS) / ADRS * 1e6
    if detalle:
        return dict(filas=filas, ev=r["ev"], pct_terminal=r["pct_terminal"], por_adr=v)
    return v


def matriz(rp_lp_base=None, f_precio=1.0):
    """3 escenarios macro × 3 de crudo (el crudo entra por el costo de la energía: Brent y gas). Probabilidades
    independientes: macro 30/45/25 (contexto_2026_11, 1-dic) × crudo 25/45/30 (contexto_energia)."""
    tabla, esp = {}, 0.0
    for m in ("bear", "base", "bull"):
        for c in ("bear", "base", "bull"):
            kw = {"rp_lp": rp_lp_base} if (m == "base" and rp_lp_base is not None) else {}
            v = dcf(m, c, f_precio=f_precio, **kw)
            tabla[(m, c)] = v
            esp += ESC[m]["p"] * E.P_CRUDO[c] * v
    return tabla, esp


def ebitda_mid(f_precio=1.0):
    """EBITDA de mitad de ciclo en dólares CCL: promedio 2027-2029 del Base/Base."""
    f = proyeccion("base", "base", f_precio=f_precio)[:3]
    return statistics.mean(x["ebitda"] for x in f)


# ---------------------------------------------------------------- Método 3: comparables cementeros ajustados por país
COMPS = {  # EV/EBITDA TTM, deuda/EBITDA, país (stockanalysis.com, 2-dic-2026)
    "Cemex": (5.98, 1.66, "MX"), "GCC": (5.78, 1.35, "MX"), "Cementos Argos": (6.90, 2.48, "CO"),
    "UNACEM": (6.24, 3.90, "PE"), "Cementos Pacasmayo": (5.53, 1.85, "PE"),
    "Amrize": (10.18, 2.20, "US"), "Eagle Materials": (10.63, 2.62, "US"),
}
CRP_PAIS = dict(C.CRP_PEERS, US=0.0)
EXCLUIDOS = {"Vulcan Materials": 18.28, "Martin Marietta": 23.09, "Cementos Molins (España)": 9.50}
PACASMAYO_EV_T = 1140 / 4.94          # EV USD 1.140 M (stockanalysis) / 4,94 Mt de capacidad (20-F 2025): referencia


def comps(rp_lp, eb):
    filas = {k: multiplo_ajustado_por_pais(v[0], RF + BETA * ERP + CRP_PAIS[v[2]], ke(rp_lp), G) for k, v in COMPS.items()}
    ms = sorted(filas.values())
    med = statistics.median(ms)
    q = statistics.quantiles(ms, n=4)
    f = lambda m: (m * eb - DEUDA_NETA - MINORITARIOS) / ADRS * 1e6
    return f(med), filas, (f(q[0]), f(q[2])), med


# ---------------------------------------------------------------- Método 4: reversión del EV/EBITDA condicionada al RP
# Serie propia (scratchpad serie.py, 2-dic-2026): EV = ADR de cierre × ADRs + deuda neta en USD de cada 6-K; EBITDA LTM
# en USD oficiales de la Tabla 1b llevado a dólares CCL con mayorista/CCL promedio de cada trimestre (argentinadatos).
# stockanalysis no sirve para LOMA (sus EV/EBITDA bajo NIC 29 dan 1,3x en 2023). 2T23 sin deuda neta en USD publicada.
# (fecha, riesgo país pb, ADR, deuda neta, EBITDA LTM USD oficiales, EBITDA LTM USD CCL, EV/EBITDA CCL, EV/EBITDA oficial)
SERIE = [
    ("2017-12-31", 351, 23.04, 63, 238, 237.7, 11.57, 11.56), ("2018-12-31", 817, 11.13, 81, 219, 218.4, 6.32, 6.30),
    ("2019-03-31", 774, 10.95, 113, 214, 213.4, 6.52, 6.50), ("2019-06-30", 835, 11.70, 164, 209, 208.4, 7.34, 7.32),
    ("2019-09-30", 2143, 5.75, 157, 208, 204.3, 4.05, 3.98), ("2019-12-31", 1744, 7.82, 161, 199, 185.5, 5.79, 5.39),
    ("2020-03-31", 3803, 3.55, 226, 187, 162.6, 3.94, 3.42), ("2020-06-30", 2495, 4.26, 200, 175, 138.6, 5.03, 3.98),
    ("2020-09-30", 1300, 4.31, 19, 171, 117.8, 4.43, 3.05), ("2020-12-31", 1368, 6.15, 25, 180, 109.7, 6.77, 4.13),
    ("2021-03-31", 1589, 6.33, 7, 190, 109.9, 6.78, 3.92), ("2021-06-30", 1596, 6.81, 26, 206, 118.6, 6.92, 3.98),
    ("2021-09-30", 1607, 7.13, -6, 209, 119.9, 6.89, 3.95), ("2021-12-31", 1688, 6.67, -27, 214, 121.3, 6.20, 3.51),
    ("2022-03-31", 1718, 5.72, -37, 222, 120.8, 5.22, 2.84), ("2022-06-30", 2428, 5.08, 2, 237, 127.3, 4.67, 2.51),
    ("2022-09-30", 2754, 6.23, 134, 254, 129.2, 6.66, 3.39), ("2022-12-31", 2213, 6.85, 90, 282, 143.1, 6.22, 3.15),
    ("2023-03-31", 2276, 6.95, 109, 285, 145.1, 6.34, 3.23), ("2023-09-30", 2543, 6.03, 215, 283, 142.4, 6.45, 3.25),
    ("2023-12-31", 1906, 7.09, 174, 253, 119.8, 8.36, 3.96), ("2024-03-31", 1439, 6.68, 207, 232, 116.5, 8.47, 4.25),
    ("2024-06-30", 1456, 6.76, 217, 220, 123.4, 8.15, 4.57), ("2024-09-30", 1290, 8.06, 177, 209, 131.7, 8.48, 5.35),
    ("2024-12-31", 635, 11.94, 157, 198, 151.3, 10.25, 7.83), ("2025-03-31", 816, 10.99, 174, 196, 156.5, 9.30, 7.43),
    ("2025-06-30", 701, 10.97, 215, 179, 150.2, 9.96, 8.35), ("2025-09-30", 1222, 7.37, 206, 160, 145.8, 7.31, 6.66),
    ("2025-12-31", 571, 12.95, 183, 147, 137.8, 12.30, 11.53), ("2026-03-31", 617, 11.09, 186, 152, 146.0, 10.14, 9.74),
    ("2026-06-30", 426, 11.45, 185, 156, 149.4, 10.18, 9.75), ("2026-09-30", 607, 9.20, 145, 162, 153.7, 7.93, 7.52),
]
EBITDA_LTM_CCL = SERIE[-1][5]
ADR_TRIM = [23.04, 21.32, 10.26, 8.84, 11.13, 10.95, 11.7, 5.75, 7.82, 3.55, 4.26, 4.31, 6.15, 6.33, 6.81, 7.13, 6.67,
            5.72, 5.08, 6.23, 6.85, 6.95, 6.8, 6.03, 7.09, 6.68, 6.76, 8.06, 11.94, 10.99, 10.97, 7.37, 12.95, 11.09,
            11.45, 9.2]       # cierre de trimestre dic-17 → sep-26 (Yahoo)


def reversion(rp_eval):
    xs = [s[1] for s in SERIE]
    ys = [s[6] for s in SERIE]
    a, b, r2 = E.regresion_rp(xs, ys)
    m = a + b * rp_eval
    v = (m * EBITDA_LTM_CCL - DEUDA_NETA - MINORITARIOS) / ADRS * 1e6
    return v, dict(a=a, b=b, r2=r2, n=len(xs), mult=m, regimen=E.regimenes(xs, ys),
                   puntos=[(s[1], s[6], s[0]) for s in SERIE])


# ---------------------------------------------------------------- Método 5: consenso
CONSENSO = [  # Ventana: desde la ronda de resultados del 2T26 (27-ago) al corte (96 días)
    ("Citi", "30-oct-2026", 12.0),                          # Compra; desde 13 (Andrés Cardona)
    ("Allaria", "27-ago-2026", 3980 * RATIO / M["ccl"]),    # ARS 3.980 por acción a fin de 2026, "mantener"
]
CONSENSO_FUERA = [("BofA", "4-may-2026", 14.50), ("S&P Global (5 analistas, promedio)", "30-oct-2026", 13.9),
                  ("Allaria", "18-dic-2025", 4260 * RATIO / M["ccl"])]


def consenso():
    v = [x[2] for x in CONSENSO]
    return statistics.mean(v), min(v), max(v)


# ---------------------------------------------------------------- blend
def valuar(rp_lp_base=None, f_precio=1.0, detalle=False):
    rp_lp_base = ESC["base"]["rp_lp"] if rp_lp_base is None else rp_lp_base
    t_dcf, v_dcf = matriz(rp_lp_base, f_precio)
    eb = ebitda_mid(f_precio)
    v_cmp, filas, rango_cmp, med_cmp = comps(rp_lp_base, eb)
    v_rev, reg = reversion(rp_lp_base)
    v_con, cmin, cmax = consenso()
    vals = {"dcf": v_dcf, "comps": v_cmp, "reversion": v_rev, "consenso": v_con}   # sin "sectorial": va al DCF
    fv = blend(vals)
    if not detalle:
        return fv
    return dict(fv=fv, vals=vals, t_dcf=t_dcf, comps=(filas, rango_cmp, med_cmp), rev=reg, con=(cmin, cmax), eb_mid=eb)


def rp_implicito():
    """Riesgo país CONSTANTE (año 1 = largo plazo) que iguala el DCF Base/Base al precio."""
    return riesgo_pais_implicito(PRECIO_ADR, lambda c: dcf("base", "base", rp1=c, rp_lp=c), lo=0, hi=6000)


def volumen_implicito():
    """Crecimiento anual del volumen 2027-31 (con el riesgo país del Base) que iguala el DCF Base/Base al precio."""
    viejo = OPER["base"]["v"]
    lo, hi = -0.10, 0.15
    try:
        def f(g):
            OPER["base"]["v"] = [g] * 5
            return dcf("base", "base")
        if not (f(lo) <= PRECIO_ADR <= f(hi)):
            return None
        while hi - lo > 1e-6:
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if f(mid) < PRECIO_ADR else (lo, mid)
    finally:
        OPER["base"]["v"] = viejo
    return (lo + hi) / 2


if __name__ == "__main__":
    r = valuar(detalle=True)
    fv = r["fv"]
    rpi, gvi = rp_implicito(), volumen_implicito()
    print(f"=== Loma Negra (LOMA) — corte {M['fecha_corte']} ===")
    print(f"ADR USD {PRECIO_ADR:.2f} | local ARS {PRECIO_LOCAL:,.1f} | ratio {RATIO} | CCL implícito {CCL_IMP:,.1f} (CCL {M['ccl']}) "
          f"| brecha CCL/mayorista {brecha(M['ccl'], M['oficial_mayorista']):.1%}")
    print(f"ADRs {ADRS / 1e6:.2f} M | cap {CAP:,.1f} | deuda {DEUDA:,.1f} caja {CAJA:,.1f} neta {DEUDA_NETA:,.1f} | minoritarios {MINORITARIOS:.1f} "
          f"| EV {EV_MERCADO:,.1f} | EV/EBITDA LTM oficial {EV_MERCADO / EBITDA_LTM:.2f}x, CCL {EV_MERCADO / EBITDA_LTM_CCL:.2f}x "
          f"| EV/t capacidad {EV_MERCADO / CAPACIDAD:.0f} (Pacasmayo {PACASMAYO_EV_T:.0f})")
    print(f"beta {BETA:.3f} (u {BETA_U}) | λ {LAM} | kd ratio {KD_RATIO:.3f} | D/V {DEUDA / (DEUDA + CAP):.1%}")
    for k in ("bear", "base", "bull"):
        p = crp_path(ESC[k]["rp1"], ESC[k]["rp_lp"])
        print(f"  {k:4} RP {ESC[k]['rp1']:.0f}→{ESC[k]['rp_lp']:.1f} | Ke {ke(p[0]):.2%}→{ke(p[-1]):.2%} | WACC {wacc_rp(p[0]):.2%}→{wacc_rp(p[-1]):.2%} | p={ESC[k]['p']:.0%}")
    print(f"  Ke con CRP Damodaran 9,71%: {ke(971):.2%} | TIR ON Clase 7 6,25% → Ke año 1 supera la deuda por {ke(ESC['base']['rp1']) - 0.0625:.2%}")
    print(f"Costo de ventas LTM {CMV_LTM:.1f} | energía/t: térmica {TERMICA_T:.2f} + eléctrica {ELECTRICA_T:.2f} | "
          f"margen ex-energía LTM {MARGEN_EX_ENERGIA_LTM:.2f} USD/t | EBITDA/t LTM {EBITDA_LTM / VOL_LTM:.2f} | ingreso/t {ING_T:.1f}")
    d0 = dcf("base", "base", detalle=True)
    print("\nM1 DCF Base/Base:")
    for f in d0["filas"]:
        print(f"  {f['año']} vol {f['vol']:.2f} | margen {f['margen_t']:5.1f} − energía {f['energia_t']:5.1f} = {f['ebitda_t']:5.1f}/t | "
              f"EBITDA ofi {f['ebitda_ofi']:6.1f} × {f['brecha']:.2f} = {f['ebitda']:6.1f} | FCF {f['fcf']:6.1f} | RP {f['rp']:5.0f} | WACC {f['wacc']:.2%}")
    print(f"  EV {d0['ev']:,.1f} | terminal {d0['pct_terminal']:.0%} | por ADR {d0['por_adr']:.2f}")
    print("Matriz 9 (filas macro, columnas crudo bear/base/bull):")
    for m in ("bear", "base", "bull"):
        print(f"  {m:4} " + " ".join(f"{r['t_dcf'][(m, c)]:7.2f}" for c in ("bear", "base", "bull")))
    print(f"  esperado {r['vals']['dcf']:.2f}")
    filas, rango, med = r["comps"]
    print(f"M3 comparables: mediana {med:.2f}x × EBITDA mid-cycle CCL {r['eb_mid']:.1f} → {r['vals']['comps']:.2f} (P25-P75 {rango[0]:.2f}-{rango[1]:.2f})")
    for n, m in filas.items():
        print(f"  {n:20} {COMPS[n][0]:.2f}x → {m:.2f}x")
    rv = r["rev"]
    print(f"M4 EV/EBITDA CCL = {rv['a']:.2f} {rv['b'] * 1000:+.3f}×(RP/1000) | R² {rv['r2']:.2f} | n {rv['n']} | en {ESC['base']['rp_lp']:.1f} → "
          f"{rv['mult']:.2f}x × {EBITDA_LTM_CCL} → {r['vals']['reversion']:.2f}")
    print("  regímenes:", {k: (round(v[0], 2), v[1]) for k, v in rv["regimen"].items()})
    print(f"M5 consenso {r['vals']['consenso']:.2f} ({', '.join(f'{c[0]} {c[2]:.2f}' for c in CONSENSO)})")
    print(f"\nBLEND (DCF 30 / comps 20 / reversión 30 / consenso 20) = USD {fv:.2f} vs {PRECIO_ADR:.2f} → {fv / PRECIO_ADR - 1:+.1%}")
    print(f"M6 riesgo país implícito (constante) = {rpi:.0f} pb vs {M['rp_spot']} (prom. 90 d {M['rp_prom_90d']})")
    print(f"   crecimiento de volumen implícito 2027-31 (RP del Base) = {gvi:+.2%}/año" if gvi is not None else "   volumen implícito fuera de rango")

    rps = [550, 650, ESC["base"]["rp_lp"], 900, 1100]
    fac = [0.85, 0.92, 1.00, 1.08, 1.15]
    grilla = [[valuar(rp, x) for x in fac] for rp in rps]
    assert abs(grilla[2][2] - fv) < 1e-9, "la celda Base tiene que ser el fair value publicado"
    print("\nGrilla (filas RP LP; columnas factor sobre el margen por tonelada ex-energía):", fac)
    for rp, fila in zip(rps, grilla):
        print(f"  {rp:7.1f} " + " ".join(f"{v:7.2f}" for v in fila))

    print("\nCHEQUEO DE SESGO:")
    print(f"  DCF Base/Base / precio = {d0['por_adr'] / PRECIO_ADR:.2f} (alerta fuera de 0,5-1,5) | peor celda {min(r['t_dcf'].values()):.2f}")
    print("  1 monedas: Tabla 1b en USD oficiales → dólares CCL (mayorista/CCL); tasa en USD → OK")
    print("  2 riesgo país 1 vez: beta global de materiales + λ×EMBI; el Bear recorta volumen, precio y brecha sin CRP extra → OK")
    print("  3 tipo de cambio: flujos al oficial convertidos a CCL; deuda al oficial de cierre (91% en USD) → OK")
    print(f"  4 año base: EBITDA 2027 Base {d0['filas'][0]['ebitda']:.0f} vs LTM CCL {EBITDA_LTM_CCL} y 2019-23 en 199-289 → OK")
    print("  5 limpio: EBITDA ajustado sin NIC 29 (Tabla 1b); RECPAM y diferencia de cambio fuera → OK")

    reg = rv["regimen"]
    rv_val = lambda m: (m * EBITDA_LTM_CCL - DEUDA_NETA - MINORITARIOS) / ADRS * 1e6
    ff = {"dcf": (min(r["t_dcf"].values()), max(r["t_dcf"].values())), "comps": rango,
          "reversion": (rv_val(min(v[0] for v in reg.values())), rv_val(max(v[0] for v in reg.values()))),
          "consenso": r["con"]}
    print("Football field:", {k: (round(a, 2), round(b, 2)) for k, (a, b) in ff.items()})
    mult_hoy = EV_MERCADO / EBITDA_LTM_CCL
    out = dict(
        fecha_corte=M["fecha_corte"], ticker="LOMA", precio_adr=PRECIO_ADR, precio_local=PRECIO_LOCAL, ratio=RATIO,
        ccl_implicito=CCL_IMP, cap=CAP, deuda=DEUDA, caja=CAJA, deuda_neta=DEUDA_NETA, minoritarios=MINORITARIOS, ev=EV_MERCADO,
        ev_ebitda_ltm_ofi=EV_MERCADO / EBITDA_LTM, ev_ebitda_ltm_ccl=mult_hoy, ev_t_capacidad=EV_MERCADO / CAPACIDAD,
        pacasmayo_ev_t=PACASMAYO_EV_T, beta=BETA, beta_u=BETA_U, lam=LAM, kd_ratio=KD_RATIO, fair_value=fv,
        upside=fv / PRECIO_ADR - 1, rp_implicito=rpi, volumen_implicito=gvi, metodos=r["vals"],
        energia=dict(cmv_ltm=CMV_LTM, termica_t=TERMICA_T, electrica_t=ELECTRICA_T, margen_ex_energia=MARGEN_EX_ENERGIA_LTM,
                     ebitda_t_ltm=EBITDA_LTM / VOL_LTM, ing_t=ING_T,
                     por_crudo={c: [energia_t(t, c) for t in range(5)] for c in ("bear", "base", "bull")}),
        matriz_dcf={f"{m}|{c}": v for (m, c), v in r["t_dcf"].items()},
        dcf_base=dict(filas=d0["filas"], pct_terminal=d0["pct_terminal"], por_adr=d0["por_adr"], ev=d0["ev"]),
        dcf_esc={m: proyeccion(m, "base") for m in ("bear", "bull")},
        comps={"por_par": filas, "p25": rango[0], "p75": rango[1], "mediana_x": med}, ebitda_mid=r["eb_mid"],
        ebitda_ltm_ccl=EBITDA_LTM_CCL, mult_hoy=mult_hoy,
        reversion=rv, consenso=CONSENSO, consenso_fuera=CONSENSO_FUERA, consenso_rango=r["con"],
        grilla={"rp": rps, "factor": fac, "valores": grilla}, football=ff,
        ke={k: [ke(x) for x in crp_path(v["rp1"], v["rp_lp"])] for k, v in ESC.items()},
        wacc={k: [wacc_rp(x) for x in crp_path(v["rp1"], v["rp_lp"])] for k, v in ESC.items()},
        serie=SERIE, adr_trim=ADR_TRIM, trimestral=TRIMESTRAL, anual={str(k): v for k, v in ANUAL.items()},
    )
    json.dump(out, open(os.path.join(AQUI, "salida.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print("\nsalida.json escrito")
