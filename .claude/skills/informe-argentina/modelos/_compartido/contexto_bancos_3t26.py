"""Contexto de bancos al 3T26 — corte viernes 27-nov-2026 (fechas y fuentes en contexto-2026-11.md, sección 8).

Búsqueda única para SUPV (y para actualizar GGAL/BMA al 3T26 cuando toque). NO duplica nada:
  - macro y escenarios al 27-nov  → contexto_generacion_2026_11 (la misma búsqueda que usaron PAM y CEPU),
  - beta de bancos, comparables Latam (23-nov), CRP de los pares y la serie trimestral → contexto_2026_11.
Lo nuevo acá: los tres bancos al 3T26 con los MISMOS conceptos (BANCOS) y la tabla comparativa
GGAL / BMA / SUPV (`comparacion()`), que se escribe en comparacion-bancos.json y la lee el informe.

Correr `python contexto_bancos_3t26.py` imprime la tabla y escribe comparacion-bancos.json.
"""
import json, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
sys.path.insert(0, os.path.join(AQUI, ".."))
import contexto_2026_11 as B                 # noqa: E402  bancos (corte 20-nov)
import contexto_generacion_2026_11 as GEN    # noqa: E402  macro al 27-nov

FECHA_CORTE = GEN.FECHA_CORTE                # "2026-11-27"

# ------------------------------------------------------------- macro al 27-nov (de la búsqueda de generación)
RP_SPOT = GEN.RP_SPOT                        # 960 pb
RP_PROM_90D = GEN.RP_PROM_90D                # 694 pb
RP_MAX_NOV = GEN.RP_MAX_NOV                  # 1.094 pb el 24-nov
RP_NORMALIZACION = GEN.RP_NORMALIZACION      # 550 pb
CCL = GEN.CCL                                # 1.751,3
OFICIAL_MAYORISTA = GEN.OFICIAL_MAYORISTA    # 1.601,5
RF = GEN.RF                                  # 4,94%
ERP = GEN.ERP
CRP_DAMODARAN_AR = GEN.CRP_DAMODARAN_AR
ESCENARIOS = GEN.ESCENARIOS                  # bear 1500→1000 (30%), base 960→755 (45%), bull 960→500 (25%)

# ------------------------------------------------------------- bancos (de contexto_2026_11)
BETA_BANCOS = B.BETA_BANCOS
INFL_USA = B.INFL_USA
CRP_PEERS = B.CRP_PEERS
PEERS = B.PEERS
serie = B.serie

# Balances del 3T26 en pesos de sep-2026; el precio es de fines de nov → se llevan a pesos de oct-2026 con el IPC
# de octubre (2,2%, INDEC; el de noviembre sale a mediados de diciembre). Mismo criterio que GGAL/BMA (jun→oct).
REEXP_SEP_OCT26 = 1.022
IMPUESTO = 0.35

# ------------------------------------------------------------- los tres bancos al 3T26, mismos conceptos
# Montos en ARS de sep-2026. Fuentes: GGAL 6-K 24-nov-2026 (Financial Report 3Q26); BMA 6-K 25/27-nov-2026
# (3Q26 report); SUPV comunicado 16-nov-2026 (PR Newswire) + 6-K de estados contables 30-nov-2026.
BANCOS = {
    "GGAL": dict(
        nombre="Grupo Financiero Galicia", precio_adr=28.08, precio_local=4982.5, ratio=10, acciones=1606.3e6,
        patrimonio=9_832_161e6, ganancia_3t=229_002e6, roe_3t=0.093, roe_9m=0.080,
        prestamos_netos=25_095_545e6 - 1_883_125e6,
        personales_tarjetas=2_233_955e6 + 4_774_424e6, prestamos_privados=23_952_567e6,
        npl=0.097, cobertura=0.964, costo_riesgo=0.096, capital=0.235, capital_txt="capital total (Galicia + Naranja X)",
        eficiencia=0.394,
    ),
    "BMA": dict(
        nombre="Banco Macro", precio_adr=52.38, precio_local=9225.0, ratio=10, acciones=639.413e6,
        patrimonio=6_731_977e6, ganancia_3t=77_980e6, roe_3t=0.046, roe_9m=0.093,
        prestamos_netos=11_969e9,
        personales_tarjetas=(2978 + 2036) * 1e9, prestamos_privados=(1536 + 1617 + 1131 + 298 + 2978 + 2036 + 10 + 2940) * 1e9,
        npl=0.064, cobertura=1.043, costo_riesgo=0.069, capital=0.342, capital_txt="capital total = Tier 1",
        eficiencia=0.401,
    ),
    "SUPV": dict(
        nombre="Grupo Supervielle", precio_adr=5.02, precio_local=1771.0, ratio=5, acciones=437.731165e6,
        patrimonio=1_250_506_740e3, ganancia_3t=6_826_572e3, roe_3t=0.022, roe_9m=0.001,
        prestamos_netos=4_394_364_993e3,
        personales_tarjetas=484_747_293e3 + 364_684_176e3, prestamos_privados=3_815_406_025e3,
        npl=0.054, cobertura=0.928, costo_riesgo=0.046, capital=0.135, capital_txt="CET1",
        eficiencia=0.613,
    ),
}
ORDEN = ("GGAL", "BMA", "SUPV")

# Consenso SUPV (USD por ADR), ventana de 90 días 29-ago → 27-nov-2026. Fuentes en el .md (sección 8).
CONSENSO = dict(B.CONSENSO)
CONSENSO["SUPV"] = [
    ("Morgan Stanley", "12/13-oct-2026", 12.50),
    ("UBS", "12/13-oct-2026", 8.50),            # desde 11,50; neutral
    ("BofA", "16-nov-2026", 8.10),              # desde 10,00; neutral
    ("Itaú BBA", "17-nov-2026", 15.00),         # outperform, tras el 3T26
]


def ccl_implicito(t):
    b = BANCOS[t]
    return b["precio_local"] * b["ratio"] / b["precio_adr"]


def fila(t):
    """Los mismos números para los tres: valuación, rentabilidad, mora, capital y sensibilidad a la mora."""
    b = BANCOS[t]
    cap_ars = b["precio_local"] * b["acciones"]
    pn_oct = b["patrimonio"] * REEXP_SEP_OCT26
    apal = b["prestamos_netos"] / b["patrimonio"]
    return dict(
        ticker=t, nombre=b["nombre"], precio_adr=b["precio_adr"], ccl_implicito=ccl_implicito(t),
        cap_usd_m=cap_ars / ccl_implicito(t) / 1e6,
        pbv=cap_ars / pn_oct,
        pe_3t=cap_ars / (b["ganancia_3t"] * 4 * REEXP_SEP_OCT26),
        roe_3t=b["roe_3t"], roe_9m=b["roe_9m"],
        npl=b["npl"], cobertura=b["cobertura"], costo_riesgo=b["costo_riesgo"],
        capital=b["capital"], capital_txt=b["capital_txt"], eficiencia=b["eficiencia"],
        prestamos_pn=apal,
        consumo=b["personales_tarjetas"] / b["prestamos_privados"],
        # +100 pb de costo de riesgo sobre toda la cartera, después de impuestos, en puntos de ROE
        roe_por_100pb_mora=apal * 0.01 * (1 - IMPUESTO),
    )


def comparacion():
    return [fila(t) for t in ORDEN]


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    filas = comparacion()
    print(f"=== bancos al 3T26 — precios {FECHA_CORTE} ===")
    claves = [("precio_adr", "{:.2f}"), ("ccl_implicito", "{:,.0f}"), ("cap_usd_m", "{:,.0f}"), ("pbv", "{:.2f}x"),
              ("pe_3t", "{:.1f}x"), ("roe_3t", "{:.1%}"), ("roe_9m", "{:.1%}"), ("npl", "{:.1%}"),
              ("cobertura", "{:.0%}"), ("costo_riesgo", "{:.1%}"), ("capital", "{:.1%}"), ("eficiencia", "{:.1%}"),
              ("prestamos_pn", "{:.2f}x"), ("consumo", "{:.1%}"), ("roe_por_100pb_mora", "{:.2%}")]
    print(f"{'':20}" + "".join(f"{f['ticker']:>10}" for f in filas))
    for k, fmt in claves:
        print(f"{k:20}" + "".join(f"{fmt.format(f[k]):>10}" for f in filas))
    json.dump(dict(fecha_corte=FECHA_CORTE, filas=filas), open(os.path.join(AQUI, "comparacion-bancos.json"), "w",
              encoding="utf-8"), indent=1, ensure_ascii=False)
    print("comparacion-bancos.json escrito")
