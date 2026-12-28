"""Generate original vector-like test labels directly from geometry. No source images."""
from hashlib import sha256
from itertools import product
from pathlib import Path
import argparse
import json
import random

from PIL import Image, ImageDraw, ImageFont
import reportlab

ROOT = Path(__file__).resolve().parents[1]
FONTS = Path(reportlab.__file__).parent / "fonts"
THEMES = [
    ("#f7efd9", "#102521", "#cb481b", "#f7efd9", "STUDIO", "Fineliners", "PENS"),
    ("#e0eaef", "#162634", "#2053b9", "#f6edbd", "ARCHIVE", "Graphite", "PENCILS"),
    ("#e6e4c8", "#17251f", "#237653", "#e7ec94", "FIELD", "Gel ink", "PENS"),
    ("#f5e2dc", "#321820", "#913652", "#fcdb95", "FOLIO", "Pastel", "PENCILS"),
]
SPLITS = {"dev": (0, [3, 4, 8, 12], 7236), "holdout": (2, [2, 5, 10, 24], 21873)}
NEGATIVES = [
    ("0.7 MM", "FINE TIP", "dimensions"),
    ("3 PENS", "8 PENS", "conflict"),
    ("2 x 4 PENS", "TWIN CARTON", "nested"),
    ("12 + 3 FREE", "LIMITED RUN", "promotion"),
    ("NO. 07", "DRAWING TOOLS", "model number"),
    ("2 PENCILS", "1 ERASER", "mixed contents"),
    ("PACK OF ?", "OUTER SLEEVE", "unknown count"),
    ("10 PENS", "BONUS 2 FREE", "promotion"),
]


def label(theme, small, text, subtext, variant, serial):
    paper, ink, accent, shine, line, product_name, _ = THEMES[theme]
    scale = 0.47 if small else 1.0
    def q(x):
        return round(x * scale)
    size = (q(840), q(520))
    image = Image.new("RGB", size, paper)
    draw = ImageDraw.Draw(image)
    def box(x,y,w,h,fill,r=0):
        draw.rounded_rectangle(tuple(q(v) for v in (x,y,x+w,y+h)), q(r), fill=fill)
    def word(x,y,letters,pt,color=ink,bold=False,anchor="lm"):
        font=ImageFont.truetype(str(FONTS/("VeraBd.ttf" if bold else "Vera.ttf")),q(pt))
        draw.text((q(x),q(y)),letters,fill=color,font=font,anchor=anchor)
    def polygon(points,color):
        draw.polygon([(q(x),q(y)) for x,y in points],fill=color)
    def pencil(x,y,flip):
        hi=y-137
        box(x-17,hi+45,34,244,ink,3)
        box(x-11,hi+46,8,242,shine)
        polygon([(x-17,hi+44),(x,hi),(x+17,hi+44)],paper)
        polygon([(x-5,hi+14),(x,hi),(x+5,hi+14)],ink)
        box(x-17,hi+283,34,5,paper)
        box(x-17,hi+289,34,26,ink if flip else shine,3)
    # A single printed package. The number of decorative pencils never encodes the count.
    right = theme in (0,3)
    panel=547 if right else 0
    body=42 if right else 337
    box(panel,0,293,520,accent)
    for k in range(3):
        pencil(panel+78+k*69,218+(k%2)*54,k==1)
    box(panel+36,449,221,2,shine)
    word(panel+145,478,"WRITING TOOLS",16,shine,True,"mm")
    word(body,53,f"NO. {serial:02}",19,ink,True)
    word(body+454,53,line,20,ink,True,"rm")
    box(body,88,455,3,ink)
    word(body,158,product_name,65 if len(product_name)<10 else 60,ink,True)
    word(body,215,"WATER-BASED INK" if "ink" in product_name or theme==0 else "ARTIST SERIES",19)
    box(body,256,452,1,ink)
    pt = min(54, int(665/max(len(text),1)))
    if variant%3==1:
        box(body,287,456,89,ink,5)
        word(body+228,332,text,pt,paper,True,"mm")
    elif variant%3==2:
        word(body,326,text,pt,accent,True)
    else:
        word(body,326,text,pt,ink,True)
    word(body,406,subtext,26,ink,True)
    box(body,446,451,1,ink)
    word(body,477,"0.7 MM   /   SOFT GRIP",18)
    return image


def examples(split):
    first, counts, seed = SPLITS[split]
    items = []
    for theme, number, kind, small in product([first,first+1],counts,range(3),[False,True]):
        term=THEMES[theme][-1]
        text=[f"{number} {term}",f"PACK OF {number}",f"{number} COUNT"][kind]
        items.append((theme,small,text,"SMOOTH FINISH",kind,number,"marked"))
    for i,(text,sub,case) in enumerate(NEGATIVES):
        for small in [False,True]:
            items.append((first+i%2,small,text,sub,i,None,case))
    rand=random.Random(seed)
    rand.shuffle(items)
    for i,(theme,small,text,sub,kind,n,case) in enumerate(items):
        code=sha256(f"{seed}.{i}".encode()).hexdigest()[:12]
        yield code, label(theme,small,text,sub,kind,rand.randrange(30,94)), {
            "image_id":code, "count":n, "target":text, "category":case, "small":small,
            "theme":THEMES[theme][4]}


def make(split):
    directory=ROOT/"bench"/split
    (directory/"images").mkdir(exist_ok=True,parents=True)
    with (directory/"truth.jsonl").open("w",encoding="utf8") as truth:
        for uid,im,targets in examples(split):
            file=directory/"images"/(uid+".png")
            im.save(file,optimize=False)
            targets["sha256"]=sha256(file.read_bytes()).hexdigest()
            print(json.dumps(targets,sort_keys=True),file=truth)
    print(split, "labels", len(list((directory/"images").glob("*.png"))))


if __name__=="__main__":
    arg=argparse.ArgumentParser()
    arg.add_argument("split",choices=SPLITS)
    make(arg.parse_args().split)
