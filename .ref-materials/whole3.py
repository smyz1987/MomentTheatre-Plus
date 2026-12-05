from PIL import Image
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
OUT = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops"
def crop(name, box, tag, scale=3):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    c = im.crop(box)
    c = c.resize((c.width*scale, c.height*scale), Image.LANCZOS)
    c.save(os.path.join(OUT,f"{tag}.png"))
crop("TempDragFile_20261118_013220.png",(60,140,720,290),"w_c_quote1",3)      # 行嘴硬 + 哼哼谁想你了 ↩
crop("TempDragFile_20261118_013217.png",(60,150,720,320),"w_lblue_quote",3)   # 变脸挺快啊 + 我要喝 〞
crop("TempDragFile_20261118_013217.png",(80,760,720,940),"w_lblue_quote2",3)  # 真不客气啊你 + 喝最贵的就行 〞
crop("TempDragFile_20261118_013220.png",(60,940,720,1090),"w_c_quote2",3)     # 变脸挺快啊 + 我要喝 ↩
