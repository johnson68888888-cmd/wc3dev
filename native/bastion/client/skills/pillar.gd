# One upheaval, two strikes. The lip of the crater remains in place as the column becomes a sun.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Impact=preload("res://skills/impact.gd")
const Bolt=preload("res://skills/leader.gd")
const UP=Vector3.UP
const FLARE=Impact.SUN
const RAY=Impact.LILAC

static func setup(b)->void:
 b.layer("shaft",b.sheet(54,143),preload("res://skills/shaft.gdshader"),32,1,b.sheet(17,56))
 b.layer("mantle",b.bands(16,121,28),preload("res://skills/mantle.gdshader"),24,2,b.bands(16,42,8))
 b.layer("rainfire",b.parts(1003),preload("res://skills/rainfire.gdshader"),24,4,b.parts(279))
 var sun:=SphereMesh.new()
 sun.radius=1.
 sun.height=2.
 sun.radial_segments=151
 sun.rings=91
 var low:=sun.duplicate()
 low.radial_segments=39
 low.rings=23
 b.layer("star",sun,preload("res://skills/star.gdshader"),16,-3,low)
 b.layer("licks",b.bands(108,32,11),preload("res://skills/licks.gdshader"),16,1)
 b.layer("corona",b.bands(144,81),preload("res://skills/corona.gdshader"),16,2,b.bands(72,21))

static func cast(b,q:Vector3,r:float,t:float)->void:
 var seed:int=b.salt
 var end:float=t-Book.ROWS.pillar.after[0]
 if end<.04:column(b,q,r,t,end,seed)
 if t<0.:return
 var life:float=Book.ROWS.pillar.life-Book.ROWS.pillar.hit
 Impact.ridge(b,q,r*1.05,t,RAY if end<0. else FLARE,life,seed,.453)
 Impact.scorch(b,q,r*1.32,t,RAY,life,seed)
 Impact.contact(b,q,r,t,RAY,1.93,seed,.76,.78)
 if end>-.43 and end<.14:
  var core:=smoothstep(-.43,-.14,end)*(1.-smoothstep(.0,.14,end))
  Impact.glow(b,q+UP*r*.259,r*.982,r*.85,FLARE,core*(1.43+1.21*smoothstep(-.146,.0,end)),.42)
 if end<0.:return
 sunburst(b,q,r,end,seed)

static func column(b,p:Vector3,r:float,t:float,end:float,seed:int)->void:
 var lock:=smoothstep(-.46,-.18,t)
 var bloom:=smoothstep(-.069,.064,t)
 var hold:=1.-smoothstep(-.393,-.168,end)
 var k:=lock*hold*(1.-.349*smoothstep(1.421,1.652,t))
 if k<=.001:return
 var height:=3.41*lerpf(.039,1.,1.-smoothstep(-.341,-.153,end))
 var scale_by:=Basis.from_scale(Vector3(1.,height,1.)*r)
 var power:=k*(.19+.81*bloom)*(.665+.561*exp(-pow((t-1.163)*6.04,2.)))
 b.emit("shaft",p,scale_by,Color(0.,t,seed%431,power))
 b.emit("shaft",p,scale_by,Color(1.,t,seed%431,power))
 Impact.glow(b,p+UP*r*.14,r*1.37,r*.97,RAY,k,.11)
 Impact.glow(b,p+UP*r*.91,r*1.47,r*3.4,RAY,power*.76)
 b.lamp(p,Impact.LIGHT[RAY]*b.tint,r*1.92,k*(1.1+4.93*bloom))
 var streak:=Color(0.,t,seed%233,k)
 b.emit("rainfire",p,scale_by,streak)
 if t<-.063:return
 b.emit("mantle",p,scale_by,Color(0.,t,seed%433,power))
 var n:=2 if b.distant else 5
 for i in n:
  var v:Vector4=b.randoms[(i*34+seed)%b.randoms.size()]
  var d:=Vector3(v.x,0.,v.y)
  var x:=p+d*r*(.18+.39*v.z)
  var top:=p+UP*r*height*.89+d*r*.51
  var charge:=power*(.683+.71*sin(31.7*t+3.63*i))
  if not i:
   x=p
   charge=power
  Bolt.strike(b,top,x,r*(.012 if i==0 else .0054),t,charge*1.67,seed+i*11,.68)
 for i in 5:
  var u:float=t-[.0,.512,1.028,1.441,1.64][i]
  if u<0.:continue
  Impact.spray(b,p,r*.79,r*1.33,u,FLARE if i%2 else RAY,.89,seed+i*43)
  if i<4:Impact.surge(b,p,r*(1.09 if not i else 1.41),r*(.54+.054*i),u,RAY,.53,seed+i*29)
  if i%2:Impact.radial(b,p,r*(.91+.12*i),r*.82,u,RAY,.69,seed+i*37)

static func sunburst(b,p:Vector3,r:float,t:float,seed:int)->void:
 var k:=1.-smoothstep(1.07,2.02,t)
 var enter:=1.-exp(-4.12*t)
 var size:=r*(.407+.492*enter)*(1.+.095*smoothstep(1.,1.71,t))
 var centre:=p+UP*(size*(-.19+.96*enter)-r*.67*(1.-k))
 var scale_by:=Basis(UP,1.48).scaled_local(Vector3.ONE*size)
 if k>.001:
  var fx:=Color(1.,t,seed%733,k)
  b.emit("star",centre,scale_by,fx)
  if not b.distant:
   b.emit("licks",centre,scale_by,fx)
  b.emit("corona",centre,scale_by,fx)
  Impact.glow(b,centre,r*4.51,r*4.61,FLARE,k*(.11+.38*enter))
  Impact.glow(b,centre+UP*.3*r,r*6.09,r*5.2,FLARE,k*.116*smoothstep(.16,.9,t))
  Impact.glow(b,p+UP*r*.17,r*2.84,r*.75,FLARE,k*.46,.17)
  b.lamp(p,Impact.LIGHT[FLARE]*b.tint,r*2.42,k*11.33)
 Impact.contact(b,p,r*1.31,t,FLARE,2.11,seed+17,.874,.219)
 Impact.heave(b,p,r,t,seed+51)
 if not b.distant:Impact.smoke(b,p,r*1.83,r*.96,t-.081,6,1.216,seed+91)
 Impact.surge(b,p,r*1.83,r*.702,t,FLARE,.465,seed)
 Impact.surge(b,p,r*1.29,r*.56,t-.062,FLARE,.492,seed+13)
 Impact.spray(b,p,r*1.53,r*1.24,t-.43,FLARE,1.4,seed+4)
 Impact.spray(b,p,r*1.35,r*1.39,t-.79,FLARE,1.14,seed+32)
 Impact.smoke(b,p+UP*.23*r,1.73*r,.82*r,t-.44,FLARE,1.437,seed+11)
 Impact.smoke(b,p+UP*.78*r,1.41*r,1.32*r,t-.702,4,1.243,seed+63)
