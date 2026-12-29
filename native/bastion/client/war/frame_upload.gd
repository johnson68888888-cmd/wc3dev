# Read whole rows on a worker. Only a completed texture may replace the standing pose.
extends RefCounted

const MIB=1024*1024
# Covers a 2048-square BC7 mip chain. Every VAT stripe stops at a row boundary.
const LIMIT=6*MIB
var width:int
var rows:int
var height:int
var bytes:int
var sheet:=preload("res://war/frame_texture.gd").new()
var binding:Texture2D
var strip:RID
var strip_rows:=0
var wearers:Array[ShaderMaterial]=[]
var reflections:Array[MeshInstance3D]=[]
var bands:Array[PackedByteArray]=[]
var cursor:=0
var line:=0
var ready:=false
var busy:=false
var failed:=false

func _init(grid:Dictionary,poses:int)->void:
 width=int(grid.width)
 rows=int(grid.rows)
 height=rows*poses
 bytes=width*height*8

func read(path:String)->void:
 var f:=FileAccess.open(path+".vat",FileAccess.READ)
 if not f or f.get_length()!=bytes or width*8>LIMIT:
  failed=true
  return
 var stride:=width*8
 var block:=floori(float(LIMIT)/stride)*stride
 var left:=bytes
 while left>0:
  var amount:=mini(left,block)
  var data:=f.get_buffer(amount)
  if data.size()!=amount:
   failed=true
   return
  bands.append(data)
  left-=amount

func next_bytes()->int:
 return bands[cursor].size()

# The existing fetch is indexed by vertex row plus slot * rows. Zero stride pins every clip to the first pose.
func apply(ink:ShaderMaterial)->void:
 ink.set_shader_parameter("poses",binding)
 ink.set_shader_parameter("rows",rows if ready else 0)

func publish(live:bool)->void:
 if ready==live:return
 ready=live
 if live and sheet.target.is_valid():RenderingServer.call_on_render_thread(sheet.bind_target)
 for ink in wearers:ink.set_shader_parameter("rows",rows if live else 0)
 # Court slots can change costumes without changing visibility.
 for node in reflections:
  var ink:ShaderMaterial=node.material_override
  if ink and ink.get_shader_parameter("poses")==binding:ink.set_shader_parameter("rows",rows if live else 0)

func send(headless:bool)->void:
 busy=true
 if headless:
  advance(next_bytes())
  return
 RenderingServer.call_on_render_thread(copy_band)

func copy_band()->void:
 var rd:=RenderingServer.get_rendering_device()
 var fmt:=sheet.format
 if not sheet.target.is_valid():
  fmt.format=RenderingDevice.DATA_FORMAT_R16G16B16A16_SFLOAT
  fmt.width=width
  fmt.height=height
  fmt.usage_bits=RenderingDevice.TEXTURE_USAGE_SAMPLING_BIT|RenderingDevice.TEXTURE_USAGE_CAN_COPY_TO_BIT
  sheet.target=rd.texture_create(fmt,sheet.view)
 var data:=bands[cursor]
 var high:=data.size()/(width*8)
 if strip_rows!=high:
  if strip.is_valid():rd.free_rid(strip)
  strip_rows=high
  fmt.height=high
  fmt.usage_bits=RenderingDevice.TEXTURE_USAGE_CAN_UPDATE_BIT|RenderingDevice.TEXTURE_USAGE_CAN_COPY_FROM_BIT
  fmt.usage_bits|=RenderingDevice.TEXTURE_USAGE_SAMPLING_BIT
  strip=rd.texture_create(fmt,sheet.view)
 failed=not strip.is_valid() or not sheet.target.is_valid() or rd.texture_update(strip,0,data)!=OK
 if not failed:
  var size:=Vector3(width,high,1)
  failed=rd.texture_copy(strip,sheet.target,Vector3.ZERO,Vector3(0,line,0),size,0,0,0,0)!=OK
 if failed or line+high==height:drop_strip()
 advance(data.size())

func advance(count:int)->void:
 line+=count/(width*8)
 bands[cursor]=PackedByteArray()
 cursor+=1
 busy=false

func drop_strip()->void:
 if strip.is_valid():RenderingServer.get_rendering_device().free_rid(strip)
 strip=RID()
 strip_rows=0

func retire()->void:
 publish(false)
 if sheet.target.is_valid():RenderingServer.call_on_render_thread(release.bind(false))
 cursor=0
 line=0

func release(shutdown:bool)->void:
 drop_strip()
 sheet.retire(shutdown)
