extends RefCounted
## Mobile-friendly, tileable procedural PBR surfaces.
## Each material gets albedo, tangent-space normal, roughness and AO maps.
## The 128px maps are generated once and cached by material signature.

static var _cache: Dictionary = {}

static func _periodic_noise(u: float, v: float, a: float, b: float, phase: float) -> float:
	return sin(u * a + sin(v * b + phase) * 0.62 + phase) * cos(v * b + cos(u * a - phase) * 0.48)

static func make_material(base: Color, roughness: float, metallic: float, seed: int, detail: float = 1.0, use_triplanar: bool = false) -> StandardMaterial3D:
	var cache_key := "%s|%.3f|%.3f|%d|%.2f|%s" % [base.to_html(false), roughness, metallic, seed, detail, str(use_triplanar)]
	if _cache.has(cache_key):
		return _cache[cache_key]
	var texture_size := 64 if OS.has_feature("android") else 128
	var albedo := Image.create(texture_size, texture_size, false, Image.FORMAT_RGBA8)
	var normal := Image.create(texture_size, texture_size, false, Image.FORMAT_RGBA8)
	var rough_map := Image.create(texture_size, texture_size, false, Image.FORMAT_RGBA8)
	var ao_map := Image.create(texture_size, texture_size, false, Image.FORMAT_RGBA8)
	var phase := float(seed % 997) * 0.173
	var heights := PackedFloat32Array()
	heights.resize(texture_size * texture_size)
	for y in range(texture_size):
		var v := TAU * float(y) / float(texture_size)
		for x in range(texture_size):
			var u := TAU * float(x) / float(texture_size)
			# Three tileable frequencies: broad stone strata, chipped grain and micro-pitting.
			var broad := _periodic_noise(u, v, 4.0, 3.0, phase)
			var middle := _periodic_noise(u, v, 13.0, 11.0, phase * 1.7)
			var fine := sin(u * 31.0 + sin(v * 23.0 + phase) * 1.3) * cos(v * 29.0 + cos(u * 19.0 - phase))
			var pits := pow(maxf(0.0, sin(u * 17.0 + cos(v * 15.0 + phase) * 2.1)), 12.0)
			var strata := sin(u * 3.0 + sin(v * 2.0 + phase) * 1.4 + phase * 0.3)
			var crack := pow(maxf(0.0, 1.0 - absf(sin(u * 9.0 + cos(v * 7.0 + phase) * 1.25))), 34.0)
			var height := 0.5 + (broad * 0.105 + middle * 0.038 + fine * 0.012 - pits * 0.028 - crack * 0.035 + strata * 0.009) * detail
			heights[y * texture_size + x] = height
			# Mineral seams, hairline fractures and chipped inclusions break up the procedural repeat.
			var vein := pow(maxf(0.0, 1.0 - absf(sin(u * 6.0 + cos(v * 4.0 + phase) * 0.8))), 18.0) * 0.075
			var mineral := pow(maxf(0.0, sin(u * 21.0 + cos(v * 13.0 + phase) * 1.6)), 9.0) * 0.045
			var fleck := 0.88 + absf(fine) * 0.20 + pits * 0.16 + mineral
			var shade := clampf(0.76 + height * 0.46 + vein + mineral - crack * 0.10, 0.52, 1.24) * fleck
			albedo.set_pixel(x, y, Color(
				clampf(base.r * shade, 0.0, 1.0),
				clampf(base.g * shade, 0.0, 1.0),
				clampf(base.b * shade, 0.0, 1.0),
				1.0
			))
			var rough_variation := clampf(roughness + (0.5 - height) * 0.28 + pits * 0.12, 0.08, 1.0)
			rough_map.set_pixel(x, y, Color(rough_variation, rough_variation, rough_variation, 1.0))
			var occlusion := clampf(0.92 - pits * 0.5 - maxf(0.0, 0.5 - height) * 0.28, 0.42, 1.0)
			ao_map.set_pixel(x, y, Color(occlusion, occlusion, occlusion, 1.0))
	for y in range(texture_size):
		for x in range(texture_size):
			var left: float = heights[y * texture_size + posmod(x - 1, texture_size)]
			var right: float = heights[y * texture_size + posmod(x + 1, texture_size)]
			var up: float = heights[posmod(y - 1, texture_size) * texture_size + x]
			var down: float = heights[posmod(y + 1, texture_size) * texture_size + x]
			var n := Vector3((left - right) * 5.2, (up - down) * 5.2, 1.0).normalized()
			normal.set_pixel(x, y, Color(n.x * 0.5 + 0.5, n.y * 0.5 + 0.5, n.z * 0.5 + 0.5, 1.0))
	var material := StandardMaterial3D.new()
	material.albedo_color = Color.WHITE
	material.albedo_texture = ImageTexture.create_from_image(albedo)
	material.normal_enabled = true
	material.normal_texture = ImageTexture.create_from_image(normal)
	material.normal_scale = 0.62 * detail
	material.roughness = roughness
	material.roughness_texture = ImageTexture.create_from_image(rough_map)
	material.ao_enabled = true
	material.ao_texture = ImageTexture.create_from_image(ao_map)
	material.ao_light_affect = 0.32
	material.metallic = metallic
	material.uv1_scale = Vector3(8.0, 8.0, 8.0)
	material.uv1_triplanar = use_triplanar
	material.uv1_triplanar_sharpness = 4.0 if use_triplanar else 1.0
	_cache[cache_key] = material
	return material
