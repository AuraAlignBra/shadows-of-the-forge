extends Node3D
## Three authored-in-code campaign locations. Each chapter is a distinct playable
## environment, not a color filter over the old arena. Geometry is low-poly and
## material detail is generated locally for Android-safe rendering.

const SURFACES = preload("res://scripts/surface_factory.gd")
var chapter := 0
var chapter_name := ""
var accent := Color(1.0, 0.32, 0.08)
var dark := Color(0.045, 0.035, 0.045)
var stone := Color(0.16, 0.14, 0.16)
var world_environment: WorldEnvironment

static func chapter_title(index: int) -> String:
	match index:
		0: return "I  /  THE ASHEN MARCH"
		1: return "II  /  THE DROWNED BASILICA"
		2: return "III  /  THE HOLLOW CROWN"
		_: return "THE RIFT"

static func chapter_subtitle(index: int) -> String:
	match index:
		0: return "Hunt the Cinder Warden. Reclaim the First Ember."
		1: return "Defeat the Drowned Matriarch. Break the Tide Seal."
		2: return "Face the Hollow King. Restore the Three Seals."
		_: return "A realm consumed by the Hollow."

static func chapter_boss(index: int) -> String:
	match index:
		0: return "THE CINDER WARDEN"
		1: return "THE DROWNED MATRIARCH"
		2: return "THE HOLLOW KING"
		_: return "THE HOLLOW"

func build(index: int) -> void:
	chapter = clampi(index, 0, 2)
	match chapter:
		0:
			chapter_name = "THE ASHEN MARCH"
			accent = Color(1.0, 0.30, 0.075)
			dark = Color(0.055, 0.027, 0.025)
			stone = Color(0.19, 0.105, 0.09)
		1:
			chapter_name = "THE DROWNED BASILICA"
			accent = Color(0.10, 0.72, 0.92)
			dark = Color(0.018, 0.055, 0.085)
			stone = Color(0.075, 0.17, 0.21)
		2:
			chapter_name = "THE HOLLOW CROWN"
			accent = Color(0.78, 0.075, 0.20)
			dark = Color(0.055, 0.012, 0.035)
			stone = Color(0.15, 0.045, 0.075)
	_build_environment()
	_build_ground()
	match chapter:
		0: _build_ashen_march()
		1: _build_drowned_basilica()
		2: _build_hollow_crown()
	_build_chapter_landmark()
	_build_atmosphere_particles()

func _build_environment() -> void:
	world_environment = WorldEnvironment.new()
	world_environment.name = "ChapterWorldEnvironment"
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = dark.darkened(0.22)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = accent.lightened(0.25)
	env.ambient_light_energy = 0.34 if chapter == 2 else 0.52
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.glow_enabled = not OS.has_feature("android")
	env.glow_intensity = 0.72
	env.fog_enabled = true
	env.fog_light_color = dark.lightened(0.42)
	env.fog_density = 0.010 if OS.has_feature("android") else 0.014
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.18
	env.adjustment_saturation = 0.88 if chapter == 2 else 1.05
	world_environment.environment = env
	add_child(world_environment)
	var sun := DirectionalLight3D.new()
	sun.name = "ChapterKeyLight"
	sun.rotation_degrees = Vector3(-48.0, -28.0, 0.0)
	sun.light_color = accent.lightened(0.36)
	sun.light_energy = 0.72 if chapter == 2 else 0.95
	sun.shadow_enabled = not OS.has_feature("android")
	add_child(sun)
	var fill := OmniLight3D.new()
	fill.position = Vector3(0.0, 8.0, -4.0)
	fill.light_color = accent
	fill.light_energy = 1.25
	fill.omni_range = 25.0
	fill.shadow_enabled = false
	add_child(fill)

func _build_ground() -> void:
	# Shared collision footprint only. The visible architecture belongs to each
	# chapter builder; no circular arena wall or generic colonnade is reused.
	var floor_mat := SURFACES.make_material(stone, 0.96, 0.04, 1200 + chapter, 1.5, true)
	_box("ChapterGround", Vector3(0.0, -0.58, 0.0), Vector3(54.0, 1.16, 54.0), floor_mat, true)
	for side in [-1.0, 1.0]:
		_invisible_boundary(Vector3(side * 26.5, 2.2, 0.0), Vector3(1.0, 5.5, 54.0))
		_invisible_boundary(Vector3(0.0, 2.2, side * 26.5), Vector3(54.0, 5.5, 1.0))
	var detail_prefix: String = ["BasaltFracture", "BasilicaFloorInlay", "VoidFissure"][chapter]
	for i in range(12):
		var angle := TAU * float(i) / 12.0
		var radius := 4.0 + float(i % 3) * 3.2
		var ground_detail := MeshInstance3D.new()
		ground_detail.name = "%s_%02d" % [detail_prefix, i]
		var detail_mesh: PrimitiveMesh
		if chapter == 2:
			var fissure_mesh := PrismMesh.new()
			fissure_mesh.size = Vector3(0.14, 0.035, 2.4 + float(i % 4) * 0.5)
			detail_mesh = fissure_mesh
		else:
			var inlay_mesh := BoxMesh.new()
			inlay_mesh.size = Vector3(0.045 if chapter == 0 else 0.075, 0.025, 2.4 + float(i % 4) * 0.5)
			detail_mesh = inlay_mesh
		var detail_color: Color = dark.darkened(0.1) if chapter == 0 else (accent.darkened(0.28) if chapter == 1 else accent.darkened(0.38))
		detail_mesh.material = SURFACES.make_material(detail_color, 0.92 if chapter == 0 else 0.48, 0.04 if chapter == 0 else 0.38, 1300 + chapter * 20 + i, 1.1)
		ground_detail.mesh = detail_mesh
		ground_detail.position = Vector3(cos(angle) * radius, 0.025, sin(angle) * radius)
		ground_detail.rotation.y = angle
		add_child(ground_detail)

func _invisible_boundary(pos: Vector3, size: Vector3) -> void:
	var wall := StaticBody3D.new()
	wall.name = "WorldBoundary"
	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = size
	collision.shape = shape
	wall.add_child(collision)
	wall.position = pos
	add_child(wall)

func _build_ashen_march() -> void:
	# A burnt forest opens around a shattered road and a volcanic watch-fort.
	for i in range(18):
		var angle := TAU * float(i) / 18.0
		var radius := 17.0 + float(i % 3) * 2.0
		var trunk := Node3D.new()
		trunk.position = Vector3(cos(angle) * radius, 0.0, sin(angle) * radius)
		trunk.rotation.z = float((i % 3) - 1) * 0.16
		add_child(trunk)
		_cylinder(trunk, "BurntTreeTrunk", 0.0, 0.38, 0.24, 3.6 + float(i % 4) * 0.55, Color(0.065, 0.035, 0.03), false)
		for branch in range(3):
			var limb := MeshInstance3D.new()
			var limb_mesh := BoxMesh.new()
			limb_mesh.size = Vector3(0.16, 1.65, 0.18)
			limb_mesh.material = SURFACES.make_material(Color(0.075, 0.035, 0.025), 0.98, 0.0, 1500 + i * 3 + branch)
			limb.mesh = limb_mesh
			limb.position = Vector3(float(branch - 1) * 0.48, 2.7 + float(branch % 2) * 0.42, 0.0)
			limb.rotation.z = float(branch - 1) * 0.72
			trunk.add_child(limb)
	for i in range(9):
		var rock := MeshInstance3D.new()
		var rock_mesh := SphereMesh.new()
		rock_mesh.radius = 1.0
		rock_mesh.height = 1.35
		rock_mesh.radial_segments = 7
		rock_mesh.rings = 4
		rock_mesh.material = SURFACES.make_material(Color(0.10, 0.055, 0.045), 0.98, 0.02, 1600 + i, 1.4)
		rock.mesh = rock_mesh
		rock.scale = Vector3(1.2 + float(i % 3) * 0.4, 1.0 + float(i % 2) * 0.5, 1.1)
		rock.position = Vector3(cos(i * 2.4) * 23.0, 0.45, sin(i * 2.4) * 23.0)
		add_child(rock)
	_box("AshenWatchFort", Vector3(0.0, 3.0, -24.0), Vector3(15.0, 7.0, 2.2), SURFACES.make_material(stone.lightened(0.12), 0.9, 0.05, 1700, 1.3), true)
	_box("FortGate", Vector3(0.0, 2.4, -22.75), Vector3(4.8, 5.0, 0.7), SURFACES.make_material(dark, 0.9, 0.1, 1701), false)
	# Broken basalt escarpments close the horizon like a natural canyon, not an arena wall.
	for side in [-1.0, 1.0]:
		for segment in range(4):
			var ridge := MeshInstance3D.new()
			ridge.name = "AshenCliffFace_%d_%d" % [int(side), segment]
			var ridge_mesh := PrismMesh.new()
			ridge_mesh.size = Vector3(4.0 + float(segment % 2), 5.0 + float(segment % 3), 2.8)
			ridge_mesh.material = SURFACES.make_material(Color(0.075, 0.038, 0.032), 0.98, 0.0, 1720 + segment + int(side * 8), 1.5)
			ridge.mesh = ridge_mesh
			ridge.position = Vector3(side * 24.0, 2.0, -15.0 + float(segment) * 10.0)
			ridge.rotation.z = float(segment % 3 - 1) * 0.12
			add_child(ridge)
	_tower(Vector3(-7.0, 0.0, -24.0), 5.0, 3.5)
	_tower(Vector3(7.0, 0.0, -24.0), 5.0, 3.5)
	_add_beacon(Vector3(0.0, 5.4, -23.0), accent)
	for i in range(6):
		_box("CinderRoadSlab", Vector3(float(i - 3) * 2.4, 0.035, 9.0 - float(i) * 3.0), Vector3(2.0, 0.12, 2.4), SURFACES.make_material(Color(0.18, 0.075, 0.045), 0.92, 0.04, 1800 + i, 1.2), false)

func _build_drowned_basilica() -> void:
	# Submerged cathedral: flooded nave, broken transepts, bell towers and ribs.
	var water_mat := SURFACES.make_material(Color(0.025, 0.22, 0.30), 0.18, 0.42, 2051, 0.52)
	water_mat.albedo_color = Color(1.0, 1.0, 1.0, 0.66)
	water_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	water_mat.metallic = 0.42
	water_mat.roughness = 0.18
	water_mat.normal_scale = 0.34
	water_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	_box("FloodedNave", Vector3(0.0, 0.012, 0.0), Vector3(27.0, 0.025, 27.0), water_mat, false)
	for ripple_index in range(5):
		var ripple := MeshInstance3D.new()
		ripple.name = "BasilicaWaterRipple_%d" % ripple_index
		var ripple_mesh := TorusMesh.new()
		ripple_mesh.inner_radius = 1.1 + float(ripple_index) * 0.48
		ripple_mesh.outer_radius = ripple_mesh.inner_radius + 0.035
		ripple_mesh.rings = 8
		ripple_mesh.ring_segments = 48
		var ripple_mat := StandardMaterial3D.new()
		ripple_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		ripple_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		ripple_mat.albedo_color = Color(0.08, 0.68, 0.88, 0.28)
		ripple_mat.emission_enabled = true
		ripple_mat.emission = Color(0.025, 0.36, 0.55)
		ripple_mat.emission_energy_multiplier = 0.55
		ripple_mesh.material = ripple_mat
		ripple.mesh = ripple_mesh
		ripple.position = Vector3(0.0, 0.055, -4.0 + float(ripple_index % 3) * 4.2)
		add_child(ripple)
		var ripple_tween := ripple.create_tween().set_loops()
		ripple_tween.tween_property(ripple, "scale", Vector3.ONE * 1.18, 3.2 + float(ripple_index) * 0.35).from(Vector3.ONE * 0.78).set_trans(Tween.TRANS_SINE)
		ripple_tween.parallel().tween_property(ripple_mat, "albedo_color:a", 0.06, 3.2 + float(ripple_index) * 0.35).from(0.28)
	for side in [-1.0, 1.0]:
		for i in range(7):
			var z := -18.0 + float(i) * 6.0
			var pier := Node3D.new()
			pier.position = Vector3(side * 12.0, 0.0, z)
			add_child(pier)
			_cylinder(pier, "BasilicaPier", 0.0, 0.9, 0.65, 6.8, stone.lightened(0.12), true)
			_cylinder(pier, "BasilicaCapital", 6.65, 1.15, 0.72, 0.42, stone.lightened(0.28), false)
			for band_y in [1.0, 5.9]:
				var band := MeshInstance3D.new()
				band.name = "BasilicaBronzeBand_%d_%d_%d" % [int(side), i, int(band_y)]
				var band_mesh := TorusMesh.new()
				band_mesh.inner_radius = 0.67
				band_mesh.outer_radius = 0.76
				band_mesh.rings = 8
				band_mesh.ring_segments = 24
				band_mesh.material = SURFACES.make_material(Color(0.39, 0.26, 0.12), 0.32, 0.82, 1950 + i + int(side * 12) + int(band_y * 10.0), 0.85)
				band.mesh = band_mesh
				band.position.y = band_y
				pier.add_child(band)
			if i % 3 == 0:
				_add_beacon(Vector3(side * 12.0, 5.5, z), accent.darkened(0.1))
	for i in range(5):
		var arch := MeshInstance3D.new()
		arch.name = "BasilicaRibArch_%d" % i
		var arch_mesh := TorusMesh.new()
		arch_mesh.inner_radius = 5.7
		arch_mesh.outer_radius = 6.05
		arch_mesh.rings = 8
		arch_mesh.ring_segments = 48
		arch_mesh.material = SURFACES.make_material(stone.lightened(0.2), 0.62, 0.18, 1900 + i, 1.0)
		arch.mesh = arch_mesh
		arch.position = Vector3(0.0, 7.2, -14.0 + float(i) * 7.0)
		arch.scale = Vector3(1.0, 0.86, 1.0)
		add_child(arch)
	for i in range(8):
		var shard := MeshInstance3D.new()
		var mesh := PrismMesh.new()
		mesh.size = Vector3(0.65, 2.4 + float(i % 3), 0.65)
		mesh.material = SURFACES.make_material(Color(0.14, 0.31, 0.36), 0.28, 0.62, 2000 + i, 0.8)
		shard.mesh = mesh
		shard.position = Vector3(cos(i * 1.8) * 17.0, 1.1, sin(i * 1.8) * 17.0)
		shard.rotation.z = float(i % 3 - 1) * 0.2
		add_child(shard)
	_box("BasilicaSanctum", Vector3(0.0, 3.2, -24.0), Vector3(13.0, 6.8, 2.0), SURFACES.make_material(stone, 0.86, 0.12, 2050, 1.3), true)
	_add_beacon(Vector3(0.0, 6.8, -22.7), accent)

func _build_hollow_crown() -> void:
	# The final chapter is a broken citadel suspended over a lightless gulf.
	for i in range(16):
		var angle := TAU * float(i) / 16.0
		var radius := 19.0 + float(i % 3) * 1.4
		var island := MeshInstance3D.new()
		var mesh := PrismMesh.new()
		mesh.size = Vector3(3.2 + float(i % 2), 2.6 + float(i % 3) * 0.6, 3.0)
		mesh.material = SURFACES.make_material(stone.darkened(0.28), 0.9, 0.18, 2100 + i, 1.4)
		island.mesh = mesh
		island.position = Vector3(cos(angle) * radius, -1.1 - float(i % 3) * 0.35, sin(angle) * radius)
		island.rotation.y = angle
		add_child(island)
		var shard := MeshInstance3D.new()
		var shard_mesh := PrismMesh.new()
		shard_mesh.size = Vector3(0.35, 2.2 + float(i % 4) * 0.4, 0.35)
		shard_mesh.material = SURFACES.make_material(accent.darkened(0.2), 0.28, 0.72, 2150 + i, 0.7)
		shard.mesh = shard_mesh
		shard.position = island.position + Vector3.UP * 2.0
		add_child(shard)
	for side in [-1.0, 1.0]:
		_tower(Vector3(side * 10.0, 0.0, -24.0), 7.0, 4.0)
	_box("HollowThroneDais", Vector3(0.0, 0.7, -23.0), Vector3(11.0, 1.4, 4.5), SURFACES.make_material(stone.lightened(0.12), 0.72, 0.22, 2200, 1.3), true)
	_box("HollowThroneBack", Vector3(0.0, 4.1, -25.0), Vector3(6.0, 7.0, 1.1), SURFACES.make_material(dark.lightened(0.12), 0.5, 0.45, 2201, 1.2), true)
	for i in range(7):
		var spike := MeshInstance3D.new()
		var mesh := PrismMesh.new()
		mesh.size = Vector3(0.6, 2.8 + float(i % 3) * 0.8, 0.65)
		mesh.material = SURFACES.make_material(accent.darkened(0.18), 0.34, 0.58, 2210 + i)
		spike.mesh = mesh
		spike.position = Vector3(float(i - 3) * 1.0, 7.0 + float(i % 3) * 0.45, -25.0)
		add_child(spike)
	_add_beacon(Vector3(0.0, 8.0, -24.0), accent)

func _build_atmosphere_particles() -> void:
	var motes := CPUParticles3D.new()
	motes.name = ["AshMotes", "BasilicaSilt", "HollowEmbers"][chapter]
	motes.amount = 24 if OS.has_feature("android") else 42
	motes.lifetime = 10.0
	motes.preprocess = 2.0
	motes.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	motes.emission_box_extents = Vector3(22.0, 5.0, 22.0)
	motes.direction = Vector3(0.0, 1.0, 0.0)
	motes.spread = 180.0
	motes.gravity = Vector3(0.0, -0.035 if chapter != 2 else 0.018, 0.0)
	motes.initial_velocity_min = 0.025
	motes.initial_velocity_max = 0.16 if chapter == 0 else 0.10
	motes.angular_velocity_min = -0.22
	motes.angular_velocity_max = 0.22
	motes.scale_amount_min = 0.35
	motes.scale_amount_max = 1.0
	motes.color = [Color(1.0, 0.38, 0.12, 0.52), Color(0.20, 0.78, 0.92, 0.42), Color(0.92, 0.10, 0.28, 0.48)][chapter]
	motes.local_coords = true
	var mote_mesh := SphereMesh.new()
	mote_mesh.radius = 0.045
	mote_mesh.height = 0.09
	mote_mesh.radial_segments = 6
	mote_mesh.rings = 3
	var mote_mat := StandardMaterial3D.new()
	mote_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mote_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mote_mat.albedo_color = Color.WHITE
	mote_mat.emission_enabled = true
	mote_mat.emission = accent
	mote_mat.emission_energy_multiplier = 0.55
	mote_mesh.material = mote_mat
	motes.mesh = mote_mesh
	motes.position = Vector3(0.0, 2.5, 0.0)
	add_child(motes)

func _build_chapter_landmark() -> void:
	match chapter:
		0:
			_build_ashen_crucible()
		1:
			_build_drowned_bell_sanctum()
		2:
			_build_hollow_crown_monolith()

func _build_ashen_crucible() -> void:
	var crucible := Node3D.new()
	crucible.name = "AshenEmberCrucible"
	crucible.position = Vector3(0.0, 0.0, -12.5)
	add_child(crucible)
	_cylinder(crucible, "CrucibleBasaltFoot", 0.0, 2.15, 2.55, 0.62, stone.darkened(0.2), true)
	_cylinder(crucible, "CrucibleIronBowl", 0.62, 1.45, 1.12, 1.2, stone.lightened(0.08), false)
	var flame := MeshInstance3D.new()
	flame.name = "FirstEmber"
	var flame_mesh := SphereMesh.new()
	flame_mesh.radius = 0.68
	flame_mesh.height = 1.85
	flame_mesh.radial_segments = 9
	flame_mesh.rings = 5
	var flame_mat := StandardMaterial3D.new()
	flame_mat.albedo_color = Color(1.0, 0.28, 0.035)
	flame_mat.emission_enabled = true
	flame_mat.emission = Color(1.0, 0.12, 0.012)
	flame_mat.emission_energy_multiplier = 3.2
	flame_mesh.material = flame_mat
	flame.mesh = flame_mesh
	flame.position = Vector3(0.0, 2.1, 0.0)
	crucible.add_child(flame)
	var ember_pulse := flame.create_tween().set_loops()
	ember_pulse.tween_property(flame, "scale", Vector3(0.94, 1.12, 0.94), 0.72).from(Vector3(1.06, 0.9, 1.06)).set_trans(Tween.TRANS_SINE)
	ember_pulse.tween_property(flame, "scale", Vector3(1.06, 0.9, 1.06), 0.86).set_trans(Tween.TRANS_SINE)
	var ember_sway := flame.create_tween().set_loops()
	ember_sway.tween_property(flame, "rotation:z", 0.12, 1.1).from(-0.12).set_trans(Tween.TRANS_SINE)
	ember_sway.tween_property(flame, "rotation:z", -0.12, 1.25).set_trans(Tween.TRANS_SINE)
	for i in range(3):
		var ring_node := MeshInstance3D.new()
		ring_node.name = "EmberWardRing_%d" % i
		var ring_mesh := TorusMesh.new()
		ring_mesh.inner_radius = 1.75 + float(i) * 0.3
		ring_mesh.outer_radius = ring_mesh.inner_radius + 0.055
		ring_mesh.rings = 8
		ring_mesh.ring_segments = 48
		var ring_mat := StandardMaterial3D.new()
		ring_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		ring_mat.albedo_color = accent
		ring_mat.emission_enabled = true
		ring_mat.emission = accent
		ring_mesh.material = ring_mat
		ring_node.mesh = ring_mesh
		ring_node.position.y = 1.5 + float(i) * 0.42
		ring_node.rotation.x = 0.65 + float(i) * 0.48
		crucible.add_child(ring_node)
		var spin := ring_node.create_tween().set_loops()
		spin.tween_property(ring_node, "rotation:y", TAU, 16.0 + float(i) * 4.0).from(ring_node.rotation.y).set_trans(Tween.TRANS_LINEAR)
	_add_beacon(Vector3(0.0, 2.5, -12.5), accent)

func _build_drowned_bell_sanctum() -> void:
	var sanctum := Node3D.new()
	sanctum.name = "DrownedBellSanctum"
	sanctum.position = Vector3(0.0, 0.0, -13.5)
	add_child(sanctum)
	_cylinder(sanctum, "BellTowerPedestal", 0.0, 2.3, 2.8, 0.8, stone, true)
	_box("BellCrossBeam", Vector3(0.0, 5.2, -13.5), Vector3(5.8, 0.42, 0.62), SURFACES.make_material(stone.lightened(0.2), 0.62, 0.28, 2353, 0.9), true)
	var bell := MeshInstance3D.new()
	bell.name = "DrownedBell"
	var bell_mesh := CylinderMesh.new()
	bell_mesh.top_radius = 0.38
	bell_mesh.bottom_radius = 0.95
	bell_mesh.height = 1.25
	bell_mesh.radial_segments = 16
	bell_mesh.material = SURFACES.make_material(Color(0.24, 0.42, 0.46), 0.22, 0.88, 2351, 0.85)
	bell.mesh = bell_mesh
	bell.position = Vector3(0.0, 4.55, 0.0)
	sanctum.add_child(bell)
	var bell_sway := bell.create_tween().set_loops()
	bell_sway.tween_property(bell, "rotation:x", 0.075, 2.8).from(-0.075).set_trans(Tween.TRANS_SINE)
	bell_sway.tween_property(bell, "rotation:x", -0.075, 2.8).set_trans(Tween.TRANS_SINE)
	var bell_rim := MeshInstance3D.new()
	bell_rim.name = "DrownedBellRim"
	var rim_mesh := TorusMesh.new()
	rim_mesh.inner_radius = 0.78
	rim_mesh.outer_radius = 0.92
	rim_mesh.rings = 10
	rim_mesh.ring_segments = 32
	rim_mesh.material = SURFACES.make_material(Color(0.36, 0.58, 0.61), 0.24, 0.82, 2352, 0.8)
	bell_rim.mesh = rim_mesh
	bell_rim.position = Vector3(0.0, 3.93, 0.0)
	sanctum.add_child(bell_rim)
	var rim_sway := bell_rim.create_tween().set_loops()
	rim_sway.tween_property(bell_rim, "rotation:x", 0.075, 2.8).from(-0.075).set_trans(Tween.TRANS_SINE)
	rim_sway.tween_property(bell_rim, "rotation:x", -0.075, 2.8).set_trans(Tween.TRANS_SINE)
	for side in [-1.0, 1.0]:
		var support_name := "BellSupport_Left" if side < 0.0 else "BellSupport_Right"
		_cylinder(sanctum, support_name, 4.4, 0.14, 0.2, 1.55, stone.lightened(0.24), false)
		var support := sanctum.get_child(sanctum.get_child_count() - 1) as Node3D
		support.position.x = side * 2.2
	_add_beacon(Vector3(0.0, 5.7, -13.5), accent)

func _build_hollow_crown_monolith() -> void:
	var monolith := Node3D.new()
	monolith.name = "HollowCrownMonolith"
	monolith.position = Vector3(0.0, 0.0, -13.0)
	add_child(monolith)
	_cylinder(monolith, "VoidDais", 0.0, 2.65, 3.0, 0.75, stone.darkened(0.22), true)
	var core := MeshInstance3D.new()
	core.name = "VoidHeart"
	var core_mesh := SphereMesh.new()
	core_mesh.radius = 0.72
	core_mesh.height = 1.55
	core_mesh.radial_segments = 10
	core_mesh.rings = 6
	var core_mat := StandardMaterial3D.new()
	core_mat.albedo_color = Color(0.36, 0.015, 0.09)
	core_mat.emission_enabled = true
	core_mat.emission = accent
	core_mat.emission_energy_multiplier = 3.6
	core_mesh.material = core_mat
	core.mesh = core_mesh
	core.position.y = 3.35
	monolith.add_child(core)
	for i in range(7):
		var shard := MeshInstance3D.new()
		shard.name = "VoidCrownShard_%d" % i
		var shard_mesh := PrismMesh.new()
		shard_mesh.size = Vector3(0.48, 2.2 + float(i % 3) * 0.55, 0.52)
		shard_mesh.material = SURFACES.make_material(accent.darkened(0.12), 0.3, 0.72, 2400 + i, 0.9)
		shard.mesh = shard_mesh
		var angle := TAU * float(i) / 7.0
		shard.position = Vector3(cos(angle) * 2.0, 3.2 + float(i % 2) * 0.25, sin(angle) * 2.0)
		shard.rotation.z = cos(angle) * 0.3
		monolith.add_child(shard)
		var shard_float := shard.create_tween().set_loops()
		var float_height := 0.16 + float(i % 3) * 0.045
		var float_time := 2.2 + float(i % 4) * 0.32
		shard_float.tween_property(shard, "position:y", shard.position.y + float_height, float_time).set_trans(Tween.TRANS_SINE)
		shard_float.tween_property(shard, "position:y", shard.position.y - float_height, float_time).set_trans(Tween.TRANS_SINE)
		shard_float.parallel().tween_property(shard, "rotation:y", TAU, float_time * 2.0).from(shard.rotation.y).set_trans(Tween.TRANS_LINEAR)
	var core_pulse := core.create_tween().set_loops()
	core_pulse.tween_property(core, "scale", Vector3.ONE * 1.12, 1.65).from(Vector3.ONE * 0.94).set_trans(Tween.TRANS_SINE)
	core_pulse.tween_property(core, "scale", Vector3.ONE * 0.94, 1.65).set_trans(Tween.TRANS_SINE)
	var void_ring := MeshInstance3D.new()
	void_ring.name = "HollowCrownWard"
	var ring_mesh := TorusMesh.new()
	ring_mesh.inner_radius = 2.55
	ring_mesh.outer_radius = 2.64
	ring_mesh.rings = 10
	ring_mesh.ring_segments = 64
	ring_mesh.material = core_mat
	void_ring.mesh = ring_mesh
	void_ring.position.y = 3.3
	void_ring.rotation.x = 0.9
	monolith.add_child(void_ring)
	var orbit := void_ring.create_tween().set_loops()
	orbit.tween_property(void_ring, "rotation:y", TAU, 22.0).from(0.0).set_trans(Tween.TRANS_LINEAR)
	_add_beacon(Vector3(0.0, 4.1, -13.0), accent)

func _tower(pos: Vector3, height: float, width: float) -> void:
	var tower := Node3D.new()
	tower.position = pos
	add_child(tower)
	_cylinder(tower, "ChapterTower", 0.0, width * 0.5, width * 0.36, height, stone, true)
	_cylinder(tower, "ChapterTowerCap", height - 0.2, width * 0.72, width * 0.42, 0.55, stone.lightened(0.2), false)

func _add_beacon(pos: Vector3, color: Color) -> void:
	var light := OmniLight3D.new()
	light.position = pos
	light.light_color = color
	light.light_energy = 1.8 if not OS.has_feature("android") else 1.0
	light.omni_range = 9.0
	light.shadow_enabled = false
	add_child(light)
	var light_pulse := light.create_tween().set_loops()
	var beacon_base_energy := light.light_energy
	light_pulse.tween_property(light, "light_energy", beacon_base_energy * 1.22, 1.65).from(beacon_base_energy * 0.82).set_trans(Tween.TRANS_SINE)
	light_pulse.tween_property(light, "light_energy", beacon_base_energy * 0.82, 1.85).set_trans(Tween.TRANS_SINE)
	var crystal := MeshInstance3D.new()
	var mesh := PrismMesh.new()
	mesh.size = Vector3(0.38, 1.5, 0.38)
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = color
	mat.emission_enabled = true
	mat.emission = color
	mat.emission_energy_multiplier = 2.5
	mesh.material = mat
	crystal.mesh = mesh
	crystal.position = pos
	add_child(crystal)
	var crystal_breathe := crystal.create_tween().set_loops()
	crystal_breathe.tween_property(crystal, "scale", Vector3(1.06, 1.04, 1.06), 1.65).from(Vector3(0.96, 0.98, 0.96)).set_trans(Tween.TRANS_SINE)
	crystal_breathe.tween_property(crystal, "scale", Vector3(0.96, 0.98, 0.96), 1.85).set_trans(Tween.TRANS_SINE)

func _box(label: String, pos: Vector3, size: Vector3, material: Material, solid: bool) -> void:
	var node: Node3D
	if solid:
		node = StaticBody3D.new()
		var collision := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = size
		collision.shape = shape
		node.add_child(collision)
	else:
		node = MeshInstance3D.new()
	var mesh_node := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh.material = material
	mesh_node.mesh = mesh
	node.add_child(mesh_node)
	node.name = label
	node.position = pos
	add_child(node)

func _cylinder(parent: Node3D, label: String, base_y: float, top_radius: float, bottom_radius: float, height: float, color: Color, solid: bool) -> void:
	var node: Node3D
	if solid:
		node = StaticBody3D.new()
		var collision := CollisionShape3D.new()
		var shape := CylinderShape3D.new()
		shape.radius = maxf(top_radius, bottom_radius)
		shape.height = height
		collision.shape = shape
		collision.position.y = base_y + height * 0.5
		node.add_child(collision)
	else:
		node = Node3D.new()
	var mesh_node := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = top_radius
	mesh.bottom_radius = bottom_radius
	mesh.height = height
	mesh.radial_segments = 10
	mesh.material = SURFACES.make_material(color, 0.88, 0.08, int(absf(base_y * 100.0)) + int(height * 10.0))
	mesh_node.mesh = mesh
	mesh_node.position.y = base_y + height * 0.5
	node.add_child(mesh_node)
	node.name = label
	parent.add_child(node)
