from PIL import Image, ImageDraw
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
OUT = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops"
def edges_by_scanline(im, cx, cy, pred):
    # scan left/right from center row; top/bottom from center column
    x_l = cx
    while x_l>0 and pred(im.getpixel((x_l-1,cy))): x_l-=1
    x_r = cx
    while x_r<im.width-1 and pred(im.getpixel((x_r+1,cy))): x_r+=1
    y_t = cy
    while y_t>0 and pred(im.getpixel((cx,y_t-1))): y_t-=1
    y_b = cy
    while y_b<im.height-1 and pred(im.getpixel((cx,y_b+1))): y_b+=1
    return (x_l,y_t,x_r+1,y_b+1)
def corners(name, tag, points):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    tiles=[]; S=18
    for (cx,cy,pred,label) in points:
        bx1,by1,bx2,by2 = edges_by_scanline(im,cx,cy,pred)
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
blue = lambda p: p[2]>150 and p[2]-p[0]>60
bluev2 = lambda p: p[2]>140 and p[2]-p[0]>60   # for royal blue #2b52e0
N="TempDragFile_20261118_013223.png"
corners(N,"c_blue",[
    (655,300,bluev2,"xixi"),      # inside 嘻嘻
    (530,380,bluev2,"wopangle"),  # inside 我胖了
    (675,1060,bluev2,"six"),      # inside 6
])
gray = lambda p: 225<=sum(p)/3<=243
N3="TempDragFile_20261118_013223.png"
corners(N3,"c_blueL",[
    (185,1195,gray,"6shenme6"),   # inside 6什么6
    (200,200,gray,"dengzhuo"),    # inside 等着胖死你
])
