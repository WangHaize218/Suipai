"""Inspect the compiled package without importing the build code."""
from pathlib import Path
import struct,sys,zipfile,json,subprocess
from io import BytesIO
root=Path(__file__).resolve().parents[1]
apk=Path(sys.argv[1]) if len(sys.argv)>1 else root/'Suipai-1.0.1.apk'
def u(b,n):return struct.unpack_from('<I',b,n)[0]
def h(b,n):return struct.unpack_from('<H',b,n)[0]
def children(b):
 pos=h(b,2)
 while pos<len(b):
  size=u(b,pos+4);assert size>=8 and size%4==0 and size>=h(b,pos+2)
  yield b[pos:pos+size]
  pos+=size
 assert pos==len(b)
def strings(b):
 assert h(b,0)==1 and u(b,16)==0
 for i in range(u(b,8)):
  p=u(b,20)+u(b,h(b,2)+4*i)
  yield b[p+2:p+2+2*h(b,p)].decode('utf-16-le')
raw=apk.read_bytes()
z=zipfile.ZipFile(BytesIO(raw))
m=list(children(z.read('AndroidManifest.xml')))
tokens=list(strings(m[0]))
ids=m[1]
def tag(name):
 node=next(c for c in m if h(c,0)==0x102 and tokens[u(c,20)]==name)
 out={}
 for a in range(16+h(node,24),16+h(node,24)+h(node,28)*20,20):
  nameid=u(node,a+4);kind=node[a+15];data=u(node,a+16)
  out[tokens[nameid]]=(u(ids,8+4*nameid) if 8+4*nameid<len(ids) else 0,kind,tokens[data] if kind==3 else data)
 return out
app=tag('application')
assert app['label']==(0x01010001,3,'随拍')
assert app['icon']==(0x01010002,1,0x7f010000)
assert app['roundIcon']==(0x0101052c,1,0x7f010000)
assert tag('manifest')['versionName'][2]=='1.0.1'
assert tag('manifest')['versionCode'][2]==10001
assert tag('manifest')['package'][2]=='org.suipai.camera'
assert 'debuggable' not in app and 'testOnly' not in app
for entry in z.infolist():
 if entry.compress_type==0:
  off=entry.header_offset
  assert (off+30+h(raw,off+26)+h(raw,off+28))%4==0
assert z.getinfo('resources.arsc').compress_type==0
table=z.read('resources.arsc')
pool,pkg=children(table)
assert h(pkg,0)==512 and u(pkg,8)==127
assert pkg[12:268].decode('utf-16le').strip(chr(0))=='org.suipai.camera'
paths=list(strings(pool))
names,keys,spec,*types=children(pkg)
assert list(strings(names))==['mipmap'] and list(strings(keys))==['ic_launcher']
assert u(pkg,268)==288 and u(pkg,276)==288+len(names)
assert h(spec,0)==0x202 and spec[8]==1 and u(spec,12)==1
densities=[]
for t in types:
 assert h(t,0)==0x201 and t[8]==1 and u(t,12)==1
 dpi=h(t,34);densities.append(dpi)
 pos=u(t,16)+u(t,h(t,2));assert h(t,pos)==8 and u(t,pos+4)==0 and t[pos+11]==3
 path=paths[u(t,pos+12)]
 img=z.read(path)
 w,height=struct.unpack_from('>II',img,16)
 assert w==height==dpi*48//160 and img[25]==6
 assert img==(root/'Source'/path).read_bytes()
 print('icon',dpi,path,w,height)
assert densities==[160,240,320,480,640]
print('PASS: compiled name, release mode, icon and roundIcon, aligned ARSC, densities, embedded PNGs')
