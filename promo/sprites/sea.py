# Generates the aquarium pixel sprites (fish and crab) into public/assets/<name>/.
# Shapes are drawn on a small grid, outlined automatically and scaled up 5x.
# Run: python3 promo/sprites/sea.py
import os, struct, zlib, math

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets')
SCALE = 5
OUTLINE = (38, 35, 53)

def png(path, grid):
    h, w = len(grid), len(grid[0])
    rows = b''
    for y in range(h * SCALE):
        rows += b'\0' + b''.join(bytes(grid[y // SCALE][x // SCALE] or (0, 0, 0, 0)) for x in range(w * SCALE))
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w * SCALE, h * SCALE, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b'')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'wb').write(data)

def render(w, h, paint):
    """paint(x, y) -> (r, g, b) or None. Empty pixels next to painted ones become the outline."""
    g = [[paint(x, y) for x in range(w)] for y in range(h)]
    out = [[(*c, 255) if c else None for c in row] for row in g]
    for y in range(h):
        for x in range(w):
            if g[y][x] is None and any(0 <= x + dx < w and 0 <= y + dy < h and g[y + dy][x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out[y][x] = (*OUTLINE, 255)
    return out

def ellipse(x, y, cx, cy, rx, ry):
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1

def eye(x, y, ex, ey, closed):
    if closed:
        return OUTLINE if y == ey + 1 and ex - 1 <= x <= ex + 1 else None
    if (x, y) == (ex, ey):
        return (255, 255, 255)
    if ex - 1 <= x <= ex and ey <= y <= ey + 1:
        return (20, 18, 30)
    return None

def tail(x, y, cy, wag, x0=1, x1=7):
    # A fan that widens towards the left; wag shifts it up or down a pixel.
    return x0 <= x <= x1 and abs(y - cy - wag * (x1 - x) / (x1 - x0)) <= 1 + (x1 - x) * 0.75 and not (x <= x0 + 1 and abs(y - cy - wag) < 1)

W, H = 26, 16

def clown(wag=0, closed=False):
    def paint(x, y):
        e = eye(x, y, 21, 6, closed)
        if e: return e
        if ellipse(x, y, 15, 8, 9, 5.4):
            if x in (11, 18) or x in (8, 9) and y in range(5, 12): return OUTLINE if x in (8, 11, 18) else (255, 255, 255)
            if x in (12, 13) or x in (19,): return (255, 255, 255)
            return (255, 128, 30) if y < 10 else (255, 158, 70)
        if ellipse(x, y, 14, 2.6, 4, 1.6) and y < 4: return (230, 96, 10)
        if ellipse(x, y, 14, 13.4, 3, 1.4) and y > 12: return (230, 96, 10)
        if tail(x, y, 8, wag): return OUTLINE if x <= 1 else (255, 128, 30)
        return None
    return render(W, H, paint)

def tang(wag=0, closed=False):
    def paint(x, y):
        e = eye(x, y, 21, 6, closed)
        if e: return e
        if ellipse(x, y, 15, 8, 9, 6):
            ring = ellipse(x, y, 13.5, 6.5, 6.5, 2.6) and not ellipse(x, y, 14, 6.8, 4, 1.2)
            if ring and x < 20: return (24, 34, 92)
            return (43, 111, 214) if y < 11 else (78, 146, 236)
        if ellipse(x, y, 14, 1.8, 5, 1.6) and y < 3: return (24, 34, 92)
        if tail(x, y, 8, wag): return (255, 210, 31)
        return None
    return render(W, H, paint)

def puffer(wag=0, closed=False):
    spots = {(11, 6), (14, 4), (17, 5), (12, 9), (16, 8), (19, 7)}
    def paint(x, y):
        e = eye(x, y, 20, 6, closed)
        if e: return e
        d = math.hypot(x - 15, y - 8)
        if d <= 6.4:
            if (x, y) in spots: return (170, 112, 40)
            return (243, 211, 107) if y < 9 else (255, 244, 208)
        if 6.4 < d <= 7.6 and round(math.degrees(math.atan2(y - 8, x - 15))) % 40 < 12: return (216, 176, 70)
        if tail(x, y, 8, wag, 3, 8): return (226, 188, 80)
        if (x, y) in ((22, 9), (22, 10)): return (230, 110, 90)
        return None
    return render(W, H, paint)

CW, CH = 30, 18

def crab(step=0, closed=False):
    def line(x, y, a, b):
        (x0, y0), (x1, y1) = a, b
        n = max(abs(x1 - x0), abs(y1 - y0))
        return any((round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n)) == (x, y) for i in range(n + 1))
    red, light, dark = (232, 73, 44), (255, 123, 92), (190, 50, 30)
    def paint(x, y):
        for ex in (12, 17):
            if closed and y == 4 and ex - 1 <= x <= ex: return OUTLINE
            if not closed and ex - 1 <= x <= ex and 3 <= y <= 4: return (255, 255, 255) if (x, y) == (ex - 1, 3) else (20, 18, 30)
            if x == ex - 1 + (ex == 17) and 5 <= y <= 6: return dark
        if ellipse(x, y, 15, 11, 8.5, 4.6) and y >= 7:
            return light if y <= 8 and 9 <= x <= 20 else red
        for side in (-1, 1):
            cx = 15 + side * 11.5
            if ellipse(x, y, cx, 6.5, 2.6, 2.4) and not (y <= 6 and abs(x - (cx + side * 1.5)) < 1): return red
            if line(x, y, (round(15 + side * 7), 10), (round(cx - side * 0.5), 8)): return dark
            for i, (sx, sy) in enumerate(((7, 12), (8, 13), (10, 14))):
                end = (sx - 4 + (step if i % 2 else -step), min(CH - 1, sy + 3))
                if line(x, y, (15 + side * (15 - sx), sy), (15 + side * (15 - end[0]), end[1])): return dark
        return None
    return render(CW, CH, paint)


def goldfish(wag=0, closed=False):
    def paint(x, y):
        e = eye(x, y, 20, 6, closed)
        if e: return e
        if ellipse(x, y, 15, 8, 7.5, 5):
            return (255, 168, 36) if y < 9 else (255, 206, 120)
        if ellipse(x, y, 14, 2.8, 3.5, 1.8) and y < 4: return (240, 120, 20)
        # Double, flowing tail.
        if 1 <= x <= 8 and (abs(y - 5 - wag) <= (8 - x) * 0.45 + 0.6 or abs(y - 11 - wag) <= (8 - x) * 0.45 + 0.6): return (255, 140, 40)
        return None
    return render(W, H, paint)

def angel(wag=0, closed=False):
    def paint(x, y):
        e = eye(x, y, 19, 7, closed)
        if e: return e
        body = ellipse(x, y, 15, 8, 6, 4.6)
        fin = 10 <= x <= 16 and (y < 8 and y >= 8 - (x - 9) * 1.1 - 1) or 10 <= x <= 16 and (y > 8 and y <= 8 + (x - 9) * 1.1 + 1)
        if body or fin:
            if x in (12, 16) or x == 9 and body: return (40, 40, 52)
            return (226, 230, 238) if body else (190, 196, 214)
        if tail(x, y, 8, wag, 4, 9): return (190, 196, 214)
        return None
    return render(W, H, paint)

def neon(wag=0, closed=False):
    def paint(x, y):
        e = eye(x, y, 19, 7, closed)
        if e: return e
        if ellipse(x, y, 14, 8, 6.5, 2.6):
            if y == 7: return (40, 200, 255)
            if y >= 9 and x < 15: return (235, 50, 60)
            return (200, 214, 230)
        if tail(x, y, 8, wag * 0.6, 4, 8) and abs(y - 8) <= 2.5: return (200, 214, 230)
        return None
    return render(W, H, paint)

SW, SH = 26, 16

def snail(step=0, closed=False):
    shell, ring, body, dark = (196, 126, 64), (150, 86, 40), (176, 196, 150), (108, 130, 90)
    def paint(x, y):
        d = math.hypot(x - 10, y - 7)
        if d <= 5.6:
            a = (math.atan2(y - 7, x - 10) / (2 * math.pi)) % 1
            return ring if (d / 1.9 + a) % 1 < 0.32 else shell
        if closed: return body if ellipse(x, y, 10, 13, 6, 1.6) and y >= 12 else None
        reach = 21 + step
        if ellipse(x, y, (4 + reach) / 2, 13, (reach - 3) / 2, 1.8) and y >= 12: return body
        if ellipse(x, y, reach - 1, 11, 1.8, 2.2): return body
        for sx in (reach - 2, reach):
            if x == sx and 6 + (sx == reach) <= y <= 9: return dark
            if x == sx and y == 5 + (sx == reach): return (30, 30, 40)
        return None
    return render(SW, SH, paint)

KW, KH = 32, 16

def crayfish(step=0, closed=False):
    red, light, dark = (214, 78, 44), (240, 120, 80), (160, 48, 26)
    def line(x, y, a, b):
        (x0, y0), (x1, y1) = a, b
        n = max(abs(x1 - x0), abs(y1 - y0))
        return any((round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n)) == (x, y) for i in range(n + 1))
    def paint(x, y):
        if (x, y) == (22, 6): return (20, 18, 30) if not closed else OUTLINE
        if ellipse(x, y, 18, 8, 5, 3.2): return light if y < 7 else red
        for i, sx in enumerate(range(7, 13, 2)):
            if sx <= x <= sx + 1 and abs(y - 8.5) <= 1.6 + i * 0.5: return red if i % 2 else dark
        if 3 <= x <= 6 and abs(y - 9) <= (6 - x) * 0.8 + 0.8: return light
        if ellipse(x, y, 27, 9, 3.2, 1.7) and not (x >= 28 and y == 9): return red
        if line(x, y, (22, 10), (25, 10)): return dark
        if line(x, y, (22, 5), (30, 1)) or line(x, y, (21, 5), (27, 1)): return dark
        for i, lx in enumerate((14, 16, 18, 20)):
            off = step if i % 2 else -step
            if line(x, y, (lx, 11), (lx - 1 + off, 14)): return dark
        return None
    return render(KW, KH, paint)

def save(name, frames):
    for file, grid in frames.items():
        png(os.path.join(OUT, name, file), grid)

if __name__ == "__main__":
    for name, f in (('fish_clown', clown), ('fish_tang', tang), ('fish_puffer', puffer), ('fish_gold', goldfish), ('fish_angel', angel), ('fish_neon', neon)):
        save(name, {'swim1.png': f(-1.6), 'swim2.png': f(1.6), 'sleep1.png': f(0, True)})
    save('crab', {'walk1.png': crab(0), 'walk2.png': crab(1), 'sleep1.png': crab(0, True)})
    save('snail', {'walk1.png': snail(0), 'walk2.png': snail(1), 'sleep1.png': snail(0, True)})
    save('crayfish', {'walk1.png': crayfish(0), 'walk2.png': crayfish(1), 'sleep1.png': crayfish(0, True)})
    print('done')
