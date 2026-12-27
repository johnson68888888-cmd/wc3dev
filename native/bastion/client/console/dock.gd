# The hero at the left edge of the field: who, how well, what is unspent, and whether the deputy leads.
extends "res://console/radar.gd"

# Talent tiers the hero has reached without a pick.
func ready_gifts(h:Dictionary)->int:
 var tiers:Array=rules.champion.kinds[Ids.hero_index(h.k)].talents
 return range(tiers.size()).filter(func(j):return h.gifts[j]==null and h.level>=tiers[j].at).size()

func hero_tag()->void:
 var h=state.leader
 if h==null:return
 var name_text:String=rules.units[h.k].name
 var alive:bool=h.id!=0
 var box:=Rect2(10,50,143,53)
 var unspent:int=h.points+ready_gifts(h)
 var help:={"t":"%s · %d 级"%[name_text,h.level],"key":key_of("hero")}
 if alive:
  help.lines=["生命 %d / %d"%[ceili(h.hp),ceili(h.stat.hp)],"魔法 %d / %d"%[floori(h.mp),h.stat.mana]]
  if h.points>0:help.lines.append("可分配技能点 +%d（按住 O 再按技能键）"%h.points)
  if ready_gifts(h)>0:help.lines.append("可选天赋 %d 项"%ready_gifts(h))
  help.foot="左键选中并跳转镜头"
 else:help.lines=["英雄已阵亡，前往英雄祭坛复活"]
 note("hero" if alive else "seek_altar",box,[help])
 var hot:=box.has_point(pointer)
 frame(box)
 if picked_hero():rim(box,LIGHT,2.)
 elif hot:rim(box,GOLD)
 var art:=Rect2(15,55,43,43)
 portrait(false,h.k,art,alive)
 var xp:Array=rules.champion.xpTo
 var lv:int=h.level
 var from:float=xp[lv-2] if lv>=2 else 0.
 var share:float=clampf((h.xp-from)/(xp[lv-1]-from),0.,1.) if lv<=xp.size() else 1.
 draw_rect(Rect2(16,95,41,2.5),Color(0,0,0,.8))
 draw_rect(Rect2(16,95,41*share,2.5),XP[0])
 var lw:=7.+width_of(str(lv),11,numbers)
 draw_rect(Rect2(58-lw,82,lw,13),Color(0,0,0,.78))
 tx(str(lv),58-lw*.5,88.5,11,INK,numbers,true)
 cap(key_of("hero"),16,56,8)
 if alive and unspent>0:
  var plus:=Rect2(43,54,17,12)
  draw_rect(plus,WARM)
  tx("+%d"%unspent,51,60,9,Color("#1a0f05"),body,true)
 if not alive:tx("阵亡",36,77,12,EMBER,title,true)
 tx(name_text,67,66,12,TITLE if alive else FAINT,title)
 var life:float=h.hp/maxf(h.stat.hp,1.) if alive else 0.
 bar(Rect2(67,79,82,5),life,HP[0] if life>.6 else (WARM if life>.3 else EMBER))
 bar(Rect2(67,89,82,4),h.mp/maxf(h.stat.mana,1.) if alive else 0.,MANA[0])
 if not deputy_live():return
 var whole:=deputy_level(state.deputy)==4
 var pilot:={"t":"英雄托管","lines":["自动复活、加点、配装、刷野与回防"]}
 if whole:pilot.need=["副官 L4 已全权托管全军与英雄"]
 icon_btn("duty3","control:pilot",Rect2(159,69,19,19),state.deputy[3],[pilot],not whole)
