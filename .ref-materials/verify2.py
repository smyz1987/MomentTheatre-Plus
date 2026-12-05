from PIL import Image
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
def darkest(name, box, label):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    c = im.crop(box)
    pixels = list(c.getdata())
    pixels.sort(key=lambda p: sum(p))
    sel = pixels[:max(1,len(pixels)//60)]
    r = sum(p[0] for p in sel)//len(sel); g = sum(p[1] for p in sel)//len(sel); b = sum(p[2] for p in sel)//len(sel)
    print(f"{label}: #{r:02x}{g:02x}{b:02x}")
def px(name, x, y, label):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    r,g,b = im.getpixel((x,y))
    print(f"{label}: #{r:02x}{g:02x}{b:02x}")
# 雾灰：左侧明文字形核心（어? 나에게 y~540-565, x 100-350）
darkest("TempDragFile_20261118_013031.png", (100, 535, 360, 570), "wx-gray left text core")
darkest("TempDragFile_20261118_013031.png", (100, 355, 240, 395), "wx-gray left text core2")
darkest("TempDragFile_20261118_013031.png", (100, 390, 240, 402), "wx-gray underline core")
darkest("TempDragFile_20261118_013031.png", (240, 40, 345, 78), "wx-gray name core")
darkest("TempDragFile_20261118_013031.png", (330, 190, 700, 240), "wx-gray right bubble text core")
darkest("TempDragFile_20261118_013031.png", (620, 195, 700, 215), "wx-gray right bubble fill area")
px("TempDragFile_20261118_013031.png", 660, 232, "wx-gray bubble bottom edge")
# 香芋紫
darkest("TempDragFile_20261118_013044.png", (100, 535, 360, 570), "wx-lav left text core")
darkest("TempDragFile_20261118_013044.png", (100, 355, 240, 395), "wx-lav left text core2")
darkest("TempDragFile_20261118_013044.png", (100, 390, 240, 402), "wx-lav underline core")
darkest("TempDragFile_20261118_013044.png", (240, 40, 345, 78), "wx-lav name core")
darkest("TempDragFile_20261118_013044.png", (330, 190, 700, 240), "wx-lav right bubble text core")
darkest("TempDragFile_20261118_013044.png", (330, 430, 600, 505), "wx-lav narration core")
darkest("TempDragFile_20261118_013044.png", (320, 755, 420, 790), "wx-lav timesep core")
darkest("TempDragFile_20261118_013044.png", (120, 600, 500, 630), "wx-lav quote core")
darkest("TempDragFile_20261118_013044.png", (620, 45, 700, 80), "wx-lav phone icon core")
# 黑白参照
darkest("TempDragFile_20261118_013021.png", (100, 535, 360, 570), "wx-bw left text core")
# 微信右气泡组角（은하에/당신은 내 것이라 对 013021 y~880-1010）
def crop(name, box, tag, scale=3):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    c = im.crop(box)
    c = c.resize((c.width*scale, c.height*scale), Image.LANCZOS)
    c.save(os.path.join(r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops", f"v_{tag}.png"))
crop("TempDragFile_20261118_013021.png", (330, 875, 721, 1015), "wx_right_pair", 3)
crop("TempDragFile_20261118_013021.png", (330, 1385, 721, 1480), "wx_right_single", 3)
