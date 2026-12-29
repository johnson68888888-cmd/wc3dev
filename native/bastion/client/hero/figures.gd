# Hero attributes, combat figures and their sources.
extends "res://world/results.gd"

const BLUE=Color("#5b97ea")
@onready var ATTRS:=[[tr("力量"),Color("#b9573f")],[tr("敏捷"),Color("#69a64c")],[tr("智力"),Color("#4f7fc4")]]
const HP_MID=[Color("#e0a83a"),Color("#8a5a12")]
const HP_LOW=[Color("#e2452a"),Color("#78120a")]
const EFFECT_EDGES={"aura":GOLD,"buff":Color("#5f9c4a"),"debuff":Color("#b0473a")}
const EFFECT_TONES={"aura":LIGHT,"buff":UP,"debuff":EMBER}
@onready var EFFECT_KINDS:={"aura":tr("光环"),"buff":tr("增益"),"debuff":tr("减益")}
@onready var GIVES:=[tr("每点 +{0} 生命、+{1} 生命恢复/秒"),tr("每点 +{0} 护甲、+{1}% 攻速"),tr("每点 +{0} 魔法、+{1} 魔法恢复/秒")]
var state:Dictionary
var map_view
var rules:Dictionary
# Longest time seen left on each running effect, so its sweep knows the full length.
var spans:={}

func picked_hero()->bool:
 var h=game.s.get("leader")
 return h!=null and h.id!=0 and game.s.roster[h.k]>0

func split_words(s:String,width:=270.)->Array:
 if Words.english:return fold(s,width,13)
 var lines:=[]
 var row:=""
 for c in s:
  if body.get_string_size(row+c,HORIZONTAL_ALIGNMENT_LEFT,-1,13).x>width and c not in "，。、；：！？）％% ":
   var keep:=row.length()
   while keep>0 and (row[keep-1]+c).to_utf8_buffer().size()==2 and row[keep-1]!=" " and c!=" ":
    keep-=1
    c=row[keep]+c
   if keep==0:
    c=c.right(1)
    keep=row.length()
   row=row.left(keep)
   lines.append(row.strip_edges())
   row=""
  row+=c
 if not row.is_empty():lines.append(row.strip_edges())
 return lines

func xp_span(h:Dictionary)->Array:
 var xp:Array=rules.champion.xpTo
 var lv:int=h.level
 if lv>xp.size():return [1.,1.]
 var prev:float=xp[lv-2] if lv>=2 else 0.
 return [h.xp-prev,xp[lv-1]-prev]

# One number for a fighter: sustained damage, effective health and speed, with the web client's weights.
func power(a:Dictionary)->float:
 var armor:float=minf(a.armor,rules.soft.at)+maxf(a.armor-rules.soft.at,0.)*rules.soft.rate
 var dps:float=a.damage/a.rate*(1.+minf(a.crit,1.)*(a.mul-1.))*(1.+a.range*.02)
 var body_hp:float=a.hp*(1.+armor*rules.armor_k)/(1.-minf(a.evade,.9))
 return dps*8.+body_hp*.5+a.speed*20.

func pct(v:float)->String:
 return measure(snappedf(v*100.,.1))+"%"

# A figure as the panel writes it: "n" whole, "1" and "2" decimals, "s" seconds, "%" a share.
func written(v:float,how:String)->String:
 match how:
  "n":return str(roundi(v))
  "1":return measure(snappedf(v,.1))
  "s":return (tr("{0} 秒") if Words.english else "{0}s").format([measure(snappedf(v,.01))])
  "%":return "%d%%"%roundi(v*100.)
 return measure(snappedf(v,.01))

func change(v:float,how:String)->String:
 var s:=written(absf(v),how)
 for c in s:
  if c in "123456789":return ("-" if v<0. else "+")+s
 return ""

# The value now, the change from the plain hero, and one row per source.
func figures(base:float,parts:Array,now:float,how:String)->Dictionary:
 var rows:=[]
 var sum:=base
 for p in parts:
  sum+=p[1]
  var s:=change(p[1],how)
  if s!="":rows.append([p[0],s,1 if (p[1]>0.)!=(how=="s") else -1])
 var rest:=change(now-sum,how)
 if rest!="":rows.append([tr("光环与状态"),rest,1 if (now>sum)!=(how=="s") else -1])
 if not rows.is_empty():rows=[[tr("基础"),written(base,how)]]+rows+[[tr("当前"),written(now,how)]]
 return {"value":written(base,how),"delta":change(now-base,how),"bad":(now<base)!=(how=="s"),"rows":rows}

func tech_label(k:int)->String:
 var d:Dictionary=rules.studies.subjects[k]
 var pick=state.tech.picked[k]
 return tr("{0} {1} 级").format([d.name,int(state.tech.levels[k])])+("" if pick==null else " · "+d.picks[int(pick)])

@onready var OWN:=tr("装备、天赋与镶嵌")
func hero_figures(h:Dictionary)->Dictionary:
 var a:Dictionary=h.stat
 var p:Dictionary=h.plain
 var now:Dictionary=state.unit.stat
 var kind:=Ids.hero_index(h.k)
 var boost:Dictionary=state.bonus
 var out:={}
 var hit:float=a.damage*(boost.damage-1.)
 var parts:=[[OWN,a.damage-p.damage],[tech_label(0),hit]]
 if state.double>state.step:parts.append([tr("双倍伤害"),(a.damage+hit)*(rules.stores.buff.dmg2xMul-1.)])
 out.atk=figures(p.damage,parts,now.damage,"n")
 out.arm=figures(p.armor,[[OWN,a.armor-p.armor]],now.armor,"1")
 parts=[[OWN,a.rate-p.rate],[tech_label(0),a.rate*(boost.rate-1.)]]
 if state.haste>state.step:parts.append([tr("嗜血极速"),a.rate*boost.rate*(rules.stores.buff.hasteRate-1.)])
 out.rate=figures(p.rate,parts,now.rate,"s")
 parts=[[OWN,a.speed-p.speed]]
 if state.haste>state.step:parts.append([tr("嗜血极速"),a.speed*(rules.stores.buff.hasteSpd-1.)])
 out.speed=figures(p.speed,parts,now.speed,"2")
 out.range=figures(p.range,[[OWN,a.range-p.range]],now.range,"1")
 var sight:float=rules.units[h.k].sight
 out.sight=figures(sight,[[tr("夜晚与天气"),sight*(state.sight-1.)]],sight*state.sight,"1")
 parts=[]
 var own:float=a.crit-p.crit
 for j in 4:
  var sp:Dictionary=rules.champion.spells[kind*5+j]
  if sp.passive and h.learned[j]>0 and sp.ranks[0].has("chance") and sp.key!="core:frostmourne":
   var c:float=sp.ranks[int(h.learned[j])-1].chance+h.skill_bonus[j]
   parts.append([sp.name,c])
   own-=c
 out.crit=figures(p.crit,[[OWN,own]]+parts,now.crit,"%")
 out.regen=figures(p.regen,[[OWN,a.regen-p.regen]],now.regen,"1")
 return out

func note_figure(row:int,key:String,label:String,f:Dictionary,make:Callable)->void:
 figure(row,key,label,f.value)
 if f.delta!="":tx(f.delta,figure_x()+8.+width_of(f.value,22,numbers),663.+33.*row,12,EMBER if f.bad else UP,numbers)
 rich("block",Rect2(830,648.+33.*row,225,29),make)

# Label, plain value and its change, two to a row, with the web client's columns.
func stat_grid(rows:Array,top:=719.)->void:
 rule(830,top,225)
 for i in rows.size():
  var r:Dictionary=rows[i]
  var x:=830.+118.*(i%2)
  var y:=stat_mid(top,i)
  var edge:=x+107.
  if r.get("delta","")!="":
   var stacked:=Words.english and i<4 and width_of(r.label,12)+width_of(r.value,13,numbers)+width_of(
    r.delta,11,numbers)>101.
   rtx(r.delta,edge,y+(6. if stacked else 1.),10,EMBER if r.bad else UP,numbers)
   if stacked:y-=6.
   else:edge-=width_of(r.delta,10,numbers)+3.
  var font:Font=numbers if r.value.unicode_at(0)<256 else body
  var space:=edge-x-width_of(r.value,13,font)-3.
  stat_name(r.label,space,x,stat_mid(top,i),12,i<4)
  rtx(r.value,edge,y,13,INK,font)
  rich("block",Rect2(x,stat_mid(top,i)-9,110,18),func()->Dictionary:return {"title":r.label,"lines":r.get("tip",[]), \
   "rows":r.get("rows",[])})

func attribute_tip(i:int,h:Dictionary)->Dictionary:
 var kind:Dictionary=rules.champion.kinds[Ids.hero_index(h.k)]
 var per:Dictionary=rules.champion.perPoint
 var main_one:bool=int(kind.primary)==i
 var up:=measure(kind.gain[i])
 var gained:float=kind.gain[i]*(h.level-1)
 var pair:Array=[[per.hp,per.regen],[per.armor,per.aspd*100.],[per.mana,per.manaRegen]][i]
 var rows:Array=[
  [[tr("生命"),"+%d"%roundi(gained*per.hp),1],[tr("生命恢复"),tr("+{0}/秒").format([measure(snappedf(gained*per.regen,
   .1))]),1]],
  [[tr("护甲"),"+"+measure(snappedf(gained*per.armor,.1)),1],[tr("攻速"),"+%d%%"%roundi(gained*per.aspd*100.),1]],
  [[tr("魔法"),"+%d"%roundi(gained*per.mana),1],[tr("魔法恢复"),tr("+{0}/秒").format([
   measure(snappedf(gained*per.manaRegen,.1))]),1]]][i]
 if main_one:rows.append([tr("攻击"),"+%d"%roundi(gained*per.dmg),1])
 var d:={"title":"%s %d"%[ATTRS[i][0],floori(h.attrs[i])],"sub":(
   tr("主属性 · 每级 +{0}") if main_one else tr("每级 +{0}")).format([up]),
  "lines":[GIVES[i].format([measure(pair[0]),measure(pair[1])])],"rows":rows}
 if main_one:d.lines.append(tr("主属性：每点再 +{0} 攻击").format([measure(per.dmg)]))
 var xp:Array=rules.champion.xpTo
 if h.level<=xp.size():d.foot=[tr("升到 {0} 级还差 {1} 经验").format([int(h.level+1),maxi(0,int(xp[h.level-1]-h.xp))])]
 return d

func attributes(h:Dictionary)->void:
 var kind:Dictionary=rules.champion.kinds[Ids.hero_index(h.k)]
 for i in 3:
  var x:=495.+104.5*i
  grad(Rect2(x,752,2,50),ATTRS[i][1],Color(ATTRS[i][1],.35))
  var main_one:bool=int(kind.primary)==i
  tx(ATTRS[i][0],x+10,760,12,DIM)
  if main_one:
   var mark:=Vector2(x+15,810) if Words.english else Vector2(x+42,760)
   jewel(mark.x,mark.y,3.,Color("#9c8258"))
   tx(tr("主属性"),mark.x+7,mark.y,11,Color("#c9a86c"))
  var amount:=str(floori(h.attrs[i]))
  tx(amount,x+10,783,25,Color("#e9d3a4") if main_one else INK,numbers)
  tx(tr("+{0}/级").format([measure(kind.gain[i])]),x+15+width_of(amount,25,numbers),789,10,FAINT)
  rich("block",Rect2(x,752,98,50),attribute_tip.bind(i,h))

func portrait_tip(h:Dictionary)->Dictionary:
 var d:={"title":rules.units[h.k].name,"lines":[tr("等级 {0}").format([int(h.level)])]}
 if h.points>0:d.lines.append(tr("{0} 点技能点未分配").format([int(h.points)]))
 d.lines.append(tr("点击：镜头移到这里"))
 return d

func power_tip()->Dictionary:
 return {"title":tr("战力"),"lines":[tr("持续输出（含暴击、射程）、有效生命（含护甲、闪避）与移速的综合评分"),tr("英雄另计已学技能等级与装备特效")]}
