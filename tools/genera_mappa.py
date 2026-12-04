# Genera data/sicilia.js a partir dei confini ufficiali delle province (openpolis/geojson-italy, dati ISTAT, CC BY 4.0).
# Uso: python tools/genera_mappa.py limits_IT_provinces.geojson
import json, sys, math

LON0, LON1, LAT0, LAT1 = 11.85, 15.80, 36.55, 38.88
KM_TILE = 3.2
KX = 111.32 * math.cos(math.radians(37.7)) / KM_TILE      # caselle per grado di longitudine
KY = 110.95 / KM_TILE                                     # caselle per grado di latitudine
GW = math.ceil((LON1 - LON0) * KX)
GH = math.ceil((LAT1 - LAT0) * KY)
ORDER = ['PA', 'CT', 'ME', 'AG', 'CL', 'EN', 'RG', 'SR', 'TP']
NAMES = {'PA': 'Palermo', 'CT': 'Catania', 'ME': 'Messina', 'AG': 'Agrigento', 'CL': 'Caltanissetta',
         'EN': 'Enna', 'RG': 'Ragusa', 'SR': 'Siracusa', 'TP': 'Trapani'}

def proj(lon, lat):
    return ((lon - LON0) * KX, (LAT1 - lat) * KY)

def dp(pts, tol):
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a]; bx, by = pts[b]
        dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy) or 1e-9
        best, bi = -1, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            d = abs(dy * (px - ax) - dx * (py - ay)) / L
            if d > best: best, bi = d, i
        if best > tol:
            keep[bi] = True; stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]

def inside(x, y, ring):
    c = False; n = len(ring)
    for i in range(n):
        x1, y1 = ring[i]; x2, y2 = ring[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c

data = json.load(open(sys.argv[1], encoding='utf-8'))
provs = {}
for f in data['features']:
    p = f['properties']
    if p.get('reg_istat_code') != '19': continue
    g = f['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    rings = []
    for poly in polys:
        outer = poly[0]
        if all(not (LON0 <= lo <= LON1 and LAT0 <= la <= LAT1) for lo, la in outer): continue   # Pelagie: fuori
        pts = [proj(lo, la) for lo, la in outer]
        area = abs(sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))) / 2
        if area < 0.02: continue                       # scogli minuscoli
        if pts[0] == pts[-1]: pts = pts[:-1]
        h = len(pts) // 2                              # anello chiuso: si semplifica in due metà
        s = dp(pts[:h + 1], 0.04)[:-1] + dp(pts[h:] + [pts[0]], 0.04)[:-1]
        if len(s) >= 3: rings.append(s)
    provs[p['prov_acr']] = rings

grid = []
for y in range(GH):
    row = ''
    for x in range(GW):
        cx, cy = x + 0.5, y + 0.5
        ch = '.'
        for i, acr in enumerate(ORDER):
            if any(inside(cx, cy, r) for r in provs[acr]): ch = str(i); break
        row += ch
    grid.append(row)
# buchi tra i confini delle province (caselle di mare circondate da terra): diventano terra
for _ in range(2):
    for y in range(1, GH - 1):
        for x in range(1, GW - 1):
            if grid[y][x] != '.': continue
            nb = [grid[y - 1][x], grid[y + 1][x], grid[y][x - 1], grid[y][x + 1]]
            land = [c for c in nb if c != '.']
            if len(land) >= 3:
                grid[y] = grid[y][:x] + max(set(land), key=land.count) + grid[y][x + 1:]
# ogni isola deve avere almeno una casella di terra (anche se piccola)
for i, acr in enumerate(ORDER):
    for r in provs[acr]:
        mx = sum(p[0] for p in r) / len(r); my = sum(p[1] for p in r) / len(r)
        x, y = int(mx), int(my)
        if 0 <= x < GW and 0 <= y < GH and grid[y][x] == '.':
            grid[y] = grid[y][:x] + str(i) + grid[y][x + 1:]

out = {
    'gw': GW, 'gh': GH, 'lon0': LON0, 'lat1': LAT1, 'kx': round(KX, 5), 'ky': round(KY, 5), 'kmTile': KM_TILE,
    'grid': grid,
    'provinces': [{'acr': a, 'name': NAMES[a], 'rings': [[round(v, 2) for p in r for v in p] for r in provs[a]]} for a in ORDER],
    'fonte': 'Confini: openpolis/geojson-italy (ISTAT), CC BY 4.0',
}
with open('data/sicilia.js', 'w', encoding='utf-8') as fo:
    fo.write('window.SICILIA=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(GW, GH, sum(len(r) for a in ORDER for r in provs[a]), 'punti')
print('\n'.join(grid))
