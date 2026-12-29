# Draw ground loot, item names, dawn recovery and legendary choices.
extends "res://gear/words.gd"
const PLATES=10
# Forge mode: "", salvage, gearUp, reroll, promote, socket or autoGear. The drawer: "", ready, materials or wish.
var forge:=""
var drawer:=""
# The piece on the anvil, and what it was, so another piece in the same place never inherits the choice.
var bench:=-1
var bench_mark:=""
# The slot picked up by a right click, and the one under the mouse button.
var held:=-1
# Below this quality, loot keeps its plate hidden (设置，游戏).
var minimum:=0
var grab:=-1
var grab_from:=Vector2.ZERO
var lifted:=false
var folded:=0
# [slot, window box] of the slot column, filled while it is drawn.
var slot_boxes:=[]
var seen_loot:=-1
var banner_card:={}
var banner_from:=0
var flash_from:=-9999

func carry_block(g:Dictionary)->String:
 var melts:bool=state.items.auto!=null and g.q<=state.items.auto and not g.spared
 if melts or state.items.slots[g.slot]==null or state.items.slots.slice(6,12).has(null):return ""
 return tr("背包已满")

func loot_tip(g:Dictionary)->Dictionary:
 var block:=carry_block(g)
 return gear_tip(g,tr("点击拾取") if block=="" else block,false)

func plate_rank(g:Dictionary)->int:
 return 45 if g.set!=null else int(g.q)*10

# Names stand over the finer drops by themselves, over the rest while Alt is held or the pointer is on them.
func drops()->void:
 slot_boxes.clear()
 loot_banner()
 if state.items.ground.is_empty() or state.heavy and state.leader==null:return
 if placing_active() or state.leader==null:return
 var all:=Input.is_key_pressed(KEY_ALT)
 var shown:=[]
 for g in state.items.ground:
  var foot:Vector2=map_view.pixel(Vector2(g.p[0],g.p[1]),.17)
  var near:=foot.distance_to(pointer)<20.
  if not all and not near and (g.q<2 and g.set==null or g.q<minimum):continue
  var top_at:Vector2=map_view.pixel(Vector2(g.p[0],g.p[1]),rules.stores.draw.labelY)
  if top_at.x<-116. or top_at.x>wide+116. or not on_field(foot):continue
  shown.append([g,top_at,plate_rank(g)*1e8-top_at.distance_squared_to(Vector2(wide,tall-158.)*.5)+(1e12 if near
   else 0.)])
 if not all and shown.size()>PLATES:
  shown.sort_custom(func(a,b):return a[2]>b[2])
  shown=shown.slice(0,PLATES)
 shown.sort_custom(func(a,b):
  var p:=plate_rank(a[0])
  var q:=plate_rank(b[0])
  return p>q or p==q and a[0].id<b[0].id)
 var placed:Array[Rect2]=[]
 for row in shown:
  var g:Dictionary=row[0]
  var best:bool=g.q==4 and g.set==null
  var n:=11 if best or g.set!=null else 10
  var pic:=18. if best else 16.
  var mark_text:="◆" if g.set!=null else ("★" if g.q>=4 else ("✦" if g.q==3 else ""))
  var tag:=tr("套装") if g.set!=null else (tr("传奇") if g.q>=4 else (tr("史诗") if g.q==3 else ""))
  var name_text:=label(g)
  var crest_w:=13. if mark_text!="" else 0.
  var tag_w:=width_of(tag,8)+11. if tag!="" else 0.
  var width:=pic+width_of(name_text,n)+crest_w+tag_w+15.
  var tall_box:=pic+(7. if best else 5.)
  var box:=Rect2(row[1].x-width*.5,row[1].y-tall_box,width,tall_box)
  for step in 12:
   if not placed.any(func(v):return v.grow(2.).intersects(box)):break
   box.position.y-=26.7
  if box.position.y<40.:continue
  placed.append(box)
  loot_plate(g,box,n,pic,mark_text,tag)

func loot_plate(g:Dictionary,box:Rect2,n:int,pic:float,mark_text:String,tag:String)->void:
 var tint:=grade(g)
 var hot:=box.has_point(pointer)
 var great:bool=g.q>=3 or g.set!=null
 if g.q>0:
  for i in 3:draw_rect(box.grow(1.5+i*2.),Color(tint,(.11 if great else .06)*(1.6 if hot else 1.)))
 draw_rect(box.grow(1.),Color(0,0,0,.75))
 if g.set!=null:grad(box,Color(.055,.133,.063,.95),Color(.024,.063,.031,.98))
 elif g.q==4:grad(box,Color(.204,.094,.024,.96),Color(.078,.035,.012,.98))
 elif g.q==3:grad(box,Color(.118,.055,.173,.94),Color(.047,.024,.078,.97))
 elif g.q==2:grad(box,Color(.055,.086,.141,.93),Color(.027,.039,.071,.96))
 else:grad(box,Color(.078,.071,.063,.92),Color(.031,.027,.024,.96))
 var edge:=WARM if hot or g.q==4 or g.id==state.picking else tint if g.q>0 else Color(BONE_DIM,.55)
 rim(box,edge,1.3 if g.q==4 or hot else 1.)
 if great:
  rim(box.grow(-1.3),Color(tint,.38))
  var run:=fmod(Time.get_ticks_msec()*.001,2.6)/2.6
  if g.q==4 or g.set!=null:
   if run>.55:
    var x:float=box.position.x+box.size.x*lerpf(-.4,1.4,(run-.55)/.45)
    var from:=clampf(x-18.,box.position.x,box.end.x)
    var to:=clampf(x+18.,box.position.x,box.end.x)
    var c:=clampf(x,from,to)
    across(Rect2(from,box.position.y,c-from,box.size.y),Color(1,.96,.78,0),Color(1,.96,.78,.3))
    across(Rect2(c,box.position.y,to-c,box.size.y),Color(1,.96,.78,.3),Color(1,.96,.78,0))
 var y:=box.get_center().y
 var x:=box.position.x+3.5
 glyph(g,Rect2(x,y-pic*.5,pic,pic),1.)
 x+=pic+4.
 if mark_text!="":
  tx(mark_text,x,y,9,tint)
  x+=13.
 var ink:=tint if g.q>0 else INK
 tx(label(g),x,y,n,ink)
 if tag!="":
  var w:=width_of(tag,8)+7.
  var chip_box:=Rect2(box.end.x-w-5.,y-6.5,w,13.)
  if g.q==4:grad(chip_box,WARM,QUALITY[4])
  else:draw_rect(chip_box,Color(0,0,0,.5))
  rim(chip_box,WARM if g.q==4 else tint)
  if g.q==4:draw_string(body,Vector2(chip_box.position.x+3.5,y+3.),tag,HORIZONTAL_ALIGNMENT_LEFT,-1,
   11 if Words.english else 8,Color("#1b0e04"))
  else:tx(tag,chip_box.position.x+3.5,y,8,tint)
 rich("loot"+str(int(g.id)),box,loot_tip.bind(g))

func placing_active()->bool:
 return game.hud.placing>=0 or game.hud.drag or casting>=0 or academy

# A purple, orange or set drop writes its name across the screen. The first look at a battle only counts.
func watch_loot()->void:
 var newest:=0
 var great=null
 for g in state.items.ground:
  if g.id>newest:newest=int(g.id)
  if seen_loot>=0 and g.id>seen_loot and g.until<=0 and (g.q>=3 or g.set!=null):
   if great==null or plate_rank(g)>plate_rank(great):great=g
 if seen_loot<0 or newest>seen_loot:seen_loot=newest
 if great!=null:announce(tr("{0}（{1} 级）").format([label(great),int(great.lv)]),grade(great),
  tr("套装") if great.set!=null else (tr("传奇掉落")
  if great.q==4 else tr("史诗掉落")),great.q==4 and great.set==null)

func outlined(s:String,x:float,y:float,n:int,col:Color,font:Font=numbers)->void:
 if Words.english:n=maxi(n,11)
 draw_string_outline(font,Vector2(x,y),s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,3,Color.BLACK)
 draw_string(font,Vector2(x,y),s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,col)

func announce(name_text:String,tint:Color,small:String,big:=false)->void:
 banner_from=Time.get_ticks_msec()
 if banner_from-flash_from>4000:flash_from=banner_from
 banner_card={"name":name_text,"tint":tint,"small":small,"size":32 if big else 25}

func loot_banner()->void:
 watch_loot()
 var now:=Time.get_ticks_msec()
 if banner_card.is_empty():return
 var t:float=(now-banner_from)/2800.
 if t>=1.:
  banner_card={}
  return
 var tint:Color=banner_card.tint
 var f:float=1.-(now-flash_from)/900.
 if f>0.:
  for i in 7:
   var d:=i*12.
   rim(Rect2(d,d,wide-2.*d,tall-2.*d),Color(tint,f*.3*(1.-i/7.)),12.)
 var a:=clampf(t/.12,0.,1.) if t<.75 else clampf((1.-t)/.25,0.,1.)
 var grow:=lerpf(1.6,1.,clampf(t/.12,0.,1.))
 var n:=int(banner_card.size*grow)
 var w:=width_of(banner_card.name,n,title)*.5+37.
 var y:=maxf(tall*.28,208.)
 var h:=46.+n*.55
 var x:=wide*.5
 var dark:=Color(.039,.035,.031,.88*a)
 across(Rect2(x-w,y,w*.36,h),Color(dark,0.),dark)
 draw_rect(Rect2(x-w*.64,y,w*1.28,h),dark)
 across(Rect2(x+w*.64,y,w*.36,h),dark,Color(dark,0.))
 for edge in [y,y+h-1.]:
  across(Rect2(x-w,edge,w*.36,1),Color(tint,0.),Color(tint,a))
  draw_rect(Rect2(x-w*.64,edge,w*1.28,1),Color(tint,a))
  across(Rect2(x+w*.64,edge,w*.36,1),Color(tint,a),Color(tint,0.))
 tx(" ".join(banner_card.small.split("")),x,y+17.,11,Color(BONE_DIM,a),body,true)
 tx(banner_card.name,x,y+30.+n*.5,n,Color(tint,a),title,true)

# A dark tray with a gold edge, and its small brown buttons.
func tray(box:Rect2)->void:
 shade(box,14.)
 draw_rect(box,Color(.063,.055,.043,.98))
 grad(Rect2(box.position,Vector2(box.size.x,14)),Color(.75,.525,.137,.1),Color(.75,.525,.137,0.))
 rim(box,WARM)
 note("block",box)

func knob(id:String,box:Rect2,on:=false,enabled:=true)->bool:
 var hot:=box.has_point(pointer) and enabled
 note(id if enabled else "block",box)
 if on:grad(box,Color("#593916"),Color("#241b12"))
 else:grad(box,Color("#332a1d"),Color("#211b14"))
 rim(box,WARM if hot or on else Color(GOLD,1. if enabled else .5))
 return hot

func small_knob(id:String,s:String,box:Rect2,on:=false,enabled:=true,make:=Callable())->void:
 var hot:=knob(id,box,on,enabled)
 caption(s,box,11,(WARM if hot or on else INK) if enabled else Color(INK,.55),body)
 if make.is_valid():rich(id if enabled else "block",box,make)

func option_height(k:int,w:float)->float:
 return maxf(43.,28.+16.3*fold(legend_text(k),w-62.,12).size())

# One legend to choose: its picture, name and effect.
func legend_option(id:String,k:int,box:Rect2,on:bool)->void:
 knob(id,box,on)
 var pic:=Rect2(box.position.x+7.5,box.get_center().y-16,32,32)
 legend_icon(k,pic)
 tx(rules.stores.legends[k].name+(tr(" · 心愿") if on else ""),pic.end.x+8,box.position.y+14,12,WARM)
 var words:=fold(legend_text(k),box.size.x-62.,12)
 for i in words.size():tx(words[i],pic.end.x+8,box.position.y+30.+16.3*i,12,INK)

func boss_choice()->void:
 if state.items.offers.is_empty():return
 var offer:Dictionary=state.items.offers[0]
 var w:=390. if Words.english else 291.7
 var hide:bool=folded==offer.id
 var h:=50.
 if not hide:
  h+=20.
  for k in offer.keys:h+=option_height(k,w-23.)+6.
 var box:=Rect2(wide-13.3-w,maxf(tall*.14,44.),w,h)
 tray(box)
 var top:=Rect2(box.position+Vector2(11.5,11.5),Vector2(w-23.,28.))
 var hot:=knob("offer_fold",top)
 tx(tr("传奇三选一 · {0} 级").format([int(offer.lv)]),top.position.x+8,top.get_center().y,12,WARM,title)
 rtx(tr("展开") if hide else tr("稍后"),top.end.x-8,top.get_center().y,11,WARM if hot else INK)
 if hide:return
 tx(tr("战斗继续 · {0} · 待选 {1} 件").format([tr("落在击杀处") if state.leader==null or not state.leader.id else tr("选中落在英雄脚下"),
  int(state.items.offers.size())]),top.position.x,top.end.y+13,10,INK)
 var y:=top.end.y+26.
 for k in offer.keys:
  var part:=Rect2(top.position.x,y,top.size.x,option_height(k,top.size.x))
  legend_option("claim"+str(int(k)),k,part,offer.wish!=null and int(offer.wish)==int(k))
  y=part.end.y+6.

func reclaim_list()->Array:
 return state.items.ground.filter(func(g):return g.q<=rules.stores.loot.reclaimQ and g.until<=state.step \
  and not g.spared)

func reclaim_gain()->String:
 var sum:=[]
 sum.resize(12)
 sum.fill(0)
 for g in reclaim_list():
  for i in 12:sum[i]+=int(rules.stores.salvage[g.q][i])
 return cost_text(sum)

func reclaim_button()->void:
 if state.night or state.leader==null or not state.leader.id:return
 var n:=reclaim_list().size()
 if n<rules.stores.loot.reclaimMin:return
 middle()
 var words:=tr("1 件") if n==1 else tr("{0} 件").format([int(n)])
 var w:=130.+width_of(words,9)
 var box:=Rect2(800.-w*.5,93,w,28)
 note("reclaim",box)
 plate(box,box.has_point(pointer))
 mat_icon(0,Rect2(box.position+Vector2(8,5),Vector2(18,18)))
 tx(tr("回收地面低级装"),box.position.x+33,box.get_center().y,12,INK,title)
 rtx(words,box.end.x-10,box.get_center().y,9,BONE_DIM)
 rich("reclaim",box,func():return {"title":tr("一键回收地面低级装"),"lines":[tr("地上 {0} 件{1}色及以下的装备按分解规则折成材料：{2}").format([
  int(n),\
  rules.stores.quality[rules.stores.loot.reclaimQ].short,reclaim_gain()]),
  tr("套装、传奇、成长、锁定装备和英雄刚丢下的装备不回收")]})
