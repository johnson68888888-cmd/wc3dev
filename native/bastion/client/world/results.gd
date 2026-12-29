# Campaign verdict, score breakdown and the standings at the end of a match.
extends "res://world/briefing.gd"
@onready var CAUSES:=[tr("箭塔"),tr("攻城器械"),tr("士兵"),tr("英雄"),tr("技能"),tr("其他")]
@onready var QUALITIES:=[tr("普通"),tr("优秀"),tr("稀有"),tr("史诗"),tr("传说"),tr("神话")]

var judged:=""
var verdict:=[]

func compact(v:float)->String:
 if v<100000.:return str(roundi(v))
 return tr("{0} 万").format(["%.1f"%(v/(1000. if Words.english else 10000.))])

func joined(names:Array,counts:Array,shape:="%s %s")->String:
 var out:=[]
 for i in counts.size():
  if counts[i]>0:out.append(shape%[names[i] if i<names.size() else str(i),compact(counts[i])])
 return " · ".join(out) if not out.is_empty() else tr("无")

func judge()->void:
 var stamp_text:="%d-%d"%[int(game.s.step),int(game.s.kills)]
 if judged==stamp_text:return
 judged=stamp_text
 var score:=int(game.s.company.score)
 var fresh:bool=game.s.trip!=null and game.s.company.wave and loading_as=="found" and keep_record(score)
 verdict=[score,fresh]

func result_words()->String:
 var g:Dictionary=game.s
 var secs:=int(g.step)/20
 var clock:=tr("{0} 分 {1} 秒").format([int(secs/60),int(secs%60)])
 var waves:=int(g.waveLimit)
 var victory:bool=g.status==1
 var stats:=[clock,int(g.kills)]
 if g.heavy:
  return (tr("尸群已被全部歼灭。用时 {0}，击杀 {1} 只僵尸。") if victory else tr("守军全部阵亡。用时 {0}，击杀 {1} 只僵尸。")).format(stats)
 if not g.company.wave:
  return (tr("你摧毁了所有对手的指挥中心。用时 {0}，击杀 {1} 名敌人。") if victory \
   else tr("你的指挥中心被摧毁。用时 {0}，击杀 {1} 名敌人。")).format(stats)
 if g.endless:
  var kills:Array=g.chapter.kills
  return tr("无尽试炼 · {0} · 第 {1} 波 · {2} · 击杀尸王 {3} 次、天父 {4} 次").format([tr("主巢已毁") if g.status==1 else tr("孤城陷落"),
   int(g.wave),clock,int(kills[0]),int(kills[1])])
 if victory and g.get("chapter",{}).get("rewound",false):
  return tr("永夜破晓 · 五灾齐世已平息。用时 {0}，击杀 {1} 只僵尸。").format(stats)
 if victory:return tr("你击败了尸王，撑过了全部 {0} 波尸潮。用时 {1}，击杀 {2} 只僵尸。").format([waves,clock,int(g.kills)])
 return tr("指挥中心被摧毁。你撑到了第 {0} / {1} 波，用时 {2}，击杀 {3} 只僵尸。").format([int(g.wave),waves,clock,int(g.kills)])

# The result page: the verdict, the run's figures, and the lords' table when several took part.
func scorecard()->void:
 judge()
 var g:Dictionary=game.s
 var run:Dictionary=g.company.run
 var win:bool=g.status==1
 var rows:Array=g.company.scores if g.company.multiple else []
 var leaks:=[]
 for i in run.leaks.size():
  if run.leaks[i]>0:
   var tag:=tr("开局") if i==0 else tr("第 {0} 波").format([i])
   if g.endless and i==game.catalog.legacy.score.last:tag+=tr("起")
   leaks.append("%s %d"%[tag,int(run.leaks[i])])
 var facts:=[[tr("击杀"),joined(CAUSES,run.kills)],[tr("英雄伤害"),tr("造成 {0} · 承受 {1}").format([
  compact(run.dealt),compact(run.taken)])],
  [tr("金币"),tr("获得 {0} · 花费 {1}").format([compact(run.gold[0]),compact(run.gold[1])])],[tr("木材"),
   tr("获得 {0} · 花费 {1}").format([compact(run.wood[0]),compact(run.wood[1])])],
  [tr("建筑"),tr("建成 {0} · 损失 {1}").format([int(run.built),int(run.lost)])],[tr("装备掉落"),joined(QUALITIES,
   run.items)],[tr("人口峰值"),
   str(int(run.crowd))],
  [tr("漏怪")," · ".join(leaks) if not leaks.is_empty() else tr("无")]]
 var w:=800. if not rows.is_empty() else 566.7
 var lords:=0. if rows.is_empty() else 48.+30.*rows.size()
 var high:=505.+lords
 var payout:bool=not account.is_empty() and (account.result!=null or ledger_failure)
 var x:=800.-(w+(454. if payout else 0.))*.5
 var y:=450.-high*.5
 if payout:legacy_result(x+w+16.,y,high)
 frame(Rect2(x,y,w,high))
 x+=33.3
 w-=66.7
 score_heading(x,y,w,win)
 y+=184
 for row in facts:
  tx(row[0],x+2,y+11,12,DIM)
  tx(fit(row[1],w-96,13),x+94,y+11,13,INK)
  draw_rect(Rect2(x,y+22,w,1),Color(GOLD,.13))
  y+=23.
 if not rows.is_empty():
  lord_table(x,y+8,w,rows)
  y+=lords
 go("retry",tr("再来一局"),Rect2(x,y+16,w,52),true,26)
 var half:=(w-8.)*.5
 pick("exit",tr("返回主菜单"),Rect2(x,y+78,half,38),false,[],true,14)
 pick("record",tr("保存回放"),Rect2(x+half+8,y+78,half,38),false,[],true,14)

func score_heading(x:float,y:float,w:float,win:bool)->void:
 var ink:=LIGHT if win else DIM
 var hx:=x
 var verdict_text:=tr("胜利") if win else tr("失败")
 if Words.english:
  tx(verdict_text,x,y+52,43,ink,title)
  hx+=width_of(verdict_text,43,title)
 else:
  for c in verdict_text:
   tx(c,hx,y+52,43,ink,title)
   hx+=48.5
 tx(tr("孤城屹立") if win else tr("孤城陷落"),hx+6,y+62,14,DIM)
 draw_rect(Rect2(x,y+88,w,1),TRIM_DIM)
 if Words.english:
  var lines:=fold(result_words(),w,13)
  for i in lines.size():tx(lines[i],x,y+102+i*16,13,INK)
 else:tx(fit(result_words(),w,13),x,y+110,13,INK)
 tx(grade_of(verdict[0]),x,y+152,37,WARM,title)
 var gx:=x+width_of(grade_of(verdict[0]),37,title)+12
 tx(tr("评分 {0}").format([int(verdict[0])]),gx,y+158,14,INK)
 if verdict[1]:
  capsule(Rect2(gx+70,y+148,58,20))
  tx(tr("新纪录"),gx+99,y+158,11,LIGHT,body,true)

func lord_table(x:float,y:float,w:float,rows:Array)->void:
 var names:=[tr("城主"),tr("战况"),tr("击杀"),tr("阵亡"),tr("损失建筑"),tr("存活时间")]
 for j in 6:tx(names[j],x+w*(j+.5)/6.,y+12,12,GOLD,title,true)
 y+=26.
 for a in rows:
  var f:Dictionary=game.s.company.flags[a.id]
  if a.id==game.s.seat:across(Rect2(x,y,w,28),Color(.91,.66,.353,.2),Color(.91,.66,.353,.03))
  jewel(x+10,y+14,5,game.hud.livery(a.id))
  tx(game.hud.city_name(a.id),x+w/12.,y+14,13,TITLE,title,true)
  var words:=tr("失守") if a.dead else tr("胜利") if a.won else tr("坚守") if f.city else "—"
  tx(words,x+w*1.5/6.,y+14,13,EMBER if a.dead else UP if a.won else DIM,body,true)
  var values:=["%d"%a.kills,"%d"%a.deaths,"%d"%a.ruins,game.hud.clock_text(a.time)]
  for j in 4:tx(values[j],x+w*(j+2.5)/6.,y+14,13,INK,numbers,true)
  y+=30.

func result_act(id:String)->bool:
 if id in ["load","retry"]:opened_at=0
 if id=="load":loading_as="load"
 if id!="record":return false
 if not game.threaded:return true
 var place:String=game.slot.get_base_dir() if game.qa else ProjectSettings.globalize_path("user://replays")
 DirAccess.make_dir_recursive_absolute(place)
 var path:=place.path_join("bastion-"+Time.get_datetime_string_from_system().replace(":","")+".replay")
 var ticket:int=game.sim.write_replay(path)
 if ticket:game.pending_orders[ticket]={"op":"replay","success":func():say(tr("回放已保存到 {0}").format([path]))}
 else:say(tr("回放无法保存"))
 return true
