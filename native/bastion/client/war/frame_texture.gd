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

func write(image:Image)->void:
 var rd:=RenderingServer.get_rendering_device()
 format.format=RenderingDevice.DATA_FORMAT_BC7_UNORM_BLOCK
 format.add_shareable_format(format.format)
 format.add_shareable_format(RenderingDevice.DATA_FORMAT_BC7_SRGB_BLOCK)
 format.width=image.get_width()
 format.height=image.get_height()
 format.mipmaps=image.get_mipmap_count()+1
 format.usage_bits=RenderingDevice.TEXTURE_USAGE_SAMPLING_BIT|RenderingDevice.TEXTURE_USAGE_CAN_UPDATE_BIT
 target=rd.texture_create(format,view)
 failed=not target.is_valid() or rd.texture_update(target,0,image.get_data())!=OK
 if not failed:bind_target()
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
