from PIL import Image
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
OUT = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops"
os.makedirs(OUT, exist_ok=True)
def crop(name, box, tag, scale=2):
    im = Image.open(os.path.join(SRC, name))
    w, h = im.size
    print(name, "size:", w, h)
    c = im.crop(box)
    c = c.resize((c.width*scale, c.height*scale), Image.LANCZOS)
    c.save(os.path.join(OUT, f"{tag}.png"))
# QQ blue: quote line + "?" bubble corners
crop("TempDragFile_20261118_013223.png", (330, 850, 700, 990), "c_blue_quote")
crop("TempDragFile_20261118_013223.png", (560, 1010, 760, 1130), "c_blue_quote6")
crop("TempDragFile_20261118_013223.png", (0, 20, 832, 150), "c_blue_top")
crop("TempDragFile_20261118_013223.png", (0, 1490, 832, 1640), "c_blue_bottom")
# light blue C: quote glyph check
crop("TempDragFile_20261118_013217.png", (80, 240, 400, 320), "c_lblue_quote")
crop("TempDragFile_20261118_013217.png", (0, 20, 832, 150), "c_lblue_top")
crop("TempDragFile_20261118_013217.png", (0, 1500, 832, 1650), "c_lblue_bottom")
crop("TempDragFile_20261118_013217.png", (420, 580, 832, 700), "c_lblue_right_bubble")
# B&W B: underlines, quote 丨, dashed+translation
crop("TempDragFile_20261118_013021.png", (0, 330, 700, 680), "b_bw_left1")
crop("TempDragFile_20261118_013021.png", (0, 1090, 700, 1350), "b_bw_left2")
crop("TempDragFile_20261118_013021.png", (0, 20, 832, 110), "b_bw_top")
crop("TempDragFile_20261118_013021.png", (0, 1500, 832, 1600), "b_bw_bottom")
crop("TempDragFile_20261118_013021.png", (330, 180, 832, 320), "b_bw_right_bubbles")
# white dreamy A: bubbles/timestamps
crop("TempDragFile_20261118_012947.png", (330, 140, 832, 440), "a_white_right")
crop("TempDragFile_20261118_012947.png", (0, 770, 832, 1030), "a_white_mid")
crop("TempDragFile_20261118_012947.png", (0, 0, 832, 130), "a_white_top")
crop("TempDragFile_20261118_012947.png", (0, 1490, 832, 1650), "a_white_bottom")
# starry A bubbles
crop("TempDragFile_20261118_012952.png", (330, 140, 832, 440), "a_dark_right")
