from PIL import Image, ImageDraw
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
OUT = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops"
def runs(im, fixed, horizontal, pred, minlen=20):
    out=[]; start=None
    rng = range(im.width) if horizontal else range(im.height)
    def getp(i):
        return im.getpixel((i,fixed)) if horizontal else im.getpixel((fixed,i))
    for i in rng:
        ok = pred(getp(i))
        if ok and start is None: start=i
        if (not ok) and start is not None:
            if i-start>=minlen: out.append((start,i))
            start=None
    if start is not None and len(rng)-start>=minlen: out.append((start,len(rng)))
    return out
def corners(name, tag, specs):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    tiles=[]; S=18
    for (probe_y_or_x, horizontal, pred, label) in specs:
        rs = runs(im, probe_y_or_x, horizontal, pred)
        print(tag,label,"runs:",rs)
        a,b = max(rs,key=lambda r:r[1]-r[0])
        if horizontal:
            # probe row y=probe, x from a..b; find top/bottom via column probe at x=a+8
            bx1,by1,bx2 = a, None, b
            col = runs(im, a+8, False, pred)
            # pick run containing probe row
            cand=[r for r in col if r[0]<=probe_y_or_x<=r[1]]
            by1,by2 = cand[0] if cand else col[0]
        else:
            by1,by2 = a,b
            row = runs(im, a+8, True, pred)
            cand=[r for r in row if r[0]<=probe_y_or_x<=r[1]]
            bx1,bx2 = cand[0] if cand else row[0]
        print("  -> bbox:",bx1,by1,bx2,by2)
        for cname,(ex,ey) in [("TL",(bx1,by1)),("TR",(bx2,by1)),("BL",(bx1,by2)),("BR",(bx2,by2))]:
            if cname=="TL": box=(ex-6,ey-6,ex+S,ey+S)
            elif cname=="TR": box=(ex-S,ey-6,ex+6,ey+S)
            elif cname=="BL": box=(ex-6,ey-S,ex+S,ey+6)
            else: box=(ex-S,ey-S,ex+6,ey+6)
            t = im.crop(box).resize(((box[2]-box[0])*6,(box[3]-box[1])*6), Image.NEAREST)
            tiles.append((f"{label}-{cname}", t))
    W = max(t.width for _,t in tiles)+10; H = max(t.height for _,t in tiles)+24
    cols=4; rows=(len(tiles)+cols-1)//cols
    canvas = Image.new("RGB",(W*cols,H*rows),(255,255,255))
    d = ImageDraw.Draw(canvas)
    for i,(lab,t) in enumerate(tiles):
        r,c = divmod(i,cols)
        canvas.paste(t,(c*W+5,r*H+20)); d.text((c*W+5,r*H+2),lab,fill=(200,0,0))
    canvas.save(os.path.join(OUT,f"corners_{tag}.png"))
bluev2 = lambda p: p[2]>140 and p[2]-p[0]>60
gray = lambda p: 225<=sum(p)/3<=243 and abs(p[0]-p[2])<10
N="TempDragFile_20261118_013223.png"
corners(N,"c_blue",[
    (270, True, bluev2, "xixi"),      # row through 嘻嘻 top area
    (350, True, bluev2, "wopangle"),  # row through 我胖了 top area
    (1040, True, bluev2, "six"),      # row through 6 top area
])
corners(N,"c_blueL",[
    (1170, True, gray, "6shenme6"),
    (170, True, gray, "dengzhuo"),
])
N2="TempDragFile_20261118_013220.png"
dark = lambda p: sum(p)<270
gray2 = lambda p: 228<=sum(p)/3<=245 and abs(p[0]-p[2])<8
corners(N2,"c_bw",[
    (560, True, dark, "ayaya"),
    (640, True, dark, "zheren"),
    (720, True, dark, "woyaohe"),
])
corners(N2,"c_bwL",[
    (300, True, gray2, "gangxia"),
    (390, True, gray2, "benlai"),
])
