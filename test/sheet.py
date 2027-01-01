import sys
from PIL import Image
fs=sys.argv[2:];im=[Image.open(f) for f in fs];w,h=im[0].size;c=2
o=Image.new('RGB',(w*c,h*((len(im)+1)//c)))
for i,m in enumerate(im):o.paste(m,((i%c)*w,(i//c)*h))
o.save(sys.argv[1])
