# Makes js/par-land.js for Paravakar: what covers the ground (from an aerial picture) and the things OpenStreetMap
# knows besides houses and roads (the reservoir, its dam, the river, cemeteries, the power line, a spring).
#
#   python tools/build-par-land.py <aerial.jpg> <osm.json> [check.png]
#
# aerial.jpg: a picture of exactly the mapped box (W,S,E,N below), north up, Web-Mercator, any size, e.g.
#   https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=W,S,E,N&bboxSR=4326&imageSR=3857&size=1500,2000&format=jpg&f=image
# Only two numbers per 6 m square are kept from it: how bright the ground is and how much of it is under trees.
# osm.json: Overpass "out tags geom" for natural=water, waterway, landuse=cemetery, power, amenity in the same box.
import base64, json, math, sys
import numpy as np
from PIL import Image, ImageDraw

W, S, E, N = 45.3551672, 40.9595481, 45.3921606, 40.9967430
MLAT = 111132.0
MLON = 111320.0 * math.cos(math.radians((S + N) / 2))
LON0, LAT0 = (W + E) / 2, (S + N) / 2
X = lambda lon: (lon - LON0) * MLON
Z = lambda lat: -(lat - LAT0) * MLAT
BX, BZ = X(E), Z(S)
CELL = 6.0
nx, ny = int(round(2 * BX / CELL)), int(round(2 * BZ / CELL))

im = Image.open(sys.argv[1]).convert('RGB')
a = np.asarray(im).astype(np.float32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
lum = 0.3 * r + 0.59 * g + 0.11 * b
# tree crowns: clearly green and dark (grass and crops are green too, but lighter)
def blur(m, n=2):  # mean over a (2n+1) square
    o = np.zeros_like(m); c = 0
    for i in range(-n, n + 1):
        for j in range(-n, n + 1): o += np.roll(np.roll(m, i, 0), j, 1); c += 1
    return o / c
rough = np.sqrt(np.maximum(blur(lum * lum) - blur(lum) ** 2, 0))  # crowns are mottled, crops are smooth
tree = ((g - r > 5) & (g - b > 12) & (lum < 96) & (rough > 7.5)).astype(np.float32)
small = lambda m: np.asarray(Image.fromarray((m * 255).clip(0, 255).astype(np.uint8)).resize((nx, ny), Image.BOX)).astype(np.float32) / 255
tr = small(tree)
lo, hi = np.percentile(lum, 3), np.percentile(lum, 98)
tone = small((lum - lo) / (hi - lo) * 0.999)
grn = small(((g - (r + b) / 2) / 40).clip(0, 0.999))  # how green the ground was in spring: crops and meadows against dry slopes
cover = (np.round(tone * 15).astype(np.uint8) << 4) | np.round(tr * 15).astype(np.uint8)
green = np.round(grn * 15).astype(np.uint8)
g2 = green.reshape(-1)
if len(g2) % 2: g2 = np.append(g2, 0)
gpack = ((g2[0::2] << 4) | g2[1::2]).astype(np.uint8)

els = json.load(open(sys.argv[2], encoding='utf8'))['elements']
inside = lambda p, pad=0: abs(p[0]) < BX + pad and abs(p[1]) < BZ + pad
line = lambda e: [(X(q['lon']), Z(q['lat'])) for q in e['geometry']]
flat = lambda pts: [round(v, 1) for p in pts for v in p]
def clip(pts, pad=150):  # the longest run of points inside the box
    best, cur = [], []
    for p in pts:
        if inside(p, pad): cur.append(p)
        else:
            if len(cur) > len(best): best = cur
            cur = []
    return cur if len(cur) > len(best) else best
out = {'nx': nx, 'ny': ny, 'cell': CELL, 'x0': round(-BX, 2), 'z0': round(-BZ, 2), 'cem': [], 'river': [], 'towers': [], 'lines': []}
for e in els:
    t = e.get('tags', {})
    if e['type'] == 'node':
        p = (X(e['lon']), Z(e['lat']))
        if t.get('amenity') == 'drinking_water' and inside(p, 40): out['spring'] = [round(max(-BX + 25, min(BX - 25, p[0])), 1), round(p[1], 1)]
        continue
    pts = line(e)
    if t.get('natural') == 'water': out['lake'] = flat(pts)
    elif t.get('waterway') == 'dam': out['dam'] = flat(pts)
    elif t.get('waterway') == 'river':
        c = clip(pts)
        if len(c) > 3: out['river'].append(flat(c))
    elif t.get('landuse') == 'cemetery': out['cem'].append(flat(pts))
    elif t.get('power') == 'line':
        c = clip(pts, 500)
        if len(c) > 1: out['lines'].append(flat(c))
    elif t.get('power') == 'substation': out['sub'] = flat(pts)
out['cover'] = base64.b64encode(cover.tobytes()).decode()
out['green'] = base64.b64encode(gpack.tobytes()).decode()
open('js/par-land.js', 'w', encoding='utf8').write('/* Paravakar (Tavush): ground cover measured from an aerial picture, 6 m squares (brightness and tree cover only);\n   reservoir, dam, river, cemeteries, power line and spring (c) OpenStreetMap contributors, ODbL. Made by tools/build-par-land.py */\nVZ.PAR_LAND = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print(nx, ny, 'trees %.1f%%' % (tr.mean() * 100), {k: (len(v) if isinstance(v, list) else v) for k, v in out.items() if k not in ('cover', 'green')})

if len(sys.argv) > 3:  # a picture to check by eye that everything lies where it should
    k = 2
    chk = im.resize((nx * k, ny * k)).convert('RGB')
    ov = np.asarray(chk).copy(); m = np.kron(tr, np.ones((k, k))) > 0.45; ov[m] = (255, 0, 255)
    chk = Image.fromarray(ov); d = ImageDraw.Draw(chk); P = lambda x, z: ((x + BX) / CELL * k, (z + BZ) / CELL * k)
    D = json.loads(open('js/par-data.js', encoding='utf8').read().split('VZ.PAR_DATA = ')[1].rstrip().rstrip(';'))
    for _, _, f in D['r']: d.line([P(f[i] / 10, f[i + 1] / 10) for i in range(0, len(f), 2)], fill=(255, 255, 0), width=1)
    for _, _, f in D['b']: d.polygon([P(f[i] / 10, f[i + 1] / 10) for i in range(0, len(f), 2)], outline=(255, 60, 0))
    pp = lambda f: [P(f[i], f[i + 1]) for i in range(0, len(f), 2)]
    d.line(pp(out['lake']), fill=(0, 255, 255), width=2); d.line(pp(out['dam']), fill=(255, 0, 0), width=3)
    for f in out['river']: d.line(pp(f), fill=(0, 120, 255), width=2)
    for f in out['cem']: d.line(pp(f), fill=(255, 255, 255), width=2)
    for f in out['lines']: d.line(pp(f), fill=(255, 160, 0), width=1)
    chk.save(sys.argv[3])
