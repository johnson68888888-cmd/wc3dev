# Reuse the original 2× art atlases. The UI only resolves names, descriptions and mouse targets.
extends "res://war/board.gd"
const QUALITY=[Color("#c9c3b4"),Color("#4fdc5a"),Color("#4f8cff"),Color("#b54dff"),Color("#ff9d26")]
const JADE=Color("#60dfbb")
const BASE_ICON=[4,5,6,8,9,11,7,12,10,8,15,13,14]
const SET_BONUS=[
 ["暴击率提升","暴击后追加一支追踪箭"],
 ["建筑承伤降低","英雄靠近墙体时为周围士兵增加护甲"],
 ["攻击加快","破隐一击和剑刃风暴首击追加风刃"],
 ["召唤物承伤降低","召唤物标记敌人，后续命中增伤"]]
const RELIC_TEXT=[
 "近战命中额外溅射","开启盾墙或不屈时恢复生命","暴击触发连锁雷击","突进落点爆发风刃",
 "近战附加寒冷溅射","冰霜新星追加寒冰碎裂","普攻有几率触发连锁雷击","贯穿箭额外向两侧分裂",
 "火焰区域延长燃烧","击杀时有几率引爆尸体","减少终极技能冷却并在施放后减伤","光环内的士兵攻击时回血"]
const UNIQUE_TEXT=["践踏留下迟滞裂缝","不屈结束自动释放践踏","击杀延长剑刃风暴","破隐一击后在原处再斩",
 "食尸鬼消亡时额外眩晕","龙息留下减速霜地"]
var inventory:=false
var swapping:=-1
var bag_page:=0
var smith:=-1
var pending:=""
var minimum:=0
var socket:=0
var carry_from:=-1

func grade(g:Dictionary)->Color:
 return Prefs.grade(5,JADE) if g.set!=null else Prefs.grade(g.q,QUALITY[g.q])

func label(g:Dictionary)->String:
 var d:Dictionary=rules.stores
 if g.leg!=null:return d.legends[g.leg].name
 if g.set!=null:return d.sets[g.set[0]].pieces[g.set[1]].name
 if g.grow!=null:return ("觉醒·" if g.grow>=d.growth.per*d.growth.cap else "")+d.growth.name
 return d.quality[g.q].grade+d.bases[g.base].name

func legendary(k:int,box:Rect2)->void:
 if k<6:badge("relics",5,3,k+9,box,true)
 elif k<12:badge("items-rare",4,4,k-6,box,true)
 elif k<21:badge("heirlooms",3,3,k-12,box,true)
 else:badge("signatures",3,2,k-21,box,true)

func glyph(g:Dictionary,box:Rect2)->void:
 if g.leg!=null:legendary(g.leg,box)
 elif g.set!=null:
  var k:int=g.set[0]
  var n:int=g.set[1]
  if k<2:badge("items-rare",4,4,(8 if k==0 else 12)+n,box,true)
  else:badge("regalia",3,2,3*(k-2)+n,box,true)
 elif g.grow!=null:badge("items-rare",4,4,11,box,true)
 elif int(g.base) in [0,1,2,6,9]:badge("relics",5,3,BASE_ICON[g.base],box,true)
 else:badge("items-basic",4,4,BASE_ICON[g.base],box,true)
 draw_rect(box,grade(g),false,2.)

func trait_text(a:Dictionary,g:Dictionary)->String:
 var key:int=a.k
 var d:Dictionary=rules.stores.affixes[key]
 if key==0 and a.t==1 and g.slot==0:return "近战溅射   命中伤害的 %d%%"%roundi(rules.stores.wave.splash*100)
 var percent:bool=key in [5,6,7,8]
 return "%s  +%s"%[d.name,String.num(a.v*(100. if percent else 1.),2)+("%" if percent else "")]

func story(k:int)->String:
 if k<12:return RELIC_TEXT[k]
 if k<21:return rules.stores.legends[k].desc
 return UNIQUE_TEXT[k-21]

func full_help(g:Dictionary)->Array:
 var d:Dictionary=rules.stores
 var info:=[label(g)+("   +%d"%g.level if g.level>0 else "")+"   ·   %d 级"%g.lv]
 info.append(d.titles[g.slot]+"    "+d.quality[g.q].name+("    已锁定" if g.keep else ""))
 if g.leg!=null:info.append(story(g.leg))
 if g.set!=null:
  var k:int=g.set[0]
  info.append(d.sets[k].name+"   %d / 3"%state.items.sets[k])
  for i in 2:info.append("%d 件    "%(2+i)+SET_BONUS[k][i])
 if g.grow!=null:info.append("击杀 %d / %d   攻击 +%d"%[g.grow,d.growth.cap*d.growth.per,mini(g.grow/d.growth.per,d.growth.cap)])
 for a in g.aff:info.append("T%d    "%a.t+trait_text(a,g))
 if g.skill!=null:info.append(power_text(g.skill))
 for h in g.holes:info.append("宝石    "+("空槽" if h==null else d.mats[h]))
 info.append("售价  %d 金"%g.price)
 return info

func drops()->void:
 if state.items.ground.is_empty() or state.heavy and state.leader==null:return
 var placed:Array[Rect2]=[]
 var visible:Array=state.items.ground.filter(func(g):return g.q>=minimum or Input.is_key_pressed(KEY_ALT))
 visible.sort_custom(func(a,b):return a.q>b.q or (a.q==b.q and a.id<b.id))
 for g in visible:
  var p:=Vector2(g.p[0],g.p[1])
  var m:Vector2=map_view.pixel(p,.17)
  if m.x<30. or m.x>wide-30. or not on_field(m):continue
  var tint:=grade(g)
  var h:Vector2=map_view.pixel(p,.5+g.q*.39)
  if map_view.zoom>55:jewel(m.x,m.y,4.2,tint)
  if placing_active() or state.leader==null:continue
  var name_text:=label(g)
  var width:=body.get_string_size(name_text,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+43.
  var box:=Rect2(clampf(h.x-width*.5,4.,wide-4.-width),h.y-24,width,24.)
  var bump:=0
  while bump<5 and placed.any(func(v):return v.intersects(box)):
   box.position.y-=26.
   bump+=1
  if bump==5 or box.position.y<42 or box.end.y>=tall-280.:continue
  placed.append(box)
  var hot:=box.has_point(pointer)
  draw_line(m,Vector2(h.x,box.end.y),Color(tint,.6),1.)
  draw_rect(box,Color("#171109f0") if hot else Color("#0b0805cc"))
  draw_rect(box,tint if hot or g.id==state.picking else Color(tint,.38),false,1.)
  glyph(g,Rect2(box.position+Vector2(2,2),Vector2(20,20)))
  tx(name_text,box.position.x+28,box.position.y+11,15,tint)
  var tip_text:=[name_text+"    %d 级"%g.lv,"点击让英雄前往拾取",key_text("sweep")+"  拾取周围 %d 米内的装备"%rules.stores.loot.areaR]
  note("loot"+str(int(g.id)),box,tip_text)

func placing_active()->bool:
 return game.hud.placing>=0 or game.hud.drag or casting>=0 or academy or inventory or gifts
