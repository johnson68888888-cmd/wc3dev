# Names, pictures and tooltips of every carried thing, worded as in the web client from the shared rule tables.
extends "res://war/board.gd"
const QUALITY=[Color("#c9c3b4"),Color("#4fdc5a"),Color("#4f8cff"),Color("#b54dff"),Color("#ff9d26")]
const JADE=Color("#8cff4d")
const SOCKET=Color("#e8a85a")
const BASE_ICON=[4,5,6,8,9,11,7,12,10,8,15,13,14]
const MAT_USE=["用于强化和军械库熔炼。分解装备、营地掉落和未掉装备的精英提供。","用于铭刻。来自营地首领或分解精良及以上装备。",
 "用于升品。来自首领或分解史诗及以上装备。","同色碎宝石满 3 颗自动合成 1 颗完整宝石。","同色完整宝石满 3 颗自动合成 1 颗完美宝石。","完美宝石已达最高等级。"]

func grade(g:Dictionary)->Color:
 return Prefs.grade(5,JADE) if g.set!=null else Prefs.grade(g.q,QUALITY[g.q])

func bare_name(g:Dictionary)->String:
 var d:Dictionary=rules.stores
 if g.get("art")!=null:return d.artifacts[g.art].name
 if g.leg!=null:return d.legends[g.leg].name
 if g.set!=null:return d.sets[g.set[0]].pieces[g.set[1]].name
 if g.grow!=null:return ("觉醒·" if g.grow>=d.growth.per*d.growth.cap else "")+d.growth.name
 return d.quality[g.q].grade+d.bases[g.base].name

func label(g:Dictionary)->String:
 return bare_name(g)+(" +%d"%g.level if g.level>0 else "")

func legendary(k:int,box:Rect2)->void:
 if k<6:tile("relics",5,3,k+9,box)
 elif k<12:tile("items-rare",4,4,k-6,box)
 elif k<21:tile("heirlooms",3,3,k-12,box)
 else:tile("signatures",3,2,k-21,box)

func legend_icon(k:int,box:Rect2)->void:
 legendary(k,box)
 rim(box,QUALITY[4],2.)

func base_icon(base:int,box:Rect2)->void:
 if base in [0,1,2,6,9]:tile("relics",5,3,BASE_ICON[base],box)
 else:tile("items-basic",4,4,BASE_ICON[base],box)

func artifact_icon(kind:int,box:Rect2,live:=true)->void:
 var tint:=Color.WHITE if live else Color(.36,.36,.36)
 if kind<2:tile("items-rare",4,4,6+kind,box,tint)
 elif kind==2:tile("swordmaster",4,2,6,box,tint)
 else:tile("icons-lich",3,3,8,box,tint)

func artifact_lines(kind:int)->Array:
 var v:Dictionary=rules.stores.artifacts[kind].effect
 match kind:
  0:return ["穿刺箭化为连锁闪电，击中线上首个敌人后，在 %s 米内再跳 %d 次"%[measure(v.r),v.jumps],"每次造成穿刺箭伤害的 %s，破晓眩晕延长 %s 秒"%[pct(v.dmg),
   measure(v.stun)]]
  1:return ["震地范围增加 %s 米，点燃敌人 %s 秒"%[measure(v.stompR),measure(v.burn)],
   "不屈延长 %s 秒，施放时为 %s 米内己方建筑恢复 %d 生命"%[measure(v.unbowedDur),measure(rules.champion.spells[9].ranks[0].r),v.mend]]
  2:return ["剑刃风暴延长 %s 秒，范围增加 %s 米"%[measure(v.stormDur),measure(v.stormR)],
   "疾风步破隐触发 %s 米烈焰新星，点燃敌人 %s 秒"%[measure(v.novaR),measure(v.burn)]]
  _:return ["霜冻新星范围增加 %s 米，冰冻延长 %s 秒"%[measure(v.novaR),str(v.freezeAdd)],
   "冰霜巨龙延长 %s 秒，额外召唤 %d 只食尸鬼"%[measure(v.wyrmDur),v.extraGhoul]]

func glyph(g:Dictionary,box:Rect2,frame_width:=2.)->void:
 if g.get("art")!=null:artifact_icon(g.art,box)
 elif g.leg!=null:legendary(g.leg,box)
 elif g.set!=null:
  var k:int=g.set[0]
  var n:int=g.set[1]
  if k<2:tile("items-rare",4,4,(8 if k==0 else 12)+n,box)
  else:tile("regalia",3,2,3*(k-2)+n,box)
 elif g.grow!=null:tile("items-rare",4,4,11,box)
 else:base_icon(int(g.base),box)
 rim(box,grade(g),frame_width)

func mat_icon(k:int,box:Rect2)->void:tile("forge",3,4,k,box)

func amount_text(k:int,v:float)->String:
 var share:bool=k in [5,6,7,8]
 return signed(v*100.,1,"%") if share else signed(v,2)

func affix_text(k:int,v:float)->String:
 var name_text:String="主属性（%s）"%ATTRS[int(rules.champion.kinds[Ids.hero_index(state.leader.k)].primary)][
  0] if k==11 else rules.stores.affixes[k].name
 return "%s %s%s"%[name_text,amount_text(k,v),"（%s 米）"%measure(rules.champion.spells[8].ranks[0].r) if k==0 else ""]

func legend_text(k:int)->String:
 var v:Dictionary=rules.stores.legends[k]
 if v.has("desc"):return v.desc
 var near:=measure(rules.champion.spells[8].ranks[0].r)
 match k:
  0:return "普攻对目标周围 %s 米内其他僵尸额外造成 %d 伤害"%[near,v.dmg]
  1:return "施放盾墙时恢复 %d 生命"%v.heal
  2:return "普攻暴击时闪电跳向 %s 米内的 %d 个僵尸，每跳 %d 伤害"%[measure(v.r),v.jumps,v.dmg]
  3:return "烈刃突袭落地时对 %s 米内僵尸造成 %d 伤害"%[measure(v.r),v.dmg]
  4:return "普攻减速目标及周围 %s 米内僵尸 %s 秒，对周围僵尸额外造成 %d 伤害"%[near,measure(v.slow),v.dmg]
  5:return "霜冻新星中心 %s 米内额外造成 %d 伤害"%[measure(v.r),v.dmg]
  6:return "英雄的攻击命中时 %s 几率放出连锁闪电，依次跳向 %s 米内最近的 %d 个僵尸，每跳 %d 伤害"%[pct(v.chance),measure(v.r),v.jumps,v.dmg]
  7:return "穿刺箭向两侧 %d 度各多射一支，造成 %s 伤害"%[v.angle,pct(v.dmg)]
  8:return "火雨结束后原地留下 %s 秒火焰地面，每秒 %d 伤害"%[measure(v.dur),v.dps]
  9:return "英雄击杀的僵尸 %s 几率爆炸，对 %s 米内的僵尸造成 %d 伤害"%[pct(v.chance),measure(v.r),v.dmg]
  10:return "破晓冷却减少 %d 秒，施放后 %s 秒内英雄受到的伤害减少 %s"%[v.cd,measure(v.ward),pct(1.-v.take)]
  11:return "英雄附近或光环内的士兵每次攻击恢复 %d 生命"%v.heal
  21:return "震地留下 %s 秒裂地，范围内减速 %s"%[measure(v.dur),pct(v.slow)]
  22:return "不屈结束时自动施放一次震地，最低 %d 级"%v.minLv
  23:return "剑刃风暴期间每次击杀延长 %s 秒，最多延长 %s 秒"%[measure(v.step),measure(v.max)]
  24:return "疾风步破隐后剑影在原地追加 %s 伤害的斩击"%pct(v.pct)
  25:return "食尸鬼爆裂变为小型霜冻新星，冻结 %s 秒"%measure(v.dur)
 return "冰霜巨龙吐息留下 %s 秒冰面，范围内减速 %s"%[measure(v.dur),pct(v.slow)]

func set_text(k:int)->Array:
 var s:Dictionary=rules.stores.sets[k]
 match k:
  0:return ["英雄暴击几率 +"+pct(s.crit),"英雄暴击时向目标 %s 米内另一个僵尸射出追踪箭，造成 %s 伤害"%[measure(s.homingR),pct(s.homing)]]
  1:return ["建筑受到的伤害减少 "+pct(1.-s.bldTake),"英雄在城墙 %s 米内时，英雄 %s 米内的士兵护甲 +%s"%[measure(s.wallR),measure(s.armorR),
   measure(s.armor)]]
  2:return ["英雄攻速 +"+pct(s.haste),"疾风步破隐或剑刃风暴首击，向目标 %s 米内另一敌人追加一次 %s 普攻伤害的风刃"%[measure(s.r),pct(s.hit)]]
 return ["召唤物受伤减少 "+pct(1.-s.take),"召唤物命中后 %s 秒内，该敌人受到骑士及其召唤物的伤害 +%s，刷新不叠加"%[measure(s.dur),pct(s.mul-1.)]]

func jewel_text(g:Dictionary,j:int)->String:
 var color:=floori(j/3.)-1
 var rank:=j%3
 var d:Dictionary=rules.stores.gems
 var note_text:String=["力量","敏捷","智力"][color]+" +"+measure(d.armor[rank]*g.gems)
 if g.slot==0:note_text=["一技能伤害 +","二技能效果 +","大招冷却 -"][color]+"%d%%"%roundi(d.weapon[color][rank]*g.gems*100.)
 elif g.slot==5:
  var v:float=d.trinket[color][rank]*g.gems
  note_text="生命 +"+measure(v) if color==0 else "%s +%d%%"%["攻速" if color==1 else "暴击率",roundi(v*100.)]
 return rules.stores.mats[j]+" · "+note_text

func mats_text()->String:
 return "精铁 %d · 铭刻石 %d · 升品石 %d"%state.items.mats.slice(0,3)

func cost_text(cost:Array)->String:
 var out:=[]
 for i in cost.size():
  if cost[i]>0:out.append("%s %d"%[rules.stores.mats[i],cost[i]])
 return "、".join(out)

func stuff_tip(k:int)->Dictionary:
 return {"title":rules.stores.mats[k],"lines":[MAT_USE[k] if k<3 else MAT_USE[3+k%3],"库存 %d"%state.items.mats[k]]}

# The whole tooltip of a piece. `worn` hides the comparison, `raising` shows what the next upgrade changes.
func gear_tip(g:Dictionary,hint:="",worn:=true,raising:=false)->Dictionary:
 var d:Dictionary=rules.stores
 var tint:=grade(g)
 var blue:Color=QUALITY[2]
 var out:=[]
 var track:int=state.items.levels[g.slot]
 affix_notes(g,d,out,blue,raising,track)
 if g.skill!=null:
  var s:Dictionary=g.skill
  var mine:bool=int(s.k)/5==Ids.hero_index(state.leader.k) and state.leader.learned[int(s.k)%5]>0
  out.append([power_text(s)+" · T%d"%s.t,blue if mine else Color(blue,.45)])
 if g.get("heir")!=null:
  out.append(["传家宝 · 每夜提升 1 级，最高 %d 级"%g.heir if g.lv<g.heir else "传家宝 · 已恢复原等级",LIGHT])
 if g.get("art")!=null:
  for text in artifact_lines(g.art):out.append([text,QUALITY[4]])
 if g.leg!=null:out.append(["传奇："+legend_text(g.leg),QUALITY[4]])
 if g.set!=null:
  var k:int=g.set[0]
  var n:int=state.items.sets[k]
  var both:=set_text(k)
  out.append(["%s（%d/3）"%[d.sets[k].name,n],JADE])
  for i in 3:
   var on:bool=state.items.slots.slice(0,6).any(func(x):return x!=null and x.set!=null and x.set[0]==k and x.set[1]==i)
   out.append(["· "+d.sets[k].pieces[i].name,Color(JADE,1. if on else .45)])
  out.append(["2 件："+both[0],Color(JADE,1. if n>=2 else .45)])
  out.append(["3 件："+both[1],Color(JADE,1. if n>=3 else .45)])
 if g.grow!=null:
  var w:Dictionary=d.growth
  var gained:=mini(int(g.grow/w.per),int(w.cap))
  if gained>=w.cap:out.append(["已觉醒：攻击 +%d，英雄普攻按伤害的 %s 回血"%[w.cap,pct(w.steal)],QUALITY[4]])
  else:out.append(["成长：英雄击杀 %d / %d，攻击 +%d（每 %d 杀 +1，满 %d 觉醒）"%[g.grow,w.per*w.cap,gained,w.per,w.cap],QUALITY[4]])
 for i in g.holes.size():
  var j=g.holes[i]
  out.append(["宝石孔 %d · %s"%[i+1,"空" if j==null else jewel_text(g,int(j))],SOCKET])
 var foot:=upgrade_notes(g,d,track,raising,hint,out)
 var tip_out:={"title":label(g),"color":tint,"power":g.worth,"lines":out,"foot":foot,
  "sub":"%s%s · %s · 物品等级 %d"%["套装" if g.set!=null else d.quality[g.q].grade,d.bases[g.base].name,d.titles[g.slot],
   g.lv]}
 if g.q>=2 or g.set!=null:tip_out.edge=tint
 if not worn:tip_out.vs=versus_worn(g)
 return tip_out

func affix_notes(g:Dictionary,d:Dictionary,out:Array,blue:Color,raising:bool,track:int)->void:
 for i in g.aff.size():
  var a:Dictionary=g.aff[i]
  var k:int=a.k
  var text:=affix_text(k,a.v)
  var tail:=" · T%d"%a.t if a.t>0 else ""
  var blow:bool=k==0 and a.t==1 and g.slot==0
  if blow:text="近战溅射 普攻伤害的 %s（%s 米）"%[pct(d.wave.splash),measure(rules.champion.spells[8].ranks[0].r)]
  elif raising and track<d.upgrade.max:text+=" → "+amount_text(k,g.next[i].v)
  text+=tail
  var full:bool=k==6 and state.leader.stat.crit>=rules.champion.cap.crit or k==8 \
   and state.leader.stat.evade>=rules.champion.cap.evade
  if full:out.append([text+"（英雄已到上限）",EMBER])
  else:out.append([text,Color.WHITE if i==0 else blue])

func upgrade_notes(g:Dictionary,d:Dictionary,track:int,raising:bool,hint:String,out:Array)->Array:
 var foot:=[]
 if raising:
  if track>=d.upgrade.max:foot.append("已经强化到最高级 +%d"%d.upgrade.max)
  else:
   var need:int=d.upgrade.cost[track][0]
   var all:=0
   for n in range(track,int(d.upgrade.max)):all+=int(d.upgrade.cost[n][0])
   for row in [["强化到 +%d"%(track+1),need],["强化到 +%d 共需"%d.upgrade.max,all]]:
    out.append(["%s：精铁 %d"%row,INK if state.items.mats[0]>=row[1] else EMBER])
 else:foot.append("穿上即生效 · 出售 %d 金"%g.price)
 foot.append("部位 +%d，本件上限 +%d"%[g.level,d.upgrade.caps[g.q]])
 if g.slot==0 and d.upgrade.caps[g.q]>=d.upgrade.max:
  var kind:=Ids.hero_index(state.leader.k)
  var a:Dictionary=d.awakening[kind]
  var awake:bool=g.level>=d.upgrade.max
  var s:="+%d %s%s · %s %s 米内最多 %d 个额外目标，各受 %s 普攻伤害"%[d.upgrade.max,a.name,"（已觉醒）" if awake else "",
   ["分射","冲击波","前方剑气","冲击波"][kind],measure(a.r),d.wave.targets,pct(a.pct)]
  if awake:out.append([s,Color.WHITE])
  else:foot.append(s)
 if hint!="":foot.append(hint)
 return foot

func totals(g:Dictionary)->Dictionary:
 var out:={}
 for a in g.aff:out[int(a.k)]=out.get(int(a.k),0.)+a.v
 if g.leg!=null:
  for b in rules.stores.legends[g.leg].get("bonus",[]):out[int(b[0])]=out.get(int(b[0]),0.)+b[1]
 return out

func versus_worn(g:Dictionary)->Dictionary:
 var old=state.items.slots[g.slot]
 var part:String=rules.stores.titles[g.slot]
 if old==null:return {"name":"空的%s栏"%part,"gain":g.gain,"rows":[]}
 var now:=totals(g)
 var was:=totals(old)
 var rows:=[]
 for k in 15:
  var v:float=now.get(k,0.)-was.get(k,0.)
  var s:=amount_text(k,v)
  if s.strip_edges().trim_prefix("+").trim_prefix("-") in ["0","0%"]:continue
  rows.append([rules.stores.affixes[k].name+" "+s,v>0.])
 return {"name":"身上的%s：%s（%d 级）"%[part,label(old),old.lv],"gain":g.gain,"rows":rows}

func item_icon(k:int,box:Rect2,live:=true)->void:
 var tint:=Color.WHITE if live else Color(.42,.42,.42)
 if k==0:tile("items-basic",4,4,7,box,tint)
 else:tile("relics",5,3,1+k,box,tint)

func item_effect(k:int)->String:
 var d:Dictionary=rules.stores.items[k]
 match k:
  0:return "恢复 %d 生命"%d.heal
  1:return "全军攻速提升、移速 +%d%%，持续 %d 秒"%[roundi((rules.stores.buff.hasteSpd-1.)*100.),d.haste]
 return "将英雄与 %d 米内友军传回指挥中心并恢复 %d 生命"%[d.tp,d.tpHeal]

func item_tip(k:int,price:String,hint:="")->Dictionary:
 var d:Dictionary=rules.stores.items[k]
 var foot:=["用完即消失，每格最多 %d 个，冷却 %d 秒 · %s"%[d.stack,d.cd,price]]
 if hint!="":foot.append(hint)
 return {"title":d.name,"color":INK,"sub":"消耗品","lines":[[item_effect(k),Color.WHITE]],"foot":foot}
