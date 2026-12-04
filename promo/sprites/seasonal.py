# Generates the seasonal pixel sprites (Halloween, Christmas, Easter) into public/assets/<name>/.
# Same builders as animals.py. Run: python3 promo/sprites/seasonal.py
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from sea import render, ellipse, OUTLINE
from animals import save, frames, line, DARK_EYE

# ---------------------------------------------------------------- Halloween

def ghost(step=0, sleep=False):
    body, shade, mouth = (246, 246, 255), (212, 218, 242), (70, 46, 90)
    def paint(x, y):
        yy = y - (1 if step > 0 else 0)  # a little bob between the frames
        if sleep and yy == 9 and x in (4, 5, 10, 11): return OUTLINE
        if not sleep and (x, yy) in ((4, 8), (5, 8), (4, 9), (5, 9), (10, 8), (11, 8), (10, 9), (11, 9)): return DARK_EYE
        if not sleep and ellipse(x, yy, 8, 13, 1.2, 1.4): return mouth
        wave = 1 if (x + (2 if step > 0 else 0)) % 4 < 2 else 0  # wavy hem
        if ellipse(x, yy, 8, 8, 6.6, 6.4) or (2 <= x <= 14 and 8 <= yy <= 17 + wave):
            return shade if (x - 8) + (yy - 8) > 8 else body
        return None
    return render(17, 21, paint)

def bat(flap=0, sleep=False):
    body, wing, eye = (78, 56, 110), (112, 82, 152), (255, 230, 90)
    def paint(x, y):
        if not sleep and (x, y) in ((10, 6), (12, 6)): return eye
        if sleep and y == 6 and x in (10, 12): return OUTLINE
        if (x, y) in ((9, 2), (9, 3), (13, 2), (13, 3)): return body  # ears
        if ellipse(x, y, 11, 7.5, 2.8, 3.6): return body
        if sleep:  # hanging, wrapped in its wings
            return wing if ellipse(x, y, 8, 8, 2, 4) or ellipse(x, y, 14, 8, 2, 4) else None
        for side in (-1, 1):
            dx = (x - 11) * side
            if 3 <= dx <= 11:
                t = dx - 3
                centre = 7 + flap * t * 0.5  # flap -1: tips up, +1: tips down
                thick = 1.6 + max(0, 4 - t) * 0.5 - (0.6 if t % 3 == 2 else 0)  # scalloped edge
                if abs(y - centre) <= thick: return wing
        return None
    return render(23, 14, paint)

def pumpkin(step=0, sleep=False):
    orange, dark, glow, stem, leg = (255, 140, 30), (226, 98, 10), (255, 226, 90), (88, 140, 48), (120, 74, 34)
    face = {(6, 7), (5, 8), (6, 8), (7, 8), (12, 7), (11, 8), (12, 8), (13, 8), (9, 10)} | {(x, 12) for x in range(5, 14)} | {(x, 13) for x in (6, 8, 10, 12)}
    def paint(x, y):
        yy = y - (2 if sleep else 0)
        if sleep:
            if yy == 9 and (5 <= x <= 7 or 11 <= x <= 13): return OUTLINE
            if yy == 12 and 8 <= x <= 10: return OUTLINE
        elif (x, yy) in face:
            return glow
        if 8 <= x <= 10 and 1 <= yy <= 3: return stem
        if not sleep:
            for i, fx in enumerate((6, 11)):
                raised = (step == 1 and i == 0) or (step == -1 and i == 1)
                if fx <= x <= fx + 1 and y == (18 if raised else 19): return leg
        if ellipse(x, yy, 9, 10, 8, 7):
            return dark if x in (5, 9, 13) else orange
        return None
    return render(18, 20, paint)

# ---------------------------------------------------------------- Christmas

def reindeer():
    brown, light, antler, nose = (150, 98, 52), (214, 176, 128), (224, 196, 130), (232, 40, 50)
    def body(x, y):
        if (x, y) in ((31, 10), (32, 10), (31, 11), (32, 11)): return nose
        if line(x, y, (26, 4), (24, 0)) or line(x, y, (25, 2), (23, 3)) or line(x, y, (29, 4), (31, 0)) or line(x, y, (30, 2), (32, 3)): return antler
        if ellipse(x, y, 28, 9, 3.6, 3): return brown
        if line(x, y, (22, 10), (26, 8), 2): return brown
        if ellipse(x, y, 15, 12, 10, 4.6): return light if y > 13 else brown
        if ellipse(x, y, 4.5, 10, 1.4, 1.4): return light
        return None
    return frames(34, 24, body, [(7, 15, 2, brown), (11, 15, 2, brown), (19, 15, 2, brown), (23, 15, 2, brown)], (29, 8))

def snowman(step=0, sleep=False):
    snow, shade, coal, carrot, scarf, stick, hat = (250, 252, 255), (212, 226, 245), (36, 36, 48), (255, 140, 40), (214, 44, 52), (112, 72, 32), (36, 36, 48)
    def paint(x, y):
        if sleep and y == 5 and x in (6, 9): return OUTLINE
        if not sleep and (x, y) in ((6, 5), (9, 5)): return coal
        if (x, y) in ((8, 6), (9, 6), (10, 6), (11, 6)): return carrot
        if (x, y) in ((7, 11), (7, 13)): return coal
        if (y in (0, 1) and 5 <= x <= 9) or (y == 2 and 4 <= x <= 10): return hat
        if y in (8, 9) and 4 <= x <= 11: return scarf
        if line(x, y, (3, 11), (0, 8 + step)) or line(x, y, (12, 11), (14, 8 - step)): return stick
        for cx, cy, rx, ry in ((7.5, 5, 3.2, 3), (7.5, 12, 4.2, 3.8), (7.5, 18, 5.6, 4)):
            if ellipse(x, y, cx, cy, rx, ry): return shade if x - 7.5 > rx * 0.7 else snow
        return None
    return render(15, 22, paint)

# ---------------------------------------------------------------- Easter

def bunny():
    fur, shade, pink = (246, 242, 238), (214, 208, 208), (255, 170, 190)
    def body(x, y):
        if ellipse(x, y, 21, 3, 1.3, 3.8): return pink if ellipse(x, y, 21, 3.4, 0.5, 2.6) else fur
        if ellipse(x, y, 25, 3.4, 1.3, 3.6): return pink if ellipse(x, y, 25, 3.8, 0.5, 2.4) else fur
        if (x, y) in ((26, 10), (27, 10)): return pink
        if ellipse(x, y, 23.5, 9.5, 3.6, 3.2): return fur
        if ellipse(x, y, 13, 12, 8, 4.6): return shade if y > 13 else fur
        if ellipse(x, y, 4.5, 11, 1.8, 1.8): return (255, 255, 255)
        return None
    return frames(28, 20, body, [(8, 15, 2, fur), (11, 15, 2, fur), (17, 15, 2, fur), (20, 15, 2, fur)], (25, 9))

def chick(step=0, sleep=False):
    yellow, deep, orange = (255, 224, 70), (255, 196, 40), (255, 140, 40)
    def paint(x, y):
        yy = y - (1 if sleep else 0)
        if sleep and yy == 5 and x in (8, 9): return OUTLINE
        if not sleep and (x, yy) == (9, 4): return DARK_EYE
        if (x, yy) in ((12, 5), (13, 5), (12, 6)): return orange
        if not sleep:
            for i, fx in enumerate((5, 8)):
                raised = (step == 1 and i == 0) or (step == -1 and i == 1)
                if x == fx and y == (12 if raised else 13): return orange
        if (x, yy) == (8, 1): return yellow
        if ellipse(x, yy, 5, 9, 2.3, 1.7): return deep
        if ellipse(x, yy, 8.5, 5, 3.4, 3.2) or ellipse(x, yy, 6.5, 9, 5.6, 4.2): return yellow
        return None
    return render(14, 14, paint)

if __name__ == '__main__':
    for name, f in (('ghost', ghost), ('bat', bat), ('pumpkin', pumpkin), ('snowman', snowman), ('chick', chick)):
        save(name, {'walk1.png': f(-1), 'walk2.png': f(1), 'sleep1.png': f(0, True)})
    for name, f in (('reindeer', reindeer), ('bunny', bunny)):
        save(name, f())
    print('done')
