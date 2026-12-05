from PIL import Image
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
def pt(name, x, y, label):
    im = Image.open(os.path.join(SRC,name)).convert("RGB")
    r,g,b = im.getpixel((x,y))
    print(f"{label}: #{r:02x}{g:02x}{b:02x}")
# B variants: right bubble fill (inside, left edge area away from text)
pt("TempDragFile_20261118_013021.png", 400, 197, "B-bw  right bubble")
pt("TempDragFile_20261118_013031.png", 400, 197, "B-fade right bubble")
pt("TempDragFile_20261118_013044.png", 400, 197, "B-lav  right bubble")
# faded: name / narration core / time
pt("TempDragFile_20261118_013031.png", 302, 57, "B-fade name core")
pt("TempDragFile_20261118_013031.png", 285, 448, "B-fade narration core")
pt("TempDragFile_20261118_013031.png", 357, 773, "B-fade timesep core")
pt("TempDragFile_20261118_013031.png", 130, 396, "B-fade underline")
pt("TempDragFile_20261118_013031.png", 128, 610, "B-fade quote bar")
# lavender
pt("TempDragFile_20261118_013044.png", 302, 57, "B-lav name core")
pt("TempDragFile_20261118_013044.png", 285, 448, "B-lav narration core")
pt("TempDragFile_20261118_013044.png", 357, 773, "B-lav timesep core")
pt("TempDragFile_20261118_013044.png", 130, 396, "B-lav underline")
pt("TempDragFile_20261118_013044.png", 128, 610, "B-lav quote bar")
pt("TempDragFile_20261118_013044.png", 655, 1545, "B-lav input pill")
pt("TempDragFile_20261118_013031.png", 655, 1545, "B-fade input pill")
pt("TempDragFile_20261118_013021.png", 655, 1545, "B-bw input pill")
# C variants: light blue right bubble fill
pt("TempDragFile_20261118_013217.png", 500, 618, "C-lblue right bubble")
pt("TempDragFile_20261118_013217.png", 660, 620, "C-lblue right bubble2")
# C qq blue right bubble fill
pt("TempDragFile_20261118_013223.png", 400, 380, "C-blue right bubble")
pt("TempDragFile_20261118_013223.png", 630, 290, "C-blue xixi fill")
# C lblue left bubble
pt("TempDragFile_20261118_013217.png", 200, 230, "C-lblue left bubble")
# C lblue 已读
pt("TempDragFile_20261118_013217.png", 640, 690, "C-lblue yidu")
# C blue 已读 (from 6 bubble area y~1105)
pt("TempDragFile_20261118_013223.png", 680, 1105, "C-blue yidu")
# A white bubble fill & border
pt("TempDragFile_20261118_012947.png", 480, 175, "A-white bubble fill")
pt("TempDragFile_20261118_012947.png", 497, 160, "A-white bubble border")
pt("TempDragFile_20261118_012947.png", 620, 390, "A-white yidu core")
# A dark border
pt("TempDragFile_20261118_012952.png", 497, 160, "A-dark bubble border")
