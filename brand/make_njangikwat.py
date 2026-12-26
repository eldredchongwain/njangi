"""NjangiKwat logo and social pictures, built around the Toghu ring in icon.svg.
Needs: pip install cairosvg fonttools brotli; npm pack @fontsource/unbounded @fontsource/outfit,
each unpacked into ./unbounded and ./outfit. Run: python3 make_njangikwat.py OUT_DIR"""
import sys, os, re, cairosvg
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
DARK, SUN, CREAM, RED, LEAF = '#1D1512', '#FFC233', '#FFF4D6', '#B3261E', '#0B7A53'
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icon.svg')).read()
RING = src[src.index('/>', src.index('<rect'))+2: src.rindex('</svg>')]        # the artwork without its tile
class Face:
    def __init__(s, p): s.f = TTFont(p); s.g = s.f.getGlyphSet(); s.c = s.f.getBestCmap(); s.u = s.f['head'].unitsPerEm
    def text(s, t, size, x, y, fill):
        k = size/s.u; out = []
        for ch in t:
            n = s.c[ord(ch)]; pen = SVGPathPen(s.g); s.g[n].draw(TransformPen(pen, (k, 0, 0, -k, x, y)))
            out.append(pen.getCommands()); x += s.g[n].width*k
        return f'<path fill="{fill}" d="{" ".join(out)}"/>', x
HEAD, BODY = Face('unbounded/package/files/unbounded-latin-800-normal.woff2'), Face('outfit/package/files/outfit-latin-600-normal.woff2')
EN, FR = 'Save together. Grow together.', 'Épargnons ensemble, grandissons ensemble.'
def name(size, x, y, c1=CREAM):
    a, e = HEAD.text('Njangi', size, x, y, c1); b, e = HEAD.text('Kwat', size, e, y, SUN); return a+b, e
def ring(cx, cy, d): k = d/512; return f'<g transform="translate({cx-d/2},{cy-d/2}) scale({k})">{RING}</g>'
def lines(x, y, s, c=None):
    f = lambda t, z: (c - BODY.text(t, z, 0, 0, '')[1]/2) if c else x
    k = .8; return BODY.text(EN, s, f(EN, s), y, CREAM)[0] + BODY.text(FR, s*k, f(FR, s*k), y+s*1.2, SUN)[0]
def svg(w, h, b, bg=DARK): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">' + (f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else '') + b + '</svg>'
def png(n, s): cairosvg.svg2png(bytestring=s.encode(), write_to=f'{OUT}/{n}')
def border(x0, x1, y):
    """A row of toghu diamonds."""
    cols = (SUN, LEAF, CREAM, SUN); return ''.join(f'<rect x="{x-9}" y="{y-9}" width="18" height="18" rx="2" fill="{cols[i%4]}" transform="rotate(45 {x} {y})"/>' for i, x in enumerate(range(x0, x1, 44)))

png('njangikwat-profile-picture.png', svg(1024, 1024, ring(512, 512, 1150)))
nm, e = name(120, 560, 292); png('njangikwat-logo.png', svg(int(e)+70, 500, ring(280, 250, 520)+nm+lines(566, 372, 46)))
png('njangikwat-x-header.png', svg(1500, 500, border(14, 1500, 30)+name(88, 545, 232)[0]+lines(549, 306, 43)))
nm, e = name(118, 1010, 720); off = 1280-(600+e)/2
png('njangikwat-youtube-banner.png', svg(2560, 1440, f'<g transform="translate({off},0)">{ring(790, 720, 400)}{nm}{lines(1014, 792, 46)}</g>'))
_, e = name(84, 0, 0); png('njangikwat-facebook-cover.png', svg(1640, 607, border(10, 1640, 24)+f'<g transform="translate({820-e/2},0)">{name(84, 0, 142)[0]}</g>'+lines(0, 204, 38, 820)))
# Link preview (og-image.png)
bar = ''.join(f'<rect x="{x}" y="616" width="400" height="14" fill="{c}"/>' for x, c in ((0, RED), (400, SUN), (800, LEAF)))
png('og-image.png', svg(1200, 630, ring(225, 300, 420)+name(82, 440, 240)[0]+BODY.text('Save together. Grow together.', 44, 443, 318, SUN)[0]
    + BODY.text('Your njangi on every phone. A fair draw,', 32, 443, 392, CREAM)[0] + BODY.text('and two people confirm every payment.', 32, 443, 434, CREAM)[0]
    + BODY.text('njangikwat.ayongnestudio.com', 30, 443, 512, '#d9cbb0')[0] + bar))
