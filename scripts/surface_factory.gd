extends RefCounted
## Deterministic, cached procedural PBR surfaces.
## The texture generator builds layered stone/forged-metal grain and derives a
## normal map from the same height field, so surfaces read as material, not flat tint.

static var _cache: Dictionary = {}

static func _hash_cell(x: int, y: int, seed: int) -> float:
	var value := sin(float(x) * 127.1 + float(y) * 311.7 + float(seed) * 74.7) * 43758.5453
	return value - floorf(value)

static func _value_noise(x: float, y: float, frequency: float, seed: int) -> float:
	var px := x * frequency
	var py := y * frequency
	var ix := floori(px)
	var iy := floori(py)
	var fx := px - float(ix)
	var fy := py - float(iy)
	fx = fx * fx * (3.0 - 2.0 * fx)
	fy = fy * fy * (3.0 - 2.0 * fy)
	var a := _hash_cell(ix, iy, seed)
	var b := _hash_cell(ix + 1, iy, seed)
	var c := _hash_cell(ix, iy + 1, seed)
	var d := _hash_cell(ix + 1, iy + 1, seed)
	return lerpf(lerpf(a, b, fx), lerpf(c, d, fx), fy)

static func make_material(base: Color, roughness: float, metallic: float, seed: int, detail: float = 1.0) -> StandardMaterial3D:
	var cache_key := "%s|%.3f|%.3f|%d|%.2f" % [base.to_html(false), roughness, metallic, seed, detail]
	if _cache.has(cache_key):
		return _cache[cache_key]
	const SIZE := 128
	var albedo := Image.create(SIZE, SIZE, false, Image.FORMAT_RGBA8)
	var normal := Image.create(SIZE, SIZE, false, Image.FORMAT_RGBA8)
	var rough := Image.create(SIZE, SIZE, false, Image.FORMAT_RGBA8)
	var heights := PackedFloat32Array()
	heights.resize(SIZE * SIZE)
	var seed_a := seed * 17 + 3
	var seed_b := seed * 29 + 11
	for y in range(SIZE):
		for x in range(SIZE):
			var broad := _value_noise(float(x), float(y), 0.055, seed_a)
			var medium := _value_noise(float(x), float(y), 0.19, seed_b)
			var fine := _hash_cell(x, y, seed_a + seed_b)
			var grain := _value_noise(float(x), float(y), 0.72, seed_a + 71)
			# Hairline seams and chipped pits give stone a broken, hand-worked read.
			var seam_x := absf(fposmod(float(x) + float(seed % 11) * 3.0, 31.0) - 15.5)
			var seam_y := absf(fposmod(float(y) + float(seed % 7) * 5.0, 27.0) - 13.5)
			var seam := 1.0 if seam_x < 0.75 or seam_y < 0.7 else 0.0
			var height := 0.5 + ((broad - 0.5) * 0.30 + (medium - 0.5) * 0.20 + (grain - 0.5) * 0.12 + (fine - 0.5) * 0.035 - seam * 0.10) * detail
			heights[y * SIZE + x] = height
			var shade := 0.72 + height * 0.56
			var fleck := 0.88 + fine * 0.22
			var warm := 0.94 + (medium - 0.5) * 0.10
			var color := Color(
				clampf(base.r * shade * fleck * warm, 0.0, 1.0),
				clampf(base.g * shade * fleck, 0.0, 1.0),
				clampf(base.b * shade * fleck * (1.04 - (medium - 0.5) * 0.08), 0.0, 1.0),
				1.0
			)
			if seam > 0.0:
				color = color.darkened(0.18)
			albedo.set_pixel(x, y, color)
			var roughness_sample := clampf(roughness + (medium - 0.5) * 0.22 + (fine - 0.5) * 0.12 + seam * 0.08, 0.04, 1.0)
			rough.set_pixel(x, y, Color(roughness_sample, roughness_sample, roughness_sample, 1.0))
	for y in range(SIZE):
		for x in range(SIZE):
			var left: float = heights[y * SIZE + posmod(x - 1, SIZE)]
			var right: float = heights[y * SIZE + posmod(x + 1, SIZE)]
			var up: float = heights[posmod(y - 1, SIZE) * SIZE + x]
			var down: float = heights[posmod(y + 1, SIZE) * SIZE + x]
			var n := Vector3((left - right) * 5.0, (up - down) * 5.0, 1.0).normalized()
			normal.set_pixel(x, y, Color(n.x * 0.5 + 0.5, n.y * 0.5 + 0.5, n.z * 0.5 + 0.5, 1.0))
	var material := StandardMaterial3D.new()
	material.albedo_color = Color.WHITE
	material.albedo_texture = ImageTexture.create_from_image(albedo)
	material.normal_enabled = true
	material.normal_texture = ImageTexture.create_from_image(normal)
	material.normal_scale = 0.62 * detail
	material.roughness = roughness
	material.roughness_texture = ImageTexture.create_from_image(rough)
	material.metallic = metallic
	material.uv1_scale = Vector3(3.0, 3.0, 1.0)
	material.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	_cache[cache_key] = material
	return material
