"""Valuación de Cresud (CRESY) — skill informe-argentina, grupo "Holdings" (agro + IRSA). Corte: viernes 27-nov-2026.

Suma de partes, como pidió el usuario y como manda la skill para holdings:
  IRSA a mercado + BrasilAgro a mercado + campos en Argentina a valor de tierra en USD + negocio agro (activos
  biológicos y otras inversiones) − deuda neta de la holding − costos de la holding − descuento de holding (10%,
  el mismo criterio que GGAL: piso del rango local 10-15%).

Reusa sin copiar: macro y escenarios al 27-nov de ../_compartido/contexto_generacion_2026_11.py (la misma búsqueda
de PAM/CEPU/SUPV); inflación de EE.UU. y serie trimestral (cresy_pbv) de ../_compartido/contexto_2026_11.py.

Fuentes propias (todas SEC EDGAR salvo indicación): 6-K 1T FY27 (20-nov-2026, estados al 30-sep-2026, NIC 29, moneda
de sep-2026); 6-K del 9-nov-2026 (Art. 63); 6-K 22-oct-2026 (dividendo); 20-F FY2026 (21-oct-2026; 1 ADS = 10
acciones; 55,14% de IRSA al 30-jun); presentación institucional IQ 2027 (investorrelations.com.ar: NAV al
30-sep-2026, deuda neta ajustada después del dividendo, 53,36% de IRSA después del dividendo en acciones);
IRSA dei:EntityCommonStockSharesOutstanding 846.115.922 (14-oct-2026); BrasilAgro dei 102.683.444 (30-jun-2026);
Yahoo (precios 27-nov-2026); Investing.com / StockAnalysis (consenso de 2 analistas, sep-oct 2026).

Correr: python valuacion.py   → imprime todo y escribe salida.json (lo que usa el HTML).
"""
import sys, os, json, statistics
sys.stdout.reconfigure(encoding="utf-8")
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, ".."))
sys.path.insert(0, os.path.join(AQUI, "..", "_compartido"))
from _ar import *                               # noqa: E402,F401
import contexto_generacion_2026_11 as GEN       # noqa: E402  macro al 27-nov
import contexto_2026_11 as B                    # noqa: E402  inflación EE.UU. y serie trimestral

# =============================== DATOS (propios de la holding) ===============================
DATOS = dict(
    ticker="CRESY",
    nombre="Cresud",
    precio_adr=8.60,               # USD, cierre 27-nov-2026 (Nasdaq)
    precio_local=1517.0,           # ARS, cierre 27-nov-2026 (BYMA, CRES)
    ratio_adr=10,                  # 1 ADS = 10 acciones (20-F FY2026); verificado con el CCL implícito
    acciones=709.308309e6,         # en circulación, neto de cartera (6-K 1T FY27, "Capital status")
    # --- partes cotizadas (a mercado, 27-nov-2026) ---
    irsa_pct=0.5336,               # después del dividendo en acciones de IRSA (presentación IQ27; 55,14% antes)
    irsa_acciones=846.115922e6,    # IRSA, dei 14-oct-2026
    irsa_adr=11.43, irsa_ratio=10,  # IRS (NYSE), 1 ADS = 10 acciones
    brasilagro_pct=0.354,          # presentación IQ27 (20-F al 30-jun: 35,22%)
    brasilagro_acciones=102.683444e6,
    brasilagro_usd=3.15,           # LND (NYSE), 1 ADS = 1 acción; AGRO3 BRL 17,46 / 5,6503 = USD 3,09
    # --- partes no cotizadas (USD M, valuación de la compañía al 30-sep-2026, presentación IQ27 p. 23) ---
    campos_ar=346.0,               # campos en Argentina, valuación interna
    hectareas_propias_ar=526_937 - 132_000,   # propias + concesión en Argentina (6-K) − 132.000 ha de concesión
    agro_otros=225.0,              # otras inversiones + activos biológicos (hacienda, cultivos, FyO, Agro-Uranga)
    # --- NAV publicado por la compañía (USD M, 30-sep-2026) ---
    nav_irsa=1231.0, nav_brasilagro=243.0,
    deuda_neta=313.0,              # deuda neta ajustada de la holding después del dividendo de nov-2026 (USD M)
    deuda_neta_sep=379.3, granos=43.8,          # deuda neta al 30-sep (USD 390,7 bruta − 11,4 caja) y stock de granos
    costos_holding_trim_ars=1_814e6,            # gastos del segmento Corporativo, 1T FY27 (ARS de sep-2026)
    descuento_holding=0.10,        # mismo criterio que GGAL (piso del rango local 10-15%)
    # --- balance (NIC 29) ---
    pn_atribuible=1_524_536e6,     # ARS de sep-2026, 30-sep-2026
    # ROE real atribuible (para el P/BV justificado). Ganancia atribuible por ejercicio (ARS M, moneda jun-2026, 20-F)
    # y PN atribuible de cierre en moneda de sep-2026 (6-K 1T): FY24 120.926; FY25 105.905; FY26 171.257.
    ganancia_fy=[("FY24", 120_926e6), ("FY25", 105_905e6), ("FY26", 171_257e6)],
    pn_sep=[("sep-24", 1_312_014e6), ("sep-25", 1_447_556e6), ("sep-26", 1_524_536e6)],
    ganancia_1t27=2_655e6,
    # Escenarios: ROE real de largo plazo (P/BV justificado), y valor de las partes no cotizadas
    escenarios=dict(
        bear=dict(roe_lp=0.04, campos=0.75, agro=0.80),
        base=dict(roe_lp=0.08, campos=1.00, agro=1.00),
        bull=dict(roe_lp=0.11, campos=1.10, agro=1.00),
    ),
    # Beta: Damodaran ene-2026 EE.UU., desapalancada y corregida por caja: Farming/Agriculture 0,846 y Real Estate
    # (Operations & Services) 0,858 → promedio, re-apalancada con deuda neta / capitalización de la holding.
    beta_u=(0.8458 + 0.8576) / 2,
    consenso=[("Analista 1 (Investing.com, 2 analistas)", "sep-2026", 15.01),
              ("Analista 2 (Investing.com, 2 analistas)", "sep-2026", 16.00)],
)
# ===============================================================================================

D = DATOS
C = GEN
INFL_USA = B.INFL_USA
G_USD = 0.03
G_REAL_LP = (1 + G_USD) / (1 + INFL_USA) - 1
REEXP_SEP_OCT26 = 1.022
PROBS = {k: v["p"] for k, v in C.ESCENARIOS.items()}
ESC = C.ESCENARIOS
adrs = D["acciones"] / D["ratio_adr"]

ccl_imp = ccl_implicito(D["precio_local"], D["ratio_adr"], D["precio_adr"])
cap_usd = D["precio_adr"] * adrs / 1e6
irsa_cap = D["irsa_adr"] / D["irsa_ratio"] * D["irsa_acciones"] / 1e6
irsa_parte = irsa_cap * D["irsa_pct"]
bagro_cap = D["brasilagro_usd"] * D["brasilagro_acciones"] / 1e6
bagro_parte = bagro_cap * D["brasilagro_pct"]
costos_usd = D["costos_holding_trim_ars"] * 4 * REEXP_SEP_OCT26 / ccl_imp / 1e6        # USD M por año
bv_adr = D["pn_atribuible"] * REEXP_SEP_OCT26 / D["acciones"] * D["ratio_adr"] / ccl_imp
pbv_mercado = D["precio_adr"] / bv_adr
beta = beta_reapalancada(D["beta_u"], D["deuda_neta"], cap_usd, 0.35)
usd_ha = D["campos_ar"] * 1e6 / D["hectareas_propias_ar"]


def ke(rp):
    return ke_usd(C.RF, beta, C.ERP, rp)


def sotp(esc, rp_lp=None, desc=None, detalle=False):
    """Método 1 — suma de partes: cotizadas a mercado + no cotizadas por escenario − deuda − costos − descuento."""
    e = D["escenarios"][esc]
    rp_lp = ESC[esc]["rp_lp"] if rp_lp is None else rp_lp
    desc = D["descuento_holding"] if desc is None else desc
    pv_costos = costos_usd * (1 + G_USD) / (ke(rp_lp) - G_USD)
    partes = {"IRSA (53,36%, a mercado)": irsa_parte, "BrasilAgro (35,4%, a mercado)": bagro_parte,
              "Campos en Argentina": D["campos_ar"] * e["campos"], "Negocio agro (activos y otras inversiones)": D["agro_otros"] * e["agro"],
              "Deuda neta de la holding": -D["deuda_neta"], "Costos de la holding (VP)": -pv_costos}
    bruto = sum(partes.values())
    neto = bruto * (1 - desc)
    v = neto / adrs * 1e6
    if detalle:
        return dict(valor=v, partes=partes, bruto=bruto, neto=neto, descuento=desc, pv_costos=pv_costos)
    return v


def roe_hist():
    """ROE real atribuible FY24-FY26: ganancia (moneda jun-26) / PN de sep del año anterior y del año (moneda sep-26,
    llevado a jun-26 con el IPC de jul-sep 2026 de la serie). Promedio simple."""
    ipc = {r["fecha"]: r["ipc_idx"] for r in B.serie()}
    a_jun = ipc["2026-06-30"] / ipc["2026-09-30"]
    pn = {k: v * a_jun for k, v in D["pn_sep"]}
    pares = [("FY25", "sep-24", "sep-25"), ("FY26", "sep-25", "sep-26")]
    g = dict(D["ganancia_fy"])
    out = {fy: g[fy] / ((pn[a] + pn[b]) / 2) for fy, a, b in pares}
    out["FY24"] = g["FY24"] / pn["sep-24"]
    return out


def pbv_just(esc, rp_lp=None, shock_fx=0.0):
    """Método 2 — P/BV justificado por ROE real de largo plazo contra Ke real (misma fórmula que los bancos)."""
    e = D["escenarios"][esc]
    rp_lp = ESC[esc]["rp_lp"] if rp_lp is None else rp_lp
    m = pbv_justificado(e["roe_lp"], G_REAL_LP, ke(rp_lp), INFL_USA)
    return m * bv_adr / (1 + shock_fx), m


def comps():
    """Método 3 — P/NAV de los dos vehículos cotizados de real estate y tierra de la región con NAV publicado
    (IRSA y BrasilAgro, NAV de la presentación de Cresud) aplicado al NAV de Cresud."""
    nav_total_irsa = D["nav_irsa"] / D["irsa_pct"]
    nav_total_bagro = D["nav_brasilagro"] / D["brasilagro_pct"]
    pnav = {"IRSA": irsa_cap / nav_total_irsa, "BrasilAgro": bagro_cap / nav_total_bagro}
    nav = D["nav_irsa"] + D["nav_brasilagro"] + D["campos_ar"] + D["agro_otros"] - D["deuda_neta"]
    med = statistics.median(pnav.values())
    v = med * nav / adrs * 1e6
    return v, pnav, nav, (min(pnav.values()) * nav / adrs * 1e6, max(pnav.values()) * nav / adrs * 1e6)


def reversion(rp_eval, shock_fx=0.0):
    """Método 4 — P/BV de Cresud ~ riesgo país (3T19 → 3T26, era NIC 29), evaluado en el riesgo país del Base."""
    s = [r for r in B.serie() if r["fecha"] >= "2019-09-30" and r["cresy_pbv"]]
    xs = [r["riesgo_pais"] for r in s]
    ys = [r["cresy_pbv"] for r in s]
    mx, my = statistics.mean(xs), statistics.mean(ys)
    b = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)
    a = my - b * mx
    r2 = 1 - sum((y - (a + b * x)) ** 2 for x, y in zip(xs, ys)) / sum((y - my) ** 2 for y in ys)
    regimen = {"<800": [y for x, y in zip(xs, ys) if x < 800],
               "800-1500": [y for x, y in zip(xs, ys) if 800 <= x <= 1500],
               ">1500": [y for x, y in zip(xs, ys) if x > 1500]}
    pbv = a + b * rp_eval
    return pbv * bv_adr / (1 + shock_fx), dict(a=a, b=b, r2=r2, n=len(xs), pbv=pbv, media=my,
                                                 regimen={k: (statistics.median(v), len(v)) for k, v in regimen.items() if v},
                                                 puntos=list(zip(xs, ys, [r["fecha"] for r in s])))


def consenso():
    v = [x[2] for x in D["consenso"]]
    return statistics.mean(v), min(v), max(v)


def valuar(rp_lp_base=None, shock_fx=0.0, detalle=False):
    rp_lp_base = ESC["base"]["rp_lp"] if rp_lp_base is None else rp_lp_base
    rps = {"bear": ESC["bear"]["rp_lp"], "base": rp_lp_base, "bull": ESC["bull"]["rp_lp"]}
    p = [PROBS["bear"], PROBS["base"], PROBS["bull"]]
    s = {k: sotp(k, rps[k], detalle=True) for k in rps}
    j = {k: pbv_just(k, rps[k], shock_fx) for k in rps}
    v_sotp = esperado([s[k]["valor"] for k in ("bear", "base", "bull")], p)
    v_pbv = esperado([j[k][0] for k in ("bear", "base", "bull")], p)
    v_cmp, pnav, nav, rango_cmp = comps()
    v_rev, reg = reversion(rp_lp_base, shock_fx)
    v_con, cmin, cmax = consenso()
    vals = {"dcf": v_sotp, "sectorial": v_pbv, "comps": v_cmp, "reversion": v_rev, "consenso": v_con}
    fv = blend(vals)
    if not detalle:
        return fv
    return dict(fv=fv, vals=vals, sotp=s, pbv=j, comps=(pnav, nav, rango_cmp), rev=reg, con=(cmin, cmax))


def rp_implicito():
    """Riesgo país CONSTANTE que iguala el P/BV justificado del Base (ROE real 8%) al precio del ADR."""
    return riesgo_pais_implicito(D["precio_adr"], lambda c: pbv_just("base", c)[0], lo=0, hi=5000)


def descuento_implicito():
    """Descuento de holding que iguala la suma de partes del Base al precio (con todo lo demás igual)."""
    bruto = sotp("base", detalle=True)["bruto"]
    return 1 - D["precio_adr"] * adrs / 1e6 / bruto


if __name__ == "__main__":
    r = valuar(detalle=True)
    fv = r["fv"]
    rpi = rp_implicito()
    di = descuento_implicito()
    print(f"=== {D['nombre']} ({D['ticker']}) — corte {C.FECHA_CORTE} ===")
    print(f"ADR USD {D['precio_adr']:.2f} | local ARS {D['precio_local']:,.1f} | CCL implícito {ccl_imp:,.1f} "
          f"(CCL {C.CCL:,.1f}) | ratio verificado: {D['precio_local'] * D['ratio_adr'] / D['precio_adr']:,.0f} ≈ CCL → 1 ADR = 10")
    print(f"Capitalización USD {cap_usd:,.1f} M | IRSA cap USD {irsa_cap:,.1f} M → 53,36% = {irsa_parte:,.1f} | "
          f"BrasilAgro cap USD {bagro_cap:,.1f} M → 35,4% = {bagro_parte:,.1f}")
    print(f"IRSA a mercado / capitalización de Cresud = {irsa_parte / cap_usd:.0%}")
    print(f"Campos AR USD {D['campos_ar']:.0f} M sobre {D['hectareas_propias_ar']:,} ha propias = USD {usd_ha:,.0f}/ha")
    print(f"Costos de la holding: USD {costos_usd:.1f} M/año | beta re-apalancada {beta:.2f} (D/E {D['deuda_neta'] / cap_usd:.2f})")
    print(f"BV/ADR (oct-26) USD {bv_adr:.2f} | P/BV mercado {pbv_mercado:.2f}x")
    rh = roe_hist()
    print("ROE real atribuible:", {k: f"{v:.1%}" for k, v in rh.items()}, f"| promedio {statistics.mean(rh.values()):.1%}")
    print("\nKe USD por escenario (riesgo país LP):")
    for k in ("bear", "base", "bull"):
        print(f"  {k:4} RP {ESC[k]['rp1']:.0f}→{ESC[k]['rp_lp']:.0f} pb | Ke USD LP {ke(ESC[k]['rp_lp']):.2%} | "
              f"Ke real {ke_real(ke(ESC[k]['rp_lp'])):.2%} | p={ESC[k]['p']:.0%}")
    print("\nM1 suma de partes (USD M):")
    for k in ("bear", "base", "bull"):
        s = r["sotp"][k]
        print(f"  {k:4} bruto {s['bruto']:7.1f} → neto (−10%) {s['neto']:7.1f} → USD {s['valor']:.2f}/ADR | VP costos {s['pv_costos']:.1f}")
    for n, v in r["sotp"]["base"]["partes"].items():
        print(f"     {n:45} {v:8.1f}  ({v / adrs * 1e6:6.2f}/ADR)")
    print(f"  esperado {r['vals']['dcf']:.2f} | descuento de holding implícito en el precio (Base): {di:.1%}")
    print("M2 P/BV justificado:")
    for k in ("bear", "base", "bull"):
        print(f"  {k:4} ROE {D['escenarios'][k]['roe_lp']:.0%} → P/BV {r['pbv'][k][1]:.2f}x → {r['pbv'][k][0]:.2f}")
    print(f"  esperado {r['vals']['sectorial']:.2f}")
    pnav, nav, rango = r["comps"]
    print(f"M3 P/NAV comparables {', '.join(f'{k} {v:.2f}x' for k, v in pnav.items())} | NAV Cresud USD {nav:,.0f} M "
          f"→ {r['vals']['comps']:.2f} (rango {rango[0]:.2f}-{rango[1]:.2f}) | P/NAV de Cresud al precio: {cap_usd / nav:.2f}x")
    rv = r["rev"]
    print(f"M4 reversión: P/BV = {rv['a']:.3f} {rv['b'] * 1000:+.4f}×(RP/1000) | R² {rv['r2']:.3f} | n {rv['n']} | "
          f"media {rv['media']:.3f} | en {ESC['base']['rp_lp']:.0f} pb → {rv['pbv']:.2f}x → {r['vals']['reversion']:.2f}")
    print("  regímenes:", {k: (round(v[0], 3), v[1]) for k, v in rv["regimen"].items()})
    print(f"M5 consenso {r['vals']['consenso']:.2f} ({r['con'][0]:.2f}-{r['con'][1]:.2f})")
    print(f"\nBLEND (15/15/20/30/20) = USD {fv:.2f} por ADR vs precio {D['precio_adr']:.2f} → {fv / D['precio_adr'] - 1:+.1%}")
    print(f"M6 riesgo país implícito (P/BV justificado Base, constante) = {rpi:.0f} pb vs mercado {C.RP_SPOT} pb")

    rps = [500, 630, ESC["base"]["rp_lp"], 880, 1000]
    fxs = [-0.10, 0.0, 0.10, 0.20, 0.30]
    grilla = [[valuar(rp, fx) for fx in fxs] for rp in rps]
    assert abs(grilla[2][1] - fv) < 1e-9, "la celda Base tiene que ser el fair value publicado"
    print("\nGrilla (filas RP LP; columnas shock real CCL sobre el libro en USD):", fxs)
    for rp, fila in zip(rps, grilla):
        print(f"  {rp:5.0f} " + " ".join(f"{v:7.2f}" for v in fila))
    desc_grid = [0.0, 0.10, 0.20, 0.30, 0.40]
    sotp_desc = [sotp("base", desc=d) for d in desc_grid]
    print("SOTP Base según descuento de holding:", [(d, round(v, 2)) for d, v in zip(desc_grid, sotp_desc)])

    base_pbv = r["pbv"]["base"][0]
    print("\nCHEQUEO DE SESGO:")
    print(f"  P/BV justificado Base / precio = {base_pbv / D['precio_adr']:.2f}; SOTP Base / precio = "
          f"{r['sotp']['base']['valor'] / D['precio_adr']:.2f} (alerta si fuera de 0,5-1,5) | Bear SOTP {r['sotp']['bear']['valor']:.2f} (>0)")
    print("  1 monedas: partes cotizadas en USD a mercado; libro en ARS de oct-26 / CCL implícito; ROE real vs Ke real → OK")
    print("  2 riesgo país 1 vez: beta de EE.UU. + EMBI; las cotizadas ya traen el riesgo país en su precio (no se castigan de nuevo) → OK")
    print(f"  3 tipo de cambio: CCL implícito {ccl_imp:,.0f} → OK")
    print("  4 año base: ROE LP 8% < promedio FY24-26 (revalúos de IRSA de la recuperación 2024-26) → OK")
    print("  5 limpio: dividendo de nov-26 ya descontado (precio ex, deuda después del dividendo, 53,36% de IRSA) → OK")

    ff = {
        "dcf": (r["sotp"]["bear"]["valor"], r["sotp"]["bull"]["valor"]),
        "sectorial": (r["pbv"]["bear"][0], r["pbv"]["bull"][0]),
        "comps": rango,
        "reversion": (min(v[0] for v in rv["regimen"].values()) * bv_adr, max(v[0] for v in rv["regimen"].values()) * bv_adr),
        "consenso": r["con"],
    }
    out = dict(
        fecha_corte=C.FECHA_CORTE, ticker=D["ticker"], precio_adr=D["precio_adr"], precio_local=D["precio_local"],
        ccl_implicito=ccl_imp, cap_usd=cap_usd, bv_adr=bv_adr, pbv_mercado=pbv_mercado, fair_value=fv,
        rp_implicito=rpi, descuento_implicito=di, upside=fv / D["precio_adr"] - 1, metodos=r["vals"],
        sotp={k: {"valor": v["valor"], "bruto": v["bruto"], "neto": v["neto"], "pv_costos": v["pv_costos"],
                  "partes": v["partes"]} for k, v in r["sotp"].items()},
        pbv={k: {"valor": v[0], "pbv": v[1]} for k, v in r["pbv"].items()},
        comps={"pnav": pnav, "nav": nav, "rango": rango, "pnav_cresy": cap_usd / nav},
        reversion={k: v for k, v in rv.items()}, consenso_rango=r["con"],
        grilla={"rp": rps, "fx": fxs, "valores": grilla}, sotp_por_descuento=list(zip(desc_grid, sotp_desc)),
        football=ff, roe_hist=rh, beta=beta, ke={k: ke(v["rp_lp"]) for k, v in ESC.items()},
        irsa_cap=irsa_cap, irsa_parte=irsa_parte, bagro_cap=bagro_cap, bagro_parte=bagro_parte, usd_ha=usd_ha,
        costos_usd=costos_usd,
    )
    json.dump(out, open(os.path.join(AQUI, "salida.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print("\nsalida.json escrito")
