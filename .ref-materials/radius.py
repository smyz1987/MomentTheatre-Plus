from PIL import Image
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
def measure(name, probe_y, horizontal, pred, label, probe_x=None):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    def runs(fixed, horiz, minlen=15):
        out=[]; start=None
        rng = range(im.width) if horiz else range(im.height)
        def getp(i): return im.getpixel((i,fixed)) if horiz else im.getpixel((fixed,i))
        for i in rng:
            ok = pred(getp(i))
            if ok and start is None: start=i
            if (not ok) and start is not None:
                if i-start>=minlen: out.append((start,i))
                start=None
        if start is not None and (len(rng)-start)>=minlen: out.append((start,len(rng)))
        return out
    a,b = max(runs(probe_y, True), key=lambda r:r[1]-r[0])
    col = runs(a+10, False)
    cand=[r for r in col if r[0]<=probe_y<=r[1]]
    y1,y2 = cand[0] if cand else col[0]
    x1,x2 = a,b
    def first_along_top(y0):  # at y=y1+1, find first x
        row=runs(y1+2,True,minlen=1)
        for r0,r1 in row:
            if r0>=x1-3 and r0<=x1+40: return r0
        return None
    def first_along_left(x0):
        colr=runs(x1+2,False,minlen=1)
        for r0,r1 in colr:
            if r0>=y1-3 and r0<=y1+40: return r0
        return None
    def first_along_bottom(y0):
        row=runs(y2-3,True,minlen=1)
        for r0,r1 in row:
            if r1>=x2-40 and r1<=x2+3: return r1
        return None
    def first_along_right(x0):
        colr=runs(x2-3,False,minlen=1)
        for r0,r1 in colr:
            if r1>=y2-40 and r1<=y2+3: return r1
        return None
    tl_x = first_along_top(None); tl_y = first_along_left(None)
    br_x = first_along_bottom(None); br_y = first_along_right(None)
    tr_x = first_along_bottom(None)
    row_top_last = runs(y1+2,True,minlen=1)
    tr_last = None
    for r0,r1 in row_top_last:
        if r1<=x2+3 and r1>=x2-40: tr_last=r1
    row_bot_first = runs(y2-3,True,minlen=1)
    bl_first=None
    for r0,r1 in row_bot_first:
        if r0<=x1+40 and r0>=x1-3: bl_first=r0
    print(f"{label}: bbox=({x1},{y1})-({x2},{y2}) size={x2-x1}x{y2-y1}  TL_inset_x={tl_x and tl_x-x1},TL_inset_y={tl_y and tl_y-y1}  TR_inset={tr_last and x2-tr_last}  BL_inset={bl_first and bl_first-x1}  BR_inset_x={br_x and x2-br_x},BR_inset_y={br_y and y2-br_y}")
bluev2 = lambda p: p[2]>140 and p[2]-p[0]>60
N="TempDragFile_20261118_013223.png"
measure(N,270,True,bluev2,"xixi   (right)")
measure(N,350,True,bluev2,"wopangle(right)")
measure(N,1040,True,bluev2,"six    (right)")
