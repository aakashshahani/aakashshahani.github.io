"""The second sheet of what is written in the streets, for everywhere but the harbour front: sixteen more trades, more signs, names of houses.
    python -I station/city/boards2.py <folder of fonts> <ktx program> <out.ktx2> [picture.png]
Every name is made up. The tools and the fonts are those of boards.py; the places are in src/station/city/sheet.ts."""
from pathlib import Path
exec(compile(Path(__file__).with_name('boards.py').read_text(encoding='utf8').split('# ---- over the shops')[0], 'boards.py', 'exec'))
ROWS = [
 # noodles
 [('阿強車仔麵', 'AH KEUNG CART NOODLES', '#ffd23a', '#b0101a', '#0a4a2c', 'lubri', P), ('三兩麵家', 'THREE TAELS NOODLES', '#f4ead0', '#1a1a1c', '#c4161c', 'kai', G), ('大碗公粉麵', 'THE BIG BOWL', '#c4161c', '#fff3c0', '#ffd23a', 'round', P), ('熱辣辣', 'PIPING HOT', '#e4501c', '#ffffff', '#ffe14a', 'lubri', P),
  ('竹竿麵', 'BAMBOO NOODLES', '#2c4a28', '#f4ecd4', '#f0c878', 'kai', G), ('魚蛋仔', 'LITTLE FISH BALL', '#1c6fa8', '#ffffff', '#ffd23a', 'round', P), ('一碗麵', 'A BOWL OF NOODLES', '#1a1a1c', '#ffe08a', '#c4161c', 'cactus', L), ('肥媽米線', 'BIG MAMA RICE NOODLES', '#f07a2a', '#ffffff', '#fff3c0', 'lubri', P)],
 # roast meat, tea houses
 [('油光燒臘', 'SHINY ROAST MEAT', '#b0101a', '#ffe14a', '#ffffff', 'serif', P), ('掛爐燒味', 'HANGING OVEN ROASTS', '#ffcf2a', '#a8101a', '#1a1a1c', 'lubri', P), ('早晨茶樓', 'GOOD MORNING TEA HOUSE', '#0a5a34', '#ffe08a', '#ffe08a', 'kai', G), ('一盅兩件', 'ONE POT TWO BASKETS', '#5a1410', '#f4cf86', '#f4cf86', 'serif', G),
  ('脆皮佬', 'THE CRISPY SKIN MAN', '#e23a14', '#fff3c0', '#ffd23a', 'round', P), ('飯焦', 'BURNT RICE', '#2a1c14', '#ffb84a', '#ffb84a', 'cactus', L), ('蒸氣點心', 'STEAM DIM SUM', '#f4efe0', '#b0201c', '#0a6a37', 'round', P), ('得閒茶樓', 'TIME FOR TEA', '#7a1a12', '#ffe0a0', '#ffe0a0', 'kai', G)],
 # hardware
 [('鐵釘五金', 'IRON NAIL HARDWARE', '#1c4fa3', '#ffffff', '#ffd23a', 'sans', P), ('有釘有鎚', 'NAIL & HAMMER', '#f4f4ee', '#c4161c', '#12386e', 'sans', P), ('螺絲批', 'SCREWDRIVER', '#ffc81e', '#1a1a1c', '#c4161c', 'lubri', P), ('萬能五金', 'FIXES EVERYTHING', '#0a6a5a', '#ffffff', '#ffe14a', 'round', P),
  ('漆油大王', 'PAINT KING', '#c4161c', '#ffffff', '#ffd23a', 'lubri', P), ('滴水喉管', 'DRIPPING PIPES', '#d8e4ea', '#12386e', '#c4161c', 'serif', P), ('鎖匙仔', 'LITTLE KEY', '#1a1a1c', '#ffd23a', '#ffd23a', 'round', L), ('木方五金', 'PLANK & BOLT', '#5a4028', '#f4e4ca', '#f0c878', 'kai', G)],
 # laundry
 [('白泡泡洗衣', 'WHITE BUBBLES LAUNDRY', '#1c8ac0', '#ffffff', '#d8f0fa', 'round', P), ('乾淨洗衣店', 'CLEAN LAUNDRY', '#f2f8fa', '#0a5a9a', '#0a5a9a', 'sans', P), ('皂角', 'SOAP POD', '#e4ece4', '#2c5a48', '#2c5a48', 'cactus', L), ('日曬洗衣', 'SUN DRIED LAUNDRY', '#ffd84a', '#0a4a7a', '#c4161c', 'lubri', P),
  ('轉轉自助洗衣', 'ROUND & ROUND WASH', '#12263e', '#7fe0ff', '#ffffff', 'round', L), ('燙得平', 'IRONED FLAT', '#f4f1ea', '#1a1a1c', '#c4161c', 'kai', P), ('阿嬸洗衣', 'AUNTIE LAUNDRY', '#f0a8b8', '#7a1a3a', '#c4286a', 'lubri', P), ('一磅洗衣', 'BY THE POUND', '#0a7a6a', '#ffffff', '#ffe14a', 'sans', P)],
 # fruit and groceries
 [('甜過頭生果', 'TOO SWEET FRUIT', '#0a7a3c', '#ffe14a', '#ffffff', 'lubri', P), ('紅柑綠橙', 'RED & GREEN ORANGES', '#f4a020', '#1a4a20', '#ffffff', 'round', P), ('街市仔', 'LITTLE MARKET', '#c4161c', '#ffffff', '#ffe14a', 'sans', P), ('豐年糧油', 'GOOD HARVEST RICE & OIL', '#f4e4b8', '#7a1a10', '#0a5a34', 'serif', G),
  ('落地果欄', 'FRESH FROM THE LORRY', '#ffe14a', '#c4161c', '#0a6a37', 'sans', P), ('菜籃子', 'THE GREEN BASKET', '#2f7a46', '#ffffff', '#ffe14a', 'round', P), ('南北雜貨', 'NORTH & SOUTH GROCERY', '#8a1a12', '#ffd98a', '#ffd98a', 'kai', G), ('半斤八兩', 'SIX OF ONE', '#e8f0d8', '#2c5a20', '#c4161c', 'lubri', P)],
 # pots and pans
 [('鑊氣廚具', 'BREATH OF THE WOK', '#1a1a1c', '#ff9a3a', '#ff9a3a', 'kai', L), ('好餐具', 'GOOD PLATES', '#f4f4f0', '#1c4fa3', '#c4161c', 'round', P), ('大鑊', 'BIG WOK', '#c4161c', '#ffffff', '#ffe14a', 'lubri', P), ('雞公碗', 'ROOSTER BOWL', '#f0e6d0', '#a3201c', '#1c5a3a', 'kai', G),
  ('叮噹瓷器', 'CLINK CLINK PORCELAIN', '#12386e', '#f4f4ee', '#f0c878', 'serif', P), ('砧板佬', 'THE CHOPPING BOARD', '#8a5a2c', '#fff3d8', '#fff3d8', 'lubri', G), ('蒸籠店', 'STEAMER BASKETS', '#d8c08a', '#4a2a14', '#4a2a14', 'kai', G), ('不鏽鋼之家', 'HOUSE OF STEEL', '#5a6a74', '#ffffff', '#1a2a34', 'sans', P)],
 # herbal tea
 [('廿四味涼茶', 'TWENTY-FOUR HERBS', '#1a4a2c', '#ffe08a', '#ffe08a', 'kai', G), ('苦盡甘來', 'BITTER THEN SWEET', '#2a1c14', '#e8b860', '#e8b860', 'serif', G), ('清熱堂', 'COOL DOWN HALL', '#0a6a5a', '#ffffff', '#ffe14a', 'lubri', P), ('龜苓膏老店', 'OLD HERBAL JELLY', '#5a1a12', '#ffd98a', '#ffd98a', 'serif', G),
  ('一碗涼', 'A COOL BOWL', '#dcecd8', '#1f5a3a', '#1f5a3a', 'cactus', L), ('百草涼茶舖', 'HUNDRED GRASSES TEA', '#c4161c', '#ffe14a', '#ffffff', 'lubri', P), ('甘草', 'LIQUORICE ROOT', '#c8a050', '#3a2410', '#3a2410', 'kai', L), ('銅壺', 'COPPER POT', '#3a2a20', '#ff9a5a', '#ff9a5a', 'cactus', L)],
 # printing, copies
 [('快印仔', 'QUICK PRINTS', '#ffe14a', '#1a1a1c', '#c4161c', 'round', P), ('墨水印刷', 'INK PRINTING CO.', '#1a2a44', '#ffffff', '#4ac8ff', 'sans', L), ('影印五毫', 'COPIES 50 CENTS', '#f4f4f0', '#c4161c', '#1c4fa3', 'sans', P), ('名片王', 'NAME CARD KING', '#0a7a9a', '#ffffff', '#ffe14a', 'lubri', P),
  ('紙張公司', 'PAPER & PAPER', '#e8e4d8', '#3a3a3a', '#a03a22', 'cactus', L), ('印得靚', 'PRINTED PRETTY', '#d9345a', '#ffffff', '#ffe14a', 'round', P), ('圖章刻字', 'SEALS & STAMPS', '#7a1a12', '#ffe9c2', '#ffe9c2', 'kai', G), ('大字招牌', 'BIG LETTER SIGNS', '#f07a2a', '#1a1a1c', '#ffffff', 'lubri', P)],
 # pawn shops
 [('月光光大押', 'MOONLIGHT PAWN', '#0a5a34', '#ffffff', '#ffe14a', 'serif', P), ('借錢仔按', 'LITTLE LOAN PAWN', '#b0101a', '#ffe08a', '#ffe08a', 'serif', G), ('等一等押', 'WAIT A MOMENT PAWN', '#12386e', '#ffffff', '#ffe14a', 'serif', P), ('蝠鼠大押', 'THE BAT PAWN SHOP', '#1f6a4a', '#fff3c0', '#ffe14a', 'kai', G),
  ('公道押', 'FAIR PRICE PAWN', '#f4f0e0', '#a8101a', '#0a5a34', 'serif', P), ('應急按', 'IN A PINCH', '#7a0d14', '#ffd66b', '#ffd66b', 'serif', G), ('月尾大押', 'END OF MONTH PAWN', '#0f5a5a', '#ffffff', '#ffe14a', 'lubri', P), ('不倒翁押', 'ROLY-POLY PAWN', '#c8a23a', '#4a120c', '#4a120c', 'kai', G)],
 # telephones, electrical things
 [('打出打入', 'IN & OUT CALLS', '#1c1c24', '#4affc0', '#ffffff', 'round', L), ('爆芒維修', 'CRACKED SCREENS FIXED', '#ffe14a', '#c4161c', '#1a1a1c', 'sans', P), ('叉電站', 'CHARGE UP', '#0a9a6a', '#ffffff', '#ffe14a', 'round', P), ('電線杆電器', 'TELEGRAPH POLE ELECTRIC', '#12386e', '#ffffff', '#ff6a3a', 'sans', P),
  ('風扇仔', 'THE LITTLE FAN', '#e4f0f4', '#0a5a8a', '#c4161c', 'round', P), ('燈泡屋', 'HOUSE OF BULBS', '#1a1410', '#ffd86a', '#ffd86a', 'cactus', L), ('二手相機', 'USED CAMERAS', '#2a2a2c', '#f4f4f0', '#ff8a5a', 'sans', L), ('收音機佬', 'THE RADIO MAN', '#8a3a1c', '#ffe9c2', '#ffe9c2', 'lubri', G)],
 # animals
 [('毛孩子', 'FURRY CHILDREN', '#f8d8a8', '#5a2c10', '#c4501c', 'round', P), ('金魚佬', 'THE GOLDFISH MAN', '#0a6a9a', '#ffd23a', '#ffffff', 'lubri', P), ('貓打盹', 'CAT NAP', '#e8e4dc', '#2a2a2c', '#e07a4a', 'kai', L), ('汪星', 'PLANET WOOF', '#1c2440', '#ffc86a', '#ffc86a', 'round', L),
  ('水族小舖', 'SMALL AQUARIUM', '#0a3a5a', '#7fe0ff', '#7fe0ff', 'cactus', L), ('雀仔店', 'THE BIRD SHOP', '#c8d84a', '#1f4a1c', '#c4161c', 'lubri', P), ('尾巴搖', 'WAGGING TAIL', '#e8447a', '#ffffff', '#ffe14a', 'round', P), ('龜兔', 'TORTOISE & HARE', '#4a6a3a', '#f4f0d8', '#f4f0d8', 'kai', G)],
 # flats for sale
 [('有瓦遮頭地產', 'ROOF OVERHEAD PROPERTIES', '#0a5a9a', '#ffffff', '#ffe14a', 'sans', P), ('百呎地產', 'HUNDRED FEET HOMES', '#ffd814', '#1a1a1c', '#c4161c', 'sans', P), ('望海樓地產', 'SEA VIEW (PARTLY)', '#0a7a5a', '#ffffff', '#ffe14a', 'serif', P), ('上樓置業', 'UPSTAIRS HOMES', '#c4161c', '#ffffff', '#ffe14a', 'sans', P),
  ('門匙地產', 'KEYS IN HAND', '#f07a1c', '#ffffff', '#1a1a1c', 'round', P), ('四正單位', 'SQUARE ROOMS', '#3a1a5a', '#ffffff', '#ffd23a', 'sans', P), ('好鄰居地產', 'GOOD NEIGHBOUR', '#2f8a4a', '#ffffff', '#ffe14a', 'round', P), ('騎樓置業', 'BALCONY PROPERTIES', '#e8f0f4', '#12386e', '#c4161c', 'serif', P)],
 # doctors, dentists
 [('仁術醫務所', 'DR. ON CALL', '#f4f8f6', '#0a6a4a', '#c4161c', 'serif', P), ('笑口牙科', 'WIDE SMILE DENTAL', '#0a8ab0', '#ffffff', '#ffffff', 'round', P), ('一針見效', 'ONE NEEDLE CLINIC', '#e8f4ec', '#1f6a50', '#1f6a50', 'kai', P), ('老中醫', 'THE OLD DOCTOR', '#5a2c1a', '#f4dca8', '#f4dca8', 'kai', G),
  ('跌打酒', 'BONE SETTER', '#ffe9b0', '#a8101a', '#1a1a1c', 'serif', P), ('大牙細牙', 'BIG TOOTH SMALL TOOTH', '#d8f0f4', '#0a4a7a', '#e0486a', 'round', P), ('推拿館', 'PUSH & KNEAD', '#0a5a4a', '#ffe9b8', '#ffe9b8', 'sans', P), ('慢慢好', 'SLOWLY BETTER', '#f0eadc', '#4a5a40', '#4a5a40', 'cactus', L)],
 # incense, paper for the ancestors
 [('一炷香', 'ONE STICK OF INCENSE', '#c4161c', '#ffe08a', '#ffe08a', 'kai', G), ('金銀衣紙', 'GOLD & SILVER PAPER', '#ffc81e', '#a8101a', '#a8101a', 'serif', P), ('紙馬紙車', 'PAPER HORSE & CART', '#8a0f12', '#ffd66b', '#ffd66b', 'serif', G), ('老街香燭', 'OLD STREET CANDLES', '#5a120c', '#f4c86a', '#f4c86a', 'kai', G),
  ('拜得神多', 'MANY PRAYERS', '#e23a14', '#ffe9b0', '#ffe14a', 'lubri', P), ('香煙裊裊', 'CURLING SMOKE', '#2a1a16', '#e8a860', '#e8a860', 'cactus', L), ('大紅燭', 'BIG RED CANDLE', '#d8161d', '#ffffff', '#ffe14a', 'lubri', P), ('福祿壽香莊', 'THREE STARS INCENSE', '#1f4a2c', '#ffd98a', '#ffd98a', 'serif', G)],
 # rooms to sleep in
 [('一宿賓館', 'ONE NIGHT GUEST HOUSE', '#12264a', '#ffffff', '#ff6a8a', 'sans', L), ('枕頭旅舍', 'PILLOW HOSTEL', '#f4e8d0', '#3a2a4a', '#3a2a4a', 'round', P), ('過客酒店', 'PASSER-BY HOTEL', '#1a1a1c', '#e8cf9a', '#e8cf9a', 'cactus', L), ('月租房', 'ROOMS BY THE MONTH', '#c4161c', '#ffffff', '#ffe14a', 'sans', P),
  ('九樓後座', 'NINTH FLOOR REAR', '#0a3a4a', '#9fe8ff', '#ff8a5a', 'sans', L), ('夜貓賓館', 'NIGHT CAT GUEST HOUSE', '#2a1a4a', '#ff8ad0', '#7fd7ff', 'round', L), ('海鳥酒店', 'SEABIRD HOTEL', '#e8eef0', '#12386e', '#8a5a1a', 'cactus', L), ('燈塔旅館', 'LIGHTHOUSE INN', '#8a1a2a', '#fff0d0', '#ffe14a', 'serif', L)],
 # tailors, cloth
 [('一剪裁縫', 'ONE CUT TAILOR', '#141820', '#e0c084', '#e0c084', 'serif', L), ('布碎', 'OFFCUTS', '#d8c8a8', '#4a2a3a', '#4a2a3a', 'kai', L), ('西裝友', 'THE SUIT FELLOW', '#2a3a5a', '#f4f0e4', '#e0c084', 'cactus', L), ('改衫婆婆', 'GRANNY ALTERATIONS', '#f0b8c8', '#5a1a3a', '#a3284a', 'lubri', P),
  ('長衫記', 'THE LONG GOWN', '#7a1a2a', '#ffe0b8', '#ffe0b8', 'kai', G), ('鈕扣', 'BUTTONS', '#f4f1ea', '#1a1a1c', '#c4161c', 'round', L), ('花布街坊', 'PRINTED COTTON', '#1c6a7a', '#ffffff', '#ffd23a', 'lubri', P), ('拉鏈', 'ZIP', '#1a1a1c', '#ff5a3a', '#ffffff', 'sans', L)],
]
for t, row in enumerate(ROWS):
    for v, name in enumerate(row): over(t, v, name, v * 512, t * 128)

# ---- thirty-two that hang down the walls, 128 by 768
TALL = [('粥麵專家', '#ffd23a', '#b0101a', 'lubri'), ('燒臘飯店', '#b0101a', '#ffe14a', 'serif'), ('五金工程', '#1c4fa3', '#ffffff', 'sans'), ('洗衣', '#1c8ac0', '#ffffff', 'round'), ('涼茶', '#1a4a2c', '#ffe08a', 'kai'), ('月光大押', '#0a5a34', '#ffffff', 'serif'), ('一宿賓館', '#12264a', '#ff9ab8', 'sans'), ('海鳥酒店', '#1a4a6a', '#ffe0a8', 'round'),
 ('跌打', '#f4f4ee', '#c8161d', 'kai'), ('牙醫', '#ffffff', '#0a5a9a', 'sans'), ('麻雀學校', '#0a6a4a', '#ffe14a', 'serif'), ('卡拉永遠唱', '#2a1448', '#ff7ad0', 'round'), ('海鮮酒家', '#7a1a1a', '#ffd8a0', 'kai'), ('足底按摩', '#0a6a6a', '#ffffff', 'sans'), ('補習社', '#ffd814', '#12386e', 'sans'), ('琴行', '#1a1a1c', '#e8cf9a', 'cactus'),
 ('照相', '#d9345a', '#ffffff', 'lubri'), ('眼鏡', '#12264a', '#ffffff', 'sans'), ('金行', '#7a0d14', '#f6d27c', 'serif'), ('海味', '#c4161c', '#ffe14a', 'lubri'), ('蛇羹', '#1f4a2c', '#ffd23a', 'kai'), ('打邊爐', '#e23a14', '#fff3c0', 'lubri'), ('冰室', '#0d5a4a', '#fff3d0', 'lubri'), ('大排檔', '#0a6a37', '#ffffff', 'lubri'),
 ('地產', '#0a5a9a', '#ffe14a', 'sans'), ('印刷', '#f4f4f0', '#1c4fa3', 'sans'), ('棋社', '#5a2c1a', '#f4dca8', 'kai'), ('武館', '#a8101a', '#ffffff', 'kai'), ('髮廊', '#17171b', '#7fd7ff', 'cactus'), ('神仙算命', '#ffe9b0', '#a8101a', 'serif'), ('中藥', '#f3ead2', '#0a5a34', 'kai'), ('酒樓夜宵', '#d8161d', '#ffe14a', 'serif')]
for i, (zh, back, ink, k) in enumerate(TALL):
    dark = sum(hx(back)[:3]) < 330; b = Board(128, 768, back, 0.42 if dark else 0.72); n = len(zh)
    if i % 4 == 1: b.box(0, 0, 128, 110, ink, 0.9); b.text(zh[0], 64, 54, 'kai' if k != 'kai' else 'serif', 78, back, 0.4, 900); top = 116
    elif i % 4 == 2: b.box(6, 6, 122, 762, None, 1.0, 40, 6, ink); top = 40
    elif i % 4 == 3: [b.d.ellipse([(x - 5) * S, (y - 5) * S, (x + 5) * S, (y + 5) * S], fill=hx(ink)) or b.e.ellipse([(x - 5) * S, (y - 5) * S, (x + 5) * S, (y + 5) * S], fill=255) for y in range(16, 764, 28) for x in (11, 117)]; top = 20
    else: b.box(4, 4, 124, 764, None, 0.9, 4, 4, ink); top = 24
    low = 40 if i % 4 == 2 else 22; px = min(98, (768 - low - top) / n - 4); b.text(zh, 64, (top + 768 - low) / 2, k, int(px), ink, 1.0, {'serif': 900, 'sans': 900, 'round': 800}.get(k), 1, int((768 - low - top) / n - px), down=True); b.done(i * 128, 2048, 0.9)

# ---- sixteen broad ones that hang over the road, 512 by 256
WIDE = [('阿強車仔麵', 'CART NOODLES', '#ffd23a', '#b0101a', 'lubri'), ('燒臘', 'ROAST GOOSE  G/F', '#b0101a', '#ffe14a', 'serif'), ('大押', 'PAWN', '#0a5a34', '#ffffff', 'serif'), ('一宿賓館', 'GUEST HOUSE  5/F', '#12264a', '#ffffff', 'sans'), ('夜夜唱', 'KARAOKE  3/F', '#2a1448', '#ff7ad0', 'round'), ('五金', 'HARDWARE', '#1c4fa3', '#ffffff', 'sans'), ('武館', 'BOXING HALL  2/F', '#a8101a', '#ffffff', 'kai'), ('涼茶', 'HERBAL TEA', '#1a4a2c', '#ffe08a', 'kai'),
 ('早晨茶樓', 'TEA HOUSE', '#0a5a34', '#ffe08a', 'kai'), ('牙科', 'DENTIST  1/F', '#f6f7f2', '#0a5a9a', 'sans'), ('酒吧', 'BAR  B/F', '#141418', '#ff5a7a', 'cactus'), ('金行', 'GOLD', '#7a0d14', '#f6d27c', 'serif'), ('足浴', 'FOOT BATH  4/F', '#7a1a4a', '#ffd8a0', 'round'), ('海鮮', 'SEAFOOD', '#0a5a8a', '#ffffff', 'lubri'), ('麻雀', 'MAHJONG', '#0a6a4a', '#ffe14a', 'serif'), ('甜品', 'DESSERTS', '#fbe3e6', '#8a1f44', 'round')]
for i, (zh, en, back, ink, k) in enumerate(WIDE):
    dark = sum(hx(back)[:3]) < 330; b = Board(512, 256, back, 0.42 if dark else 0.74); up = i % 3
    if up == 0: b.box(6, 6, 506, 250, None, 1.0, 10, 5, ink); b.text(zh, 256, 100, k, 150 if len(zh) < 4 else 112, ink, 1.0, 900, 1.05, 6, fit=440); b.box(6, 192, 506, 250, ink, 1.0, 0); b.text(en, 256, 220, 'oswald', 40, back, 0.5, 600, 1, 3, fit=460)
    elif up == 1: b.box(0, 0, 512, 56, ink, 0.9); b.text(en, 256, 27, 'oswald', 38, back, 0.5, 600, 1, 4, fit=470); b.text(zh, 256, 152, k, 168 if len(zh) < 4 else 118, ink, 1.0, 900, 1.1, 10, fit=470)
    else: b.box(8, 8, 504, 248, None, 1.0, 60, 6, ink); b.text(zh, 256, 108, k, 140 if len(zh) < 4 else 108, ink, 1.0, 900, 1.0, 12, fit=400); b.text(en, 256, 208, 'oswald', 34, ink, 0.9, 600, 1, 4, fit=380)
    b.done((i % 8) * 512, 2816 + (i // 8) * 256, 0.9, True)

# ---- sixteen small ones on an arm, 256 by 256
for i, (zh, back, ink, k, round_) in enumerate([('粉', '#ffd23a', '#b0101a', 'lubri', 1), ('燒', '#b0101a', '#ffe14a', 'serif', 0), ('匙', '#1c4fa3', '#ffffff', 'sans', 0), ('洗', '#1c8ac0', '#ffffff', 'round', 1), ('果', '#0a7a3c', '#ffe14a', 'lubri', 1), ('鑊', '#1a1a1c', '#ff9a3a', 'kai', 0), ('涼', '#1a4a2c', '#ffe08a', 'kai', 1), ('印', '#ffe14a', '#1a1a1c', 'sans', 0),
 ('押', '#b0101a', '#ffffff', 'serif', 1), ('電', '#12386e', '#ffe14a', 'sans', 0), ('魚', '#0a6a9a', '#ffd23a', 'lubri', 1), ('樓', '#c4161c', '#ffffff', 'sans', 0), ('醫', '#f4f8f6', '#c4161c', 'serif', 0), ('香', '#8a0f12', '#ffd66b', 'kai', 1), ('宿', '#12264a', '#ff9ab8', 'sans', 0), ('衣', '#141820', '#e0c084', 'cactus', 1)]):
    b = Board(256, 256, back, 0.5 if sum(hx(back)[:3]) < 330 else 0.74); b.box(8, 8, 248, 248, None, 1.0, 110 if round_ else 14, 8, ink); b.text(zh, 128, 126, k, 150, ink, 1.0, 900); b.done(i * 256, 3328, 0.7)

# ---- names of houses over their doors, 512 by 128
HOUSES = [('榕蔭大廈', 'BANYAN SHADE MANSION'), ('望遠樓', 'FAR SIGHT HOUSE'), ('海旭大廈', 'SEA DAWN BUILDING'), ('金鼎商業大廈', 'GOLDEN TRIPOD COMMERCIAL BUILDING'), ('貓蔭樓', 'CAT SHADE HOUSE'), ('長明工業大廈', 'EVER BRIGHT INDUSTRIAL BUILDING'), ('雲起中心', 'RISING CLOUD CENTRE'), ('晨星商廈', 'MORNING STAR TOWER'),
 ('南薰樓', 'SOUTH WIND HOUSE'), ('百鳥朝窗大廈', 'HUNDRED BIRDS MANSION'), ('港岸中心', 'SHORELINE CENTRE'), ('松濤閣', 'PINE WAVES COURT'), ('月桂大樓', 'LAUREL BUILDING'), ('千帆廣場', 'THOUSAND SAILS PLAZA'), ('和風樓', 'GENTLE WIND HOUSE'), ('東籬大廈', 'EAST FENCE MANSION')]
for i, (zh, en) in enumerate(HOUSES):
    back, ink = [('#3a3633', '#e8cf9a'), ('#d8d2c6', '#2a2622'), ('#5a1a16', '#f4d89a'), ('#22282e', '#f0f4f6')][i % 4]; b = Board(512, 128, back, 0.0); b.text(zh, 256, 48, ['serif', 'kai', 'serif', 'cactus'][i % 4], 72, ink, 0.55, 900, 1.05, 16, fit=470, shade='#141210' if i % 4 != 1 else '#a8a296'); b.text(en, 256, 104, 'latin', 22, ink, 0.4, 600, 1, 4, fit=460); b.done((i % 8) * 512, 3584 + (i // 8) * 128, 0.6)

# ---- small things, 256 by 256: what a kitchen offers, the box by the door, the rules, numbers of houses
for j in range(4): # menus: rows of dishes and prices on coloured paper
    b = Board(256, 256, ['#c4161c', '#ffe14a', '#f4f4f0', '#0a5a34'][j], 0.5); ink = ['#ffe9b0', '#a8101a', '#1a1a1c', '#fff3c0'][j]; dish = ['叉燒飯', '雲吞麵', '炒牛河', '咖喱魚蛋', '豉油雞', '熱奶茶', '菠蘿油', '瘦肉粥', '乾炒意粉', '煲仔飯', '餐蛋麵', '紅豆冰']
    b.text(['是日精選', '常餐', '特價', '夜宵'][j], 128, 30, 'lubri', 40, ink, 0.6, gap=8); [(b.text(dish[(i + j * 5) % 12], 82, 72 + i * 25, 'sans', 21, ink, 0.6, 700, fit=130), b.text(f'${18 + (i * 7 + j * 5) % 41}', 206, 72 + i * 25, 'oswald', 21, ink, 0.6, 600)) for i in range(7)]; b.done(j * 256, 3840, 0.4)
b = Board(256, 256, '#8a8f92', 0.0) # letter boxes
for y in range(6):
    for x in range(4): b.box(6 + x * 62, 5 + y * 41, 64 + x * 62, 42 + y * 41, R.choice(['#a8adb0', '#9ba1a4', '#b2b6b6', '#7f8a86']), None, 2, 1, '#4a4e50'); b.box(18 + x * 62, 14 + y * 41, 52 + x * 62, 18 + y * 41, '#1a1c1e'); b.text(f'{y + 1}{"ABCD"[x]}', 35 + x * 62, 30 + y * 41, 'oswald', 13, '#1a1c1e', 0, 600)
b.done(1024, 3840, 0.9)
b = Board(256, 256, '#e8e6de', 0.0); [b.d.ellipse([88 * S, 14 * S, 168 * S, 94 * S], outline=hx('#c4161c'), width=9 * S), b.d.line([101 * S, 27 * S, 155 * S, 81 * S], fill=hx('#c4161c'), width=9 * S)]; b.text('不准停車', 128, 128, 'sans', 48, '#c4161c', 0, 900, gap=4); b.text('NO PARKING', 128, 168, 'oswald', 30, '#c4161c', 0, 600, gap=2); b.text('阻塞通道 即時拖走', 128, 212, 'sans', 22, '#1a1a1c', 0, 700); b.done(1280, 3840, 1.0)
b = Board(256, 256, '#ffd23a', 0.0); b.d.polygon([(128 * S, 12 * S), (228 * S, 176 * S), (28 * S, 176 * S)], outline=hx('#1a1a1c'), width=12 * S); b.d.polygon([(x * S, y * S) for x, y in ((140, 50), (100, 112), (126, 112), (112, 160), (158, 92), (130, 92))], fill=hx('#1a1a1c')); b.text('高壓危險', 128, 206, 'sans', 44, '#c4161c', 0, 900); b.text('DANGER', 128, 240, 'oswald', 24, '#1a1a1c', 0, 600); b.done(1536, 3840, 0.8)
b = Board(256, 256, '#0a4a9a', 0.0); b.text('P', 128, 100, 'latin', 190, '#ffffff', 0.8, 800); b.text('停車場入口', 128, 216, 'sans', 38, '#ffffff', 0.8, 800, fit=236); b.done(1792, 3840, 0.6)
for i in range(16): # numbers of houses, 128 by 128
    b = Board(128, 128, ['#1c4fa3', '#1a1a1c', '#0a5a34', '#a8101a'][i % 4], 0.0); b.box(5, 5, 123, 123, None, None, 6, 3, '#f0ece0'); b.text(str([18, 27, 36, 42, 55, 63, 71, 88, 96, 104, 112, 129, 147, 168, 203, 236][i]), 64, 62, 'oswald', 62, '#f4f1e6', 0, 600, fit=104); b.done(2048 + (i % 8) * 128, 3840 + (i // 8) * 128, 0.9)
SHEET.save(sys.argv[4] if len(sys.argv) > 4 else OUT.with_suffix('.png')); png = sys.argv[4] if len(sys.argv) > 4 else str(OUT.with_suffix('.png'))
subprocess.run([KTX, 'create', '--format', 'R8G8B8A8_SRGB', '--assign-tf', 'srgb', '--assign-primaries', 'bt709', '--encode', 'basis-lz', '--clevel', '2', '--qlevel', '150', '--threads', '4', '--generate-mipmap', png, str(OUT)], check=True)
print(OUT.stat().st_size // 1024, 'KB')
