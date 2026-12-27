# Persistent rig-local warnings and contact masks for neutral or contracted world bosses.
extends "res://wild/rigs.gd"
const SCAR=preload("res://wild/scar.gdshader")
const SAP=preload("res://wild/sap.gdshader")
const DROPS=preload("res://wild/beads.gdshader")
const BLOOD=Color("#f12e46")
const NAMES=["rift","bolides","volcano","tide","bloom","rush"]
var wild:Dictionary

func prepare_wild()->void:
 if not wild.is_empty():return
 wild=world.rules.wild
 attach_wild()
 var sheet:=PlaneMesh.new()
 sheet.subdivide_width=28
 sheet.subdivide_depth=40
 group("scar",sheet,SCAR,32)
 group("beads",parts(36),DROPS,88)
 for piece in ["arch","spire","creeper","crown"]:
  var key:String="stag-thorn-"+piece
  group(key,world.mesh_for(key),SAP,256 if piece=="spire" else 96,3)

func wild_aura(state:Dictionary,back:float)->void:
 if state.ancients.is_empty():return
 prepare_wild()
 var t:float=(state.step-back)*.05
 for a in state.ancients:
  var p:=ground(a.p)
  if world.focus.distance_squared_to(Vector2(p.x,p.z))>pow(world.zoom*1.23+21.,2.):continue
  var sockets:=body_points(a,back)
  if a.kind=="core:caldera":
   vent_wake(a,sockets,t)
   veil(p,1.66,5.,6,t,t+200.,a.id,true)
   if a.active:veil(p,wild.heat.radius*.87,1.04,2,t,t+200.,a.id,true)
  else:
   horn_wake(a,sockets,t)
   if a.active:emit("beads",p,Basis.from_scale(Vector3(wild.thirst.radius,3.4,wild.thirst.radius)),Color(0,t,0,a.id))

func wild_effect(e:Dictionary,p:Vector3,q:Vector3,t:float)->void:
 prepare_wild()
 var index:=NAMES.find(e.key)
 var d:Dictionary=wild.fire[index] if index<3 else wild.stag[index-3]
 var age:float=t-d.contact
 var dir:=p.direction_to(Vector3(q.x,p.y,q.z))
 var yaw:=atan2(dir.x,dir.z)
 var axis:=Basis(Vector3.UP,yaw)
 var id:int=e.id
 match index:
  0:rift(p,axis,d.duration,age,id)
  1:shower(p,axis,d.duration,age,id)
  2:erupt(p,d.duration,age,id)
  3:tide(p,axis,d,age,id)
  4:bloom(p,d,age,id)
  5:charge_path(p,axis,d,e.radius,age,id)

func rift(p:Vector3,b:Basis,duration:float,t:float,id:int)->void:
 var f=wild.rift
 var length:float=f.length*wild.scale
 var v:Vector3=p+b.x*f.x*wild.scale+b.z*f.z*wild.scale
 var width:float=f.halfWidth*wild.scale
 var wave:float=f.travel*duration
 emit("scar",v+b.z*length*.5,b.scaled_local(Vector3(width,1.,length*.5)),Color(0,t,wave,2.66))
 lamp(v,LIGHT_FIRE,8.,smoothstep(-.78,-.05,t)*5.4*exp(-3.6*maxf(t,0.)))
 if t<0.:return
 for j in 16:
  var u:=j/15.
  var age:=t-u*wave
  if age<0.:continue
  var a:=v+b.z*length*u
  a.y=floor_at(a)
  var weight:=sin(u*PI)
  for side in [-1.,1.]:
   var k:=randoms[(id+j*2+int(side))%randoms.size()]
   var height:float=(.57+1.51*k.w)*(.95+.27*weight)
   var face:=b*Basis(Vector3.FORWARD,side*(.37+.61*k.z))
   var peak:Vector3=a+side*b.x*(.6+.88*k.z)+Vector3.UP*height*(smoothstep(0.,.15,age)-.76-smoothstep(.91,1.75,age))
   if age<1.53:emit("basalt",peak,face.scaled_local(Vector3(.91,height,.75)),Color(3.*exp(-2.*age),0,0,0))
  if j%2==0:
   veil(a,1.18,1.17+weight,0,age,1.58,id+j)
   veil(a,.86,2.4,1,age,2.23,id+j)
   rubble(a,1.93,age,10,id+j,1.51)
   if j%4==0:skirt(a,1.1,1.6,age,CINDER,8,id+j)
   if j%6==0:lamp(a,LIGHT_FIRE,5.,2.45*exp(-2.63*age))

func shower(p:Vector3,b:Basis,duration:float,t:float,id:int)->void:
 var d=wild.bolide
 var radius:float=d.radius*wild.scale
 for i in wild.targets.size():
  var gap:float=t-i*d.delay*duration
  if gap< -duration*(d.first-d.warning):continue
  var x:Array=wild.targets[i]
  var a:Vector3=p+(b.x*x[0]+b.z*x[1])*wild.scale
  a.y=floor_at(a)
  emit("scar",a,Basis.from_scale(Vector3(radius,1.,radius)),Color(1,gap,.062,2.21))
  if gap<0.:
   var u:float=-gap/(d.fall*duration)
   if u>1.:continue
   var delta:=Vector3(1.86,17.,-4.3)
   var rock:=a+delta*(1.-pow(1.-u,1.37))+.61*Vector3.UP
   var axis:=Basis(Vector3.UP,i*2.3)*Basis(Vector3.RIGHT,i+u*1.9)
   emit("basalt",rock,axis.scaled_local(Vector3(1.89,2.02,2.6)),Color(3.35,0,0,0))
   for j in 4:
    var v:=randoms[id%200+j]
    var pos:=rock+Vector3(v.x,0.,v.y)*.52
    streak(pos,pos+delta*(.28+.27*v.z),1.24,t,j+4*i,.96,false)
   lamp(rock,LIGHT_FIRE,8.2,6.)
  else:
   veil(a,radius*.75,2.72,0,gap,1.35,id+i)
   veil(a,radius,4.3,1,gap,2.3,id+i,true)
   veil(a,radius*1.5,4.52,2,gap,1.29,id+i,true)
   rubble(a,radius*1.24,gap,46,id+i*28,2.6)
   skirt(a,radius*.6,radius*.9,gap,CINDER,20,id+i*5)
   lamp(a,LIGHT_FIRE,radius*2.5,6.37*exp(-3.34*gap))

func erupt(p:Vector3,duration:float,t:float,id:int)->void:
 var radius:float=wild.scale*wild.nova.radius
 var wave:float=duration*wild.nova.travel
 emit("scar",p,Basis.from_scale(Vector3(radius,1.,radius)),Color(2,t,wave,2.63))
 lamp(p,LIGHT_FIRE,14.,smoothstep(-1.,0.,t)*6.1*exp(-2.1*maxf(t,0.)))
 if t<0.:
  if t>-.81:veil(p,2.8,6.,6,t+.81,1.86,id,true)
  return
 veil(p,3.52,6.2,0,t,1.13,id,true)
 veil(p,radius*.46,7.8,1,t,2.8,id,true)
 rubble(p,radius,t,110,id,3.)
 skirt(p,1.6,2.4,t,CINDER,18,id)
 skirt(p,radius*.72,radius*.32,t-wave*.7,CINDER,40,id+3)
 for i in 32:
  var v:=randoms[(i+id)%randoms.size()]
  var edge:float=.61+.38*v.z
  var age:=t-edge*wave
  if age<0.:continue
  var at:=p+Vector3(v.x,0.,v.y)*edge*radius
  at.y=floor_at(at)
  veil(at,1.73,.71+v.w*1.7,0,age,1.33,id+i)
  veil(at,1.45,3.95,2,age,1.14,id+i)
  if i%2==0:veil(at,1.4,3.24,1,age,1.74,id+i)
  if i%7==0:lamp(at,LIGHT_FIRE,6.,3.47*exp(-2.71*age))

func sap(piece:String,p:Vector3,b:Basis,size:Vector3,t:float,life:float,salt:int)->void:
 if t<0. or t>life+.61:return
 var u:=smoothstep(.0,.17,t)
 var dry:=smoothstep(life-.05,life+.53,t)
 p.y=floor_at(p)+size.y*(u-.985-.39*dry)
 emit("stag-thorn-"+piece,p,b.scaled_local(size),Color(.51+.65*exp(-t*4.),dry,salt,t))

func pulse(p:Vector3,r:float,h:float,t:float,salt:int)->void:
 if t<0. or t>1.:return
 emit("beads",p,Basis.from_scale(Vector3(r,h,r)),Color(1,t,1,salt))

func tide(p:Vector3,b:Basis,d:Dictionary,t:float,id:int)->void:
 var n:int=d.rows
 var length:float=d.far-d.near
 emit("scar",p+b.z*(d.near+length*.5),b.scaled_local(Vector3(d.half,1.,length*.5)),Color(3,t,d.wave,2.21))
 if t< -d.warn:return
 for i in n:
  var u:=float(i)/(n-1)
  var age:float=t-u*d.wave
  var at:Vector3=p+b.z*(d.near+u*length)
  at.y=floor_at(at)
  if age<0.:
   pulse(at,.76,.75,maxf(0.,age+d.warn),id+i)
   continue
  var bite:bool=u*length>length-d.bite.long
  var v:=randoms[(id+i)%randoms.size()]
  var h:float=(1.33+v.w*.68)*(1.64 if bite else 1.)
  sap("creeper",at,b,Vector3(2.51,2.,1.46),age,d.hold,id+i)
  for side in [-1,1]:
   var angle:float=lerpf(-.53,.41,smoothstep(.04,d.bite.snap,age))
   var bend:=b*Basis(Vector3.UP,-side*PI*.5)*Basis(Vector3.RIGHT,angle)
   sap("arch" if bite else "spire",at+b.x*1.44*side,bend,Vector3(1.89,h,1.84),age,d.hold,id+i)
  pulse(at,1.54,h,age,id+i)
  if i%4==0:lamp(at,BLOOD,5.,3.2*exp(-3.*age))
  if i%3==0:skirt(at,.9,1.3,age,CLOD,8,id+i)
 var end:Vector3=p+b.z*d.far
 sap("crown",end,b,Vector3(d.crown,d.crown,d.crown*.54),t-d.wave,d.hold,id)

func bloom(p:Vector3,d:Dictionary,t:float,id:int)->void:
 var r:float=d.radius
 emit("scar",p,Basis.from_scale(Vector3(r,1.,r)),Color(4,t,d.wave,2.23))
 if t< -d.warn:return
 if t<0.:
  emit("beads",p,Basis.from_scale(Vector3(r,3.4,r)),Color(0,t+d.warn,0,id))
  return
 lamp(p,BLOOD,10.,6.2*exp(-2.48*t))
 skirt(p,1.2,2.2,t,RUST,16,id)
 skirt(p,r*.7,r*.35,t-d.wave*.7,CLOD,34,id+5)
 rubble(p,r,t,60,id)
 for i in int(d.clumps):
  var v:=randoms[(id+i)%randoms.size()]
  var radius:float=lerpf(d.inner,r,sqrt(v.z))
  var age:float=t-d.wave*radius/r
  if age<0.:continue
  var axis:=Basis(Vector3.UP,atan2(v.x,v.y))
  var at:=p+axis.z*radius
  at.y=floor_at(at)
  var h:float=1.38+1.87*v.w
  sap("creeper",at,axis,Vector3(2.39,2.15,1.85),age,d.hold,id+i)
  for j in 3:
   var b:=axis*Basis(Vector3.UP,j*2.1)*Basis(Vector3.RIGHT,.33+j*.15)
   sap("spire",at+axis.x*(j-1)*.45,b,Vector3(1.81,h*(1.-.18*j),1.91),age,d.hold,id+i)
  pulse(at,1.52,h,age,id+i)
  if i%6==0:lamp(at,BLOOD,5.,2.51*exp(-3.63*age))

func charge_path(p:Vector3,b:Basis,d:Dictionary,run:float,t:float,id:int)->void:
 var span:float=d.chest+run
 emit("scar",p+b.z*span*.5,b.scaled_local(Vector3(d.half,1.,span*.5)),Color(5,t,d.dash,d.chest/span))
 var u:=clampf(t/d.dash,0.,1.)
 var at:Vector3=p+b.z*u*run
 at.y=floor_at(at)
 lamp(at,BLOOD,7.,smoothstep(-1.,0.,t)*4.1*(1.-smoothstep(.5,1.2,t)))
 if t<0.:
  emit("beads",p,Basis.from_scale(Vector3(4.,2.7,4.)),Color(0,t+1.,0,id))
  return
 for i in 11:
  var f:=i*.1
  var age:float=t-d.dash*f
  if age<0.:continue
  var foot:=p+b.z*run*f
  foot.y=floor_at(foot)
  pulse(foot,1.52,1.37,age,id+i)
  rubble(foot,1.16,age,9,id+i)
  if i%2==0:skirt(foot,.8,1.9,age,CLOD,9,id+i)
  veil(foot,.92,1.33,1,age,1.,id+i)

func rubble(p:Vector3,r:float,t:float,n:int,seed:int,heat:=0.)->void:
 if t>1.46:return
 for i in n:
  var v:=randoms[(seed+i)%randoms.size()]
  var a:=Vector3(v.x,0,v.y)
  var span:=.31+v.z*.63
  var f:=clampf(t/span,0.,1.)
  var size:float=(.085+pow(v.w,4.)*.46)*smoothstep(0.,.44,1.46-t)*minf(1.5,.51+r*.085)
  if size<.015:continue
  var pos:=p+a*r*(.12+.8*v.w)*(.3+.76*pow(f,.75))
  pos.y=floor_at(pos)+4.*f*(1.-f)*span*span*1.33+size*.16
  var axis:=Basis(Vector3.UP,v.w*TAU)*Basis(Vector3.RIGHT,roundf(1.+v.z*2.)*PI*f)
  emit("basalt" if v.w>.8 else "schist",pos,axis.scaled_local(Vector3(size,size*.85,size)),Color(heat*(1.-f),0,0,0))
