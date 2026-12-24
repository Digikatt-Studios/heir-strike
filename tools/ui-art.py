#!/usr/bin/env python3
"""Draws everything in public/ui from the game's own tileset and character sheets.

    pip install pillow && python3 tools/ui-art.py

Icons and frames are pixel maps in the tileset's colours. The title scene is built from its tiles.
Frames are saved 12 times too big, so browsers that smooth scaled borders still show square pixels.
"""
from pathlib import Path
from PIL import Image, ImageColor

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'ui'
TILES = Image.open(ROOT / 'tileset.png').convert('RGBA')

COLOURS = {
    'K': '#141b1b',                                                        # outline
    'W': '#f1ece2', 'V': '#e7dccb', 'S': '#e0c4a1', 'T': '#b8a194', 'U': '#a6857c',  # stone, light to dark
    'Y': '#ffad5d', 'O': '#f38c4c', 'B': '#a3754e', 'N': '#965340', 'X': '#61372e',  # wood
    'L': '#abc2bc', 'M': '#759892', 'D': '#4a5270', 'C': '#548789',        # steel
    'R': '#e0394c', 'r': '#ae3b4c', 'e': '#4b3640', 'G': '#ffe166',
}


def rgba(key, alpha=255):
    return ImageColor.getrgb(COLOURS[key]) + (alpha,)


def draw(rows):
    size = max(map(len, rows)), len(rows)
    img = Image.new('RGBA', size)
    for y, row in enumerate(rows):
        for x, key in enumerate(row):
            if key != '.':
                img.putpixel((x, y), rgba(key))
    return img


def save(img, name, scale=1):
    img = img.resize((img.width * scale, img.height * scale), Image.NEAREST)
    small = img.quantize(128, method=Image.Quantize.FASTOCTREE)
    exact = small.convert('RGBA').tobytes() == img.tobytes()
    (small if exact else img).save(OUT / f'{name}.png', optimize=True)


ICONS = {
    'sword': '''
............KKK.
...........KWWK.
..........KWWLK.
.........KWWLK..
........KWWLK...
.......KWWLK....
......KWWLK.....
.KK..KWWLK......
.KGKKWWLK.......
..KGGWLK........
...KGGK.........
..KNKGGK........
.KNK.KGGK.......
KBK...KKK.......
KKK.............
................''',
    'shield': '''
..KKKKKKKKKKKK..
..KYYYYYYYYYYK..
..KYCCCWWCCCYK..
..KYCCCWWCCCYK..
..KYCCCWWCCCYK..
..KYWWWWWWWWYK..
..KYWWWWWWWWYK..
..KYCCCWWCCCYK..
..KYCCCWWCCCYK..
..KYCCCWWCCCYK..
...KYCCWWCCYK...
...KYCCWWCCYK...
....KYCWWCYK....
.....KYYYYK.....
......KKKK......
................''',
    'bow': '''
....KKKKK.......
....KBBBBKK.....
....KWKKYBBK....
....KWK.KKYBK...
....KWK...KYBK..
....KWK...KBBK..
.KKKKWKKKKKKKKK.
KRRKKWKKKKKKLLKK
KRRYYYYYYYYYLWWK
KRRKKWKKKKKKLLKK
.KKKKWKKKKKKKKK.
....KWK...KBBK..
....KWK...KYBK..
....KWK.KKYBK...
....KWKKYBBK....
....KBBBBKK.....''',
    'bomb': '''
..........KKK...
.........KGYGK..
........KBKYKK..
.......KBK.KK...
.....KKKKKK.....
....KDDDDDDK....
...KDLWDDDDDK...
..KDLWDDDDDDDK..
..KDWDDDDDDDDK..
..KDDDDDDDDDDK..
..KDDDDDDDDDeK..
..KDDDDDDDDeeK..
...KDDDDDeeeK...
....KDeeeeeK....
.....KKKKKK.....
................''',
    'trap': '''
................
...K...KK...K...
..KWK.KWWK.KWK..
..KWLKKWLKKLWK..
.KKLLLLLLLLLLKK.
KLLMKKKKKKKKMLLK
KLMK........KMLK
KLMK..KRRK..KMLK
KLMK..KrrK..KMLK
KLMK........KMLK
KLLMKKKKKKKKMLLK
.KKMMMMMMMMMMKK.
..KWLKKWLKKLWK..
..KWK.KWWK.KWK..
...K...KK...K...
................''',
    'dash': '''
................
......KKKKKKK...
.WWW..KYYYYYK...
......KBBBBBK...
......KOOOOOK...
WWWW..KOOOOOK...
......KOOOOOK...
......KOOOOOKKK.
.WWW..KOOOOOOOOK
......KOOOOOOOOK
......KBOOOOOOBK
......KKKKKKKKKK
......KXXXK.KXXK
......KKKKK.KKKK
................
................''',
    'pack': '''
................
.....KKKKKK.....
....KNKKKKNK....
....KNK..KNK....
..KKKKKKKKKKKK..
.KYYYYYYYYYYYYK.
.KOOOOOOOOOOOOK.
.KOOOOKKKKOOOOK.
.KNNNNKGGKNNNNK.
.KKKKKKGGKKKKKK.
.KBBBBKKKKBBBBK.
.KBBBBBBBBBBBBK.
.KBBBBBBBBBBBBK.
.KNNBBBBBBBBNNK.
..KKKKKKKKKKKK..
................''',
    'gear': '''
......KKKK......
..KK..KLLK..KK..
.KLLKKKLLKKKLLK.
.KLLLLLLLLLLLLK.
..KLLLLLLLLLLK..
..KLLLKKKKLLLK..
KKKLLK....KLLKKK
KLLLLK....KLLLLK
KMMMLK....KLMMMK
KKKMMK....KMMKKK
..KMMMKKKKMMMK..
..KMMMMMMMMMMK..
.KMMMMMMMMMMMMK.
.KMMKKKMMKKKMMK.
..KK..KMMK..KK..
......KKKK......''',
    'full': '''
KKKKKK....KKKKKK
KWWWWK....KWWWWK
KWWWWK....KWWWWK
KWWKKK....KKKWWK
KWWK........KWWK
KKKK........KKKK
................
................
................
................
KKKK........KKKK
KVVK........KVVK
KVVKKK....KKKVVK
KVVVVK....KVVVVK
KVVVVK....KVVVVK
KKKKKK....KKKKKK''',
    'pencil': '''
.......KK..
......KRRK.
.....KYKRRK
....KYYOKRK
...KYYOOOK.
..KYYOOOK..
.KYYOOOK...
.KSYOOK....
KSSSOK.....
KKSSK......
KKKK.......''',
    'back': '''
................
................
......KK........
.....KNK........
....KNNK........
...KNNNKKKKKKK..
..KNNNNNNNNNNK..
.KNNNNNNNNNNNK..
.KNNNNNNNNNNNK..
..KNNNNNNNNNNK..
...KNNNKKKKKKK..
....KNNK........
.....KNK........
......KK........
................
................''',
    'close': '''
................
................
..KKKK....KKKK..
..KWWWK..KWWWK..
..KWWWWKKWWWWK..
...KWWWWWWWWK...
....KWWWWWWK....
.....KWWWWK.....
.....KVVVVK.....
....KVVVVVVK....
...KVVVVVVVVK...
..KVVVVKKVVVVK..
..KVVVK..KVVVK..
..KKKK....KKKK..
................
................''',
}

HEART = '''
..KK...KK..
.KRRK.KRRK.
KRWRRKRRRRK
KRWRRRRRRRK
KRRRRRRRRrK
.KRRRRRRrK.
..KRRRRrK..
...KRRrK...
....KrK....
.....K.....'''.split()


def hearts():
    """Five hearts side by side: empty, a quarter, a half, three quarters, full."""
    strip = Image.new('RGBA', (55, 10))
    for quarters, edge in enumerate([0, 3, 6, 8, 11]):
        rows = [''.join('e' if key in 'RrW' and x >= edge else key for x, key in enumerate(row)) for row in HEART]
        strip.paste(draw(rows), (quarters * 11, 0))
    return strip


def frame(size, fill, light, shade, lip=0, lip_colour='N', cut=2, sunk=False, edge='K'):
    """A square with an outline, a lit top edge and, for things that stand up, a lip below."""
    img = Image.new('RGBA', (size, size))
    face = size - lip
    for y in range(size):
        for x in range(size):
            if min(x, size - 1 - x) + min(y, size - 1 - y) < cut:
                continue
            if x in (0, size - 1) or y in (0, size - 1) or min(x, size - 1 - x) + min(y, size - 1 - y) == cut:
                key = edge
            elif y >= face - 1:
                key = lip_colour
            elif y == 1:
                key = shade if sunk else light
            elif y == face - 2:
                key = light if sunk else shade
            else:
                key = fill
            img.putpixel((x, y), rgba(key))
    return img


def tablet():
    """The inscribed stone from the castle ruins, blank, with a base so it stands."""
    size, img = 32, frame(32, 'V', 'W', 'S', lip=4, lip_colour='U', cut=2)
    for y in range(1, 27):
        for x in range(1, size - 1):
            near = min(x, size - 1 - x), min(y, 27 - y)
            if img.getpixel((x, y))[3] == 0 or img.getpixel((x, y)) == rgba('K'):
                continue
            knob = near[0] <= 7 and near[1] <= 7 and near[0] + near[1] <= 12
            if knob:
                key = 'W' if y == 1 else 'S'
                if near[0] + near[1] == 12 or near[0] == 7 or near[1] == 7:
                    key = 'T'
            elif min(near) <= 3:
                key = 'S'
            elif min(near) == 4:
                key = 'T'
            else:
                key = 'V'
            img.putpixel((x, y), rgba(key))
    for x in range(2, size - 2):  # joint between the stone and its base
        img.putpixel((x, 27), rgba('N'))
    return img


def gate():
    """A castle gate going up, ten pictures side by side. The bars gather speed and slow down again."""
    width, height, left, right, top, floor = 40, 36, 10, 29, 9, 34
    strip = Image.new('RGBA', (width * 10, height))
    corner = [4, 2, 1, 1]
    for i, up in enumerate([0, 0, 1, 3, 7, 12, 16, 18, 19, 19]):
        img = Image.new('RGBA', (width, height))
        for y in range(height):
            for x in range(width):
                side = 0 if y >= 7 else 3  # the wall is a little narrower than its battlements
                if y < 7:
                    if y < 3 and (x // 5) % 2:
                        continue
                    edge = y in (0, 6) or x in (0, width - 1) or y < 3 and x % 5 in (0, 4) and (x // 5) % 2 == 0 or y == 3 and (x // 5) % 2
                    key = 'K' if edge else 'W' if y == 1 else 'S'
                elif x < 3 or x > width - 4:
                    continue
                else:
                    row = (y - 7) // 5
                    joint = (y - 7) % 5 == 4 or (x + row % 2 * 4) % 8 == 0
                    key = 'K' if x in (3, width - 4) or y == height - 1 else 'T' if joint else 'S'
                    if y == 7:
                        key = 'U'
                step = corner[y - top] if 0 <= y - top < 4 else 0
                if top - 1 <= y <= floor and left - 1 + step <= x <= right + 1 - step:
                    inside = y >= top and left + step <= x <= right - step
                    key = 'K'
                    if inside:
                        key = 'X' if y >= floor - 3 else 'e'
                        if y >= floor - 3 and (x + y) % 5 == 0:
                            key = 'N'
                        line = y + up - top  # where in the bars, which hang from above
                        if line <= floor - top - 1:
                            if (x - left) % 4 in (1, 2):
                                key = ('L' if (x - left) % 4 == 1 else 'M')
                            elif line % 7 in (3, 4) and line < 22:
                                key = 'M' if line % 7 == 3 else 'D'
                        elif line == floor - top and (x - left) % 4 == 1:
                            key = 'L'
                img.putpixel((x, y), rgba(key))
        strip.paste(img, (i * width, 0))
    return strip


def disc(size, fill, light, rim, alpha=235):
    """A round button. Drawn at the size it is shown, because circles do not stretch."""
    img, middle = Image.new('RGBA', (size, size)), (size - 1) / 2
    for y in range(size):
        for x in range(size):
            far = ((x - middle) ** 2 + (y - middle) ** 2) ** .5 - size / 2
            if far > 0:
                continue
            if far > -1.1:
                colour = rgba('K')
            elif far > -3.1:
                colour = rgba(light if y < middle else rim)
            else:
                colour = rgba(fill, alpha)
            img.putpixel((x, y), colour)
    return img


def scene():
    """The title: the ruined castle, with the four heirs come to claim it."""
    castle, ruins, grass = 224 * 16, 246 * 16, 90 * 16
    img = Image.new('RGBA', (480, 270))
    tile = lambda x, y, w=16, h=16: TILES.crop((x, y, x + w, y + h))
    put = lambda piece, x, y: img.alpha_composite(piece, (x, y))
    lawn = [0, 0, 0, 16, 0, 0, 32, 0, 48, 0, 0]
    for y in range(17):
        for x in range(30):
            put(tile(lawn[(x * 7 + y * 5 + x * y) % 11], grass), x * 16, y * 16)
    middle = 152
    for y in range(12, 17):
        for i in range(5):
            put(tile([0, 16, 16, 16, 32][i], 86 * 16), middle - 40 + i * 16, y * 16)
    top = 34
    put(tile(176, castle, 144, 96), middle - 72, top)
    wall = top + 96
    x = middle - 72
    for piece in [(176, 16), (64, 32), (128, 48), (80, 32), (176, 16)]:
        put(tile(piece[0], castle + 96, piece[1], 48), x, wall)
        x += piece[1]
    put(tile(32, castle + 160, 48, 32), middle - 24, wall + 48)
    column, broken, statue = tile(0, castle, 16, 48), tile(32, castle, 16, 48), tile(16, castle + 192, 32, 48)
    for x, piece in [(middle - 96, column), (middle + 80, broken), (middle - 64, statue), (middle + 32, statue)]:
        put(piece, x, wall + 14)
    put(tile(192, castle + 176, 48, 16), middle + 74, wall + 66)
    trees, tree, house = tile(0, castle + 448, 64, 48), tile(64, castle + 448, 32, 32), tile(0, ruins, 64, 48)
    for x, y in [(-14, -14), (36, -22), (262, -20), (312, -12), (366, -22), (420, -10), (-24, 24), (440, 26)]:
        spot = Image.new('RGBA', img.size)
        spot.paste(trees, (x, y))
        img.alpha_composite(spot)
    for x, y in [(4, 80), (262, 52), (442, 90), (300, 214), (10, 206), (444, 210)]:
        put(tree, x, y)
    put(house, 340, 60)
    put(tile(128, ruins, 48, 48), 266, 100)
    put(tile(32, ruins + 48, 16, 48), 330, 150)
    put(tile(96, ruins + 48, 80, 32), 370, 170)
    for x, y in [(40, 190), (246, 176), (62, 236), (236, 232), (420, 150)]:
        put(tile(0, 116 * 16), x, y)
    for i, (colour, x, y) in enumerate([('blue', -46, 214), ('red', -16, 226), ('green', 14, 226), ('purple', 44, 214)]):
        sheet = Image.open(ROOT / 'public' / f'player-sheet-{colour}.png').convert('RGBA')
        put(sheet.crop((64, 0, 96, 32)), middle + x - 16, y)
    return img


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    names = list(ICONS)
    for name in names:
        save(draw(ICONS[name].split()), name)
    save(hearts(), 'hearts')
    save(gate(), 'gate')
    save(tablet(), 'tablet', 12)
    save(frame(16, 'O', 'Y', 'O', lip=3, lip_colour='N'), 'wood', 12)
    save(frame(16, 'Y', 'G', 'Y', lip=3, lip_colour='N'), 'wood-lit', 12)
    save(frame(16, 'S', 'W', 'S', lip=3, lip_colour='U'), 'stone', 12)
    save(frame(16, 'V', 'W', 'V', lip=3, lip_colour='U'), 'stone-lit', 12)
    save(frame(16, 'T', 'T', 'T', lip=1, lip_colour='T', edge='U'), 'stone-off', 12)
    save(frame(16, 'O', 'N', 'O', sunk=True), 'wood-in', 12)
    save(frame(16, 'S', 'U', 'S', sunk=True), 'stone-in', 12)
    save(frame(16, 'W', 'W', 'T', sunk=True), 'field', 12)
    save(frame(16, 'X', 'N', 'K', sunk=True), 'slot', 12)
    save(frame(16, 'N', 'B', 'X', lip=0), 'board', 12)
    for size in (40, 33, 30, 26, 23):
        save(disc(size, 'X', 'Y' if size in (40, 33, 30) else 'T', 'N' if size in (40, 33, 30) else 'U'), f'disc-{size}')
        save(disc(size, 'O', 'G', 'Y'), f'disc-{size}-in')
    save(disc(58, 'K', 'S', 'U', 90), 'stick')
    save(disc(27, 'S', 'W', 'U'), 'knob')
    save(disc(27, 'O', 'G', 'N'), 'knob-in')
    save(scene(), 'title')


main()
