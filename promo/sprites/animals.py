# Generates the Safari (Big Five) and Farm pixel sprites into public/assets/<name>/.
# Four-legged animals share one builder: a body/head painter, four legs that step, and a lying-down sleep pose.
# Run: python3 promo/sprites/animals.py
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from sea import render, ellipse, png, OUTLINE, OUT

DARK_EYE = (20, 18, 30)

def line(x, y, a, b, width=1):
    (x0, y0), (x1, y1) = a, b
    n = max(abs(x1 - x0), abs(y1 - y0), 1)
    return any(abs(round(x0 + (x1 - x0) * i / n) - x) < width and round(y0 + (y1 - y0) * i / n) == y for i in range(n + 1))

def eye(x, y, ex, ey, closed):
    if closed:
        return OUTLINE if y == ey and ex - 1 <= x <= ex else None
    return DARK_EYE if (x, y) == (ex, ey) else None

def quad(W, H, body, legs, eye_at, step=0, sleep=False, hoof=None):
    """body(x, y) paints everything above the legs. legs: [(x, top, width, color)], back legs first."""
    ground = H - 1
    drop = (ground - legs[0][1]) - 1 if sleep else 0
    def paint(x, y):
        e = eye(x, y - drop, *eye_at, sleep)
        if e: return e
        c = body(x, y - drop)
        if c: return c
        if sleep:
            return None
        for i, (lx, top, w, color) in enumerate(legs):
            shift = step if i % 2 == 0 else -step
            if top <= y <= ground and line(x, y, (lx, top), (lx + shift, ground), w):
                return hoof if hoof and y == ground else color
        return None
    return render(W, H, paint)

def frames(W, H, body, legs, eye_at, hoof=None):
    return {'walk1.png': quad(W, H, body, legs, eye_at, -1, hoof=hoof), 'walk2.png': quad(W, H, body, legs, eye_at, 1, hoof=hoof),
            'sleep1.png': quad(W, H, body, legs, eye_at, sleep=True, hoof=hoof)}

# ---------------------------------------------------------------- Big Five

def lion():
    tan, light, mane, dark = (214, 160, 80), (236, 196, 128), (150, 80, 30), (110, 60, 24)
    def body(x, y):
        if ellipse(x, y, 25, 8, 3.4, 3) : return light if y > 8 else tan
        if (x, y) == (28, 9): return dark
        if ellipse(x, y, 23.5, 8, 5.5, 5.6): return mane
        if ellipse(x, y, 14, 10, 9, 4.4): return light if y > 11 else tan
        if line(x, y, (5, 9), (2, 14)): return tan
        if ellipse(x, y, 2, 15, 1.4, 1.4): return mane
        return None
    return frames(32, 20, body, [(7, 12, 2, tan), (11, 12, 2, tan), (17, 12, 2, tan), (21, 12, 2, tan)], (26, 7))

def leopard():
    gold, light, spot = (232, 190, 90), (246, 222, 160), (80, 50, 20)
    spotted = lambda x, y: (x * 7 + y * 13) % 11 == 0
    def body(x, y):
        if ellipse(x, y, 25.5, 8, 3, 2.6): return spot if (x, y) in ((24, 7), (26, 9)) else gold
        if (x, y) in ((23, 5), (24, 5)): return gold
        if (x, y) == (28, 8): return spot
        if ellipse(x, y, 14, 10, 9, 3.6): return spot if spotted(x, y) else (light if y > 11 else gold)
        if line(x, y, (5, 9), (2, 5)) or (x, y) == (2, 4): return spot if spotted(x, y) or y <= 5 else gold
        return None
    return frames(32, 20, body, [(8, 12, 1, gold), (11, 12, 1, gold), (18, 12, 1, gold), (21, 12, 1, gold)], (26, 7))

def elephant():
    grey, ear, tusk = (150, 155, 165), (122, 127, 140), (250, 248, 236)
    def body(x, y):
        if line(x, y, (31, 14), (33, 16)): return tusk
        if ellipse(x, y, 24.5, 10, 4, 5.6): return ear
        if ellipse(x, y, 28, 9, 5, 5): return grey
        if line(x, y, (32, 11), (34, 22), 2): return grey
        if ellipse(x, y, 16, 12, 11, 7.5): return grey
        if line(x, y, (5, 11), (3, 17)): return grey
        return None
    return frames(38, 26, body, [(7, 17, 3, grey), (12, 17, 3, grey), (19, 17, 3, grey), (24, 17, 3, grey)], (29, 7))

def rhino():
    grey, horn = (160, 150, 140), (226, 214, 190)
    def body(x, y):
        if 4 <= y <= 8 and 30 <= x <= 30 + (y - 4) // 2: return horn
        if 6 <= y <= 8 and 27 <= x <= 27 + (y - 6) // 2: return horn
        if (x, y) in ((23, 6), (23, 5)): return grey
        if ellipse(x, y, 27, 11, 5.4, 3.4): return grey
        if ellipse(x, y, 15, 11, 10, 6): return grey if y < 15 else (140, 130, 122)
        if line(x, y, (5, 10), (4, 14)): return grey
        return None
    return frames(34, 22, body, [(7, 15, 3, grey), (12, 15, 3, grey), (18, 15, 3, grey), (23, 15, 3, grey)], (27, 9))

def buffalo():
    fur, horn = (74, 62, 56), (210, 200, 176)
    def body(x, y):
        if 5 <= y <= 6 and 23 <= x <= 31 or x in (21, 22, 32, 33) and 6 <= y <= 9 and abs(x - 27) - 5 <= y - 6: return horn
        if ellipse(x, y, 27, 10, 4.4, 3.4): return fur
        if ellipse(x, y, 15, 10, 10, 6) or ellipse(x, y, 20, 6, 4, 2.5): return fur
        if line(x, y, (5, 9), (4, 14)): return fur
        return None
    return frames(34, 22, body, [(7, 14, 3, fur), (12, 14, 3, fur), (18, 14, 3, fur), (23, 14, 3, fur)], (28, 9))

# ---------------------------------------------------------------- Farm

def cow():
    white, patch, pink, horn = (248, 248, 244), (40, 36, 44), (255, 186, 190), (232, 222, 196)
    def body(x, y):
        if (x, y) in ((25, 4), (29, 4)): return horn
        if ellipse(x, y, 30, 10, 2.2, 1.6): return pink
        if ellipse(x, y, 27, 8, 4, 3.2): return patch if (x, y) in ((25, 6), (26, 6), (25, 7)) else white
        if ellipse(x, y, 16, 15.5, 2, 1.2) and y >= 15: return pink
        if ellipse(x, y, 15, 10, 10, 5.4):
            return patch if ellipse(x, y, 11, 8, 3, 2.4) or ellipse(x, y, 19, 12, 3, 1.8) else white
        if line(x, y, (5, 9), (4, 15)): return patch if y >= 14 else white
        return None
    return frames(34, 22, body, [(8, 14, 2, white), (11, 14, 2, white), (19, 14, 2, white), (22, 14, 2, white)], (27, 7), hoof=patch)

def pig():
    pink, snout, dark = (250, 172, 184), (232, 128, 152), (200, 100, 124)
    def body(x, y):
        if (x, y) in ((27, 9), (27, 10)): return dark
        if ellipse(x, y, 26.5, 9.5, 1.6, 1.8): return snout
        if 20 <= x <= 22 and 3 <= y <= 5 and x - 20 <= y - 3: return snout
        if ellipse(x, y, 22, 8.5, 4, 3.6): return pink
        if ellipse(x, y, 13, 9, 9, 5): return pink
        if (x, y) in ((3, 7), (2, 6), (3, 5), (4, 6)): return snout
        return None
    return frames(29, 17, body, [(7, 13, 2, pink), (10, 13, 2, pink), (16, 13, 2, pink), (19, 13, 2, pink)], (23, 7), hoof=dark)

def sheep():
    wool, shade, face = (246, 246, 240), (222, 222, 214), (60, 55, 62)
    def body(x, y):
        if ellipse(x, y, 24.5, 9, 3, 2.6) or (x, y) in ((21, 8), (22, 8)): return face
        bumps = any(math.hypot(x - bx, y - 5) <= 2.4 for bx in (7, 11, 15, 19))
        if ellipse(x, y, 13, 9.5, 9.5, 5) or bumps: return shade if (x + y) % 4 == 0 else wool
        return None
    return frames(29, 19, body, [(8, 14, 2, face), (11, 14, 2, face), (16, 14, 2, face), (19, 14, 2, face)], (25, 8))

def horse():
    coat, mane, light = (150, 95, 55), (60, 36, 22), (240, 236, 226)
    def body(x, y):
        if (x, y) in ((30, 4), (30, 5)): return light
        if ellipse(x, y, 28.5, 5, 4, 2.4): return coat
        if (x, y) in ((26, 1), (26, 2)): return coat
        if line(x, y, (22, 6), (26, 2), 1) and x <= 24: return mane
        if line(x, y, (21, 11), (26, 4), 3): return coat
        if ellipse(x, y, 15, 12, 10, 5): return coat
        if line(x, y, (5, 10), (2, 18), 2): return mane
        return None
    return frames(34, 26, body, [(8, 15, 2, coat), (11, 15, 2, coat), (19, 15, 2, coat), (22, 15, 2, coat)], (28, 4), hoof=mane)

def chicken(step=0, sleep=False):
    white, grey, red, beak, leg = (250, 250, 246), (214, 214, 210), (230, 50, 50), (255, 190, 40), (240, 150, 40)
    drop = 3 if sleep else 0
    def paint(x, y):
        yy = y - drop
        if sleep and (x, yy) == (13, 6) or not sleep and (x, yy) == (13, 6): return OUTLINE if sleep else DARK_EYE
        if (x, yy) in ((11, 2), (12, 2), (12, 3), (13, 3), (11, 3)): return red
        if (x, yy) in ((15, 6), (16, 6), (15, 7)): return beak
        if (x, yy) in ((14, 8), (14, 9)): return red
        if ellipse(x, yy, 12.5, 6, 2.6, 2.6): return white
        if ellipse(x, yy, 7.5, 10.5, 2.8, 1.8): return grey
        if ellipse(x, yy, 8, 10, 5, 3.8) or 2 <= x <= 4 and 5 <= yy <= 9 - (4 - x): return white
        if not sleep:
            for i, lx in enumerate((7, 10)):
                if 14 <= y <= 17 and line(x, y, (lx, 14), (lx + (step if i else -step), 17)): return leg
        return None
    return render(18, 18, paint)


# ---------------------------------------------------------------- Winter

def penguin(step=0, sleep=False):
    black, white, orange = (40, 44, 60), (250, 250, 252), (255, 150, 40)
    def paint(x, y):
        if sleep and y == 7 and x in (11, 12): return OUTLINE
        if not sleep and (x, y) == (12, 7): return DARK_EYE
        if not sleep and (x, y) == (11, 7): return white
        if (x, y) in ((15, 8), (16, 8), (15, 9)): return orange
        lift = (y == 20 and step) or 0
        for i, fx in enumerate((6, 10)):
            raised = (step == 1 and i == 0) or (step == -1 and i == 1)
            if fx <= x <= fx + 2 and y == (20 if raised else 21): return orange
        if ellipse(x, y, 10.5, 13.5, 3.6, 5.4): return white
        if ellipse(x, y, 4, 13, 1.6, 4) and y > 10: return black
        if ellipse(x, y, 9.5, 12, 6, 8.4): return black
        return None
    return render(19, 22, paint)

def seal(step=0, sleep=False):
    grey, belly, dark = (140, 150, 168), (196, 204, 216), (96, 104, 122)
    def paint(x, y):
        hump = 1 if step and 8 <= x <= 18 else 0
        if (x, y) == (27, 6): return OUTLINE if sleep else DARK_EYE
        if (x, y) == (30, 8): return DARK_EYE
        if ellipse(x, y, 26, 8, 4, 3.4): return grey
        if ellipse(x, y, 20, 12.5, 2.4, 1.3) and y >= 12: return dark
        if 1 <= x <= 4 and abs(y - 10) >= (x - 1) * 0.7 and abs(y - 10) <= 3: return dark
        if ellipse(x, y + hump, 14, 10, 11, 3.6): return belly if y >= 11 else (dark if (x * 5 + y * 3) % 13 == 0 else grey)
        return None
    return render(32, 15, paint)

def arctic_fox():
    white, shade, dark = (244, 247, 252), (208, 216, 232), (40, 36, 44)
    def body(x, y):
        if (x, y) == (28, 8): return dark
        if 21 <= x <= 22 and 3 <= y <= 5 or 24 <= x <= 25 and 3 <= y <= 5: return white
        if ellipse(x, y, 25, 7.5, 3.6, 2.6) or ellipse(x, y, 27, 8, 1.6, 1.2): return white
        if ellipse(x, y, 14, 9.5, 8.5, 3.6): return shade if y > 11 else white
        if ellipse(x, y, 4.5, 7, 4, 2.4): return white if x > 2 else shade
        return None
    return frames(32, 17, body, [(8, 12, 1, white), (11, 12, 1, white), (17, 12, 1, white), (20, 12, 1, white)], (25, 6))

def polar_bear():
    cream, shade, dark = (246, 242, 230), (220, 214, 196), (40, 36, 44)
    def body(x, y):
        if (x, y) in ((30, 9), (30, 10)): return dark
        if ellipse(x, y, 24, 5.5, 1.4, 1.4): return cream
        if ellipse(x, y, 27, 9, 3.8, 2.8): return cream
        if ellipse(x, y, 15, 10, 10, 5.4): return shade if y > 12 else cream
        return None
    return frames(33, 20, body, [(7, 13, 3, cream), (11, 13, 3, cream), (18, 13, 3, cream), (22, 13, 3, cream)], (27, 8))

# ---------------------------------------------------------------- Beach

def turtle():
    shell, plate, skin = (74, 140, 74), (44, 100, 52), (156, 196, 112)
    def body(x, y):
        if ellipse(x, y, 23, 8.5, 3.2, 2.2): return skin
        if ellipse(x, y, 13, 9, 8.5, 5.6) and y <= 9: return plate if (x % 4 == 0 or y == 6) else shell
        if ellipse(x, y, 13, 10, 9, 1.2): return (210, 190, 120)
        if (x, y) in ((4, 10), (3, 10)): return skin
        return None
    return frames(28, 14, body, [(7, 11, 2, skin), (10, 11, 2, skin), (16, 11, 2, skin), (19, 11, 2, skin)], (24, 8))

def seagull(flap=0, sleep=False):
    white, grey, tip, beak = (250, 250, 250), (178, 188, 202), (40, 40, 50), (255, 196, 40)
    def paint(x, y):
        if (x, y) == (19, 6): return OUTLINE if sleep else DARK_EYE
        if (x, y) in ((22, 7), (23, 7), (22, 8)): return beak
        if ellipse(x, y, 19, 7, 2.6, 2.2): return white
        if not sleep:
            wing = 7 <= x <= 16 and (y <= 8 and y >= 8 - (16 - x) * 0.85 if flap < 0 else y >= 9 and y <= 9 + (16 - x) * 0.75)
            if wing: return tip if x <= 8 else (150, 160, 178)
        if ellipse(x, y, 12.5, 9, 6, 2.8): return grey if y <= 8 and sleep else white
        if 4 <= x <= 7 and abs(y - 9) <= (7 - x) * 0.6 + 0.6: return grey
        return None
    return render(25, 17, paint)

def flamingo(step=0, sleep=False):
    pink, deep, dark = (255, 150, 178), (236, 104, 140), (40, 36, 44)
    def paint(x, y):
        if sleep:
            if (x, y) == (11, 9): return OUTLINE
            if ellipse(x, y, 10.5, 9.5, 2, 1.6): return pink
        else:
            if (x, y) == (13, 3): return DARK_EYE
            if (x, y) in ((15, 4), (16, 5)): return dark if x == 16 else (250, 240, 230)
            if ellipse(x, y, 13, 3.5, 2, 1.6): return pink
            if line(x, y, (12, 5), (14, 8)) or line(x, y, (14, 8), (12, 11)): return pink
        if ellipse(x, y, 8, 13, 5, 3.4): return deep if y <= 12 and x <= 7 else pink
        if line(x, y, (8, 16), (8 + step, 29)): return deep
        if not sleep and line(x, y, (10, 16), (10 - step, 29)): return deep
        if sleep and line(x, y, (10, 16), (12, 20)) or sleep and line(x, y, (12, 20), (9, 21)): return deep
        return None
    return render(19, 30, paint)

# ---------------------------------------------------------------- Prehistoric

def triceratops():
    skin, belly, frill, horn = (96, 156, 120), (150, 196, 150), (226, 150, 70), (246, 240, 220)
    def body(x, y):
        if 30 <= x <= 33 and y == 7 - (x - 30) // 2 or (x, y) in ((33, 10), (34, 10)): return horn
        if ellipse(x, y, 27, 7, 2.6, 4.4): return frill
        if ellipse(x, y, 30, 9.5, 3.4, 2.6): return skin
        if ellipse(x, y, 16, 10, 10, 5.4): return belly if y > 12 else skin
        if line(x, y, (6, 9), (1, 12), 2): return skin
        return None
    return frames(36, 21, body, [(9, 14, 3, skin), (13, 14, 3, skin), (19, 14, 3, skin), (23, 14, 3, skin)], (30, 8))

def stegosaurus():
    skin, belly, plate = (150, 170, 90), (196, 206, 140), (220, 110, 70)
    def body(x, y):
        for px in (9, 13, 17, 21):
            if abs(x - px) <= (y - 1) * 0.6 and 2 <= y <= 6 and y >= 2 + abs(px - 15) // 3: return plate
        if ellipse(x, y, 28, 10, 2.8, 2.2): return skin
        if ellipse(x, y, 15, 10, 10, 5): return belly if y > 12 else skin
        if line(x, y, (5, 9), (1, 7), 2): return skin
        if (x, y) in ((1, 5), (2, 5), (0, 6)): return plate
        return None
    return frames(32, 19, body, [(8, 13, 2, skin), (11, 13, 2, skin), (18, 13, 2, skin), (21, 13, 2, skin)], (29, 9))

def brontosaurus():
    skin, belly = (130, 150, 190), (176, 192, 220)
    def body(x, y):
        if ellipse(x, y, 32, 3, 2.6, 1.8): return skin
        if line(x, y, (22, 11), (30, 3), 3): return skin
        if ellipse(x, y, 15, 12, 9.5, 5.4): return belly if y > 14 else skin
        if line(x, y, (6, 11), (0, 16), 2): return skin
        return None
    return frames(36, 25, body, [(8, 16, 3, skin), (13, 16, 3, skin), (18, 16, 3, skin), (23, 16, 3, skin)], (33, 2))

def pterodactyl(flap=0, sleep=False):
    skin, wing, crest = (180, 120, 90), (210, 150, 110), (230, 90, 70)
    def paint(x, y):
        if (x, y) == (21, 7): return OUTLINE if sleep else DARK_EYE
        if line(x, y, (23, 8), (28, 9)): return (240, 220, 150)
        if line(x, y, (19, 6), (15, 4)): return crest
        if ellipse(x, y, 21, 7.5, 2.4, 1.8): return skin
        if not sleep:
            span = (y <= 9 and y >= 9 - (abs(x - 13) < 9) * (9 - abs(x - 13)) * 0.8) if flap < 0 else (y >= 10 and y <= 10 + (9 - abs(x - 13)) * 0.6)
            if 4 <= x <= 22 and span: return wing
        if ellipse(x, y, 14, 9.5, 5, 1.8): return skin
        return None
    return render(30, 18, paint)

def save(name, frames_):
    for file, grid in frames_.items():
        png(os.path.join(OUT, name, file), grid)

if __name__ == '__main__':
    for name, f in (('lion', lion), ('leopard', leopard), ('elephant', elephant), ('rhino', rhino), ('buffalo', buffalo),
                    ('cow', cow), ('pig', pig), ('sheep', sheep), ('horse', horse)):
        save(name, f())
    for name, f in (('arctic_fox', arctic_fox), ('polar_bear', polar_bear), ('turtle', turtle), ('triceratops', triceratops), ('stegosaurus', stegosaurus), ('brontosaurus', brontosaurus)):
        save(name, f())
    for name, f in (('chicken', chicken), ('penguin', penguin), ('seal', seal), ('seagull', seagull), ('flamingo', flamingo), ('pterodactyl', pterodactyl)):
        save(name, {'walk1.png': f(-1), 'walk2.png': f(1), 'sleep1.png': f(0, True)})
    print('done')
