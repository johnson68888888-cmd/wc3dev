# Match the target's rehearsal pose and the fixed terrain point to the same stroke.
extends RefCounted
const Flight=preload("res://skills/flight/score.gd")

static func contact(test,view,id:String,t:float)->void:
 var stage=view.flight
 var expected:bool=view.key in ["arsenal","shroud"]
 test.verify(stage.target.visible==expected,"target visible "+id)
 if not expected:return
 var pose:float=stage.target.material_override.get_shader_parameter("pose")
 if t<Flight.hit:
  var step:Vector2=stage.target.material_override.get_shader_parameter("alternate")
  test.verify(pose>=60. and pose<80. and step.x<20.,"approach without death frames "+id)
  return
 test.verify(is_equal_approx(pose,40.),"first reaction frame "+id)
 var foot:Vector3=view.bank.on_ground(stage.soles+Vector3.BACK*stage.span()*Flight.SWORD)
 test.verify(stage.target.position.distance_to(foot)<.001,"target "+id)
 if view.key=="arsenal":
  var blades:MultiMesh=view.bank.lists["flight-steel"]
  test.verify(blades.visible_instance_count==1,"one execution blade "+id)
  for key in ["flight-rail","far-flight-rail","flight-ties","far-flight-ties","flight-clasp"]:
   test.verify(not view.bank.live[key],key+" on impact")
  var tip:=blades.get_instance_transform(0)*(Vector3.DOWN*.5)
  test.verify(tip.distance_to(foot)<.002,"blade contact "+id)
 else:
  var shell:Transform3D=view.bank.lists["flight-ink"].get_instance_transform(0)
  var centre:Vector3=shell*Vector3(.0,.0,.685)
  test.verify(view.bank.on_ground(centre).distance_to(foot)<.014,"seal "+id)

# A bilateral skin and both reflected rails must begin at the same moving joint, even on a smaller mesh.
static func shoulder(test,bank,key:String,socket:Transform3D,t:float,id:String)->void:
 var layer:=key
 if key=="shroud":layer="flight-ink"
 if key=="arsenal":layer="flight-rail"
 var live_key:=layer if bank.live[layer]>0 else "far-"+layer
 var skin:MultiMesh=bank.lists[live_key]
 var count:=2 if key=="arsenal" else 1
 test.verify(skin.visible_instance_count==count,"wing pairs "+id)
 for i in count:
  var pose:=skin.get_instance_transform(i)
  var m:=skin.get_instance_custom_data(i)
  test.verify(pose.origin.distance_to(socket.origin)<.001,"back joint "+id)
  test.verify(absf(m.r-t)<.002,"wing clock "+id)
  if key=="arsenal":
   var right:=pose.basis.x.normalized()
   var projection:=right.dot(socket.basis.x.normalized())
   test.verify(projection*(2*i-1)>.99,"mirrored sword supports "+id)
 if key not in ["fallen","shroud","nebula"]:return
 var traces:MultiMesh=bank.lists["flight-traces" if live_key==layer else "far-flight-traces"]
 test.verify(traces.visible_instance_count==1,"one trail batch "+id)
 test.verify(traces.get_instance_transform(0).is_equal_approx(skin.get_instance_transform(0)),"trail frame "+id)
 test.verify(traces.get_instance_custom_data(0).is_equal_approx(skin.get_instance_custom_data(0)),"trail clock "+id)

static func support(test,bank,socket:Transform3D)->void:
 test.verify(bank.live["flight-rail"]==2 and bank.live["flight-ties"]==26,"blades have supports")
 test.verify(bank.live["flight-clasp"]==26,"one clasp per sword")
 for i in 26:
  var sword:Transform3D=bank.lists["flight-steel"].get_instance_transform(i)
  var ties:Transform3D=bank.lists["flight-ties"].get_instance_transform(i)
  var pin:Transform3D=bank.lists["flight-clasp"].get_instance_transform(i)
  test.verify((pin.origin+pin.basis.y).distance_to(sword*Vector3(.0,.219,.0))<.001,"clasp at grip")
  var tip:=sword*Vector3(.0,-.5,.0)
  test.verify((ties.origin+ties.basis.z).distance_to(tip)<.001,"strand ends at tip "+str(i))
  test.verify(ties.origin.distance_to(socket.origin)<.001,"strand starts at socket "+str(i))
