# Headless diffuse and edge estimates for the staged battlefield, without shadows, specular, SSAO or post glow.
extends SceneTree
const Terrain=preload("res://world/terrain.gd")
const Geometry=preload("res://geometry.gd")
const Watch=preload("res://city/watch.gd")
const VIEW=Vector3(0.,.71,.704)
const LUMA=Vector3(.2126,.7152,.0722)
const SAMPLE_DAY=.32
var field:=Terrain.new()
var failed:=false
var meshes:Dictionary
var paints:Dictionary
var dirt:Vector3

func check(ok:bool,message:String)->void:
 if not ok:
  push_error(message)
  failed=true

# Average the occupied UVs rather than the unused background of the atlas.
func pigment(id:String,tint:Vector3)->Vector3:
 var img:=Geometry.unpack("res://data/"+id)
 if img.decompress()!=OK:
  check(false,"cannot decode "+id)
  return Vector3.ZERO
 var f:=FileAccess.open("res://data/"+id+".meshbin",FileAccess.READ)
 var count:=int(meshes[id].n)
 f.seek(count*24)
 var uv:=f.get_buffer(count*8).to_vector2_array()
 var total:=Vector3.ZERO
 for p in uv:
  var c:=img.get_pixel(posmod(int(p.x*img.get_width()),img.get_width()),
   posmod(int(p.y*img.get_height()),img.get_height())).srgb_to_linear()
  total+=Vector3(c.r,c.g,c.b)
 return total*tint/count

# The 1x1 mip of the dirt layer holds its mean square-root colour. Take the middle of the soil brightness range.
func soil()->Vector3:
 var f:=FileAccess.open("res://data/soil-fine-alb.mips",FileAccess.READ)
 f.seek((1024*1024-1)*16/3)
 var root:=Vector3(f.get_8(),f.get_8(),f.get_8())/255.
 return root*root

func fit(x:float)->float:
 return (x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081)

# ACES fitted curve in linear display space. A scalar luminance ratio excludes the output sRGB transfer.
func display(hdr:Vector3)->float:
 var input:=Basis(Vector3(.59719,.076,.0284),Vector3(.35458,.90834,.13383),Vector3(.04823,.01566,.83777))
 var output:=Basis(Vector3(1.60475,-.10208,-.00327),Vector3(-.53108,1.10813,-.07276),Vector3(-.07367,-.00605,1.07602))
 var c:=input*hdr*field.env.tonemap_exposure*1.8
 var mapped:=output*Vector3(fit(c.x),fit(c.y),fit(c.z))/fit(field.env.tonemap_white*1.8)
 return LUMA.dot(mapped.clampf(0.,1.))

func source(lamp:DirectionalLight3D)->Vector3:
 var rgb:=lamp.light_color.srgb_to_linear()
 return Vector3(rgb.r,rgb.g,rgb.b)*lamp.light_energy

class Light:
 var way:Vector3
 var beam:Vector3
 var above:Vector3
 var below:Vector3
 var halo:Vector3
 var focus:float
 var fill:Vector3
 var edge:Vector3

func current()->Light:
 var sky:=field.dome
 var l:=Light.new()
 l.way=field.sun.basis.z
 l.beam=source(field.sun)
 l.above=sky.get_shader_parameter("above")
 l.below=sky.get_shader_parameter("below")
 l.halo=sky.get_shader_parameter("sun_glow")
 l.focus=sky.get_shader_parameter("sun_focus")
 l.fill=source(field.fill)
 l.edge=field.moon_tone
 return l

# Frozen reference at 89f1dce1. The daytime arc is sampled at the standard drill hour.
func before(night:bool)->Light:
 var l:=Light.new()
 l.way=Vector3(-.45,.62,-.62).normalized() if night else Vector3(-.43905102,.83316297,-.33626427)
 var tone:=Vector3(.66,.76,1.) if night else Vector3(1.,.9,.76)
 l.beam=tone*(.5 if night else 1.19)
 l.above=Vector3(.34,.42,.6)*.36 if night else Vector3(.52,.55,.6)*.577
 l.below=Vector3(.08,.06,.04)*.36 if night else Vector3(.12,.1,.07)*.577
 l.halo=tone*(.4 if night else 1.1)
 l.focus=24.
 l.fill=Vector3(1.,.62,.38)*(.09 if night else .143)
 return l

func reflection(l:Light,n:Vector3,paint:Vector3)->Vector3:
 var graze:=1.-absf(n.dot(VIEW.normalized()))
 return l.edge*maxf(0.,n.dot(l.way))*graze*graze*(Vector3.ONE+paint)

func shade(l:Light,n:Vector3,paint:Vector3)->float:
 var lit:=maxf(0.,n.dot(l.way))
 var direct:=l.beam*lit+l.fill*maxf(0.,n.dot(field.fill.basis.z))
 # Cosine-weighted sky gradient and a narrow-lobe estimate of the sky hotspot.
 var sky:=l.below.lerp(l.above,.5+n.y/3.)+l.halo*lit*2./(l.focus+2.)
 return display(paint*(direct+sky)+reflection(l,n,paint))

func report(label:String,l:Light)->Vector3:
 var front:=Vector3.BACK
 var rim:=Vector3(-.96,.22,.135).normalized()
 var ground:=shade(l,Vector3.UP,dirt)
 var side:=shade(l,front,paints.walker)
 var top:=shade(l,Vector3.UP,paints.walker)
 var edge:=shade(l,rim,paints.walker)
 var guard:=shade(l,front,paints.guard)
 var hero:=shade(l,front,paints.hero)
 print("headless %-12s ground %.5f side %.5f top %.5f edge %.5f guard %.5f hero %.5f"%[
  label,ground,side,top,edge,guard,hero])
 print("headless ratios ground/side %.3f top/side %.3f edge/side %.3f"%[ground/side,top/side,edge/side])
 check(reflection(l,front,paints.walker)==Vector3.ZERO,"unlit side")
 if l.edge!=Vector3.ZERO:
  check(reflection(l,rim,paints.walker).z>0.,"missing moon edge")
  var old:=before(true)
  check(guard>=shade(old,front,paints.guard) and hero>=shade(old,front,paints.hero),"darker defenders")
 return Vector3(ground,top,edge)/side

func twilight()->void:
 var watch:=Watch.new()
 watch.add_child(watch.hearth)
 watch.world={"field":field}
 var clock:Dictionary
 for line in FileAccess.get_file_as_string("res://data/core/rules.jsonl").split("\n",false):
  var row:Dictionary=JSON.parse_string(line)
  if row.key=="core:climate":clock=row.value.night
 var s:={"wave":1,"endless":false,"waveLimit":2,"night":true,"dawn":0,"next":0}
 var dusk:=int(clock.dusk*20.)
 var previous:=0.
 for i in int(Watch.DUSK_STEPS)+1:
  s.next=dusk-i
  watch.light_clock(s,clock)
  watch.shine(0.)
  check(watch.level>=previous,"dusk reversed")
  previous=watch.level
 check(previous==1.,"not fully dark")
 s.next=dusk*2
 var ray:=field.sun.basis.z
 for i in range(int(Watch.DAWN_STEPS),-1,-1):
  s.dawn=i
  s.night=i>0
  watch.light_clock(s,clock)
  watch.shine(0.)
  check(watch.level<=previous and ray.angle_to(field.sun.basis.z)<.03,"dawn jumped")
  previous=watch.level
  ray=field.sun.basis.z
 check(previous==0. and field.moon_tone==Vector3.ZERO,"edge at dawn")
 watch.free()

func _initialize()->void:
 meshes=JSON.parse_string(FileAccess.get_file_as_string("res://data/geometry.json"))
 paints={"walker":pigment("walker-a",Vector3(1.,1.05,.91)),
  "guard":pigment("guardsman",Vector3(.84,.9,1.)),"hero":pigment("iron-guard",Vector3.ONE)}
 dirt=soil()
 field.env=Environment.new()
 field.sun=DirectionalLight3D.new()
 field.add_child(field.sun)
 field.add_child(field.extras)
 field.daylight()
 var day:=report("before day",before(false))
 var night:=report("before night",before(true))
 field.light(SAMPLE_DAY,0.)
 check(report("day",current()).is_equal_approx(day),"day changed")
 field.light(1.,1.)
 var ratio:=report("night",current())
 check(ratio.x>night.x and ratio.y>night.y and ratio.z>night.z,"night contrast")
 twilight()
 field.free()
 quit(1 if failed else 0)
