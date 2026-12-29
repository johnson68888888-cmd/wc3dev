# Attach each hero's awakened form to the poses baked in mantle.json.
extends "res://hero/form/mantle.gd"
## How far each kind of hero at each place is awake: [place, strength], for the aura.
func present(state:Dictionary,back:float)->Array:
 var out:=[]
 var lit:bool=Prefs.of("gearGlow")
 gleam(state.get("forged",[]) if lit else [])
 var list:Array=state.get("risen",[]) if lit else []
 if list.is_empty() and not shown:return out
 shown=not list.is_empty()
 var now:float=(state.step-back)*.05
 rows=layers.map(func(_l):return PackedFloat32Array())
 var marks:=[[],[],[],[]]
 ravens.clear()
 for one in list:
  var j:int=one[0]
  var k:=1.
  if one[3]!=null:k=smoothstep(BLOW,BLOW+RISE,now-float(one[3])*.05)
  if k<=0.:continue
  var row:=find(world.Ids.heroes[j],Vector2(one[1],one[2]))
  if row.is_empty():continue
  marks[j].append(Vector4(row[3],row[11],k,now))
  var body:=stand(j,row,back)
  out.append([j,Vector2(body.place.origin.x,body.place.origin.z),k])
  if world.focus.distance_squared_to(out[-1][1])>pow(world.zoom*1.25+14.,2.):continue
  var foot:Vector3=body.place.origin
  if j>1:put(ARC,Transform3D(Basis(UP,body.yaw).scaled_local(Vector3(1.15,1.75,1.15)*body.size),foot),j,k,j*3.3,0.)
  if j==1 or j==2:put(HEAT,Transform3D(Basis.from_scale(Vector3(1.7,3.3,1.)),foot),k*[0.,1.,.7,0.][j],0.,0.,0.)
  match j:
   0:
    ravens.append(Vector2(foot.x,foot.z))
    watcher(body,now,k,dawning(state,back,foot))
   1:iron(body,now,k)
   2:blade(body,now,k)
   3:knight(body,now,k)
 for j in 4:glow(j,marks[j])
 for m in inks:m.set_shader_parameter("clock",now)
 for i in layers.size():world.upload(layers[i],rows[i])
 return out

## Whether an awakened watcher stands at p. He has wings of his own to cast with.
static func winged(p:Vector3)->bool:
 for q in ravens:
  if q.distance_squared_to(Vector2(p.x,p.z))<2.:return true
 return false

## What the wings of the hero at `foot` do for 破晓 right now.
func dawning(state:Dictionary,back:float,foot:Vector3)->Vector2:
 var most:=Vector2.ZERO
 for e in state.effects:
  if e.key!="dawn" and not (e.key=="focus" and int(e.radius)==4):continue
  var spot:Array=e.q if e.key=="dawn" else e.p
  if Vector2(foot.x-spot[0],foot.z-spot[1]).length_squared()>2.:continue
  var t:float=(state.step-e.start-back)*.05-(0. if e.key=="dawn" else e.life*.05)
  if fling(t).x>most.x:most=fling(t)
 return most

func watcher(b:Dictionary,now:float,k:float,cast:Vector2)->void:
 var turn:=Basis(UP,b.yaw).slerp(b.chest.basis.orthonormalized(),.25)
 var fight:=bool(b.key>=20. and b.key<40.)
 # Half folded behind his shoulders like a cloak; running or shooting lays them back.
 var pace:=clampf(Vector2(b.way.x,b.way.z).length()/(3.*b.size),0.,1.)
 var swept:=maxf(.75*pace,.3 if fight else 0.)
 var beat:=lerpf(sin(now*lerpf(1.7,5.,pace))*lerpf(.55,.8,pace),0.,cast.x)+cast.y
 var own:=ravens.size()-1
 while laid.size()<=own:laid.append(0.)
 laid[own]=lerpf(laid[own],swept,1.-exp(-get_process_delta_time()*12.))
 swept=lerpf(laid[own],-1.,cast.x)
 for side in [-1.,1.]:
  var hold:=turn*Basis.from_scale(Vector3(side,1.,1.)*b.size*SPAN)
  put(WING,Transform3D(hold,b.chest.origin+turn*Vector3(side*HINGE.x,HINGE.y,HINGE.z)*b.size),beat,1.-k,swept,side*.7)
 put(PLUME,Transform3D(turn.scaled_local(Vector3.ONE*b.size),b.chest.origin),k,3.,0.,0.)
 for i in 2:
  var limb:Vector3=b.ends[i]-b.arm.origin
  fire(b.arm.origin+limb*.6,limb*.6,limb*.4+UP*.05,b,0,k*.7,i*5+1,.08)

func iron(b:Dictionary,now:float,k:float)->void:
 var turn:Basis=b.chest.basis
 for side in [-1.,1.]:
  var p:Vector3=b.chest*Vector3(side*.2,.03,-.1)
  for i in 2:fire(p+turn*Vector3(side*.07*i,.02*i,-.05*i),turn.x*.2,
   (UP*.8-turn.z*.42/b.size+turn.x*side*.2)*(.62-.16*i)*b.size,b,1,k,int(side)+4+i*3,.15)
 var head:Vector3=b.ends[1]
 var shaft:Vector3=(b.ends[1]-b.ends[0]).normalized()
 fire(head-shaft*.1,shaft.cross(UP).normalized()*.34,UP*.55*b.size,b,1,k,11,.16)
 fire(head-shaft*.05,shaft*.2,UP*.36*b.size,b,1,k,17,.18)
 shards(b,now,k,1,13,1.35)

func blade(b:Dictionary,now:float,k:float)->void:
 var ends:Array=tracks[2].ends
 var still:Transform3D=tracks[2].arm[60]
 # The sword of the mesh, stood on its hilt with the point up.
 var up:Vector3=(ends[0]-ends[1]).normalized()
 var side:=up.cross(Vector3.BACK).normalized()
 var own:=Transform3D(Basis(side,up,side.cross(up)),still*ends[1]).affine_inverse()
 var fight:=bool(b.key>=20. and b.key<40. or b.key>=80.)
 var turn:=Basis(UP,b.yaw)
 var heart:Vector3=b.chest.origin+turn*Vector3(0.,-.42,-.34)*b.size
 for s in [-1.,1.]:
  for i in 3:
   var f:Array=FAN[i]
   var lean:float=f[0]+(.16 if fight else 0.)+.035*sin(now*1.6+i*1.3+s)
   var dir:=Vector3(sin(lean)*s,cos(lean),0.)
   var p:Vector3=heart+turn*(dir*f[1]*(.55+.45*k)+Vector3(0.,.04*sin(now*2.1+i*1.9+s),-.05*i))*b.size
   # Points outward, the flat towards whoever stands before him.
   var b1:=turn*Basis(Vector3(cos(lean),-sin(lean)*s,0.),dir,Vector3(0.,0.,
    1.)) if s>0. else turn*Basis(Vector3(cos(lean),sin(lean),0.),dir,Vector3(0.,0.,1.))
   var t:=Transform3D(b1.scaled_local(Vector3.ONE*b.size*f[2]*.62),p)*own
   put(VEIL_BLOOD,t,60.,k,1.,i)
   put(GHOST_BLOOD,t,60.,k,1.,i)
   fire(p+turn*dir*.5*f[2]*b.size,turn*dir*.5*f[2],turn*dir*.38*b.size+UP*.08,b,2,k*.7,i*4+int(s)+2,.1)
 var edge:Vector3=b.ends[0]-b.ends[1]
 for i in 3:fire(b.ends[1]+edge*(.42+.2*i),edge*.3,edge*.36+UP*.03*b.size,b,2,k,31+i*6,.12)
 shards(b,now,k,2,8,1.3)

func knight(b:Dictionary,now:float,k:float)->void:
 var acts:=bool(b.key>=20. and b.key<40. or b.key>=80.)
 var key:float=b.key if acts else 60.+fposmod(now*6.1-1.2,19.)
 var rest:=0. if acts else 1.
 var turn:=Basis(UP,b.yaw)
 var bob:=.085+rest*(.1*sin(now*1.85)+.024*sin(now*3.7-.41))
 var foot:Vector3=b.place.origin+turn*Vector3(.056*sin(now*1.04)*rest,0.,
  BEHIND+.079*sin(now*1.85-1.34)*rest)*b.size+UP*bob*b.size
 var t:=Transform3D(turn.scaled_local(Vector3.ONE*b.size*GREAT*(.7+.3*k)),foot)
 # His sword is whole, his body thins out below the waist.
 for l in [VEIL,GHOST,VEIL_ARM,GHOST_ARM]:put(l,t,key,k,0.,9. if l>GHOST else 3.)
 var head:=t*sample(tracks[3].head,key)
 crown(head,k)
 chains(b,turn,head.origin,now,k)
 var edge:Vector3=b.ends[0]-b.ends[1]
 for i in 3:fire(b.ends[1]+edge*(.42+.2*i),edge*.3,edge*.36+UP*.03*b.size,b,3,k,41+i*6,.12)
 shards(b,now,k,3,8,1.5)

## Seven spikes of ice on the guardian's helmet and the two slits he looks through.
func crown(head:Transform3D,k:float)->void:
 for j in range(-3,4):
  var a:=j*.398
  var h:float=[.27,.15,.216,.147][absi(j)]
  var up:=Vector3(sin(a)*.26,1.,cos(a)*.18).normalized()
  var side:=up.cross(Vector3.BACK).normalized()
  var own:=Transform3D(Basis(side*.026,up*h,side.cross(up)*.02),Vector3(sin(a)*.112,.1+h*.45,-.055+cos(a)*.1))
  put(SPIKE,head*own,0.,k,j+4.,.12)
 for s in [-1.,1.]:put(BEAD,head*Transform3D(Basis(Vector3.BACK,s*.22).scaled_local(Vector3(.055,.014,.02)),
  Vector3(s*.038,.06,.092)),0.,k,s,1.4)

## Four chains run from under the knight's pauldrons, sag far out to both sides and end in
## the guardian's breast. A seal of
## ice hangs in the middle of each.
func chains(b:Dictionary,turn:Basis,head:Vector3,now:float,k:float)->void:
 var root:Vector3=b.place.origin
 var neck:Vector3=turn.inverse()*(b.head.origin-root)/b.size-Vector3(0.,.12,0.)
 var hub:Vector3=turn.inverse()*(head-root)/b.size
 for i in 4:
  var side:=-1. if i%2 else 1.
  var upper:=i<2
  var clock:=now*1.36+i*.81
  var from:=neck+Vector3(side*(.175 if upper else .145),-.065 if upper else -.41,-.125 if upper else -.15)
  var to:=Vector3(hub.x*.69+side*(.45 if upper else .19),hub.y-(.44 if upper else 1.52),hub.z*.82-.16)
  var path:=PackedVector3Array()
  var way:=PackedFloat32Array([0.])
  for j in 49:
   var u:=j/48.
   var sag:=sin(u*PI)
   var p:=from.lerp(to,u)+Vector3(side*((1.02 if upper else .9)+.041*sin(clock-u*3.4)),
    (-.39 if upper else -.735)+.068*sin(clock-u*4.),(-.29 if upper else -.55)+.05*cos(clock+.6))*sag
   if j:way.append(way[-1]+p.distance_to(path[-1]))
   path.append(p)
  var last:=from
  var at_:=1
  for n in range(1,LINKS+1):
   var d:=way[-1]*n/LINKS
   while at_<48 and way[at_]<d:at_+=1
   var p:=path[at_-1].lerp(path[at_],(d-way[at_-1])/maxf(1e-4,way[at_]-way[at_-1]))
   var fade:=k*(1.-smoothstep(.68,1.,float(n)/LINKS))
   var along:=p-last
   var long:=along.length()
   along/=maxf(long,1e-4)
   var flat:=along.cross(UP).normalized().rotated(along,.75 if n%2 else -.82)
   var thick:=.042*(1. if upper else .88)
   # The ring lies in the plane of the chain and is drawn out along it.
   var basis_:=Basis(along*long*.72,along.cross(flat)*thick*1.1,flat*thick)
   if fade>.02:put(LINK,Transform3D(turn.scaled_local(Vector3.ONE*b.size),root)*Transform3D(basis_,(p+last)*.5),
    0. if upper else 1.,fade,n+i*31.,.1)
   if n==LINKS/2:
    var spin:=Basis(UP,now*.6+i*1.7)
    var hang:=p-Vector3(0.,.13,0.)
    for s in [-1.,1.]:put(SPIKE,Transform3D(turn.scaled_local(Vector3.ONE*b.size),
     root)*Transform3D(spin.scaled_local(Vector3(.045,.11*s,.045)) if s>0. else (spin*Basis(Vector3.RIGHT,
     PI)).scaled_local(Vector3(.045,.17,.045)),hang+Vector3(0.,.055*s-(.03 if s<0. else 0.),0.)),0. if upper else 1.,
     k,i+77.,.3)
   last=p
