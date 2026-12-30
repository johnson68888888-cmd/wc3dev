# The horde owns a separate submission boundary because the hero bank may be asleep for this entire cast.
extends "res://skills/pool.gd"
const Reversal=preload("res://deeds/father/reversal.gd")
const Clock=preload("res://skills/clockwork.gd")
const Parts=preload("res://deeds/father/parts.gd")
const Fracture=preload("res://deeds/father/fracture.gd")
const Echoes=preload("res://deeds/echoes.gd")
const Body=preload("res://deeds/drawn_body.gd")
const Haul=preload("res://deeds/haul.gd")
const FULL=1
const CLOCKS=3
const ECHOES=Echoes.COPIES
const FEW=4
const VOLUME=18.
var none:=PackedFloat32Array()
var muster:=preload("res://deeds/muster.gd").new()
var vigil:=preload("res://deeds/father/unsealed.gd").new()
var clocks:Array[Reversal]=[]
var echoes:=Echoes.new()
var smoke:=Echoes.new()
var hooks:Array[Haul]=[]
var tick:=-1
var source:={}
var submitted:={}
var eye:=Transform3D.IDENTITY
var levels:=PackedInt32Array()
var bars:=PackedFloat32Array()
var rings:=PackedFloat32Array()
var marked:=-1
var mode:=-1
var prepared_marks:=false
var idle:=true
var hauling:=false
var margin:=Vector3.ZERO

func equip(host)->void:
 world=host
 sea=false
 add_child(dragon)
 fibre=world.visual.rites.fibre
 height_field=world.visual.height_field
 var iron=preload("res://deeds/father/antique.gdshader")
 await host.breathe()
 for key in Parts.PAIRS:
  var glass:bool=key=="crystal"
  layer(key,Parts.taken(key),preload("res://skills/hourwork.gdshader") if glass else iron,
   CLOCKS+1 if key=="dialbreak" else 28,int(glass),Parts.taken(key,true))
  if glass:Clock.sweep_layer(self)
  await host.breathe()
 Fracture.train(batches.bridge.material_override)
 await host.breathe()
 Reversal.Stand.Rewind.volume(self)
 preload("res://deeds/father/fault.gd").new().setup(self)
 for i in CLOCKS:clocks.append(Reversal.new())
 await host.breathe()
 echoes.equip(self)
 await host.breathe()
 smoke.equip(self,true)
 await host.breathe()
 Haul.Chains.forge(self,true)
 await host.breathe()
 Haul.Barb.new().setup(self,Haul.MAXIMUM)
 for i in Haul.MAXIMUM:hooks.append(Haul.new())

# Project the shared unit box once, including its contribution to homogeneous depth.
func culled(p:Vector3,r:float)->bool:
 if not projected:
  var cam:Camera3D=world.cam
  clip=cam.get_camera_projection()*Projection(cam.get_camera_transform().affine_inverse())
  projected=true
  var span:=clip.x.abs()+clip.y.abs()+clip.z.abs()
  margin=Vector3(span.x+span.w,span.y+span.w,span.w)
 var q:=clip*Vector4(p.x,p.y,p.z,1.)
 return absf(q.x)>q.w+margin.x*r or absf(q.y)>q.w+margin.y*r or q.w< -margin.z*r

func refresh()->void:
 if tick!=world.current.step:
  tick=world.current.step
  source.clear()
  levels.clear()
  submitted.clear()
 if eye!=world.last_eye:
  eye=world.last_eye
  submitted.clear()

func batch(k:int)->PackedFloat32Array:
 if not source.has(k):source[k]=world.sim.batch(k)
 return source[k]

# One partition per affected kind per packet, including the separate shadow list.
func split(k:int)->Array:
 if not submitted.has(k):
  var forms:Array=world.roster[k]
  var sizes:PackedInt32Array=world.sim.split_crowd(k,world.rules.units[k].height,forms.size())
  var draws:=[sizes]
  for i in forms.size():draws.append(world.sim.crowd_rows(i) if sizes[i] else PackedFloat32Array())
  submitted[k]=draws
 return submitted[k]

func find_body(actor:Body,p:Vector2)->bool:
 if levels.is_empty():levels=world.sim.active_batches()
 for k in levels:
  var buf:=batch(k)
  var i:=Body.locate(buf,p)
  if i<0 or not Body.alive(buf[i+12]):continue
  actor.capture(world,k,p,buf,i)
  return true
 return false

func prepare_marks()->void:
 if world.hide_marks or prepared_marks:return
 prepared_marks=true
 if world.signs.rings.visible:rings=world.sim.rings(world.signs.hover)
 elif not rings.is_empty():rings.clear()
 if marked!=world.current.step or mode!=world.signs.bar_mode:
  marked=world.current.step
  mode=world.signs.bar_mode
  bars=world.sim.bars(mode)

func present(rows:PackedFloat32Array)->void:
 var empty:=rows.is_empty() and muster.waiting.is_empty()
 if empty and idle:return
 idle=empty
 refresh()
 prepared_marks=false
 begin()
 if not muster.waiting.is_empty() or echoes.previous:
  echoes.begin(muster.MANY)
  if not muster.waiting.is_empty():muster.draw(self)
  echoes.finish()
 smoke.begin(ECHOES)
 for dial in clocks:dial.active=false
 if hauling:
  for hook in hooks:hook.active=false
 var now:float=(world.current.step-world.rewind)*Haul.STEP
 var chains:=0
 var j:=0
 var drawn:=0
 while j<rows.size():
  var next:=j+Reversal.SIZE
  if int(rows[j])==0:
   next+=ceili(rows[j+11]/4.)*Reversal.SIZE
   var q:=Vector3(rows[j+3],.0,rows[j+4])
   if drawn<CLOCKS and not culled(on_ground(q),VOLUME):
    smoke.index=drawn
    var picked:=clock_at(q)
    picked.draw(self,rows,j,drawn>=FULL)
    drawn+=1
  elif int(rows[j])==1:vigil.appear(self,rows,j)
  elif int(rows[j])==2 and chains<Haul.MAXIMUM:
   var hand:=Vector3(rows[j+2],rows[j+3],rows[j+4])
   var end:=Vector3(rows[j+5],hand.y,rows[j+6])
   if not Haul.outside(self,hand,end):
    var hook:=hook_for(int(rows[j+1]))
    if hook:
     hook.draw(self,rows,j,chains>=Haul.FULL,now)
     chains+=1
  j=next
 for dial in clocks:
  if not dial.active:dial.date=-1
 if chains or hauling:scatter(chains,now)
 smoke.travel()
 smoke.finish()
 finish()

func scatter(chains:int,now:float)->void:
 hauling=chains>0
 for hook in hooks:
  if hook.scatter(self,now):
   idle=false
   hauling=true

func hook_for(id:int)->Haul:
 var free:Haul
 for hook in hooks:
  if hook.owner==id:return hook
  if hook.owner<0:free=hook
 return free

func clock_at(q:Vector3)->Reversal:
 var free:Reversal
 for dial in clocks:
  if dial.active:continue
  if is_equal_approx(q.x,dial.centre.x) and is_equal_approx(q.z,dial.centre.z):return dial
  if not free or dial.date<free.date:free=dial
 return free
