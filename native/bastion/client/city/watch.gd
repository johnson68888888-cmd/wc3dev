# Track active fires and fading ashes in battle time for fire/hearth.gd.
extends Node3D
const Hearth=preload("res://fire/hearth.gd")
const Surface=preload("res://fire/surface.gd")
# How the simulation marks a burning tree and open ground (climate/mod.rs): height and spread.
const TREE_MARK=4.5
const GROUND_MARK=.92
# Seconds the ground stays black after its fire.
const ASHES=8.
const DUSK_STEPS=95.
const DAWN_STEPS=100.
var world
var hearth:=Hearth.new()
var last_marks:=PackedFloat32Array()
var last_sites:=0
var last_step:=0
# Burning cells and houses: when their strength changed, from what to what.
var known:={}
var still:=PackedFloat32Array()
var soil:=PackedFloat32Array()
var warm:=[]
var exhibit:=[]
var cooling:=false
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
 add_child(hearth)
 hearth.prepare(view)
 for i in 14:
  var lamp:=OmniLight3D.new()
  lamp.light_color=Color("#ff9d53")
  lamp.shadow_enabled=false
  lamp.visible=false
  add_child(lamp)
  lamps.append(lamp)

func light_clock(state:Dictionary,night:Dictionary)->void:
 var wave_age:float=night.len*20.-state.dawn
 var dusk_left:float=night.dusk*20.-state.next
 if state.night:
  var onset:float=dusk_left if dusk_left>=0 and (state.endless
   or state.wave<state.waveLimit) else wave_age+night.dusk*20.
  level=smoothstep(0.,DUSK_STEPS,onset)
 else:level=0.
 if state.wave>0 and (state.endless or state.wave<state.waveLimit) and state.dawn<DAWN_STEPS and dusk_left<0:
  level=smoothstep(0.,DAWN_STEPS,state.dawn)
 until=-dusk_left
 dark=state.night
 if dark or until<=0.:span=0.
 else:span=maxf(span,until)

func update(state:Dictionary)->void:
 var rules:Dictionary=world.rules
 light_clock(state,rules.climate.night)
 tend(state)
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
 for heat in warm:
  if n>=lamps.size():break
  # A wide fire is one broad light over its middle, not one for each cell.
  var lamp:OmniLight3D=lamps[n]
  lamp.position=heat[0]
  lamp.omni_range=heat[1]
  lamp.light_energy=heat[2]*lerpf(.45,1.,level)*(1.+sin(state.step*.51+n)*.09+sin(state.step*1.37+n*2.)*.06)
  lamp.show()
  n+=1
 for j in range(n,lamps.size()):lamps[j].hide()

func animate(t:float)->void:
 var blow:=Vector2.from_angle(.9+.45*sin(t*.03))
 RenderingServer.global_shader_parameter_set("gale",Vector3(blow.x,blow.y,.68+.26*sin(t*.048)+.19*sin(t*.135)))
 hearth.animate(t*.05,world.rewind)

# The sun crosses the sky between dawn and dusk, a little every frame. A drill without waves keeps a clear forenoon.
func shine(back:float)->void:
 # Cross into the morning arc under full moonlight, before the sun starts to return.
 var day:=(0. if until>0. else 1.) if dark else .32
 if span>0.:day=1.-clampf((until+back)/span,0.,1.)
 if day==hour and level==amount:return
 var turned:bool=absf(day-dome_hour)>.01 or absf(level-amount)>0.
 hour=day
 amount=level
 if turned:dome_hour=day
 RenderingServer.global_shader_parameter_set("dusk",level)
 world.field.light(day,level,turned)

func tend(state:Dictionary)->void:
 var step:int=state.step
 # Another match, or one loaded from a save, starts without the ashes of this one.
 if step<last_step or step>last_step+200:
  known.clear()
  last_marks=PackedFloat32Array()
  last_sites=0
 last_step=step
 var marks:PackedFloat32Array=world.sim.batch(-4)
 var sites:=hash([state.sites.map(func(b):return b.burning and b.progress>=1.),world.works.spirit.state,exhibit])
 # Ground that has gone cold is taken away once in a while.
 if marks!=last_marks or sites!=last_sites or cooling and step%20==0:
  last_marks=marks
  last_sites=sites
  gather(state,marks,step*.05)
 var rows:=still.duplicate()
 bodies(rows)
 world.works.spirit.loads(rows)
 hearth.show_rows(rows,soil)

const SIDES=[Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]
# The rows of a cell are kept until its strength or one of its neighbours changes.
func stir(cell:Vector2i)->void:
 for side in SIDES:
  var o:Array=known.get(cell+side,[])
  if o.size()>5:o[5]=null

# Since when a fire has this strength, and what it was before.
func remember(key,strength:float,now:float)->Array:
 var m:Array=known.get(key,[])
 if m.is_empty():
  m=[now,strength,0.,last_step]
  known[key]=m
 elif m[1]!=strength:
  m[2]=m[1]
  m[1]=strength
  m[0]=now
 m[3]=last_step
 return m

func gather(state:Dictionary,marks:PackedFloat32Array,now:float)->void:
 still=PackedFloat32Array()
 soil=PackedFloat32Array()
 var heats:={}
 var housed:={}
 for b in state.sites:
  if not b.burning or b.progress<1.:continue
  var rec:Dictionary=world.works.sites.get(b.id,{})
  if rec.is_empty() or not rec.done:continue
  housed[Vector2(b.x,b.z)]=true
  house(b,rec,now,heats)
 if not exhibit.is_empty():
  var mount:Dictionary=exhibit[1]
  bowl(exhibit[0]+Vector3.UP*mount.height,2.*mount.spread+.3,mount.size,1.,heats)
 var open:=fire_marks(marks,now,heats,housed)
 ground_fires(open,heats)
 cool_ashes(now)
 still.append_array(world.works.spirit.fires)
 # One light for each patch of ground five metres across, the nearest first.
 warm.clear()
 for h in heats.values():
  var at:Vector3=h[0]/h[1]
  warm.append([at,5.5+minf(h[1],6.)*.55,1.5*sqrt(minf(h[1],7.)),Vector2(at.x,at.z).distance_squared_to(world.focus)])
 warm.sort_custom(func(a,b):return a[3]<b[3])

func fire_marks(marks:PackedFloat32Array,now:float,heats:Dictionary,housed:Dictionary)->Array:
 var open:=[]
 for j in range(0,marks.size(),16):
  var p:=Vector3(marks[j+3],marks[j+7],marks[j+11])
  var tall:=marks[j+12]
  var wide:=marks[j+13]
  var strength:=marks[j+15]
  if absf(tall-GROUND_MARK)<.001:
   var cell:=Vector2i(floori(p.x),floori(p.z))
   var m:Array=known.get(cell,[])
   if m.is_empty() or m[1]!=strength:
    if m.is_empty() or m[1]==0.:stir(cell)
    m=remember(cell,strength,now)
    m.resize(7)
    m[4]=p
    m[5]=null
   m[3]=last_step
   open.append([cell,m])
  elif tall==TREE_MARK:
   var m:=remember(Vector2(p.x,p.z),strength,now)
   var seed:=fposmod(p.x*3.7+p.z*1.9,97.)
   Hearth.put(still,Hearth.TREE,p-Vector3.UP*.25,1.25,4.1+.6*sin(seed),m[1],m[2],m[0],seed)
   Hearth.put(soil,Hearth.TREE,p,.62,1.,m[1],m[2],m[0],seed)
   warmth(heats,p+Vector3.UP*1.6,1.6*strength)
  elif not (housed.has(Vector2(p.x,p.z)) and wide>.95):
   bowl(p,wide,tall,strength,heats)
 return open

func bowl(p:Vector3,wide:float,tall:float,strength:float,heats:Dictionary)->void:
 Hearth.put(still,Hearth.BOWL,p-Vector3.UP*.06,wide*.33,tall*.92,strength,strength,-9.,fposmod(p.x*3.7+p.z*1.9,97.))
 warmth(heats,p+Vector3.UP*.7,1.8*strength)

func ground_fires(open:Array,heats:Dictionary)->void:
 # Fire stands higher where it is surrounded by fire, and lies low along its rim.
 for row in open:
  var cell:Vector2i=row[0]
  var m:Array=row[1]
  var p:Vector3=m[4]
  warmth(heats,p+Vector3.UP*.8,.62*m[1])
  if m[5]!=null:
   still.append_array(m[5])
   soil.append_array(m[6])
   continue
  var deep:=0
  for side in SIDES:
   var o:Array=known.get(cell+side,[])
   if o.size()>0 and o[3]==last_step:deep+=1
  var seed:=fposmod(cell.x*3.71+cell.y*7.93,97.)
  var fire:=PackedFloat32Array()
  var bed:=PackedFloat32Array()
  Hearth.put(fire,Hearth.GROUND,p,.74,.36+.07*deep,m[1],m[2],m[0],seed)
  Hearth.put(bed,Hearth.GROUND,p,.58,1.,m[1],m[2],m[0],seed)
  m[5]=fire
  m[6]=bed
  still.append_array(fire)
  soil.append_array(bed)

func cool_ashes(now:float)->void:
 cooling=false
 for key in known.keys():
  var m:Array=known[key]
  if m[3]==last_step:continue
  if m[1]>0.:
   m[2]=m[1]
   m[1]=0.
   m[0]=now
   if key is Vector2i:stir(key)
  if now-m[0]>ASHES or not key is Vector2i:
   known.erase(key)
   continue
  cooling=true
  var p:Vector3=m[4]
  Hearth.put(soil,Hearth.GROUND,p,.58,1.,0.,m[2],m[0],0.)

func warmth(heats:Dictionary,p:Vector3,power:float)->void:
 if power<=0.:return
 var spot:=Vector2i(floori(p.x*.2),floori(p.z*.2))
 var h:Array=heats.get(spot,[])
 if h.is_empty():heats[spot]=[p*power,power]
 else:
  h[0]+=p*power
  h[1]+=power

# Fire on its roof and along its walls, more places the larger it is.
func house(b:Dictionary,rec:Dictionary,now:float,heats:Dictionary)->void:
 var m:=remember("house%d"%int(b.id),1.,now)
 var d:Dictionary=world.rules.buildings[b.k]
 var spots:=Surface.points(world.works.forms,rec.pieces[0].part)
 var n:=mini(spots.size(),clampi(2+int(d.width*d.depth*1.7),3,14))
 for i in n:
  var q:Array=spots[i]
  var size:=clampf(.42+.16*d.width,.5,.95)*(.75+.5*fposmod(i*.618,1.))
  var way:Vector3=rec.node.basis*q[1]
  Hearth.put(still,Hearth.WALL,world.works.spirit.spot(rec,q[0]),size*.62,size*1.75,m[1],m[2],m[0]+i*.13,
   fposmod(b.x*3.7+b.z+i*5.3,97.),way.normalized())
 warmth(heats,rec.node.position+Vector3.UP*(rec.top*.8+.6),2.6)

# Whoever is on fire carries it along. Seen from high up a burning body is only its embers.
func bodies(rows:PackedFloat32Array)->void:
 if world.detail()>1:return
 var room:=260
 for k in world.sim.active_batches():
  # Only those near the camera, cut out by the simulation library: a whole army takes too long to look through.
  var buf:PackedFloat32Array=world.sim.nearby(k,world.focus,world.reach(),world.cam.position,Vector2(0.,1e5))
  var d:Dictionary=world.rules.units[k]
  for i in range(15,buf.size(),16):
   # The low sixteen of this number are twice the state and the flash of a blow. 3 is on fire.
   if (int(buf[i])&15)>>1!=3:continue
   var j:=i-15
   var size:float=buf[j+5]
   var tall:float=d.height*size
   Hearth.put(rows,Hearth.BODY,Vector3(buf[j+3],buf[j+7],buf[j+11]),tall*.1,tall,1.,1.,-9.,fposmod((i>>4)*7.31+k*3.1,
    97.),Vector3.UP,Vector2(buf[i-2],buf[i-1]))
   room-=1
   if room==0:return
