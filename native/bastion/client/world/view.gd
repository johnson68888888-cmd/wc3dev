# Battlefield layers, camera projection, motion and detail thresholds.
extends "res://world/roster.gd"

const Ids=preload("res://identity.gd")
const Field=preload("res://world/surface.gd")
const Prefs=preload("res://ui/prefs.gd")
const Visual=preload("res://hero/effects.gd")
var visual:=Visual.new()
var loot:=preload("res://gear/trophies.gd").new()
const Curses=preload("res://war/effects.gd")
var curses
var halls:=preload("res://frontier/workshop.gd").new()
var dens:=preload("res://frontier/dens.gd").new()
var works:=preload("res://city/works.gd").new()
var impacts:=preload("res://world/impacts.gd").new()
var water:=preload("res://deeds/water.gd").new()
var forge:=preload("res://deeds/forge.gd").new()
var horde:=preload("res://deeds/horde.gd").new()
var homes:=preload("res://colony/air.gd").new()
var watch:=preload("res://city/watch.gd").new()
var current:Dictionary
const CombatAudio=preload("res://hero/audio.gd")
var voices:=CombatAudio.new()
var scape:=preload("res://world/soundscape.gd").new()
const Marks=preload("res://marks.gdshader")
var signs:=preload("res://world/signs.gd").new()
var floats:=preload("res://world/floats.gd").new()
var sim
var field
var span:=192
var height_side:=320
var active_land:=-2
var cam:=Camera3D.new()
var focus:=Vector2.ZERO
var zoom:=26.0
var pitch:=.85
var bearing:=0.
var tilt:=0.
var world_h:PackedFloat32Array
var fx:=[]
var banners:MultiMeshInstance3D
var previous_detail:=-1
var gathered:=Vector3(INF,INF,0.)
var minimap:=ImageTexture.new()
var sound:={}
var last_sound:={}
var muted:=false
var cut:=PackedInt32Array()

func camera_update()->void:
 var edge:=Vector2.ONE*(span*.5-4.)
 focus=focus.clamp(-edge,edge)
 pitch=clampf(lerpf(.72,1.08,smoothstep(14.,115.,zoom))+tilt,.45,1.4)
 var centre:=Vector3(focus.x,elevation(focus)+.5,focus.y)
 cam.position=centre+Vector3(sin(bearing)*cos(pitch),sin(pitch),cos(bearing)*cos(pitch))*zoom
 cam.look_at(centre,Vector3.UP)
 field.sun.directional_shadow_max_distance=clampf(zoom*1.72,52.,270.)

func elevation(p:Vector2)->float:
 var x:=clampf(p.x+height_side*.5,0.,height_side)
 var z:=clampf(p.y+height_side*.5,0.,height_side)
 if active_land<0:return world_h[roundi(x)+321*roundi(z)]
 var u:=mini(floori(x),height_side-1)
 var v:=mini(floori(z),height_side-1)
 var stride:=height_side+1
 var i:=u+stride*v
 var h0:=lerpf(world_h[i],world_h[i+1],x-u)
 var h1:=lerpf(world_h[i+stride],world_h[i+stride+1],x-u)
 return lerpf(h0,h1,z-v)

func ground(p:Vector2)->Vector2:
 var ray:=cam.project_ray_normal(p)
 var origin:=cam.project_ray_origin(p)
 # Start on the camera's own plateau. A ray cast only at sea level can land behind a cliff.
 var y:=elevation(focus)
 var pos:=origin+ray*((y-origin.y)/ray.y)
 for _i in 3:
  var h:=elevation(Vector2(pos.x,pos.z))
  if absf(h-y)<.005:return Vector2(pos.x,pos.z)
  var next:=origin+ray*((h-origin.y)/ray.y)
  var offset:=elevation(Vector2(next.x,next.z))-h
  # At a slope the two samples can alternate across the surface.
  if (h-y)*offset<0.:
   var high:=pos if pos.y>next.y else next
   var low:=pos if pos.y<next.y else next
   for j in 9:
    pos=(low+high)*.5
    if elevation(Vector2(pos.x,pos.z))>pos.y:low=pos
    else:high=pos
   break
  pos=next
  y=h
 return Vector2(pos.x,pos.z)

func pixel(p:Vector2,h:=0.)->Vector2:
 return cam.unproject_position(Vector3(p.x,elevation(p)+h,p.y))

# Bodies nearer to the eye than this are drawn in full. Past it the crowd mesh looks the same.
const FINE:=37.
# Halls farther away than this use their plain mesh.
const PLAIN:=73.
func detail()->int:
 return 2 if zoom>112. else (1 if zoom>51. else 0)

# Close up, only the soldiers around the view are drawn. The margin covers their shadows and a short pan.
func reach()->float:
 return zoom*(.61+.53/sin(pitch))+12.

func stale()->bool:
 if detail()!=previous_detail:return true
 return previous_detail==0 and (Vector2(gathered.x,gathered.y).distance_to(focus)>4. or absf(reach()-gathered.z)>3.)

var hide_marks:=false
# Where the wheel wants the camera, and the spot under the pointer that stays put. Below zero: at rest.
var reach_for:=-1.
var pinned:=Vector2.ZERO
var pointer:=Vector2.ZERO
# Where the camera turns to, eased like the zoom.
var turn_for:=0.
var turning:=false

func wheel(p:Vector2,factor:float)->void:
 reach_for=clampf((zoom if reach_for<0. else reach_for)*factor,Prefs.CAM_LOW,maxf(zoom,Prefs.of("camMax")))
 pointer=p
 pinned=ground(p)

func turn(by:float)->void:
 if not turning:turn_for=bearing
 turning=true
 turn_for+=by

func glide(dt:float)->bool:
 if turning:
  bearing=lerpf(bearing,turn_for,1.-exp(-dt*10.))
  if absf(bearing-turn_for)<.0005:
   bearing=wrapf(turn_for,-PI,PI)
   turning=false
 if reach_for<0.:return turning
 zoom=lerpf(zoom,reach_for,1.-exp(-dt*10.))
 if absf(zoom-reach_for)<zoom*.002:
  zoom=reach_for
  reach_for=-1.
 camera_update()
 focus+=pinned-ground(pointer)
 return true

# A jump to a stored place. Nothing keeps easing afterwards.
func stand(p:Vector2,far:float,turned:float,leaned:=0.)->void:
 focus=p
 zoom=clampf(far,Prefs.CAM_LOW,Prefs.CAM_HIGH)
 bearing=wrapf(turned,-PI,PI)
 tilt=clampf(leaned,-.29,.32)
 reach_for=-1.
 turning=false
# Heavy blows and falling buildings move the camera a little, less the farther away they are.
# Steps between the newest state and the moment shown.
var rewind:=0.
var quake:=0.
var shaken:=0
## The laboratory holds the picture still, so that a move can be judged.
var calm:=false
func jolt(p:Vector2,power:float)->void:
 if not calm and Prefs.of("shake"):quake=maxf(quake,power*clampf(1.4-p.distance_to(focus)/zoom,0.,1.))

func felt(v:Dictionary)->void:
 if v.key.begins_with("calamity:") or v.key in ["rockfall","fault","meteor","pierceBoom"]:jolt(Vector2(v.p[0],v.p[1]),
  1.)

func sway()->void:
 var now:=Time.get_ticks_msec()
 quake*=exp(-.005*mini(now-shaken,200))
 shaken=now
 if quake<.02:quake=0.
 var t:=now*.02
 cam.h_offset=quake*.6*sin(t*1.7+sin(t))
 cam.v_offset=quake*.6*sin(t*2.3+1.)
