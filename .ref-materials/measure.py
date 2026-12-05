from PIL import Image
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
def load(name): return Image.open(os.path.join(SRC,name)).convert("RGB")
def dark_runs(im, y, thr=200, minlen=3):
    out=[];start=None
    for x in range(im.width):
        p=im.getpixel((x,y)); ok=sum(p)/3<thr
        if ok and start is None: start=x
        if not ok and start is not None:
            if x-start>=minlen: out.append((start,x))
            start=None
    if start is not None: out.append((start,im.width))
    return out
def vruns(im, x, pred, minlen=3):
    out=[];start=None
    for y in range(im.height):
        ok=pred(im.getpixel((x,y)))
        if ok and start is None: start=y
        if not ok and start is not None:
            if y-start>=minlen: out.append((start,y))
            start=None
    if start is not None: out.append((start,im.height))
    return out
print("=== C blue (831w) ===")
im=load("TempDragFile_20261118_013223.png")
# avatar left group: scan row through avatar of 等着胖死你 y~200
blue=lambda p:p[2]>140 and p[2]-p[0]>60
gray=lambda p:236<=sum(p)/3<=250
print("avatar row runs (y=200):", dark_runs(im,200,150))
# left bubble vertical extent at x=200 (等着胖死你)
print("left bubble vruns x=200:", vruns(im,200,gray))
# bubble heights: 我胖了 x=400
print("right bubble vruns x=400:", vruns(im,400,blue))
# consecutive bubble gap: 我胖了(y 345-415) vs 嘻嘻(265-335)
# text height: scan column through 嘻嘻 glyph x=650? white text on blue: find white runs inside bubble
white=lambda p:sum(p)/3>230
print("xixi glyph vruns x=648:", vruns(im,648,white,minlen=2)[:3])
print("=== header (C blue) ===")
print("back arrow runs y=70:", dark_runs(im,70,150))
# avatar in header ~ y30-100
print("header avatar vruns x=140:", vruns(im,140,lambda p:sum(p)/3<245))
print("=== B bw (721w) ===")
b=load("TempDragFile_20261118_013021.png")
black=lambda p:sum(p)/3<80
print("right bubble1 vruns x=560:", vruns(b,560,black))
print("right bubble row runs y=205:", dark_runs(b,205,90))
# left underline thickness: row through underline of 와!수줍어 y~395
print("underline row y=396 runs:", dark_runs(b,396,120)[:6])
# avatar size left: x scan y=360
print("avatar row y=360:", dark_runs(b,360,150)[:4])
# narration glyph height: vruns at x=180 y 430-500
print("narration vruns x=180:", vruns(b,180,lambda p:sum(p)/3<120,minlen=2)[:5])
print("=== A white (797w) ===")
a=load("TempDragFile_20261118_012947.png")
# bubble border: bubble Honey ~ (460,160)-(680,215)
grayb=lambda p:200<=sum(p)/3<=235
print("A bubble vruns x=570:", vruns(a,570,grayb,minlen=2)[:6])
# avatar: right avatar ~x 700-780 y 155-235
print("A avatar vruns x=740:", vruns(a,740,lambda p:sum(p)/3<245,minlen=4)[:6])
# time divider 20:10 y~1300
print("A timesep row runs y=1300:", dark_runs(a,1300,170)[:6])
