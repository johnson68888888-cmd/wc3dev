# Fire and lighting use battle time. There is a single instanced draw for every burning cell and fire bowl.
extends Node3D
const FLAME=preload("res://city/flame.gdshader")
var world
var ink:=ShaderMaterial.new()
var marks:MultiMeshInstance3D
var lamps:=[]
var amount:=-1.
var hour:=-1.
var span:=0.
var until:=0.
var dark:=false
var dome_hour:=-1.
var level:=0.

func prepare(view)->void:
 world=view
 ink.shader=FLAME
 marks=world.batch(QuadMesh.new(),ink,false)
 for i in 14:
  var lamp:=OmniLight3D.new()
  lamp.light_color=Color("#ff9d53")
  lamp.shadow_enabled=false
  lamp.visible=false
  add_child(lamp)
  lamps.append(lamp)

func update(state:Dictionary)->void:
 var rules:Dictionary=world.rules
 var night:Dictionary=rules.climate.night
 var wave_age:float=night.len*20.-state.dawn
 var dusk_left:float=night.dusk*20.-state.next
 if state.night:
  var onset:float=dusk_left if dusk_left>=0 and (state.endless or state.wave<state.waveLimit) else wave_age+night.dusk*20.
  level=clampf(onset/95.,0.,1.)
 else:level=0.
 if state.wave>0 and (state.endless or state.wave<state.waveLimit) and state.dawn<100 and dusk_left<0:
  level=clampf(state.dawn/100.,0.,1.)
 until=-dusk_left
 dark=state.night
 if dark or until<=0.:span=0.
 else:span=maxf(span,until)
 var data:PackedFloat32Array=world.sim.batch(-4)
 world.upload(marks,data)
 var n:=0
 if level>0.:
  for b in state.sites:
   if n>=lamps.size():break
   var d:Dictionary=rules.buildings[b.k]
   if b.progress<1. or not d.light:continue
   var lamp:OmniLight3D=lamps[n]
   lamp.position=Vector3(b.x,b.y+d.height+1.9,b.z)
   lamp.omni_range=d.height*1.6+6.6
   lamp.light_energy=(3.62+sin(state.step*.47+b.x)*.18)*level
   lamp.show()
   n+=1
 for j in range(0,data.size(),16):
  if n>=lamps.size():break
  if data[j+7]>1. and data[j+13]<1.:continue
  if data[j+13]>1. and data[j+12]<1. and j%96>0:continue
  var lamp:OmniLight3D=lamps[n]
  lamp.position=Vector3(data[j+3],data[j+7]+1.2,data[j+11])
  lamp.omni_range=4.8+data[j+12]
  lamp.light_energy=(1.35+sin(state.step*.51+n)*.16)*data[j+15]
  lamp.show()
  n+=1
 for j in range(n,lamps.size()):lamps[j].hide()

func animate(t:float)->void:
 var blow:=Vector2.from_angle(.9+.45*sin(t*.03))
 RenderingServer.global_shader_parameter_set("gale",Vector3(blow.x,blow.y,.68+.26*sin(t*.048)+.19*sin(t*.135)))
 if marks.visible:ink.set_shader_parameter("clock",t*.05)

# The sun crosses the sky between dawn and dusk, a little every frame. A drill without waves keeps a clear forenoon.
func shine(back:float)->void:
 var day:=1. if dark else .32
 if span>0.:day=1.-clampf((until+back)/span,0.,1.)
 if day==hour and level==amount:return
 var turned:bool=absf(day-dome_hour)>.01 or absf(level-amount)>0.
 hour=day
 amount=level
 if turned:dome_hour=day
 RenderingServer.global_shader_parameter_set("dusk",level)
 world.field.light(day,level,turned)
 world.field.env.glow_intensity=lerpf(.5,.62,level)
