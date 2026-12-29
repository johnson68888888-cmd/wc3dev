# Project forecasts, prices, effects and requirements for the technology tree.
extends "res://hero/spells.gd"

var academy:=false
var topic:=0
var school:={}
var queried:=-1
# The chosen node of the tree, and the topic it was chosen under: another topic from outside clears it.
var study_id:=""
var study_topic:=-1
var study_city:=false
var study_go:={}
# Above 99 the picture comes from the combat sheet.
const TECH_ICON=[100,105,108,1,4,5,2,3,6,7,8,9]

func project_for(k:int)->int:
 for i in range(12,19):
  if int(rules.studies.subjects[i].place)==k:return i
 return -1

func plan_for(k:int,tier:int)->Dictionary:
 return rules.buildings[k] if tier==0 else rules.designs[k][tier-1]

func study_job(k:int)->Dictionary:
 for item in state.tech.jobs:
  if item.topic==k:return item
 return {}

func remaining(j:Dictionary)->String:
 return tr("{0} 秒").format([ceili((j.end-state.step)/20.)])

# One node of the tree: what it is called, what it does, its price and why it cannot start yet.
func quote(id:String,name_text:String,art:Array,source:int,effect:String)->Dictionary:
 return {"id":id,"name":name_text,"art":art,"source":source,"effect":effect,"cost":[],"seconds":0,"done":false,
  "lost":false,"job":{},"need":"","topic":-1}

func study_reason(k:int)->String:
 var why:String=school.entries[k].reason
 match why:
  "需要先建造":return tr("需{0}").format([rules.buildings[rules.studies.subjects[k].place].name])
  "请先完成城防扩建":return tr("需要要塞")
  "需要建成兵营":return tr("需要兵营")
 return tr(why)

func price_of(k:int,step:int)->Array:
 var fees:Array=rules.studies.subjects[k].fees
 if step<=fees.size():return fees[step-1]
 if step==int(state.tech.levels[k])+1 and school.entries[k].price!=null:return school.entries[k].price
 var o:Dictionary=rules.studies.refine
 var many:=minf(o.top,1.+o.rise*(step-fees.size()))
 var base:Array=fees.back()
 return [roundi(base[0]*many),roundi(base[1]*many),o.seconds]

func settle(n:Dictionary,k:int,step:int,before:String,side:=-1)->Dictionary:
 var now:int=state.tech.levels[k]
 var chosen=state.tech.picked[k] if k<3 else null
 var price:=price_of(k,step)
 n.topic=k
 n.cost=[price[0],price[1]]
 n.seconds=price[2]
 n.lost=side>=0 and chosen!=null and int(chosen)!=side
 n.done=now>=step and not n.lost
 var job:=study_job(k)
 if now+1==step and not job.is_empty() and (side<0 or job.pick!=null and int(job.pick)==side):n.job=job
 if now+1<step:n.need=tr("需{0}").format([before])
 elif now+1==step:
  n.need=study_reason(k)
  n.poor=school.entries[k].reason=="资源不足"
 return n

func study_effect(k:int,step:int,side:=-1)->String:
 var b:Dictionary=rules.studies.bonus
 var lv:=mini(step,3)
 var one:=2 if step>=3 and side==1 else lv
 var two:=2 if step>=3 and side==0 else lv
 match k:
  0:return tr("全军与防御塔伤害 +{0}{1}").format([pct(b.weaponDmg[one]),tr("，攻速 +{0}").format([
   pct(b.speed)]) if side==1 else ""])
  1:return tr("士兵护甲 +{0}，生命 +{1}").format([int(b.armorAdd[one]),pct(b.armorHp[two])])
 return tr("建筑生命 +{0}，防御塔射程 +{1} 米").format([pct(b.fortHp[one]),int(b.fortRange[two])])

func refine_gain(n:int)->String:
 return pct(rules.studies.refine.gain*pow(n,rules.studies.refine.fade)) if n>0 else "0%"

func track_nodes(k:int)->Array:
 var d:Dictionary=rules.studies.subjects[k]
 var art:Array=[["items-basic",4,4,0],["items-basic",4,4,1],["portraits-buildings",7,3,4]][k]
 var out:=[]
 for step in [1,2]:out.append(settle(quote("%d_%d"%[k,step],"%s %d"%[d.name,step],art,d.place,study_effect(k,step)),k,
  step,"%s %d"%[d.name,step-1]))
 for side in 2:
  var picture:=["studies",4,4,[12,10,14][k]+side]
  out.append(settle(quote("%d_3_%d"%[k,side],d.picks[side],picture,d.place,tr("{0}。与「{1}」互斥").format([
   study_effect(k,3,side),d.picks[1-side]])),k,3,d.name+" 2",side))
 var top:=maxi(3,state.tech.levels[k])+1
 var words:String=[tr("全军与防御塔伤害再 +{0}"),tr("士兵生命再 +{0}"),tr("建筑生命再 +{0}")][k].format([refine_gain(top-3)])
 out.append(settle(quote("%d_+"%k,tr("精研 {0}").format([int((top-3))]),art,d.place,
  tr("{0}（现 +{1}）。可以一直精研，越往后越贵、加成越少").format([words,refine_gain(top-4)])),k,
  top,"%s %d"%[d.name,top-1]))
 return out

func doctrine_node(k:int)->Dictionary:
 var d:Dictionary=rules.studies.subjects[k]
 return settle(quote("%d_1"%k,d.name,["studies",4,4,TECH_ICON[k]],d.place,d.detail),k,1,"")

func place_art(place:int)->Array:return portrait_art(true,place)

func project_node(k:int,step:int)->Dictionary:
 var d:Dictionary=rules.studies.subjects[k]
 var place:int=d.place
 var plan:Dictionary=rules.designs[place][step-1]
 var key:String=rules.buildings[place].key.trim_prefix("core:")
 var kind:String=rules.buildings[place].name
 var name_text:="%s %d"%[kind,step+1]
 var art:=place_art(place)
 match key:
  "cc":
   name_text=[tr("要塞"),tr("堡垒")][step-1]
   art=["keeps",2,1,step-1]
  "house":
   name_text=plan.name
   art=["masonry",2,1,0]
  "catapult":
   name_text=tr("燃烧投石")
   art=["masonry",2,1,1]
 var parts:=[]
 if key=="saw":parts.append(tr("采集半径 {0} 米，最多 {1} 棵树，每 {2} 秒上限 +{3} 木").format([
  measure(plan.saw[0]),int(plan.saw[1]),int(rules.income),int(plan.saw[3])]))
 var eco:=[]
 if plan.income[0]>0:eco.append(tr("+{0} 金").format([int(plan.income[0])]))
 if plan.income[1]>0:eco.append(tr("+{0} 木").format([int(plan.income[1])]))
 if plan.pop>0:eco.append(tr("+{0} 人口").format([int(plan.pop)]))
 if not eco.is_empty():parts.append(tr("每 {0} 秒 {1}").format([int(rules.income)," ".join(eco)]))
 if plan.range>0:parts.append(weapon_line(plan))
 parts.append(tr("血量 {0}").format([int(plan.hp)]))
 if key=="house":parts.append(tr("石质防火，攻破时涌出两只行尸"))
 if key=="catapult":parts.append(tr("落点留下半径 {0} 米的地火，持续 {1} 秒").format([int(rules.studies.stone.radius),
  int(rules.studies.stone.duration)]))
 var words:=tr("，").join(parts)
 words+=tr("，驻军 {0}{1}").format([int(plan.garrison),tr("，解锁迫击炮手") if step==1 else ""]) if key=="cc" \
  else tr("。现有和新建的同类建筑同步升级")
 return settle(quote("%d_%d"%[k,step],name_text,art,place,words),k,step,tr("要塞") if key=="cc" else "%s %d"%[kind,step])

func weapon_line(d:Dictionary)->String:
 var near:=tr("{0}–").format([measure(d.min)]) if d.get("min",0)>0 else ""
 var targets:=tr(" ×{0} 目标").format([int(d.multi)]) if d.get("multi",1)>1 else ""
 var splash:=tr("，溅射 {0} 米").format([measure(d.splash)]) if d.splash>0 else ""
 return tr("射程 {0}{1}，伤害 {2}{3}{4}，每 {5} 秒攻击一次").format([
  near,measure(d.range),measure(d.damage),targets,splash,measure(d.rate)])

func has_barracks()->bool:
 return state.sites.any(func(b):return b.own and b.k==Ids.site("barracks") and b.progress>=1.)

func legion()->Dictionary:
 var o=state.tech.get("legion")
 return {"points":0,"track":[0,0]} if o==null else o

func legion_node(track:int,step:int)->Dictionary:
 var d:Dictionary=rules.stores.legion
 var name_text:String=[tr("伤害"),tr("攻速")][track]
 var now:int=legion().track[track]
 var bonus:=pct([d.dmg,d.speed][track]*step)
 var cost:=int(d.costs[step-1])
 var effect:=tr("士兵和防御塔{0} +{1}，消耗 1 点锻造值").format([name_text,bonus]) if cost==1 else \
  tr("士兵和防御塔{0} +{1}，消耗 {2} 点锻造值").format([name_text,bonus,cost])
 var n:=quote("L%d_%d"%[track,step],"%s %d"%[name_text,step],["icons-combat",4,4,[0,13][track]],Ids.site("barracks"),
  effect)
 n.done=step<=now
 if not has_barracks():n.need=tr("需兵营")
 elif step>now+1:n.need=tr("需{0} {1}").format([name_text,int(step-1)])
 elif legion().points<d.costs[step-1]:n.need=tr("军团锻造值不足")
 return n

func node_state(n:Dictionary)->String:
 if n.done:return tr("已研发")
 if n.lost:return tr("已选另一专精")
 if not n.job.is_empty():return tr("研发中 {0}%").format([floori(100.*(state.step-n.job.begin)/(n.job.end-n.job.begin))])
 return n.need

func node_look(n:Dictionary)->String:
 if n.done:return "done"
 if n.lost:return "lost"
 if not n.job.is_empty():return "working"
 if n.need=="":return "ready"
 return "poor" if n.get("poor",false) else "locked"

# Places on the page follow the web's own numbers, measured on a picture 1600 wide and 844 tall.
func px(x:float)->float:return x*wide/1600.
func py(y:float)->float:return y*tall/844.
