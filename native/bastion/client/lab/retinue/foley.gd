# Four separate cuts per creature. Render one seekable order take whenever a different command is issued.
extends RefCounted
const PERIOD={"bastion":6,"cavalry":3,"kitsune":8,"hunt":4,"coil":9,"howdah":8,"swift":8,"sovereign":9,
 "beacon":11,"ark":16}

static func score(v,scene:Dictionary)->AudioStreamWAV:
 var clip:=AudioStreamWAV.load_from_file(v.world.folder+"skill-order-"+v.key+".wav")
 var events:=PackedFloat32Array([.0,.0,-.36,.77])
 var stride:int=PERIOD[v.key]
 var last:=-1
 for i in scene.frames.size():
  var frame:Dictionary=scene.frames[i]
  var time:float=i/scene.hz
  for m in frame.members:
   if m.pose=="Walk" and i>=last+stride:
    events.append_array([time,1.,pan(m.at),.84])
    last=i
   if m.pose=="Attack" and i>0 and m.phase<=.54/scene.tuning.windup+.001:
    var draw:float=time+maxf(.0,(scene.tuning.windup-1.)/scene.hz-.341)
    events.append_array([draw,2.,pan(m.at),.65])
  for hit in frame.impacts:
   events.append_array([time,3.,pan(hit.contact),.97])
 var data:PackedByteArray=ClassDB.class_call_static("BastionCompanions","score",clip.data,events,int(scene.life))
 var take:=AudioStreamWAV.new()
 take.format=AudioStreamWAV.FORMAT_16_BITS
 take.mix_rate=clip.mix_rate
 take.stereo=true
 take.data=data
 return take

static func pan(at:Array)->float:
 return clampf(.093*at[0]-.013*at[1],-.82,.82)
