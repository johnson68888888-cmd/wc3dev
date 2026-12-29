# Rehearse one source through three full strides on an arc. The lens and the historical trail use the same path.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Source=preload("res://skills/auras/source.gd")
const TURN=.79
const BLEND=.184
const STRIDES=3
const TOUCH=7
const UP=Vector3.UP
var owner:Source
var still:=false

# Append just two poses to the existing rehearsal atlas to crossfade idle and run on body and sword together.
static func transition(bytes:PackedByteArray,spec:Dictionary)->void:
 var step:=int(spec.rows*spec.width*8)
 for f in [60,TOUCH]:bytes.append_array(bytes.slice(f*step,(f+1)*step))

static func progress(t:float)->float:
 var row:Dictionary=Book.aura_data.preview
 return clampf(inverse_lerp(row.after[0],row.after[1],t-row.hit),.0,1.)

static func position(seconds:float)->Vector3:
 var angle:float=TURN*(2.*progress(seconds)-1.)
 var bend:float=.5*Book.aura_data.preview.range/sin(TURN)
 return Vector3(sin(angle)*bend,0.,(cos(angle)-cos(TURN))*bend)

static func frame(lens,seconds:float)->void:
 var enter:=smoothstep(.04,2.13,seconds)
 var move:=smoothstep(1.93,2.93,seconds)-smoothstep(5.29,6.14,seconds)
 var around:=smoothstep(4.87,7.42,seconds)
 var end:=smoothstep(7.74,9.39,seconds)
 var at:=position(seconds)+UP*(.86-.17*enter+.09*move+.14*end)
 var span:=4.31+1.18*enter+1.49*move+.91*around-.84*end
 lens.place(at,span,12.+11.7*enter-8.1*move+15.*around,24.-21.*enter+13.*move-29.*around)

func prime(bank)->void:
 for key in Book.AURAS:
  var sample:Source=bank.source(key,73)
  bank.aura(sample,Vector3.ZERO,.81,1.72)

func route(seconds:float)->Vector3:
 return Vector3.ZERO if still else position(seconds)

func select_cast(view)->void:
 owner=view.bank.source(view.key,73,route)
 for j in view.actor.size():
  for mesh in view.actor[j]:mesh.visible=j==0
 for target in view.targets:target.hide()

func pose(view,seconds:float)->float:
 var row:Dictionary=view.row
 var begin:float=row.hit+row.after[0]
 var end:float=row.hit+row.after[1]
 var edge:=minf(seconds-begin,end-seconds)
 if edge<=-BLEND:return view.idle(seconds-(begin-BLEND if seconds<begin else end+BLEND))
 var crossfade:int=view.moves.settle.offset+view.moves.settle.frames
 if edge<.0:return crossfade+smoothstep(-BLEND,.0,edge)
 return fposmod(TOUCH+19.*STRIDES*progress(seconds),19.)

func draw_at(view,seconds:float)->void:
 if still!=view.player.still:
  still=view.player.still
  owner.restart()
 var row:Dictionary=view.row
 var at:Vector3=view.bank.on_ground(route(seconds))
 var f:=progress(seconds)
 var angle:=PI*.5+TURN*(2.*f-1.)
 var t:float=seconds-row.hit
 var enter:=smoothstep(row.after[0]-.32,row.after[0],t)
 var leave:=smoothstep(row.after[1],row.after[1]+.526,t)
 angle=lerpf(lerpf(.39,angle,enter),-.23,leave)
 var root:=Transform3D(Basis(UP,.39 if still else angle),at)
 var frame_id:float=view.idle(seconds) if still else pose(view,seconds)
 for part in view.actor[0]:
  part.transform=root
  view.roles.present(part,frame_id,Vector3.ONE*1.42)
  part.material_override.set_shader_parameter("glow_power",1.07)
 owner.reduced=view.lens.reduced
 view.bank.aura(owner,at,row.radius,seconds,view.hue,-1. if still else row.hit+row.after[-1])
