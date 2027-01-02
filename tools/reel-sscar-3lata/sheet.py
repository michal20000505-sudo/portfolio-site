import sys
from PIL import Image,ImageDraw
out,ts=sys.argv[1],sys.argv[2:]; c=int(min(9,len(ts))); r=(len(ts)+c-1)//c; W=Image.new('RGB',(c*220,r*392)); d=ImageDraw.Draw(W)
for k,t in enumerate(ts): W.paste(Image.open(f'stills/t{t}.png').convert('RGB').resize((217,386),Image.LANCZOS),((k%c)*220,(k//c)*392)); d.text(((k%c)*220+6,(k//c)*392+6),t,fill=(255,255,0))
W.save(out,quality=90)
