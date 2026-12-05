from PIL import Image
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
OUT = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops"
def crop(name, box, tag, scale=2):
    im = Image.open(os.path.join(SRC, name)).convert("RGB")
    c = im.crop(box)
    c = c.resize((c.width*scale, c.height*scale), Image.LANCZOS)
    c.save(os.path.join(OUT, f"{tag}.png"))
N="TempDragFile_20261118_013223.png"
crop(N,(370,255,831,470),"c_blue_rightbig",2)   # 我胖了你就... + 已读
crop(N,(80,1090,831,1260),"c_blue_quotezone",2) # 搞得好像... quote + 6
crop(N,(60,160,400,330),"c_blue_leftbubbles",2) # 等着胖死你 left bubbles
crop(N,(610,860,831,990),"c_blue_qmark",3)      # ? bubble
N2="TempDragFile_20261118_013217.png"
crop(N2,(400,570,831,710),"c_lblue_right",2)
crop(N2,(90,190,420,320),"c_lblue_left_quote",2)
crop(N2,(560,30,831,140),"c_lblue_topright",2)
crop(N2,(0,1520,831,1679),"c_lblue_bottombar",2)
N3="TempDragFile_20261118_013021.png"
crop(N3,(330,175,721,310),"b_bw_right",2)
crop(N3,(0,1060,721,1330),"b_bw_korean_trans",2)
crop(N3,(0,1470,721,1526),"b_bw_bottombar",2)
crop(N3,(0,20,721,110),"b_bw_topbar",2)
crop(N3,(60,560,500,660),"b_bw_quoteline",2)
N4="TempDragFile_20261118_012947.png"
crop(N4,(330,140,831,440),"a_white_right",2)
crop(N4,(0,0,831,130),"a_white_topbar",2)
crop(N4,(0,1470,831,1679),"a_white_bottombar",2)
crop(N4,(60,440,560,760),"a_white_leftlong",2)
N5="TempDragFile_20261118_012952.png"
crop(N5,(330,140,831,440),"a_dark_right",2)
crop(N5,(0,1470,831,1679),"a_dark_bottombar",2)
