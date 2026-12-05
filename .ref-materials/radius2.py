from PIL import Image
import os, math
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
def runs(im, fixed, horiz, pred, minlen=1):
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
def fit_R(profile):
    # profile: list of (d, inset) for d=1..12; inset(d) = R - sqrt(R^2-(R-d)^2) for d<=R else 0
    best=(1e9,None)
    for R in [x*0.5 for x in range(2,61)]:
        err=0; n=0
        for d,ins in profile:
            if d<=R:
                pred_in = R - math.sqrt(max(0,R*R-(R-d)**2))
            else:
                pred_in = 0
            err += (pred_in-ins)**2; n+=1
        if err/n < best[0]: best=(err/n,R)
    return best[1]
def measure(name, probe_y, pred, label):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    a,b = max(runs(im,probe_y,True,pred,15), key=lambda r:r[1]-r[0])
    col = runs(im,a+10,False,pred,15)
    cand=[r for r in col if r[0]<=probe_y<=r[1]]
    y1,y2 = cand[0] if cand else col[0]
    x1,x2 = a,b
    H = y2-y1
    # TL: for d in 2..min(18,H//2): inset = first blue x on row y1+d - x1
    tl=[]; tr=[]; bl=[]; br=[]
    for d in range(2, min(19, H//2), 2):
        row = runs(im,y1+d,True,pred,1)
        if row:
            r0,r1 = row[0]
            if r0 >= x1-3 and r0 <= x1+30: tl.append((d, r0-x1))
            last = row[-1][1]
            if last <= x2+3 and last >= x2-30: tr.append((d, x2-last))
        rowb = runs(im,y2-1-d,True,pred,1)
        if rowb:
            r0,r1 = rowb[0]
            if r0 >= x1-3 and r0 <= x1+30: bl.append((d, r0-x1))
            last = rowb[-1][1]
            if last <= x2+3 and last >= x2-30: br.append((d, x2-last))
    print(f"{label}: bbox=({x1},{y1})-({x2},{y2}) size={x2-x1}x{H}")
    print(f"   TL={fit_R(tl)}px profile={tl[:5]}")
    print(f"   TR={fit_R(tr)}px profile={tr[:5]}")
    print(f"   BL={fit_R(bl)}px profile={bl[:5]}")
    print(f"   BR={fit_R(br)}px profile={br[:5]}")
bluev2 = lambda p: p[2]>140 and p[2]-p[0]>60
N="TempDragFile_20261118_013223.png"
measure(N,270,bluev2,"xixi   (right)")
measure(N,350,bluev2,"wopangle(right)")
measure(N,1040,bluev2,"six    (right)")
