# Keep one sampler binding across detail changes. The device owns the large image only while it is resident.
extends RefCounted

var small:ImageTexture
var sampler:Texture2DRD
var format:=RDTextureFormat.new()
var view:=RDTextureView.new()
var target:RID
var preview:RID
var busy:=false
var failed:=false

func setup(image:Image,headless:bool)->Texture2D:
 small=ImageTexture.create_from_image(image)
 if headless:return small
 sampler=Texture2DRD.new()
 RenderingServer.call_on_render_thread(bind_preview)
 return sampler

func bind_preview()->void:
 preview=RenderingServer.texture_get_rd_texture(small.get_rid())
 sampler.texture_rd_rid=preview

# Creating a texture with initial data goes through Godot's transfer worker and can wait on its fence.
# An empty texture followed by texture_update instead uses the frame's bounded staging area.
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
 if not failed:sampler.texture_rd_rid=target
 busy=false

func discard()->void:
 if target.is_valid():RenderingServer.call_on_render_thread(retire)

func retire()->void:
 if sampler.texture_rd_rid==target:sampler.texture_rd_rid=preview
 RenderingServer.get_rendering_device().free_rid(target)
 target=RID()
