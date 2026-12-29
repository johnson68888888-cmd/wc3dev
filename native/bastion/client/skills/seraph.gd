# Feather fans open from the spine. Each descending sunbeam reaches a different chest on its own beat.
extends "res://skills/sequence.gd"
const SUN=Color("#ffdd94")
const AMBER=Color(2.43,1.05,.27)

static func setup(b)->void:
 vapour(b)
 b.layer("remiges",b.bands(334,24,7),preload("res://skills/remiges.gdshader"),24,0,b.bands(144,12,4))
 plumage(b,true)

static func plumage(b,sun:bool)->void:
 if not b.lists.has("moult"):
  b.layer("moult",b.bands(107,13,4),preload("res://skills/moult.gdshader"),32,0,b.bands(43,7,3))
 if not sun or b.lists.has("sunbeam"):return
 b.layer("sunbeam",b.bands(23,24,2),preload("res://skills/sunbeam.gdshader"),94,1,b.bands(11,12,2))
 surface(b,"sunpool",preload("res://skills/sunpool.gdshader"),97)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.seraph
 var end:float=t-row.after[2]
 var frame:=passage(p,q)
 var here:=tip if tip.is_finite() else p+UP*(1.414+climb(t))-frame.z*.13
 var hand:=palm(grip,p+UP*climb(t),q)
 var start:=smoothstep(-1.09,-.076,t)
 var fold:=smoothstep(.09,1.52,end)
 var life:=start*(1.-fold)
 var strength:=.0
 for i in count(points):
  var age:float=t-row.after[i]
  strength=maxf(strength,exp(-absf(age)*6.37))
 var light:=p+UP*r*1.76-frame.z*r*.69
 if life>.001:
  b.emit("remiges",here,frame.scaled_local(Vector3.ONE*r),Color(t,life,strength,fold))
  b.lamp(p,SUN*b.tint,r*1.763,life*(2.18+strength*.92))
  Glow.shine(b,here-frame.z*.23,r*1.071,life*(.91+strength*.46),IVORY)
  Glow.shine(b,hand,r*.317,life*(.61+strength),IVORY)
  beam(b,light,here,r*.87,t,1.,life*.511,0)
 var mist:=smoothstep(-1.19,-.61,t)*(1.-smoothstep(.13,1.97,end))
 if mist>.001:
  cloud(b,light,r*1.56,t,Color(.91,.716,.42),mist*.92,.51+.21*strength)
  Glow.shine(b,light,r*2.7,mist*2.17,IVORY)
 if t<-.59:return
 b.emit("moult",p,frame.scaled_local(Vector3.ONE*r),Color(t,end,b.salt%227,row.life-row.hit))
 Glow.fireflies(b,p,r*1.11,r*1.08,t+.57,row.life-.78,IVORY,2,b.salt)
 for j in count(points):
  bless(b,light,receiver(points,q,j),r,t-row.after[j],j)

static func beam(b,src:Vector3,to:Vector3,r:float,t:float,u:float,k:float,j:int)->void:
 var line:=to-src
 if k>.001 and line.length_squared()>.0001:
  b.emit("sunbeam",src,Motion.along(line,r),Color(t,u,b.salt%181+23*j,k))

static func bless(b,source:Vector3,point:Vector3,r:float,age:float,j:int,detail:=true)->void:
 if age<-.462 or age>1.92:return
 var glow:=smoothstep(-.47,-.113,age)*(1.-smoothstep(.07,1.06,age))
 var strength:=exp(-absf(age)*6.24)
 var u:=smoothstep(-.443,.0,age)
 var src:=source.lerp(point,.083)+UP*.143*r
 if j==1:src+=(point-source).cross(UP).normalized()*r*.52
 beam(b,src,point,.29*r,age,u,glow*(.61+strength*.77),j+1)
 Glow.shine(b,src.lerp(point,u),r*(.363+.23*u),glow*(.264+1.08*strength),AMBER,1.31)
 if age<.0:return
 var foot:Vector3=b.on_ground(point)
 var radius:=r*.296
 b.emit("sunpool",foot,Basis.from_scale(Vector3(radius,1.,radius)),Color(age,glow,(b.salt+j)%199,strength))
 if not detail:return
 b.lamp(foot,SUN*b.tint,r*.633,(.749+4.81*strength)*glow)
 Glow.fireflies(b,foot,radius,r*.71,age,1.87,IVORY,0,b.salt+j*37)
 Glow.shine(b,foot+UP*.17,r*.33,.84*glow,AMBER,2.13)
