"""Refresh data.js with the latest WHO tuberculosis figures and the WHO, CDC and NIH headlines.

Keep this file in the same folder as data.js. Needs only Python 3.9+.

    python3 daily_update.py               update data.js
    python3 daily_update.py --dry-run     show the headlines without changing data.js

The jobs are independent: if one fails, the others are still saved.
  1. Tuberculosis: window.WHO_TB (and COUNTRY_ROWS, if TB_COLUMN is set).
  2. Headlines: window.HEALTH_NEWS = [{title, source, date, url}, ...], newest first.
       WHO  its news and Disease Outbreak News services (JSON). Its RSS file is only the reserve: it still answers, but it
            stopped in 2020 and shows old stories with new dates, so an entry counts only if the date in its address agrees.
       CDC  Newsroom RSS feed
       NIH  News Releases RSS feed, whose dates are written in a form of their own (Fri, 10/23/2026 - 13:00)
     Every address is tried three times. If a source still cannot be read, its headlines from the last run stay.
  3. window.BASELINE_AT is set whenever at least one source was read.
"""
import html
import json
import os
import re
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlsplit

# ---------- settings: tuberculosis ----------

# Which number in each COUNTRY_ROWS row is TB incidence per 100,000 people?
# Count from 0 (first number = 0). None = leave the rows alone and only
# write the figures to window.WHO_TB.
# (In data.js the order is TB, HIV, hepatitis B, hepatitis C, malaria, dengue, so TB is 0.)
TB_COLUMN = None

DATA_FILE = Path(__file__).resolve().parent / "data.js"
WHO_URL = "https://ghoapi.azureedge.net/api/MDG_0000000020"
MIN_COUNTRIES = 150  # fewer than this means the WHO response is incomplete

# ---------- settings: headlines ----------
WHO_NEWS, WHO_OUTBREAKS, CDC_NEWS, NIH_NEWS = 3, 2, 3, 3  # headlines from each source: 11 in all
MAX_AGE_DAYS = 180  # older stories are not news
PAUSE = 5  # seconds before a second try, then twice that
START, END = "/* HEALTH_NEWS: written by daily_update.py */", "/* end of HEALTH_NEWS */"

WHO_API = ("https://www.who.int/api/news/{kind}?sf_culture=en&$orderby=PublicationDateAndTime%20desc&$top=10"
           "&$select=Title,ItemDefaultUrl,PublicationDateAndTime")
WHO_RSS = "https://www.who.int/rss-feeds/news-english.xml"
CDC_RSS = "https://tools.cdc.gov/api/v2/resources/media/132608.rss"
NIH_RSS = "https://www.nih.gov/news-releases/feed.xml"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; GlobalHealthMonitor/1.0; +https://globalhealthmonitor.org)",
           "Accept": "application/rss+xml, application/xml, application/json, text/xml;q=0.9, */*;q=0.8",
           "Accept-Language": "en-US,en;q=0.9"}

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


# ---------- tuberculosis ----------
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


# ---------- headlines ----------
def get(url, method="GET", attempts=3):
    """The body and final address of a page. A busy or slow server gets three chances."""
    for attempt in range(1, attempts + 1):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS, method=method), timeout=30) as r:
                return r.read(), r.geturl()
        except OSError:
            if attempt == attempts:
                raise
            time.sleep(PAUSE * attempt)


def official(url, source):
    """True for a secure address on the agency's own site."""
    parts, home = urlsplit(url), {"WHO": "who.int", "CDC": "cdc.gov", "NIH": "nih.gov"}.get(source, "?")
    host = parts.hostname or ""
    return parts.scheme == "https" and (host == home or host.endswith("." + home))


def item(title, source, when, url):
    """One headline, or None if a part is missing, too old, dated in the future or not on the agency's site."""
    title = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", title or ""))).strip()
    if when.tzinfo is None:
        when = when.replace(tzinfo=timezone.utc)
    now = datetime.now(timezone.utc)
    if not title or not official(url, source) or not now - timedelta(days=MAX_AGE_DAYS) <= when <= now + timedelta(days=1):
        return None
    return {"title": title, "source": source, "date": when.astimezone(timezone.utc).date().isoformat(), "url": url}


def who(kind, page, count):
    rows, found = json.loads(get(WHO_API.format(kind=kind))[0])["value"], []
    for r in rows:
        when = datetime.fromisoformat(r["PublicationDateAndTime"][:19]).replace(tzinfo=timezone.utc)
        found.append(item(r["Title"], "WHO", when, "https://www.who.int" + page + r["ItemDefaultUrl"]))
    return [x for x in found if x][:count]


def local(node):
    """An element's name without its namespace: {http://www.w3.org/2005/Atom}link becomes link."""
    return node.tag.rsplit("}", 1)[-1].lower() if isinstance(node.tag, str) else ""


def read_date(text):
    """A date as feeds write it: standard RSS, ISO (Atom), or NIH's own 'Fri, 10/23/2026 - 13:00'."""
    text = (text or "").strip()
    us = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})(?:\s*-\s*(\d{1,2}):(\d{2}))?", text)
    if us:
        month, day, year, hour, minute = (int(x or 0) for x in us.groups())
        return datetime(year, month, day, hour, minute, tzinfo=timezone(timedelta(hours=-5))).replace(tzinfo=timezone.utc)
    if re.match(r"\d{4}-\d\d-\d\d", text):
        return datetime.fromisoformat(text[:19]).replace(tzinfo=timezone.utc)
    return parsedate_to_datetime(text)


def feed(url, source):
    """The usable entries of an RSS or Atom feed, newest first, whatever namespaces it uses."""
    found = []
    for node in ET.fromstring(get(url)[0].strip()).iter():
        if local(node) not in ("item", "entry"):
            continue
        parts = {}
        for child in node:
            name = local(child)
            text = "".join(child.itertext()).strip() or child.get("href", "")
            if text and name not in parts:  # the first one counts: media:title and the like come later
                parts[name] = text
        try:
            when = read_date(parts.get("pubdate") or parts.get("published") or parts.get("updated") or parts.get("date"))
        except (TypeError, ValueError):
            continue  # an entry without a readable date
        found.append(item(parts.get("title"), source, when, parts.get("link", "").replace("http://", "https://", 1)))
    return sorted((x for x in found if x), key=lambda x: x["date"], reverse=True)


def who_reserve(count):
    """WHO's RSS file, minus every entry whose address carries another date than the feed claims."""
    good = []
    for x in feed(WHO_RSS, "WHO"):
        day = re.search(r"/(\d\d)-(\d\d)-(\d{4})-", x["url"])
        if day and x["date"] == "-".join(reversed(day.groups())):
            good.append(x)
    return good[:count]


def cdc(count):
    found = feed(CDC_RSS, "CDC")[:count]
    for x in found:  # the feed links to a forwarding address; use the article's own where possible
        try:
            final = get(x["url"], "HEAD", 1)[1]
            if official(final, "CDC"):
                x["url"] = final
        except Exception:
            pass
    return found


def block_of(text):
    return re.search(re.escape(START) + r".*?" + re.escape(END), text, re.S)


def previous(text):
    """The headlines written by the last run."""
    try:
        found = re.search(r"window\.HEALTH_NEWS\s*=\s*(\[.*\]);", block_of(text).group(0), re.S)
        return [x for x in json.loads(found.group(1)) if official(x["url"], x["source"])]
    except Exception:
        return []


def collect(old):
    """The newest headlines, and whether any source could be read."""
    news, reached = [], False
    for source, jobs in (("WHO", [lambda: who("newsitems", "/news/item", WHO_NEWS),
                                  lambda: who("diseaseoutbreaknews", "/emergencies/disease-outbreak-news/item", WHO_OUTBREAKS)]),
                         ("CDC", [lambda: cdc(CDC_NEWS)]),
                         ("NIH", [lambda: feed(NIH_RSS, "NIH")[:NIH_NEWS]])):
        fresh = []
        for job in jobs:
            try:
                fresh += job()
                reached = True
            except Exception as e:  # one broken source must not stop the others
                print(f"::warning::{source} could not be read ({type(e).__name__}: {e})")  # GitHub shows this in yellow
        if source == "WHO" and not fresh:
            try:
                fresh = who_reserve(WHO_NEWS)
            except Exception as e:
                print(f"WHO: the reserve feed failed too ({type(e).__name__})")
        print(f"{source}: {len(fresh)} headlines" if fresh else f"{source}: keeping the headlines from the last run")
        news += fresh or [x for x in old if x["source"] == source]
    unique = {x["url"]: x for x in news}
    return sorted(unique.values(), key=lambda x: x["date"], reverse=True), reached


def update_news(content):
    news, reached = collect(previous(content))
    rows = ",\n".join("  " + json.dumps(x, ensure_ascii=False).replace("\u2028", " ").replace("\u2029", " ").replace("</", "<\\/")
                      for x in news)
    block = START + "\nwindow.HEALTH_NEWS = [" + ("\n" + rows + "\n" if rows else "") + "];\n" + END
    old = block_of(content)
    if old:
        content = content[:old.start()] + block + content[old.end():]
    else:
        content = content.rstrip() + "\n\n" + block + "\n"
    print(f"data.js will hold {len(news)} headlines.")
    return content, reached


def update_tb(content):
    tb = latest_tb_by_country(fetch_json(WHO_URL))
    print(f"Loaded WHO TB figures for {len(tb)} countries.")
    if TB_COLUMN is not None:
        content = update_rows(content, tb)
    return set_variable(content, "WHO_TB", tb)


def main():
    raw = DATA_FILE.read_bytes().decode("utf-8")
    content = raw.replace("\r\n", "\n")
    tb_ok = True
    try:
        content = update_tb(content)
    except Exception as error:  # nothing of this half is kept, and the headlines still run
        tb_ok = False
        print(f"WARNING: tuberculosis figures not updated: {error}")
    content, news_ok = update_news(content)
    if not tb_ok and not news_ok:
        raise RuntimeError("no source could be read; data.js was left alone")
    content = set_variable(content, "BASELINE_AT", datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))

    if "--dry-run" in sys.argv:
        for x in previous(content):
            print(f"  {x['date']}  {x['source']}  {x['title']}\n              {x['url']}")
        print("Dry run: data.js was not changed.")
        return
    if "\r\n" in raw:  # keep Windows line endings if the file has them
        content = content.replace("\n", "\r\n")
    if content == raw:
        print("Nothing new; data.js is unchanged.")
        return
    draft = DATA_FILE.with_name("data.js.tmp")  # swapped in at the end, so data.js is never half written
    draft.write_bytes(content.encode("utf-8"))
    os.replace(draft, DATA_FILE)
    print(f"Updated {DATA_FILE.name}")


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, OSError) as error:
        sys.exit(f"ERROR: {error}")
