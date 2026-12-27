# What lies under the pointer, the cursor that says so, and the ring under a body a click would take.
extends "res://frontier/actions.gd"
# Line art of a 32 px square, drawn over a dark outline so that it reads on any ground.
const CURSORS={"select":["#7fd35a","<path d='M6 12V6h6M20 6h6v6M26 20v6h-6M12 26H6v-6'/>"],
 "attack":["#e5483a","<circle cx='16' cy='16' r='8'/><path d='M16 3V12M16 20V29M3 16H12M20 16H29'/>"],
 "pickup":["#f0c040","<path d='M16 5 26 16 16 27 6 16Z'/>"],
 "target":["#f2d27a","<circle cx='16' cy='16' r='9'/><path d='M16 12V16M16 16V20M12 16H16M16 16H20'/>"],
 "invalid":["#e5483a","<circle cx='16' cy='16' r='10'/><path d='M9 9 23 23'/>"]}
var cursor:="default"
var drawn:={}
var looked:=Vector2.INF
var looks:=0
var pick_us:=0
# The building the pointer rests on, for the note beside it. Quiet for a moment after every press.
var under:={}
var hush:=0

# A building may train more kinds than there are plain keys. The rest take Shift.
const MUSTER=[KEY_Y,KEY_G,KEY_Z,KEY_X,KEY_C,KEY_Q,KEY_W,KEY_E,KEY_R,KEY_D,KEY_A,KEY_V,KEY_B,KEY_N,KEY_F,KEY_T,KEY_U]

# Which of the kinds a building trains this key asks for, or -1.
func recruit(e:InputEventKey)->int:
 if e.shift_pressed:
  var i:=MUSTER.find(ui.Prefs.code_of(e))
  return i+4 if i>=0 else -1
 var id:String=ui.Prefs.action_of(e)
 return int(id.right(1)) if id.begins_with("train") else -1

func chosen()->PackedInt32Array:
 return game.sim.chosen()

# The selection as it is on this side, which may be ahead of the panels.
func men()->int:
 return chosen()[0]

# A body is as easy to hit from afar as from near: 26 of the web client's pixels round it, in metres per metre.
func ease_of()->float:
 return 43.3*tan(deg_to_rad(game.world.cam.fov)*.5)/ui.span.y

func actor_at(p:Vector2,foes:=false)->int:
 var cam:Camera3D=game.world.cam
 return game.sim.hit_actor(cam.global_position,cam.project_ray_normal(p),ease_of(),foes)

# The nearest building the pointer rests on, roof and walls included. The player's own can also be hit by their floor.
func site_at(p:Vector2)->Dictionary:
 var cam:Camera3D=game.world.cam
 var eye:=cam.global_position
 var ray:=cam.project_ray_normal(p)
 var best:=INF
 var found:={}
 for b in game.s.sites:
  var d:Dictionary=ui.plan_for(b.k,b.tier)
  var foot:Vector2=ui.dims(d,b.vertical)
  var box:=AABB(Vector3(b.x-foot.x*.5,b.y-.1,b.z-foot.y*.5),Vector3(foot.x,.1+d.height*(.19+.81*b.progress),foot.y))
  var point=box.intersects_ray(eye,ray)
  if point!=null and eye.distance_squared_to(point)<best:
   best=eye.distance_squared_to(point)
   found=b
 return found

func drop_at(p:Vector2)->int:
 if game.s.items.ground.is_empty() or game.s.leader==null:return -1
 var best:=20.
 var found:=-1
 for g in game.s.items.ground:
  var far:float=game.world.pixel(Vector2(g.p[0],g.p[1]),.58).distance_to(p)
  if far<best:
   best=far
   found=int(g.id)
 return found

func hand()->Array:
 var p:Vector2=ui.pointer
 under={}
 if game.mode!="battle" or game.dialog or ui.clear_view or ui.hit(p)!="" or not ui.on_field(p) or pan or mini_drag:return ["default",0]
 if ui.placing>=0:return ["default" if game.world.signs.plan.reason=="" else "invalid",0]
 if ui.casting>=0:return ["target" if ui.aim_ok else "invalid",0]
 if not ui.intent.is_empty() or ui.marking:return ["target",0]
 if ui.drag:return ["default",0]
 var body:=actor_at(p)
 if body>0:return ["select",body]
 if body<0:return ["attack" if men()>0 else "default",-body]
 if ui.picked_hero() and drop_at(p)>=0:return ["pickup",0]
 var b:=site_at(p)
 under=b
 if b.is_empty() or b.ally and not b.own:return ["default",0]
 if b.hostile:return ["attack" if men()>0 else "default",0]
 return ["select",0]

# Each picture. The search runs when the pointer has moved, else now and then: bodies walk, the selection changes.
func watch()->void:
 looks+=1
 if ui.pointer==looked and looks%8:return
 looked=ui.pointer
 var start:=Time.get_ticks_usec()
 var now:=hand()
 pick_us=Time.get_ticks_usec()-start
 var signs=game.world.signs
 if signs.hover!=now[1]:
  signs.hover=now[1]
  signs.dirty=true
 if now[0]==cursor:return
 cursor=now[0]
 show_cursor()

func show_cursor()->void:
 if cursor=="default" or game.mode!="battle":
  Input.set_custom_mouse_cursor(null)
  return
 var k:=maxf(1.,DisplayServer.screen_get_dpi()/96.)
 if not drawn.has(cursor):
  var art:Array=CURSORS[cursor]
  var img:=Image.new()
  img.load_svg_from_string("<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32' fill='none' stroke-linecap='round' stroke-linejoin='round'><g stroke='#140c08' stroke-width='5'>%s</g><g stroke='%s' stroke-width='2.5'>%s</g></svg>"%[art[1],art[0],art[1]],k)
  drawn[cursor]=ImageTexture.create_from_image(img)
 Input.set_custom_mouse_cursor(drawn[cursor],Input.CURSOR_ARROW,Vector2.ONE*16.*k)
