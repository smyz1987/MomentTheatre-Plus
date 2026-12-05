from PIL import Image, ImageDraw
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
OUT = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops"
def bubbles(name, tag, specs, scale=4):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    tiles=[]
    for (box,label) in specs:
        t = im.crop(box).resize(((box[2]-box[0])*scale,(box[3]-box[1])*scale), Image.LANCZOS)
        tiles.append((label,t))
    W=max(t.width for _,t in tiles)+10; H=max(t.height for _,t in tiles)+24
    canvas = Image.new("RGB",(W,H*len(tiles)),(255,255,255))
    d = ImageDraw.Draw(canvas)
    for i,(lab,t) in enumerate(tiles):
        canvas.paste(t,(5,i*H+22)); d.text((5,i*H+4),lab,fill=(200,0,0))
    canvas.save(os.path.join(OUT,f"whole_{tag}.png"))
N="TempDragFile_20261118_013223.png"
bubbles(N,"cblue",[
    ((612,254,712,346),"xixi"),
    ((365,334,715,426),"wopangle"),
    ((648,1025,715,1117),"six"),
    ((640,855,720,950),"q"),
    ((110,1135,260,1240),"liu-shenme-liu"),
],3)
