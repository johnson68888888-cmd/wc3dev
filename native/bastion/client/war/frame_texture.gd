# Keep one sampler RID for every material that uses this image, including portraits and colony props.
extends RefCounted

var sampler:ImageTexture
var format:=RDTextureFormat.new()
var view:=RDTextureView.new()
var target:RID
var preview:Image
var busy:=false
var failed:=false
var bound:=false
var cursor:=0
var pieces:Array[Piece]=[]

# A BC7 block occupies sixteen bytes and covers four columns and four rows.
# All stripes of one level finish before we start the next. The small tail travels in one transfer.
class Piece:
 var row:int
 var first:int
 var width:int
 var height:int
 var levels:int
 var bytes:PackedByteArray

 func _init(y:int,mip:int,w:int,h:int,count:int,data:PackedByteArray)->void:
  row=y
  first=mip
  width=w
  height=h
  levels=count
  bytes=data

 func stamp(rd:RenderingDevice,dst:RID)->bool:
  var spec:=RDTextureFormat.new()
  spec.format=RenderingDevice.DATA_FORMAT_BC7_UNORM_BLOCK
  spec.width=width
  spec.height=height
  spec.mipmaps=levels
  spec.usage_bits=RenderingDevice.TEXTURE_USAGE_CAN_UPDATE_BIT|RenderingDevice.TEXTURE_USAGE_CAN_COPY_FROM_BIT
  spec.usage_bits|=RenderingDevice.TEXTURE_USAGE_SAMPLING_BIT
  var tile:=rd.texture_create(spec,RDTextureView.new())
  if not tile.is_valid():return false
  var ok:=rd.texture_update(tile,0,bytes)==OK
  for level in levels:
   var size:=Vector3(maxi(1,width>>level),maxi(1,height>>level),1)
   if ok:ok=rd.texture_copy(tile,dst,Vector3.ZERO,Vector3(0,row,0),size,level,first+level,0,0)==OK
  rd.free_rid(tile)
  return ok

# Split on the reader thread. Leave small images on the single texture_update path.
func divide(image:Image,limit:int)->void:
 pieces.clear()
 cursor=0
 if not image or image.get_data_size()<=limit:return
 var data:=image.get_data()
 var offset:=0
 var levels:=image.get_mipmap_count()+1
 for i in levels:
  var w:=maxi(1,image.get_width()>>i)
  var h:=maxi(1,image.get_height()>>i)
  if data.size()-offset<=limit:
   pieces.append(Piece.new(0,i,w,h,levels-i,data.slice(offset)))
   return
  var stride:=((w+3)>>2)*16
  var rows:=floori(float(limit)/stride)
  if rows<1:
   failed=true
   return
  for y in range(0,h,4*rows):
   var high:=mini(h-y,4*rows)
   var end:=offset+((high+3)>>2)*stride
   pieces.append(Piece.new(y,i,w,high,1,data.slice(offset,end)))
   offset=end

func next_bytes(image:Image)->int:
 return pieces[cursor].bytes.size() if cursor<pieces.size() else image.get_data_size()

func advance()->bool:
 if cursor<pieces.size():
  pieces[cursor]=null
  cursor+=1
 return cursor==pieces.size()

func setup(image:Image,evictable:bool)->Texture2D:
 sampler=ImageTexture.create_from_image(image)
 if evictable:preview=image
 return sampler

# The server owns the shared view. No Texture2DRD borrows a RID from a shorter-lived ImageTexture.
func bind_target()->void:
 if bound:return
 var shared:=RenderingServer.texture_rd_create(target)
 if not shared.is_valid():
  failed=true
  return
 RenderingServer.texture_replace(sampler.get_rid(),shared)
 bound=true

# Creating a texture with initial data can wait on a transfer fence. Updates use frame staging.
func update(image:Image)->void:
 busy=true
 RenderingServer.call_on_render_thread(write.bind(image))

func allocate(rd:RenderingDevice,image:Image)->void:
 format.format=RenderingDevice.DATA_FORMAT_BC7_UNORM_BLOCK
 format.add_shareable_format(format.format)
 format.add_shareable_format(RenderingDevice.DATA_FORMAT_BC7_SRGB_BLOCK)
 format.width=image.get_width()
 format.height=image.get_height()
 format.mipmaps=image.get_mipmap_count()+1
 format.usage_bits=RenderingDevice.TEXTURE_USAGE_SAMPLING_BIT|RenderingDevice.TEXTURE_USAGE_CAN_UPDATE_BIT
 if not pieces.is_empty():format.usage_bits|=RenderingDevice.TEXTURE_USAGE_CAN_COPY_TO_BIT
 target=rd.texture_create(format,view)

func write(image:Image)->void:
 var rd:=RenderingServer.get_rendering_device()
 if not target.is_valid():allocate(rd,image)
 if not target.is_valid():failed=true
 elif pieces.is_empty():failed=rd.texture_update(target,0,image.get_data())!=OK
 else:failed=not pieces[cursor].stamp(rd,target)
 if not failed and advance():bind_target()
 busy=false

func shrink()->void:
 busy=true
 RenderingServer.call_on_render_thread(restore_preview)

func restore_preview()->void:
 retire(false)
 busy=false

# Replacing the backing releases both linear and sRGB views before their parent goes away.
func retire(shutdown:bool)->void:
 if not target.is_valid():return
 if bound:
  var next:=RenderingServer.texture_2d_placeholder_create() if shutdown else RenderingServer.texture_2d_create(preview)
  RenderingServer.texture_replace(sampler.get_rid(),next)
  bound=false
 RenderingServer.get_rendering_device().free_rid(target)
 target=RID()
