# Converts output_hh.tif (ground heights) and paravaqar.geojson (OpenStreetMap) into js/par-data.js.
# Run from the project folder:  python tools/build-paravakar.py
# Local coordinates: metres, x east, z south, true scale, origin at the middle of the mapped area. Stored as tenths of a metre.
import json, math, sys
from PIL import Image

W, S, E, N = 45.3551672, 40.9595481, 45.3921606, 40.9967430
MLAT = 111132.0
MLON = 111320.0 * math.cos(math.radians((S + N) / 2))

F = json.load(open('paravaqar.geojson', encoding='utf8'))['features']
blds = [f for f in F if f['geometry']['type'] == 'Polygon' and 'building' in f['properties']]
pts = [c for f in blds for c in f['geometry']['coordinates'][0]]
LON0, LAT0 = (W + E) / 2, (S + N) / 2
X = lambda lon: (lon - LON0) * MLON
Z = lambda lat: -(lat - LAT0) * MLAT
flat = lambda ring: [round(v * 10) for c in ring for v in (X(c[0]), Z(c[1]))]

def area(ring):
    return sum(ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1] for i in range(len(ring) - 1)) / 2

b = []
for f in blds:
    ring = [(X(c[0]), Z(c[1])) for c in f['geometry']['coordinates'][0]]
    if ring[0] == ring[-1]: ring = ring[:-1]
    if len(ring) < 3: continue
    a = sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1] for i in range(len(ring))) / 2
    if a < 0: ring.reverse()
    if abs(a) < 6: continue
    p = f['properties']
    b.append([int(p.get('building:levels', 0) or 0), p.get('amenity') or (p['building'] if p['building'] != 'yes' else ''), [round(v * 10) for q in ring for v in q]])

CLASS = {'primary': 0, 'secondary': 1, 'tertiary': 1, 'unclassified': 2, 'residential': 2, 'living_street': 3, 'service': 4, 'track': 5}
r = []
for f in F:
    p = f['properties']
    if f['geometry']['type'] == 'LineString' and p.get('highway') in CLASS:
        r.append([CLASS[p['highway']], p.get('name', ''), flat(f['geometry']['coordinates'])])

wood = [flat(f['geometry']['coordinates'][0]) for f in F if f['geometry']['type'] == 'Polygon' and (f['properties'].get('natural') == 'wood' or f['properties'].get('landuse') == 'forest')]

im = Image.open('output_hh.tif')
nx, ny = im.size
px = [v for row in __import__('numpy').array(im).tolist() for v in row]
base = math.floor(min(px))
dem = {'nx': nx, 'ny': ny, 'x0': round(X(W + (E - W) / nx / 2), 2), 'dx': round((E - W) / nx * MLON, 4), 'z0': round(Z(N - (N - S) / ny / 2), 2), 'dz': round((N - S) / ny * MLAT, 4),
       'base': base, 'h': [round((v - base) * 10) for v in px]}  # row 0 is the north edge; heights in tenths of a metre above base

out = {'b': b, 'r': r, 'wood': wood, 'dem': dem, 'lat': round(LAT0, 6), 'lon': round(LON0, 6)}
open('js/par-data.js', 'w', encoding='utf8').write('/* Paravakar (Tavush): buildings, roads and woods (c) OpenStreetMap contributors, ODbL; heights from output_hh.tif. Made by tools/build-paravakar.py */\nVZ.PAR_DATA = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')

xs = [v / 10 for q in b for v in q[2][0::2]]; zs = [v / 10 for q in b for v in q[2][1::2]]
print('buildings', len(b), 'x', min(xs), max(xs), 'z', min(zs), max(zs))
print('bbox x', X(W), X(E), 'z', Z(N), Z(S), 'dem', nx, ny, dem['dx'], dem['dz'], 'base', base)
print('roads', len(r), 'woods', len(wood))
big = sorted(((abs(sum(q[2][i] * q[2][(i + 3) % len(q[2])] - q[2][(i + 2) % len(q[2])] * q[2][i + 1] for i in range(0, len(q[2]), 2))) / 200, q[2][0] / 10, q[2][1] / 10) for q in b), reverse=True)
print('largest', [(round(a), round(x), round(z)) for a, x, z in big[:12]])
print('median area', round(big[len(big) // 2][0]))
for k, n, f in r:
    if k < 2: print('road', k, n.encode('ascii', 'replace').decode(), len(f) // 2, [(f[i] // 10, f[i + 1] // 10) for i in range(0, len(f), max(2, (len(f) // 12) * 2))])
