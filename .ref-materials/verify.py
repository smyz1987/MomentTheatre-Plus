from PIL import Image
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
OUT = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops"
def crop(name, box, tag, scale=4):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    c = im.crop(box)
    c = c.resize((c.width*scale, c.height*scale), Image.LANCZOS)
    c.save(os.path.join(OUT, f"v_{tag}.png"))
def px(name, x, y, label):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    r,g,b = im.getpixel((x,y))
    print(f"{label}: #{r:02x}{g:02x}{b:02x}")
# 1) QQ 右气泡小角方向："6"气泡整颗 + "?"整颗
crop("TempDragFile_20261118_013223.png",(645,1025,715,1115),"qq_six_bubble",4)
crop("TempDragFile_20261118_013223.png",(590,850,715,960),"qq_q_bubble",4)
# 2) QQ 左气泡角："那算了"整颗 (013220)
crop("TempDragFile_20261118_013220.png",(108,425,270,510),"qq_left_nasuan",4)
# 3) 微信右气泡角（013021 黑气泡）
crop("TempDragFile_20261118_013021.png",(345,170,721,310),"wx_right_bubbles",3)
# 4) 雾灰右气泡文字颜色（013031）
crop("TempDragFile_20261118_013031.png",(400,175,721,245),"wx_gray_right_text",4)
px("TempDragFile_20261118_013031.png", 545, 205, "wx-gray right bubble text glyph")
px("TempDragFile_20261118_013031.png", 620, 195, "wx-gray right bubble fill")
# 5) 香芋紫右气泡文字（013044）
crop("TempDragFile_20261118_013044.png",(400,175,721,245),"wx_lav_right_text",4)
px("TempDragFile_20261118_013044.png", 545, 205, "wx-lav right bubble text glyph")
px("TempDragFile_20261118_013044.png", 620, 195, "wx-lav right bubble fill")
# 6) QQ蓝名字颜色（013223 顶栏） + 气泡蓝色取样
crop("TempDragFile_20261118_013223.png",(175,35,340,80),"qq_blue_name",4)
px("TempDragFile_20261118_013223.png", 205, 58, "qq-blue name glyph")
px("TempDragFile_20261118_013223.png", 520, 380, "qq-blue bubble fill A")
px("TempDragFile_20261118_013223.png", 640, 290, "qq-blue xixi fill B")
# 7) 微信黑白底栏图标（013021）
crop("TempDragFile_20261118_013021.png",(0,1470,721,1526),"wx_bw_footer",3)
# 8) Guardian Honey 气泡角 + 文字字重（012947）
crop("TempDragFile_20261118_012947.png",(455,150,700,225),"gd_honey",4)
