extends RefCounted
## Cached, deterministic PBR surfaces with layered stone grain, mineral flecks,
## fine cracks, and a generated tangent-space normal/roughness response.

static var _cache: Dictionary = {}

static func make_material(base: Color, roughness: float, metallic: float, seed: int, detail: float = 1.0) -> StandardMaterial3D:
	var cache_key := "%s|%.3f|%.3f|%d|%.2f" % [base.to_html(false), roughness, metallic, seed, detail]
	if _cache.has(cache_key):
		return _cache[cache_key]
	const SIZE := 128
	var albedo := Image.create(SIZE, SIZE, false, Image.FORMAT_RGBA8)
	var normal := Image.create(SIZE, SIZE, false, Image.FORMAT_RGBA8)
	var roughness_map := Image.create(SIZE, SIZE, false, Image.FORMAT_RGBA8)
	var noise := FastNoiseLite.new()
	noise.seed = seed
	noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	noise.frequency = 0.045
	noise.fractal_type = FastNoiseLite.FRACTAL_FBM
	noise.fractal_octaves = 4
	noise.fractal_gain = 0.52
	var fine_noise := FastNoiseLite.new()
	fine_noise.seed = seed * 31 + 17
	fine_noise.noise_type = FastNoiseLite.TYPE_CELLULAR
	fine_noise.frequency = 0.12
	fine_noise.cellular_return_type = FastNoiseLite.RETURN_DISTANCE
	var heights := PackedFloat32Array()
	heights.resize(SIZE * SIZE)
	for y in range(SIZE):
		for x in range(SIZE):
			var broad := noise.get_noise_2d(float(x), float(y))
			var fine := fine_noise.get_noise_2d(float(x), float(y))
			var grain := sin(float(x) * 0.71 + sin(float(y) * 0.19 + float(seed))) * 0.035
			var crack_field := absf(noise.get_noise_2d(float(x) * 0.42 + 93.0, float(y) * 0.42 - 27.0))
			var crack := 1.0 - smoothstep(0.0, 0.045, crack_field)
			var height := 0.5 + broad * 0.105 * detail + fine * 0.035 * detail + grain - crack * 0.055 * detail
			heights[y * SIZE + x] = height
			var mineral := 0.91 + clampf(1.0 - fine, 0.0, 1.0) * 0.15
			var shade := clampf(0.82 + broad * 0.23 + fine * 0.10 + grain * 1.8 - crack * 0.18, 0.48, 1.22)
			albedo.set_pixel(x, y, Color(
				clampf(base.r * shade * mineral, 0.0, 1.0),
				clampf(base.g * shade * mineral, 0.0, 1.0),
				clampf(base.b * shade * mineral, 0.0, 1.0),
				1.0
			))
			var rough := clampf(roughness + broad * 0.07 + fine * 0.045 + crack * 0.08, 0.0, 1.0)
			roughness_map.set_pixel(x, y, Color(rough, rough, rough, 1.0))
	for y in range(SIZE):
		for x in range(SIZE):
			var left: float = heights[y * SIZE + posmod(x - 1, SIZE)]
			var right: float = heights[y * SIZE + posmod(x + 1, SIZE)]
			var up: float = heights[posmod(y - 1, SIZE) * SIZE + x]
			var down: float = heights[posmod(y + 1, SIZE) * SIZE + x]
			var n := Vector3((left - right) * 3.4, (up - down) * 3.4, 1.0).normalized()
			normal.set_pixel(x, y, Color(n.x * 0.5 + 0.5, n.y * 0.5 + 0.5, n.z * 0.5 + 0.5, 1.0))
	var material := StandardMaterial3D.new()
	material.albedo_color = Color.WHITE
	material.albedo_texture = ImageTexture.create_from_image(albedo)
	material.normal_enabled = true
	material.normal_texture = ImageTexture.create_from_image(normal)
	material.normal_scale = 0.52 * detail
	material.roughness = roughness
	material.roughness_texture = ImageTexture.create_from_image(roughness_map)
	material.metallic = metallic
	material.uv1_scale = Vector3(3.0, 3.0, 1.0)
	_cache[cache_key] = material
	return material
