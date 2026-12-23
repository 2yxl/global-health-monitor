"""Refresh data.js with the latest WHO tuberculosis figures.

Keep this file in the same folder as data.js. Needs only Python 3.9+.
"""
import json
import re
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

# Which number in each COUNTRY_ROWS row is TB incidence per 100,000 people?
# Count from 0 (first number = 0). None = leave the rows alone and only
# write the figures to window.WHO_TB.
TB_COLUMN = None

DATA_FILE = Path(__file__).resolve().parent / "data.js"
WHO_URL = "https://ghoapi.azureedge.net/api/MDG_0000000020"
MIN_COUNTRIES = 150  # fewer than this means the WHO response is incomplete

# WHO uses 3-letter country codes, data.js uses 2-letter ones (AFG -> AF).
ISO3_TO_ISO2 = {code[:3]: code[3:] for code in """
AFGAF AGOAO ALBAL ANDAD AREAE ARGAR ARMAM ATGAG AUSAU AUTAT AZEAZ BDIBI
BELBE BENBJ BFABF BGDBD BGRBG BHRBH BHSBS BIHBA BLRBY BLZBZ BOLBO BRABR
BRBBB BRNBN BTNBT BWABW CAFCF CANCA CHECH CHLCL CHNCN CIVCI CMRCM CODCD
COGCG COKCK COLCO COMKM CPVCV CRICR CUBCU CYPCY CZECZ DEUDE DJIDJ DMADM
DNKDK DOMDO DZADZ ECUEC EGYEG ERIER ESPES ESTEE ETHET FINFI FJIFJ FRAFR
FSMFM GABGA GBRGB GEOGE GHAGH GINGN GMBGM GNBGW GNQGQ GRCGR GRDGD GTMGT
GUYGY HKGHK HNDHN HRVHR HTIHT HUNHU IDNID INDIN IRLIE IRNIR IRQIQ ISLIS
ISRIL ITAIT JAMJM JORJO JPNJP KAZKZ KENKE KGZKG KHMKH KIRKI KNAKN KORKR
KWTKW LAOLA LBNLB LBRLR LBYLY LCALC LKALK LSOLS LTULT LUXLU LVALV MACMO
MARMA MCOMC MDAMD MDGMG MDVMV MEXMX MHLMH MKDMK MLIML MLTMT MMRMM MNEME
MNGMN MOZMZ MRTMR MUSMU MWIMW MYSMY NAMNA NERNE NGANG NICNI NIUNU NLDNL
NORNO NPLNP NRUNR NZLNZ OMNOM PAKPK PANPA PERPE PHLPH PLWPW PNGPG POLPL
PRIPR PRKKP PRTPT PRYPY PSEPS QATQA ROURO RUSRU RWARW SAUSA SDNSD SENSN
SGPSG SLBSB SLESL SLVSV SMRSM SOMSO SRBRS SSDSS STPST SURSR SVKSK SVNSI
SWESE SWZSZ SYCSC SYRSY TCDTD TGOTG THATH TJKTJ TKMTM TLSTL TONTO TTOTT
TUNTN TURTR TUVTV TZATZ UGAUG UKRUA URYUY USAUS UZBUZ VCTVC VENVE VNMVN
VUTVU WSMWS YEMYE ZAFZA ZMBZM ZWEZW
""".split()}

# name|ISO2|region|profile|1,2,3
ROW = re.compile(
    r"(\|([A-Z]{2})\|[^|\n]*\|[^|\n]*\|)(-?\d+(?:\.\d+)?(?:,-?\d+(?:\.\d+)?)*)"
)


def fetch_json(url, attempts=3):
    request = urllib.request.Request(url, headers={"User-Agent": "GlobalHealthMonitor/1.0"})
    for attempt in range(1, attempts + 1):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return json.load(response)
        except (OSError, ValueError) as error:
            if attempt == attempts:
                raise RuntimeError(f"could not download {url}: {error}") from error
            time.sleep(5 * attempt)


def latest_tb_by_country(payload):
    """Return {iso2: {"value": ..., "year": ...}} using each country's newest year."""
    latest = {}
    for row in payload.get("value", []):
        iso2 = ISO3_TO_ISO2.get(row.get("SpatialDim"))
        value, year = row.get("NumericValue"), row.get("TimeDim")
        if iso2 is None or value is None or year is None:
            continue
        if iso2 not in latest or int(year) > latest[iso2]["year"]:
            latest[iso2] = {"value": float(f"{value:g}"), "year": int(year)}
    if len(latest) < MIN_COUNTRIES:
        raise RuntimeError(f"WHO returned only {len(latest)} countries")
    return dict(sorted(latest.items()))


def update_rows(content, tb):
    """Write TB figures into TB_COLUMN of every COUNTRY_ROWS row."""
    start = re.search(r"window\.COUNTRY_ROWS\s*=", content)
    if not start:
        raise RuntimeError("window.COUNTRY_ROWS not found in data.js")
    following = re.search(r"\bwindow\.\w+\s*=", content[start.end():])
    end = start.end() + following.start() if following else len(content)
    missing = []

    def replace(match):
        prefix, iso2, metrics = match.groups()
        numbers = metrics.split(",")
        if TB_COLUMN >= len(numbers):
            raise RuntimeError(f"TB_COLUMN={TB_COLUMN}, but {iso2} has {len(numbers)} numbers")
        if iso2 not in tb:
            missing.append(iso2)
            return match.group(0)
        numbers[TB_COLUMN] = f"{tb[iso2]['value']:g}"
        return prefix + ",".join(numbers)

    rows, count = ROW.subn(replace, content[start.end():end])
    if count == 0:
        raise RuntimeError("no country rows recognised in window.COUNTRY_ROWS")
    print(f"Updated {count - len(missing)} of {count} country rows.")
    if missing:
        print("No WHO figure, existing value kept:", ", ".join(missing))
    return content[:start.end()] + rows + content[end:]


def set_variable(content, name, value):
    """Set window.<name> to a string or flat object, adding it if absent."""
    line = f"window.{name}={json.dumps(value, separators=(',', ':'))};"
    pattern = rf"window\.{name}\s*=\s*(?:\"[^\"]*\"|'[^']*'|\{{[^;]*\}})\s*;"
    content, count = re.subn(pattern, lambda _: line, content)
    if count == 0:
        if re.search(rf"window\.{name}\s*=", content):
            raise RuntimeError(f"window.{name} has an unexpected format in data.js")
        content = content.rstrip() + "\n" + line + "\n"
    return content


def main():
    content = DATA_FILE.read_text(encoding="utf-8")
    tb = latest_tb_by_country(fetch_json(WHO_URL))
    print(f"Loaded WHO TB figures for {len(tb)} countries.")

    if TB_COLUMN is not None:
        content = update_rows(content, tb)
    content = set_variable(content, "WHO_TB", tb)
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    content = set_variable(content, "BASELINE_AT", now)

    # Reached only if everything above worked, so a failure never alters data.js.
    DATA_FILE.write_text(content, encoding="utf-8")
    print(f"Updated {DATA_FILE.name} at {now}")


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, OSError) as error:
        sys.exit(f"ERROR: {error}")
