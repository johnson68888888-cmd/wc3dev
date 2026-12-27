# Fixed-camera comparison, offline interactive playback and live combat benchmarks.
extends Node3D
const Actors=preload("res://actors.gd")
const Field=preload("res://field.gd")
const Rites=preload("res://rites.gd")
const Trial=preload("res://trial.gd")
const PACKET:=(14096*16+4)*4
const VIEWPOINTS:=[[0,0,180,1.08],[0,0,110,1.02],[0,24,41,.74],[-16,-21,37,.78],[15,-21,33,.7],[27,9,33,.75],[-23,5,43,.77]]
const KEYS:=[KEY_1,KEY_2,KEY_3,KEY_4,KEY_5,KEY_6,KEY_7]
var args:=OS.get_cmdline_user_args()
var mode:=args[0] if args.size()>0 else "watch"
var root:=(args[1] if args.size()>1 else ProjectSettings.globalize_path("res://../../../shots/duel")).replace("\\","/")+"/"
var actors:=Actors.new()
var field:=Field.new()
var camera:=Camera3D.new()
var rites:=Rites.new()
var units:PackedByteArray
var playhead:=0.
var rate:=1.
var idx:=-1
var shot:=0
var pause:=false
var label:Label
var test
var fxlevel:=2

func _ready()->void:
 if args.size()<2 and FileAccess.file_exists("res://../data/scenario.json"):
  root=ProjectSettings.globalize_path("res://../")
 print("SIEGE ",RenderingServer.get_video_adapter_name()," ",RenderingServer.get_current_rendering_method()," ",DisplayServer.window_get_vsync_mode()," ",get_viewport().size)
 add_child(actors)
 actors.setup(root+"data/")
 add_child(field)
 field.build_world(actors)
 add_child(camera)
 camera.fov=40
 camera.near=.5
 camera.far=900
 change_view(0)
 add_child(rites)
 rites.setup(actors.meta,actors)
 units=FileAccess.get_file_as_bytes(root+"data/units.bin")
 if units.size()!=121*PACKET:
  push_error("Missing comparison data")
  get_tree().quit(2)
  return
 show_frame(0.0)
 if mode=="watch":
  set_overlay()
 elif mode=="live":
  test=Trial.new()
  add_child(test)
  test.setup(self,args)
 elif mode=="film" or mode=="check":
  take_pictures()

func change_view(n:int)->void:
 shot=n
 actors.detail(n>0)
 var v:Array=VIEWPOINTS[n]
 var center:=Vector3(v[0],.5,v[1])
 camera.position=Vector3(v[0],sin(v[3])*v[2],v[1]+cos(v[3])*v[2])
 camera.look_at(center,Vector3.UP)

func set_overlay()->void:
 var ui:=CanvasLayer.new()
 add_child(ui)
 label=Label.new()
 ui.add_child(label)
 label.position=Vector2(26,26)
 label.add_theme_font_size_override("font_size",19)
 label.add_theme_constant_override("outline_size",5)
 label.add_theme_color_override("font_outline_color",Color("#11151b"))
 label.add_theme_color_override("font_color",Color("#fff2ce"))

func _unhandled_key_input(event:InputEvent)->void:
 if not event.is_pressed() or event.is_echo():return
 if event.keycode==KEY_ESCAPE:
  get_tree().quit()
  return
 if mode!="watch":return
 if event.keycode in KEYS:change_view(KEYS.find(event.keycode))
 match event.keycode:
  KEY_SPACE:pause=not pause
  KEY_R:playhead=0.
  KEY_H:label.visible=not label.visible
  KEY_S:rate=.5 if rate==1. else 1.
  KEY_F:set_effects((fxlevel+1)%3)
  KEY_RIGHT,KEY_LEFT:
   pause=true
   playhead=clampf(playhead+(.05 if event.keycode==KEY_RIGHT else -.05),0.,6.)

func set_effects(level:int)->void:
 fxlevel=level
 rites.visible=level>0
 field.env.volumetric_fog_enabled=level==2
 rites.detail(level)

func _process(dt:float)->void:
 if mode!="watch":return
 if not pause:playhead=fmod(playhead+dt*rate,6.)
 show_frame(playhead)
 label.text="五灾同击     离线回放     10,000  ×  4,000       %.2f s      %d FPS       %s\n1–7  镜头     空格  暂停     左右  逐步     S  半速     F  特效     R  重放     H  隐藏     Esc  退出"%[playhead,Engine.get_frames_per_second(),["关闭大招特效","基础特效","增强特效"][fxlevel]]

func show_frame(time:float)->void:
 var next:=clampi(ceili(time*20.),0,120)
 if idx!=next:
  idx=next
  actors.unpack(units.slice(idx*PACKET,(idx+1)*PACKET))
 draw_clock(time,next-time*20.)

func draw_clock(time:float,lag:float)->void:
 actors.animate(time,clampf(lag,0.,1.))
 if rites.visible:rites.draw_at(time)

func take_pictures()->void:
 set_effects(2)
 for i in 15:await RenderingServer.frame_post_draw
 var views:=[0,1,2,3,4,5,6] if mode=="film" else [0,1,2,3]
 for view in views:
  change_view(view)
  var dest:=root+"godot"+str(view)+"/"
  DirAccess.make_dir_recursive_absolute(dest)
  var frames=range(121) if mode=="film" and view<2 else [0]+range(16,81)+[120]
  if mode=="check":frames=[0,50,63,68]
  for step in frames:
   show_frame(step*.05)
   for tick in (4 if step==0 else 2):await RenderingServer.frame_post_draw
   var image:=get_viewport().get_texture().get_image()
   if image.save_jpg(dest+"%03d.jpg"%step,.96)!=OK:push_error("capture failed")
   if step==0:print("VIEW ",view," ",image.get_size()," triangles ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)," calls ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME))
 print("SIEGE_OK")
 get_tree().quit()
