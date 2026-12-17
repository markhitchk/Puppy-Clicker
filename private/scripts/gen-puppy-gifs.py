#!/usr/bin/env python3
"""Generate shared animated GIF assets for all 101 Puppy Clicker puppies.
Source: existing roster PNGs (v1 + v2 + discord_rewards + keeper test pup).
Output: one transparent looping idle GIF per asset_id, shared by roster,
PupDex and inventory so the three screens never drift apart.
"""
import glob, json, math, os, sys
from collections import deque
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'assets')
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'public/assets/puppies-gif')
SIZE, FRAMES, DURATION = 256, 16, 80

def flood_transparent(im):
    """Make border-connected near-black transparent (never luminance-key:
    dark eyes/outlines inside the puppy stay opaque)."""
    im = im.convert('RGBA')
    if im.getchannel('A').getextrema()[0] < 250:
        return im
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q += [(x, 0), (x, h - 1)]
    for y in range(h):
        q += [(0, y), (w - 1, y)]
    while q:
        x, y = q.popleft()
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        r, g, b, a = px[x, y]
        if max(r, g, b) > 24:
            continue
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny*w+nx]:
                q.append((nx, ny))
    return im

def make_gif(src, dst):
    im = flood_transparent(Image.open(src))
    bbox = im.getchannel('A').getbbox()
    if bbox:
        im = im.crop(bbox)
    # fit inside 232px, keep aspect
    im.thumbnail((232, 232), Image.LANCZOS)
    frames = []
    for i in range(FRAMES):
        t = 2 * math.pi * i / FRAMES
        bob = -5 * (0.5 - 0.5 * math.cos(t))          # gentle rise/fall
        sy = 1 + 0.015 * math.sin(t)                  # breathing squash
        sx = 1 - 0.010 * math.sin(t)
        w, h = max(1, round(im.width * sx)), max(1, round(im.height * sy))
        pup = im.resize((w, h), Image.LANCZOS)
        frame = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
        frame.alpha_composite(pup, ((SIZE - w) // 2, SIZE - 8 - h + round(bob)))
        # hard alpha for GIF transparency
        alpha = frame.getchannel('A').point(lambda a: 255 if a > 128 else 0)
        frame.putalpha(alpha)
        frames.append(frame.convert('P', palette=Image.ADAPTIVE, colors=255))
    frames[0].save(dst, save_all=True, append_images=frames[1:],
                   duration=DURATION, loop=0, optimize=True, transparency=0, disposal=2)

def main():
    os.makedirs(OUT, exist_ok=True)
    files = []
    for d in ('v1', 'v2', 'discord_rewards'):
        files += sorted(glob.glob(os.path.join(SRC, d, '*.png')))
    files.append(os.path.join(SRC, 'test', 'v2_test_crash_dummy.png'))
    manifest = []
    for f in files:
        asset_id = os.path.splitext(os.path.basename(f))[0]
        dst = os.path.join(OUT, asset_id + '.gif')
        make_gif(f, dst)
        manifest.append({'asset_id': asset_id, 'file': asset_id + '.gif',
                         'bytes': os.path.getsize(dst)})
        print(asset_id, manifest[-1]['bytes'])
    ids = sorted(m['asset_id'] for m in manifest)
    with open(os.path.join(ROOT, 'private/src/puppyGifManifest.json'), 'w') as fh:
        json.dump(ids, fh, indent=1)
    with open(os.path.join(OUT, 'manifest.json'), 'w') as fh:
        json.dump({'count': len(manifest), 'size': SIZE, 'frames': FRAMES,
                   'duration_ms': DURATION, 'puppies': manifest}, fh, indent=2)
    print('TOTAL', len(manifest), sum(m['bytes'] for m in manifest))

if __name__ == '__main__':
    main()
