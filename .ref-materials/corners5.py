from PIL import Image, ImageDraw
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
OUT = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops"
def runs(im, fixed, horizontal, pred, minlen=15):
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
    if start is not None and (len(rng)-start)>=minlen: out.append((start,len(rng)))
    return out
def corners(name, tag, specs):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    tiles=[]; S=18
    for (probe, horizontal, pred, label) in specs:
        rs = runs(im, probe, horizontal, pred)
        if not rs: print(tag,label,"NO RUNS"); continue
        a,b = max(rs,key=lambda r:r[1]-r[0])
        if horizontal:
            col = runs(im, a+8, False, pred)
            cand=[r for r in col if r[0]<=probe<=r[1]]
            by1,by2 = cand[0] if cand else col[0]
            bx1,bx2 = a,b
        else:
            by1,by2 = a,b
            row = runs(im, a+8, True, pred)
            cand=[r for r in row if r[0]<=probe<=r[1]]
            bx1,bx2 = cand[0] if cand else row[0]
        print(tag,label,"bbox:",bx1,by1,bx2,by2,"w:",bx2-bx1,"h:",by2-by1)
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
grayL = lambda p: 236<=sum(p)/3<=250 and abs(p[0]-p[2])<10
dark = lambda p: sum(p)<270
gray2 = lambda p: 230<=sum(p)/3<=248 and abs(p[0]-p[2])<8
N="TempDragFile_20261118_013223.png"
corners(N,"c_blueL",[
    (1170, True, grayL, "6shenme6"),
    (170, True, grayL, "dengzhuo"),
])
N2="TempDragFile_20261118_013220.png"
corners(N2,"c_bwL",[
    (300, True, gray2, "gangxia"),
    (385, True, gray2, "benlai"),
])
