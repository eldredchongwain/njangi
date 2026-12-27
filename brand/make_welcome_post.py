"""First NjangiKwat post, 1080 x 1350. Same setup as make_njangikwat.py.
Run: python3 make_welcome_post.py OUT_DIR"""
import os, sys
here = os.path.dirname(os.path.abspath(__file__)); __file__ = os.path.join(here, 'make_njangikwat.py')
exec(open(__file__).read().split("png('njangikwat-profile")[0])
W, H, M = 1080, 1350, 76
HT = lambda t, s, x, y, c: HEAD.text(t, s, x, y, c)[0]
BT = lambda t, s, x, y, c: BODY.text(t, s, x, y, c)[0]
right = lambda t, s, x, y, c: BT(t, s, x-BODY.text(t, s, 0, 0, '')[1], y, c)
b = border(12, W, 28) + ring(M+52, 128, 134) + name(50, M+134, 146)[0]
b += HT('Who has', 112, M-4, 322, CREAM) + HT('paid?', 112, M-4, 446, CREAM) + HT('Qui a payé ?', 56, M, 536, SUN)
b += f'<rect x="{M}" y="586" width="{W-2*M}" height="482" rx="40" fill="{CREAM}"/>'
b += BT('Round 4 of 8  ·  10,000 FCFA each', 36, M+44, 648, '#6d5f58') + right('Example · Exemple', 28, W-M-44, 648, '#6d5f58') + f'<rect x="{M+44}" y="946" width="{W-2*M-88}" height="2" fill="#e8dcc0"/>'
for i, (n, ok) in enumerate((('Mireille', 1), ('Paul', 1), ('Solange', 0))):
    y = 730 + i*92; c = LEAF if ok else '#c2410c'
    b += f'<rect x="{M+44}" y="{y-60}" width="{W-2*M-88}" height="2" fill="#e8dcc0"/><circle cx="{M+76}" cy="{y-12}" r="32" fill="{c}"/>'
    b += f'<path d="M{M+61} {y-12}l11 12 21-24" fill="none" stroke="{CREAM}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' if ok else f'<path d="M{M+76} {y-29}v17l12 9" fill="none" stroke="{CREAM}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>'
    b += BT(n, 48, M+130, y+4, DARK) + right('Paid · Payé' if ok else 'Waiting · En attente', 38, W-M-44, y+3, c)
b += BT('Two people confirm every payment.', 35, M+44, 1000, DARK) + BT('Deux personnes confirment chaque paiement.', 31, M+44, 1040, '#6d5f58')
b += f'<rect x="{M}" y="1100" width="{W-2*M}" height="186" rx="36" fill="{RED}"/>'
b += BT('njangikwat.ayongnestudio.com', 58, M+42, 1180, SUN) + BT('Free. We never hold your money.', 35, M+43, 1228, CREAM) + BT('Gratuit. Nous ne gardons jamais ton argent.', 30, M+43, 1266, '#ffe0c8')
png('njangikwat-welcome.png', svg(W, H, b))
