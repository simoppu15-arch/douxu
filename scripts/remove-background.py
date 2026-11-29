import os, sys
from pathlib import Path
root=Path(os.environ['DOUXU_ROOT'])
os.environ['U2NET_HOME']=str(root/'runtime'/'models')
os.environ['NUMBA_CACHE_DIR']=str(root/'.cache'/'numba')
os.environ['XDG_CACHE_HOME']=str(root/'.cache')
os.environ.setdefault('OMP_NUM_THREADS','4')
model=root/'runtime'/'models'/'models'/'birefnet-general-lite'/'birefnet-general-lite.onnx'
if not model.is_file():
    sys.stderr.write('缺少BiRefNet General Lite模型，请运行 npm run setup:background。')
    sys.exit(1)
import io
from PIL import Image, ImageChops
from rembg import remove, new_session
source=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGBA')
result=remove(source,session=new_session('birefnet-general-lite',providers=['CPUExecutionProvider']))
result.putalpha(ImageChops.multiply(result.getchannel('A'),source.getchannel('A')))
if result.getchannel('A').getbbox() is None:
    raise RuntimeError('未识别到主体；原图已保留，请先裁剪再试')
out=io.BytesIO();result.save(out,'PNG');sys.stdout.buffer.write(out.getvalue())
