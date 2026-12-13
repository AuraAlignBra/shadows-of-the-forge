extends Control
## Multi-touch analogue movement pad. Draws its own recessed ring and thumb.

var active_touch := -1
var mouse_active := false
var knob := Vector2.ZERO
var radius := 1.0
var deadzone := 0.18
var pressed_actions: Dictionary = {}

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	custom_minimum_size = Vector2(172, 172)
	focus_mode = Control.FOCUS_NONE
	queue_redraw()

func _gui_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed and active_touch == -1:
			active_touch = event.index
			_update_from_position(event.position)
			accept_event()
		elif not event.pressed and event.index == active_touch:
			active_touch = -1
			_release_all()
			accept_event()
	elif event is InputEventScreenDrag and event.index == active_touch:
		_update_from_position(event.position)
		accept_event()
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		mouse_active = event.pressed
		if mouse_active:
			_update_from_position(event.position)
		else:
			_release_all()
		accept_event()
	elif event is InputEventMouseMotion and mouse_active:
		_update_from_position(event.position)
		accept_event()

func _update_from_position(point: Vector2) -> void:
	var center := size * 0.5
	var delta := point - center
	radius = maxf(1.0, minf(size.x, size.y) * 0.38)
	knob = delta.limit_length(radius)
	var axis := knob / radius
	_set_action("move_left", axis.x < -deadzone)
	_set_action("move_right", axis.x > deadzone)
	_set_action("move_forward", axis.y < -deadzone)
	_set_action("move_back", axis.y > deadzone)
	queue_redraw()

func _set_action(action: String, pressed: bool) -> void:
	var was_pressed := bool(pressed_actions.get(action, false))
	if pressed and not was_pressed:
		Input.action_press(action)
	elif not pressed and was_pressed:
		Input.action_release(action)
	pressed_actions[action] = pressed

func _release_all() -> void:
	for action in ["move_left", "move_right", "move_forward", "move_back"]:
		_set_action(action, false)
	knob = Vector2.ZERO
	queue_redraw()

func _draw() -> void:
	var center := size * 0.5
	var outer := minf(size.x, size.y) * 0.46
	draw_circle(center, outer, Color(0.015, 0.035, 0.065, 0.58))
	draw_arc(center, outer, 0.0, TAU, 64, Color(0.28, 0.56, 0.82, 0.88), 3.0, true)
	draw_circle(center, outer * 0.68, Color(0.10, 0.20, 0.31, 0.34))
	draw_arc(center, outer * 0.68, 0.0, TAU, 64, Color(0.24, 0.43, 0.62, 0.42), 1.5, true)
	draw_circle(center + knob, outer * 0.31, Color(0.28, 0.57, 0.82, 0.86))
	draw_arc(center + knob, outer * 0.31, 0.0, TAU, 48, Color(0.72, 0.88, 1.0, 0.95), 2.0, true)

func _exit_tree() -> void:
	_release_all()
