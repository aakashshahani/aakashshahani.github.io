"""The sheet of what is written in the streets: the boards over the shops, what hangs out from the walls, posters, the bus stop.
    python -I station/city/boards.py <folder of fonts> <ktx program> <out.ktx2> [picture.png]
Every name is made up. Colour is what the board looks like by day, alpha is how much of it is lit from inside after dark.
Fonts, all under the Open Font License: WDXL Lubrifont TC, LXGW WenKai TC, Noto Serif TC, Noto Sans TC, Chiron GoRound TC, Cactus Classical Serif, Source Sans 3,
Oswald, Playfair Display. Only the picture is shipped, not the fonts. The places are the ones in src/station/city/sheet.ts."""
import math, random, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
F, KTX, OUT = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
S = 2; W, H = 4096, 4096; SHEET = Image.new('RGBA', (W, H), (0, 0, 0, 0)); R = random.Random(8)
got = {}
def font(k, px, w=None):
    if (k, px, w) not in got:
        f = ImageFont.truetype(str(F / f'{k}.ttf'), px)
        if w:
            try: f.set_variation_by_axes([w])
            except Exception: pass
        got[k, px, w] = f
    return got[k, px, w]
def hx(c, a=255): c = c.lstrip('#'); return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) + (a,)
class Board:
    """one place on the sheet, drawn at twice the size: colour and, apart, what is lit"""
    def __init__(s, w, h, back, lit=0.0):
        s.w, s.h = w * S, h * S; s.c = Image.new('RGB', (s.w, s.h), hx(back)[:3]); s.g = Image.new('L', (s.w, s.h), int(lit * 255)); s.d = ImageDraw.Draw(s.c); s.e = ImageDraw.Draw(s.g)
    def box(s, x0, y0, x1, y1, c, lit=None, r=0, line=0, edge=None):
        q = [v * S for v in (x0, y0, x1, y1)]
        s.d.rounded_rectangle(q, r * S, fill=None if c is None else hx(c), outline=None if edge is None else hx(edge), width=line * S)
        if lit is not None: s.e.rounded_rectangle(q, r * S, fill=int(lit * 255) if c is not None else None, outline=int(lit * 255) if edge else None, width=line * S)
    def text(s, t, x, y, k, px, c, lit=0.0, w=None, wide=1.0, gap=0, edge=None, thick=0, shade=None, down=False, fit=None, skew=0.0):
        """middle at x, y; `wide` pulls the letters wide, `down` sets them under one another, `fit` is the most room there is"""
        f = font(k, px * S, w); sizes = [f.getbbox(ch, stroke_width=thick * S) for ch in t] if down else None
        if down: n = len(t); a, b = px * S * 1.3, (px + gap) * S * n
        else: q = f.getbbox(t, stroke_width=thick * S); b = px * S * 1.6; a = q[2] - q[0] + gap * S * (len(t) - 1) + 8 * S
        m = Image.new('L', (int(a) + 2, int(b) + 2), 0); o = m.copy(); d, e = ImageDraw.Draw(m), ImageDraw.Draw(o)
        def put(D, th):
            if down:
                for i, ch in enumerate(t): D.text((a / 2, (i + 0.5) * (px + gap) * S), ch, font=f, fill=255, anchor='mm', stroke_width=th)
            elif gap:
                X = 4 * S
                for ch in t: D.text((X, b / 2), ch, font=f, fill=255, anchor='lm', stroke_width=th); X += f.getlength(ch) + gap * S
            else: D.text((a / 2, b / 2), t, font=f, fill=255, anchor='mm', stroke_width=th)
        put(d, 0); put(e, thick * S)
        A, B = a * wide, b
        if fit and (B if down else A) > fit * S: k_ = fit * S / (B if down else A); A, B = A * k_, B * k_
        z = (max(1, int(A)), max(1, int(B))); m, o = m.resize(z, Image.LANCZOS), o.resize(z, Image.LANCZOS)
        if skew: m, o = [i.transform(i.size, Image.AFFINE, (1, skew, -skew * z[1] / 2, 0, 1, 0), Image.BICUBIC) for i in (m, o)]
        at = (int(x * S - z[0] / 2), int(y * S - z[1] / 2))
        if shade: s.c.paste(hx(shade)[:3], (at[0] + 2 * S, at[1] + 2 * S), o)
        if edge: s.c.paste(hx(edge)[:3], at, o); s.g.paste(int(lit * 90), at, o)
        s.c.paste(hx(c)[:3], at, m); s.g.paste(int(lit * 255), at, m); return z[0] / S
    def done(s, x, y, wear=0.5, tubes=False):
        w, h = s.w // S, s.h // S; c = np.asarray(s.c.resize((w, h), Image.LANCZOS), np.float32) / 255; g = np.asarray(s.g.resize((w, h), Image.LANCZOS), np.float32) / 255
        r = np.random.default_rng(int(x * 7 + y * 13)); n = np.asarray(Image.fromarray((r.random((max(2, h // 24), max(3, w // 22))) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255; fine = r.random((h, w), np.float32)
        yy = np.linspace(0, 1, h)[:, None]; edge = np.minimum(np.minimum(np.arange(w), np.arange(w)[::-1])[None, :], np.minimum(np.arange(h), np.arange(h)[::-1])[:, None])
        dirt = 1 - wear * (0.13 * np.clip(n * 1.8 - 0.7, 0, 1) * (0.4 + yy) + 0.10 * np.exp(-edge / 5) + 0.05 * fine)
        c = c * dirt[..., None]
        if tubes: g = g * (0.72 + 0.28 * np.abs(np.sin(np.linspace(0.3, 5.98, w)))[None, :]) # one sees the tubes behind the plastic
        SHEET.paste(Image.fromarray((np.clip(np.concatenate([c, g[..., None]], -1), 0, 1) * 255).astype(np.uint8), 'RGBA'), (x, y))

P, L, G = 'plastic', 'letters', 'gold' # a lit box; lit letters on a dark board; painted or gilt, lit from above
def over(t, v, name, x, y):
    """the board over a shop: which trade, which of its names, and where on the sheet"""
    zh, en, back, ink, two, k, how = name
    dark = sum(hx(back)[:3]) < 330; b = Board(512, 128, back, {P: 0.72 if not dark else 0.42, L: 0.0, G: 0.10}[how]); wt = {'serif': 900, 'sans': 900, 'round': 800}.get(k); lit = {P: 1.0, L: 1.0, G: 0.22}[how]
    w_en = 'playfair' if k == 'cactus' else 'oswald' if k in ('lubri', 'round') else 'latin'
    lay = (t + v * 2 + v // 4) % 4 if how == P else 1 if how == L else 2
    if how == G: b.box(5, 5, 507, 123, None, None, 4, 3, two); b.box(11, 11, 501, 117, None, None, 2, 1, two)
    if lay == 0: # a stripe below, English in it
        b.box(0, 100, 512, 128, two if two != ink else ink, 0.8); b.text(zh, 256, 50, k, 88, ink, lit, wt, 1.12, 8, fit=480); b.text(en, 256, 113, w_en, 22, back if two != back else ink, lit, 600, 1, 3, fit=440)
    elif lay == 1 and len(zh) <= 3: b.text(zh, 140, 62, k, 82, ink, lit, wt, 1.0, 14, fit=216); b.text(en, 385, 66, w_en, 34, ink, lit, 600, 1, 3, fit=212)
    elif lay == 1: b.text(zh, 256, 47, k, 74, ink, lit, wt, 1.05, 12, fit=480); b.text(en, 256, 104, w_en, 25, two, lit, 600, 1, 5, fit=440)
    elif lay == 2: b.text(zh, 256, 50, k, 84, ink, lit, wt, 1.1, 10, fit=470, shade=None if how != G else '#1a0f08'); b.text(en, 256, 106, w_en, 22, two, lit, 600, 1, 3, fit=440)
    else: # a mark at the left, the name beside it
        b.box(0, 0, 118, 128, two if two != ink else ink, 0.85); b.text(zh[0], 59, 62, 'kai' if k != 'kai' else 'serif', 92, back, lit, 900); b.text(zh, 315, 48, k, 76, ink, lit, wt, 1.05, 6, fit=370); b.text(en, 315, 104, w_en, 24, ink, lit, 600, 1, 2, fit=370)
    b.done(x, y, 0.9 if how != L else 0.45, how == P)

# ---- over the shops: twice four for each of the sixteen trades, in the order of TRADES in src/station/city/shops.ts
# name, English, board, ink, second colour, letters, how it is made
ROWS = [
 [('安泰來大藥房', 'ON TAI LOI DISPENSARY', '#f4f6f0', '#0a7a3c', '#d8232a', 'sans', P), ('榮生藥行', 'WING SANG MEDICINE CO.', '#0a6a37', '#ffffff', '#ffe14a', 'lubri', P), ('福澤堂', 'FOOK CHAK TONG', '#4a1512', '#e9c46a', '#e9c46a', 'kai', G), ('恆昌隆藥房', 'HANG CHEONG LUNG', '#ffffff', '#c8161d', '#0a7a3c', 'serif', P)],
 [('街坊便利店', 'KAI FONG STORE', '#e8f3ee', '#0c6b4e', '#f0a020', 'round', P), ('快點', 'QUICK STOP 24', '#1c4fa3', '#ffffff', '#ffd23a', 'round', P), ('轉角士多', 'CORNER STORE', '#f3e7c9', '#b0201c', '#1f5f4a', 'lubri', G), ('日日夜夜', 'DAY & NIGHT', '#e4572e', '#fff6e0', '#fff6e0', 'sans', P)],
 [('朗目眼鏡', 'LONG MUK OPTICAL', '#12264a', '#f2f6ff', '#7fc7ff', 'sans', L), ('視野', 'FIELD OF VIEW', '#eef1f2', '#1a1a1c', '#2b6cb0', 'cactus', L), ('清晰眼鏡公司', 'CLEAR OPTICAL CO.', '#f8f8f4', '#1348a0', '#d8232a', 'sans', P), ('大眼仔', 'BIG EYES', '#f7c948', '#1a1a1c', '#ffffff', 'round', P)],
 [('恆福金行', 'HANG FOOK GOLDSMITH', '#7a0d14', '#f6d27c', '#f6d27c', 'serif', L), ('瑞麟珠寶', 'SHUI LUN JEWELLERY', '#1b1714', '#dcb86a', '#dcb86a', 'cactus', L), ('金滿樓', 'GOLDEN TOWER', '#a80f1a', '#ffe08a', '#ffe08a', 'kai', G), ('鳳儀金飾', 'FUNG YEE GOLD', '#5b0f2a', '#f4cf86', '#f4cf86', 'serif', L)],
 [('海角冰室', 'HARBOUR END CAFE', '#0d5a4a', '#fff3d0', '#f0b840', 'lubri', G), ('祥記茶餐廳', 'CHEUNG KEE RESTAURANT', '#c4161c', '#fff3c0', '#fff3c0', 'serif', P), ('大碼頭餐廳', 'BIG PIER RESTAURANT', '#f6e8c0', '#b0201c', '#0d5a4a', 'lubri', P), ('蛋牛冰廳', 'EGG & BEEF', '#f2b632', '#7a1a10', '#ffffff', 'round', P)],
 [('街口餅家', 'STREET CORNER BAKERY', '#f8e9c8', '#7a3b12', '#c8501c', 'kai', P), ('金穗餅店', 'GOLDEN EAR BAKERY', '#7a4318', '#ffe5b0', '#ffe5b0', 'serif', L), ('晨光麵包', 'MORNING BREAD', '#f4a53a', '#5a2408', '#ffffff', 'round', P), ('酥皮', 'CRUST', '#f2ede4', '#2a1c14', '#c8501c', 'cactus', L)],
 [('海風書店', 'SEA WIND BOOKS', '#1d3b36', '#efe8d2', '#efe8d2', 'kai', G), ('半頁書屋', 'HALF A PAGE', '#e9e2d0', '#22211f', '#a03a22', 'cactus', L), ('舊雨書室', 'OLD FRIENDS BOOKROOM', '#4b2f1b', '#e9d3a0', '#e9d3a0', 'kai', G), ('字裡行間', 'BETWEEN THE LINES', '#20344f', '#f2efe4', '#f0a020', 'serif', L)],
 [('雲裳', 'WAN SHEUNG', '#121212', '#f4f1ea', '#f4f1ea', 'cactus', L), ('白襯衫', 'WHITE SHIRT', '#f4f3f0', '#161616', '#161616', 'sans', L), ('針線', 'NEEDLE & THREAD', '#2f3e34', '#ece3cf', '#ece3cf', 'kai', L), ('布衣時裝', 'PLAIN CLOTH FASHION', '#d9345a', '#ffffff', '#ffffff', 'round', P)],
 [('行路鞋店', 'WALKING SHOES', '#efe9dc', '#1b1b1b', '#c8161d', 'sans', L), ('大步鞋業', 'BIG STEP SHOES', '#e4761b', '#ffffff', '#ffffff', 'lubri', P), ('老友波鞋', 'OLD PAL SNEAKERS', '#16181c', '#d8ff3a', '#d8ff3a', 'round', P), ('足下', 'UNDERFOOT', '#5a3a24', '#f0dcb8', '#f0dcb8', 'cactus', L)],
 [('永準錶行', 'WING CHUN WATCHES', '#0d1a30', '#e0c084', '#e0c084', 'serif', L), ('滴答', 'TICK TOCK', '#101010', '#e9e4d6', '#e9e4d6', 'cactus', L), ('恆時鐘錶', 'HANG SI WATCH & CLOCK', '#0c3b2c', '#ecd08c', '#ecd08c', 'serif', L), ('守時錶行', 'SAU SI WATCH CO.', '#f3f1ea', '#0f2a57', '#b0201c', 'sans', P)],
 [('碼頭咖啡', 'PIER COFFEE', '#23180f', '#f4e4ca', '#f4e4ca', 'cactus', L), ('慢啡', 'SLOW CUP', '#e8dfd0', '#33221a', '#33221a', 'kai', L), ('半日', 'HALF DAY COFFEE', '#1f4a44', '#f4ecd8', '#f4ecd8', 'round', L), ('霧港咖啡', 'MISTY HARBOUR ROASTERS', '#3a3f44', '#f2e2c4', '#e08a3a', 'cactus', L)],
 [('花容', 'FA YUNG BEAUTY', '#f6dfe3', '#8a1f44', '#8a1f44', 'cactus', P), ('櫻桃美妝', 'CHERRY COSMETICS', '#e8447a', '#ffffff', '#ffffff', 'round', P), ('粉黛', 'POWDER', '#1a1a1a', '#f3c6cf', '#f3c6cf', 'cactus', L), ('玉露美妝', 'JADE DEW', '#dfeee6', '#1f6a50', '#c25a7a', 'kai', P)],
 [('型格髮廊', 'STYLE HAIR SALON', '#17171b', '#ff8fb0', '#7fd7ff', 'sans', L), ('剪影髮型', 'SILHOUETTE HAIR', '#f1f1ef', '#1a1a1c', '#c8161d', 'cactus', L), ('銀剪刀理髮', 'SILVER SCISSORS BARBER', '#f6f0e0', '#12386e', '#c8161d', 'lubri', G), ('一剪', 'ONE CUT', '#c8161d', '#ffffff', '#ffffff', 'round', P)],
 [('順利找換', 'SHUN LEE MONEY EXCHANGE', '#083a78', '#ffe04a', '#ffffff', 'sans', P), ('通匯找換店', 'TUNG WUI EXCHANGE', '#f2c312', '#0a2f66', '#b0101a', 'sans', P), ('大利找換', 'TAI LEE MONEY CHANGER', '#0a7a4a', '#fff3a0', '#ffffff', 'serif', P), ('匯安兌換', 'WUI ON EXCHANGE', '#b0101a', '#ffffff', '#ffe04a', 'sans', P)],
 [('綠葉花店', 'GREEN LEAF FLORIST', '#1f4a2c', '#f6eef0', '#f3a9bc', 'kai', L), ('花期', 'IN BLOOM', '#f4e8ea', '#a33a5a', '#2f6a42', 'cactus', L), ('百合花舍', 'LILY FLOWER HOUSE', '#f7f7f0', '#2f7a46', '#e8447a', 'round', P), ('晨露花藝', 'MORNING DEW FLOWERS', '#33463a', '#ffe6c8', '#ffe6c8', 'serif', G)],
 [('海源海味', 'HOI YUEN DRIED SEAFOOD', '#8a1a12', '#ffd66b', '#ffd66b', 'serif', P), ('德豐海味', 'TAK FUNG SEAFOOD', '#ffd23a', '#a8101a', '#a8101a', 'lubri', P), ('南洋參茸行', 'NAM YEUNG GINSENG', '#4a1512', '#f0c878', '#f0c878', 'kai', G), ('廣利海味', 'KWONG LEE', '#c4161c', '#ffffff', '#ffe14a', 'sans', P)],
]
MORE = [
 [('仁心大藥房', 'YAN SUM DISPENSARY', '#0b4f8a', '#ffffff', '#ffe14a', 'sans', P), ('百草堂', 'HUNDRED HERBS HALL', '#f3ead2', '#7a1a10', '#7a1a10', 'kai', G), ('千康藥房', 'CHIN HONG PHARMACY', '#e8f4ec', '#c8161d', '#0a6a37', 'round', P), ('保和堂藥行', 'PO WO TONG', '#6a120e', '#f4d27a', '#f4d27a', 'serif', G)],
 [('大頭仔士多', 'BIG HEAD STORE', '#ffd23a', '#12386e', '#c8161d', 'lubri', P), ('半夜便利', 'MIDNIGHT MART', '#14233f', '#9fe8ff', '#ff8a3a', 'round', L), ('樓下士多', 'DOWNSTAIRS STORE', '#c8d8c0', '#1f4a32', '#b0201c', 'lubri', G), ('早晨超市', 'JO SAN MINI MARKET', '#f07a2a', '#ffffff', '#ffffff', 'sans', P)],
 [('遠近眼鏡', 'NEAR & FAR', '#f4f4f2', '#0f5a5a', '#0f5a5a', 'cactus', L), ('明亮視光', 'BRIGHT OPTOMETRY', '#0a7a9a', '#ffffff', '#ffffff', 'sans', P), ('四隻眼', 'FOUR EYES', '#161616', '#f4e04a', '#f4e04a', 'round', L), ('目光', 'GAZE EYEWEAR', '#d8d2c6', '#2a2622', '#2a2622', 'cactus', L)],
 [('福滿堂金行', 'FOOK MOON TONG', '#b8121c', '#ffe08a', '#ffe08a', 'serif', L), ('玉緣', 'JADE FATE', '#173a2c', '#cfe8c8', '#cfe8c8', 'kai', L), ('永恆珠寶', 'WING HANG JEWELS', '#22253a', '#e8dcc0', '#e8dcc0', 'cactus', L), ('大富金行', 'TAI FOO GOLD', '#8a0f12', '#ffd66b', '#ffd66b', 'serif', G)],
 [('肥仔粥麵', 'FAT BOY CONGEE', '#ffe9a8', '#c4161c', '#0a6a37', 'lubri', P), ('街燈冰室', 'STREET LAMP CAFE', '#22405a', '#ffe9c2', '#ff9a5a', 'lubri', G), ('福來燒臘飯店', 'FOOK LOI ROAST MEATS', '#c4161c', '#ffffff', '#ffe14a', 'sans', P), ('阿婆糖水', 'GRANNY DESSERTS', '#f8dfe4', '#a3284a', '#a3284a', 'round', P)],
 [('雞蛋仔', 'EGG WAFFLES', '#ffcf3a', '#8a3a10', '#c4161c', 'lubri', P), ('蛋撻皇', 'EGG TART KING', '#c8501c', '#fff0c0', '#fff0c0', 'round', P), ('麥田', 'WHEAT FIELD', '#3a2a1c', '#f0c878', '#f0c878', 'cactus', L), ('老街餅家', 'OLD STREET CAKES', '#7a1a12', '#ffe0a0', '#ffe0a0', 'kai', G)],
 [('雨天書屋', 'RAINY DAY BOOKS', '#28445a', '#e8eef0', '#ffd23a', 'kai', L), ('漫畫倉', 'COMIC STORE ROOM', '#ffe03a', '#d8232a', '#1a1a1c', 'round', P), ('文具大王', 'STATIONERY KING', '#1c6fc0', '#ffffff', '#ffe14a', 'lubri', P), ('二樓書店', 'UPSTAIRS BOOKS', '#f0ece0', '#3a2a20', '#a03a22', 'cactus', L)],
 [('晾衫竹', 'BAMBOO POLE', '#e8e4d8', '#2f4a3a', '#2f4a3a', 'kai', L), ('黑白', 'BLACK AND WHITE', '#0c0c0c', '#ffffff', '#ffffff', 'sans', L), ('夜行衣', 'NIGHT WEAR', '#2a2440', '#d8c8f0', '#d8c8f0', 'cactus', L), ('大減價時裝', 'SALE EVERY DAY', '#d8161d', '#ffe14a', '#ffffff', 'sans', P)],
 [('腳踏實地', 'DOWN TO EARTH', '#2c3a30', '#f0e6c8', '#f0e6c8', 'kai', L), ('跑得快', 'RUNS FAST', '#d8232a', '#ffffff', '#ffffff', 'round', P), ('皮鞋佬', 'THE SHOE MAN', '#3a2418', '#e8b870', '#e8b870', 'lubri', G), ('鞋帶', 'SHOELACE', '#f2f2f0', '#1c4fa3', '#1c4fa3', 'round', L)],
 [('準時', 'ON TIME', '#f2f0ea', '#14110f', '#14110f', 'cactus', L), ('寶記錶行', 'PO KEE WATCHES', '#7a0d14', '#ffe08a', '#ffe08a', 'serif', P), ('分秒', 'MINUTE & SECOND', '#1a2a24', '#d8e8d0', '#d8e8d0', 'sans', L), ('齒輪', 'GEARWHEEL', '#28282c', '#e8a860', '#e8a860', 'cactus', L)],
 [('早班咖啡', 'EARLY SHIFT', '#e8b04a', '#2a1c14', '#2a1c14', 'round', L), ('藍杯', 'THE BLUE MUG', '#1c3a5a', '#f0f4f6', '#f0f4f6', 'cactus', L), ('樓梯底咖啡', 'UNDER THE STAIRS', '#4a5a40', '#f4ecd4', '#f4ecd4', 'kai', L), ('一杯', 'ONE CUP', '#f4f1ea', '#c8501c', '#c8501c', 'sans', L)],
 [('雪花美妝', 'SNOWFLAKE BEAUTY', '#d8ecf4', '#1c4a7a', '#1c4a7a', 'round', P), ('紅唇', 'RED LIPS', '#1c1214', '#ff5a6a', '#ff5a6a', 'cactus', L), ('美人計', 'BEAUTY PLAN', '#c8286a', '#ffffff', '#ffe0ea', 'sans', P), ('素顏', 'BARE FACE', '#efe6dc', '#5a4a42', '#5a4a42', 'cactus', L)],
 [('大師傅理髮', 'MASTER BARBER', '#1c4a7a', '#ffffff', '#ff5a5a', 'lubri', P), ('髮絲', 'STRANDS', '#2a2a2e', '#d8f0e0', '#d8f0e0', 'cactus', L), ('快剪十分鐘', 'TEN MINUTE CUT', '#ffd814', '#1a1a1c', '#c8161d', 'sans', P), ('捲捲', 'CURLS', '#f2dfe6', '#8a2a5a', '#8a2a5a', 'round', L)],
 [('金橋找換', 'GOLDEN BRIDGE EXCHANGE', '#ffd23a', '#b0101a', '#0a2f66', 'serif', P), ('好運找換店', 'GOOD LUCK EXCHANGE', '#c4161c', '#ffffff', '#ffe14a', 'sans', P), ('環海匯兌', 'ROUND THE SEA EXCHANGE', '#0f5a7a', '#ffffff', '#ffe14a', 'sans', P), ('利源找換', 'LEE YUEN EXCHANGE', '#1a2a5a', '#ffd23a', '#ffd23a', 'serif', P)],
 [('滿庭芳', 'FULL GARDEN', '#5a2440', '#f8dce6', '#f8dce6', 'kai', L), ('賣花姑娘', 'THE FLOWER GIRL', '#f6e6c0', '#b0305a', '#2f6a42', 'lubri', P), ('枝葉', 'STEM & LEAF', '#e4ead8', '#2c4a28', '#2c4a28', 'cactus', L), ('四季花店', 'FOUR SEASONS OF FLOWERS', '#2f7a46', '#ffffff', '#ffe14a', 'round', P)],
 [('海記乾貨', 'HOI KEE DRIED GOODS', '#c8d8d0', '#7a1a12', '#7a1a12', 'lubri', G), ('陳年海味', 'AGED DRIED SEAFOOD', '#5a1410', '#ffd98a', '#ffd98a', 'serif', G), ('順風海味', 'FAIR WIND SEAFOOD', '#0f4a6a', '#ffe9a8', '#ffe9a8', 'serif', P), ('金魚肚', 'GOLDEN MAW', '#ffc81e', '#8a0f12', '#8a0f12', 'kai', P)],
]
ROWS = [a + b for a, b in zip(ROWS, MORE)]
for t, row in enumerate(ROWS):
    for v, name in enumerate(row): over(t, v, name, v * 512, t * 128)

# ---- sixteen that hang down the walls, 128 by 768
TALL = [('麻雀耍樂', '#c4161c', '#ffe14a', 'serif'), ('桌球會', '#0a6a37', '#ffffff', 'lubri'), ('海角冰室', '#f6efd8', '#b0201c', 'lubri'), ('跌打醫館', '#f4f4ee', '#c8161d', 'kai'), ('恆福金行', '#7a0d14', '#f6d27c', 'serif'), ('雲海旅館', '#12264a', '#ffffff', 'sans'), ('中醫針灸', '#f3f6ee', '#0a7a3c', 'sans'), ('火鍋海鮮', '#e23a14', '#fff3c0', 'lubri'),
 ('牙科診所', '#ffffff', '#1348a0', 'sans'), ('洋服裁縫', '#141414', '#e0c084', 'kai'), ('粥麵飯店', '#ffd23a', '#a8101a', 'serif'), ('補習中心', '#1c6fc0', '#ffffff', 'round'), ('影樓', '#d9345a', '#ffffff', 'cactus'), ('糖水甜品', '#fbe3e6', '#8a1f44', 'round'), ('大押', '#0a5a34', '#ffffff', 'serif'), ('酒家', '#a80f1a', '#ffe08a', 'kai')]
for i, (zh, back, ink, k) in enumerate(TALL):
    dark = sum(hx(back)[:3]) < 330; b = Board(128, 768, back, 0.42 if dark else 0.72); b.box(4, 4, 124, 764, None, 0.9, 8, 4, ink)
    if i % 3 == 0: b.d.ellipse([20 * S, 22 * S, 108 * S, 110 * S], fill=hx(ink)); b.e.ellipse([20 * S, 22 * S, 108 * S, 110 * S], fill=255); b.text(zh[0], 64, 66, 'kai', 66, back, 0.6); top = 122
    else: top = 26
    n = len(zh); px = min(108, (742 - top) / n - 4); b.text(zh, 64, (top + 746) / 2, k, int(px), ink, 1.0, {'serif': 900, 'sans': 900, 'round': 800}.get(k), 1, int((742 - top) / n - px), down=True); b.done(i * 128, 2048, 0.8)

# ---- eight broad ones that hang over the road, 512 by 256
def cup(b, x, y, c): b.d.polygon([(int((x + a) * S), int((y + q) * S)) for a, q in ((-34, -30), (34, -30), (24, 36), (-24, 36))], fill=hx(c)); b.d.arc([(x + 20) * S, (y - 22) * S, (x + 60) * S, (y + 22) * S], -80, 100, fill=hx(c), width=9 * S); b.e.polygon([(int((x + a) * S), int((y + q) * S)) for a, q in ((-34, -30), (34, -30), (24, 36), (-24, 36))], fill=255); b.e.arc([(x + 20) * S, (y - 22) * S, (x + 60) * S, (y + 22) * S], -80, 100, fill=255, width=9 * S)
WIDE = [('海角冰室', 'SINCE THE FERRY', '#0d5a4a', '#fff3d0', 'lubri'), ('金滿樓', 'GOLDSMITH', '#a80f1a', '#ffe08a', 'kai'), ('火鍋', 'HOT POT  2/F', '#e23a14', '#fff3c0', 'lubri'), ('桌球', 'SNOOKER  B/F', '#0a6a37', '#ffffff', 'sans'), ('順利找換', 'MONEY EXCHANGE', '#ffd814', '#0a2f66', 'sans'), ('大藥房', 'DISPENSARY', '#f6f7f2', '#d8232a', 'serif'), ('雲海旅館', 'GUEST HOUSE  8/F', '#12264a', '#ffffff', 'sans'), ('燒味', 'ROAST MEATS', '#ffcf2a', '#a8101a', 'lubri')]
for i, (zh, en, back, ink, k) in enumerate(WIDE):
    dark = sum(hx(back)[:3]) < 330; b = Board(512, 256, back, 0.42 if dark else 0.74); b.box(6, 6, 506, 250, None, 1.0, 10, 5, ink); wide = 256
    if i == 0: cup(b, 74, 96, ink); wide = 306
    b.text(zh, wide, 100, k, 150 if len(zh) < 4 else 118, ink, 1.0, 900, 1.05, 6, fit=440 if i else 370); b.box(6, 192, 506, 250, ink, 1.0, 0); b.text(en, 256, 220, 'oswald', 40, back, 0.5, 600, 1, 3, fit=460); b.done((i % 4) * 512, 2816 + (i // 4) * 256, 0.8, True)

# ---- eight small square ones on an arm, 256 by 256
for i, (zh, back, ink, k, round_) in enumerate([('藥', '#ffffff', '#0a7a3c', 'serif', 0), ('茶', '#c4161c', '#fff3c0', 'kai', 1), ('髮', '#17171b', '#ff8fb0', 'cactus', 0), ('麵', '#ffd23a', '#a8101a', 'serif', 0), ('啡', '#23180f', '#f4e4ca', 'cactus', 1), ('匯', '#083a78', '#ffe04a', 'sans', 0), ('押', '#0a5a34', '#ffffff', 'serif', 1), ('花', '#f4e8ea', '#a33a5a', 'kai', 1)]):
    b = Board(256, 256, back, 0.5 if sum(hx(back)[:3]) < 330 else 0.74); b.box(8, 8, 248, 248, None, 1.0, 110 if round_ else 14, 8, ink); b.text(zh, 128, 126, k, 150, ink, 1.0, 900); b.done(i * 256, 3328, 0.7)

# ---- the rest: from 3584 down
# two advertisements for the bus shelter, 256 by 512
b = Board(256, 512, '#f3a03a', 0.8); [b.d.rectangle([0, y * S, 256 * S, (y + 1) * S], fill=(int(250 - y * 0.10), int(196 - y * 0.24), int(90 + y * 0.10))) for y in range(512)]
b.d.ellipse([70 * S, 60 * S, 186 * S, 176 * S], fill=hx('#fff2c4')); [b.d.polygon([(int((x - w_) * S), 372 * S), (int(x * S), int((372 - h_) * S)), (int((x + w_) * S), 372 * S)], fill=hx(c)) for x, w_, h_, c in ((60, 110, 120, '#7a4a6a'), (190, 130, 160, '#5b3a62'), (120, 90, 84, '#3f2a50'))]; b.d.rectangle([0, 372 * S, 256 * S, 512 * S], fill=hx('#1d4a6a'))
for k_ in range(7): b.d.line([(20 + k_ * 10) * S, (388 + k_ * 13) * S, (236 - k_ * 14) * S, (388 + k_ * 13) * S], fill=hx('#f7c06a'), width=2 * S)
b.text('出海去', 128, 236, 'lubri', 74, '#ffffff', 0.9, shade='#5b3a62'); b.text('OUT TO THE ISLANDS', 128, 484, 'oswald', 25, '#ffffff', 0.9, 600, fit=230); b.done(0, 3584, 0.2, True)
b = Board(256, 512, '#e9f0e2', 0.8); b.d.rounded_rectangle([76 * S, 130 * S, 180 * S, 400 * S], 20 * S, fill=hx('#8a4a1c')); b.d.rounded_rectangle([82 * S, 176 * S, 174 * S, 394 * S], 14 * S, fill=hx('#b8743a')); b.d.rectangle([76 * S, 116 * S, 180 * S, 142 * S], fill=hx('#f3efe4'))
for x, y, a in ((96, 190, 12), (130, 210, -8), (110, 240, 20), (142, 184, 30), (98, 286, -14)): b.d.rounded_rectangle([x * S, y * S, (x + 28) * S, (y + 28) * S], 5 * S, fill=hx('#d9a066'))
b.d.line([146 * S, 40 * S, 120 * S, 200 * S], fill=hx('#c8161d'), width=9 * S); b.text('凍檸茶', 128, 62, 'lubri', 66, '#c8161d', 0.6); b.text('少甜', 214, 160, 'kai', 34, '#0a7a3c', 0.6); b.text('ICED LEMON TEA', 128, 456, 'oswald', 30, '#0a4a2c', 0.6, 600, fit=230); b.done(256, 3584, 0.2, True)
# the stop: its flag, 128 by 256, and the timetable, 128 by 256
b = Board(128, 256, '#f4f4f0', 0.0); b.box(0, 0, 128, 96, '#c4161c', 0); b.d.rounded_rectangle([34 * S, 16 * S, 94 * S, 78 * S], 8 * S, fill=hx('#ffffff')); b.d.rectangle([40 * S, 24 * S, 88 * S, 40 * S], fill=hx('#c4161c')); b.d.rectangle([40 * S, 45 * S, 88 * S, 60 * S], fill=hx('#c4161c')); [b.d.ellipse([x * S, 70 * S, (x + 13) * S, 83 * S], fill=hx('#1a1a1a')) for x in (42, 73)]
b.text('巴士站', 64, 116, 'sans', 30, '#1a1a1a', 0, 800); [b.text(n, 64, 150 + j * 30, 'oswald', 26, '#c4161c' if j < 2 else '#12386e', 0, 600) for j, n in enumerate(('72A', '104', '113'))]; b.done(512, 3584, 0.5)
b = Board(128, 256, '#fafaf6', 0.0); b.box(0, 0, 128, 26, '#c4161c', 0); b.text('72A  104  113', 64, 13, 'oswald', 16, '#ffffff', 0, 600)
for j in range(24): b.d.line([10 * S, (40 + j * 8.6) * S, (118 if j % 5 else 70) * S, (40 + j * 8.6) * S], fill=hx('#9a9a96' if j % 5 else '#3a3a3a'), width=2 * S)
b.done(640, 3584, 0.4)
# newspapers and magazines side by side as they lie on a stand, 512 by 256
b = Board(512, 256, '#241c16', 0.0); C_ = ['#c4161c', '#12386e', '#f2c312', '#f4f4f0', '#0a7a4a', '#d9345a', '#e4761b', '#1a1a1c', '#7fc7ff']
for row in range(3):
    for j in range(11):
        x, y = 4 + j * 46, 6 + row * 84; c = R.choice(C_); b.box(x, y, x + 42, y + 74, c, None, 1); b.box(x + 3, y + 3, x + 39, y + 17, R.choice(C_), None); b.d.ellipse([(x + 10) * S, (y + 24) * S, (x + 32) * S, (y + 50) * S], fill=hx(R.choice(['#e8c4a0', '#d9a77c', '#f0d4b8']))); b.d.rectangle([(x + 6) * S, (y + 50) * S, (x + 36) * S, (y + 66) * S], fill=hx(R.choice(C_)))
b.done(768, 3584, 0.5)
# goods in boxes for the front of a shop, 512 by 256: oranges, dried fish, greens, sweets, seen from above
b = Board(512, 256, '#3a2c20', 0.0)
for j, (cs, n, s_) in enumerate(((['#e8821c', '#f09a2c', '#d9700f'], 130, 9), (['#c8a878', '#b08a58', '#d8c098'], 150, 8), (['#3f7a2c', '#5a9a3a', '#2c5a20'], 200, 8), (['#c4161c', '#f2c312', '#1c6fc0', '#0a7a4a', '#ffffff'], 150, 7))):
    x0 = j * 128; 
    for _ in range(n): x, y = x0 + 8 + R.random() * 112, 8 + R.random() * 240; r_ = s_ * (0.7 + 0.5 * R.random()); q = hx(R.choice(cs)); e = tuple(int(v * 0.55) for v in q[:3]); sh = [(x - r_) * S, (y - r_ * (0.45 if j == 1 else 1)) * S, (x + r_) * S, (y + r_ * (0.45 if j == 1 else 1)) * S]; b.d.ellipse([sh[0] + 2 * S, sh[1] + 2 * S, sh[2] + 2 * S, sh[3] + 2 * S], fill=e); b.d.ellipse(sh, fill=q)
    b.box(x0, 0, x0 + 128, 256, None, None, 0, 7, '#8a6a44')
b.done(1280, 3584, 0.3)
# painted on the road where one crosses: white on nothing; alpha is the paint here
for j, (zh, en, a) in enumerate((('望右', 'LOOK RIGHT', 1), ('望左', 'LOOK LEFT', -1))):
    b = Board(256, 256, '#e8e6de', 0.0); b.text(zh, 128, 66, 'sans', 96, '#e8e6de', 1.0, 800); b.text(en, 128, 158, 'oswald', 44, '#e8e6de', 1.0, 600, fit=236)
    y = 218; p = [(-92, 0), (60, 0)]; b.e.line([(128 - a * 92) * S, y * S, (128 + a * 60) * S, y * S], fill=255, width=14 * S); b.e.polygon([((128 + a * 100) * S, y * S), ((128 + a * 52) * S, (y - 26) * S), ((128 + a * 52) * S, (y + 26) * S)], fill=255); b.done(1792, 3584 + j * 256, 0.4)
# posters and small papers stuck on walls, 256 by 256 each
for j in range(3):
    b = Board(256, 256, '#6a665e', 0.0)
    for _ in range(26):
        x, y, w_, h_ = R.randint(-10, 220), R.randint(-10, 220), R.randint(28, 74), R.randint(30, 92); c = R.choice(['#f2ede0', '#f6e04a', '#f0b0b8', '#cfe4f2', '#e8e8e4', '#c4161c', '#ffffff']); b.box(x, y, x + w_, y + h_, c); ink = '#c4161c' if c != '#c4161c' else '#ffe14a'
        b.text(R.choice(['招租', '搬屋', '補習', '通渠', '收購', '清貨', '請人', '出售']), x + w_ / 2, y + h_ * 0.3, 'sans', max(12, int(w_ * 0.4)), ink, 0, 900); [b.d.line([(x + 5) * S, (y + h_ * f_) * S, (x + w_ - 5) * S, (y + h_ * f_) * S], fill=hx('#5a5a5a'), width=2 * S) for f_ in (0.58, 0.70, 0.82)]
    b.done(512 + j * 256, 3840, 1.0)
# ---- the big ones on the walls, 512 by 1024
def fade(b, top, low): a, c = np.array(hx(top)[:3], np.float32), np.array(hx(low)[:3], np.float32); g = np.linspace(0, 1, b.h)[:, None, None]; b.c.paste(Image.fromarray(np.broadcast_to(a + (c - a) * g, (b.h, b.w, 3)).astype(np.uint8))); b.d = ImageDraw.Draw(b.c)
def ell(b, x, y, a, c, col, **k): b.d.ellipse([(x - a) * S, (y - c) * S, (x + a) * S, (y + c) * S], fill=None if col is None else hx(col), **k)
def pol(b, col, *p): b.d.polygon([(x * S, y * S) for x, y in p], fill=hx(col))
def soft(b, x, y, a, c, col, blur, k=1.0): m = Image.new('L', b.c.size, 0); ImageDraw.Draw(m).ellipse([(x - a) * S, (y - c) * S, (x + a) * S, (y + c) * S], fill=int(255 * k)); b.c.paste(hx(col)[:3], (0, 0), m.filter(ImageFilter.GaussianBlur(blur * S))); b.d = ImageDraw.Draw(b.c)
def ad(i, b, name, en, k, ink, y=880): b.text(name, 256, y, k, 92, ink, 0.9, 700, 1, 14, fit=420); b.text(en, 256, y + 74, 'playfair' if k == 'cactus' else 'oswald', 30, ink, 0.9, 500, 1, 6, fit=420); b.done(2048 + (i % 4) * 512, 2048 + (i // 4) * 1024, 0.15, True)
b = Board(512, 1024, '#e8c8b8', 0.85); fade(b, '#f2d8c6', '#c88a78'); soft(b, 256, 420, 190, 240, '#fff2e6', 50, 0.8); b.box(168, 330, 344, 640, '#d8906a', None, 26); b.box(182, 420, 330, 626, '#b8623e', None, 18); b.box(196, 344, 216, 620, '#f8dcc4', None, 10); b.box(222, 262, 290, 334, '#2a1c18', None, 6); soft(b, 256, 690, 130, 14, '#7a4a3a', 12, 0.7); ad(0, b, '霧花', 'MISTFLOWER  EAU DE PARFUM', 'cactus', '#3a1e18')
b = Board(512, 1024, '#0c1a2c', 0.75); fade(b, '#16304e', '#060c16'); b.box(196, 60, 316, 760, '#1a1412', None, 8); ell(b, 256, 410, 188, 188, '#c8a466'); ell(b, 256, 410, 168, 168, '#0c1420'); [b.d.line([((256 + math.sin(a * 0.5236) * 132) * S, (410 - math.cos(a * 0.5236) * 132) * S), ((256 + math.sin(a * 0.5236) * 154) * S, (410 - math.cos(a * 0.5236) * 154) * S)], fill=hx('#f0dcb0'), width=8 * S) for a in range(12)]
b.d.line([256 * S, 410 * S, 176 * S, 350 * S], fill=hx('#f0dcb0'), width=12 * S); b.d.line([256 * S, 410 * S, 340 * S, 316 * S], fill=hx('#f0dcb0'), width=7 * S); ell(b, 256, 410, 11, 11, '#c8a466'); ell(b, 256, 500, 34, 34, None, outline=hx('#6a7a8a'), width=3 * S); ad(1, b, '恆時', 'THE LONG HOUR', 'cactus', '#e8cf9a')
b = Board(512, 1024, '#f4b83a', 0.85); fade(b, '#ffd45a', '#f08a3a'); soft(b, 256, 560, 190, 18, '#c8702a', 14, 0.6); [ell(b, x, 440, 104, 84, '#14181c') for x in (140, 372)]; b.box(236, 408, 276, 424, '#14181c'); b.box(20, 404, 48, 420, '#14181c'); b.box(464, 404, 492, 420, '#14181c'); [soft(b, x, 470, 74, 40, '#d8743a', 16, 0.75) for x in (140, 372)]; [pol(b, '#6a8a9a', (x - 62, 412), (x - 16, 378), (x - 34, 462), (x - 70, 452)) for x in (140, 372)]; ad(2, b, '好天', 'GOOD WEATHER EYEWEAR', 'round', '#3a1810')
b = Board(512, 1024, '#e4ded2', 0.85); fade(b, '#efe9de', '#cfc4b2'); b.d.arc([156 * S, 190 * S, 356 * S, 520 * S], 180, 360, fill=hx('#5a2a18'), width=20 * S); pol(b, '#8a4424', (96, 350), (416, 350), (452, 680), (60, 680)); pol(b, '#a8582e', (96, 350), (416, 350), (406, 470), (256, 530), (106, 470)); ell(b, 256, 520, 22, 22, '#d8b060'); soft(b, 256, 700, 200, 14, '#6a5a48', 12, 0.7); ad(3, b, '皮具人', 'MADE BY HAND', 'cactus', '#3a2014')
b = Board(512, 1024, '#101428', 0.8); fade(b, '#2a1a5a', '#e0486a'); ell(b, 256, 330, 150, 150, '#ffd07a'); [b.box(0, 330 + j * 26, 512, 338 + j * 26 + j, '#5a2a6a') for j in range(6)]; pol(b, '#141026', (60, 560), (452, 560), (410, 640), (110, 640)); b.box(130, 500, 380, 560, '#141026'); b.box(230, 450, 270, 500, '#141026'); [ell(b, 160 + j * 38, 530, 9, 9, '#ffd07a') for j in range(6)]; b.box(0, 640, 512, 1024, '#141026'); [b.d.line([(40 + j * 26) * S, (668 + j * 22) * S, (472 - j * 26) * S, (668 + j * 22) * S], fill=hx('#e0486a'), width=4 * S) for j in range(6)]; ad(4, b, '夜船', 'NIGHT FERRY  LIVE', 'lubri', '#ffd07a')
b = Board(512, 1024, '#d8232a', 0.85); fade(b, '#e23a34', '#b0141c'); pol(b, '#f8f6f0', (70, 560), (80, 400), (150, 380), (250, 460), (400, 520), (450, 570), (450, 600), (70, 600)); b.box(64, 594, 456, 632, '#1a1a1c', None, 14); [b.d.line([(180 + j * 34) * S, (430 + j * 20) * S, (150 + j * 34) * S, (486 + j * 16) * S], fill=hx('#1a1a1c'), width=8 * S) for j in range(4)]; pol(b, '#1c4fa3', (92, 470), (180, 500), (240, 590), (84, 590)); b.text('行', 256, 250, 'lubri', 230, '#ffffff', 0.9); ad(5, b, '老友波鞋', 'WALK EVERYWHERE', 'round', '#ffffff')
b = Board(512, 1024, '#0a5a44', 0.85); fade(b, '#0f7a5a', '#063a30'); soft(b, 256, 430, 170, 220, '#5ac89a', 60, 0.6); b.box(168, 260, 344, 690, '#c86a28', None, 30); b.box(180, 330, 332, 676, '#e08a38', None, 22); [b.d.rounded_rectangle([x * S, y * S, (x + 58) * S, (y + 58) * S], 10 * S, fill=hx('#f4c080')) for x, y in ((196, 350), (262, 372), (210, 430), (268, 450))]; ell(b, 330, 290, 56, 56, '#f8e04a'); ell(b, 330, 290, 44, 44, '#fff6b0'); b.d.line([300 * S, 150 * S, 250 * S, 400 * S], fill=hx('#ffffff'), width=16 * S); ad(6, b, '凍檸茶', 'ICED LEMON TEA', 'lubri', '#fff3c0')
b = Board(512, 1024, '#1a1a1c', 0.8); fade(b, '#d8d8dc', '#9a9aa4'); pol(b, '#14141a', (180, 390), (332, 390), (420, 480), (396, 760), (120, 760), (92, 480)); b.box(250, 330, 262, 384, '#5a5a62'); b.d.arc([216 * S, 268 * S, 296 * S, 344 * S], 150, 90, fill=hx('#5a5a62'), width=8 * S); pol(b, '#f4f4f0', (226, 384), (286, 384), (256, 520)); pol(b, '#c4161c', (250, 410), (262, 410), (268, 520), (256, 540), (244, 520)); ad(7, b, '夜行衣', 'TAILORED FOR THE NIGHT', 'cactus', '#14141a')
SHEET.save(sys.argv[4] if len(sys.argv) > 4 else OUT.with_suffix('.png')); png = sys.argv[4] if len(sys.argv) > 4 else str(OUT.with_suffix('.png'))
subprocess.run([KTX, 'create', '--format', 'R8G8B8A8_SRGB', '--assign-tf', 'srgb', '--assign-primaries', 'bt709', '--encode', 'basis-lz', '--clevel', '2', '--qlevel', '170', '--threads', '4', '--generate-mipmap', png, str(OUT)], check=True)
print(OUT.stat().st_size // 1024, 'KB')
