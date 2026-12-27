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
 return JADE if g.set!=null else QUALITY[g.q]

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

# Names stand over the finer drops by themselves, over the rest while Alt is held or the pointer is on them.
func drops()->void:
 if state.items.ground.is_empty() or state.leader==null or placing_active():return
 var every:=Input.is_key_pressed(KEY_ALT)
 var near:int=game.controls.drop_at(pointer)
 var shown:Array=state.items.ground.filter(func(g):return int(g.id)==near or g.q>=minimum and (every or g.q>=2 or g.set!=null))
 var tier:=func(g):return 45 if g.set!=null else int(g.q)*10
 shown.sort_custom(func(a,b):return tier.call(a)>tier.call(b) or tier.call(a)==tier.call(b) and a.id<b.id)
 if not every and shown.size()>10:shown.resize(10)
 var placed:Array[Rect2]=[]
 for g in shown:
  var foot:=Vector2(g.p[0],g.p[1])
  var spot:Vector3=Vector3(foot.x,map_view.elevation(foot)+3.85,foot.y)
  if map_view.cam.is_position_behind(spot):continue
  var m:Vector2=map_view.cam.unproject_position(spot)
  if m.x<-110. or m.x>wide+110. or m.y<-50. or m.y>tall-180.:continue
  name_plate(g,m,int(g.id)==near,placed)

func name_plate(g:Dictionary,m:Vector2,near:bool,placed:Array[Rect2])->void:
 var legend:bool=g.set==null and g.q>=4
 var grand:bool=legend or g.set!=null
 var tint:=grade(g)
 var name_text:=label(g)
 var crest:="◆" if g.set!=null else ("★" if g.q>=4 else ("✦" if g.q>=3 else ""))
 var tag:="套装" if g.set!=null else ("传奇" if g.q>=4 else ("史诗" if g.q>=3 else ""))
 var n:=11 if grand else 10
 var art:=18. if legend else 16.
 var x:=5.+art+4.
 var w:=x+width_of(name_text,n)+7.
 if crest!="":w+=width_of(crest,9)+4.
 if tag!="":w+=width_of(tag,8)+11.
 var box:=Rect2(m.x-w*.5,m.y-art-6.,w,art+6.)
 while placed.any(func(v):return v.intersects(box)):box.position.y-=26.7
 placed.append(box)
 var hot:=near or box.has_point(pointer)
 var rare:bool=g.q>=3 or g.set!=null
 for i in (4 if rare else 2):draw_rect(box.grow(1.5+i*2.),Color(tint,.07 if rare or hot else .04))
 grad(box,Color("#141210f0").lerp(Color(tint,.95),.09 if g.q>1 else 0.),Color("#080706f7"))
 rim(box,LIGHT if hot else Color(GOLD if legend else tint,.9 if rare else .7),1.2 if legend else 1.)
 if rare:rim(box.grow(-1.2),Color(tint,.35))
 glyph(g,Rect2(box.position+Vector2(4,3),Vector2(art,art)))
 x+=box.position.x
 var y:=box.get_center().y
 if crest!="":
  tx(crest,x,y,9,tint)
  x+=width_of(crest,9)+4.
 tx(name_text,x,y,n,tint)
 if tag!="":
  x+=width_of(name_text,n)+4.
  var seal_box:=Rect2(x,y-6.5,width_of(tag,8)+7.,13.)
  draw_rect(seal_box,WARM if legend else Color(0,0,0,.5))
  rim(seal_box,GOLD if legend else tint)
  tx(tag,x+3.5,y,8,Color("#1a0f05") if legend else tint)
 note("loot"+str(int(g.id)),box,[name_text+"    %d 级"%g.lv,"点击让英雄前往拾取","I  拾取周围 %d 米内的装备"%rules.stores.loot.areaR])

func placing_active()->bool:
 return game.hud.placing>=0 or game.hud.drag or casting>=0 or academy or inventory or gifts
