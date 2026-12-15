"""Picks OpenMoji icons for the playlist-cover editor.

For each category it takes the listed icons (by Unicode code point) from
openmoji-download/, copies them to src/images/cover-icons/ and writes
src/data/coverIcons.ts. Icons missing from the download are reported and
skipped. To change the selection, edit the lists below and run:

    python scripts/pick-cover-icons.py .
"""
import os
import shutil
import sys

ROOT = sys.argv[1]
SRC = os.path.join(ROOT, 'openmoji-download', 'openmoji-72x72-color')
DEST = os.path.join(ROOT, 'src', 'images', 'cover-icons')
TS = os.path.join(ROOT, 'src', 'data', 'coverIcons.ts')

E = {}  # category -> list of (code, name)

E['Emoji'] = [
    ('1F61A', 'Kissy'), ('1F61B', 'Tongue'), ('1F61D', 'Squint tongue'),
    ('1F61E', 'Disappointed'), ('1F62A', 'Sleepy'), ('1F62B', 'Tired'),
    ('1F62E', 'Wow'), ('1F63A', 'Happy cat'), ('1F63B', 'Cat in love'),
    ('1F648', 'See no evil'), ('1F649', 'Hear no evil'),
    ('1F64A', 'Speak no evil'), ('1F921', 'Clown'), ('1F922', 'Nauseated'),
    ('1F924', 'Drooling'), ('1F927', 'Sneezing'), ('1F928', 'Skeptical'),
    ('1F92B', 'Shush'), ('1F92D', 'Giggle'), ('1F971', 'Yawn'),
    ('1F97A', 'Pleading'), ('1FAE0', 'Melting'), ('1FAE3', 'Peeking'),
    ('1F600', 'Grin'), ('1F603', 'Smile'), ('1F604', 'Happy'), ('1F601', 'Beam'),
    ('1F606', 'Laugh'), ('1F605', 'Phew'), ('1F602', 'Joy'), ('1F923', 'ROFL'),
    ('1F642', 'Slight smile'), ('1F643', 'Upside down'), ('1F609', 'Wink'),
    ('1F60A', 'Blush'), ('1F607', 'Angel'), ('1F970', 'In love'),
    ('1F60D', 'Heart eyes'), ('1F929', 'Star struck'), ('1F618', 'Kiss'),
    ('1F60B', 'Yum'), ('1F61C', 'Silly'), ('1F92A', 'Zany'), ('1F911', 'Money'),
    ('1F917', 'Hug'), ('1F914', 'Thinking'), ('1F910', 'Zipped'),
    ('1F610', 'Neutral'), ('1F60F', 'Smirk'), ('1F612', 'Unamused'),
    ('1F644', 'Eye roll'), ('1F62C', 'Grimace'), ('1F60C', 'Relieved'),
    ('1F614', 'Pensive'), ('1F634', 'Sleeping'), ('1F637', 'Mask'),
    ('1F975', 'Hot'), ('1F976', 'Cold'), ('1F974', 'Woozy'),
    ('1F92F', 'Mind blown'), ('1F920', 'Cowboy'), ('1F973', 'Party'),
    ('1F60E', 'Cool'), ('1F913', 'Nerd'), ('1F62D', 'Crying'), ('1F621', 'Angry'),
    ('1F608', 'Devil'), ('1F480', 'Skull'), ('1F47B', 'Ghost'),
    ('1F47D', 'Alien'), ('1F916', 'Robot'),
]

E['Animals'] = [
    ('1F98C', 'Deer'), ('1F994', 'Hedgehog'), ('1F999', 'Llama'),
    ('1F99C', 'Parrot'), ('1F99D', 'Raccoon'),
    ('1F436', 'Dog'), ('1F431', 'Cat'), ('1F42D', 'Mouse'), ('1F439', 'Hamster'),
    ('1F430', 'Rabbit'), ('1F98A', 'Fox'), ('1F43B', 'Bear'), ('1F43C', 'Panda'),
    ('1F428', 'Koala'), ('1F42F', 'Tiger'), ('1F981', 'Lion'), ('1F42E', 'Cow'),
    ('1F437', 'Pig'), ('1F438', 'Frog'), ('1F435', 'Monkey'),
    ('1F414', 'Chicken'), ('1F427', 'Penguin'), ('1F426', 'Bird'),
    ('1F424', 'Chick'), ('1F986', 'Duck'), ('1F985', 'Eagle'), ('1F989', 'Owl'),
    ('1F987', 'Bat'), ('1F43A', 'Wolf'), ('1F434', 'Horse'),
    ('1F984', 'Unicorn'), ('1F41D', 'Bee'), ('1F98B', 'Butterfly'),
    ('1F40C', 'Snail'), ('1F41E', 'Ladybug'), ('1F422', 'Turtle'),
    ('1F40D', 'Snake'), ('1F98E', 'Lizard'), ('1F996', 'T-Rex'),
    ('1F995', 'Dinosaur'), ('1F419', 'Octopus'), ('1F980', 'Crab'),
    ('1F420', 'Fish'), ('1F421', 'Blowfish'), ('1F42C', 'Dolphin'),
    ('1F433', 'Whale'), ('1F988', 'Shark'), ('1F40A', 'Crocodile'),
    ('1F993', 'Zebra'), ('1F992', 'Giraffe'), ('1F418', 'Elephant'),
]

E['Nature'] = [
    ('1FAB4', 'Potted plant'), ('1FAB7', 'Lotus'), ('1FAB8', 'Coral'),
    ('1FAB6', 'Feather'), ('1F3DE', 'National park'),
    ('1F335', 'Cactus'), ('1F332', 'Pine tree'), ('1F333', 'Tree'),
    ('1F334', 'Palm tree'), ('1F331', 'Seedling'), ('1F33F', 'Herb'),
    ('2618', 'Shamrock'), ('1F340', 'Clover'), ('1F38D', 'Bamboo'),
    ('1F343', 'Leaves'), ('1F342', 'Fallen leaf'), ('1F341', 'Maple leaf'),
    ('1F344', 'Mushroom'), ('1F41A', 'Shell'), ('1F490', 'Bouquet'),
    ('1F337', 'Tulip'), ('1F339', 'Rose'), ('1F940', 'Wilted'),
    ('1F33A', 'Hibiscus'), ('1F338', 'Blossom'), ('1F33C', 'Daisy'),
    ('1F33B', 'Sunflower'), ('2600', 'Sun'), ('1F31D', 'Moon face'),
    ('1F319', 'Crescent'), ('1F30D', 'Earth'), ('1FA90', 'Saturn'),
    ('2B50', 'Star'), ('1F31F', 'Glowing star'), ('26A1', 'Lightning'),
    ('1F525', 'Fire'), ('26C5', 'Partly sunny'), ('1F327', 'Rain'),
    ('26C8', 'Storm'), ('1F328', 'Snow'), ('2744', 'Snowflake'),
    ('26C4', 'Snowman'), ('1F32C', 'Wind'), ('1F4A7', 'Droplet'),
    ('1F30A', 'Wave'), ('1F308', 'Rainbow'), ('1F30B', 'Volcano'),
    ('1F3D4', 'Mountain'), ('1F3DD', 'Island'), ('1F3DC', 'Desert'),
]

E['Food'] = [
    ('1F95F', 'Dumpling'), ('1F957', 'Salad'), ('1F967', 'Pie'),
    ('1F96F', 'Bagel'),
    ('1F34E', 'Apple'), ('1F350', 'Pear'), ('1F34A', 'Orange'),
    ('1F34B', 'Lemon'), ('1F34C', 'Banana'), ('1F349', 'Watermelon'),
    ('1F347', 'Grapes'), ('1F353', 'Strawberry'), ('1FAD0', 'Blueberries'),
    ('1F352', 'Cherries'), ('1F351', 'Peach'), ('1F96D', 'Mango'),
    ('1F34D', 'Pineapple'), ('1F965', 'Coconut'), ('1F95D', 'Kiwi'),
    ('1F345', 'Tomato'), ('1F951', 'Avocado'), ('1F966', 'Broccoli'),
    ('1F955', 'Carrot'), ('1F33D', 'Corn'), ('1F336', 'Chili'),
    ('1F950', 'Croissant'), ('1F35E', 'Bread'), ('1F968', 'Pretzel'),
    ('1F9C0', 'Cheese'), ('1F373', 'Fried egg'), ('1F95E', 'Pancakes'),
    ('1F354', 'Burger'), ('1F35F', 'Fries'), ('1F355', 'Pizza'),
    ('1F32D', 'Hot dog'), ('1F96A', 'Sandwich'), ('1F32E', 'Taco'),
    ('1F32F', 'Burrito'), ('1F35D', 'Spaghetti'), ('1F35C', 'Ramen'),
    ('1F363', 'Sushi'), ('1F369', 'Donut'), ('1F36A', 'Cookie'),
    ('1F382', 'Cake'), ('1F366', 'Ice cream'), ('1F36B', 'Chocolate'),
    ('1F36D', 'Lollipop'), ('1F37F', 'Popcorn'), ('2615', 'Coffee'),
    ('1F9CB', 'Bubble tea'),
]

E['Sport'] = [
    ('1F3B3', 'Bowling'), ('1F3C2', 'Snowboard'), ('1F93D', 'Water polo'),
    ('1F93E', 'Handball'), ('1F3C1', 'Race flag'), ('1F3DF', 'Stadium'),
    ('1F9D8', 'Yoga'), ('1F97E', 'Hiking boot'), ('1FA70', 'Ballet shoes'),
    ('1F939', 'Juggling'), ('1FA81', 'Kite'),
    ('26BD', 'Football'), ('1F3C0', 'Basketball'), ('1F3C8', 'Am. football'),
    ('26BE', 'Baseball'), ('1F94E', 'Softball'), ('1F3BE', 'Tennis'),
    ('1F3D0', 'Volleyball'), ('1F3C9', 'Rugby'), ('1F94F', 'Frisbee'),
    ('1F3B1', 'Pool'), ('1F3D3', 'Ping pong'), ('1F3F8', 'Badminton'),
    ('1F3D2', 'Ice hockey'), ('1F3D1', 'Field hockey'), ('1F94D', 'Lacrosse'),
    ('1F3CF', 'Cricket'), ('26F3', 'Golf'), ('1F3F9', 'Archery'),
    ('1F3A3', 'Fishing'), ('1F93F', 'Diving'), ('1F94A', 'Boxing glove'),
    ('1F94B', 'Martial arts'), ('1F945', 'Goal'), ('26F8', 'Ice skate'),
    ('1F3BF', 'Ski'), ('1F6F7', 'Sled'), ('1F94C', 'Curling'),
    ('1F3AF', 'Bullseye'), ('1F3C6', 'Trophy'), ('1F3C5', 'Medal'),
    ('1F947', 'Gold medal'), ('1F948', 'Silver medal'),
    ('1F949', 'Bronze medal'), ('1F3BD', 'Running shirt'),
    ('1F6F9', 'Skateboard'), ('1F6B2', 'Bike'), ('1F3C3', 'Running'),
    ('1F3CA', 'Swimming'), ('1F3C4', 'Surfing'), ('1F6B4', 'Cycling'),
    ('1F3CB', 'Weightlifting'), ('1F93A', 'Fencing'), ('1F3C7', 'Horse racing'),
    ('1F938', 'Cartwheel'), ('1F93C', 'Wrestling'), ('1F9D7', 'Climbing'),
    ('1FA82', 'Parachute'),
]

E['Objects'] = [
    ('1FA87', 'Maracas'), ('1FA88', 'Flute'), ('1FA89', 'Harp'),
    ('1FA97', 'Accordion'), ('1FA98', 'Long drum'), ('1FAA9', 'Disco ball'),
    ('1F4E2', 'Loudspeaker'), ('1F4BE', 'Floppy disk'),
    ('1F52E', 'Crystal ball'), ('1F3B2', 'Dice'), ('1F3AB', 'Ticket'),
    ('1F9E9', 'Puzzle'),
    ('1F3A7', 'Headphones'), ('1F3B8', 'Guitar'), ('1F3B9', 'Keys'),
    ('1F3B7', 'Sax'), ('1F3BA', 'Trumpet'), ('1F3BB', 'Violin'),
    ('1FA95', 'Banjo'), ('1F941', 'Drum'), ('1F3A4', 'Mic'),
    ('1F399', 'Studio mic'), ('1F4FB', 'Radio'), ('1F3B5', 'Note'),
    ('1F3B6', 'Notes'), ('1F3BC', 'Sheet music'), ('1F4BF', 'CD'),
    ('1F4C0', 'DVD'), ('1F4FC', 'Cassette'), ('1F50A', 'Speaker'),
    ('1F4F1', 'Phone'), ('1F4BB', 'Laptop'), ('1F5A5', 'Computer'),
    ('1F3AE', 'Gamepad'), ('1F579', 'Joystick'), ('1F4F7', 'Camera'),
    ('1F3A5', 'Film camera'), ('1F4FA', 'TV'), ('23F0', 'Alarm clock'),
    ('231B', 'Hourglass'), ('1F4A1', 'Bulb'), ('1F56F', 'Candle'),
    ('1F48E', 'Gem'), ('1F451', 'Crown'), ('1F453', 'Glasses'),
    ('1F576', 'Sunglasses'), ('1F511', 'Key'), ('1F381', 'Gift'),
    ('1F388', 'Balloon'), ('1F389', 'Party popper'), ('1F3A8', 'Palette'),
    ('1F4DA', 'Books'), ('270F', 'Pencil'), ('1F52D', 'Telescope'),
    ('1F680', 'Rocket'), ('1F697', 'Car'), ('2708', 'Plane'),
    ('1F3E0', 'House'), ('1F9F8', 'Teddy bear'),
]

# Countries: flags are two "regional indicator" letters, A = 1F1E6.
COUNTRIES = [
    ('SE', 'Sweden'), ('NO', 'Norway'), ('DK', 'Denmark'), ('FI', 'Finland'),
    ('IS', 'Iceland'), ('DE', 'Germany'), ('FR', 'France'), ('ES', 'Spain'),
    ('IT', 'Italy'), ('PT', 'Portugal'), ('GB', 'UK'), ('IE', 'Ireland'),
    ('NL', 'Netherlands'), ('BE', 'Belgium'), ('CH', 'Switzerland'),
    ('AT', 'Austria'), ('PL', 'Poland'), ('GR', 'Greece'), ('TR', 'Turkey'),
    ('UA', 'Ukraine'), ('US', 'USA'), ('CA', 'Canada'), ('MX', 'Mexico'),
    ('BR', 'Brazil'), ('AR', 'Argentina'), ('CL', 'Chile'),
    ('CO', 'Colombia'), ('JM', 'Jamaica'), ('JP', 'Japan'),
    ('KR', 'South Korea'), ('CN', 'China'), ('IN', 'India'),
    ('TH', 'Thailand'), ('VN', 'Vietnam'), ('PH', 'Philippines'),
    ('ID', 'Indonesia'), ('AU', 'Australia'), ('NZ', 'New Zealand'),
    ('ZA', 'South Africa'), ('NG', 'Nigeria'), ('EG', 'Egypt'),
    ('MA', 'Morocco'), ('KE', 'Kenya'), ('SA', 'Saudi Arabia'),
    ('AE', 'UAE'), ('IR', 'Iran'), ('IQ', 'Iraq'), ('SY', 'Syria'),
]


def to_8bit_png(data):
    """Some OpenMoji files are 4-bit palette PNGs (2 pixels per byte), which
    Android's image decoder draws as empty. This rewrites them as 8-bit
    palette PNGs (1 pixel per byte). Other files are returned unchanged."""
    import struct
    import zlib

    width, height, depth, ctype = struct.unpack('>IIBB', data[16:26])
    if ctype != 3 or depth >= 8:
        return data

    # Split the file into its chunks: (type, content).
    chunks, pos = [], 8
    while pos < len(data):
        length = struct.unpack('>I', data[pos:pos + 4])[0]
        chunks.append((data[pos + 4:pos + 8], data[pos + 8:pos + 8 + length]))
        pos += 12 + length
    raw = zlib.decompress(b''.join(c for t, c in chunks if t == b'IDAT'))

    # Undo the per-row filters (for depths below 8, one "pixel" step is 1 byte).
    per_row = (width * depth + 7) // 8
    rows, prev, i = [], bytearray(per_row), 0
    for _ in range(height):
        kind, row = raw[i], bytearray(raw[i + 1:i + 1 + per_row])
        i += 1 + per_row
        for x in range(per_row):
            a = row[x - 1] if x else 0
            b = prev[x]
            c = prev[x - 1] if x else 0
            if kind == 1:
                row[x] = (row[x] + a) & 255
            elif kind == 2:
                row[x] = (row[x] + b) & 255
            elif kind == 3:
                row[x] = (row[x] + (a + b) // 2) & 255
            elif kind == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                pred = a if pa <= pb and pa <= pc else (b if pb <= pc else c)
                row[x] = (row[x] + pred) & 255
        rows.append(row)
        prev = row

    # Spread the packed pixels out to one byte each.
    per_byte = 8 // depth
    mask = (1 << depth) - 1
    out = bytearray()
    for row in rows:
        out.append(0)  # filter type 0: none
        for x in range(width):
            byte = row[x // per_byte]
            shift = (per_byte - 1 - x % per_byte) * depth
            out.append((byte >> shift) & mask)

    def chunk(kind, content):
        crc = zlib.crc32(kind + content) & 0xFFFFFFFF
        return struct.pack('>I', len(content)) + kind + content + struct.pack('>I', crc)

    ihdr = struct.pack('>IIBBBBB', width, height, 8, 3, 0, 0, 0)
    result = data[:8] + chunk(b'IHDR', ihdr)
    for kind, content in chunks:
        if kind in (b'PLTE', b'tRNS'):
            result += chunk(kind, content)
    result += chunk(b'IDAT', zlib.compress(bytes(out), 9)) + chunk(b'IEND', b'')
    return result


def flag(cc):
    return '-'.join('%X' % (0x1F1E6 + ord(ch) - ord('A')) for ch in cc)


E['Countries'] = [(flag(cc), name) for cc, name in COUNTRIES]

# Find each file. Some emoji files carry a "-FE0F" (show-as-emoji) suffix.
missing = []
chosen = {}
for cat, items in E.items():
    out = []
    for code, name in items:
        for candidate in (code, code + '-FE0F'):
            if os.path.exists(os.path.join(SRC, candidate + '.png')):
                out.append((candidate, name))
                break
        else:
            missing.append((cat, code, name))
    chosen[cat] = out

for m in missing:
    print('MISSING', *m)
for cat, items in chosen.items():
    print(cat, len(items))

# Copy, then write the TypeScript list.
if os.path.isdir(DEST):
    shutil.rmtree(DEST)
os.makedirs(DEST)
lines = []
for cat, items in chosen.items():
    for code, name in items:
        file = code.lower() + '.png'
        with open(os.path.join(SRC, code + '.png'), 'rb') as f:
            data = to_8bit_png(f.read())
        with open(os.path.join(DEST, file), 'wb') as f:
            f.write(data)
        lines.append(
            "  { id: '%s', name: '%s', category: '%s', source: require('../images/cover-icons/%s') },"
            % (code.lower(), name.replace("'", "\\'"), cat, file)
        )

header = '''// The icons for playlist covers, from OpenMoji (https://openmoji.org,
// CC BY-SA 4.0). GENERATED by a script: each icon's id is its Unicode code
// point (the file name), so the same icon is easy to find in the OpenMoji
// folder. To change the selection, edit scripts/pick-cover-icons.py and
// run it again.
//
// require() has to be written out for every file: Metro (the bundler) only
// packs images into the app that appear in a require() with a fixed path.
import type { CoverIcon } from './coverOptions';

export const COVER_ICON_LIST: CoverIcon[] = [
'''
with open(TS, 'w', encoding='utf-8') as f:
    f.write(header + '\n'.join(lines) + '\n];\n')
print('icons written:', len(lines))
