# The inspection panel reflects one visible enemy. Only the first selected path is drawn for large formations.
extends "res://frontier/panel.gd"
const ACTIONS=["move","assault","patrol","hold","stop","all","hero","home","idle","idle_all"]
const LABELS=["移动","攻击移动","巡逻","坚守","停止","全选部队","选择英雄","指挥中心","闲置士兵","全选闲置"]
var intent:=""
var hostile_ping:=false
var double_pick:=false

func order_color(kind:String)->Color:
 if kind=="move":return UP
 if kind=="patrol":return BLUE
 return EMBER

func foreign_site(mouse:Vector2)->Dictionary:
 var cam:Camera3D=game.world.cam
 var eye:=cam.global_position
 var ray:=cam.project_ray_normal(mouse)
 var best:=INF
 var chosen:Dictionary={}
 for b in game.s.sites:
  if b.own:continue
  var d:=plan_for(b.k,b.tier)
  var foot:=dims(d,b.vertical)
  var box:=AABB(Vector3(b.x-foot.x*.5,b.y,b.z-foot.y*.5),Vector3(foot.x,d.height*(.19+.81*b.progress),foot.y))
  var point=box.intersects_ray(eye,ray)
  if point!=null and eye.distance_squared_to(point)<best:
   best=eye.distance_squared_to(point)
   chosen=b
 return chosen

func fort_marks()->void:
 var hover_id:=0
 if placing<0 and casting<0 and on_field(pointer) and not game.dialog:
  hover_id=int(foreign_site(pointer).get("id",0))
 var inspected:int=state.orders.inspect.id if state.orders.inspect!=null else 0
 for b in state.sites:
  if b.own or (b.id!=hover_id and b.id!=state.orders.target and b.id!=inspected):continue
  var d:=plan_for(b.k,b.tier)
  var color:Color=EMBER if b.hostile else BLUE
  var p:=Vector2(b.x,b.z)
  outline(p,dims(d,b.vertical),color)
  var pt:Vector2=map_view.pixel(p,d.height*(.19+.81*b.progress)+.34)
  var label:String=d.name
  if b.id==state.orders.target:label="集火  ·  "+label
  elif b.hostile and state.count>0 and intent in ["","assault"]:label+=("    左键集火" if intent=="assault" else "    右键集火")
  else:label=("敌方  ·  " if b.hostile else "友方  ·  ")+label
  var w:=body.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+24.
  draw_rect(Rect2(pt.x-w*.5,pt.y-34,w,31),Color("#100c09ec"))
  tx(label,pt.x,pt.y-19,15,color,body,true)
  bar(Rect2(pt.x-41,pt.y,82,9),b.hp/b.max,color)

func order_marks()->void:
 fort_marks()
 if not intent.is_empty():
  var x:=clampf(pointer.x,139.,wide-139.)
  var y:=clampf(pointer.y+40.,100.,tall-310.)
  var caption:String=LABELS[ACTIONS.find(intent)]
  var color:=order_color(intent)
  draw_rect(Rect2(x-121,y-16,242,33),Color("#0e0b09e5"))
  tx(caption+"    左键确认    右键取消",x,y,15,color,body,true)
  draw_arc(pointer,13.,0.,TAU,32,color,1.5,true)
  for delta in [Vector2.UP,Vector2.DOWN,Vector2.LEFT,Vector2.RIGHT]:
   draw_line(pointer+delta*7.,pointer+delta*18.,color,1.5)
 if not state.orders.line.is_empty() and (state.orders.line.size()>1 or Input.is_key_pressed(KEY_SHIFT) or game.paused):
  var p:Vector2=map_view.pixel(Vector2(state.orders.center[0],state.orders.center[1]),.17)
  for a in state.orders.line:
   var q:Vector2=map_view.pixel(Vector2(a[1],a[2]),.17)
   var color:=order_color(a[0])
   if p.distance_to(q)>3.:draw_dashed_line(p,q,Color(color,.72),1.5,8.)
   jewel(q.x,q.y,6,color)
   p=q
 var focus=state.orders.inspect
 if focus!=null and not focus.has("building"):
  var loc:=Vector2(focus.pos[0],focus.pos[1])
  var radius:float=clampf(rules.units[focus.k].body*1.55,.45,4.6)
  var points:=PackedVector2Array()
  for j in 33:points.append(map_view.pixel(loc+Vector2.from_angle(j*TAU/32.)*radius,.09))
  draw_polyline(points,EMBER if focus.hostile else BLUE,1.6,true)

func fort_card(b:Dictionary)->void:
 var d:Dictionary=rules.buildings[b.k]
 big_portrait(true,b.k)
 heading(d.name,"敌方建筑" if b.hostile else "友方建筑",EMBER if b.hostile else BLUE)
 hp_line(682,b.hp,b.max,FOE if b.hostile else MANA)
 if b.hostile:tx("选中部队后右键集火",495,722,13,DIM)
 chip("inspect_center","定位",Rect2(375,816,72,26))
 columns()
 var row:=0
 if b.damage>0:
  var atk:=kind_of(d.attack,ATTACKS)
  figure(0,"atk:"+atk,"攻击",str(roundi(b.damage)),"",["攻击 · "+ATTACKS[atk]])
  row=1
 var arm:=kind_of(d.shield,ARMOURS)
 figure(row,"arm:"+arm,"护甲",measure(snappedf(b.armor,.1)),ARMOURS[arm])
 var facts:=[["状态","完好" if b.ready else "在建"],["驻兵",str(int(b.crew))]]
 if b.damage>0:facts.append(["射程",measure(snappedf(b.range,.1))])
 table(facts,719. if row==1 else 686.)
