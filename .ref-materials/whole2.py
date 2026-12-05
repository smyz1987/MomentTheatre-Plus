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
N2="TempDragFile_20261118_013220.png"
bubbles(N2,"cbw",[
    ((548,533,715,622),"ayaya"),
    ((300,615,715,722),"zheren"),
    ((576,690,715,785),"woyaohe"),
    ((108,282,395,372),"gangxia"),
    ((108,362,525,452),"benlai"),
],3)
