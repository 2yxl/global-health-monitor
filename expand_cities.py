#!/usr/bin/env python3
"""Expand data.js to 8,000+ real cities, using GeoNames (https://www.geonames.org, CC BY 4.0).

Run it in the folder that holds data.js:

    python3 expand_cities.py              download, build and update data.js
    python3 expand_cities.py --dry-run    show the result without changing data.js

Needs Python 3.8 or newer and nothing else. The same input always gives the same output.

What is real:     city names, coordinates and populations of the added cities (GeoNames).
What is modeled:  the disease factors and PM2.5 of every city. They are NOT measurements.

The cities already in data.js are kept exactly as they are, because their figures were set one by one.
Their populations count the whole metro area, so a suburb added here is also inside its big neighbor's
number. The website knows this and counts those people only once in its totals.
Each country's first line in CITY_ROWS holds those; its second line holds the cities added here, so a
second run replaces the added cities and never touches the first set.
"""
import argparse
import hashlib
import io
import math
import os
import re
import ssl
import subprocess
import sys
import time
import unicodedata
import urllib.request
import zipfile
from collections import defaultdict

SOURCE = "https://download.geonames.org/export/dump/"
MIN_POPULATION = 45_000
MAX_PER_COUNTRY = 0  # 0 = no limit
SAME_PLACE_KM = 3    # two GeoNames entries closer than this are one place; the larger is kept
# parts of a city, and abandoned, historical or destroyed places
SKIP_FEATURES = {"PPLX", "PPLQ", "PPLH", "PPLW", "PPLCH"}


# ---------- reading ----------
def fetch(name, local):
    """Return the bytes of a GeoNames file, from disk if a path was given."""
    if local:
        with open(local, "rb") as f:
            return f.read()
    url = SOURCE + name
    print("Downloading", url)
    request = urllib.request.Request(url, headers={"User-Agent": "global-health-monitor/1.0"})
    for attempt in (1, 2, 3):
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                return response.read()
        except OSError as error:
            # Python from python.org on a Mac may not find the system's certificates. curl does, and checks them just as strictly.
            if isinstance(getattr(error, "reason", error), ssl.SSLError):
                try:
                    return subprocess.run(["curl", "-fsSL", "--max-time", "120", url], check=True, capture_output=True).stdout
                except (OSError, subprocess.CalledProcessError):
                    raise error from None
            if attempt == 3:
                raise
            time.sleep(4 * attempt)


def read_places(raw):
    """Yield populated places from cities15000 (zip or plain text)."""
    if raw[:2] == b"PK":
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            raw = z.read(next(n for n in z.namelist() if n.startswith("cities")))
    for line in raw.decode("utf-8").splitlines():
        p = line.split("\t")
        if len(p) < 15 or p[6] != "P" or p[7] in SKIP_FEATURES:
            continue
        yield {"gid": int(p[0]), "name": p[1], "lat": float(p[4]), "lng": float(p[5]),
               "iso": p[8], "admin": p[10], "pop": int(p[14] or 0)}


def block(js, name):
    m = re.search(r"window\." + name + r"=`(.*?)`", js, re.S)
    if not m:
        sys.exit(f"Could not find window.{name} in data.js. Nothing was changed.")
    return m


# ---------- helpers ----------
def slug(text):
    """Same rule as slugOf() in app.js, so no two cities of a country can share an id or a link."""
    text = unicodedata.normalize("NFD", text)
    text = re.sub("[\u0300-\u036f]", "", text).replace("ł", "l").replace("Ł", "l").lower()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def clean(name):
    """Remove the characters that separate fields in CITY_ROWS or would end the JavaScript string."""
    return re.sub(r"\s+", " ", re.sub(r"[,;:|`\\$]", " ", name)).strip()


def km(a, b):
    la, lb = math.radians(a["lat"]), math.radians(b["lat"])
    h = (math.sin((lb - la) / 2) ** 2
         + math.cos(la) * math.cos(lb) * math.sin(math.radians(b["lng"] - a["lng"]) / 2) ** 2)
    return 12742 * math.asin(min(1, math.sqrt(h)))


def metro_radius(pop):
    """How far a city's own suburbs reach, in km. Places inside it are already counted in that city."""
    return min(80, 20 + 25 * math.sqrt(pop / 1e6))


def is_same_place(p, known):
    """True if a GeoNames place is one of the hand-set cities under another name, such as New York City for New York."""
    for k in known:
        d = km(p, k)
        if d < 6 or (d < metro_radius(k["pop"]) and p["pop"] > .3 * k["pop"]):
            return True
    return False


def noise(gid, key):
    """A repeatable, roughly normal number (spread 1) made from the GeoNames id."""
    d = hashlib.sha256(f"{gid}:{key}".encode()).digest()
    return sum(d[:12]) / 255 - 6


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def fmt(v, digits):
    return f"{v:.{digits}f}".rstrip("0").rstrip(".") or "0"


# ---------- model ----------
def add_factors(city, known, country_pm):
    """Factors for cardiovascular, respiratory, metabolic and infectious disease, then PM2.5.

    Start from the four nearest hand-set cities of the same country, nearer ones counting more, then add
    a small effect of city size and a small repeatable variation, so neighbors are alike but not identical.
    """
    near = sorted((km(city, k), i) for i, k in enumerate(known))[:4]
    weights = [(1 / (d + 60), known[i]) for d, i in near]
    total = sum(w for w, _ in weights)
    size = clamp(math.log10(1e6 / city["pop"]), -1, 1)  # above 0 for smaller cities
    factors = []
    for j, (by_size, spread) in enumerate([(.03, .045), (-.02, .04), (.01, .045), (-.04, .08)]):
        value = sum(w * k["f"][j] for w, k in weights) / total
        factors.append(clamp(value * (1 + by_size * size + spread * noise(city["gid"], j)), .4, 2.2))
    pm = sum(w * (k["pm"] or country_pm) for w, k in weights) / total
    city["f"] = factors
    city["pm"] = clamp(pm * (1 - .06 * size + .09 * noise(city["gid"], "pm")), 3, 120)


def parse_line(line):
    country, rest = line.split(":", 1)
    cities = []
    for row in rest.split(";"):
        p = row.split(",")
        cities.append({"name": p[0], "lat": float(p[1]), "lng": float(p[2]), "pop": float(p[3]) * 1e6,
                       "f": [float(x) for x in p[4:8]], "pm": float(p[8]) if len(p) > 8 else None})
    return country, cities


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")  # older Windows consoles cannot print every letter
    ap = argparse.ArgumentParser(description="Expand data.js to 8,000+ real cities from GeoNames.")
    ap.add_argument("--data", default="data.js", help="path of data.js")
    ap.add_argument("--min-population", type=int, default=MIN_POPULATION)
    ap.add_argument("--cap", type=int, default=MAX_PER_COUNTRY, help="most cities per country (0 = no limit)")
    ap.add_argument("--cities", help="use a downloaded cities15000.zip instead of fetching it")
    ap.add_argument("--admin1", help="use a downloaded admin1CodesASCII.txt instead of fetching it")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    if not os.path.exists(a.data):
        sys.exit(f"{a.data} was not found. Run this in the folder that holds data.js.")
    with open(a.data, encoding="utf-8", newline="") as f:
        js = f.read()
    eol = "\r\n" if "\r\n" in js else "\n"

    iso = {}
    for row in block(js, "COUNTRY_ROWS")[1].splitlines():
        p = row.split("|")
        iso[p[1]] = p[0]
    pm_text = re.search(r'window\.COUNTRY_PM25=Object\.fromEntries\("(.*?)"', js)
    country_pm = dict(x.rsplit(":", 1) for x in pm_text[1].split(";")) if pm_text else {}

    first, kept_lines = {}, []
    for line in block(js, "CITY_ROWS")[1].splitlines():
        country, cities = parse_line(line)
        if country not in first:  # a country's later lines came from an earlier run
            first[country] = cities
            kept_lines.append(line)

    try:
        places = list(read_places(fetch("cities15000.zip", a.cities)))
        regions = {}
        for line in fetch("admin1CodesASCII.txt", a.admin1).decode("utf-8").splitlines():
            p = line.split("\t")
            regions[p[0]] = p[1]
    except (OSError, zipfile.BadZipFile, StopIteration) as e:
        sys.exit(f"Could not get the GeoNames files: {e}\nNothing was changed.")

    by_country = defaultdict(list)
    for p in places:
        if p["iso"] in iso and p["pop"] >= a.min_population:
            by_country[iso[p["iso"]]].append(p)

    added = {}
    for country in iso.values():
        known = first.get(country, [])
        used = {slug(c["name"]) for c in known}
        out, grid = [], defaultdict(list)  # the grid keeps "is anything this close?" quick
        for p in sorted(by_country[country], key=lambda c: (-c["pop"], c["gid"])):
            if a.cap and len(known) + len(out) >= a.cap:
                break
            cell = (int(p["lat"] // .1), int(p["lng"] // .1))
            close = (t for y in (-1, 0, 1) for x in (-1, 0, 1) for t in grid[cell[0] + y, cell[1] + x])
            if is_same_place(p, known) or any(km(p, t) < SAME_PLACE_KM for t in close):
                continue
            name = clean(p["name"])
            if slug(name) in used:  # a second city of that name: add its state or province
                area = p["admin"] if p["iso"] == "US" else clean(regions.get(f"{p['iso']}.{p['admin']}", ""))
                name = f"{name} ({area})"
                if not area or slug(name) in used:
                    continue
            if not slug(name):
                continue
            p["name"] = name
            used.add(slug(name))
            if known:
                add_factors(p, known, float(country_pm.get(country, 20)))
            else:
                p["f"], p["pm"] = [1, 1, 1, 1], float(country_pm.get(country, 20))
            grid[cell].append(p)
            out.append(p)
        if out:
            added[country] = out

    new_lines = [country + ":" + ";".join(
        ",".join([c["name"], fmt(c["lat"], 2), fmt(c["lng"], 2), fmt(c["pop"] / 1e6, 3),
                  *(fmt(x, 2) for x in c["f"]), fmt(c["pm"], 1)]) for c in cities)
        for country, cities in added.items()]
    old = sum(len(c) for c in first.values())
    new = sum(len(c) for c in added.values())
    total = old + new

    print(f"{old} cities kept, {new} added from GeoNames, {total} in all, {len(iso)} countries.")
    top = sorted(iso.values(), key=lambda c: -len(first.get(c, [])) - len(added.get(c, [])))[:8]
    print("Most cities:", ", ".join(f"{c} {len(first.get(c, [])) + len(added.get(c, []))}" for c in top))
    if total < 8000:
        print("Note: that is under 8,000. Try a lower --min-population, such as 30000.")

    found = block(js, "CITY_ROWS")
    js = js[:found.start(1)] + eol.join(kept_lines + new_lines) + js[found.end(1):]
    js, n = re.subn(r"(Modeled baseline for )[\d,]+( cities\.)", rf"\g<1>{total:,}\g<2>", js, count=1)
    if not n:
        print("Note: the count in the first comment was not found, so it was left alone.")
    credit = "// Names, coordinates and populations of the added cities: GeoNames (https://www.geonames.org), CC BY 4.0."
    if credit not in js:
        js = js.replace("window.CITY_ROWS=`", credit + eol + "window.CITY_ROWS=`", 1)

    if a.dry_run:
        print("Dry run: data.js was not changed.")
        return
    temp = a.data + ".tmp"
    with open(temp, "w", encoding="utf-8", newline="") as f:
        f.write(js)
    os.replace(temp, a.data)
    print(f"{a.data} updated ({len(js.encode('utf-8')) // 1024} KB).")


if __name__ == "__main__":
    main()
