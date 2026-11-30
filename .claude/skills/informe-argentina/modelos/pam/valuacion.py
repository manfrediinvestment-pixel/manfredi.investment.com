"""Valuación de Pampa Energía S.A. (PAM) — skill informe-argentina, grupo "Holdings" (generación + upstream +
participaciones en TGS y Transener + petroquímica + urea). Corte: 27-nov-2026.

Reusa, sin copiar nada:
  - ../_compartido/contexto_generacion_2026_11.py: macro y escenarios, régimen de la Res. SE 400/25, bloques por
    contrato y el MISMO DCF de generación que CEPU (`dcf_generacion`), datos de mercado, TGS y Transener a mercado,
    NAV del upstream (`nav_upstream_pam`) y la comparación cruzada con CEPU.
  - ../_compartido/contexto_energia_2026_11.py: deck de crudo (63/70/85), senda de Brent, motor de NAV de reservas,
    comparables E&P, regresión y matriz 9 (macro × crudo), igual que YPF y VIST.

Moneda: la moneda funcional de Pampa es el DÓLAR (comunicado 3T26, "Basis of presentation"); TGS y Transener ajustan
por inflación y se convierten al tipo de cambio de cierre, pero acá entran A MERCADO, no por sus balances.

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

EMP = "PAM"
D = GEN.EMPRESAS[EMP]
U = GEN.PAM_UPSTREAM
O = GEN.PAM_OTROS
adrs = D["acciones"] / D["ratio"]
cap = GEN.cap_usd(EMP)
deuda_neta = D["deuda"] - D["caja"]
deuda_puente = deuda_neta + D["deuda_neta_cteb"] + D["minoritarios"]
ccl_imp = ccl_implicito(D["precio_local"], D["ratio"], D["precio_adr"])
BETA_U_UP = GEN.TASAS[EMP]["beta_u_up"]
beta_gen, beta_up = GEN.beta_emp(EMP), GEN.beta_emp(EMP, BETA_U_UP)
wacc_gen, wacc_up = GEN.wacc_fn(EMP), GEN.wacc_fn(EMP, BETA_U_UP)
ke_gen, ke_up = GEN.ke_fn(EMP), GEN.ke_fn(EMP, BETA_U_UP)
DESCUENTO_HOLDING = 0.15

# ---------------------------------------------------------------- upstream: flujo 2027-2031 por escenario macro
UP = dict(
    # petróleo (kbbl/d): Rincón de Aranda superó 26 kbbl/d en sep-26 (2da planta temprana: 28 kbbl/d de tratamiento);
    # Citi esperaba ~28 kbbl/d hacia el 4T26. Gas (kboe/d): 80,9 en 9M26; desde may-2027 suma transporte firme del
    # Perito Moreno (9,6 MMm3/d adjudicados) y desde 2030 la demanda propia de la planta de urea.
    petroleo=dict(bear=[24, 25, 25, 25, 25], base=[27, 30, 32, 32, 32], bull=[28, 33, 36, 38, 40]),
    gas=dict(bear=[78, 78, 78, 78, 78], base=[82, 86, 90, 94, 96], bull=[84, 90, 96, 100, 104]),
    capex=dict(bear=[500] * 5, base=[750, 700, 650, 600, 600], bull=[850, 850, 800, 750, 700]),   # 3T26: 209 en el trimestre
    da_boe=10.6,               # D&A O&G 9M26 297 / 28,0 MMboe producidos
    capex_mant_boe=10.0,       # mantenimiento a perpetuidad (gas convencional/tight más barato que el shale oil)
)


def ebitda_up(macro, crudo, t, brent_lp=None):
    brent = E.brent_senda(E.DECK[crudo] if brent_lp is None else brent_lp)[t]
    oil, gas = UP["petroleo"][macro][t], UP["gas"][macro][t]
    eb = oil * 365 / 1000 * GEN.netback_crudo(brent) + gas * 365 / 1000 * GEN.netback_gas(GEN.GAS_DECK[macro])
    return eb, oil + gas


def dcf_upstream(macro, crudo, rp1=None, rp_lp=None, brent_lp=None, detalle=False):
    esc = GEN.ESCENARIOS[macro]
    rp1 = esc["rp1"] if rp1 is None else rp1
    rp_lp = esc["rp_lp"] if rp_lp is None else rp_lp
    rps = crp_path(rp1, rp_lp)
    factor, pv, filas = 1.0, 0.0, []
    for t in range(5):
        eb, boe = ebitda_up(macro, crudo, t, brent_lp)
        da = UP["da_boe"] * boe * 365 / 1000
        f = eb - GEN.TASA_IMP * max(0.0, eb - da) - UP["capex"][macro][t]
        r = wacc_up(rps[t])
        factor *= 1 + r
        pv += f / factor
        filas.append(dict(año=2027 + t, ebitda=eb, fcf=f, rp=rps[t], wacc=r))
    eb_t, boe_t = ebitda_up(macro, crudo, 4, brent_lp)
    capm = UP["capex_mant_boe"] * boe_t * 365 / 1000
    f_t = eb_t - GEN.TASA_IMP * max(0.0, eb_t - capm) - capm
    tv = f_t * (1 + GEN.G) / (wacc_up(rp_lp) - GEN.G) / factor
    if detalle:
        return dict(ev=pv + tv, pct_terminal=tv / (pv + tv), filas=filas, fcf_terminal=f_t)
    return pv + tv


def fijos(rp_lp):
    """Partes que no dependen del escenario operativo: TGS y Transener a mercado, petroquímica, urea y otras
    asociadas como en el SOTP, costo de holding capitalizado a la WACC de largo plazo del escenario."""
    corp = GEN.costo_holding_pv(wacc_gen(rp_lp))
    partes = dict(tgs=GEN.tgs_mercado(), transener=GEN.tran_mercado(), petroquimica=O["petroquimica"],
                  urea=O["urea_fepasa"], otras_asociadas=O["otras_asociadas"], costo_holding=corp)
    return sum(partes.values()), partes


def dcf(macro, crudo, rp1=None, rp_lp=None, brent_lp=None, detalle=False):
    """Método 1: DCF de las partes operativas (generación por contrato + upstream) + fijos − deuda. Sin descuento
    de holding (eso es el Método 2)."""
    esc = GEN.ESCENARIOS[macro]
    rp_lp_ = esc["rp_lp"] if rp_lp is None else rp_lp
    g = GEN.dcf_generacion(EMP, macro, crudo, wacc_gen, rp1=rp1, rp_lp=rp_lp, brent_lp=brent_lp, detalle=detalle)
    u = dcf_upstream(macro, crudo, rp1=rp1, rp_lp=rp_lp, brent_lp=brent_lp, detalle=detalle)
    fx, partes = fijos(rp_lp_)
    ev_g = g["ev"] if detalle else g
    ev_u = u["ev"] if detalle else u
    v = (ev_g + ev_u + fx - deuda_puente) / adrs * 1e6
    if detalle:
        return dict(por_adr=v, gen=g, up=u, fijos=partes)
    return v


def sotp(macro, crudo, rp_lp=None, brent_lp=None):
    """Método 2 (holding): generación con el DCF por contrato de CEPU + NAV de reservas del upstream (deck de
    contexto_energia) + TGS y Transener a mercado + resto − deuda, todo × (1 − 15% de descuento de holding)."""
    esc = GEN.ESCENARIOS[macro]
    rp_lp = esc["rp_lp"] if rp_lp is None else rp_lp
    ev_g = GEN.dcf_generacion(EMP, macro, crudo, wacc_gen, rp_lp=rp_lp, brent_lp=brent_lp)
    nav = GEN.nav_upstream_pam(wacc_up(rp_lp), E.DECK[crudo] if brent_lp is None else brent_lp, GEN.GAS_DECK[macro])
    fx, partes = fijos(rp_lp)
    partes = dict(partes, generacion=ev_g, upstream_nav=nav["total"])
    v = sotp_holding(partes, deuda_puente, adrs / 1e6, DESCUENTO_HOLDING)
    return v, dict(partes, nav=nav)


def ebitda_up_mid():
    return ebitda_up("base", "base", 0, brent_lp=E.DECK["base"])[0]


def comps(rp_lp, eb_gen=None, eb_up=None):
    eb_gen = GEN.ebitda_mid(EMP) if eb_gen is None else eb_gen
    eb_up = ebitda_up_mid() if eb_up is None else eb_up
    f_gen = GEN.comps_gen_ajustados(beta_gen, ke_gen(rp_lp))
    f_up = {}
    for n, (ev_e, pe, evb, dn, dy, pais, grupo) in E.COMPS.items():
        if pais == "AR":
            continue
        f_up[n] = multiplo_ajustado_por_pais(ev_e, E.RF + beta_up * E.ERP + E.CRP_PAIS[pais], ke_up(rp_lp), GEN.G)
    m_g, m_u = statistics.median(f_gen.values()), statistics.median(f_up.values())
    fx, _ = fijos(rp_lp)
    val = lambda mg, mu: (mg * eb_gen + mu * eb_up + fx - deuda_puente) / adrs * 1e6
    qg, qu = statistics.quantiles(sorted(f_gen.values()), n=4), statistics.quantiles(sorted(f_up.values()), n=4)
    return val(m_g, m_u), dict(gen=f_gen, up=f_up, med_gen=m_g, med_up=m_u), (val(qg[0], qu[0]), val(qg[2], qu[2]))


# Serie propia para el Método 4: EV/EBITDA TTM (stockanalysis.com, ratios trimestrales bajados el 30-nov-2026),
# 4T21 → 3T26. Pampa reporta en USD (moneda funcional): no hace falta corregir por brecha.
EV_EBITDA_SA = [4.44, 4.22, 4.22, 4.78, 4.78, 4.87, 6.23, 6.06, 3.46, 3.57, 4.09, 4.56, 9.81, 8.98, 7.62, 6.82, 7.96,
                7.36, 6.08, 5.85]
ADR_TRIM = [21.11, 23.63, 20.48, 22.77, 31.94, 32.98, 43.32, 37.36, 49.52, 43.14, 44.26, 60.04, 87.94, 77.20, 69.38,
            60.06, 88.51, 88.50, 82.13, 77.77]


# EBITDA LTM en la MISMA definición de la serie: EV 3T26 5.752 / 5,85x (stockanalysis). Se le aplica el múltiplo de
# la regresión: numerador y denominador con la misma definición (el EV de la serie ya incluye TGS y Transener por
# su valor bursátil dentro de la capitalización, y el EBITDA no las incluye).
EBITDA_LTM_SERIE = 5752.0 / 5.85


def ebitda_ops_mid():
    """EBITDA operativo consolidado de mitad de ciclo (sin TGS ni Transener, que el EV de stockanalysis incluye por
    su valor bursátil dentro de la capitalización): generación + upstream + petroquímica (15) + holding (−48)."""
    return GEN.ebitda_mid(EMP) + ebitda_up_mid() + 15.0 + O["costo_holding_anual"]


def reversion(rp_eval):
    xs, ys, fechas = list(E.RP_TRIM), list(EV_EBITDA_SA), list(E.TRIM)
    a, b, r2 = E.regresion_rp(xs, ys)
    m = a + b * rp_eval
    eb = EBITDA_LTM_SERIE
    return (m * eb - deuda_puente) / adrs * 1e6, dict(a=a, b=b, r2=r2, n=len(xs), mult=m, regimen=E.regimenes(xs, ys),
                                                      puntos=list(zip(xs, ys, fechas)))


CONSENSO = [  # ventana: desde la ronda de resultados del 2T26 (27-ago) al corte
    ("JPMorgan", "2-nov-2026", 100.0),      # neutral, desde 105
    ("Citi", "27-ago-2026", 121.0),         # compra; bajista 75 / alcista 148 (Cronista 27-ago)
]
CONSENSO_FUERA = [("Allaria", "28-may-2026", 150.0), ("Morgan Stanley", "21-feb-2026", 94.0),
                  ("S&P Global (11 analistas, promedio)", "3-nov-2026", 118.45)]


def consenso():
    v = [x[2] for x in CONSENSO]
    return statistics.mean(v), min(v), max(v)


def valuar(rp_lp_base=None, brent_base=None, detalle=False):
    rp_lp_base = GEN.ESCENARIOS["base"]["rp_lp"] if rp_lp_base is None else rp_lp_base

    def combo(fn):
        def f(m, c):
            kw = {}
            if m == "base":
                kw["rp_lp"] = rp_lp_base
            if c == "base" and brent_base is not None:
                kw["brent_lp"] = brent_base
            out = fn(m, c, **kw)
            return out[0] if isinstance(out, tuple) else out
        return f

    t_dcf, v_dcf = E.matriz_9(combo(dcf))
    t_sec, v_sec = E.matriz_9(combo(sotp))
    eb_up = None if brent_base is None else ebitda_up("base", "base", 0, brent_lp=brent_base)[0]
    v_cmp, cfilas, rango_cmp = comps(rp_lp_base, eb_up=eb_up)
    v_rev, reg = reversion(rp_lp_base)
    v_con, cmin, cmax = consenso()
    vals = {"dcf": v_dcf, "sectorial": v_sec, "comps": v_cmp, "reversion": v_rev, "consenso": v_con}
    fv = blend(vals)
    if not detalle:
        return fv
    return dict(fv=fv, vals=vals, t_dcf=t_dcf, t_sec=t_sec, comps=(cfilas, rango_cmp), rev=reg, con=(cmin, cmax))


def rp_implicito():
    return riesgo_pais_implicito(D["precio_adr"], lambda c: dcf("base", "base", rp1=c, rp_lp=c), lo=0, hi=6000)


def brent_implicito():
    lo, hi = 20.0, 150.0
    f = lambda b: dcf("base", "base", brent_lp=b)
    if not (f(lo) <= D["precio_adr"] <= f(hi)):
        return None
    while hi - lo > 0.01:
        mid = (lo + hi) / 2
        lo, hi = (lo, mid) if f(mid) > D["precio_adr"] else (mid, hi)
    return (lo + hi) / 2


if __name__ == "__main__":
    r = valuar(detalle=True)
    fv = r["fv"]
    esc = GEN.ESCENARIOS
    rpi, bri = rp_implicito(), brent_implicito()
    print(f"=== Pampa Energía (PAM) — corte {GEN.FECHA_CORTE} ===")
    print(f"ADR USD {D['precio_adr']:.2f} | local ARS {D['precio_local']:,.1f} | ratio {D['ratio']} | CCL implícito {ccl_imp:,.1f} (CCL {GEN.CCL})")
    print(f"ADRs {adrs / 1e6:.2f} M | cap USD {cap:,.1f} M | deuda neta consolidada {deuda_neta:,.0f} (+CTEB 50% {D['deuda_neta_cteb']}, minoritarios {D['minoritarios']}) "
          f"| EV {cap + deuda_puente:,.1f}")
    print(f"beta gen {beta_gen:.3f} / upstream {beta_up:.3f} | λ {GEN.TASAS[EMP]['lam']} | kd ratio {GEN.TASAS[EMP]['kd_ratio']}")
    for k in ("bear", "base", "bull"):
        p = crp_path(esc[k]["rp1"], esc[k]["rp_lp"])
        print(f"  {k:4} RP {esc[k]['rp1']:.0f}→{esc[k]['rp_lp']:.0f} | WACC gen {wacc_gen(p[0]):.2%}→{wacc_gen(p[-1]):.2%} | "
              f"WACC up {wacc_up(p[0]):.2%}→{wacc_up(p[-1]):.2%} | Ke gen {ke_gen(p[0]):.2%}")
    d0 = dcf("base", "base", detalle=True)
    print(f"\nM1 DCF Base/Base: generación EV {d0['gen']['ev']:,.0f} (terminal {d0['gen']['pct_terminal']:.0%}) | upstream EV {d0['up']['ev']:,.0f} "
          f"(terminal {d0['up']['pct_terminal']:.0%}) | fijos {sum(d0['fijos'].values()):,.0f} → {d0['por_adr']:.2f} por ADR")
    for f in d0["up"]["filas"]:
        print(f"  upstream {f['año']} EBITDA {f['ebitda']:6.0f} | FCF {f['fcf']:6.0f} | WACC {f['wacc']:.2%}")
    for f in d0["gen"]["filas"][:3]:
        print(f"  generación {f['año']} EBITDA {f['ebitda']:6.1f} | FCF {f['fcf']:6.1f}")
    print("  fijos:", {k: round(v, 1) for k, v in d0["fijos"].items()})
    print("Matriz 9 DCF (USD/ADR):")
    for m in ("bear", "base", "bull"):
        print(f"  {m:4} " + " ".join(f"{r['t_dcf'][(m, c)]:7.2f}" for c in ("bear", "base", "bull")))
    print(f"  esperado {r['vals']['dcf']:.2f}")
    print("M2 SOTP − 15% holding (USD/ADR):")
    for m in ("bear", "base", "bull"):
        print(f"  {m:4} " + " ".join(f"{r['t_sec'][(m, c)]:7.2f}" for c in ("bear", "base", "bull")))
    _, sp = sotp("base", "base")
    print("  partes Base/Base:", {k: round(v, 1) for k, v in sp.items() if k != "nav"}, "| NAV:", {k: round(v, 1) for k, v in sp["nav"].items()})
    print(f"  esperado {r['vals']['sectorial']:.2f}")
    cf, rango = r["comps"]
    print(f"M3 comparables por segmento: gen mediana {cf['med_gen']:.2f}x × {GEN.ebitda_mid(EMP):.0f} + upstream mediana {cf['med_up']:.2f}x × "
          f"{ebitda_up_mid():.0f} → {r['vals']['comps']:.2f} (P25-P75 {rango[0]:.2f}-{rango[1]:.2f})")
    rv = r["rev"]
    print(f"M4 reversión EV/EBITDA = {rv['a']:.2f} {rv['b'] * 1000:+.3f}×(RP/1000) | R² {rv['r2']:.2f} | n {rv['n']} | en {esc['base']['rp_lp']:.0f} pb → "
          f"{rv['mult']:.2f}x × EBITDA LTM de la serie {EBITDA_LTM_SERIE:.0f} → {r['vals']['reversion']:.2f}")
    print("  regímenes:", {k: (round(v[0], 2), v[1]) for k, v in rv["regimen"].items()})
    print(f"M5 consenso {r['vals']['consenso']:.2f} ({', '.join(f'{c[0]} {c[2]}' for c in CONSENSO)})")
    print(f"\nBLEND (15/15/20/30/20) = USD {fv:.2f} por ADR vs {D['precio_adr']:.2f} → {fv / D['precio_adr'] - 1:+.1%}")
    print(f"M6 riesgo país implícito (constante) = {rpi:.0f} pb vs mercado {GEN.RP_SPOT} pb (prom. 90 d {GEN.RP_PROM_90D})")
    print(f"Brent implícito (RP del Base) = USD {bri:.1f}" if bri else "Brent implícito: fuera de rango")
    eb26 = D["ebitda_gen_2026e"] + D["ebitda_up_9m26"] + D["ebitda_up_4t25"]
    print(f"EBITDA ops LTM aprox (gen {D['ebitda_gen_ltm']:.0f} + up {D['ebitda_up_9m26'] + D['ebitda_up_4t25']:.0f}) | EV/EBITDA consolidado (sin TGS/TRAN) "
          f"{(cap + deuda_puente - GEN.tgs_mercado() - GEN.tran_mercado()) / (D['ebitda_gen_ltm'] + D['ebitda_up_9m26'] + D['ebitda_up_4t25']):.2f}x")

    rps = [550, 650, esc["base"]["rp_lp"], 900, 1100]
    brs = [60.0, 65.0, 70.0, 75.0, 80.0]
    grilla = [[valuar(rp, b) for b in brs] for rp in rps]
    assert abs(grilla[2][2] - fv) < 1e-6, "la celda Base tiene que ser el fair value publicado"
    print("\nGrilla (filas RP LP; columnas Brent LP):", brs)
    for rp, fila in zip(rps, grilla):
        print(f"  {rp:7.1f} " + " ".join(f"{v:7.2f}" for v in fila))

    print("\nCHEQUEO DE SESGO:")
    print(f"  DCF Base / precio = {d0['por_adr'] / D['precio_adr']:.2f} | peor celda {min(r['t_dcf'].values()):.2f} (>0)")
    print("  1 monedas: funcional USD; TGS/Transener a mercado (no balances NIC 29) → OK")
    print("  2 riesgo país 1 vez: betas Power y E&P globales/EE.UU. + λ×EMBI; el Bear no suma CRP terminal extra → OK")
    print("  3 tipo de cambio: Transener (sin ADR) al CCL del corte; resto en USD → OK")
    print("  4 año base: Brent 70 y gas 4,2 de mitad de ciclo; sin la cobertura de crudo de 2026 (−USD 60 M en el 3T26) → OK")
    print("  5 limpio: EBITDA ajustado sin deterioros, intereses comerciales ni reestructuración petroquímica → OK")

    reg = rv["regimen"]
    eb_ops = ebitda_ops_mid()
    rvv = lambda m: (m * EBITDA_LTM_SERIE - deuda_puente) / adrs * 1e6
    ff = {"dcf": (min(r["t_dcf"].values()), max(r["t_dcf"].values())),
          "sectorial": (min(r["t_sec"].values()), max(r["t_sec"].values())), "comps": rango,
          "reversion": (rvv(min(v[0] for v in reg.values())), rvv(max(v[0] for v in reg.values()))), "consenso": r["con"]}
    print("Football field:", {k: (round(a, 2), round(b, 2)) for k, (a, b) in ff.items()})
    cc = GEN.comparacion_cruzada()
    out = dict(
        fecha_corte=GEN.FECHA_CORTE, ticker=EMP, precio_adr=D["precio_adr"], precio_local=D["precio_local"], ratio=D["ratio"],
        ccl_implicito=ccl_imp, cap=cap, deuda_neta=deuda_neta, ev=cap + deuda_puente, fair_value=fv, upside=fv / D["precio_adr"] - 1,
        rp_implicito=rpi, brent_implicito=bri, metodos=r["vals"], beta_gen=beta_gen, beta_up=beta_up,
        matriz_dcf={f"{m}|{c}": v for (m, c), v in r["t_dcf"].items()},
        matriz_sotp={f"{m}|{c}": v for (m, c), v in r["t_sec"].items()},
        sotp_partes={k: v for k, v in sp.items() if k != "nav"}, nav=sp["nav"],
        dcf_base=dict(por_adr=d0["por_adr"], gen_ev=d0["gen"]["ev"], up_ev=d0["up"]["ev"], fijos=d0["fijos"],
                      gen_filas=d0["gen"]["filas"], up_filas=d0["up"]["filas"], gen_pct_terminal=d0["gen"]["pct_terminal"],
                      up_pct_terminal=d0["up"]["pct_terminal"]),
        bloques=[dict(b, ebitda_2027=GEN.ebitda_bloque(b, 2027, "base", "base"), ebitda_2031=GEN.ebitda_bloque(b, 2031, "base", "base"),
                      ebitda_post=GEN.ebitda_bloque(b, 2042, "base", "base")) for b in GEN.BLOQUES[EMP]],
        comps=dict(gen=cf["gen"], up=cf["up"], med_gen=cf["med_gen"], med_up=cf["med_up"], p25=rango[0], p75=rango[1]),
        ebitda_mid=dict(gen=GEN.ebitda_mid(EMP), up=ebitda_up_mid(), ops=eb_ops), ebitda_ltm_serie=EBITDA_LTM_SERIE,
        reversion={k: v for k, v in rv.items()}, consenso=CONSENSO, consenso_fuera=CONSENSO_FUERA, consenso_rango=r["con"],
        grilla={"rp": rps, "brent": brs, "valores": grilla}, football=ff,
        serie_ev_ebitda=dict(fechas=list(E.TRIM), rp=list(E.RP_TRIM), mult=EV_EBITDA_SA, adr=ADR_TRIM),
        comparacion=cc,
    )
    json.dump(out, open(os.path.join(AQUI, "salida.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print("\nsalida.json escrito")
