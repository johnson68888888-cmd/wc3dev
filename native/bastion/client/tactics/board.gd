# The inspection panel reflects one visible enemy. Only the first selected path is drawn for large formations.
extends "res://frontier/panel.gd"
const ACTIONS=["move","assault","patrol","hold","stop","all","hero","home","idle","idle_all"]
# Places on the 4 × 4 card and the glyph of each order, in the web client's arrangement.
const SPOTS=[0,3,4,2,1,8,12,13,9,10]
const MARKS=["move","attack","patrol","hold","stop","allsol","arm:hero","keep","returnTime","pop"]
const LABELS=["移动","攻击移动","巡逻","坚守","停止","全选部队","选择英雄","指挥中心","闲置士兵","全选闲置"]
const HELP_ORDERS=["直达目的地，途中不停下来交战","指定地面时沿途迎战，指定敌人时集中攻击",
 "在出发点和目的地间往返，沿途迎战","原地攻击，禁止追击","取消后续指令，自由还击",
 "选中全部在场友军","选中英雄并将视角移到英雄身上","选中并回到指挥中心","切换到下一名闲置士兵","选中所有闲置的普通士兵和佣兵"]
var intent:=""
var hostile_ping:=false
var double_pick:=false

func order_color(kind:String)->Color:
 if kind=="move":return UP
 if kind=="patrol":return BLUE
 return EMBER

func squad_bar()->void:
 var slots:Array=state.orders.groups
 var x:=328.
 for i in 9:
  var n:int=slots[i]
  if n==0:continue
  var all_active:bool=state.orders.marked[i]==n
  var box:=Rect2(x,592,44,25)
  note("squad%d"%(i+1),box,["编队 %d    ·    %d 名"%[i+1,n],"单击选择，双击定位，Shift 追加选择","Ctrl 加数字键重新编队，Ctrl + Shift 加数字键追加"])
  plate(box,box.has_point(pointer),all_active)
  tx(str(i+1),x+10,604,12,GOLD,numbers,true)
  tx(str(n),x+29,604,13 if n<1000 else 10,LIGHT if all_active else INK,numbers,true)
  x+=47.

func order_button(i:int)->void:
 var live:bool=i>=5 or state.count>0
 var key:=key_text("idle") if ACTIONS[i]=="idle_all" else key_text(ACTIONS[i])
 if ACTIONS[i]=="idle_all":key="⇧"+key
 order_cell(SPOTS[i],ACTIONS[i],MARKS[i],key,[LABELS[i]+"    "+key,HELP_ORDERS[i]],live,
  ACTIONS[i]==intent or i==3 and state.unit!=null and state.count==1 and state.unit.hold)

# Selecting everyone, the hero or the keep sits beside the small map. The card holds only orders for the troops.
func orders_page()->void:
 for i in 5:order_button(i)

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

func enemy_card(u:Dictionary)->void:
 if u.has("building"):
  fort_card(u)
  return
 var d:Dictionary=rules.units[u.k]
 var caption:String=d.name.get_slice("·",d.name.count("·"))
 var status:="休眠中" if u.asleep else "警戒中"
 if u.cool:status="攻击间隔   %.1f 秒"%(u.cool*.05)
 if u.stun:status="眩晕   %.1f 秒"%(u.stun*.05)
 elif u.fire:status="灼烧   %.1f 秒"%(u.fire*.05)
 var leader:bool=int(u.k) in Ids.lords
 var boss:bool=leader or u.k==Ids.unit("plague-king")
 var side:="灾厄" if leader else ("营地守军" if u.camp else "尸潮")
 if state.company.multiple and state.company.flags[u.seat].city:side="敌方部队" if u.hostile else "友方部队"
 if leader:
  for a in state.war.actors:
   if a.form==Ids.lords.find(int(u.k)) and a.clip>=3:status=rules.war.forms[a.form].clips[a.clip].name
 big_portrait(false,u.k)
 heading(caption,side,EMBER if u.hostile else BLUE)
 hp_line(682,u.hp,u.max,FOE if u.hostile else MANA)
 tx(status,495,722,14,WARM if boss else DIM,title)
 chip("inspect_center","定位",Rect2(375,816,72,26),false,["定位目标","将视角移到该单位身上"])
 columns()
 var atk:=kind_of(d.attack,ATTACKS)
 var arm:=kind_of(d.shield,ARMOURS)
 figure(0,"atk:"+atk,"攻击",str(roundi(u.damage)),"",["攻击 · "+ATTACKS[atk]])
 figure(1,"arm:"+arm,"护甲",measure(snappedf(u.armor,.1)),"",["护甲 · "+ARMOURS[arm]])
 table([["射程",measure(snappedf(u.range,.1))],["移速",measure(snappedf(u.speed,.1))]])
