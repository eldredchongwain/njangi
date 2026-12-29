"""January NjangiKwat post (the fair draw), 1080 x 1350. Same setup as make_njangikwat.py.
Run: python3 make_fair_draw_post.py OUT_DIR"""
import os, math
here = os.path.dirname(os.path.abspath(__file__)); __file__ = os.path.join(here, 'make_njangikwat.py')
exec(open(__file__).read().split("png('njangikwat-profile")[0])
W, H, M = 1080, 1350, 76
HT = lambda t, s, x, y, c: HEAD.text(t, s, x, y, c)[0]
BT = lambda t, s, x, y, c: BODY.text(t, s, x, y, c)[0]
def mid(F, t, s, cx, y, c): return F.text(t, s, cx-F.text(t, s, 0, 0, '')[1]/2, y, c)[0]
b = border(12, W, 28) + ring(M+52, 128, 134) + name(50, M+134, 146)[0]
b += HT('Who goes', 104, M-4, 318, CREAM) + HT('first?', 104, M-4, 436, CREAM) + HT('Qui commence ?', 52, M, 526, SUN)
b += f'<rect x="{M}" y="576" width="{W-2*M}" height="498" rx="40" fill="{CREAM}"/>'
cx, cy, R = M+250, 825, 178
b += f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="none" stroke="#e2d2ac" stroke-width="10"/>'
order = [3, 7, 1, 5, 8, 2, 6, 4]; cols = (SUN, LEAF, RED, DARK)
for i, k in enumerate(order):
    a = math.radians(-90+45*i); x, y = cx+R*math.cos(a), cy+R*math.sin(a); c = cols[i % 4]
    b += f'<circle cx="{x}" cy="{y}" r="{52 if k == 1 else 43}" fill="{c}" stroke="{CREAM}" stroke-width="8"/>' + mid(HEAD, str(k), 44 if k == 1 else 36, x, y+(16 if k == 1 else 13), DARK if c == SUN else CREAM)
b += mid(BODY, 'Fair draw', 42, cx, cy+0, DARK) + mid(BODY, 'Tirage équitable', 29, cx, cy+40, '#6d5f58')
tx = M+510
for i, (en, f1, f2) in enumerate((('The app draws', 'L’appli tire au sort', ''), ('Everyone sees it', 'Tout le monde voit', ''), ('No arguments', 'Pas de disputes', ''))):
    y = 700+i*128
    b += f'<rect x="{tx}" y="{y-34}" width="18" height="18" rx="2" fill="{(RED, LEAF, SUN)[i]}" transform="rotate(45 {tx+9} {y-25})"/>' + BT(en, 47, tx+42, y-8, DARK) + BT(f1, 36, tx+43, y+36, '#6d5f58')
b += f'<rect x="{M}" y="1100" width="{W-2*M}" height="186" rx="36" fill="{RED}"/>'
b += BT('njangikwat.ayongnestudio.com', 58, M+42, 1180, SUN) + BT('Free. We never hold your money.', 35, M+43, 1228, CREAM) + BT('Gratuit. Nous ne gardons jamais ton argent.', 30, M+43, 1266, '#ffe0c8')
png('njangikwat-fair-draw.png', svg(W, H, b))
