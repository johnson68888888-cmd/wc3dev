# Rehearse with live body, weapon and target sockets. Pass only the visible contact points to each cast.
extends RefCounted
const Motion=preload("res://skills/motion.gd")
const Book=preload("res://skills/book.gd")
const Glow=preload("res://skills/filament.gd")
const Impact=preload("res://skills/impact.gd")
const UP=Vector3.UP
const SIDES=[Vector2(-.41,.48),Vector2(.72,.14),Vector2(.16,-.72)]
var acts:=preload("res://lab/skill_cast.gd").new()
var ensemble:=preload("res://lab/skill_ensemble.gd").new()
var auras:=preload("res://lab/aura_preview.gd").new()
var archer:Array[MeshInstance3D]=[]
var allies:Array[MeshInstance3D]=[]
var palm:=PackedVector3Array()
var release_frame:float
var knot:int
var nock:=PackedVector3Array()
var handle:=PackedVector3Array()
var patients:=PackedVector3Array()
var victims:=PackedVector3Array()
var blows:=PackedVector3Array()

func setup(view,info:Dictionary)->void:
 ensemble.setup(info)
 acts.setup(view)
 for id in ["ranger","ranger-bow"]:
  var piece:MeshInstance3D=view.piece(id,null)
  view.world.dress(piece.material_override,id)
  archer.append(piece)
 for i in 3:allies.append(view.piece("guardsman",allies[0] if i else null))
 for p in info.palms:palm.append(Vector3(p[0],p[1],p[2]))
 release_frame=info.bow.release
 knot=int(info.bow.nock)
 for points in info.draw:
  nock.append(Vector3(points[0][0],points[0][1],points[0][2]))
  handle.append(Vector3(points[1][0],points[1][1],points[1][2]))

func make_echo(node:MeshInstance3D,fibre:Texture2D)->void:
 var mat:=ShaderMaterial.new()
 mat.shader=preload("res://lab/echo.gdshader")
 mat.render_priority=1
 mat.set_shader_parameter("fibre",fibre)
 for field in ["width","rows","poses"]:
  mat.set_shader_parameter(field,node.material_override.get_shader_parameter(field))
 node.material_override=mat

func select_cast(view)->void:
 acts.reset(view)
 var line:bool=view.key=="sunshot"
 for target in view.targets:target.scale=Vector3.ONE
 for mesh in archer:mesh.visible=line
 for mesh in allies:mesh.visible=view.key in ["aegis","bloom","seraph","banner"]
 if view.key in acts.Arts.EXTRA:
  acts.select_cast(view)
  return
 if view.key in Book.AURAS:
  auras.select_cast(view)
  return
 if view.key in ensemble.Score.KEYS:
  ensemble.select_cast(view)
  return
 if view.key not in Motion.SET:return
 for pair in view.actor:
  for mesh in pair:mesh.hide()
 view.actor[0][0].visible=not line
 patients.clear()
 victims.clear()
 blows.clear()
 for j in 3:
  blows.append(Motion.dome(view.goal,view.row.radius)+Motion.ward_direction(j)*view.row.radius)
  var offset:Vector3=Vector3(SIDES[j].x,0.,SIDES[j].y)*view.row.radius
  if view.key=="aegis":offset=offset*.74+Vector3.RIGHT*.52
  if view.key=="bloom" and j==2:offset=Vector3(-.65,0.,-.59)*view.row.radius
  patients.append(view.bank.on_ground(view.goal+offset)+UP*1.04)
  var p:Vector3=view.goal+offset
  if line:p=arrow_position(view,0. if j==0 else view.row.after[j-1])
  if view.key=="chains":p=view.goal
  victims.append(view.bank.on_ground(p))

func prime(b)->void:
 var p:=Vector3.ZERO
 var q:=p+Vector3.RIGHT*.42
 for sample in [["pillar",.81],["pillar",2.89],["tide",.52],["tide",1.49],["rain",.91],["rain",2.68],["rain",4.49],
  ["storm",.58],["current",.81],["dash",1.13],["ink",1.06]]:
  b.cast(sample[0],p,q,.24,sample[1],73)
 # Allow room for a fully drawn arrow and for a victim to travel beyond the chain's stopping distance.
 p=Vector3.LEFT*1.24
 q=Vector3.RIGHT*1.24
 for pair in [["quake",.46],["quake",1.33],["gravity",1.97],["gravity",3.02],["aegis",1.51],
  ["aegis",3.27],["bloom",2.31],["sunshot",1.13],["sunshot",1.51],["sunshot",1.77],["chains",1.32],
  ["chains",2.56]]:
  b.cast(pair[0],p,q,.42,pair[1],73)
 var strikes:=PackedVector3Array([p+UP,p+UP*1.2,p+UP*1.1])
 b.cast("aegis",p,q,.42,1.53,74,Color.WHITE,-1.,Vector3.INF,Vector3.INF,strikes)
 ensemble.prime(b,p,q)
 acts.prime(b,p,q)
 auras.prime(b)
 for mesh in archer:mesh.show()
 for mesh in allies:mesh.show()

func draw_at(view,t:float,seconds:float)->void:
 if view.key in acts.Arts.EXTRA:
  acts.draw_at(view,t,seconds)
  return
 var key:String=view.key
 if key in Book.AURAS:
  auras.draw_at(view,seconds)
  return
 var b=view.bank
 var row:Dictionary=view.row
 var grip:Vector3
 var tip:Vector3
 var pose:float
 if key=="sunshot":
  pose=draw_pose(t,row)
  for mesh in archer:
   mesh.transform=bow_transform(view)
   var action:=20.+pose if t<1.12 else 60.+19.*fposmod((t-1.12)/2.34,1.)
   present(mesh,action,Vector3.ONE*1.51)
  grip=bow_transform(view)*at(nock,draw_pose(minf(t,row.launch),row))
  tip=bow_transform(view)*at(handle,draw_pose(minf(t,row.launch),row))
 else:
  pose=frame(view,t)
  var body:MeshInstance3D=view.actor[0][0]
  var place:Vector3=view.origin
  if key=="quake":
   place=Motion.leap(view.origin,view.goal,t)
   place.y+=b.floor_at(place)-lerpf(view.origin.y,view.goal.y,clampf(inverse_lerp(row.launch,0.,t),0.,1.))
  body.transform=Transform3D(Basis(UP,PI*.5),place)
  present(body,pose,Vector3.ONE*1.47)
  grip=body.transform*at(view.hands,pose)
  tip=body.transform*at(palm,pose)
  if key=="chains":
   enemy(view,view.targets[0],t,0)
   tip=view.targets[0].transform*Vector3(0.,1.142,.081)
   var snap:float=row.after[-1]
   if t>snap:
    grip=body.transform*at(view.hands,frame(view,snap))
    tip+=b.on_ground(Motion.pulled(view.origin,view.goal,snap))-view.targets[0].position
 var points:=patients if key=="bloom" else (blows if key=="aegis" else PackedVector3Array())
 b.cast(key,view.origin,view.goal,row.radius,seconds,73,view.hue,-1.,grip,tip,points)
 for j in 3:
  if key=="aegis":incoming(b,j,t-row.after[j])
  var node:MeshInstance3D=view.targets[j]
  node.visible=key in ["quake","gravity","sunshot"] or key=="chains" and j==0
  if node.visible and key!="chains":enemy(view,node,t,j)
  if allies[j].visible:guard(view,t,j)

func incoming(b,j:int,t:float)->void:
 if t<-.47 or t>=0.:return
 var dir:=Motion.ward_direction(j)
 var src:=blows[j]+dir*6.7+UP*1.6
 var u:=1.+t/.47
 var at:=src.lerp(blows[j],u)
 Glow.line(b,src,blows[j],1.064,t,u,Color(2.61,.24,.038),.0,.61)
 Glow.shine(b,at,1.76,2.37,Color(2.23,.37,.084))
 Impact.spray(b,at,.4,.23,t+.47,Impact.SUN,.53,43+j)

func frame(view,t:float)->float:
 var clip:Dictionary=view.moves[view.key]
 if t>clip.end:clip=view.moves[view.key+"Rest"]
 return clip.offset+(clip.frames-1.)*clampf(inverse_lerp(clip.start,clip.end,t),0.,1.)

func at(track:PackedVector3Array,f:float)->Vector3:
 return track[int(f)].lerp(track[mini(track.size()-1,int(f)+1)],fposmod(f,1.))

func draw_pose(t:float,row:Dictionary)->float:
 var pull:float=row.launch
 if t<pull:return release_frame*smoothstep(-row.hit,pull,t)
 if t<pull+.076:return release_frame+smoothstep(pull,pull+.076,t)
 return lerpf(release_frame+1.,float(nock.size()-1),smoothstep(pull+.076,pull+1.054,t))

func bow_transform(view)->Transform3D:
 return Transform3D(Basis(UP,PI*.5),view.origin)

func arrow_position(view,t:float)->Vector3:
 return Motion.arrow(bow_transform(view)*nock[13],view.goal+UP*1.29,view.row.radius,t)

func present(node:MeshInstance3D,pose:float,tint:Vector3)->void:
 var mat:ShaderMaterial=node.material_override
 mat.set_shader_parameter("pose",pose)
 mat.set_shader_parameter("tint",tint)

func guard(view,t:float,j:int)->void:
 var node:=allies[j]
 var age:float=t-view.row.after[j]
 var healing:bool=view.key=="bloom"
 var hurt:=1.-smoothstep(-.04,.46,age) if healing else 0.
 var pulse:=exp(-absf(age-.062)*5.4)
 node.position=patients[j]-UP*1.04
 node.rotation=Vector3(.122*hurt-.089*pulse,1.02+.61*j,.045*hurt)
 var pose:=60.+19.*fposmod(t*.464+.33*j,1.)
 var flash:=Vector3(.47,4.42,2.87) if healing else Vector3(2.48,1.32,.73)
 present(node,pose,Vector3.ONE*(1.37-.56*hurt)+flash*pulse)

func enemy(view,node:MeshInstance3D,t:float,j:int)->void:
 var row:Dictionary=view.row
 var v:=victims[j]
 var d:Vector3=Motion.direction(view.goal,v)
 var contact:=0.
 var fly:=.0
 var angle:=-PI*.54
 var lean:=.0
 var roll:=.0
 var arc:=.0
 var p:=v
 match view.key:
  "quake":
   contact=Motion.wave(v.distance_to(view.goal)/row.radius)
   fly=clampf((t-contact)/(.81+.11*j),0.,1.)
   p+=d*(1.79+.53*j)*smoothstep(0.,1.,fly)
   arc=5.93+.65*j
   angle=atan2(-d.x,-d.z)
  "gravity":
   contact=row.after[0]
   fly=clampf((t-contact)/.83,0.,1.)
   p=Motion.orbit(v,view.goal,row.radius,t)
   arc=0.
   var orbit:=smoothstep(0.,contact,t)
   lean=-orbit*(1.-fly)*1.04
   roll=orbit*(1.-fly)*.97
   angle+=orbit*6.23
  "sunshot":
   if j:contact=row.after[j-1]
   fly=clampf((t-contact)/.71,0.,1.)
   p.x+=(.96+.29*j)*smoothstep(.0,1.,fly)
   arc=2.67
  "chains":
   p=Motion.pulled(view.origin,v,t)
   fly=clampf(inverse_lerp(row.after[0],row.after[1],t),0.,1.)
   lean=-.35*sin(smoothstep(0.,.56,t)*PI)+.47*sin(fly*PI)
   arc=.23
 place_enemy(view,node,t,j,[p,contact,fly,arc,angle,lean,roll])

func place_enemy(view,node:MeshInstance3D,t:float,j:int,data:Array)->void:
 var p:Vector3=data[0]
 var contact:float=data[1]
 var fly:float=data[2]
 var fall:bool=view.key!="chains"
 var air:=fly*(1.-fly)
 var rise:float=p.y-view.goal.y if view.key=="gravity" else data[3]*air
 node.position=view.bank.on_ground(p)+UP*rise
 node.rotation=Vector3(data[5]-(3.47*air if fall else 0.),data[4],data[6]+.79*air)
 var frame_id:=60.+19.*fposmod(t*.527+.31*j,1.)
 if fall and t>=contact:frame_id=40.+19.*smoothstep(contact,contact+1.18,t)
 var pulse:=smoothstep(-.013,.01,t-contact)*(1.-smoothstep(.025,.188,t-contact))
 var pinch:=1.
 if view.key=="gravity":pinch-=.925*smoothstep(contact-1.25,contact-.27,t)*(1.-smoothstep(.0,.36,t-contact))
 node.scale=Vector3.ONE*pinch
 present(node,frame_id,Vector3.ONE*(1.14+pulse*4.61))

func defender(view,j:int,t:float,seconds:float)->void:
 var node:MeshInstance3D=view.targets[j]
 node.visible=view.key=="current" or view.key=="tide" and j==0
 if not node.visible:return
 var a:=t if view.key=="tide" else t-Book.stops(j)
 var at:Vector3=view.goal
 var out:=Vector3.RIGHT
 if view.key=="current":
  out=Book.face(j)
  at=Book.sweep_point(view.origin,view.goal,j)+out*(view.row.radius*.962+.13*smoothstep(.0,.219,a))
  if j==2:
   var last:=t-Book.stops(3)
   at+=Book.face(3)*.76*smoothstep(.0,.32,last)
   out=out.slerp(Book.face(3),smoothstep(.0,.31,last))
 else:at+=out*.92*smoothstep(.0,.48,a)
 node.position=view.bank.on_ground(at)
 node.rotation=Vector3(0.,atan2(-out.x,-out.z),0.)
 var frame:=60.+fposmod(seconds*.46+.13*j,1.)*19.
 if view.key=="current":
  var lean:=sin(smoothstep(.0,.369,t-Book.stops(j))*PI)
  if j==2:lean+=1.31*sin(smoothstep(.0,.53,t-Book.stops(3))*PI)
  node.rotation.x=-.21*lean
 elif a>=0.:
  var fly:=clampf(a/.66,0.,1.)
  var recoil:=smoothstep(0.,.19,a)
  node.position.y+=3.82*fly*(1.-fly)+.103*sin(smoothstep(.67,.89,a)*PI)
  frame=40.+19.*smoothstep(.0,.97,a)
  node.rotation.x=-.64*recoil*(1.-smoothstep(.31,.675,a))
  node.rotation.z=.276*sin(fly*PI)
 var flash:=smoothstep(-.014,.016,a)*(1.-smoothstep(.041,.153,a))
 if view.key=="current" and j==2:
  var age:=t-Book.stops(3)
  flash+=smoothstep(-.014,.016,age)*(1.-smoothstep(.041,.129,age))
 var light:=.451 if view.key=="current" else 1.
 if view.key=="tide":light-=.759*smoothstep(-.453,-.329,a)*(1.-smoothstep(-.286,-.073,a))
 node.material_override.set_shader_parameter("tint",Vector3.ONE*(light+flash*5.81))
 node.material_override.set_shader_parameter("pose",frame)
