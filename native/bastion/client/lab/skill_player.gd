# One playhead for the sampled animation, camera, particles and the lab's stereo effects take.
extends AudioStreamPlayer
const Book=preload("res://skills/book.gd")
var tracks:={}
var seconds:=0.
var clock:=-1.
var all:=false
var mute:=false
var dragging:=false
var bar:=Rect2()
var preview_only:=false
var quiet:=false

func prepare(world)->void:
 bus="Effects"
 volume_db=-4.
 preview_only=OS.get_cmdline_user_args().has("qa") and not OS.get_cmdline_user_args().has("listen")
 for key in Book.ROWS:
  var path:String=world.folder+"skill-"+key+".wav"
  tracks[key]=AudioStreamWAV.load_from_file(path)

func reset(id:String)->void:
 stop()
 seconds=0.
 clock=-1.
 dragging=false
 if id.is_empty():
  stream=null
  all=false
 else:stream=tracks[id]

func jump_to(t:float,view)->void:
 stop()
 seconds=clampf(t,0.,view.row.life)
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
 if seconds>=end+.21 and not game.paused:
  if all:
   lab.step_item(1)
   return
  seconds=fposmod(seconds,end+.21)
  stop()
 view.animate(seconds)
 if preview_only or mute or view.world.muted or seconds>=end:
  if playing:stop()
  return
 if game.paused:
  stream_paused=true
  return
 if stream_paused:stream_paused=false
 var rate:float=game.Hud.SPEEDS[game.speed]
 if pitch_scale!=rate:pitch_scale=rate
 if not playing:play(seconds)
 elif absf(get_playback_position()-seconds)>.092:seek(seconds)

func drag(lab,x:float)->void:
 if not lab.game.paused:lab.act("pause")
 dragging=true
 var view=lab.skills
 var fraction:=clampf((x-bar.position.x)/bar.size.x,0.,1.)
 jump_to(view.row.life*fraction,view)

func action(lab,id:String)->bool:
 var view=lab.skills
 match id:
  "studio":view.toggle()
  "tint":
   view.hue=Color(.19,1.65,.64) if view.hue==Color.WHITE else Color.WHITE
   view.draw_at(maxf(0.,view.last_time))
  "replay":
   jump_to(0.,view)
   if lab.game.paused:lab.act("pause")
  "auto":all=not all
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
 var top:=y-(25. if lab.chips_wide(tools)>room else 0.)
 lab.row(tools,x,top,room)
 var w:=minf(room,maxf(676.,lab.chips_wide(tools)-4.))
 var panel:=Rect2(x,top-63.,w,55.)
 lab.frame(panel)
 var label:="%s　　%s"%[row.name,row.note]
 lab.tx(lab.fit(label,w-229.,14),x+13.,top-46.,14,lab.TITLE)
 var readout:="%.2f / %.2f 秒"%[minf(seconds,row.life),row.life]
 lab.rtx(readout,x+w-12.,top-46.,13,lab.INK)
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
 for offset in [0.]+row.after:
  var p:=from.lerp(to,(row.hit+offset)/row.life)
  lab.draw_line(p-Vector2(0,5),p+Vector2(0,5),lab.TITLE,1.55)
 if bar.has_point(lab.pointer):
  var dx:float=lab.pointer.x
  var moment:float=(dx-from.x)/bar.size.x*row.life
  lab.draw_line(Vector2(dx,y-6.),Vector2(dx,y+6.),lab.INK,1.)
  lab.rtx("%.2f 秒"%moment,to.x-112.,y-21.,12,lab.TITLE)
 lab.draw_circle(fill,4.,lab.INK,true,-1.,true)
