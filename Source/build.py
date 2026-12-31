"""Android release build. Requires an existing RSA key and its matching certificate.
Set SUIPAI_SIGNING_DIR to an external directory containing release.pem and release.crt.
Never put the signing key into the app, source archive, or version control.
"""
import base64,struct,zlib,hashlib,os,io,zipfile
from pathlib import Path
from cryptography import x509
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import padding
here=Path(__file__).resolve().parent
os.chdir(here)
html=Path('phone.html').read_text('utf-8').replace('@@ICON@@',base64.b64encode(Path('../Edge/mark64.png').read_bytes()).decode()).replace('/*LINK*/',Path('../Edge/link.js').read_text('utf-8')).replace('/*PHONE*/',Path('scan.js').read_text('utf-8')+'\n'+Path('phone.js').read_text('utf-8'))
def u(n):return struct.pack('<I',n)
def h(n):return struct.pack('<H',n)
def q(n):return struct.pack('<Q',n)
def words(*a):return b''.join(u(x) for x in a)
def leb(n):return bytes([n]) if n<128 else bytes([(n&127)|128])+leb(n>>7)
def pad(x):return x+b'\0'*(-len(x)%4)
nil=0xffffffff
def manifest():
 ids={'theme':0x01010000,'label':0x01010001,'icon':0x01010002,'name':0x01010003,'exported':0x01010010,'screenOrientation':0x0101001e,'minSdkVersion':0x0101020c,'versionCode':0x0101021b,'versionName':0x0101021c,'targetSdkVersion':0x01010270,'allowBackup':0x01010280,'roundIcon':0x0101052c}
 ns='http://schemas.android.com/apk/res/android'
 ls=list(ids)
 def si(s):
  if s not in ls:ls.append(s)
  return ls.index(s)
 def chunk(t,n,b):return h(t)+h(n)+u(8+len(b))+b
 def node(t,b):return chunk(t,16,words(1,nil)+b)
 def tag(t,opts={},sub=b''):
  attrs=b''
  for a,val in sorted(opts.items(),key=lambda x:ids.get(x[0],0)):
   ty,num=(3,si(val)) if isinstance(val,str) else val
   attrs+=words(si(ns) if a in ids else nil,si(a),num if ty==3 else nil)+h(8)+bytes([0,ty])+u(num)
  return node(0x102,words(nil,si(t))+h(20)+h(20)+h(len(opts))+b'\0'*6+attrs)+sub+node(0x103,words(nil,si(t)))
 hdr=words(si('android'),si(ns))
 entry=tag('intent-filter',{},tag('action',{'name':'android.intent.action.MAIN'})+tag('category',{'name':'android.intent.category.LAUNCHER'}))
 act=tag('activity',{'name':'org.suipai.camera.Main','exported':(18,nil),'screenOrientation':(16,1)},entry)
 # Android Theme.Material.Light.NoActionBar (0x01030241)
 app=tag('application',{'label':'随拍','icon':(1,0x7f010000),'roundIcon':(1,0x7f010000),'theme':(1,0x01030241),'allowBackup':(18,0)},act)
 needs=tag('uses-sdk',{'minSdkVersion':(16,26),'targetSdkVersion':(16,33)})
 for p in ['INTERNET','CAMERA']:needs+=tag('uses-permission',{'name':'android.permission.'+p})
 b=tag('manifest',{'package':'org.suipai.camera','versionCode':(16,10001),'versionName':'1.0.1'},needs+app)
 offsets=b'';pool=b''
 for s in ls:
  data=s.encode('utf-16-le');offsets+=u(len(pool));pool+=h(len(data)//2)+data+h(0)
 sp=chunk(1,28,words(len(ls),0,0,28+len(offsets),0)+offsets+pad(pool))
 return chunk(3,8,sp+chunk(0x180,8,words(*ids.values()))+node(0x100,hdr)+b+node(0x101,hdr))
A='Landroid/app/Activity;';M='Lorg/suipai/camera/Main;';C='Lorg/suipai/camera/Client;'
W='Landroid/webkit/WebView;';WC='Landroid/webkit/WebChromeClient;';WS='Landroid/webkit/WebSettings;'
FP='Landroid/webkit/WebChromeClient$FileChooserParams;';PR='Landroid/webkit/PermissionRequest;'
B='Landroid/os/Bundle;';S='Ljava/lang/String;';VC='Landroid/webkit/ValueCallback;';IT='Landroid/content/Intent;'
URI='Landroid/net/Uri;';EV='Landroid/view/KeyEvent;';CT='Landroid/content/Context;';VIEW='Landroid/view/View;'
TV='Landroid/widget/TextView;';CS='Ljava/lang/CharSequence;';TH='Ljava/lang/Throwable;'
V='V';I='I';Z='Z';O='Ljava/lang/Object;';AS='['+S
field={(M,'photo',URI),(M,'activity',M),(M,'browser',W),(M,'result',VC)}
methods=set();bodies={};extras=set()
def d(owner,name,result,*args):
 m=(owner,name,(result,args));methods.add(m);return m
def body(method,reg,*ops):bodies[method]=(reg,ops)
def inv(op,owner,name,regs,*sig):
 m=d(owner,name,*sig)
 if len(regs)>5:
  assert regs==list(range(regs[0],regs[0]+len(regs)))
  return lambda:[op+6+(len(regs)<<8),ml.index(m),regs[0]]
 return lambda:[op+len(regs)*4096+(regs[4]*256 if len(regs)>4 else 0),ml.index(m),sum(x<<(4*i) for i,x in enumerate(regs[:4]))]
def call(*a):return inv(0x6e,*a)
def sup(*a):return inv(0x6f,*a)
def init(c,*a):return inv(0x70,c,'<init>',*a)
def con(r,n):return [0x13+(r<<8),n&65535]
def st(r,s):
 extras.add(s);return lambda:[0x1a+(r<<8),sl.index(s)]
def new(r,t):return lambda:[0x22+(r<<8),tl.index(t)]
def fld(r,k,read=True):return lambda:[(0x62 if read else 0x69)+r*256, next(i for i,f in enumerate(fl) if f[1]==k)]
def obj(r):return [0x0c+r*256]
def array(dst,src):return lambda:[0x1024,tl.index(AS),src,0x0c+dst*256]
ret=[0x0e]
body(d(M,'<init>',V),1,init(A,[0],V),ret)
body(d(C,'<init>',V),1,init(WC,[0],V),ret)
# onCreate: registers 8 and 9 are this and Bundle, respectively.
body(d(M,'onCreate',V,B),10,
 sup(A,'onCreate',[8,9],V,B),st(7,'随拍 · A1 相机权限初始化失败   '), 'START_TRY',fld(8,'activity',False),
 st(1,'android.permission.CAMERA'),array(2,1),con(3,1),call(A,'requestPermissions',[8,2,3],V,AS,I),
 st(7,'随拍 · A2 系统 WebView 初始化失败   '),new(0,W),init(W,[0,8],V,CT),fld(0,'browser',False),
 st(7,'随拍 · A3 页面设置失败   '),call(W,'getSettings',[0],WS),obj(1),con(2,1),con(3,0),
 call(WS,'setJavaScriptEnabled',[1,2],V,Z),call(WS,'setDomStorageEnabled',[1,2],V,Z),
 call(WS,'setAllowFileAccess',[1,3],V,Z),call(WS,'setMediaPlaybackRequiresUserGesture',[1,3],V,Z),
 new(4,C),init(C,[4],V),call(W,'setWebChromeClient',[0,4],V,WC),
 call(A,'setContentView',[8,0],V,VIEW),call(VIEW,'setKeepScreenOn',[0,2],V,Z),
 st(7,'随拍 · A4 相机页面加载失败   '),st(1,'https://suipai.invalid/'),st(2,html),st(3,'text/html'),st(4,'UTF-8'),con(5,0),
 call(W,'loadDataWithBaseURL',[0,1,2,3,4,5],V,S,S,S,S,S),ret,
 'CATCH', [0x060d],call(TH,'toString',[6],S),obj(1),call(S,'concat',[7,1],S,S),obj(1),
 new(0,TV),init(TV,[0,8],V,CT),con(2,48),call(VIEW,'setPadding',[0,2,2,2,2],V,I,I,I,I),
 call(TV,'setText',[0,1],V,CS),call(A,'setContentView',[8,0],V,VIEW),ret)
# WebView camera permission restricted to the packaged, local HTTPS origin.
body(d(C,'onPermissionRequest',V,PR),6,call(PR,'getOrigin',[5],URI),obj(0),
 call(URI,'getHost',[0],S),obj(0),st(1,'suipai.invalid'),call(S,'equals',[1,0],Z,O),[0x000a],
 [0x0038,12],st(1,'android.webkit.resource.VIDEO_CAPTURE'),array(2,1),call(PR,'grant',[5,2],V,AS),ret,
 call(PR,'deny',[5],V),ret)
CR='Landroid/content/ContentResolver;';CV='Landroid/content/ContentValues;';PAR='Landroid/os/Parcelable;'
CL='Landroid/content/ClipData;';CI='Landroid/content/ClipData$Item;';UA='['+URI
# Only the new, unconfirmed camera output URI may be discarded.
body(d(M,'discardOutput',V),5,'START_TRY',fld(0,'photo'),(0x38,'done'),con(1,0),fld(1,'photo',False),
 call(CT,'getContentResolver',[4],CR),obj(2),call(CR,'delete',[2,0,1,1],I,URI,S,AS),'done',ret,'CATCH',[0x030d],ret)
# v8 client, v9 webview, v10 callback, v11 params.
body(d(C,'onShowFileChooser',Z,W,VC,FP),12,
 fld(1,'activity'),fld(10,'result',False),'START_TRY',
 call(FP,'isCaptureEnabled',[11],Z),[0x020a],(0x238,'pick'),
 new(2,CV),init(CV,[2],V),st(3,'mime_type'),st(4,'image/jpeg'),call(CV,'put',[2,3,4],V,S,S),
 call(CT,'getContentResolver',[1],CR),obj(3),st(4,'content://media/external/images/media'),
 inv(0x71,URI,'parse',[4],URI,S),obj(4),call(CR,'insert',[3,4,2],URI,URI,CV),obj(5),(0x538,'pick'),
 fld(5,'photo',False),new(0,IT),st(2,'android.media.action.IMAGE_CAPTURE'),init(IT,[0,2],V,S),
 st(2,'output'),call(IT,'putExtra',[0,2,5],IT,S,PAR),con(2,3),call(IT,'addFlags',[0,2],IT,I),(0x29,'launch'),
 'pick',call(FP,'createIntent',[11],IT),obj(0),st(2,'android.intent.extra.ALLOW_MULTIPLE'),
 call(FP,'getMode',[11],I),[0x030a],con(4,1),(0x4333,'launch'),call(IT,'putExtra',[0,2,4],IT,S,Z),
 'launch',con(2,2),call(A,'startActivityForResult',[1,0,2],V,IT,I),con(0,1),[0xf],
 'CATCH',[0x070d],call(M,'discardOutput',[1],V),con(2,0),fld(2,'result',False),inv(0x72,VC,'onReceiveValue',[10,2],V,O),
 fld(0,'browser'),st(3,'window.pickerError && window.pickerError()'),call(W,'evaluateJavascript',[0,3,2],V,S,VC),con(0,1),[0xf])
# Android may send a null intent on successful capture, and ClipData for multi-selection.
body(d(M,'onActivityResult',V,I,I,IT),12,sup(A,'onActivityResult',[8,9,10,11],V,I,I,IT),
 con(1,2),(0x1933,'done'),fld(0,'result'),(0x38,'done'),
 'START_TRY',con(1,-1),(0x1a33,'cancel'),fld(2,'photo'),(0x238,'choose'),
 lambda:[0x1024,tl.index(UA),2,0x010c],(0x29,'deliver'),
 'choose',(0xb38,'cancel'),call(IT,'getClipData',[11],CL),obj(2),(0x238,'one'),
 call(CL,'getItemCount',[2],I),[0x030a],(0x338,'one'),lambda:[0x3123,tl.index(UA)],con(4,0),
 'loop',(0x3435,'deliver'),call(CL,'getItemAt',[2,4],CI,I),obj(5),call(CI,'getUri',[5],URI),obj(5),(0x538,'cancel'),
 [0x54d,0x401],[0x4d8,0x104],(0x29,'loop'),
 'one',inv(0x71,FP,'parseResult',[10,11],UA,I,IT),obj(1),(0x29,'deliver'),
 'CATCH',[0x060d],'cancel',call(M,'discardOutput',[8],V),con(1,0),
 'deliver',con(2,0),fld(2,'photo',False),fld(2,'result',False),inv(0x72,VC,'onReceiveValue',[0,1],V,O),'done',ret)
body(d(M,'onKeyDown',Z,I,EV),7,con(0,25),[0x0533,14],fld(0,'browser'),st(1,'window.shoot && window.shoot()'),con(2,0),call(W,'evaluateJavascript',[0,1,2],V,S,VC),con(0,1),[0xf],sup(A,'onKeyDown',[4,5,6],Z,I,EV),[0x0a,0xf])
# Release static references on activity termination.
body(d(M,'onDestroy',V),3,con(0,0),fld(0,'photo',False),fld(0,'result',False),fld(0,'activity',False),fld(0,'browser',False),sup(A,'onDestroy',[2],V),ret)
def short(p):return ''.join('L' if s[0] in '[L' else s for s in [p[0],*p[1]])
tl=sorted({x for o,n,(r,args) in methods for x in [o,r,*args]}|{v for _,_,v in field})
ps=sorted({p for _,_,p in methods})
sl=sorted(extras|set(tl)|{n for _,n,_ in methods|field}|{short(p) for p in ps})
pl=sorted({args for r,args in ps if args})
ml=sorted(methods);fl=sorted(field)
def build():
 a=112;b=a+4*len(sl);c=b+4*len(tl);d=c+12*len(ps);e=d+8*len(fl);f=e+8*len(ml);g=f+64
 data=bytearray();maps=[(0,1,0),(1,len(sl),a),(2,len(tl),b),(3,len(ps),c),(4,len(fl),d),(5,len(ml),e),(6,2,f)]
 def loc():return g+len(data)
 def align():data.extend(b'\0'*(-loc()%4))
 def add(s):pos=loc();data.extend(s);return pos
 maps.append((0x2002,len(sl),loc()))
 def mutf(s):
  raw=s.encode('utf-16le');v=bytes()
  if all(0<ord(ch)<65536 for ch in s):v=s.encode('utf-8')
  else:
   for j in range(0,len(raw),2):
    ch=int.from_bytes(raw[j:j+2],'little');v+=chr(ch).encode('utf-8','surrogatepass') if ch else b'\xc0\x80'
  return leb(len(raw)//2)+v+b'\0'
 stids=b''.join(u(add(mutf(s))) for s in sl)
 tyids=words(*(sl.index(t) for t in tl))
 align();maps.append((0x1001,len(pl),loc()))
 pofs={lst:add(pad(u(len(lst))+b''.join(h(tl.index(t)) for t in lst))) for lst in pl}
 pro=b''.join(words(sl.index(short(p)),tl.index(p[0]),pofs.get(p[1],0)) for p in ps)
 fields=b''.join(h(tl.index(o))+h(tl.index(t))+u(sl.index(n)) for o,n,t in fl)
 mids=b''.join(h(tl.index(o))+h(ps.index(p))+u(sl.index(n)) for o,n,p in ml)
 align();maps.append((0x2001,len(bodies),loc()));cofs={}
 for m,(reg,ops) in bodies.items():
  align();ins=[];out=0;start=handler=None
  labels={};patches=[]
  for op in ops:
   if op=='START_TRY':start=len(ins);continue
   if op=='CATCH':handler=len(ins);continue
   if isinstance(op,str):labels[op]=len(ins);continue
   if isinstance(op,tuple):
    patches.append((len(ins),op[1]));ins.extend([op[0],0]);continue
   chunk=op() if callable(op) else op
   opcode=chunk[0]&255
   if 0x6e<=opcode<=0x72:out=max(out,chunk[0]>>12)
   elif 0x74<=opcode<=0x78:out=max(out,chunk[0]>>8)
   ins.extend(chunk)
  for at,label in patches:
   offset=labels[label]-at
   assert -32768<=offset<32768 and offset
   ins[at+1]=offset&65535
  assert out<=max(5,reg)
  code=h(reg)+h(1+len(m[2][1]))+h(out)+h(int(handler is not None))+words(0,len(ins))+b''.join(h(x) for x in ins)
  if handler is not None:
   assert 0<=start<handler<len(ins)
   code=pad(code)+u(start)+h(handler-start)+h(1)+leb(1)+leb(0)+leb(handler)
  cofs[m]=add(code)
 maps.append((0x2000,2,loc()));classes=b''
 for owner,parent in [(C,WC),(M,A)]:
  fs=[fl.index(x) for x in fl if x[0]==owner]
  direct=[m for m in ml if m[0]==owner and m[1]=='<init>' and m in bodies]
  virt=[m for m in ml if m[0]==owner and m[1]!='<init>' and m in bodies]
  xx=leb(len(fs))+leb(0)+leb(len(direct))+leb(len(virt));last=0
  for j in fs:xx+=leb(j-last)+leb(9);last=j
  for group in [direct,virt]:
   last=0
   for m in group:
    ix=ml.index(m);xx+=leb(ix-last)+leb(65537 if m[1]=='<init>' else 1)+leb(cofs[m]);last=ix
  classes+=words(tl.index(owner),1,tl.index(parent),0,nil,0,add(xx),0)
 align();mp=loc();maps.append((0x1000,1,mp));add(u(len(maps))+b''.join(words(*entry) for entry in maps))
 chunk=words(loc(),112,0x12345678,0,0,mp,len(sl),a,len(tl),b,len(ps),c,len(fl),d,len(ml),e,2,f,len(data),g)+stids+tyids+pro+fields+mids+classes+data
 chunk=hashlib.sha1(chunk).digest()+chunk
 return b'dex\n035\0'+u(zlib.adler32(chunk))+chunk
def lp(b):return u(len(b))+b
def digest(sections):
 chunks=[]
 for section in sections:
  for i in range(0,len(section),1048576):chunks.append(hashlib.sha256(b'\xa5'+lp(section[i:i+1048576])).digest())
 return hashlib.sha256(b'\x5a'+u(len(chunks))+b''.join(chunks)).digest()
# One launcher icon, indexed by density, in a standard Android resource table.
PACKAGE='org.suipai.camera'
DENSITIES=[('mdpi',160),('hdpi',240),('xhdpi',320),('xxhdpi',480),('xxxhdpi',640)]
ICONS=['res/mipmap-'+tag+'/ic_launcher.png' for tag,_ in DENSITIES]
def resource_chunk(t,header,body):
 assert (len(header)+len(body))%4==0
 return h(t)+h(8+len(header))+u(8+len(header)+len(body))+header+body
def strings(values):
 data=b'';offsets=b''
 for value in values:
  text=value.encode('utf-16-le')
  offsets+=u(len(data));data+=h(len(text)//2)+text+h(0)
 return resource_chunk(1,words(len(values),0,0,28+len(offsets),0),offsets+pad(data))
def resources():
 names=strings(['mipmap']);keys=strings(['ic_launcher'])
 spec=resource_chunk(0x202,words(1,1),u(0x100)) # CONFIG_DENSITY
 types=b''
 for i,(_,dpi) in enumerate(DENSITIES):
  config=(u(64)+bytes(10)+h(dpi)).ljust(64,b'\0')
  header=words(1,1,20+len(config)+4)+config
  entry=h(8)+h(0)+u(0)+h(8)+bytes([0,3])+u(i)
  types+=resource_chunk(0x201,header,u(0)+entry)
 title=PACKAGE.encode('utf-16-le').ljust(256,b'\0')
 header=u(127)+title+words(288,1,288+len(names),1,0)
 package=resource_chunk(0x200,header,names+keys+spec+types)
 return resource_chunk(2,u(1),strings(ICONS)+package)
def aligned(z,path,data):
 obj=zipfile.ZipInfo(path,date_time=(2026,12,31,0,0,0))
 # A well-formed padding extra field keeps stored data word-aligned.
 n=(-(z.fp.tell()+30+len(path)))%4
 if n:obj.extra=h(0xcafe)+h(n)+bytes(n)
 z.writestr(obj,data,compress_type=zipfile.ZIP_STORED)
def apk():
 tmp=io.BytesIO()
 with zipfile.ZipFile(tmp,'w',zipfile.ZIP_DEFLATED) as z:
  aligned(z,'resources.arsc',resources())
  z.writestr('AndroidManifest.xml',manifest());z.writestr('classes.dex',build())
  for path in ICONS:aligned(z,path,Path(path).read_bytes())
 data=tmp.getvalue();cd=int.from_bytes(data[-6:-2],'little')
 directory=Path(os.environ['SUIPAI_SIGNING_DIR']).resolve()
 key=serialization.load_pem_private_key((directory/'release.pem').read_bytes(),None)
 cert=x509.load_pem_x509_certificate((directory/'release.crt').read_bytes())
 if cert.public_key().public_numbers()!=key.public_key().public_numbers():raise ValueError('Signing identity mismatch')
 alg=u(0x0103)
 signed=lp(lp(alg+lp(digest((data[:cd],data[cd:-22],data[-22:])))))+lp(lp(cert.public_bytes(serialization.Encoding.DER)))+lp(b'')
 sig=key.sign(signed,padding.PKCS1v15(),hashes.SHA256())
 pub=key.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)
 signer=lp(signed)+lp(lp(alg+lp(sig)))+lp(pub)
 value=u(0x7109871a)+lp(lp(signer))
 size=q(len(value)+32);block=size+q(len(value))+value+size+b'APK Sig Block 42'
 return data[:cd]+block+data[cd:-6]+u(cd+len(block))+data[-2:]
if __name__=='__main__':Path('../Suipai-1.0.1.apk').write_bytes(apk())
