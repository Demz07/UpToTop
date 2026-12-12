"""Generate pixel text labels for the name dialog from the game's font atlas.

Requires ImageMagick's `convert`; no Python packages are needed. Run at repo root.
"""
from pathlib import Path
import struct
import subprocess
import zlib

ORDER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:/!+-. '
WIDTH, HEIGHT = 261, 11
atlas = subprocess.check_output([
    'convert', 'UpToTop/UI/Font/Atlas.png', '-depth', '8', 'rgba:-'
])
if len(atlas) != WIDTH * HEIGHT * 4:
    raise SystemExit('Unexpected font atlas dimensions')


def chunk(kind, data):
    return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)


def write_label(filename, text):
    width = len(text) * 6
    pixels = bytearray()
    for y in range(HEIGHT):
        pixels.append(0)  # PNG filter: none
        for char in text:
            source = 1 + ORDER.index(char) * 6
            offset = (y * WIDTH + source) * 4
            pixels.extend(atlas[offset:offset + 24])
    image = (b'\x89PNG\r\n\x1a\n' +
             chunk(b'IHDR', struct.pack('>IIBBBBB', width, HEIGHT, 8, 6, 0, 0, 0)) +
             chunk(b'IDAT', zlib.compress(bytes(pixels), 9)) + chunk(b'IEND', b''))
    Path('assets').mkdir(exist_ok=True)
    Path('assets', filename).write_bytes(image)


for filename, text in {
    'name-title.png': 'PLAYER NAME',
    'name-hint.png': 'CHOOSE YOUR NAME',
    'name-label.png': 'YOUR NAME',
    'connect-invite.png': 'INVITE A PLAYER',
    'connect-join.png': 'JOIN A GAME',
    'connect-your-code.png': 'YOUR CODE',
    'connect-friend-code.png': 'FRIEND CODE',
}.items():
    write_label(filename, text)
