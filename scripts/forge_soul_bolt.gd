extends Area3D
class_name ForgeSoulBolt

var direction := Vector3.FORWARD
var damage := 9
var speed := 13.5
var lifetime := 2.4
var owner_game: Node3D

func setup(origin: Vector3, destination: Vector3, hit_damage: int, game_ref: Node3D) -> void:
	global_position = origin + Vector3.UP * 1.15
	direction = (destination + Vector3.UP * 0.9 - global_position).normalized()
	damage = hit_damage
	owner_game = game_ref

func _ready() -> void:
	name = "ForgeSoulBolt"
	collision_layer = 0
	collision_mask = 1
	monitoring = true
	var collision := CollisionShape3D.new()
	var sphere_shape := SphereShape3D.new()
	sphere_shape.radius = 0.34
	collision.shape = sphere_shape
	add_child(collision)
	var orb := MeshInstance3D.new()
	var orb_mesh := SphereMesh.new()
	orb_mesh.radius = 0.24
	orb_mesh.height = 0.48
	orb_mesh.radial_segments = 12
	orb_mesh.rings = 8
	var orb_mat := StandardMaterial3D.new()
	orb_mat.albedo_color = Color(0.36, 0.12, 0.82)
	orb_mat.metallic = 0.28
	orb_mat.roughness = 0.18
	orb_mat.emission_enabled = true
	orb_mat.emission = Color(0.52, 0.12, 1.0)
	orb_mat.emission_energy_multiplier = 4.0
	orb_mesh.material = orb_mat
	orb.mesh = orb_mesh
	add_child(orb)
	var halo := MeshInstance3D.new()
	var halo_mesh := TorusMesh.new()
	halo_mesh.inner_radius = 0.26
	halo_mesh.outer_radius = 0.32
	halo_mesh.rings = 8
	halo_mesh.ring_segments = 24
	halo_mesh.material = orb_mat
	halo.mesh = halo_mesh
	halo.rotation.x = PI * 0.5
	add_child(halo)
	body_entered.connect(_on_body_entered)

func _physics_process(delta: float) -> void:
	global_position += direction * speed * delta
	rotation.y = atan2(-direction.x, -direction.z)
	lifetime -= delta
	if lifetime <= 0.0:
		queue_free()

func _on_body_entered(body: Node3D) -> void:
	if not body.has_method("take_damage"):
		return
	body.take_damage(damage)
	if is_instance_valid(owner_game) and owner_game.has_method("projectile_impact"):
		owner_game.projectile_impact(global_position)
	queue_free()
