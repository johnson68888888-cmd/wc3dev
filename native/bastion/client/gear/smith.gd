# Route workshop actions and draw automation, material and wish trays.
extends "res://gear/promotion.gd"

func workshop()->void:
 var g=benched()
 match forge:
  "autoGear":auto_tray()
  "socket":
   if g!=null:socket_tray(g)
  "promote":
   if g!=null:promote_tray(g)
   else:empty_tray(tr("升品"),tr("请选择蓝装或紫装"))
  "reroll":
   if g!=null:inscribe_tray(g)
   else:empty_tray(tr("铭刻"),tr("请选择有副词条的装备"))

func routine()->Dictionary:
 var o:Dictionary=state.items.routine
 var d:Dictionary=rules.stores.auto
 if auto_mem.is_empty():auto_mem={"radius":d.radii[0],"q":1,"cap":d.caps[2]}
 if o.radius>0:auto_mem.radius=o.radius
 if state.items.auto!=null:auto_mem.q=int(state.items.auto)
 if o.cap>0:auto_mem.cap=int(o.cap)
 return o

func auto_choices(key:String)->Array:
 var d:Dictionary=rules.stores.auto
 match key:
  "radius":return d.radii.map(func(v):return [v,tr("{0} 米").format([int(v)])])
  "q":return range(int(rules.stores.loot.autoMax)+1).map(func(v):return [v,tr("≤ ")+rules.stores.quality[v].name])
  "cap":return d.caps.map(func(v):return [v,tr("上限 +{0}").format([int(v)])])
  "priority":return range(d.priorities.size()).map(func(v):return [v,d.priorities[v]])
 return d.reserves.map(func(v):return [v,tr("保留 {0}").format([int(v)])])

func auto_value(key:String):
 var o:=routine()
 return o[key] if key in ["priority","reserve"] else auto_mem[key]

func auto_tray()->void:
 var o:=routine()
 var y:=anvil(tr("自动设置"),4.*31.+33.-4.)
 var x:=TRAY_RIGHT-319.2
 var pick:bool=o.radius>0
 var melt:bool=state.items.auto!=null
 var up:bool=o.cap>0
 var popup:=[]
 switch_row("pick",tr("自动拾取"),tr("只捡身边掉落，不追赶，不捡主动丢下的装备。"),pick,x,y)
 popup.append(menu_box("radius",tr("拾取距离"),pick,x+308.4,y))
 y+=31.
 switch_row("melt",tr("拾取即分解"),tr("手动和自动拾取均生效。"),melt,x,y)
 popup.append(menu_box("q",tr("分解品质"),melt,x+308.4,y))
 y+=31.
 switch_row("up",tr("自动强化"),tr("只强化穿戴部位，达到品质上限或精铁保留量即停。"),up,x,y)
 popup.append(menu_box("cap",tr("强化上限"),up,x+308.4,y))
 y+=31.
 popup.append(menu_box("priority",tr("强化顺序"),up,x+74.,y))
 mat_icon(0,Rect2(x+144,y+2,20,20))
 rich("block",Rect2(x+144,y+2,20,20),stuff_tip.bind(0))
 popup.append(menu_box("reserve",tr("精铁保留"),up,x+308.4,y))
 y+=31.
 foot_rule(y)
 y+=18.
 tx(tr("可用精铁 {0}").format([maxi(0,int(state.items.mats[0]-o.reserve))]) if up else tr("自动强化关闭"),x,y,10,INK)
 rtx(tr("即时生效"),x+308.4,y,10,INK)
 for p in popup:
  if not p.is_empty():menu_list(p[0],p[1])

func switch_row(id:String,s:String,about:String,on:bool,x:float,y:float)->void:
 var box:=Rect2(x,y+5.5,13.3,13.3)
 var area:=Rect2(x,y,22.+width_of(s,12),24)
 draw_rect(box,WARM if on else WELL)
 rim(box,WARM if on or area.has_point(pointer) else GOLD)
 if on:draw_polyline(PackedVector2Array([box.position+Vector2(3,6.8),box.position+Vector2(5.7,9.6),
  box.position+Vector2(10.4,3.6)]),Color("#1b1209"),2.,true)
 tx(s,x+19,y+12,12,INK)
 rich("auto:"+id,area,func():return {"title":s,"lines":[about]})

func menu_box(key:String,name_text:String,on:bool,right_x:float,y:float)->Array:
 var list:=auto_choices(key)
 var w:=0.
 for row in list:w=maxf(w,width_of(row[1],11))
 w+=30.
 var box:=Rect2(right_x-w,y,w,24)
 var id:="menu:"+key if on else "block"
 note(id,box)
 var dim:=1. if on else .5
 draw_rect(box,WELL)
 rim(box,WARM if on and (box.has_point(pointer) or menu_open==key) else Color(GOLD,dim))
 var now=auto_value(key)
 for row in list:
  if row[0]==now:tx(row[1],box.position.x+7,y+12,11,Color(INK,dim))
 var c:=Vector2(box.end.x-10,y+12)
 draw_polyline(PackedVector2Array([c+Vector2(-3.5,-1.8),c+Vector2(0,1.8),c+Vector2(3.5,-1.8)]),Color(INK,dim),1.4,true)
 rich(id,box,func():return {"title":name_text,"lines":[tr("修改后立即生效") if on else tr("开启左侧开关后可调整")]})
 if menu_open==key and on:return [key,box]
 return []

func menu_list(key:String,over:Rect2)->void:
 var list:=auto_choices(key)
 var box:=Rect2(over.position.x,over.end.y,over.size.x,list.size()*21.+2.)
 note("block",box)
 draw_rect(box,Color("#0f0c09"))
 rim(box,WARM)
 for i in list.size():
  var row:=Rect2(box.position.x+1,box.position.y+1+i*21.,box.size.x-2,21)
  var hot:=row.has_point(pointer)
  note("choose:%s:%d"%[key,i],row)
  if hot or list[i][0]==auto_value(key):draw_rect(row,Color(GOLD,.4 if hot else .2))
  tx(list[i][1],row.position.x+6,row.get_center().y,11,LIGHT if hot else INK)

func spares()->Array:
 var out:=[]
 for i in range(6,12):
  var g=state.items.slots[i]
  if g!=null and g.q<=2 and g.gain<=0 and not g.keep and g.set==null and g.grow==null and g.ink==null \
   and not g.holes.any(func(v):return v!=null):out.append(i)
 return out

# The worn place where the iron in stock buys the most levels that count.
func advice()->int:
 var d:Dictionary=rules.stores.upgrade
 var best:=-1
 var most:=0
 for i in 6:
  var g=state.items.slots[i]
  var n:int=state.items.levels[i]
  if g==null or n>=d.max or state.items.mats[0]<d.cost[n][0]:continue
  var from:=n
  var iron:float=state.items.mats[0]
  while n<d.caps[g.q] and iron>=d.cost[n][0]:
   iron-=d.cost[n][0]
   n+=1
  if n-from>most:
   most=n-from
   best=i
 return best

func ready_row()->void:
 var width:=609. if Words.english else 433.3
 var box:=Rect2(TRAY_RIGHT-width,TRAY_LOW-59.,width,59)
 tray(box)
 tx(tr("整备"),box.position.x+8.3,box.get_center().y,12,WARM,title)
 var list:=spares()
 var up:=advice()
 var x:=box.position.x+(56. if Words.english else 42.)
 var w:=(box.end.x-8.3-x-10.)/3.
 var part:String=rules.stores.titles[up] if up>=0 else ""
 var price:int=rules.stores.upgrade.cost[state.items.levels[up]][0] if up>=0 else 0
 var rows:=[["tidy",tr("分解多余"),tr("{0} 件无提升蓝装及以下").format([
  list.size()]),tr("仅分解 {0} 件无战力提升的蓝装及以下装备（保护锁定、铭刻中与带宝石的装备）").format([list.size()])
  if not list.is_empty() else tr("背包里没有无提升的多余蓝装及以下装备"),not list.is_empty()],
  ["advice",tr("强化建议"),tr("{0} +1 · {1} 精铁").format([part,int(price)]) if up>=0 else tr("暂无可强化部位"),
   tr("将{0}强化 +1，消耗 {1} 精铁").format([part,int(price)]) if up>=0
   else tr("精铁不足或所有穿戴部位均已满级"),up>=0],
  ["sortGain",tr("按提升排序"),tr("高 → 低"),tr("按相对当前穿戴的战力提升从高到低整理背包"),true]]
 for i in 3:
  var r:Array=rows[i]
  var b:=Rect2(x+i*(w+5.),box.position.y+8.3,w,42.4)
  var hot:=knob(r[0],b,false,r[4])
  tx(r[1],b.position.x+7.5,b.position.y+14,12,Color(WARM if hot else INK,1. if r[4] else .62))
  tx(fit(r[2],w-10.,10),b.position.x+7.5,b.position.y+31,10,Color(BONE_DIM,1. if r[4] else .62))
  rich(r[0] if r[4] else "block",b,func():return {"title":r[1],"lines":[r[3]]})

func material_shelf()->void:
 var h:=8.3*2.+21.+4.*(36.+4.2)
 var box:=Rect2(TRAY_RIGHT-293.3,TRAY_LOW-h,293.3,h)
 frame(box)
 note("block",box)
 tx(tr("锻造材料"),box.position.x+8.3,box.position.y+16,12,WARM,title)
 var w:=(293.3-16.6-8.4)/3.
 for k in 12:
  var b:=Rect2(box.position.x+8.3+(k%3)*(w+4.2),box.position.y+29.3+floori(k/3.)*40.2,w,36)
  draw_rect(b,Color(1,.914,.714,.04))
  rim(b,WARM if b.has_point(pointer) else GOLD)
  mat_icon(k,Rect2(b.position+Vector2(3.3,3.8),Vector2(28.3,28.3)))
  tx(rules.stores.mats[k],b.position.x+37.5,b.position.y+11.5,9,INK)
  tx(str(int(state.items.mats[k])),b.position.x+37.5,b.position.y+25,11,WARM)
  rich("block",b,stuff_tip.bind(k))

func wish_panel()->void:
 var group:Array=rules.stores.kinds[Ids.hero_index(state.leader.k)].special
 var w:=533.3
 var cw:=(w-23.4-5.8)*.5
 var rows:=[]
 for i in range(0,group.size(),2):rows.append(maxf(option_height(group[i],cw),option_height(group[i+1],
  cw) if i+1<group.size() else 0.))
 var h:=23.4+21.+18.+28.+5.8
 for v in rows:h+=v+5.8
 var box:=Rect2(TRAY_RIGHT-w,TRAY_LOW-h,w,h)
 tray(box)
 var x:=box.position.x+11.7
 var y:=box.position.y+11.7
 tx(tr("本命心愿 · 橙装权重 ×3"),x,y+8,12,WARM,title)
 tx(tr("选择一件，首领奖励必入选。再点取消。"),x,y+27,10,INK)
 y+=41.
 for i in group.size():
  var on:bool=state.items.wish!=null and int(state.items.wish)==int(group[i])
  legend_option("wish%d"%group[i],group[i],Rect2(x+(i%2)*(cw+5.8),y,cw,rows[i/2]),on)
  if i%2==1 or i==group.size()-1:y+=rows[i/2]+5.8
 small_knob("drawer:",tr("收起"),Rect2(x,y,w-23.4,28))
