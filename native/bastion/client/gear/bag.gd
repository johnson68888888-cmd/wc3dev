# The hero's slot column: forge bar, six worn pieces, the backpack and the belt, with everything they show.
extends "res://gear/smith.gd"
@onready var FORGES:={"salvage":tr("分解"),"gearUp":tr("强化"),"reroll":tr("铭刻"),"promote":tr("升品"),"socket":tr("镶嵌")}
@onready var SHORT_FORGE:=[tr("熔解"),tr("加强"),tr("重刻"),tr("升阶"),tr("嵌宝")]
@onready var DRAG_HINT:=tr("拖到地面丢弃 · 拖到商店出售")
const UP_TINT=[Color("#4fdc5a"),Color("#4f8cff"),Color("#b54dff"),Color("#ff9d26")]
var salvage_q:=2
var ready_seen:=0
# Levels last drawn, so a new one flashes over its slot.
var last_levels:=[]
var level_flash:={}

func slot_box(i:int)->Rect2:
 if i<6:return Rect2(1082+(i%3)*56.7,691.7+floori(i/3.)*56.7,50,50)
 if i<12:return Rect2(1082+(i-6)*28.3,823.5,25,25)
 return Rect2(1082+(i-12)*35.,852.5,30,30)

# The slot under a window point, or -1. Only while the column is drawn.
func slot_at(p:Vector2)->int:
 for row in slot_boxes:
  if row[1].has_point(p):return row[0]
 return -1

func forge_tip(k:String)->Dictionary:
 var d:Dictionary=rules.stores
 var s:=tr("点装备，选择孔和库存宝石，取下免费")
 match k:
  "salvage":
   var list:=[]
   for q in 5:list.append(d.quality[q].grade+" "+cost_text(d.salvage[q]))
   s=tr("蓝装另有 {0} 得铭刻石，紫装另有 {1} 得升品石。分解所得：{2}").format([pct(d.bonus[2][1]),pct(d.bonus[3][1]),tr("，").join(list)])
  "gearUp":s=tr("所有词条每级 +{0}，最高 +{1}（100% 成功）").format([pct(d.upgrade.step),int(d.upgrade.max)])
  "promote":s=tr("蓝升紫花 {0} 颗升品石，紫升橙花 {1} 颗，选择传奇或刻印").format([int(d.promote[2]),int(d.promote[3])])
  "reroll":s=tr("花 {0} 选择一条副词条，三选一或保留").format([cost_text(d.reroll)])
 return {"title":FORGES[k],"lines":[s,tr("选好后逐件点击装备，右键或 Esc 退出"),tr("材料：{0}").format([
  mats_text()]) if state.leader.id else tr("英雄尚未复活")]}

func words_btn(id:String,s:String,right_x:float,y:float,col:Color,make:Callable,live:=true,font:Font=body,n:=10)->float:
 var w:=width_of(s,n,font)
 var box:=Rect2(right_x-w-2.,y-12.5,maxf(w+4.,25.),25.)
 var hot:=box.has_point(pointer) and live
 if make.is_valid():rich(id if live else "block",box,make)
 else:note(id if live else "block",box,[s])
 tx(s,right_x-w,y,n,Color(Color("#e9d3a4") if hot else col,1. if live else .42),font)
 return box.position.x+2.

func better_count()->int:
 return state.items.slots.slice(6,12).filter(func(g):return g!=null and g.gain>0).size()

func melt_list(q:int)->Array:
 var out:=[]
 for i in range(6,12):
  var g=state.items.slots[i]
  if g!=null and g.q<=q and not g.keep and g.set==null and g.grow==null and g.leg==null and g.get(
   "art")==null and g.ink==null:out.append(i)
 return out

func bag_heads()->void:
 var d:Dictionary=rules.stores
 var on_bar:=FORGES.has(forge)
 var name_text:String=tr("{0}中").format([FORGES[forge]]) if on_bar and not Words.english else tr("装备")
 tx(name_text,1082,653.5,11,LIGHT if on_bar else TITLE,title)
 if on_bar:rich("block",Rect2(1082,645.5,34,16),func():return {"title":tr("{0}模式").format([FORGES[forge]]), \
  "lines":[tr("逐件点击装备执行；右键或 Esc 退出")]})
 var gear_box:=Rect2(1084+width_of(name_text,11,title),641,25,25)
 plate(gear_box.grow(-2.),gear_box.has_point(pointer),forge=="autoGear")
 shape("auto-gear",Rect2(gear_box.get_center()-Vector2(6.3,6.3),Vector2(12.6,12.6)))
 rich("forge:autoGear",gear_box,func():return {"title":tr("自动设置"),"lines":[tr("拾取、分解、强化")]})
 var n:=better_count()
 var x:=words_btn("bagSort",tr("整理"),1258.8,653.5,BONE_DIM,Callable())
 x=words_btn("wearBetter",tr("换上更好的"),x-5.2,653.5,WARM if n else BONE_DIM,func():return {"title":tr("换上更好的"),
  "lines":[tr("换上背包中 {0} 件战力更高的装备，旧装放入背包").format([int(n)]) if n else tr("背包里没有比身上战力更高的装备")]},n>0)
 words_btn("drawer:materials",tr("材料"),1256. if Words.english else x-4.2,867.5 if Words.english else 653.5,
  BONE_DIM,func():return {"title":tr("锻造材料"), \
  "lines":[tr("查看精铁、铭刻石、升品石与宝石库存（Esc 关闭）")]})
 forge_buttons()
 bag_actions(d)

func forge_buttons()->void:
 var i:=0
 var live:bool=state.leader.id!=0
 for k in FORGES:
  var box:=Rect2(1081+i*36.,666.,35.,25.)
  var id:String="forge:"+k if live else "block"
  var hot:=live and box.has_point(pointer)
  plate(box.grow_individual(0,-2,0,-2),hot,forge==k and live,live)
  var ink:=LIGHT if forge==k else (INK if hot else BONE_DIM)
  caption(SHORT_FORGE[i] if Words.english else FORGES[k],box,11,ink if live else FAINT)
  rich(id,box,forge_tip.bind(k))
  i+=1

func bag_actions(d:Dictionary)->void:
 var dawn:bool=state.wave>0 and not state.night and ready_seen!=int(state.wave)
 if dawn:
  for g in 3:draw_rect(Rect2(1080,803,28,16).grow(g*1.5),Color(WARM,.08))
 var w:=words_btn("drawer:ready",tr("整备"),1082+width_of(tr("整备"),11,title),811,LIGHT if dawn else TITLE,
  func():return {"title":tr("整备"),
  "lines":[tr("分解多余低品质装、一键强化建议与按提升排序（Esc 关闭）")]},true,title,11)
 var wish_text:=tr("★ 心愿") if state.items.wish!=null else tr("设心愿")
 words_btn("drawer:wish",wish_text,w+width_of(tr("整备"),11,title)+(5. if Words.english else 18.)+width_of(wish_text,
  10),811,WARM,
  func():return {"title":tr("本命心愿（已设）") if state.items.wish!=null else tr("设心愿"),
  "lines":[tr("选择心仪传奇装备，橙装掉落权重 ×3 且首领奖励必入选（Esc 关闭）")]})
 var list:=melt_list(salvage_q)
 var x:=words_btn("clearBag",tr("一键分解"),1258.8,811,BONE_DIM,func():return {"title":tr("一键分解"), \
  "lines":[tr("按左侧品质档位分解背包所有{0}及以下装备，共 {1} 件").format([d.quality[salvage_q].name,list.size()]),
  tr("保护锁定、铭刻中和成长装备；若只分解无提升蓝装请用「整备 → 分解多余」"),tr("背包中没有符合条件的装备") if list.is_empty() else tr("材料：{0}").format([
   mats_text()])]},not list.is_empty())
 words_btn("salvageQ",tr("≤")+d.quality[salvage_q].short,x-(4. if Words.english else 18.),811,
  BONE_DIM if salvage_q==0 else QUALITY[salvage_q],
  func():return {"title":tr("分解品质"),"lines":[
  tr("一键分解只分解{0}及以下的装备").format([d.quality[salvage_q].name]),tr("左键提高一档，右键降低一档（白、绿、蓝、紫）"),
   tr("一键分解保留神器、传奇、套装、锁定和成长装备")]})

func slot_hint(i:int)->String:
 if i>=12:return tr("点击使用 · 拖到商店出售")
 if forge!="" and forge!="autoGear":return tr("点击强化 · 按住连续强化 · Shift+点击一直强化") if forge=="gearUp" \
  else tr("点击执行 · 右键或 Esc 退出")
 return tr("{0} · {1} · Shift+点击 出售 · {2}").format([tr("点击卸下") if i<6 else tr("点击穿上"),DRAG_HINT,
  tr("已锁定，中键解锁") if state.items.slots[i].keep
  else tr("中键锁定")])

func slot_tip(i:int)->Dictionary:
 if grab>=0 and lifted:return {}
 if i>=12:
  var h=state.belt[i-12]
  var key:=key_text("drink%d"%(i-12))
  if h==null:return {"title":tr("消耗品空位"),"key":key,"lines":[tr("在商店买的药水和卷轴放在这里，点击或按键使用")]}
  var d:Dictionary=rules.stores.items[h.item]
  var info:=item_tip(h.item,tr("出售 {0} 金").format([floori(d.gold*rules.stores.sell)]),slot_hint(i))
  info.key=key
  var left:float=state.item_cd[d.group]-state.step
  if left>0.:info.need=tr("冷却 {0} 秒").format(["%.1f"%(left*.05)])
  return info
 var g=state.items.slots[i]
 if g!=null:return gear_tip(g,slot_hint(i),i<6,forge=="gearUp")
 if i>=6:return {"title":tr("背包空位"),"lines":[tr("捡到的装备先放在这里，点击穿上")]}
 var part:String=rules.stores.titles[i]
 var up:int=state.items.levels[i]
 var lines:=[tr("穿上{0}装备").format([part])]
 if up>0:lines.append(tr("部位强化 +{0}：穿在这里的装备按 +{1} 计，不超过装备品质的上限").format([int(up),int(up)]))
 return {"title":tr("{0}栏").format([part]),"lines":lines}

func level_mark(i:int,box:Rect2,g)->void:
 var up:int=state.items.levels[i]
 if last_levels.size()<=i:last_levels.append(up)
 elif up!=last_levels[i]:
  if up>last_levels[i]:level_flash[i]=Time.get_ticks_msec()
  last_levels[i]=up
 if up<=0:return
 var active:int=up if g==null else int(g.level)
 var t:=0
 for q in rules.stores.upgrade.tiers:t+=1 if up>=q else 0
 var tint:Color=UP_TINT[clampi(t-1,0,3)]
 if t>1:rim(box.grow(1.),tint)
 if t>2:
  for q in 4:rim(box.grow(-3.-q),Color(tint,.34-.08*q))
 var age:=2.
 if level_flash.has(i):age=(Time.get_ticks_msec()-level_flash[i])/320.
 if age<1.:draw_circle(box.position+Vector2(14,box.size.y-10),24.,Color(tint,.55*(1.-age)))
 outlined("+%d"%active,box.position.x+2,box.end.y-2.5,10 if t<4 else 11,tint)
 if active<up:outlined("/%d"%up,box.position.x+4+width_of("+%d"%active,10,numbers),box.end.y-2.5,8,Color("#beb9b0"))

func better_arrow(c:Vector2)->void:
 draw_rect(Rect2(c-Vector2(5,6),Vector2(10.5,12.5)),Color("#142314e8"))
 var tint:=Color("#a3ff76")
 draw_line(c+Vector2(0,4.5),c+Vector2(0,-3.5),tint,1.8,true)
 draw_polyline(PackedVector2Array([c+Vector2(-3.2,-.6),c+Vector2(0,-4),c+Vector2(3.2,-.6)]),tint,1.8,true)

func kit_slot(i:int)->void:
 var box:=slot_box(i)
 slot_boxes.append([i,window_box(box)])
 var h=state.belt[i-12] if i>=12 else null
 var g=state.items.slots[i] if i<12 else null
 var hot:=box.has_point(pointer)
 draw_rect(box,WELL)
 rim(box.grow(1.),Color.BLACK)
 if g!=null:glyph(g,box.grow(-1.),2. if i<6 else 1.)
 elif h!=null:item_icon(h.item,box.grow(-1.),state.leader.id!=0)
 elif i<6:caption(rules.stores.titles[i],box,9,FAINT)
 if g!=null and i<6:
  var lv:=str(int(g.lv))
  outlined(lv,box.end.x-2-width_of(lv,8,numbers),box.end.y-2.,8,INK)
 var marked:bool=held==i or FORGES.has(forge) and (g!=null or h!=null)
 var base_a:=.25 if i>=6 and i<12 else .42
 if g==null or hot or marked:rim(box,LIGHT if marked else Color(GOLD,.85 if hot else base_a))
 if i<6:level_mark(i,box,g)
 if g!=null:
  if i>=6 and g.gain>0:better_arrow(Vector2(box.end.x-6.,box.position.y+6.5))
  if g.keep:
   var c:=Vector2(box.end.x-6,box.position.y+(8 if i<6 else 7))
   draw_arc(c-Vector2(0,2),2.2,PI,TAU,8,INK,1.3,true)
   draw_rect(Rect2(c.x-3.3,c.y-2,6.6,5),INK)
 if h!=null:
  var d:Dictionary=rules.stores.items[h.item]
  var left:=maxf(0.,state.item_cd[d.group]-state.step)
  if left>0.:sweep(box,left/(d.cd*20.),"%d"%ceili(left*.05))
  var n:=str(int(h.count))
  outlined(n,box.end.x-2-width_of(n,9,numbers),box.end.y-2.,9,INK)
 if i>=12:cap(str(i-5),box.position.x+1.5,box.position.y+1.5,8)
 if grab==i and lifted:draw_rect(box,Color(0,0,0,.6))
 rich("slot"+str(i),box,slot_tip.bind(i))

var grab_item
var held_item

func slot_item(i:int):
 return game.s.items.slots[i] if i<12 else game.s.belt[i-12]

# A replacement in the same slot must never inherit a pending click, sale or discard.
func unchanged(i:int,item)->bool:
 var current=slot_item(i)
 if is_same(current,item):return true
 if current==null or item==null:return false
 if i>=12:return current.item==item.item
 # Holding the hammer changes affix values on each successful upgrade.
 var hammer:bool=forge=="gearUp" and current.level!=item.level
 return current.base==item.base and current.lv==item.lv and current.q==item.q and current.leg==item.leg \
  and current.set==item.set and (hammer or current.aff==item.aff)

func kit_column()->void:
 if held>=0 and not unchanged(held,held_item):held=-1
 if grab>=0 and not unchanged(grab,grab_item):game.controls.let_go()
 bag_heads()
 for i in 15:kit_slot(i)

# Everything that opens above the column, the boss's offer, the reclaim and the piece in hand.
func bag_panel()->void:
 var seen:=not slot_boxes.is_empty()
 if not seen and (forge!="" or drawer!="" or held>=0 or grab>=0):leave_bag()
 if state.leader!=null:
  if seen:
   bottom()
   if forge!="":workshop()
   elif drawer=="ready":ready_row()
   elif drawer=="materials":material_shelf()
   elif drawer=="wish":wish_panel()
  seat(0,0)
  if not state.company.watch:
   boss_choice()
   reclaim_button()
   seat(0,0)
   if seen and lifted and grab>=0:
    tip=[]
    drag_ghost()

# A new battle forgets what the last one showed.
func fresh_gear()->void:
 leave_bag()
 menu_open=""
 seen_loot=-1
 study_topic=-1
 folded=0
 ready_seen=0
 last_levels=[]
 auto_mem={}
 banner_card={}

func leave_bag()->void:
 forge=""
 drawer=""
 bench=-1
 held=-1
 held_item=null
 grab=-1
 grab_item=null
 lifted=false

# Where a carried piece would go: a slot, the shop, the ground, or nowhere.
func drop_target(p:Vector2)->Array:
 var i:=slot_at(p)
 if i>=0:return ["none"] if i==grab else ["move",i]
 if sale_area.has_point(p):return ["sell"]
 var id:=hit(p)
 if id!="" and not id.begins_with("loot") or not on_field(p):return ["none"]
 var q:Vector2=map_view.ground(p)
 for b in state.sites:
  if b.own and b.k==Ids.site("shop") and b.progress>=1.:
   var half:Vector2=game.hud.dims(game.hud.plan_for(b.k,b.tier),b.vertical)*.5+Vector2.ONE*.4
   if absf(q.x-b.x)<=half.x and absf(q.y-b.z)<=half.y:return ["sell"]
 return ["none"] if grab>=12 else ["drop"]

func drag_ghost()->void:
 var box:=Rect2(pointer-Vector2(14,14),Vector2(28,28))
 draw_rect(box,Color(WELL,.92))
 if grab>=12:
  if state.belt[grab-12]!=null:item_icon(state.belt[grab-12].item,box)
 elif state.items.slots[grab]!=null:glyph(state.items.slots[grab],box,1.)
 var act:String=drop_target(pointer)[0]
 if act not in ["sell","drop"]:return
 var tint:=WARM
 var tag:=Rect2(pointer.x-15,box.end.y+4,30,15)
 draw_rect(tag,Color(.039,.035,.027,.92))
 rim(tag,tint)
 tx(tr("出售") if act=="sell" else tr("丢弃"),pointer.x,tag.get_center().y,9,tint,body,true)
