from PIL import Image
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
OUT = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops"
# bubble bounds (x1,y1,x2,y2) and 16px corner tiles
def corners(name, tag, bubbles):
    tiles = []
    for (x1,y1,x2,y2,label) in bubbles:
        im = Image.open(os.path.join(SRC,name)).convert("RGB")
        S=14
        for cname,(cx,cy) in [("TL",(x1,y1)),("TR",(x2,y1)),("BL",(x1,y2)),("BR",(x2,y2))]:
            # corner tile: extend outward 4px, inward S
            if cname=="TL": box=(cx-4,cy-4,cx+S,cy+S)
            elif cname=="TR": box=(cx-S,cy-4,cx+4,cy+S)
            elif cname=="BL": box=(cx-4,cy-S,cx+S,cy+4)
            else: box=(cx-S,cy-S,cx+4,cy+4)
            t = im.crop(box).resize(((box[2]-box[0])*6,(box[3]-box[1])*6), Image.NEAREST)
            tiles.append((f"{label}-{cname}", t))
    # compose grid: rows of label+tiles
    from PIL import ImageDraw
    W = max(t.width for _,t in tiles)+10; H = max(t.height for _,t in tiles)+24
    cols = 4; rows = (len(tiles)+cols-1)//cols
    canvas = Image.new("RGB",(W*cols, H*rows),(255,255,255))
    d = ImageDraw.Draw(canvas)
    for i,(lab,t) in enumerate(tiles):
        r,c = divmod(i,cols)
        canvas.paste(t,(c*W+5, r*H+20))
        d.text((c*W+5, r*H+2), lab, fill=(200,0,0))
    canvas.save(os.path.join(OUT,f"corners_{tag}.png"))
    print("saved", tag, len(tiles),"tiles")
N="TempDragFile_20261118_013223.png"
corners(N,"c_blue",[
    (598,255,710,338,"xixi"),
    (370,338,700,432,"wopangle"),
    (598,1012,700,1092,"six"),
    (100,1140,360,1225,"6shenme6"),
    (100,160,310,240,"dengzhuo"),   # 等着胖死你
])
N2="TempDragFile_20261118_013220.png"
corners(N2,"c_bw",[
    (420,540,710,610,"ayaya"),
    (310,625,710,710,"zheren"),
    (530,700,710,775,"woyaohe"),
    (100,290,510,360,"gangxia"),
    (100,370,640,445,"benlai"),
])
