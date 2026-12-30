# Rehearse the same attachment on the four original heroes with their own armour, weapons and chest tracks.
extends Node3D
const Score=preload("res://skills/flight/score.gd")
const Mantle=preload("res://hero/form/mantle.gd")
const WingPanel=preload("res://lab/wing_panel.gd")
const UP=Vector3.UP
const SPANS=[.7,.85,1.,1.15,1.3]
const SEATS=[Vector3(.0,.033,-.194),Vector3(.0,.068,-.252),Vector3(.0,.064,-.235),Vector3(.0,.076,-.276)]
const CROSSFADE="""uniform vec2 alternate;
void vertex(){"""
const PATCH=""" if(alternate.y>.0001){
  vec3 at,normal;
  read_pose(VERTEX_ID,alternate.x,0.,grip,at,normal);
  VERTEX=mix(VERTEX,at,alternate.y);
  NORMAL=normalize(mix(NORMAL,normal,alternate.y));
 }
 local=VERTEX;"""
var actors:=[]
var target:MeshInstance3D
var tracked:=Vector2.INF
var hero:=2
var size_index:=2
var action_id:=0
var armed:=true
var socket:=Transform3D.IDENTITY
var soles:=Vector3.ZERO
var track_pose:=Vector3.ZERO
var centre:=Vector3.ZERO
var panel:=WingPanel.new()

# Blend the same two poses on the GPU and the socket. The baked combat shader stays unchanged.
func prepare(view)->void:
 hide()
 target=view.piece("walker-a",view.targets[0])
 target.reparent(self,false)
 var world=view.world
 var blend:Shader=world.variant(world.ACTOR,"flight",func(source):
  return source.replace("void vertex(){",CROSSFADE).replace(" local=VERTEX;",PATCH))
 target.material_override.shader=world.pose_shader("walker-a",blend)
 for row in Mantle.KEYS:
  var members:Array[MeshInstance3D]=[]
  for id in row:
   var node:MeshInstance3D=view.piece(id,null)
   node.reparent(self,false)
   var mat:ShaderMaterial=node.material_override
   mat.shader=world.pose_shader(id,blend)
   world.dress(mat,id)
   mat.set_shader_parameter("glow_power",1.37)
   members.append(node)
  actors.append(members)

func prime(view)->void:
 show()
 target.show()
 for row in actors:
  for piece in row:piece.show()
 for i in Score.keys.size():
  var at:=Transform3D(Basis.IDENTITY,Vector3((i-3)*.272,1.,0.))
  view.bank.wing(Score.keys[i],at,Score.hit+.119,.31,0,19,Transform3D.IDENTITY)
  # Assembled steel omits the near grips. Warm those in an outstretched pose before the first reveal.
  if Score.keys[i]=="arsenal":view.bank.wing("arsenal",at,2.17,1.13)

func select(view)->void:
 show()
 for child in view.get_children():
  if child is MeshInstance3D:child.hide()
 for i in actors.size():
  for j in actors[i].size():actors[i][j].visible=i==hero and (armed or j==0)
 view.row=Score.chapter(view.key,action_id)
 view.row.zoom=16.94*maxf(.84,.16+.84*span())
 view.origin=Vector3.ZERO
 view.goal=Vector3.ZERO
 view.fixed=-1.
 view.last_time=-1.
 view.draw_at(0.)

func span()->float:
 return SPANS[size_index]

func path(t:float)->Vector3:
 var a:float=Score.marks[Score.REST]
 var b:float=Score.marks[Score.RUN]
 var progress:=clampf((t-a)/(b-a),0.,1.)
 var ramp:=.093
 var f:float
 if progress<ramp:f=square_of(progress)/(2.*ramp)
 elif progress>1.-ramp:f=1.-ramp-square_of(1.-progress)/(2.*ramp)
 else:f=progress-ramp*.5
 f/=1.-ramp
 return Vector3(.709*square_of(sin(PI*f)),0.,(f-1.)*5.73)

func square_of(n:float)->float:
 return n*n

func pose(t:float)->Vector3:
 var idle:=60.+19.*fposmod(t/2.0333333,1.)
 var running:=Score.weight(t,Score.RUN,.187)
 if running>.0:
  var step:=19.*fposmod((t-Score.marks[Score.REST])/.53+.19,1.)
  return Vector3(idle,step,running)
 var air:=Score.weight(t,Score.HOVER,.51)
 if air>.0:return Vector3(idle,3.7+1.04*sin(t*3.44),air*.719)
 var opening:=Score.weight(t,Score.CALL,.54)
 var delta:=t-Score.hit
 var blow:=smoothstep(-1.16,-.49,delta)*(1.-smoothstep(.18,.964,delta))
 var attack:float=20.+19.*smoothstep(-.538,.511,delta)
 if opening>0.:return Vector3(idle,20.+3.63*smoothstep(0.,1.37,t),.41*opening)
 return Vector3(idle,attack,blow)

func sample_back(view,base:Transform3D)->Transform3D:
 var track:Array=view.world.visual.aura.form.tracks[hero].chest
 var from:=Mantle.sample(track,track_pose.x)
 var bone:=from.interpolate_with(Mantle.sample(track,track_pose.y),track_pose.z)
 var joint:=base*bone
 var tilt:=base.basis.slerp(joint.basis.orthonormalized(),.19)
 return Transform3D(tilt,joint*SEATS[hero])

func draw(view,seconds:float)->void:
 var t:float=view.row.start+seconds
 var dt:=t-Score.hit
 var low:=path(t-.03)
 var high:=path(t+.03)
 var run:=Score.weight(t,Score.RUN,.36)
 var facing:=atan2(high.x-low.x,maxf(.001,high.z-low.z))*run
 var angle:=Basis(UP,facing)
 var lean:=sin(2.54*t)*.042*Score.weight(t,Score.HOVER,.43)
 var turn:=angle*Basis(Vector3.BACK,lean-.11*run*sin(PI*(t-Score.marks[Score.REST])))
 soles=view.bank.on_ground(path(t))
 var place:=Transform3D(turn,soles+UP*Score.lift(t))
 track_pose=pose(t)
 socket=sample_back(view,place)
 var shade:=Vector3.ONE*(1.39+.59*exp(-absf(dt)*6.))
 for node in actors[hero]:
  node.transform=place
  view.roles.present(node,track_pose.x,shade)
  node.material_override.set_shader_parameter("alternate",Vector2(track_pose.y,track_pose.z))
 opponent(view,dt)
 if view.studio:frame(view,t,place.origin)
 else:follow(view,place.origin,t)
 view.last_view=view.world.cam.transform
 view.bank.begin()
 view.bank.wing(view.key,socket,t,span(),Score.ALL,93,Transform3D(angle,soles),view.hue)
 view.bank.finish()

# A practice walker approaches the landing point and reacts on the same tick as the sword or the seal.
func opponent(view,dt:float)->void:
 target.visible=view.key in ["arsenal","shroud"] and dt> -1.41 and dt<1.57
 if not target.visible:return
 var bind:bool=view.key=="shroud"
 var advance:=1.-smoothstep(-1.4,-.66,dt)
 var sink:=smoothstep(.94,1.57,dt)
 var size:=minf(1.,span()*(.96 if bind else 1.21))
 var gone:=smoothstep(-1.4,-1.27,dt)*(1.-sink)
 var position_z:=Score.SWORD*span()+1.71*advance
 if bind:
  var drain:=smoothstep(.0,.337,dt)
  gone*=1.-drain*.98
  position_z-=.64*drain*span()
 else:position_z+=.53*span()*smoothstep(.0,.28,dt)
 var at:Vector3=view.bank.on_ground(soles+Vector3.BACK*position_z)
 var plane:=Basis(UP,PI).scaled_local(Vector3.ONE*size*maxf(.01,gone))
 target.transform=Transform3D(plane,at)
 var frame_id:=60.+fposmod(5.38*dt,19.)
 var step:=fposmod(31.*dt,19.)
 target.material_override.set_shader_parameter("alternate",Vector2(step,smoothstep(.0,.31,advance)))
 if dt>=.0:frame_id=40.+19.*smoothstep(.0,.697,dt)
 var response:=smoothstep(-.02,.0,dt)*(1.-smoothstep(.034,.143,dt))
 view.roles.present(target,frame_id,Vector3.ONE*(1.12+response*3.91))

# Retain manual camera offsets in the battlefield view while following the run and takeoff.
func follow(view,p:Vector3,t:float)->void:
 var world=view.world
 var chase:=Vector2(sin(world.bearing),cos(world.bearing))
 var height:=1.57*span()+p.y-soles.y
 var offset:=Vector2(p.x,p.z)-chase*height/tan(world.pitch)
 var menu=view.lens.menu
 if menu and not menu.bare:
  var half:float=world.zoom*tan(deg_to_rad(world.cam.fov)*.5)
  offset-=Vector2(chase.y,-chase.x)*half*(menu.LEFT+14.)/menu.tall
  offset+=chase*half*.124/sin(world.pitch)
 if view.key in ["arsenal","shroud"]:
  offset.y+=span()*1.37*Score.weight(t,Score.BURST,.61)
 if tracked.is_finite():world.focus+=offset-tracked
 else:world.focus=offset
 tracked=offset
 world.camera_update()

func frame(view,t:float,p:Vector3)->void:
 var cam=view.lens
 var menu=cam.menu
 var a:=t-Score.hit
 var run:=Score.weight(t,Score.RUN,.67)
 var burst:=Score.weight(t,Score.BURST,.69)
 var s:=span()
 var bias:=.0
 var height:=1.51
 if view.key=="empyrean":height+=.613*s
 if view.key=="arsenal":height+=(.461+.29*burst)*s
 if view.key=="abyss":height+=.197*s
 if view.key=="arsenal":bias=burst
 if view.key=="shroud":bias=burst*1.09
 var high:=smoothstep(-.88,-.39,a)*(1.-smoothstep(-.159,.063,a)) if view.key=="arsenal" else .0
 centre=p+UP*(height+.254*bias+.782*s*high)+Vector3.BACK*bias*span()
 var range_by:=maxf(5.58,6.86*s+.28)
 var hover:=Score.weight(t,Score.HOVER,.5)
 if view.key in ["nebula","shroud"]:
  centre.y+=s*(.22+.226*hover+.157*burst)
  range_by*=1.+.094*hover+.116*burst
 if view.key=="arsenal":range_by*=1.196+.064*hover+.141*absf(sin(cam.orbit.x))-.089*burst
 if view.key=="empyrean":
  centre.y+=.184*hover*s
  range_by*=1.251+.178*hover+.173*absf(sin(cam.orbit.x))
 if view.key=="nebula":
  range_by*=(1.207-.119*burst)*(1.+.183*absf(sin(cam.orbit.x)))
  centre.y+=(.291+.219*hover)*s*(1.-burst)
 if view.key=="shroud":
  centre.y+=.152*s*(1.-burst)
  range_by*=1.194+.132*absf(sin(cam.orbit.x))
 range_by*=1.+.169*smoothstep(.17,.88,-cos(cam.orbit.x))+.091*absf(sin(cam.orbit.y))
 if view.key in ["fallen","abyss"]:range_by*=1.061+.187*absf(sin(cam.orbit.x))
 var yaw:=6.77*sin(.714*t-.59)+14.21*run-(79.4 if view.key=="shroud" else 55.7)*bias
 var dolly:=.91+.09*smoothstep(.0,1.08,t)+.157*bias+.172*high-.042*exp(-absf(a)*5.)
 var wide:=Vector2(view.get_viewport().get_visible_rect().size)
 var aspect:=wide.x/maxf(1.,wide.y)
 var left:=.0 if not menu or menu.bare else clampf((menu.LEFT+14.)/menu.wide,.0,.38)
 var space:=1.-left
 var dist:=range_by*dolly*maxf(1.,1.73/(aspect*space))
 cam.inset=Vector2(-left*.5*aspect,-.07 if left>.0 else .0)
 cam.pulse=.0
 cam.flash=.0
 cam.place(centre,dist,8.6+run*5.18+4.91*bias+1.7*sin(.84*t),yaw)
 cam.hit(a,.39 if view.key in ["arsenal","abyss"] else .114)
 cam.apply_lens(t,p,view.stage)
