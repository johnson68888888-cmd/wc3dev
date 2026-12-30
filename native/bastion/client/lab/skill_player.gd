# One playhead for the sampled animation, camera, particles and the lab's stereo effects take.
extends AudioStreamPlayer
const Book=preload("res://skills/book.gd")
var tracks:={}
var beds:={}
var seconds:=0.
var clock:=-1.
var all:=false
var mute:=false
var dragging:=false
var bar:=Rect2()
var preview_only:=false
var quiet:=false
var still:=false

func prepare(world)->void:
 bus="Effects"
 volume_db=-4.
 preview_only=OS.get_cmdline_user_args().has("qa") and not OS.get_cmdline_user_args().has("listen")
 for key in Book.ROWS.keys()+Book.AURAS.keys()+Book.Flight.keys:
  var path:String=world.folder+"skill-"+key
  tracks[key]=AudioStreamWAV.load_from_file(path+".wav")
  if key in Book.AURAS:
   var loop:=AudioStreamWAV.load_from_file(path+"-idle.wav")
   loop.loop_end=roundi(loop.get_length()*loop.mix_rate)
   loop.loop_mode=AudioStreamWAV.LOOP_FORWARD
   beds[key]=loop

func reset(id:String)->void:
 stop()
 if id not in Book.AURAS:still=false
 if not still:seconds=0.
 clock=-1.
 dragging=false
 if id.is_empty():
  stream=null
  all=false
 else:stream=beds[id] if still else tracks[id]

func jump_to(t:float,view)->void:
 stop()
 seconds=maxf(t,.0) if still else clampf(t,0.,view.row.life)
 view.fixed=-1.
 view.draw_at(seconds)

func update(view,lab)->void:
 var game=lab.game
 var now:float=game.shown*.05
 var advance:=0. if clock<0. or game.paused else maxf(0.,now-clock)
 clock=now
 if view.fixed>=0.:
  stop()
  seconds=view.fixed
  view.animate(view.fixed)
  return
 seconds+=advance
 var end:float=view.row.life
 if not still and seconds>=end+.21 and not game.paused:
  if all:
   lab.step_item(1)
   return
  seconds=fposmod(seconds,end+.21)
  stop()
 view.animate(minf(seconds,end) if view.flight.visible else seconds)
 if preview_only or mute or view.world.muted or (not still and seconds>=end):
  if playing:stop()
  return
 if game.paused:
  stream_paused=true
  return
 if stream_paused:stream_paused=false
 var rate:float=game.Hud.SPEEDS[game.speed]
 if pitch_scale!=rate:pitch_scale=rate
 var at:float=fposmod(seconds-view.row.hit,stream.get_length()) if still else seconds+view.row.get("start",.0)
 if not playing:play(at)
 elif absf(get_playback_position()-at)>.092:seek(at)

func drag(lab,x:float)->void:
 if not lab.game.paused:lab.act("pause")
 dragging=true
 var view=lab.skills
 var fraction:=clampf((x-bar.position.x)/bar.size.x,0.,1.)
 jump_to(view.row.life*fraction,view)

func hotkey(lab,index:int)->bool:
 var v=lab.skills
 if v.orders.supports(v.key) and index<5:lab.act("band%d"%index)
 elif v.flight.visible and index<6:lab.act("chapter%d"%(index+1))
 elif v.key in Book.AURAS:
  if index<Book.AURAS.size():lab.choose(lab.leaf,lab.shelf,index)
 else:return false
 return true

func action(lab,id:String)->bool:
 var view=lab.skills
 if view.orders.respond(lab,id):return true
 if view.flight.visible and view.flight.panel.respond(lab,id):return true
 match id:
  "studio":view.toggle()
  "tint":
   view.hue=Color(.19,1.65,.64) if view.hue==Color.WHITE else Color.WHITE
   view.draw_at(maxf(0.,view.last_time))
  "replay":
   jump_to(0.,view)
   if lab.game.paused:lab.act("pause")
  "auto":
   if still:
    still=false
    stream=tracks[view.key]
    jump_to(.0,view)
   all=not all
  "stay":
   if view.key not in Book.AURAS:return false
   still=not still
   stream=beds[view.key] if still else tracks[view.key]
   all=false
   dragging=false
   jump_to(view.row.hit+1. if still else .0,view)
  "mute":
   mute=not mute
   if mute:stop()
  "quiet":
   quiet=not quiet
   view.lens.reduced=quiet
   view.draw_at(maxf(0.,view.last_time))
  "prev","next":
   if not lab.game.paused:lab.act("pause")
   jump_to(seconds+(-1. if id=="prev" else 1.)/60.,view)
  _:return false
 return true

func controls(lab,x:float,y:float,room:float,tools:Array)->void:
 var view=lab.skills
 var row:Dictionary=view.row
 tools[4]=["tint","换色",view.hue!=Color.WHITE]
 tools.insert(3,["auto","轮播 A",all])
 tools.insert(6,["studio","演示镜头 C",view.studio])
 tools.insert(8,["mute","静音 M",mute])
 tools.insert(9,["quiet","减闪 F",quiet])
 if view.key in Book.AURAS:
  tools.insert(4,["stay","原地常驻 G",still,false,["原地常驻","固定站位和镜头，持续显示光环。关闭后重播行进演示。"]])
 var top:=y-(25. if lab.chips_wide(tools)>room else 0.)
 lab.row(tools,x,top,room)
 var w:=minf(room,maxf(676.,lab.chips_wide(tools)-4.))
 var panel:=Rect2(x,top-42. if still else top-63.,w,34. if still else 55.)
 if view.flight.visible:view.flight.panel.chapters(lab,x,panel.position.y,w,seconds)
 lab.frame(panel)
 var label:="%s　　%s"%[row.name,row.note]
 var middle:=panel.position.y+17.
 lab.tx(lab.fit(label,w-(156. if view.flight.visible else 229.),14),x+13.,middle,14,lab.TITLE)
 var readout:="常驻　%.2f 秒"%seconds if still else "%.2f / %.2f 秒"%[minf(seconds,row.life),row.life]
 lab.rtx(readout,x+w-12.,middle,13,lab.INK)
 if still:
  bar=Rect2()
  return
 bar=Rect2(x+14.,top-35.,w-28.,20.)
 lab.note("time",bar)
 draw_progress(lab,row)

func draw_progress(lab,row:Dictionary)->void:
 var y:=bar.get_center().y
 var from:=Vector2(bar.position.x,y)
 var to:=Vector2(bar.end.x,y)
 var u:=clampf(seconds/row.life,0.,1.)
 var fill:=from.lerp(to,u)
 lab.draw_line(from,to,Color(lab.DIM,.51),3.)
 lab.draw_line(from,fill,lab.GOLD,3.)
 var wings:=row.has("markers")
 for offset in (row.markers if wings else [0.]+row.after):
  var p:=from.lerp(to,(offset if wings else row.hit+offset)/row.life)
  lab.draw_line(p-Vector2(0,5),p+Vector2(0,5),lab.TITLE,1.55)
 if bar.has_point(lab.pointer):
  var dx:float=lab.pointer.x
  var moment:float=(dx-from.x)/bar.size.x*row.life
  lab.draw_line(Vector2(dx,y-6.),Vector2(dx,y+6.),lab.INK,1.)
  lab.rtx("%.2f 秒"%moment,to.x-112.,y-21.,12,lab.TITLE)
 lab.draw_circle(fill,4.,lab.INK,true,-1.,true)
