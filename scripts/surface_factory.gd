extends RefCounted
## Lightweight procedural PBR surfaces. Textures are generated once per material
## at startup, so the APK ships without external texture downloads.

static var _cache: Dictionary = {}

static func make_material(base: Color, roughness: float, metallic: float, seed: int, detail: float = 1.0) -> StandardMaterial3D:
	var cache_key := "%s|%.3f|%.3f|%d|%.2f" % [base.to_html(false), roughness, metallic, seed, detail]
	if _cache.has(cache_key):
		return _cache[cache_key]
	const SIZE := 128
	var albedo := Image.create(SIZE, SIZE, false, Image.FORMAT_RGBA8)
	var normal := Image.create(SIZE, SIZE, false, Image.FORMAT_RGBA8)
	var phase := float(seed % 17) * 0.37
	var heights := PackedFloat32Array()
	heights.resize(SIZE * SIZE)
	for y in range(SIZE):
		var v := TAU * float(y) / float(SIZE)
		for x in range(SIZE):
			var u := TAU * float(x) / float(SIZE)
			var broad := sin(u * 5.0 + sin(v * 3.0 + phase) * 0.62)
			var cross := cos(v * 7.0 + cos(u * 4.0 - phase) * 0.48)
			var grain := sin((u * 13.0 + v * 11.0) + phase) * 0.16
			var height := 0.5 + (broad * 0.095 + cross * 0.065 + grain * 0.025) * detail
			heights[y * SIZE + x] = height
			var shade := 0.78 + height * 0.42
			var fleck := 0.94 + absf(grain) * 0.28
			albedo.set_pixel(x, y, Color(
				clampf(base.r * shade * fleck, 0.0, 1.0),
				clampf(base.g * shade * fleck, 0.0, 1.0),
				clampf(base.b * shade * fleck, 0.0, 1.0),
				1.0
			))
	for y in range(SIZE):
		for x in range(SIZE):
			var left: float = heights[y * SIZE + posmod(x - 1, SIZE)]
			var right: float = heights[y * SIZE + posmod(x + 1, SIZE)]
			var up: float = heights[posmod(y - 1, SIZE) * SIZE + x]
			var down: float = heights[posmod(y + 1, SIZE) * SIZE + x]
			var n := Vector3((left - right) * 3.2, (up - down) * 3.2, 1.0).normalized()
			normal.set_pixel(x, y, Color(n.x * 0.5 + 0.5, n.y * 0.5 + 0.5, n.z * 0.5 + 0.5, 1.0))
	var material := StandardMaterial3D.new()
	material.albedo_color = Color.WHITE
	material.albedo_texture = ImageTexture.create_from_image(albedo)
	material.normal_enabled = true
	material.normal_texture = ImageTexture.create_from_image(normal)
	material.normal_scale = 0.48 * detail
	material.roughness = roughness
	material.metallic = metallic
	material.uv1_scale = Vector3(3.0, 3.0, 1.0)
	_cache[cache_key] = material
	return material
