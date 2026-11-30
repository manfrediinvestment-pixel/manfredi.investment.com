"""Valuación de Central Puerto S.A. (CEPU) — skill informe-argentina, grupo "Generación eléctrica". Corte: 27-nov-2026.

Todo lo que comparte con PAM (macro, escenarios, régimen de la Res. SE 400/25, CAMMESA, gas, bloques por contrato,
DCF de generación, comparables, datos de mercado y la comparación cruzada) vive en
../_compartido/contexto_generacion_2026_11.py (+ .md). Acá van solo los métodos propios de CEPU.

Moneda: desde el 1-ene-2026 la moneda funcional de CEPU y de sus subsidiarias de generación es el DÓLAR (nota 2.2.2
de los estados del 30-sep-2026; motivo: la Res. SE 400/25 dolarizó la mayor parte de los ingresos). No se reexpresa
por NIC 29: se usan las cifras en USD de la empresa (call y presentación 3T26 del 12-nov-2026). Forestal y petróleo
(subsidiarias con moneda funcional peso) entran a valor de libros convertido al tipo de cambio del 30-sep-2026.

Método sectorial: en una generadora pura, el método de la tabla del Paso 0 ("DCF por contrato") ES el Método 1;
por regla de la skill su 15% pasa al DCF (30%).

Correr: python valuacion.py  → imprime todo y escribe salida.json (lo que usa el HTML).
"""
import sys, os, json, statistics
sys.stdout.reconfigure(encoding="utf-8")
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, ".."))
sys.path.insert(0, os.path.join(AQUI, "..", "_compartido"))
from _ar import *                                   # noqa: E402,F401
import contexto_generacion_2026_11 as GEN           # noqa: E402
import contexto_energia_2026_11 as E                # noqa: E402

EMP = "CEPU"
D = GEN.EMPRESAS[EMP]
adrs = D["acciones"] / D["ratio"]
cap = GEN.cap_usd(EMP)
deuda_neta = D["deuda"] - D["caja"]
no_gen = D["forestal"] + D["petroleo"] + D["asociadas"]
puente = no_gen - deuda_neta - D["minoritarios"]          # EV de generación → equity
beta = GEN.beta_emp(EMP)
ke = GEN.ke_fn(EMP)
wacc_rp = GEN.wacc_fn(EMP)
ccl_imp = ccl_implicito(D["precio_local"], D["ratio"], D["precio_adr"])

# Serie propia para el Método 4: EV/EBITDA TTM de stockanalysis.com (ratios trimestrales, bajados el 30-nov-2026),
# 4T21 → 3T26. Hasta 4T25 la moneda funcional era el peso: stockanalysis pasa el EBITDA a USD al tipo de cambio
# OFICIAL, que en años de brecha infla el EBITDA en USD (Regla 4 de la skill: en cepo, CCL). Se corrige
# multiplicando por CCL / mayorista de cada cierre. Desde 1T26 (moneda funcional USD) no se corrige.
EV_EBITDA_SA = [1.91, 1.65, 1.24, 1.75, 1.73, 1.56, 2.39, 2.61, 4.60, 5.15, 5.97, 5.07, 7.40, 6.29, 6.03, 5.20, 9.16,
                7.57, 6.07, 4.70]
CCL_TRIM = [202.13, 190.28, 252.71, 308.96, 344.13, 406.54, 495.64, 813.37, 973.94, 1066.7, 1349.8, 1228.0, 1191.8,
            1319.2, 1211.8, 1545.6, 1523.3, 1474.9, 1563.5, 1617.4]
MAYORISTA_TRIM = [102.72, 111.01, 125.23, 147.32, 177.16, 209.01, 256.70, 349.95, 808.45, 874.25, 928.64, 939.50,
                  1032.0, 1074.0, 1205.0, 1380.0, 1455.0, 1382.0, 1482.0, 1522.0]   # 29-dic-23: A3500 808,45
# EBITDA LTM en la MISMA definición de la serie (stockanalysis): EV 3T26 2.489 / 4,70x. El múltiplo de la regresión
# se aplica a este EBITDA (no al de mitad de ciclo): numerador y denominador con la misma definición.
EBITDA_LTM_SERIE = 2489.0 / 4.70
ADR_TRIM = [3.13, 4.03, 3.07, 4.40, 5.94, 5.41, 6.93, 5.82, 9.10, 9.16, 9.07, 9.47, 14.49, 11.09, 11.68, 8.01, 17.50,
            16.83, 14.86, 12.11]                                                     # Yahoo, cierre de mes

CONSENSO = [  # (casa, fecha, USD por ADR). Ventana: desde la ronda de resultados del 2T26 (27-ago) al corte.
    ("BofA", "12-nov-2026", 27.0),          # desde 24 (5-nov) y 28 antes; Ke 16,6%, riesgo país 10% (Cronista/iProfesional)
    ("Citi", "27-ago-2026", 22.0),          # compra, alto riesgo; escenario alcista 27 (Cronista 27-ago)
]
CONSENSO_FUERA = [("Allaria", "21-mar-2026", 23.1), ("Morgan Stanley", "21-feb-2026", 23.0),
                  ("S&P Global (5 analistas, promedio)", "5-nov-2026", 27.38)]


def serie_multiplos():
    ys = []
    for i in range(len(E.TRIM)):
        m = EV_EBITDA_SA[i]
        if i <= 16:                                      # 4T21 … 4T25: EBITDA convertido al oficial
            m *= CCL_TRIM[i] / MAYORISTA_TRIM[i]
        ys.append(m)
    return list(E.RP_TRIM), ys, list(E.TRIM)


def ev_gen(macro, crudo, **kw):
    return GEN.dcf_generacion(EMP, macro, crudo, wacc_rp, **kw)


def dcf(macro, crudo, rp1=None, rp_lp=None, brent_lp=None, detalle=False):
    if detalle:
        d = ev_gen(macro, crudo, rp1=rp1, rp_lp=rp_lp, brent_lp=brent_lp, detalle=True)
        d["por_adr"] = (d["ev"] + puente) / adrs * 1e6
        return d
    return (ev_gen(macro, crudo, rp1=rp1, rp_lp=rp_lp, brent_lp=brent_lp) + puente) / adrs * 1e6


def comps(rp_lp, eb=None):
    eb = GEN.ebitda_mid(EMP) if eb is None else eb
    filas = GEN.comps_gen_ajustados(beta, ke(rp_lp))
    ms = sorted(filas.values())
    med = statistics.median(ms)
    q = statistics.quantiles(ms, n=4)
    f = lambda m: (m * eb + puente) / adrs * 1e6
    return f(med), filas, (f(q[0]), f(q[2])), med


def reversion(rp_eval):
    xs, ys, fechas = serie_multiplos()
    a, b, r2 = E.regresion_rp(xs, ys)
    m = a + b * rp_eval
    eb = EBITDA_LTM_SERIE
    # el EV histórico ya incluía forestal y petróleo: se aplica el múltiplo al EBITDA y se resta solo la deuda
    v = (m * eb - deuda_neta - D["minoritarios"]) / adrs * 1e6
    return v, dict(a=a, b=b, r2=r2, n=len(xs), mult=m, regimen=E.regimenes(xs, ys), puntos=list(zip(xs, ys, fechas)))


def consenso():
    v = [x[2] for x in CONSENSO]
    return statistics.mean(v), min(v), max(v)


def valuar(rp_lp_base=None, extra_base=None, detalle=False):
    """Blend. rp_lp_base y extra_base (factor regulatorio sobre el margen spot del Base) mueven la grilla."""
    rp_lp_base = GEN.ESCENARIOS["base"]["rp_lp"] if rp_lp_base is None else rp_lp_base
    viejo = GEN.REGIMEN["base"]["extra"]
    if extra_base is not None:
        GEN.REGIMEN["base"]["extra"] = extra_base
    try:
        def combo(m, c):
            kw = {"rp_lp": rp_lp_base} if m == "base" else {}
            return dcf(m, c, **kw)
        t_dcf, v_dcf = E.matriz_9(combo)
        eb = GEN.ebitda_mid(EMP)
        v_cmp, filas, rango_cmp, med_cmp = comps(rp_lp_base, eb)
        v_rev, reg = reversion(rp_lp_base)
    finally:
        GEN.REGIMEN["base"]["extra"] = viejo
    v_con, cmin, cmax = consenso()
    vals = {"dcf": v_dcf, "comps": v_cmp, "reversion": v_rev, "consenso": v_con}   # sin "sectorial": va al DCF
    fv = blend(vals)
    if not detalle:
        return fv
    return dict(fv=fv, vals=vals, t_dcf=t_dcf, comps=(filas, rango_cmp, med_cmp), rev=reg, con=(cmin, cmax), eb_mid=eb)


def rp_implicito():
    """Riesgo país CONSTANTE (año 1 = largo plazo) que iguala el DCF Base/Base al precio."""
    return riesgo_pais_implicito(D["precio_adr"], lambda c: dcf("base", "base", rp1=c, rp_lp=c), lo=0, hi=6000)


def factor_spot_implicito():
    """Factor regulatorio sobre el margen spot (con el riesgo país del Base) que iguala el DCF Base/Base al precio."""
    viejo = GEN.REGIMEN["base"]["extra"]
    lo, hi = 0.0, 3.0
    try:
        f = lambda x: (GEN.REGIMEN["base"].__setitem__("extra", x), dcf("base", "base"))[1]
        if not (f(lo) <= D["precio_adr"] <= f(hi)):
            return None
        while hi - lo > 1e-4:
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if f(mid) < D["precio_adr"] else (lo, mid)
    finally:
        GEN.REGIMEN["base"]["extra"] = viejo
    return (lo + hi) / 2


if __name__ == "__main__":
    r = valuar(detalle=True)
    fv = r["fv"]
    esc = GEN.ESCENARIOS
    rpi, fsi = rp_implicito(), factor_spot_implicito()
    print(f"=== Central Puerto (CEPU) — corte {GEN.FECHA_CORTE} ===")
    print(f"ADR USD {D['precio_adr']:.2f} | local ARS {D['precio_local']:,.1f} | ratio {D['ratio']} | CCL implícito {ccl_imp:,.1f} "
          f"(CCL {GEN.CCL}) | brecha CCL/mayorista {brecha(GEN.CCL, GEN.OFICIAL_MAYORISTA):.1%}")
    print(f"ADRs equivalentes {adrs / 1e6:.2f} M | cap USD {cap:,.1f} M | deuda neta {deuda_neta:,.1f} | EV {cap + deuda_neta + D['minoritarios']:,.1f} "
          f"| no generación a libros {no_gen:,.1f} (forestal {D['forestal']:.1f}, petróleo {D['petroleo']:.1f}, asociadas {D['asociadas']:.1f})")
    print(f"beta {beta:.3f} | λ {GEN.TASAS[EMP]['lam']} | kd ratio {GEN.TASAS[EMP]['kd_ratio']} | D/V {D['deuda'] / (D['deuda'] + cap):.1%}")
    for k in ("bear", "base", "bull"):
        p = crp_path(esc[k]["rp1"], esc[k]["rp_lp"])
        print(f"  {k:4} RP {esc[k]['rp1']:.0f}→{esc[k]['rp_lp']:.0f} | Ke {ke(p[0]):.2%}→{ke(p[-1]):.2%} | WACC {wacc_rp(p[0]):.2%}→{wacc_rp(p[-1]):.2%} | p={esc[k]['p']:.0%}")
    print(f"  Ke con CRP Damodaran 9,71% y λ: {ke(971):.2%} | TIR ON Clase F 6,09% → Ke supera la deuda por {ke(esc['base']['rp1']) - 0.0609:.2%}")
    d0 = dcf("base", "base", detalle=True)
    print("\nM1 DCF por contrato, Base/Base:")
    for f in d0["filas"][:6] + d0["filas"][-2:]:
        print(f"  {f['año']} EBITDA {f['ebitda']:6.1f} | FCF {f['fcf']:6.1f} | ΔCT {f['dwc']:6.1f} | RP {f['rp']:5.0f} | WACC {f['wacc']:.2%}")
    print(f"  terminal: EBITDA post-contratos {d0['ebitda_terminal']:.1f} | FCF {d0['fcf_terminal']:.1f} | % EV terminal {d0['pct_terminal']:.0%} "
          f"| EV gen {d0['ev']:,.1f} | por ADR {d0['por_adr']:.2f}")
    print("Matriz 9 (DCF USD/ADR) filas macro, columnas crudo bear/base/bull:")
    for m in ("bear", "base", "bull"):
        print(f"  {m:4} " + " ".join(f"{r['t_dcf'][(m, c)]:7.2f}" for c in ("bear", "base", "bull")))
    print(f"  esperado {r['vals']['dcf']:.2f}")
    filas, rango, med = r["comps"]
    print(f"M3 comparables ajustados: mediana {med:.2f}x × EBITDA mid-cycle {r['eb_mid']:.1f} → {r['vals']['comps']:.2f} (P25-P75 {rango[0]:.2f}-{rango[1]:.2f})")
    for n, m in filas.items():
        print(f"  {n:22} {GEN.COMPS_GEN[n][0]:.2f}x → {m:.2f}x")
    rv = r["rev"]
    print(f"M4 reversión EV/EBITDA = {rv['a']:.2f} {rv['b'] * 1000:+.3f}×(RP/1000) | R² {rv['r2']:.2f} | n {rv['n']} | "
          f"en {esc['base']['rp_lp']:.0f} pb → {rv['mult']:.2f}x × EBITDA LTM de la serie {EBITDA_LTM_SERIE:.1f} → {r['vals']['reversion']:.2f}")
    print("  regímenes:", {k: (round(v[0], 2), v[1]) for k, v in rv["regimen"].items()})
    print(f"M5 consenso {r['vals']['consenso']:.2f} ({', '.join(f'{c[0]} {c[2]}' for c in CONSENSO)})")
    print(f"\nBLEND (DCF 30 / comps 20 / reversión 30 / consenso 20) = USD {fv:.2f} por ADR vs {D['precio_adr']:.2f} → {fv / D['precio_adr'] - 1:+.1%}")
    print(f"M6 riesgo país implícito (constante) = {rpi:.0f} pb vs mercado {GEN.RP_SPOT} pb (prom. 90 d {GEN.RP_PROM_90D})")
    print(f"Factor regulatorio implícito sobre el spot (RP del Base) = {fsi:.2f}" if fsi is not None else "factor implícito fuera de rango")
    ev_mkt = cap + deuda_neta + D["minoritarios"]
    print(f"EV/EBITDA LTM {ev_mkt / D['ebitda_ltm']:.2f}x | 2026E {(ev_mkt) / (D['ebitda_9m26'] + D['ebitda_4t26_guia']):.2f}x | "
          f"FCF yield 2027 Base {d0['filas'][0]['fcf'] / cap:.1%} | dividendo sep-26 ARS 164/acción = USD {164 * D['ratio'] / 1617.4:.2f}/ADR")

    rps = [550, 650, esc["base"]["rp_lp"], 900, 1100]
    fac = [0.60, 0.80, 1.00, 1.10, 1.20]
    grilla = [[valuar(rp, x) for x in fac] for rp in rps]
    assert abs(grilla[2][2] - fv) < 1e-6, "la celda Base tiene que ser el fair value publicado"
    print("\nGrilla (filas RP LP pb; columnas factor regulatorio sobre el margen spot):", fac)
    for rp, fila in zip(rps, grilla):
        print(f"  {rp:7.1f} " + " ".join(f"{v:7.2f}" for v in fila))

    base = d0["por_adr"]
    print("\nCHEQUEO DE SESGO:")
    print(f"  DCF Base / precio = {base / D['precio_adr']:.2f} (alerta fuera de 0,5-1,5) | peor celda {min(r['t_dcf'].values()):.2f} (>0)")
    print("  1 monedas: moneda funcional USD desde 2026; flujos y tasa en USD → OK")
    print("  2 riesgo país 1 vez: beta Power global (no local) + λ×EMBI; el Bear recorta margen spot (Res. 31/2020) y alarga CAMMESA, sin CRP terminal de crisis extra → OK")
    print("  3 tipo de cambio: forestal/petróleo a libros al TC del 30-sep; CCL solo para el precio local → OK")
    print("  4 año base: 2026E = 9M real + guía 4T; el DCF normaliza el CMg con el Brent del deck (70), no el invierno 2026 → OK")
    print("  5 limpio: EBITDA ajustado de la empresa (sin revalúo de activos biológicos ni intereses CVO) → OK")

    xs, ys, fechas = serie_multiplos()
    reg = rv["regimen"]
    rv_val = lambda m: (m * EBITDA_LTM_SERIE - deuda_neta - D["minoritarios"]) / adrs * 1e6
    ff = {"dcf": (min(r["t_dcf"].values()), max(r["t_dcf"].values())), "comps": rango,
          "reversion": (rv_val(min(v[0] for v in reg.values())), rv_val(max(v[0] for v in reg.values()))),
          "consenso": r["con"]}
    print("Football field:", {k: (round(a, 2), round(b, 2)) for k, (a, b) in ff.items()})
    cc = GEN.comparacion_cruzada()
    out = dict(
        fecha_corte=GEN.FECHA_CORTE, ticker=EMP, precio_adr=D["precio_adr"], precio_local=D["precio_local"], ratio=D["ratio"],
        ccl_implicito=ccl_imp, cap=cap, deuda_neta=deuda_neta, ev=ev_mkt, beta=beta, fair_value=fv,
        upside=fv / D["precio_adr"] - 1, rp_implicito=rpi, factor_spot_implicito=fsi, metodos=r["vals"],
        matriz_dcf={f"{m}|{c}": v for (m, c), v in r["t_dcf"].items()},
        dcf_base=dict(filas=d0["filas"], pct_terminal=d0["pct_terminal"], por_adr=d0["por_adr"], ev=d0["ev"],
                      ebitda_terminal=d0["ebitda_terminal"]),
        bloques=[dict(b, ebitda_2027=GEN.ebitda_bloque(b, 2027, "base", "base"), ebitda_2031=GEN.ebitda_bloque(b, 2031, "base", "base"),
                      ebitda_post=GEN.ebitda_bloque(b, 2042, "base", "base")) for b in GEN.BLOQUES[EMP]],
        comps={"por_par": filas, "p25": rango[0], "p75": rango[1], "mediana_x": med}, ebitda_mid=r["eb_mid"],
        ebitda_ltm_serie=EBITDA_LTM_SERIE,
        reversion={k: v for k, v in rv.items()}, consenso=CONSENSO, consenso_fuera=CONSENSO_FUERA, consenso_rango=r["con"],
        grilla={"rp": rps, "factor": fac, "valores": grilla}, football=ff,
        ke={k: [ke(x) for x in crp_path(v["rp1"], v["rp_lp"])] for k, v in esc.items()},
        wacc={k: [wacc_rp(x) for x in crp_path(v["rp1"], v["rp_lp"])] for k, v in esc.items()},
        serie_ev_ebitda=dict(fechas=fechas, rp=xs, mult=ys, sa=EV_EBITDA_SA, adr=ADR_TRIM),
        comparacion=cc,
    )
    json.dump(out, open(os.path.join(AQUI, "salida.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print("\nsalida.json escrito")
