# The small map with everything drawn on it, the row of small buttons above it and the squads' tags.
extends "res://console/top.gd"
const CAMP_INK=[Color("#9bdc6e"),Color("#ffd27a"),Color("#f0704f")]
const BONE_NAME=Color("#d4d4ce")
var radar_box:=Rect2(62,639,249,249)

func radar_at(x:float,z:float)->Vector2:
 return radar_box.get_center()+Vector2(x,z)*radar_box.size/map_view.span

func radar()->void:
 well(Rect2(58,635,257,257))
 MAP=window_box(radar_box)
 draw_rect(radar_box,Color("#070605"))
 draw_texture_rect(map_view.minimap,radar_box,false)
 rim(radar_box.grow(1.),Color(GOLD,.6))
 note("map",radar_box)
 approach_arrows()
 for c in state.console.packs:camp_ring(radar_at(c[0],c[1]),CAMP_INK[mini(int(c[2]),2)],4. if c[3] else 3.4,c[3])
 var rows:Array=map_view.field.monuments.rows if map_view.field.monuments else []
 for i in mini(rows.size(),state.outposts.size()):
  var own:bool=state.outposts[i][0]==1
  var chest:bool=rows[i].kind=="cache"
  if chest and own:continue
  var p:=radar_at(rows[i].x,rows[i].z)
  jewel(p.x,p.y,4.6,Color(0,0,0,.67))
  jewel(p.x,p.y,3.6,Color("#ffcf4a") if chest else (Color("#6cc8ff") if own else Color("#e8e2d0")))
 for row in state.get("chapter",{}).get("rows",[]):
  if row.nest==null:continue
  var p:=radar_at(row.nest[0],row.nest[1])
  var ink:Color=EMBER if row.soon else WARM
  jewel(p.x,p.y,4.,ink)
  if row.fate in ["grows","barred"]:draw_arc(p,6.+sin(state.step*.2),0.,TAU,20,ink,1.2,true)
 var great:Array=state.ancients.map(func(a):return [a.p,a.ally])
 for a in state.war.actors:
  if a.hp>0:great.append([a.p,false])
 if state.console.king!=null:great.append([state.console.king.p,false])
 for g in great:
  var p:=radar_at(g[0][0],g[0][1])
  draw_rect(Rect2(p-Vector2(3.,3.),Vector2(6,6)),Color(0,0,0,.7))
  draw_rect(Rect2(p-Vector2(2.2,2.2),Vector2(4.4,4.4)),Color("#6cc8ff") if g[1] else EMBER)
 realm_names()
 for a in alarms:
  var age:float=(state.step-a[1])*.05
  if age>8.:continue
  var p:=radar_at(a[0].x,a[0].y)
  draw_arc(p,7.5*(.3+fmod(age,1.)),0.,TAU,28,EMBER,1.4,true)
 view_frame()

func approach_arrows()->void:
 var brief=state.console.fronts
 if brief==null or state.trial or state.heavy:return
 for line in brief.paths:
  var live:bool=line.status==3
  var ink:=EMBER if live else (WARM if line.status==2 else Color(TITLE,.68))
  var points:=PackedVector2Array()
  for p in line.path:points.append(radar_at(p[0],p[1]))
  if points.size()<2:continue
  draw_polyline(points,Color(Color.BLACK,.62),4.3 if live else 3.,true)
  draw_polyline(points,ink,2.2 if live else 1.25,true)
  var start:=points[0]
  var end:=points[mini(points.size()-1,5)]
  if start.distance_to(end)<4.:end=points[-1]
  if start.distance_to(end)<4.:continue
  var v:Vector2=(end-start).normalized()
  var normal:Vector2=v.orthogonal()
  var tip:=start+v*6.
  var left:=start-v*3.+normal*4.
  var right:=start-v*3.-normal*4.
  draw_polyline(PackedVector2Array([tip,left,right,tip]),Color(Color.BLACK,.76),2.5,true)
  draw_colored_polygon(PackedVector2Array([tip,left,right]),ink)

func camp_ring(p:Vector2,ink:Color,r:float,guardian:bool)->void:
 if guardian:
  r*=1.5
  draw_polyline(PackedVector2Array([p+Vector2(0,-r),p+Vector2(r,0),p+Vector2(0,r),p+Vector2(-r,0),p+Vector2(0,-r)]),
   ink,1.3,true)
 draw_arc(p,r,0.,TAU,28,ink,1.3,true)

# A place nobody has seen keeps its name to itself.
func realm_names()->void:
 var list:=realm_rows()
 for i in mini(list.size(),state.console.realms.size()):
  var d:Dictionary=list[i]
  var now:Array=state.console.realms[i]
  var words:String=REALMS[d.id][0] if now[0] else tr("未知领地")
  var mid:=Vector2(d.x,d.z)
  if not d.whole and not d.held.is_empty():
   mid=Vector2.ZERO
   for o in d.held:mid+=Vector2(o.x,o.z)/d.held.size()
  var p:=radar_at(mid.x,mid.y)
  var half:=width_of(words,10,title)*.5+3.
  p.x=clampf(p.x,radar_box.position.x+half,radar_box.end.x-half)
  var ink:=Color("#ffdd00") if now[1] else (BONE_NAME if now[0] else DIM)
  var base:=Vector2(p.x-half+3.,p.y+3.5)
  var n:=11 if Words.english else 10
  draw_string_outline(title,base,words,HORIZONTAL_ALIGNMENT_LEFT,-1,n,4,Color(0,0,0,.8))
  draw_string(title,base,words,HORIZONTAL_ALIGNMENT_LEFT,-1,n,ink)

# The ground the camera sees, cut at the map's edge instead of squeezed into it.
func view_frame()->void:
 var pts:=PackedVector2Array()
 for corner in [Vector2(0,40)*fitted,Vector2(wide,40)*fitted,Vector2(wide,tall-278)*fitted,Vector2(0,tall-278)*fitted]:
  if map_view.cam.project_ray_normal(corner).y>-.02:return
  var q:Vector2=map_view.ground(corner)
  pts.append(radar_at(q.x,q.y))
 var box:=radar_box.grow(-1.)
 var edge:=PackedVector2Array([box.position,Vector2(box.end.x,box.position.y),box.end,Vector2(box.position.x,
  box.end.y)])
 for poly in Geometry2D.intersect_polygons(pts,edge):
  poly.append(poly[0])
  draw_polyline(poly,Color(0,0,0,.6),2.4,true)
  draw_polyline(poly,Color(INK,.88),1.,true)

func field_men()->int:
 var inside:=0
 for b in state.sites:
  if b.own:inside+=b.crew.size()
 return int(state.allies)-inside

func bill_note()->Dictionary:
 var bill:Array=state.console.bill
 var d:={"t":tr("全部修理"),"key":key_of("repair")}
 if bill[0]>0:
  d.sub=tr("{0} 处建筑受损").format([int(bill[0])])
  d.cost=[bill[1],bill[2]]
  if bill[1]>state.gold or bill[2]>state.wood:d.need=[tr("资源不足，先修理付得起的建筑")]
 else:d.lines=[tr("当前所有建筑完好无损") if bill[3]==0 else tr("受损建筑都在修理中")]
 return d

func bill_poor()->bool:
 return state.console.bill[1]>state.gold or state.console.bill[2]>state.wood

func mini_ops()->void:
 var x:=58.
 icon_btn("alert","control:alert",Rect2(x,594,23,23),false,[{"t":tr("警报 / 基地"),"key":key_of("home"),
  "lines":[tr("镜头转到最近遭到攻击的地方，没有警报时回到基地")]}])
 var some:bool=state.count>0 or not site.is_empty() or state.orders.inspect!=null
 icon_btn("locate","control:pilot",Rect2(x+27,594,23,23),false,[
  {"t":tr("定位选中目标"),"key":key_of("locate"),"need":[] if some else [tr("请先选择单位或建筑")]}],some)
 line(x+55,598,0,15)
 x+=60.
 var n:=field_men()
 x=count_btn("all","allsol",x,n,INK,n>0,{"t":tr("全选士兵"),"key":key_of("all"),"lines":[tr("选中全部在场部队")] \
  if n>0 else [tr("暂无士兵")]})
 var bill:Array=state.console.bill
 x=count_btn("mend_all","repair",x+4.,int(bill[0]),EMBER if bill_poor() else INK,bill[0]>0,bill_note())
 tools_box=window_box(Rect2(58,594,x-58.,23))
 if absf(map_view.bearing)>.005 or absf(map_view.tilt)>.005:chip("north",tr("正北"),Rect2(x+4,594,38,23),false,
  [{"t":tr("镜头复位"),"key":key_of("north")}])

func count_btn(id:String,key:String,x:float,n:int,ink:Color,live:bool,help:Dictionary)->float:
 var words:=str(n) if n>0 else ""
 var box:=Rect2(x,594,23.+(width_of(words,10,numbers)+3. if n>0 else 0.),23)
 note(id if live else "block",box,[help])
 plate(box,live and box.has_point(pointer),false,live)
 mark(key,Rect2(x+4,598,15,15),ink if live else Color(ink,.32))
 if n>0:tx(words,x+21,605.5,10,ink,numbers)
 return box.end.x

func squad_bar()->void:
 var x:=328.
 for i in 9:
  var n:int=state.orders.groups[i]
  if n==0:continue
  var words:="%d ×%d"%[i+1,n]
  var box:=Rect2(x,592,maxf(30.,width_of(words,10,numbers)+13.),25)
  var live:bool=state.orders.marked[i]==n and state.count==n
  var life:float=state.orders.life[i]
  var rows:=[]
  if box.has_point(pointer):
   for k in state.orders.kinds[i]:rows.append([rules.units[k[0]].name,"×%d"%k[1]])
  note("squad%d"%(i+1),box,[{"t":tr("编队 {0}").format([int((i+1))]),"key":str(i+1),"sub":tr("平均生命 {0}%").format([
   roundi(life*100.)]),"rows":rows,
   "foot":tr("单击选中 · 双击聚焦镜头")}])
  plate(box,box.has_point(pointer),live)
  tx(words,box.get_center().x,603,10,LIGHT if live else INK,numbers,true)
  draw_rect(Rect2(x+4,612,box.size.x-8,2.5),Color(0,0,0,.8))
  draw_rect(Rect2(x+4,612,(box.size.x-8)*life,2.5),EMBER if life<.4 else HP[0])
  x=box.end.x+4.
 if x>328.:groups_box=window_box(Rect2(328,592,x-332.,25))
