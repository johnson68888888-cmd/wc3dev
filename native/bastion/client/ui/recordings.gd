# The two save locations stay separate. Opening another recording never moves or rewrites it.
extends "res://ui/pause.gd"
const REEL_ROWS=7
var reels:=[]
var reel_first:=0
var chooser:FileDialog

func reel_clock(step:float)->String:
 var total:=floori(step/20.)
 var short:="%02d:%02d"%[floori(total/60.)%60,total%60]
 return "%02d:"%floori(total/3600.)+short if total>=3600 else short

func scan_reels()->void:
 reels.clear()
 var dirs:=[OS.get_system_dir(OS.SYSTEM_DIR_DOCUMENTS).path_join("Bastion3D"),
  ProjectSettings.globalize_path("user://replays")]
 if game.qa:dirs=[game.slot.get_base_dir()]
 for dir in dirs:
  if not DirAccess.dir_exists_absolute(dir):continue
  for file in DirAccess.get_files_at(dir):
   if file.get_extension().to_lower() not in ["b3r","replay"]:continue
   var path:String=dir.path_join(file)
   reels.append({"path":path,"time":FileAccess.get_modified_time(path)})
 reels.sort_custom(func(a,b):return a.time>b.time if a.time!=b.time else a.path<b.path)
 if reel_first>=reels.size():reel_first=0

func describe_reels()->void:
 if not game.sim and not game.load_catalog():return
 for i in range(reel_first,mini(reel_first+REEL_ROWS,reels.size())):
  var reel:Dictionary=reels[i]
  if reel.has("detail"):continue
  again()
  var head:Dictionary=JSON.parse_string(game.sim.replay_info(reel.path))
  if head.has("error"):
   reel.detail=Words.message(head.error)
   reel.duration=""
   return
  var land:String={"arena":tr("守城"),"trial":tr("英雄演练"),"siege":tr("灾厄演练")}.get(head.kind,tr("自定义地图"))
  if head.map!=null and not head.rules.options.has("land"):
   land=head.map
   for row in game.hud.sheet_maps:
    if "core:"+row.id==head.map:land=row.name
  var words:=[land,tr(head.name)]
  for row in game.levels:
   if is_equal_approx(row.v,head.level):
    words.append(row.name)
    break
  reel.detail="   ·   ".join(words)
  reel.duration=reel_clock(head.until)
  return

func reels_page()->void:
 describe_reels()
 sheet_title(tr("战役回放"),tr("共 {0} 场    ·    按保存时间排列").format([reels.size()]))
 pick("reel_scan",tr("刷新"),Rect2(1276,53,88,36))
 btn("reel_import",tr("打开文件"),Rect2(1376,53,150,36),false,[tr("选择本地回放"),tr("支持 .b3r、.replay 和 .json 文件")],true)
 section(389,132,1137,tr("战场记录"),tr("存档目录和文档目录"))
 var zone:=Time.get_time_zone_from_system()
 for i in range(reel_first,mini(reel_first+REEL_ROWS,reels.size())):
  var reel:Dictionary=reels[i]
  var file:String=reel.path.get_file()
  var y:=169.+(i-reel_first)*80.
  var box:=Rect2(389,y,1137,70)
  note("reel_open:%d"%i,box,explain(tr("打开回放"),reel.path))
  var hot:=box.has_point(pointer)
  plate(box,hot)
  round_sock(Vector2(431,y+35),23.)
  roundel("crest",Vector2(431,y+35),20.,1.)
  tx(fit(file,527,17,strong),478,y+24,17,LIGHT if hot else INK,strong)
  if reel.has("detail"):
   tx(fit(reel.detail,550.,13),478,y+48,13,DIM if reel.duration!="" else EMBER)
   rtx(reel.duration,1112,y+35,16,TITLE,numbers)
  rtx(Time.get_datetime_string_from_unix_time(reel.time+60*zone.bias,true),1343,y+35,15,TITLE,numbers)
  pick("reel_open:%d"%i,tr("播放"),Rect2(1376,y+17,128,36),hot)
 if reels.is_empty():
  round_sock(Vector2(956,359),43.)
  roundel("crest",Vector2(956,359),38.,1.)
  tx(tr("尚无战场记录"),956,445,24,TITLE,title,true)
  tx(tr("在暂停菜单或战后结算中保存回放，也可以直接打开本地文件。"),956,488,15,DIM,body,true)
 rule(389,750,1137)
 tx(tr("空格  播放或暂停      1 至 5  调整倍速      左右方向键  快退或快进"),389,804,14,INK)
 pick("reel_prev",tr("上一页"),Rect2(1218,785,97,38),false,[],reel_first>0)
 tx("%d / %d"%[floori(reel_first/float(REEL_ROWS))+1,maxi(1,ceili(reels.size()/float(REEL_ROWS)))],1370,804,15,TITLE,
  numbers,true)
 pick("reel_next",tr("下一页"),Rect2(1429,785,97,38),false,[],reel_first+REEL_ROWS<reels.size())

func open_reel(path:String)->void:
 if game.mode!="menu":return
 if not game.sim and not game.load_catalog():return
 var head:Dictionary=JSON.parse_string(game.sim.replay_info(ProjectSettings.globalize_path(path)))
 if head.has("error"):
  say(head.error,"warn")
  queue_redraw()
  return
 game.review_file=ProjectSettings.globalize_path(path)
 game.review_info=head
 game.hud.loading_as="review"
 game.hud.opened_at=0
 game.open_game("review")

func menu_act(id:String)->bool:
 if game.mode=="menu":
  if id=="page_reels":scan_reels()
  elif id=="reel_scan":
   scan_reels()
   return true
  elif id=="reel_prev" or id=="reel_next":
   reel_first=maxi(0,reel_first+(-REEL_ROWS if id=="reel_prev" else REEL_ROWS))
   return true
  elif id.begins_with("reel_open:"):
   open_reel(reels[int(id.get_slice(":",1))].path)
   return true
  elif id=="reel_import":
   if not chooser:
    chooser=FileDialog.new()
    chooser.access=FileDialog.ACCESS_FILESYSTEM
    chooser.use_native_dialog=true
    chooser.file_mode=FileDialog.FILE_MODE_OPEN_FILE
    chooser.title=tr("打开战役回放")
    chooser.add_filter("*.b3r,*.replay,*.json",tr("战役回放"))
    chooser.current_dir=OS.get_system_dir(OS.SYSTEM_DIR_DOCUMENTS)
    chooser.file_selected.connect(open_reel)
    add_child(chooser)
   chooser.popup_centered_ratio(.7)
   return true
 return super.menu_act(id)
