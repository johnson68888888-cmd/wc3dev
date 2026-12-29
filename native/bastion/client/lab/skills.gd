# Rehearsal only. The battlefield can submit the same casts without this stage, camera or actor.
extends Node3D
const Book=preload("res://skills/book.gd")
const Score=preload("res://skills/sequence.gd")
var bank:=preload("res://skills/library.gd").new()
var stage:=preload("res://lab/stage.gd").new()
var player:=preload("res://lab/skill_player.gd").new()
var roles:=preload("res://lab/skill_roles.gd").new()
var lens:=preload("res://lab/skill_camera.gd").new()
var warmed:=false
var studio:=not OS.get_cmdline_user_args().has("battle")
var dark:=true
var world
var actor:=[]
var targets:=[]
var key:String
var row:Dictionary
var origin:Vector3
var goal:Vector3
var fixed:=-1.
var hue:=Color.WHITE
var last_time:=-1.
var grips:=PackedVector3Array()
var points:=PackedVector3Array()
var hands:=PackedVector3Array()
var moves:Dictionary
var clips:Texture2D
var special:Texture2D
var last_view:=Transform3D.IDENTITY

func setup(host)->void:
 world=host
 add_child(player)
 player.prepare(host)
 add_child(bank)
 bank.prepare(world)
 add_child(stage)
 stage.setup(world,bank.fibre)
 for i in 3:
  var parts:=[]
  for id in ["blademaster","blade-sword"]:
   var node:=piece(id,actor[0][parts.size()] if i else null)
   if i:
    roles.make_echo(node,bank.fibre)
    node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
   parts.append(node)
  actor.append(parts)
 for i in 3:targets.append(piece("walker-a",targets[0] if i else null))
 var info:Dictionary=world.read_json("skill-moves")
 roles.setup(self,info)
 moves=info.table
 var base:=extend_clip("blademaster","skill-rise")
 clips=ImageTexture.create_from_image(base)
 var vat:=extend_clip("blade-sword","skill-lower")
 var edge:=ImageTexture.create_from_image(vat)
 for parts in actor:parts[1].material_override.set_shader_parameter("poses",edge)
 var data:=FileAccess.get_file_as_bytes(world.folder+"skill-moves.vat")
 var tex:=Image.create_from_data(int(info.width),int(info.poses*info.rows),false,Image.FORMAT_RGBAH,data)
 special=ImageTexture.create_from_image(tex)
 for v in info.sockets:hands.append(Vector3(v[0],v[1],v[2]))
 moves.settle.offset=world.meshes["blade-sword"].poses
 for i in int(moves.settle.offset+moves.settle.frames):
  var v:=vat.get_pixel(1265,i*int(world.meshes["blade-sword"].rows))
  grips.append(Vector3(v.r,v.g,v.b))
  var tip:=vat.get_pixel(4500%vat.get_width(),i*int(world.meshes["blade-sword"].rows)+floori(4500./vat.get_width()))
  points.append(Vector3(tip.r,tip.g,tip.b))

# Extend just the lab actor. Read the blade sockets from the same samples sent to the vertex shader.
func extend_clip(id:String,extra:String)->Image:
 var spec:Dictionary=world.meshes[id]
 var bytes:=FileAccess.get_file_as_bytes(world.folder+id+".vat")
 bytes.append_array(FileAccess.get_file_as_bytes(world.folder+extra+".vat"))
 preload("res://lab/aura_preview.gd").transition(bytes,spec)
 var rows:=int((spec.poses+moves.settle.frames+2)*spec.rows)
 return Image.create_from_data(int(spec.width),rows,false,Image.FORMAT_RGBAH,bytes)

# Pay the first material and vertex-format cost behind the loading screen, in both render passes.
func prime()->void:
 var start:=Time.get_ticks_usec()
 var normal:=studio
 for use_film in [true,false]:
  stage.enable(use_film,key,dark)
  if use_film:lens.track(key,origin,goal,0.,stage)
  else:
   world.stand(Vector2.ZERO,17.,.27,-.12)
   world.camera_update()
  bank.begin()
  roles.prime(bank)
  bank.finish()
  if bank.overflow:push_error("Skill preheat exceeded the draw pool")
  for parts in actor:
   for mesh:MeshInstance3D in parts:mesh.show()
  for target:MeshInstance3D in targets:target.show()
  await RenderingServer.frame_post_draw
 stage.enable(normal,key,dark)
 roles.select_cast(self)
 look()
 draw_at(0.)
 await RenderingServer.frame_post_draw
 warmed=true
 if OS.get_cmdline_user_args().has("qa"):print("PREHEAT ms=",(Time.get_ticks_usec()-start)*.001)

func piece(id:String,source:MeshInstance3D)->MeshInstance3D:
 var node:=MeshInstance3D.new()
 node.mesh=source.mesh if source else world.mesh_for(id)
 node.material_override=source.material_override.duplicate() if source else world.material_for(id,true,Vector3.ONE)
 if not source and id.begins_with("blade"):
  var material:ShaderMaterial=node.material_override
  world.dress(material,id)
  material.set_shader_parameter("glow_power",.94)
 node.layers=1|stage.CAST
 node.custom_aabb=AABB(Vector3(-4,-2,-4),Vector3(8,8,8))
 add_child(node)
 return node

func select(id:String,night:bool)->void:
 key=id
 dark=night
 visible=not id.is_empty()
 player.reset(id)
 stage.enable(studio and visible,id,night)
 if not visible:return
 world.scape.stop()
 var custom:=key in ["tide","dash","ink"] or key in roles.Motion.SET or key in Score.KEYS
 var atlas:=special if custom else clips
 for parts in actor:parts[0].material_override.set_shader_parameter("poses",atlas)
 row=Book.preview(key)
 origin=bank.on_ground(Vector3.LEFT*row.range*.5)
 goal=bank.on_ground(Vector3.RIGHT*row.range*.5)
 roles.select_cast(self)
 fixed=-1.
 last_time=-1.
 draw_at(player.seconds)

func look()->void:
 lens.reset()
 var centre:=Vector2(.21,-.67)
 match key:
  "pillar":centre=Vector2(1.03,-5.61)
  "tide":centre=Vector2(1.37,-5.14)
  "rain":centre=Vector2(.76,-7.27)
  "storm":centre=Vector2(.53,-4.8)
  "current":centre=Vector2(.1,.35)
  "gravity","quake","aegis","bloom":centre=Vector2(goal.x*.69,-1.87)
  _:
   if key in Score.KEYS or key in roles.acts.Arts.EXTRA:
    var middle:=key in ["firestorm","seraph","bloodmoon","rewind","banner","glaive","riposte"]
    centre=Vector2(.18 if middle else goal.x*.59,-2.4 if key in ["gate","tempest","bloodmoon"] else -1.2)
    if key=="phoenix":centre=Vector2(origin.x,-3.61)
 world.stand(centre,row.zoom,.23,-.27)
 world.zoom=row.zoom
 world.camera_update()
 draw_at(maxf(0.,last_time))

func toggle()->void:
 studio=not studio
 stage.enable(studio,key,dark)
 look()

func adjust(delta:Vector2,mask:int,wheel:=1.)->bool:
 if not visible or not studio:return false
 if mask&MOUSE_BUTTON_MASK_LEFT:lens.orbit+=Vector2(-delta.x*.006,delta.y*.004)
 if mask&MOUSE_BUTTON_MASK_RIGHT:lens.pan+=delta*.001
 lens.scale_by=clampf(lens.scale_by*wheel,.29,5.5)
 draw_at(last_time)
 return true

func animate(seconds:float)->void:
 if seconds!=last_time or last_view!=world.cam.transform:draw_at(seconds)

func pose(t:float)->float:
 if key in ["dash","ink","tide"]:
  var clip:Dictionary=(moves.tide if t<=moves.tide.end else moves.recover) if key=="tide" else moves.run
  return clip.offset+(clip.frames-1.)*clampf(inverse_lerp(clip.start,clip.end,t),0.,1.)
 if key in ["pillar","rain"]:
  var active:=t
  if active>.93:active-=row.after[0]
  if active<-.75:return idle(minf(t-.93,-.75-active))
  if active>.93:return idle(active-.93)
  return 80.+19.*clampf((active+.75)/1.68,0.,1.)
 if key=="current":
  var end:=Book.stops(3)
  var rest:Dictionary=moves.settle
  if t>=rest.start:return rest.offset+(rest.frames-1.)*clampf(inverse_lerp(rest.start,rest.end,t),0.,1.)
  var move:=13.24+14.43*Book.slash_pose(minf(t,end))
  return lerpf(100.+fposmod(move,19.),114.,smoothstep(end+.004,rest.start,t))
 var phase:=t+.247
 if phase>.81:return idle(phase-.81)
 return 20.+19.*clampf(phase/.81,0.,1.)

func idle(time:float)->float:
 return 60.+19.*fposmod(time/2.0333333,1.)

func body(t:float)->Transform3D:
 var p:=origin
 var angle:=PI*.5
 if key in ["dash","ink"]:
  p=bank.on_ground(origin.lerp(goal,Book.sprint(t)))+Vector3.UP*Book.leap(t)
 if key=="current":
  p=bank.on_ground(Book.dancer(origin,goal,t))
  var tip:=local_socket(t,true)
  angle+=Book.spin(t)-atan2(tip.x,tip.z)
 if key=="tide":p.y+=Book.jump(t)
 return Transform3D(Basis(Vector3.UP,angle),p)

func local_socket(t:float,tip:bool)->Vector3:
 var frame:=pose(t)
 var track:=hands if key=="tide" else (points if tip else grips)
 return track[int(frame)].lerp(track[mini(track.size()-1,int(frame)+1)],fposmod(frame,1.))

func socket(t:float,tip:=false)->Vector3:
 return body(t)*local_socket(t,tip)

func draw_at(seconds:float)->void:
 last_time=seconds
 var t:float=seconds-row.hit
 if studio:lens.track(key,origin,goal,t,stage,player.still)
 last_view=world.cam.transform
 bank.begin()
 if key in Score.KEYS or key in roles.Motion.SET or key in Book.AURAS or key in roles.acts.Arts.EXTRA:
  if key in Score.KEYS:roles.ensemble.draw_at(self,t,seconds)
  else:roles.draw_at(self,t,seconds)
  bank.finish()
  return
 var grip:=socket(minf(t,Book.RELEASE)) if key=="tide" else Vector3.INF
 var tip:=Vector3.INF
 if key=="storm":
  grip=socket(t)
  tip=socket(t,true)
 bank.cast(key,origin,goal,row.radius,seconds,73,hue,-1.,grip,tip)
 bank.finish()
 hero(t)
 for j in targets.size():defender(j,t,seconds)

func hero(t:float)->void:
 var running:=key in ["dash","ink"]
 var dance:=key=="current"
 var boost:=0.
 if dance:
  for i in 4:boost=maxf(boost,1.-smoothstep(.0,.116,absf(t-Book.stops(i)+.024)))
 for i in actor.size():
  var moment:=t-(.108 if running else .024*i) if i else t
  var echo:float=(smoothstep(0.,.146,moment)*(1.-smoothstep(Book.RUN-.18,Book.RUN+.18,moment))
   if running else boost)
  for node:MeshInstance3D in actor[i]:
   node.visible=i==0 or (echo>.005 and ((running and i==1) or dance))
   if (running or key=="tide") and node==actor[i][1]:node.hide()
   if not node.visible:continue
   node.transform=body(moment)
   var mat:ShaderMaterial=node.material_override
   mat.set_shader_parameter("pose",pose(moment))
   if i:
    var shade:=Vector3(.119,.274,.419) if key=="dash" else Vector3(.431,.193,.163)
    mat.set_shader_parameter("hue",Vector3(.77,1.21,1.51) if dance else shade)
    mat.set_shader_parameter("energy",echo*(.076 if running else .337/i))
    mat.set_shader_parameter("age",moment)
   else:
    var light:=2.058 if running else (3.19 if dance else 1.)
    if key=="tide":light=1.736
    mat.set_shader_parameter("tint",Vector3.ONE*(light+boost*4.72))
    mat.set_shader_parameter("glow_power",1.493+boost*19.8+(2.11 if dance else .0))

func defender(j:int,t:float,seconds:float)->void:
 var node:MeshInstance3D=targets[j]
 node.visible=key=="current" or key=="tide" and j==0
 if not node.visible:return
 var a:=t if key=="tide" else t-Book.stops(j)
 var at:=goal
 var out:=Vector3.RIGHT
 if key=="current":
  out=Book.face(j)
  at=Book.sweep_point(origin,goal,j)+out*(row.radius*.962+.13*smoothstep(.0,.219,a))
  if j==2:
   var last:=t-Book.stops(3)
   at+=Book.face(3)*.76*smoothstep(.0,.32,last)
   out=out.slerp(Book.face(3),smoothstep(.0,.31,last))
 else:at+=out*.92*smoothstep(.0,.48,a)
 node.position=bank.on_ground(at)
 node.rotation=Vector3(0.,atan2(-out.x,-out.z),0.)
 var frame:=60.+fposmod(seconds*.46+.13*j,1.)*19.
 if key=="current":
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
 if key=="current" and j==2:
  var age:=t-Book.stops(3)
  flash+=smoothstep(-.014,.016,age)*(1.-smoothstep(.041,.129,age))
 var light:=.451 if key=="current" else 1.
 if key=="tide":light-=.759*smoothstep(-.453,-.329,a)*(1.-smoothstep(-.286,-.073,a))
 node.material_override.set_shader_parameter("tint",Vector3.ONE*(light+flash*5.81))
 node.material_override.set_shader_parameter("pose",frame)
