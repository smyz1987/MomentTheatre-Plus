from PIL import Image
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
OUT = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops"
def crop(name, box, tag, scale=4):
    im = Image.open(os.path.join(SRC, name)).convert("RGB")
    c = im.crop(box)
    c = c.resize((c.width*scale, c.height*scale), Image.LANCZOS)
    c.save(os.path.join(OUT, f"{tag}.png"))
N="TempDragFile_20261118_013223.png"
crop(N,(598,258,700,330),"z_c_xixi",4)          # 嘻嘻 bubble
crop(N,(370,340,700,430),"z_c_wopangle",3)      # 我胖了 left edge corners
crop(N,(100,1140,360,1220),"z_c_6shenme",3)     # 6什么6 left bubble
crop(N,(598,1010,700,1090),"z_c_6bubble",4)      # 6 bubble
N2="TempDragFile_20261118_013220.png"            # B&W C
crop(N2,(420,540,710,760),"z_c_bw_right3",3)     # 哎哎哎/你这人/我要喝
crop(N2,(100,290,500,420),"z_c_bw_left",3)       # 刚下赛道/本来还说
crop(N2,(100,830,400,940),"z_c_bw_left2",3)      # 变脸挺快啊 + quote
N3="TempDragFile_20261118_013021.png"            # B&W B
crop(N3,(340,185,721,300),"z_b_right_korean",3)  # right black bubbles
crop(N3,(20,330,340,420),"z_b_left_wow",3)       # 와! 수줍어 underline
crop(N3,(20,1090,500,1300),"z_b_korean_trans",3) # korean + dashed + chinese
N4="TempDragFile_20261118_012947.png"
crop(N4,(460,160,831,240),"z_a_honey",3)         # Honey bubble
crop(N4,(90,760,831,1030),"z_a_longbubbles",2)   # long bubbles with timestamps
