"""Espejo de máquina de contexto-generacion-2026-11.md (fechas y fuentes en el .md). Corte: viernes 27-nov-2026.

Búsqueda compartida de GENERACIÓN ELÉCTRICA para CEPU y PAM (y la que viene: cualquier generadora o la parte
eléctrica de una holding). Los dos valuacion.py importan de acá:
  - macro y costo de capital al corte (un solo set de escenarios bear/base/bull),
  - régimen regulatorio (Res. SE 400/25 y 293/26: FRA, contratos MAT, potencia en USD), días de cobro de CAMMESA,
    precio del gas para generación (Plan Gas / MEGSA), deck de crudo (de contexto_energia, para el costo marginal),
  - los BLOQUES por contrato de cada empresa y el DCF de generación por contrato (`dcf_generacion`),
  - comparables de generación (EE.UU. y Latam),
  - los datos de mercado y balance de las dos y la COMPARACIÓN CRUZADA (EV/MW y EV/EBITDA de CEPU contra la
    generación implícita dentro de PAM). La tabla sale SOLO de `comparacion_cruzada()`: los dos informes la leen
    de `comparacion-generacion.json`, así que los números son idénticos por construcción.

Correr `python contexto_generacion_2026_11.py` imprime los chequeos y escribe comparacion-generacion.json.
"""
import json, os, sys, statistics
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
sys.path.insert(0, os.path.join(AQUI, ".."))
from _ar import ke_usd, wacc, crp_path, beta_reapalancada, multiplo_ajustado_por_pais   # noqa: E402
import contexto_energia_2026_11 as E                                                       # noqa: E402

FECHA_CORTE = "2026-11-27"
AÑO_0 = 2026                      # año base (2026E = 9M real + 4T estimado); el DCF arranca en 2027

# ------------------------------------------------------------------ Macro al corte (viernes 27-nov-2026)
RP_SPOT = 960                     # pb, EMBI 27-nov-2026 (argentinadatos)
RP_PROM_90D = 694                 # pb, 31-ago → 27-nov-2026 (65 ruedas; mín. 485, máx. 1.094 el 24-nov)
RP_MAX_NOV = 1094                 # 24-nov-2026
RP_NORMALIZACION = 550
CCL = 1751.3                      # venta, cierre 27-nov (argentinadatos lo publica con fecha 28-nov)
MEP = 1661.9
OFICIAL_MAYORISTA = 1601.5        # 27-nov (Yahoo ARS=X 1.601,2)
RF = 0.0494                       # UST 10Y 27-nov-2026 (Yahoo ^TNX 4,936)
ERP = 0.0423                      # Damodaran ctryprem ene-2026
CRP_DAMODARAN_AR = 0.0971
TASA_IMP = 0.35
G = 0.02                          # crecimiento terminal en USD (piso del rango 2-3% de la skill)

# Beta: Damodaran ene-2026, "Power" GLOBAL (486 empresas) desapalancada y corregida por caja 0,455. La de EE.UU.
# (0,31, 46 empresas) está dominada por eléctricas reguladas: no representa a un generador con mitad de spot.
BETA_U_POWER = 0.455
BETA_U_POWER_US = 0.315

# Un solo set de escenarios para los dos modelos. Mismas reglas que contexto_2026_11 (Base: spot → punto medio
# entre spot y 550), con el riesgo país del corte nuevo. Año preelectoral (oct-2027) → más peso a la cola mala.
ESCENARIOS = {
    "bear": {"rp1": 1500, "rp_lp": 1000, "p": 0.30},
    "base": {"rp1": RP_SPOT, "rp_lp": (RP_SPOT + RP_NORMALIZACION) / 2, "p": 0.45},
    "bull": {"rp1": RP_SPOT, "rp_lp": 500, "p": 0.25},
}

# ------------------------------------------------------------------ Régimen regulatorio (Res. SE 400/25 + 293/26)
# FRA (factor de renta adaptado): parte de la renta marginal (CMg − CVP) que se queda el generador térmico.
FRA = {2026: 0.15, 2027: 0.25, 2028: 0.35}          # 2028 en adelante 0,35 (Res. 400/25)
FRC = {2026: 0.8, 2027: 0.8, 2028: 0.5}             # multiplica al FRA si usa gas del pool de CAMMESA (Plan Gas)
# Proporción de combustible propio (no del pool): CEPU 18% (1T26) → 37% (2T26) → 55% (3T26); el pool del Plan Gas
# termina el 31-dic-2028 → desde 2029 todo el combustible es propio. 2026 = promedio de los tres trimestres.
COMBUSTIBLE_PROPIO = {2026: 0.37, 2027: 0.45, 2028: 0.55}
PARTE_RENTA_SPOT = 0.25          # parte del margen spot 2026 que es renta de energía (el resto: potencia en USD,
                                 # USD 1.000/MW-mes de reserva base + PPAD). Supuesto, ver .md
BRENT_2026 = 91.4                # promedio 2026 al 24-nov (contexto_energia): fijó el CMg del invierno (GNL/gasoil)
CONTRATACION_MAT = {"hasta mar-2027": 0.20, "abr-2027 a mar-2028": 0.60, "abr-dic 2028": 0.80, "2029+": 1.00}
POTENCIA_BASE_USD_MW_MES = 1000  # reserva de confiabilidad base (térmicas existentes)
POTENCIA_NUEVA_USD_MW_MES = 9000 # reserva adicional (nueva generación/almacenamiento, hasta 10 años)
PDA_USD_MW_MES = 1733            # Piedra del Águila, concesión nueva (pliego 22-ago-2025)

# Días de cobro de CAMMESA: contractual 42 días desde la factura; desde mar-2024 paga 2-5 días después
# (20-F 2025 de CEPU). Bear: >90 días (episodios 2019-2023) + pago de dic-23/ene-24 con bonos AE38 (Res. 58/2024).
DIAS_CAMMESA = {"bear": 95, "base": 46, "bull": 44}

# Factores de régimen sobre el margen SPOT y la HIDRO regulada, por escenario.
#  Bear: Res. SE 31/2020 pesificó y congeló la remuneración base en feb-2020; con el oficial de ARS 61,5 (feb-20)
#        a ARS 102,7 (dic-21) su valor en USD cayó ~40% (61,5/102,7 = 0,60). Además Res. 12/2019 devolvió el
#        combustible a CAMMESA (fin del margen por gestión propia) → 0,50 sobre el margen spot; FRA congelado.
#  Base: reglas vigentes (Res. 400/25 + 293/26), FRA según calendario, CMg atado al deck de crudo.
#  Bull: liberalización plena 2029 + contratación MAT a mejor precio: +10% sobre la senda Base.
REGIMEN = {
    "bear": {"spot": 0.50, "hidro": 0.60, "fra_congelado": True, "extra": 1.00},
    "base": {"spot": 1.00, "hidro": 1.00, "fra_congelado": False, "extra": 1.00},
    "bull": {"spot": 1.00, "hidro": 1.05, "fra_congelado": False, "extra": 1.10},
}

# ------------------------------------------------------------------ Gas para generación (USD/MMBtu)
# Plan Gas (vigente hasta dic-2028): 2,7-4,1 según estación (contrato CEPU-Pluspetrol, 1-oct-2026, mismo precio);
# MEGSA-CAMMESA en el PIST: 2,20 (mar-26), 3,97 (may-26), 2,26 (oct-26); Pampa compró gas a 2,25 en el PIST para
# 2028-2035 (licitación MEGSA oct-2026); precio realizado de Pampa 9M26 4,2 (3T26 5,0 por el pass-through a GNL).
GAS_DECK = {"bear": 3.5, "base": 4.2, "bull": 4.8}
MMBTU_POR_BOE = 5.8

# ------------------------------------------------------------------ Contexto del sistema (para el .md / informes)
SISTEMA = {
    "potencia_instalada_mw": 43839,        # fin del 3T25 (Secretaría de Energía, informe trimestral)
    "renovable_mw_dic25": 6960,
    "demanda_3t26_twh": 36.7,              # +4,1% i.a. (CEPU, call 3T26)
    "almagba_mw": 713, "almagba_usd_mw_mes": 11337,     # promedio ponderado adjudicado (15 años)
    "almasadi_mw": 700.5,
}


# ================================================================== BLOQUES POR CONTRATO
# Cada bloque: MW atribuibles, EBITDA 2026E (USD M) calibrado a lo reportado, tipo, año de vencimiento del
# contrato (None = sin contrato o concesión larga) y factor post-vencimiento (margen después del contrato / margen
# del contrato). Lo que la empresa NO publica (reparto del EBITDA térmico entre contrato y spot, vencimiento
# ponderado de los PPA) está marcado como supuesto en el .md.
BLOQUES = {
    "CEPU": [
        # 9M26: segmento renovable USD 111,2 M (ARS 161.197 M al TC implícito del EBITDA total) → ×4/3
        dict(nombre="Renovables RenovAr + MATER (USD)", tipo="renovable", mw=568.8, ebitda=148.3, vence=2039, post=0.60),
        # AlmaGBA: 205 MW a USD ~10.161-11.147/MW-mes por 15 años; la empresa guía USD 25-27 M de EBITDA en 2027
        dict(nombre="Baterías AlmaGBA (USD, 15 años)", tipo="bess", mw=205.0, ebitda=0.0, ebitda_desde=26.0,
             cod=2027, vence=2041, post=0.50),
        # Piedra del Águila: USD 1.733/MW-mes + energía, ajustable; concesión de 30 años desde 2026
        dict(nombre="Hidro Piedra del Águila (concesión 30 años)", tipo="hidro", mw=1440.0, ebitda=60.0, vence=None, post=1.0),
        # térmica: 2026E convencional = 532,7 − 148,3 − 60 = 324,4; margen de combustible propio ~70 (CEO, call 3T26)
        # reparto contrato/spot por el mix de ingresos térmicos sin combustible del 3T26: contrato 167,3 vs spot 71,2
        dict(nombre="Térmica con PPA / MAT en USD", tipo="ppa", mw=1100.0, ebitda=178.2, vence=2034, post=0.65),
        dict(nombre="Térmica spot Res. 400 (incl. combustible propio)", tipo="spot", mw=3824.2, ebitda=146.2, vence=None, post=1.0),
    ],
    "PAM": [
        # eólica: margen bruto 9M26 USD 54/MWh × 1.196 GWh = 64,6 → ×4/3 menos gastos de estructura ≈ 80
        dict(nombre="Eólica MATER (USD)", tipo="renovable", mw=427.0, ebitda=80.0, vence=2035, post=0.60),
        # hidro regulada (HPPL + HIDISA; HINISA terminó el 31-jul-2026): margen 9M ≈ 9,6 → ×4/3
        dict(nombre="Hidro regulada (HPPL + HIDISA)", tipo="hidro", mw=673.0, ebitda=12.0, vence=2029, post=0.0),
        # térmica atribuible (CTEB al 50%): 2026E = 600,1 − 80 − 12 = 508,1. Contratada 1.434,5 MW (1.574 con CTEB
        # al 50%): 45% del EBITDA térmico (supuesto: las contratadas ganan más por MW)
        dict(nombre="Térmica con PPA / MAT en USD", tipo="ppa", mw=1434.5, ebitda=228.6, vence=2032, post=0.65),
        dict(nombre="Térmica spot Res. 400 (incl. combustible propio)", tipo="spot", mw=2248.5, ebitda=279.5, vence=None, post=1.0),
    ],
}
# Relación ingresos / EBITDA de generación (para el capital de trabajo con CAMMESA): CEPU 2026E ingresos ≈ USD 1.500 M
# (incluye combustible propio) / 532,7; PAM generación 9M26 1.008 / 459.
INGRESOS_SOBRE_EBITDA = {"CEPU": 2.82, "PAM": 2.20}
# Capex de mantenimiento (USD miles por MW y año): térmica 15, hidro y renovable 5 (supuesto; CEPU 3T26: capex total
# 36,7 M en el trimestre; PAM generación 11 M en el 3T26).
CAPEX_MANT_KUSD_MW = {"ppa": 15.0, "spot": 15.0, "hidro": 5.0, "renovable": 5.0, "bess": 5.0}
CAPEX_CRECIMIENTO = {"CEPU": {2027: 28.0}, "PAM": {}}   # CEPU: 18% restante de las baterías (USD ~155 M en total)
HORIZONTE = 15                                          # años explícitos 2027-2041: cubre todos los vencimientos


def brent_año(crudo, t, brent_lp=None):
    """Brent del año t (0 = 2027) con la senda de contexto_energia (curva dic-27 → deck en el año 3)."""
    nivel = E.DECK[crudo] if brent_lp is None else brent_lp
    senda = E.brent_senda(nivel, n=max(3, t + 1))
    return senda[min(t, len(senda) - 1)]


def fra_efectivo(año):
    a = min(año, 2028)
    if año >= 2029:
        return FRA[2028]                                # sin pool de CAMMESA: todo el combustible es propio
    s = COMBUSTIBLE_PROPIO[a]
    return s * FRA[a] + (1 - s) * FRA[a] * FRC[a]


def factor_spot(año, macro, crudo, brent_lp=None):
    """Margen spot del año / margen spot 2026E. Renta = PARTE_RENTA × (FRA efectivo / FRA 2026) × (Brent / Brent 2026)."""
    r = REGIMEN[macro]
    t = año - (AÑO_0 + 1)
    if r["fra_congelado"]:
        uplift = 1.0
    else:
        uplift = fra_efectivo(año) / fra_efectivo(2026)
    renta = PARTE_RENTA_SPOT * uplift * brent_año(crudo, t, brent_lp) / BRENT_2026
    return r["spot"] * ((1 - PARTE_RENTA_SPOT) + renta) * r["extra"]


def ebitda_bloque(b, año, macro, crudo, brent_lp=None):
    r = REGIMEN[macro]
    if b["tipo"] == "bess":
        if año < b["cod"]:
            return 0.0
        base = b["ebitda_desde"]
        return base if año <= b["vence"] else base * b["post"]
    if b["tipo"] == "spot":
        return b["ebitda"] * factor_spot(año, macro, crudo, brent_lp)
    if b["tipo"] == "hidro":
        if b["vence"] is not None and año > b["vence"]:
            return b["ebitda"] * b["post"]
        return b["ebitda"] * r["hidro"]
    # contratos en USD (PPA térmico, renovables): se honran en los tres escenarios (los PPA en USD se pagaron en
    # USD aun en 2019-2023); al vencer pasan a vender a precio de mercado → post × margen del contrato, y ese
    # margen de mercado sigue al régimen del escenario igual que el spot.
    if b["vence"] is not None and año > b["vence"]:
        return b["ebitda"] * b["post"] * factor_spot(año, macro, crudo, brent_lp)
    return b["ebitda"]


def capex_mant(empresa):
    return sum(b["mw"] * CAPEX_MANT_KUSD_MW[b["tipo"]] / 1000 for b in BLOQUES[empresa])


def ebitda_2026(empresa):
    return sum(b["ebitda"] for b in BLOQUES[empresa])


def dcf_generacion(empresa, macro, crudo, tasa_fn, rp1=None, rp_lp=None, brent_lp=None, detalle=False):
    """DCF por contrato de la generación de `empresa` (USD M de EV).

    tasa_fn(rp_pb) -> WACC del año. Años 2027-2041 explícitos (la senda de riesgo país converge en 5 años y queda
    en el largo plazo); terminal con todos los contratos vencidos (estado post-contrato) creciendo al 2%.
    Capital de trabajo: cuentas por cobrar a CAMMESA = ingresos × días / 365; el año 1 lleva el salto de días del
    escenario respecto de 2026E (46 días).
    """
    esc = ESCENARIOS[macro]
    rp1 = esc["rp1"] if rp1 is None else rp1
    rp_lp = esc["rp_lp"] if rp_lp is None else rp_lp
    rps = crp_path(rp1, rp_lp) + [rp_lp] * (HORIZONTE - 5)
    capm = capex_mant(empresa)
    k_ing = INGRESOS_SOBRE_EBITDA[empresa]
    cxc_prev = ebitda_2026(empresa) * k_ing * DIAS_CAMMESA["base"] / 365
    factor, pv, filas = 1.0, 0.0, []
    for t in range(HORIZONTE):
        año = AÑO_0 + 1 + t
        eb = sum(ebitda_bloque(b, año, macro, crudo, brent_lp) for b in BLOQUES[empresa])
        cxc = eb * k_ing * DIAS_CAMMESA[macro] / 365
        dwc = cxc - cxc_prev
        cxc_prev = cxc
        capg = CAPEX_CRECIMIENTO[empresa].get(año, 0.0)
        imp = TASA_IMP * max(0.0, eb - capm)
        f = eb - imp - capm - capg - dwc
        r = tasa_fn(rps[t])
        factor *= 1 + r
        pv += f / factor
        filas.append(dict(año=año, ebitda=eb, fcf=f, rp=rps[t], wacc=r, dwc=dwc))
    # terminal: el año siguiente al horizonte, todos los contratos vencidos (2042 > 2041)
    año_t = AÑO_0 + HORIZONTE + 1
    eb_t = sum(ebitda_bloque(b, año_t, macro, crudo, brent_lp) for b in BLOQUES[empresa])
    f_t = eb_t - TASA_IMP * max(0.0, eb_t - capm) - capm
    r_t = tasa_fn(rp_lp)
    tv = f_t * (1 + G) / (r_t - G) / factor
    ev = pv + tv
    if detalle:
        return dict(ev=ev, pct_terminal=tv / ev, filas=filas, ebitda_terminal=eb_t, fcf_terminal=f_t, capex_mant=capm)
    return ev


def ebitda_mid(empresa):
    """EBITDA de generación de mitad de ciclo: 2027 con macro Base y Brent Base (70) todo el año."""
    return sum(ebitda_bloque(b, AÑO_0 + 1, "base", "base", brent_lp=E.DECK["base"]) for b in BLOQUES[empresa])


# ================================================================== COMPARABLES DE GENERACIÓN
# EV/EBITDA TTM (stockanalysis.com, páginas de estadísticas consultadas el 30-nov-2026). Talen (36,9x) excluida:
# EBITDA TTM deprimido por adquisiciones, múltiplo no representativo.
COMPS_GEN = {
    #  nombre:              (EV/EBITDA, deuda neta/EBITDA, país, grupo)
    "Vistra (VST)":          (7.71, 2.77, "US", "generación EE.UU."),
    "NRG Energy (NRG)":      (10.40, 5.28, "US", "generación EE.UU."),
    "Constellation (CEG)":   (11.24, 2.43, "US", "generación EE.UU."),
    "Enel Chile (ENIC)":     (8.02, 3.26, "CL", "Latam"),
    "Engie Brasil (EGIE3)":  (7.99, 4.13, "BR", "Latam"),
    "Auren (AURE3)":         (9.16, 6.52, "BR", "Latam"),
    "Celsia (CELSIA)":       (7.97, 3.88, "CO", "Latam"),
}
CRP_PAIS = {"US": 0.0, "BR": 0.0324, "CL": 0.0110, "CO": 0.0285, "MX": 0.0246}


def comps_gen_ajustados(beta, ke_ar):
    """Múltiplo de cada par escalado por el diferencial de Ke (misma beta de la empresa argentina)."""
    out = {}
    for n, (m, dn, pais, grupo) in COMPS_GEN.items():
        ke_p = RF + beta * ERP + CRP_PAIS[pais]
        out[n] = multiplo_ajustado_por_pais(m, ke_p, ke_ar, G)
    return out


# ================================================================== DATOS DE MERCADO Y BALANCE (las dos)
TC_BALANCE_SEP26 = 1508.0         # ARS/USD, Anexo G de los estados de CEPU (30-sep-2026)

EMPRESAS = {
    "CEPU": dict(
        precio_adr=10.95, precio_local=1876.0, ratio=10,           # 27-nov-2026; 1 ADS = 10 acciones (20-F 2025)
        acciones=1_498_245_000,                                    # en circulación 30-sep-26 (1.513,8 M emitidas − cartera)
        deuda=681.5, caja=337.8,                                   # USD M, 30-sep-2026 (call 3T26)
        minoritarios=109_899_065 / TC_BALANCE_SEP26 / 1000,        # ARS miles → USD M
        # activos que no son generación, a valor de libros (segmentos al 30-sep-26, ARS → USD a 1.508)
        forestal=(472_628_935 - 62_548_944) / TC_BALANCE_SEP26 / 1000,
        petroleo=(102_080_447 - 14_569_268) / TC_BALANCE_SEP26 / 1000,
        asociadas=57_045_268 / TC_BALANCE_SEP26 / 1000,
        mw=6933.0,                                                 # instalados dic-2025 (20-F); baterías en obra aparte
        ebitda_ltm=480.3, ebitda_9m26=451.0, ebitda_4t26_guia=77.5,   # 4T26: guía 75-80 (call 3T26)
        no_generacion_9m26=451.0 * (1 - 659_753_383 / 653_731_981),   # forestal + petróleo + otros (negativo)
        ebitda_gen_ltm=None, ebitda_gen_2026e=None,                # se calculan abajo
    ),
    "PAM": dict(
        precio_adr=63.21, precio_local=4500.0, ratio=25,           # 27-nov-2026; 1 ADS = 25 acciones (20-F 2025)
        acciones=1_343_600_000,                                    # 30-oct-2026 (comunicado 3T26)
        deuda=2766.0, caja=1035.0,                                 # USD M consolidado NIIF, 30-sep-2026
        deuda_neta_cteb=58.0,                                      # CTEB al 50% (su EBITDA entra en generación)
        minoritarios=13.0,
        mw=5207.0 - 848.0 / 2,                                     # 5.207 instalados con CTEB al 100% → atribuibles
        ebitda_gen_9m26=459.0, ebitda_gen_4t25=111.0, ebitda_gen_9m25=361.0,
        ebitda_up_9m26=455.0, ebitda_up_4t25=77.0,
    ),
}
CEPU, PAM = EMPRESAS["CEPU"], EMPRESAS["PAM"]
CEPU["ebitda_gen_9m26"] = CEPU["ebitda_9m26"] - CEPU["no_generacion_9m26"]
CEPU["ebitda_gen_ltm"] = CEPU["ebitda_ltm"] - CEPU["no_generacion_9m26"]          # LTM reportado sin forestal/petróleo
CEPU["ebitda_gen_2026e"] = CEPU["ebitda_gen_9m26"] + CEPU["ebitda_4t26_guia"]
PAM["ebitda_gen_ltm"] = PAM["ebitda_gen_9m26"] + PAM["ebitda_gen_4t25"]
PAM["ebitda_gen_2026e"] = PAM["ebitda_gen_9m26"] + PAM["ebitda_gen_4t25"] * PAM["ebitda_gen_9m26"] / PAM["ebitda_gen_9m25"]

# Participaciones de PAM a mercado (27-nov-2026)
TGS = dict(precio_adr=20.42, acciones=752_760_000, ratio=5, participacion=0.269)      # % ajustado por tenencia (6-K)
TRAN = dict(precio_local=2466.0, acciones=444_673_795, participacion=0.263)           # TRAN.BA en ARS ÷ CCL
# Resto del SOTP de PAM (USD M). Upstream: NAV con el deck de contexto_energia (función nav_upstream_pam).
PAM_OTROS = dict(
    petroquimica=75.0,        # 5x un EBITDA de mitad de ciclo de USD 15 M (2025 negativo, 9M26 29) — supuesto
    urea_fepasa=300.0,        # a costo: capex del 3T26 en holding USD 297 M (decisión final de inversión jul-2026)
    otras_asociadas=250.0,    # VMOS 9%, SESA, SMP a costo de aportes — supuesto (asociadas +349 M en 9M26)
    costo_holding_anual=-48.0,  # "Pampa stand-alone, other companies & adj." −36 en 9M26 → anual
)
PAM_UPSTREAM = dict(
    # reservas 1P dic-2025 (20-F 2025): 57,0 MMboe líquidos + 238,9 MMboe gas = 295,8; desarrolladas 159,7
    res_liq=57.0, res_gas=238.9,
    prod_liq_año=21.7 * 365 / 1000, prod_gas_año=80.9 * 365 / 1000,     # 9M26: 21,7 y 80,9 kboe/d
    descuento_crudo=7.3,      # 3T26: realizado sin cobertura 84,0 vs Brent 91,3
    take_crudo=0.15, costo_crudo=18.9,   # calibrado: EBITDA crudo 3T26 sin cobertura (51 + 60) / 2,12 MMbbl
    take_gas=0.12, costo_gas=9.3,        # calibrado: EBITDA gas 3T26 119 / 7,34 MMboe a USD 5,0/MMBtu
    capex_dev_liq=4.3, capex_dev_gas=2.0,
    inventario_x_1p=1.0, riesgo_inventario=0.25, timing_inventario=0.6,
)


def costo_holding_pv(tasa):
    return PAM_OTROS["costo_holding_anual"] * (1 - TASA_IMP) / (tasa - G)


def tgs_mercado():
    return TGS["precio_adr"] * TGS["acciones"] / TGS["ratio"] / 1e6 * TGS["participacion"]


def tran_mercado():
    return TRAN["precio_local"] / CCL * TRAN["acciones"] / 1e6 * TRAN["participacion"]


def netback_crudo(brent):
    u = PAM_UPSTREAM
    return (brent - u["descuento_crudo"]) * (1 - u["take_crudo"]) - u["costo_crudo"]


def netback_gas(precio_mmbtu):
    u = PAM_UPSTREAM
    return precio_mmbtu * MMBTU_POR_BOE * (1 - u["take_gas"]) - u["costo_gas"]


def nav_upstream_pam(tasa, brent, gas):
    """NAV de reservas 1P (E.nav_reservas, mismo motor que YPF/VIST) + inventario arriesgado. USD M."""
    u = PAM_UPSTREAM
    nav_liq = E.nav_reservas(u["res_liq"], u["prod_liq_año"], netback_crudo(brent), tasa, u["capex_dev_liq"])
    nav_gas = E.nav_reservas(u["res_gas"], u["prod_gas_año"], netback_gas(gas), tasa, u["capex_dev_gas"])
    inv = (nav_liq + nav_gas) * u["inventario_x_1p"] * u["riesgo_inventario"] * u["timing_inventario"]
    return dict(liquidos=nav_liq, gas=nav_gas, inventario=inv, total=nav_liq + nav_gas + inv)


# ================================================================== TASAS DE CADA EMPRESA (un solo lugar)
# λ y spread de la ON / EMBI (ver .md). Kd_t = RF + ratio × RP_t.
TASAS = {
    # CEPU: λ 0,90 — ingresos en USD por la Res. 400/25 y ON Clase F a 6,09% (6-oct-26, EMBI 573, UST 4,16 → 0,34);
    # contraparte CAMMESA (Estado) y 100% mercado local: no baja más.
    "CEPU": dict(lam=0.90, kd_ratio=0.34),
    # PAM: λ 0,80 — exporta gas/crudo, 75% de la deuda en ley NY; ON 2037 al 7,75% (10-nov-25, EMBI 599, UST 4,11
    # → 0,61). Igual que YPF: 0,80.
    # Beta: la generación de PAM se descuenta con la beta Power (misma que CEPU) y el upstream con la beta E&P
    # (Damodaran ene-2026, 0,56), ambas reapalancadas con la estructura de PAM: cada parte a su riesgo (SOTP).
    "PAM": dict(lam=0.80, kd_ratio=0.61, beta_u_up=E.BETA_U_EYP),
}


def cap_usd(emp):
    e = EMPRESAS[emp]
    return e["precio_adr"] * e["acciones"] / e["ratio"] / 1e6


def beta_emp(emp, beta_u=None):
    beta_u = BETA_U_POWER if beta_u is None else beta_u
    e = EMPRESAS[emp]
    return beta_reapalancada(beta_u, e["deuda"], cap_usd(emp), TASA_IMP)


def wacc_fn(emp, beta_u=None):
    e, t = EMPRESAS[emp], TASAS[emp]
    b = beta_emp(emp, beta_u)
    cap = cap_usd(emp)

    def f(rp):
        k = ke_usd(RF, b, ERP, rp, t["lam"])
        return wacc(k, RF + t["kd_ratio"] * rp / 10000, e["deuda"], cap, TASA_IMP)
    return f


def ke_fn(emp, beta_u=None):
    b, t = beta_emp(emp, beta_u), TASAS[emp]
    return lambda rp: ke_usd(RF, b, ERP, rp, t["lam"])


# ================================================================== COMPARACIÓN CRUZADA
def comparacion_cruzada():
    """EV/MW y EV/EBITDA de generación: CEPU (precio de mercado) contra la generación implícita dentro de PAM
    (precio de PAM menos todo lo que no es generación). Lo que no es generación en PAM se valúa así:
    TGS y Transener a MERCADO; upstream a NAV de reservas con el caso Base/Base (macro Base, Brent 70, gas 4,2,
    WACC de PAM con el riesgo país de largo plazo del Base); petroquímica, urea y otras asociadas como en el SOTP;
    costo de holding capitalizado. Sensibilidad: upstream con el NAV Bear/Bear y Bull/Bull."""
    c, p = CEPU, PAM
    cap_c = cap_usd("CEPU")
    ev_c = cap_c + c["deuda"] - c["caja"] + c["minoritarios"]
    no_gen_c = c["forestal"] + c["petroleo"] + c["asociadas"]
    ev_gen_c = ev_c - no_gen_c

    cap_p = cap_usd("PAM")
    ev_p = cap_p + p["deuda"] - p["caja"] + p["deuda_neta_cteb"] + p["minoritarios"]
    w_up, w_gen = wacc_fn("PAM", TASAS["PAM"]["beta_u_up"]), wacc_fn("PAM")
    r_lp = {k: w_up(v["rp_lp"]) for k, v in ESCENARIOS.items()}
    nav = {k: nav_upstream_pam(r_lp[k], E.DECK[k], GAS_DECK[k])["total"] for k in ("bear", "base", "bull")}
    corp = costo_holding_pv(w_gen(ESCENARIOS["base"]["rp_lp"]))
    fijos = tgs_mercado() + tran_mercado() + PAM_OTROS["petroquimica"] + PAM_OTROS["urea_fepasa"] + \
        PAM_OTROS["otras_asociadas"] + corp

    def implicita(nav_up):
        return ev_p - fijos - nav_up

    ev_gen_p = implicita(nav["base"])
    filas = {
        "CEPU (mercado)": dict(ev_gen=ev_gen_c, mw=c["mw"], ebitda_ltm=c["ebitda_gen_ltm"], ebitda_2026e=c["ebitda_gen_2026e"]),
        "PAM: generación implícita": dict(ev_gen=ev_gen_p, mw=p["mw"], ebitda_ltm=p["ebitda_gen_ltm"], ebitda_2026e=p["ebitda_gen_2026e"]),
    }
    for f in filas.values():
        f["ev_mw_kusd"] = f["ev_gen"] / f["mw"] * 1000
        f["ev_ebitda_ltm"] = f["ev_gen"] / f["ebitda_ltm"]
        f["ev_ebitda_2026e"] = f["ev_gen"] / f["ebitda_2026e"]
    sens = {}
    for k in ("bear", "bull"):
        v = implicita(nav[k])
        sens[k] = dict(nav_upstream=nav[k], ev_gen=v, ev_mw_kusd=v / p["mw"] * 1000, ev_ebitda_ltm=v / p["ebitda_gen_ltm"],
                       ev_ebitda_2026e=v / p["ebitda_gen_2026e"])
    # qué precio de PAM haría que su generación cotice al mismo EV/EBITDA 2026E que CEPU
    m_c = filas["CEPU (mercado)"]["ev_ebitda_2026e"]
    ev_p_par = fijos + nav["base"] + m_c * p["ebitda_gen_2026e"]
    precio_par = (ev_p_par - (p["deuda"] - p["caja"] + p["deuda_neta_cteb"] + p["minoritarios"])) / (p["acciones"] / p["ratio"]) * 1e6
    puente = dict(ev_total_cepu=ev_c, forestal=c["forestal"], petroleo=c["petroleo"], asociadas=c["asociadas"],
                  ev_total_pam=ev_p, tgs=tgs_mercado(), transener=tran_mercado(), upstream_nav_base=nav["base"],
                  petroquimica=PAM_OTROS["petroquimica"], urea=PAM_OTROS["urea_fepasa"], otras=PAM_OTROS["otras_asociadas"],
                  costo_holding=corp)
    return dict(fecha_corte=FECHA_CORTE, filas=filas, sensibilidad_upstream=sens, puente=puente,
                precio_pam_a_multiplo_cepu=precio_par, ratio_ev_mw=filas["PAM: generación implícita"]["ev_mw_kusd"] / filas["CEPU (mercado)"]["ev_mw_kusd"])


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    print(f"=== contexto de generación — corte {FECHA_CORTE} ===")
    for e in ("CEPU", "PAM"):
        print(f"{e}: cap USD {cap_usd(e):,.1f} M | beta {beta_emp(e):.3f} | EBITDA bloques 2026E {ebitda_2026(e):.1f} "
              f"| mid-cycle 2027 {ebitda_mid(e):.1f} | capex mant {capex_mant(e):.1f}")
    print("CEPU EBITDA gen LTM %.1f | 2026E %.1f ; PAM LTM %.1f | 2026E %.1f" % (
        CEPU["ebitda_gen_ltm"], CEPU["ebitda_gen_2026e"], PAM["ebitda_gen_ltm"], PAM["ebitda_gen_2026e"]))
    for a in range(2026, 2031):
        print(f"  {a}: FRA efectivo {fra_efectivo(a):.4f} | factor spot base/base {factor_spot(a, 'base', 'base') if a > 2026 else 1:.3f}"
              f" | bear {factor_spot(a, 'bear', 'base') if a > 2026 else 1:.3f} | bull/bull {factor_spot(a, 'bull', 'bull') if a > 2026 else 1:.3f}")
    print(f"TGS 26,9% a mercado USD {tgs_mercado():,.1f} M | Transener 26,3% USD {tran_mercado():,.1f} M")
    cc = comparacion_cruzada()
    for n, f in cc["filas"].items():
        print(f"  {n:26} EV gen {f['ev_gen']:8,.1f} | MW {f['mw']:7,.1f} | EV/MW USD {f['ev_mw_kusd']:6,.1f} mil | "
              f"EV/EBITDA LTM {f['ev_ebitda_ltm']:.2f}x | 2026E {f['ev_ebitda_2026e']:.2f}x")
    for k, s in cc["sensibilidad_upstream"].items():
        print(f"  PAM con upstream {k}: NAV {s['nav_upstream']:,.0f} → EV gen {s['ev_gen']:,.0f} | EV/MW {s['ev_mw_kusd']:.0f} | "
              f"EV/EBITDA 2026E {s['ev_ebitda_2026e']:.2f}x")
    print("  puente:", {k: round(v, 1) for k, v in cc["puente"].items()})
    print(f"  PAM al EV/EBITDA 2026E de CEPU valdría USD {cc['precio_pam_a_multiplo_cepu']:.2f} por ADR (precio {PAM['precio_adr']})")
    json.dump(cc, open(os.path.join(AQUI, "comparacion-generacion.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print("comparacion-generacion.json escrito")
