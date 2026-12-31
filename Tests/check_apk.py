"""Independent parsing of the APK v2 signing block and DEX section boundaries. Not an Android VM."""
import sys,struct,hashlib,zlib,io,zipfile
from pathlib import Path
from cryptography import x509
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import padding
data=Path(sys.argv[1] if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'Suipai-1.0.1.apk').read_bytes()
def U(b,i=0):return struct.unpack_from('<I',b,i)[0]
def Q(b,i=0):return struct.unpack_from('<Q',b,i)[0]
def get(b):
 n=U(b);assert len(b)>=4+n
 return b[4:4+n],b[4+n:]
def one(b):
 a,c=get(b);assert not c;return a
cd=U(data,len(data)-6);size=Q(data,cd-24);start=cd-size-8
assert data[cd-16:cd]==b'APK Sig Block 42' and size==Q(data,start)
assert Q(data,start+8)==size-32 and U(data,start+16)==0x7109871a
signer=one(one(data[start+20:cd-24]))
signed,rest=get(signer);sigs,rest=get(rest);pub=one(rest)
dig,rest=get(signed);certs,rest=get(rest)
assert one(rest)==b''
cert=x509.load_der_x509_certificate(one(certs))
assert pub==cert.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)
assert U(one(dig))==U(one(sigs))==0x103
cert.public_key().verify(one(one(sigs)[4:]),signed,padding.PKCS1v15(),hashes.SHA256())
def hu(n):return struct.pack('<I',n)
chunks=[]
for block in (data[:start],data[cd:-22],data[-22:-6]+hu(start)+data[-2:]):
 for k in range(0,len(block),2**20):
  piece=block[k:k+2**20];chunks.append(hashlib.sha256(b'\xa5'+hu(len(piece))+piece).digest())
assert hashlib.sha256(b'\x5a'+hu(len(chunks))+b''.join(chunks)).digest()==one(one(dig)[4:])
with zipfile.ZipFile(io.BytesIO(data)) as archive:
 assert archive.testzip() is None
 dex=archive.read('classes.dex');axml=archive.read('AndroidManifest.xml')
assert U(axml,4)==len(axml);p=8;stack=[]
while p<len(axml):
 kind=struct.unpack_from('<H',axml,p)[0]
 if kind==0x102:stack.append(U(axml,p+20))
 if kind==0x103:assert stack.pop()==U(axml,p+20)
 assert U(axml,p+4)>0;p+=U(axml,p+4)
assert not stack and p==len(axml)
assert dex[:8]==b'dex\n035\0' and U(dex,32)==len(dex)
assert U(dex,8)==zlib.adler32(dex[12:]) and dex[12:32]==hashlib.sha1(dex[32:]).digest()
off=U(dex,52)
maps=[struct.unpack_from('<III',dex,off+4+12*i) for i in range(U(dex,off))]
assert [x[2] for x in maps]==sorted(x[2] for x in maps)
def readleb(p):
 n=k=0
 while True:
  v=dex[p];p+=1;n|=(v&127)<<k;k+=7
  if v<128:return n,p
  assert k<35
def string(i):
 a=U(dex,U(dex,60)+4*i)
 size,b=readleb(a)
 return dex[b:dex.index(0,b)].decode()
def half(a):return struct.unpack_from('<H',dex,a)[0]
def typ(i):return string(U(dex,U(dex,68)+4*i))
def args(i):
 a=U(dex,76)+i*12;q=U(dex,a+8)
 return tuple(typ(half(q+4+2*j)) for j in range(U(dex,q))) if q else ()
def method(i):
 a=U(dex,92)+i*8
 return typ(half(a)),string(U(dex,a+4)),args(half(a+2))
def sorted_unique(seq):assert list(seq)==sorted(set(seq))
sorted_unique([string(i) for i in range(U(dex,56))])
sorted_unique([typ(i) for i in range(U(dex,64))])
for t in [typ(i) for i in range(U(dex,64))]:
 assert '.' not in t and ' ' not in t
assert 'Lorg/suipai/camera/Main;' in [typ(i) for i in range(U(dex,64))]
assert 'org.suipai.camera.Main'.encode('utf-16le') in axml
sorted_unique([(U(dex,U(dex,76)+i*12+4),args(i)) for i in range(U(dex,72))])
for pos in [80,88]:
 ids=[U(dex,pos+4)+i*8 for i in range(U(dex,pos))]
 sorted_unique([(half(a),U(dex,a+4),half(a+2)) for a in ids])
mcode={}
for i in range(U(dex,96)):
 at=U(dex,100)+i*32;cl=typ(U(dex,at));x=U(dex,at+24)
 nf,x=readleb(x);ni,x=readleb(x);nd,x=readleb(x);nv,x=readleb(x)
 for _ in range(nf+ni):
  _,x=readleb(x);_,x=readleb(x)
 for nmethods in (nd,nv):
  mid=0
  for _ in range(nmethods):
   dif,x=readleb(x);mid+=dif;access,x=readleb(x);addr,x=readleb(x)
   assert cl==method(mid)[0] and addr%4==0
   mcode[addr]=mid
errors=[]
_,n,p=next(a for a in maps if a[0]==0x2001)
for i in range(n):
 p=(p+3)//4*4
 reg,ins,outs,tries,dbg,nwords=struct.unpack_from('<HHHHII',dex,p)
 who,name,params=method(mcode[p]);print(who,name,reg,ins,outs)
 assert 0<ins<=reg and ins==len(params)+1
 if outs>5 and outs>reg:errors.append((who,name,'outs_size > registers_size'))
 actual=0
 seq=struct.unpack_from('<'+'H'*nwords,dex,p+16)
 p+=16+nwords*2
 targets=[];boots=[];j=0
 while j<nwords:
  boots.append(j);op=seq[j]&255
  if op in [0x38,0x33,0x29,0x35]:targets.append(j+struct.unpack("<h",struct.pack("<H",seq[j+1]))[0])
  if op in [0x24,0x6e,0x6f,0x70,0x71,0x72,0x74]:
   if op==0x74:argc=seq[j]>>8;regs=list(range(seq[j+2],seq[j+2]+argc))
   else:
    argc=seq[j]>>12;regs=([(seq[j+2]>>(i*4))&15 for i in range(4)]+[(seq[j]>>8)&15])[:argc]
   assert all(r<reg for r in regs)
   if op!=0x24:
    actual=max(actual,argc)
    assert len(method(seq[j+1])[2])+(op!=0x71)==argc
  elif op in (0x33,0x23,0x35):assert (seq[j]>>12)<reg and ((seq[j]>>8)&15)<reg
  elif op in (0x4d,0xd8):assert seq[j]>>8<reg and seq[j+1]&255<reg and (op==0xd8 or seq[j+1]>>8<reg)
  elif op not in (0x0e,0x29):assert (seq[j]>>8)<reg
  if op in [0x0a,0x0c,0x0d,0x0e,0x0f]:j+=1
  elif op in [0x13,0x1a,0x22,0x33,0x38,0x23,0x35,0x29,0x4d,0xd8,0x62,0x69]:j+=2
  elif op in [0x24,0x6e,0x6f,0x70,0x71,0x72,0x74]:j+=3
  else:raise AssertionError(hex(op))
 assert j==nwords and all(t in boots for t in targets)
 if actual!=outs: errors.append((name,'nonminimal outs',actual,outs))
 if tries:
  assert tries==1
  p=(p+3)//4*4
  begin,count,hoff=struct.unpack_from('<IHH',dex,p);p+=8
  assert begin in boots and begin+count in boots and hoff==1
  nhandlers,p=readleb(p);ntyped,p=readleb(p);catch,p=readleb(p)
  assert nhandlers==1 and ntyped==0 and catch in boots and catch==begin+count and seq[catch]&255==0xd
assert not errors,errors
assert p==next(a[2] for a in maps if a[0]==0x2000)
print('PASS: APK v2 signature, package digest, manifest structure, DEX checksum and branch targets in',n,'methods')
print('SHA256',hashlib.sha256(data).hexdigest())
