extends Button
## Multi-touch-safe combat button. Control Buttons normally receive GUI mouse-style
## activation; this explicitly owns native finger IDs so a second finger can strike
## while the movement joystick is already held.

var active_touch_index: int = -1

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	focus_mode = Control.FOCUS_NONE

func _gui_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var touch := event as InputEventScreenTouch
		if touch.pressed and active_touch_index == -1:
			active_touch_index = touch.index
			set_pressed_no_signal(true)
			pressed.emit()
			accept_event()
		elif not touch.pressed and touch.index == active_touch_index:
			active_touch_index = -1
			set_pressed_no_signal(false)
			accept_event()
	elif event is InputEventScreenDrag and (event as InputEventScreenDrag).index == active_touch_index:
		accept_event()

func _exit_tree() -> void:
	active_touch_index = -1
	set_pressed_no_signal(false)
