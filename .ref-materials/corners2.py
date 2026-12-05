from PIL import Image, ImageDraw
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
OUT = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops"
def bbox_of(im, window, pred):
    x1,y1,x2,y2 = window
    minx,miny,maxx,maxy = 10**9,10**9,-1,-1
    for y in range(y1,y2):
        for x in range(x1,x2):
            if pred(im.getpixel((x,y))):
                if x<minx: minx=x
                if x>maxx: maxx=x
                if y<miny: miny=y
                if y>maxy: maxy=y
    return (minx,miny,maxx+1,maxy+1)
blue = lambda p: p[2]>150 and p[2]-p[0]>60 and p[2]-p[1]>40
dark = lambda p: sum(p)<260
gray = lambda p: 200<=sum(p)/3<=245 and abs(p[0]-p[2])<12 and abs(p[1]-p[2])<12
def corners(name, tag, windows):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    tiles=[]; S=16
    for (win,pred,label) in windows:
        bx1,by1,bx2,by2 = bbox_of(im,win,pred)
        print(tag,label,"bbox:",bx1,by1,bx2,by2,"w:",bx2-bx1,"h:",by2-by1)
        for cname,(cx,cy) in [("TL",(bx1,by1)),("TR",(bx2,by1)),("BL",(bx1,by2)),("BR",(bx2,by2))]:
            if cname=="TL": box=(cx-4,cy-4,cx+S,cy+S)
            elif cname=="TR": box=(cx-S,cy-4,cx+4,cy+S)
            elif cname=="BL": box=(cx-4,cy-S,cx+S,cy+4)
            else: box=(cx-S,cy-S,cx+4,cy+4)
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
N="TempDragFile_20261118_013223.png"
corners(N,"c_blue",[
    ((560,250,730,345),blue,"xixi"),
    ((360,335,710,440),blue,"wopangle"),
    ((590,1005,710,1095),blue,"six"),
    ((90,1135,370,1230),gray,"6shenme6"),
    ((90,155,320,245),gray,"dengzhuo"),
])
N2="TempDragFile_20261118_013220.png"
corners(N2,"c_bw",[
    ((410,535,720,615),dark,"ayaya"),
    ((300,620,720,715),dark,"zheren"),
    ((520,695,720,780),dark,"woyaohe"),
    ((90,285,520,365),gray,"gangxia"),
    ((90,368,650,450),gray,"benlai"),
])
