/******************************************************************************\
# JS - editor                                    #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/19 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/29 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/

/*
** THE MAP CANVAS, WORKING THE WAY FIGMA DOES: THE WHEEL SCROLLS, CTRL AND
** THE WHEEL (OR A PINCH) ZOOMS AT THE MOUSE, SPACE OR THE MIDDLE BUTTON
** DRAGS THE VIEW; CLICK, SHIFT+CLICK AND A BOX SELECT; DRAGGING SNAPS TO THE
** EDGES AND CENTRES OF THE OTHERS WITH RED GUIDES; ALT+DRAG DUPLICATES;
** EIGHT HANDLES RESIZE; THE ARROWS NUDGE (SHIFT: 10).
**
** A MAP HAS THREE KINDS OF ITEMS: "object" (AN OBJECT STANDING THERE),
** "room" (AN AREA WITH A NAME) AND "text". LINKS JOIN TWO OBJECT ITEMS.
** THE WORLD IS IN MAP UNITS; THE CAMERA IS screen = world * z + (x, y).
*/

const	viewport = DOM.GET.ID("viewport");
const	world_svg = DOM.GET.ID("world");
const	camera_g = DOM.GET.ID("camera");
const	camera_layer = DOM.GET.ID("camera_layer");
const	layer_rooms = DOM.GET.ID("layer_rooms");
const	layer_draws = document.createElementNS("http://www.w3.org/2000/svg", "g"); /* LINES AND PENCIL, OVER THE FRAMES */
const	layer_links = DOM.GET.ID("layer_links");
const	layer_items = DOM.GET.ID("layer_items");
const	overlay_svg = DOM.GET.ID("overlay");
const	grid_layer = DOM.GET.ID("grid");
const	zoom_value = DOM.GET.ID("zoom_value");
const	empty_hint = DOM.GET.ID("empty_hint");
const	map_pad = DOM.GET.ID("map_pad"); /* OVER THE WHOLE MAP: THE MOUSE IS ON IT, NOT ON THE ITEMS (map_under) */
const	SVG_NS = "http://www.w3.org/2000/svg";

const	SNAP_PX = 6; /* HOW NEAR (SCREEN PIXELS) AN EDGE SNAPS */
const	HANDLE_PX = 8;
const	JOIN_PX = 9; /* HOW NEAR A FRAME'S CORNER HAS TO COME TO THE ONE NEXT TO IT TO BE ONE WITH IT */
const	EDGE_PX = 5; /* HOW NEAR AN EDGE OF THE SELECTION RESIZES IT (SCREEN PIXELS) */
const	ROTATE_PX = 22; /* HOW FAR OUTSIDE A FRAME'S CORNER IT TURNS (SCREEN PIXELS) */
const	RADIUS_MIN_PX = 12; /* WHERE A CORNER RADIUS HANDLE SITS AT LEAST, IN FROM ITS CORNER */
const	DRAW_WIDTHS = [1.5, 2.5, 4, 7];
const	ROOM_COLORS = [
	"#8E93A0", "#F5B731", "#E0762E", "#E5484D", "#D16BD9", "#7B6CF6",
	"#3D8BFF", "#2FBFAE", "#4CD486"
];
const	LINK_QUICK = ["rj45", "hdmi", "vga", "dp", "usb_a", "usb_c", "schuko", "c13", "wifi"]; /* THE RIGHT CLICK MENU OF A CABLE */

const	ed = {
	cam: {x: 0, y: 0, z: 1},
	cams: {}, /* EACH MAP'S CAMERA, WHILE THE PROJECT IS OPEN */
	tool: "move",
	space: false,
	selection: [],
	link: null, /* THE SELECTED LINK'S ID */
	hover: null,
	lit: null, /* THE CABLE UNDER THE MOUSE */
	shape_edit: null, /* THE FRAME WHOSE SHAPE IS BEING EDITED, */
	shape_picked: [], /* AND WHICH OF ITS CORNERS ARE PICKED */
	renaming: null, /* THE ITEM WHOSE NAME IS BEING TYPED ON THE MAP */
	gesture: null,
	cable_size: "m", /* AND THE SIZE THEY GET: "s", "m" OR "l" */
	cable_kind: "rj45", /* THE CONNECTOR NEW CABLES GET (SET IN THE RIGHT PANEL WHILE THE CABLE TOOL IS ON) */
	drawing: null, /* A CABLE BEING DRAWN, CLICK BY CLICK: {from, points, now, target, resume} */
	point: null, /* THE CABLE POINT UNDER THE MOUSE: {link, index, tip, x, y} */
	clipboard: null,
	fresh: null, /* A COPY JUST MADE, WHILE IT IS PICKED: THE IDS OF ITS ITEMS AND CABLES (frame_contents) */
	nodes: {},
	link_nodes: {}
};

/* ***************************** COORDINATES ***************************** */

function
	screen_point(event)
{
	const	box = viewport.getBoundingClientRect();

	return ({x: event.clientX - box.left, y: event.clientY - box.top});
}

function
	to_world(point)
{
	return ({x: (point.x - ed.cam.x) / ed.cam.z, y: (point.y - ed.cam.y) / ed.cam.z});
}

function
	to_screen(point)
{
	return ({x: point.x * ed.cam.z + ed.cam.x, y: point.y * ed.cam.z + ed.cam.y});
}

function
	item_of(id)
{
	const	map = current_map();
	var		index;

	if (!map)
		return (null);

	for (index = 0; index < map.items.length; index++)
		if (map.items[index].id === id)
			return (map.items[index]);

	return (null);
}

function
	link_of(id)
{
	const	map = current_map();

	if (!map)
		return (null);

	return (map.links.find(function(link) { return (link.id === id); }) || null);
}

function
	selected_items()
{
	return (ed.selection.map(item_of).filter(function(item) { return (item); }));
}

/* THE BOX AROUND SOME ITEMS: {x, y, w, h}, OR null */
function
	bounds_of(items)
{
	var		x1 = Infinity;
	var		y1 = Infinity;
	var		x2 = -Infinity;
	var		y2 = -Infinity;

	items.forEach(
		function(item)
		{
			x1 = Math.min(x1, item.x);
			y1 = Math.min(y1, item.y);
			x2 = Math.max(x2, item.x + item.w);
			y2 = Math.max(y2, item.y + item.h);
		}
	);

	if (x1 === Infinity)
		return (null);

	return ({x: x1, y: y1, w: x2 - x1, h: y2 - y1});
}

/* ******************************* CAMERA ******************************* */

/*
** HOW IT MOVES, WITH VISUAL UNIVERSE'S NUMBERS (visual_universe/script.js:
** workspace_pan_glide, workspace_zoom_glide): THE WHEEL AND THE KEYS SET A GOAL,
** AND EVERY FRAME GOES A PART OF THE WAY THAT IS LEFT.
*/
const	GLIDE = {
	pan: 0.25, /* OF THE WAY LEFT, EACH FRAME */
	zoom: 0.22,
	hold: 180, /* ms: TURNS OF THE WHEEL THIS CLOSE ADD UP */
	scroll: 0.4, /* OF THE WHEEL'S PIXELS */
	speed: 0.002, /* HOW MUCH A PIXEL OF THE WHEEL ZOOMS */
	goal: null,
	frame: 0,
	last: 0
};
const	ZOOM_MIN = 0.05;
const	ZOOM_MAX = 8;

/*
** SHOWS ed.cam. THE MAP IS ONE LAYER (.camera_layer) AND THIS ONLY MOVES IT:
** NOTHING ON IT IS DRAWN AGAIN, HOWEVER FULL THE MAP IS. WHOLE PIXELS OF THE
** SCREEN, SO TEXTS AND THIN LINES STAY SHARP. WHAT DID NOT CHANGE IS NOT WRITTEN:
** ONE WRITE ELSEWHERE AND THE WHOLE PAGE IS PAINTED IN THAT FRAME.
*/
function
	camera_apply()
{
	const	dpr = window.devicePixelRatio || 1;
	const	z = ed.cam.z;
	const	percent = Math.round(z * 100) + "%";
	const	cell = 24 * z;

	ed.cam.x = Math.round(ed.cam.x * dpr) / dpr;
	ed.cam.y = Math.round(ed.cam.y * dpr) / dpr;

	/* important: ITS ANIMATION THAT NEVER RUNS HOLDS THE TRANSFORM OTHERWISE */
	camera_layer.style.setProperty("transform", "translate(" + ed.cam.x + "px, " + ed.cam.y + "px) scale(" + z + ")", "important");

	/* THE DOTS START 200 PIXELS OUTSIDE (style.css) AND MOVE LESS THAN ONE CELL */
	if (GLIDE.grid !== z)
	{
		GLIDE.grid = z;
		grid_layer.hidden = z < 0.35;
		grid_layer.style.setProperty("--dot", z + "px");
		grid_layer.style.backgroundSize = cell + "px " + cell + "px";
	}

	grid_layer.style.setProperty("transform", "translate(" + ((ed.cam.x + 200) % cell + cell) % cell + "px, " + ((ed.cam.y + 200) % cell + cell) % cell + "px)", "important");

	if (zoom_value.textContent !== percent)
		zoom_value.textContent = percent;

	ed.cams[app.map_id] = {x: ed.cam.x, y: ed.cam.y, z: z};
	overlay_follow();

	/* A NAME BEING TYPED STAYS ON ITS TEXT */
	if (PLACE_EDIT.open)
		PLACE_EDIT.open.follow();

	/* THE OTHERS' CURSORS STAY ON THEIR SPOT OF THE MAP */
	session_draw();
	session_cursor_send();
}

/*
** GLIDES TO A GOAL: "pan" (x, y: WHERE THE CAMERA ENDS), "zoom" (z, AND THE SPOT
** at OF THE SCREEN THAT KEEPS world UNDER IT) OR "place" (x, y, z AT ONCE). ONE AT
** A TIME, A NEW ONE TAKES OVER ON THE WAY. "ANIMATIONS" OFF: IT IS THERE AT ONCE.
*/
function
	camera_glide(goal)
{
	const	old = GLIDE.goal;

	goal.time = Date.now();

	/* WHERE IT REALLY IS: ed.cam IS ROUNDED TO WHOLE PIXELS */
	goal.now = old && camera_untouched(old) ? old.now : {x: ed.cam.x, y: ed.cam.y, z: ed.cam.z};
	goal.shown = {x: ed.cam.x, y: ed.cam.y, z: ed.cam.z};
	goal.from = Object.assign({}, goal.now);
	goal.left = 1;
	GLIDE.goal = goal;

	if (app.page.motion === false)
	{
		cancelAnimationFrame(GLIDE.frame);
		GLIDE.frame = 0;
		goal.left = 0;
		camera_step_to(goal, 1);
		camera_glide_end();
		return ;
	}

	if (!GLIDE.frame)
	{
		GLIDE.last = performance.now();
		GLIDE.frame = requestAnimationFrame(camera_step);
	}
}

/* NOTHING ELSE MOVED THE CAMERA SINCE THE LAST STEP */
function
	camera_untouched(goal)
{
	return (goal.shown.x === ed.cam.x && goal.shown.y === ed.cam.y && goal.shown.z === ed.cam.z);
}

function
	camera_step(now)
{
	const	goal = GLIDE.goal;

	/*
	** ONE STEP A FRAME, AS IN VISUAL UNIVERSE. A FRAME THAT CAME LATE TAKES THE
	** STEPS IT MISSED, SO A SLOW PC IS NOT SLOWER TO GET THERE.
	*/
	const	steps = clamp(Math.round((now - GLIDE.last) / 16.7), 1, 6);

	GLIDE.frame = 0;
	GLIDE.last = now;

	/* SOMETHING ELSE MOVED IT (A DRAG OF THE VIEW, ANOTHER MAP): THAT WINS */
	if (!goal || !camera_untouched(goal))
	{
		GLIDE.goal = null;
		return ;
	}

	if (camera_step_to(goal, steps))
	{
		camera_glide_end();
		return ;
	}

	GLIDE.frame = requestAnimationFrame(camera_step);
}

/* THE NEXT PLACE ON THE WAY TO goal. true: IT IS THERE */
function
	camera_step_to(goal, steps)
{
	const	now = goal.now;
	const	pan = goal.left ? 1 - Math.pow(1 - GLIDE.pan, steps) : 1;
	const	zoom = goal.left ? 1 - Math.pow(1 - GLIDE.zoom, steps) : 1;
	var		there = false;

	if (goal.kind === "pan")
	{
		there = Math.abs(goal.x - now.x) < 0.05 && Math.abs(goal.y - now.y) < 0.05;
		now.x += (goal.x - now.x) * (there ? 1 : pan);
		now.y += (goal.y - now.y) * (there ? 1 : pan);
	}
	else if (goal.kind === "zoom")
	{
		const	gap = Math.log(goal.z / now.z);

		/* THE WHEEL WITHOUT CTRL ON THE WAY: THE SPOT IT ZOOMS AT GLIDES TOO */
		goal.at.x += goal.move.x * pan;
		goal.at.y += goal.move.y * pan;
		goal.move.x -= goal.move.x * pan;
		goal.move.y -= goal.move.y * pan;
		there = Math.abs(gap) < 0.0005 && Math.abs(goal.move.x) < 0.05 && Math.abs(goal.move.y) < 0.05;
		now.z = Math.abs(gap) < 0.0005 ? goal.z : now.z * Math.exp(gap * zoom);
		now.x = goal.at.x - goal.world.x * now.z;
		now.y = goal.at.y - goal.world.y * now.z;
	}
	else
	{
		/* STRAIGHT THERE: THE PLACE GOES WITH THE ZOOM, SO THE MAP DOES NOT SWING */
		const	from = goal.from;
		const	far = Math.max(Math.abs(goal.x - from.x), Math.abs(goal.y - from.y), 1);

		goal.left *= 1 - zoom;
		there = goal.left * far < 0.05 && goal.left * Math.abs(Math.log(goal.z / from.z)) < 0.0005;

		if (there)
			goal.left = 0;

		now.z = goal.left ? goal.z * Math.exp(Math.log(from.z / goal.z) * goal.left) : goal.z;

		const	part = Math.abs(goal.z - from.z) > from.z * 0.001 ? (now.z - from.z) / (goal.z - from.z) : 1 - goal.left;

		now.x = from.x + (goal.x - from.x) * part;
		now.y = from.y + (goal.y - from.y) * part;
	}

	ed.cam.x = now.x;
	ed.cam.y = now.y;
	ed.cam.z = now.z;
	camera_apply();
	goal.shown = {x: ed.cam.x, y: ed.cam.y, z: ed.cam.z};

	/* SOMETHING IS BEING DRAGGED: IT STAYS UNDER THE MOUSE WHILE THE MAP MOVES */
	if (ed.gesture && ed.gesture.kind !== "pan" && ed.pointer)
		on_pointer_move(ed.pointer);

	return (there);
}

function
	camera_glide_end()
{
	GLIDE.goal = null;
	overlay_draw();

	/* WHAT IS UNDER THE MOUSE NOW, FOR US AND FOR THE OTHERS */
	if (!ed.gesture && ed.pointer)
	{
		on_pointer_move(ed.pointer);
		session_mouse(ed.pointer);
	}
}

/* THE WHEEL: dx, dy PIXELS OF THE SCREEN FURTHER */
function
	camera_pan(dx, dy)
{
	const	goal = GLIDE.goal;
	const	held = goal && goal.kind === "pan" && camera_untouched(goal) && goal.time + GLIDE.hold > Date.now();
	const	from = held ? goal : ed.cam;

	if (goal && goal.kind === "zoom" && GLIDE.frame && camera_untouched(goal))
	{
		goal.move.x -= dx;
		goal.move.y -= dy;
		return ;
	}

	camera_glide({kind: "pan", x: from.x - dx, y: from.y - dy});
}

/* ZOOMS BY FACTOR, KEEPING THE SCREEN POINT WHERE IT IS */
function
	zoom_at(point, factor)
{
	const	goal = GLIDE.goal;
	const	held = goal && goal.kind === "zoom" && camera_untouched(goal) && goal.time + GLIDE.hold > Date.now();
	const	now = goal && camera_untouched(goal) ? goal.now : ed.cam;

	camera_glide({
		kind: "zoom",
		z: clamp(Math.round((held ? goal.z : ed.cam.z) * factor * 1e6) / 1e6, ZOOM_MIN, ZOOM_MAX),
		at: {x: point.x, y: point.y},
		world: {x: (point.x - now.x) / now.z, y: (point.y - now.y) / now.z},
		move: {x: 0, y: 0}
	});
}

function
	zoom_center(factor)
{
	zoom_at({x: viewport.clientWidth / 2, y: viewport.clientHeight / 2}, factor);
}

/* 100%, AROUND THE MIDDLE (ALSO IN THE MIDDLE OF A ZOOM) */
function
	zoom_full()
{
	GLIDE.goal = null;
	zoom_center(1 / ed.cam.z);
}

/* THE WHOLE BOX ON THE SCREEN, WITH A MARGIN; NOTHING: THE MIDDLE AT 100%. at_once: WITHOUT GLIDING */
function
	zoom_to(box, at_once)
{
	const	margin = 80;
	const	width = viewport.clientWidth;
	const	height = viewport.clientHeight;

	const	goal = {kind: "place", x: width / 2, y: height / 2, z: 1};

	if (box && box.w > 0 && box.h > 0)
	{
		goal.z = clamp(
			Math.min((width - margin * 2) / box.w, (height - margin * 2) / box.h),
			ZOOM_MIN,
			2
		);
		goal.x = width / 2 - (box.x + box.w / 2) * goal.z;
		goal.y = height / 2 - (box.y + box.h / 2) * goal.z;
	}

	if (at_once !== true)
	{
		camera_glide(goal);
		return ;
	}

	GLIDE.goal = null;
	ed.cam = {x: goal.x, y: goal.y, z: goal.z};
	camera_apply();
}

function
	zoom_fit(at_once)
{
	const	map = current_map();

	zoom_to(map ? bounds_of(map.items) : null, at_once);
}

function
	zoom_selection()
{
	const	box = bounds_of(selected_items());

	if (box)
		zoom_to(box);
}

/* WHEN A MAP IS SHOWN: ITS OWN CAMERA AGAIN, OR FIT IT */
function
	camera_for_map()
{
	GLIDE.goal = null;

	if (ed.cams[app.map_id])
	{
		ed.cam = Object.assign({}, ed.cams[app.map_id]);
		camera_apply();
	}
	else
		zoom_fit(true);
}

/* ****************************** DRAWING ******************************* */

function
	svg(tag, attributes)
{
	if (attributes)
		Object.keys(attributes).forEach(function(key) { if (attributes[key] === null || attributes[key] === undefined) delete attributes[key]; });

	const	node = document.createElementNS(SVG_NS, tag);

	Object.keys(attributes || {}).forEach(
		function(name)
		{
			node.setAttribute(name, attributes[name]);
		}
	);
	return (node);
}

/* A NEW NODE FOR AN ITEM, OF ITS KIND */
function
	item_node_make(item)
{
	const	group = svg("g", {"data-id": item.id});

	if (item.kind === "room")
	{
		group.setAttribute("class", "room");
		group.appendChild(svg("path", {class: "room_fill"}));
		group.appendChild(svg("path", {class: "room_hit", fill: "none", stroke: "transparent", "stroke-width": 10, style: "pointer-events: stroke"}));
		group.appendChild(svg("text", {class: "room_label", style: "pointer-events: auto"}));
	}
	else if (item.kind === "draw")
	{
		group.setAttribute("class", "draw");
		group.appendChild(svg("path", {class: "draw_line"}));
		group.appendChild(svg("path", {class: "draw_hit", style: "pointer-events: stroke"}));
	}
	else if (item.kind === "text")
	{
		group.setAttribute("class", "label");
		group.appendChild(svg("rect", {class: "label_hit", fill: "transparent"}));
		group.appendChild(svg("text", {}));
	}
	else
	{
		group.setAttribute("class", "item");
		group.appendChild(svg("rect", {class: "item_back", rx: 12}));
		group.appendChild(svg("svg", {class: "item_icon"}));
		group.appendChild(svg("text", {class: "item_label", "text-anchor": "middle"}));
		group.appendChild(svg("text", {class: "item_sub", "text-anchor": "middle"}));
	}

	return (group);
}

/* PUTS AN ITEM'S PLACE, SIZE AND TEXTS ON ITS NODE */
function
	item_node_update(item, group)
{
	/* A DRAWING'S POINTS ARE ALREADY MAP PLACES: IT IS NOT MOVED BY ITS BOX */
	if (item.kind === "draw")
		group.removeAttribute("transform");
	else if (item.kind === "room" && item.rotate)
		group.setAttribute("transform", "translate(" + item.x + " " + item.y + ") rotate(" + item.rotate + " " + item.w / 2 + " " + item.h / 2 + ")");
	else
		group.setAttribute("transform", "translate(" + item.x + " " + item.y + ")");

	group.classList.toggle("locked", !!item.locked);
	group.classList.toggle("renaming", ed.renaming === item.id);

	if (item.kind === "room")
	{
		const	color = item.color || ROOM_COLORS[0];
		const	fill = group.children[0];
		const	hit = group.children[1];
		const	label = group.children[2];

		const	d = frame_path(item);

		fill.setAttribute("d", d);
		fill.setAttribute("fill", color);
		fill.setAttribute("fill-opacity", "0.06");
		fill.setAttribute("stroke", color);
		fill.setAttribute("stroke-opacity", "0.45");
		hit.setAttribute("d", d);
		label.setAttribute("x", 16);
		label.setAttribute("y", 28);
		label.setAttribute("font-size", 14);
		label.style.fill = color;
		label.textContent = (item.label || "").toUpperCase();
		return ;
	}

	if (item.kind === "draw")
	{
		const	d = draw_path(item.points);

		group.children[0].setAttribute("d", d);
		group.children[0].style.stroke = item.color || "";
		group.children[0].style.strokeWidth = item.width || 2.5;
		group.children[1].setAttribute("d", d);
		group.children[1].style.strokeWidth = Math.max(12, (item.width || 2.5) + 8);
		return ;
	}

	if (item.kind === "text")
	{
		const	hit = group.children[0];
		const	text = group.children[1];
		const	size = item.font || 16;

		text.setAttribute("font-size", size);
		text.setAttribute("y", size);
		text.textContent = item.label || "";
		text.style.fill = item.color || "";
		item.w = Math.max(20, Math.round(text.getComputedTextLength ? text.getComputedTextLength() : item.w) || item.w);
		item.h = Math.round(size * 1.3);
		hit.setAttribute("width", item.w);
		hit.setAttribute("height", item.h);
		return ;
	}

	const	object = object_of(item.object);
	const	back = group.children[0];
	const	icon_node = group.children[1];
	const	label = group.children[2];
	const	sub = group.children[3];

	back.setAttribute("x", -6);
	back.setAttribute("y", -6);
	back.setAttribute("width", item.w + 12);
	back.setAttribute("height", item.h + 12);
	icon_node.setAttribute("width", item.w);
	icon_node.setAttribute("height", item.h);

	const	art = object_art(object);

	if (icon_node.dataset.type !== art.key)
	{
		icon_node.setAttribute("viewBox", art.view);
		icon_node.innerHTML = art.inner;
		icon_node.dataset.type = art.key;
	}

	const	name = object_map_name(object);

	label.setAttribute("x", item.w / 2);
	label.setAttribute("y", item.h + 16);
	label.setAttribute("font-size", 12);
	label.textContent = name;
	sub.setAttribute("x", item.w / 2);
	sub.setAttribute("y", item.h + (name ? 30 : 16));
	sub.setAttribute("font-size", 10.5);
	sub.textContent = object ? object_sub(object) : "";

	/* THE VAULT IS OPEN: ITS SECRETS UNDER THEM (mirror_copy LEAVES THEM OUT) */
	const	secrets = vault_lines(object);
	const	under = item.h + 16 + (label.textContent ? 14 : 0) + (sub.textContent ? 14 : 0);

	while (group.children.length > 4 + secrets.length)
		group.lastChild.remove();

	secrets.forEach(
		function(line, index)
		{
			const	node = group.children[4 + index] || group.appendChild(svg("text", {class: "vault_text", "text-anchor": "middle", "font-size": 10.5}));

			node.setAttribute("x", item.w / 2);
			node.setAttribute("y", under + index * 13);
			node.textContent = line;
		}
	);
}

/*
** A LINE OR A PENCIL STROKE: ITS POINTS ARE KEPT IN THE MAP'S OWN PLACES
** ([[x, y] ...]); x, y, w, h ARE THEIR BOX (FOR SELECTING, MOVING, SIZING).
*/
function
	draw_path(points)
{
	if (!points || !points.length)
		return ("");

	if (points.length === 1)
		return ("M" + points[0][0] + " " + points[0][1] + "h0.01");

	if (points.length === 2)
		return ("M" + points[0][0] + " " + points[0][1] + "L" + points[1][0] + " " + points[1][1]);

	/*
	** A PENCIL STROKE: A SMOOTH CURVE THROUGH EVERY POINT (CATMULL-ROM, AS
	** CUBIC BEZIERS: EACH PIECE LEAVES A POINT IN THE DIRECTION FROM THE
	** ONE BEFORE IT TO THE ONE AFTER IT).
	*/
	const	r = function(v) { return (Math.round(v * 10) / 10); };
	var		d = "M" + points[0][0] + " " + points[0][1];

	for (var at = 0; at + 1 < points.length; at++)
	{
		const	p0 = points[Math.max(0, at - 1)];
		const	p1 = points[at];
		const	p2 = points[at + 1];
		const	p3 = points[Math.min(points.length - 1, at + 2)];

		d += "C" + r(p1[0] + (p2[0] - p0[0]) / 6) + " " + r(p1[1] + (p2[1] - p0[1]) / 6) + " " +
			r(p2[0] - (p3[0] - p1[0]) / 6) + " " + r(p2[1] - (p3[1] - p1[1]) / 6) + " " +
			p2[0] + " " + p2[1];
	}

	return (d);
}

/*
** THE PENCIL FOLLOWS THE MOUSE LIKE A PEN ON A STRING: EACH NEW POINT GOES
** ONLY PART OF THE WAY TOWARD IT. SLOW, SHAKY MOVES ARE FOLLOWED GENTLY
** (THE SHAKE IS GONE); A FAST STROKE IS FOLLOWED CLOSELY (NO LAG). state
** KEEPS WHERE THE PEN IS; point IS IN SCREEN PIXELS, now IN MILLISECONDS.
*/
const	PENCIL_SLOW = 0.16; /* HOW FAR IT GOES TOWARD THE MOUSE WHEN SLOW */
const	PENCIL_FAST = 0.7; /* ... AND WHEN FAST */
const	PENCIL_SPEED = 0.45; /* HOW MUCH SPEED (PIXELS A MILLISECOND) ADDS */

function
	pencil_follow(state, point, now)
{
	if (!state.at)
	{
		state.at = {x: point.x, y: point.y};
		state.last = point;
		state.time = now;
		return (state.at);
	}

	const	speed = Math.hypot(point.x - state.last.x, point.y - state.last.y) / Math.max(1, now - state.time);
	const	pull = clamp(PENCIL_SLOW + speed * PENCIL_SPEED, PENCIL_SLOW, PENCIL_FAST);

	state.at = {x: state.at.x + (point.x - state.at.x) * pull, y: state.at.y + (point.y - state.at.y) * pull};
	state.last = point;
	state.time = now;
	return (state.at);
}

/*
** A FINISHED STROKE: THE PEN CATCHES UP WITH WHERE THE MOUSE WAS LET GO,
** THEN THE POINTS THAT ADD NOTHING ARE DROPPED (RAMER-DOUGLAS-PEUCKER,
** tolerance IN THE POINTS' OWN UNITS), SO THE CURVE THROUGH THEM IS CALM.
*/
function
	pencil_finish(points, end, tolerance)
{
	var		all = points.slice();

	if (end)
	{
		const	last = all[all.length - 1];

		if (Math.hypot(end[0] - last[0], end[1] - last[1]) > tolerance)
		{
			all.push([(last[0] + end[0]) / 2, (last[1] + end[1]) / 2]);
			all.push(end);
		}
	}

	function
		simplify(from, to, out)
	{
		const	a = all[from];
		const	b = all[to];
		const	length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
		var		far = -1;
		var		best = 0;

		for (var at = from + 1; at < to; at++)
		{
			const	off = Math.abs((b[0] - a[0]) * (a[1] - all[at][1]) - (a[0] - all[at][0]) * (b[1] - a[1])) / length;

			if (off > best)
			{
				best = off;
				far = at;
			}
		}

		if (far >= 0 && best > tolerance)
		{
			simplify(from, far, out);
			simplify(far, to, out);
		}
		else
			out.push(b);
	}

	if (all.length < 3)
		return (all);

	const	out = [all[0]];

	simplify(0, all.length - 1, out);
	return (out.map(function(one) { return ([Math.round(one[0] * 10) / 10, Math.round(one[1] * 10) / 10]); }));
}

/* A DRAWING'S BOX FROM ITS POINTS */
function
	draw_fit(item)
{
	const	xs = item.points.map(function(one) { return (one[0]); });
	const	ys = item.points.map(function(one) { return (one[1]); });

	item.x = Math.min.apply(null, xs);
	item.y = Math.min.apply(null, ys);
	item.w = Math.max(1, Math.max.apply(null, xs) - item.x);
	item.h = Math.max(1, Math.max.apply(null, ys) - item.y);
}

/* MOVES WHAT AN ITEM OWNS WITH IT: A DRAWING'S POINTS */
function
	item_moved(item, dx, dy)
{
	if (item.kind === "draw")
		item.points = item.points.map(function(one) { return ([Math.round((one[0] + dx) * 10) / 10, Math.round((one[1] + dy) * 10) / 10]); });
}

/* A POINT FROM PREVIOUS: IN 8 DIRECTIONS (SHIFT) */
function
	angle_lock(previous, point)
{
	const	dx = point.x - previous.x;
	const	dy = point.y - previous.y;
	const	step = Math.PI / 4;
	const	angle = Math.round(Math.atan2(dy, dx) / step) * step;
	const	length = Math.hypot(dx, dy);

	return ({x: Math.round(previous.x + Math.cos(angle) * length), y: Math.round(previous.y + Math.sin(angle) * length)});
}

/*
** WHERE A LINE FROM AN ITEM'S CENTRE TOWARD (TX, TY) LEAVES ITS BOX. AN
** OBJECT'S BOX GOES DOWN OVER ITS NAME, SO A CABLE DOES NOT CROSS IT.
*/
const	LABEL_ROOM = 24; /* HOW FAR AN OBJECT'S NAME REACHES UNDER IT (ITS IP LINE: 12 MORE) */

/*
** THE NAME UNDER AN OBJECT ON THE MAP: THE ONE IT WAS GIVEN, ELSE ITS
** HOSTNAME. NONE, OR "SHOW ON WORKSPACE" IS OFF: NOTHING STANDS UNDER IT (NOT
** ITS TYPE'S NAME).
*/
function
	object_map_name(object)
{
	if (!object || object.title_off)
		return ("");

	return (object.name || (object.fields && object.fields.hostname) || "");
}

/* HOW FAR ITS NAME, IP LINE AND OPEN SECRETS REACH UNDER AN OBJECT: NOTHING WITHOUT THEM */
function
	label_room(item)
{
	const	object = item.kind === "object" ? object_of(item.object) : null;
	const	lines = object ? (object_map_name(object) ? 1 : 0) + (object_sub(object) ? 1 : 0) + vault_lines(object).length : 0;

	return (lines ? LABEL_ROOM + (lines - 1) * 12 : 0);
}

function
	edge_point(item, tx, ty)
{
	const	cx = item.x + item.w / 2;
	const	cy = item.y + item.h / 2;
	const	dx = tx - cx;
	const	dy = ty - cy;
	const	left = item.x - 6;
	const	right = item.x + item.w + 6;
	const	top = item.y - 6;
	const	bottom = item.y + item.h + 6 + label_room(item);

	if (dx === 0 && dy === 0)
		return ({x: cx, y: cy});

	const	scale = Math.min(
		dx > 0 ? (right - cx) / dx : (dx < 0 ? (left - cx) / dx : Infinity),
		dy > 0 ? (bottom - cy) / dy : (dy < 0 ? (top - cy) / dy : Infinity)
	);

	return ({x: cx + dx * scale, y: cy + dy * scale});
}

/*
** A LINK'S PATH, IN RIGHT ANGLES AS IN A NETWORK DRAWING: OUT OF THE SIDE
** THAT FACES THE OTHER ONE, ACROSS, AND IN. "straight" DRAWS ONE LINE.
*/
function
	link_path(link, a, b)
{
	const	acx = a.x + a.w / 2;
	const	acy = a.y + a.h / 2;
	const	bcx = b.x + b.w / 2;
	const	bcy = b.y + b.h / 2;

	if (link.style === "straight")
	{
		const	p = edge_point(a, bcx, bcy);
		const	q = edge_point(b, acx, acy);

		return ({d: "M" + p.x + " " + p.y + "L" + q.x + " " + q.y, a: p, b: q});
	}

	if (Math.abs(bcx - acx) >= Math.abs(bcy - acy))
	{
		const	ax = acx < bcx ? a.x + a.w + 6 : a.x - 6;
		const	bx = acx < bcx ? b.x - 6 : b.x + b.w + 6;
		const	mid = (ax + bx) / 2;

		return ({
			d: "M" + ax + " " + acy + "H" + mid + "V" + bcy + "H" + bx,
			a: {x: ax, y: acy},
			b: {x: bx, y: bcy}
		});
	}

	const	ay = acy < bcy ? a.y + a.h + 6 : a.y - 6;
	const	by = acy < bcy ? b.y - 6 : b.y + b.h + 34;
	const	middle = (ay + by) / 2;

	return ({
		d: "M" + acx + " " + ay + "V" + middle + "H" + bcx + "V" + by,
		a: {x: acx, y: ay},
		b: {x: bcx, y: by}
	});
}

/*
** A CABLE AS IT WAS DRAWN: FROM A, THROUGH ITS BEND POINTS, TO B. ONLY THE
** PIECE FROM AN OBJECT TO ITS NEAREST BEND POINT FOLLOWS WHEN IT MOVES.
** WITHOUT BEND POINTS IT IS STRAIGHT (AN OLD "elbow" ONE STAYS AS IT WAS).
** {d, a, b, all}: ALL IS EVERY POINT OF IT, IN ORDER.
*/
function
	link_route(link, a, b)
{
	const	points = (link.points || []).map(function(one) { return ({x: one[0], y: one[1]}); });
	var		all = points.slice();

	BENDS_MOVED.delete(link);

	if (a && b && !points.length && link.style === "elbow")
	{
		const	old = link_path(link, a, b);

		return ({d: old.d, a: old.a, b: old.b, all: [old.a, old.b]});
	}

	/*
	** AN END ON AN OBJECT LEAVES IT TOWARD THE NEAREST POINT; A LOOSE END IS
	** A POINT. MORE CABLES ON ONE SIDE OF IT: SIDE BY SIDE (end_slot).
	*/
	if (a)
	{
		const	slot = end_slot(link, "from", a);

		if (slot && slot.shift)
		{
			all[0] = slot.shift;
			bends_moved(link)[0] = slot.shift;
		}

		if (slot)
			all = slot.points.concat(all);
		else
			all.unshift(edge_point(a, end_toward(link, "from").x, end_toward(link, "from").y));
	}

	if (b)
	{
		const	slot = end_slot(link, "to", b);

		if (slot && slot.shift)
		{
			all[all.length - 1] = slot.shift;
			bends_moved(link)[points.length - 1] = slot.shift;
		}

		if (slot)
			all = all.concat(slot.points.reverse());
		else
			all.push(edge_point(b, end_toward(link, "to").x, end_toward(link, "to").y));
	}

	if (all.length < 2)
		return (null);

	return ({d: "M" + all.map(function(one) { return (one.x + " " + one.y); }).join("L"), a: all[0], b: all[all.length - 1], all: all});
}

/*
** BENDS DRAWN SOMEWHERE ELSE THAN THEY ARE KEPT (end_slot MOVED THEM OVER):
** {INDEX: {x, y}} FOR EACH CABLE, SO THE MOUSE FINDS THEM WHERE THEY ARE SEEN.
*/
const	BENDS_MOVED = new WeakMap();

function
	bends_moved(link)
{
	if (!BENDS_MOVED.has(link))
		BENDS_MOVED.set(link, {});

	return (BENDS_MOVED.get(link));
}

/* WHERE A CABLE END GOES FROM ITS OBJECT: ITS NEAREST BEND POINT, OR THE OTHER OBJECT */
function
	end_toward(link, end)
{
	const	points = link.points || [];
	const	near = end === "from" ? points[0] : points[points.length - 1];
	const	other = link[end === "from" ? "to" : "from"] ? item_of(link[end === "from" ? "to" : "from"]) : null;
	const	self = item_of(link[end]);

	if (near)
		return ({x: near[0], y: near[1]});

	if (other)
		return ({x: other.x + other.w / 2, y: other.y + other.h / 2});

	return ({x: self.x + self.w / 2, y: self.y + self.h / 2});
}

/* THE SIDE OF ITEM A CABLE END COMES INTO: "top", "bottom", "left" OR "right" */
function
	end_side(item, point)
{
	const	p = edge_point(item, point.x, point.y);

	if (Math.abs(p.y - (item.y - 6)) < 0.5)
		return ("top");

	if (Math.abs(p.x - (item.x - 6)) < 0.5)
		return ("left");

	if (Math.abs(p.x - (item.x + item.w + 6)) < 0.5)
		return ("right");

	return ("bottom");
}

/*
** MORE CABLES COMING INTO ONE SIDE OF AN OBJECT DO NOT MEET IN ONE POINT:
** THEIR ENDS STAND SIDE BY SIDE ALONG IT (IN THE ORDER THEY COME FROM, SO
** THEY DO NOT CROSS), EACH WITH A SHORT STRAIGHT PIECE OUT OF IT, SO THEIR
** PLUGS ARE ALL SEEN. {points: [EDGE, OUT, CORNER?] FROM THE OBJECT OUTWARD,
** shift: ITS LAST BEND MOVED}, OR null FOR A CABLE ALONE ON ITS SIDE (IT GOES
** AS BEFORE). A CABLE WHOSE LAST PIECE RUNS ALONG THE SIDE ("shift") HAS ITS
** LAST BEND MOVED ON THAT PIECE, SO IT COMES STRAIGHT IN, WITHOUT A STEP.
*/
const	SLOT_GAP = 20; /* BETWEEN TWO ENDS ON ONE SIDE */
const	SLOT_OUT = 16; /* THE STRAIGHT PIECE OUT OF THE SIDE, THE NEAREST ONE */
const	SLOT_STEP = 8; /* ONE TURNING PAST ANOTHER GOES OUT THIS MUCH FURTHER */

function
	end_slot(link, end, item)
{
	const	map = current_map();
	const	toward = end_toward(link, end);
	const	side = end_side(item, toward);
	const	along = side === "top" || side === "bottom" ? "x" : "y";
	const	ends = [];

	if (!map || item.kind !== "object")
		return (null);

	map.links.forEach(
		function(one)
		{
			["from", "to"].forEach(
				function(which)
				{
					if (one[which] !== item.id || one.from === one.to)
						return ;

					if (one.style === "elbow" && !(one.points || []).length)
						return ;

					const	point = end_toward(one, which);
					const	before = end_before(one, which);

					if (end_side(item, point) === side)
						ends.push({link: one, end: which, at: point[along], far: before ? before[along] : point[along]});
				}
			);
		}
	);

	if (ends.length < 2)
		return (null);

	/* BY WHERE THEY COME IN, THEN BY WHERE THEY COME FROM (TWO ALONG ONE LINE) */
	ends.sort(function(p, q) { return (p.at - q.at || p.far - q.far || (p.link.id < q.link.id ? -1 : 1) || (p.end < q.end ? -1 : 1)); });

	const	index = ends.findIndex(function(one) { return (one.link === link && one.end === end); });
	const	start = along === "x" ? item.x : item.y;
	const	span = along === "x" ? item.w : item.h;
	const	gap = Math.min(SLOT_GAP, (span - 8) / (ends.length - 1));
	const	places = ends.map(function(one, n) { return (start + span / 2 + (n - (ends.length - 1) / 2) * gap); });
	const	turns = ends.map(function(one, n) { return (Math.abs(one.at - places[n]) < 0.5 ? 0 : (one.at < places[n] ? -1 : 1)); });
	const	at = places[index];
	const	bottom = item.y + item.h + 6 + label_room(item);
	var		rank = 0;

	/*
	** ONE THAT TURNS TOWARD THE START OF THE SIDE GOES OUT FURTHER THAN EACH
	** BEFORE IT THAT TURNS THE SAME WAY (AND THE SAME TOWARD THE END), SO NO
	** TURN CROSSES ANOTHER ONE'S STRAIGHT PIECE.
	*/
	turns.forEach(
		function(turn, n)
		{
			if (turns[index] < 0 && turn < 0 && n < index)
				rank++;

			if (turns[index] > 0 && turn > 0 && n > index)
				rank++;
		}
	);

	const	out = SLOT_OUT + rank * SLOT_STEP;
	var		edge;
	var		leg;

	if (side === "top")
	{
		edge = {x: at, y: item.y - 6};
		leg = {x: at, y: item.y - 6 - out};
	}
	else if (side === "bottom")
	{
		edge = {x: at, y: bottom};
		leg = {x: at, y: bottom + out};
	}
	else if (side === "left")
	{
		edge = {x: item.x - 6, y: at};
		leg = {x: item.x - 6 - out, y: at};
	}
	else
	{
		edge = {x: item.x + item.w + 6, y: at};
		leg = {x: item.x + item.w + 6 + out, y: at};
	}

	/* ITS LAST PIECE RUNS ALONG THE SIDE, FURTHER OUT: ITS BEND MOVES OVER, IT COMES STRAIGHT IN */
	const	before = end_before(link, end);
	const	across = along === "x" ? "y" : "x";
	const	further = (side === "top" || side === "left") ? toward[across] < leg[across] : toward[across] > leg[across];

	if (before && further && Math.abs(before[across] - toward[across]) < 0.5)
	{
		const	moved = {x: toward.x, y: toward.y};

		moved[along] = at;
		return ({points: [edge], shift: moved});
	}

	/* A RIGHT ANGLE ON TO WHERE IT GOES, WHEN THAT IS FURTHER OUT THAN THE PIECE */
	const	beyond = (
		(side === "top" && toward.y < leg.y) ||
		(side === "bottom" && toward.y > leg.y) ||
		(side === "left" && toward.x < leg.x) ||
		(side === "right" && toward.x > leg.x)
	);

	/* A CABLE WITHOUT BENDS GOING OFF SIDEWAYS STAYS A STRAIGHT LINE FROM ITS PIECE */
	const	upright = (link.points || []).length > 0 || Math.abs(toward[along] - at) < Math.abs(toward[across] - leg[across]) * 0.25;

	if (beyond && upright && Math.abs(toward[along] - at) > 0.5)
		return ({points: [edge, leg, along === "x" ? {x: toward.x, y: leg.y} : {x: leg.x, y: toward.y}]});

	return ({points: [edge, leg]});
}

/* THE BEND BEFORE A CABLE END'S LAST ONE (ITS LAST PIECE IS FROM IT), OR null */
function
	end_before(link, end)
{
	const	points = link.points || [];

	if (points.length < 2)
		return (null);

	const	one = end === "from" ? points[1] : points[points.length - 2];

	return ({x: one[0], y: one[1]});
}

/* THE MIDDLE OF A CABLE'S LONGEST PIECE: WHERE ITS NAME STANDS */
function
	route_middle(all)
{
	var		best = {length: -1, x: 0, y: 0, index: 0};

	for (var at = 0; at + 1 < all.length; at++)
	{
		const	length = Math.hypot(all[at + 1].x - all[at].x, all[at + 1].y - all[at].y);

		if (length > best.length)
			best = {length: length, x: (all[at].x + all[at + 1].x) / 2, y: (all[at].y + all[at + 1].y) / 2, index: at};
	}

	return (best);
}

function
	link_node_update(link, group)
{
	const	a = link.from ? item_of(link.from) : null;
	const	b = link.to ? item_of(link.to) : null;
	const	path = (link.from && !a) || (link.to && !b) ? null : link_route(link, a, b);

	if (!path)
	{
		group.style.display = "none";
		return ;
	}

	const	label = group.children[4];

	group.style.display = "";
	group.setAttribute("class", "link group_" + connector_of(link.kind).group + " kind_" + connector_id(link.kind) + (connector_of(link.kind).line ? " line_" + connector_of(link.kind).line : "") + (ed.link === link.id ? " selected" : "") + (ed.lit === link.id ? " lit" : "") + (link_touches_selection(link) ? " linked" : ""));

	/* A CABLE OF A KIND MADE IN THE PROJECT: ITS OWN COLOUR */
	if (connector_of(link.kind).custom)
		group.style.setProperty("--cable", connector_of(link.kind).color);
	else
		group.style.removeProperty("--cable");

	group.children[0].setAttribute("d", path.d);
	group.children[1].setAttribute("d", path.d);
	group.children[2].setAttribute("cx", path.a.x);
	group.children[2].setAttribute("cy", path.a.y);
	group.children[3].setAttribute("cx", path.b.x);
	group.children[3].setAttribute("cy", path.b.y);

	/* THE SMALL DOTS ARE ONLY WHERE A CABLE MEETS AN OBJECT; A PLUG HIDES THEM */
	group.children[2].style.display = a && !connector_of(link.kind).plug ? "" : "none";
	group.children[3].style.display = b && !connector_of(link_connector(link, "to")).plug ? "" : "none";
	const	size = CABLE_SIZES[link.size] || CABLE_SIZES.m;

	group.style.setProperty("--cable_w", size.line);
	plug_place(group.children[5], link_connector(link, "from"), path.all[0], path.all[1], !!a, size.plug);
	plug_place(group.children[6], link_connector(link, "to"), path.all[path.all.length - 1], path.all[path.all.length - 2], !!b, size.plug);

	/* ITS NAME, ON ITS LONGEST PIECE */
	if (link.label)
	{
		const	middle = route_middle(path.all);
		const	width = link.label.length * 6.2 + 14;

		label.style.display = "";
		label.setAttribute("transform", "translate(" + middle.x + " " + middle.y + ")");
		label.children[0].setAttribute("x", -width / 2);
		label.children[0].setAttribute("width", width);
		label.children[1].textContent = link.label;
	}
	else
		label.style.display = "none";
}

/* DOES A CABLE END ON SOMETHING SELECTED (ITS CABLES LIGHT UP, THE OTHERS FADE) */
function
	link_touches_selection(link)
{
	return (ed.selection.length > 0 && (ed.selection.indexOf(link.from) >= 0 || ed.selection.indexOf(link.to) >= 0));
}

/*
** A CABLE END'S PLUG: ITS FACE, UPRIGHT (AS IF IT POINTED AT US), JUST
** OUTSIDE THE OBJECT ALONG THE CABLE; ON A LOOSE END, ON THE TIP ITSELF.
*/
/* A CABLE'S SIZE: ITS PLUGS AND ITS LINE (link.size; NONE IS MEDIUM) */
const	CABLE_SIZES = {s: {plug: 0.5, line: 1.1}, m: {plug: 0.66, line: 1.4}, l: {plug: 0.85, line: 1.8}};
const	PLUG_SCALE = 0.66;
const	PLUG_OUT = 11; /* HOW FAR FROM THE OBJECT'S EDGE ITS MIDDLE STANDS */

function
	plug_place(node, kind, tip, next, on_object, scale)
{
	const	one = CONNECTORS[kind];
	const	plug = scale || PLUG_SCALE;
	const	art = one.plug || connector_sign(kind);
	var		at = {x: tip.x, y: tip.y};

	if (node.dataset.kind !== kind)
	{
		node.innerHTML = art;
		node.dataset.kind = kind;
	}

	if (on_object && next)
	{
		const	length = Math.hypot(next.x - tip.x, next.y - tip.y);
		const	out = Math.min(PLUG_OUT * plug / 0.85, length / 2);

		if (length > 0.01)
			at = {x: tip.x + (next.x - tip.x) / length * out, y: tip.y + (next.y - tip.y) / length * out};
	}

	node.setAttribute("transform", "translate(" + at.x.toFixed(1) + " " + at.y.toFixed(1) + ") scale(" + (one.plug ? plug : plug * 0.8) + ")");
	node.setAttribute("class", "plug_end group_" + one.group);
}

/* A CABLE'S CONNECTOR: THE OTHER END FOLLOWS UNLESS IT WAS AN ADAPTER; PORTS THAT NO LONGER FIT ARE LET GO */
function
	link_kind_set(link, kind)
{
	link.kind = kind;

	["from", "to"].forEach(
		function(end)
		{
			const	item = link[end] ? item_of(link[end]) : null;
			const	port = item && link[end + "_port"] ? port_find(object_of(item.object), link[end + "_port"]) : null;

			if (port && !connector_fits(link_connector(link, end), port.connector))
				link[end + "_port"] = null;
		}
	);
	link_ports_auto(link);
}

/*
** ONE END'S PLUG CHANGED ("from" OR "to"): THE OTHER END KEEPS ITS OWN. THE
** SAME ON BOTH ENDS IS ONE PLUG AGAIN (NO kind_b).
*/
function
	link_end_set(link, end, id)
{
	const	from = end === "from" ? id : link_connector(link, "from");
	const	to = end === "to" ? id : link_connector(link, "to");

	link.kind_b = to !== from ? to : null;
	link_kind_set(link, from);
}

/* DRAWS THE MAP: NEW ITEMS GET NODES, GONE ONES LOSE THEM, ALL ARE UPDATED */
function
	map_draw()
{
	const	map = current_map();
	const	seen = {};
	const	seen_links = {};

	if (!map)
		return ;

	map.items.forEach(
		function(item)
		{
			var		node = ed.nodes[item.id];

			if (!node || node.dataset.kind !== item.kind)
			{
				if (node)
					node.remove();

				node = item_node_make(item);
				node.dataset.kind = item.kind;
				ed.nodes[item.id] = node;
			}

			if (item.kind === "draw" && !item.over)
				layer_draws.appendChild(node);
			else if (item.kind !== "room")
				layer_items.appendChild(node);

			item_node_update(item, node);
			seen[item.id] = true;
		}
	);
	frame_tree(map).paint.forEach(function(frame) { layer_rooms.appendChild(ed.nodes[frame.id]); });
	Object.keys(ed.nodes).forEach(
		function(id)
		{
			if (!seen[id])
			{
				ed.nodes[id].remove();
				delete ed.nodes[id];
			}
		}
	);
	map.links.forEach(
		function(link)
		{
			var		node = ed.link_nodes[link.id];

			if (!node)
			{
				const	label = svg("g", {class: "link_label"});

				node = svg("g", {"data-link": link.id});
				node.appendChild(svg("path", {class: "link_line"}));
				node.appendChild(svg("path", {class: "link_hit", style: "pointer-events: stroke"}));
				node.appendChild(svg("circle", {r: 2.5}));
				node.appendChild(svg("circle", {r: 2.5}));
				label.appendChild(svg("rect", {y: -9, height: 18, rx: 4}));
				label.appendChild(svg("text", {y: 4, "text-anchor": "middle"}));
				node.appendChild(label);
				node.appendChild(svg("g", {class: "plug_end"}));
				node.appendChild(svg("g", {class: "plug_end"}));
				ed.link_nodes[link.id] = node;
				layer_links.appendChild(node);
			}

			link_node_update(link, node);
			seen_links[link.id] = true;
		}
	);

	/* SOMETHING SELECTED WITH CABLES: THE OTHER CABLES STEP BACK */
	layer_links.classList.toggle("focus", map.links.some(link_touches_selection));
	Object.keys(ed.link_nodes).forEach(
		function(id)
		{
			if (!seen_links[id])
			{
				ed.link_nodes[id].remove();
				delete ed.link_nodes[id];
			}
		}
	);
	empty_hint.hidden = map.items.length > 0;

	if (ed.found)
		highlight_apply();

	/* WHAT A NAME IS BEING TYPED FOR MAY HAVE MOVED (SOMEONE ELSE), OR GONE */
	if (PLACE_EDIT.open)
		PLACE_EDIT.open.follow();

	overlay_draw();
}

/*
** WHAT THE SEARCH FOUND, LIT ON THE MAP: FOUND IS {object id: true}, OR
** null FOR NONE. EVERYTHING ELSE DIMS. A PACK LIGHTS UP WHEN SOMETHING
** INSIDE IT WAS FOUND.
*/
function
	map_highlight(found)
{
	ed.found = found;
	highlight_apply();
}

function
	highlight_apply()
{
	const	found = ed.found;
	const	map = current_map();

	function
		lit(object_id)
	{
		return (found[object_id] || object_children(object_id).some(function(child) { return (lit(child.id)); }));
	}

	world_svg.classList.toggle("searching", !!found);

	if (!map)
		return ;

	map.items.forEach(
		function(item)
		{
			const	node = ed.nodes[item.id];

			if (node)
				node.classList.toggle("found", !!found && item.kind === "object" && lit(item.object));
		}
	);
}

/* ONLY THE ITEMS THAT MOVED, AND THE LINKS OF THE MAP (DURING A DRAG) */
function
	map_draw_items(items)
{
	const	map = current_map();

	items.forEach(
		function(item)
		{
			if (ed.nodes[item.id])
				item_node_update(item, ed.nodes[item.id]);
		}
	);
	map.links.forEach(
		function(link)
		{
			if (ed.link_nodes[link.id])
				link_node_update(link, ed.link_nodes[link.id]);
		}
	);
	overlay_draw();
}

/* ************************** THE OVERLAY LAYER ************************* */

/*
** WHAT IS DRAWN OVER THE MAP IN SCREEN PIXELS, SO IT STAYS THE SAME SIZE AT
** ANY ZOOM: THE HOVER OUTLINE, THE SELECTION WITH ITS HANDLES AND SIZE, THE
** BOX SELECT, THE SNAP GUIDES AND THE LINK BEING DRAWN.
*/
function
	screen_box(box)
{
	const	p = to_screen({x: box.x, y: box.y});

	return ({x: p.x, y: p.y, w: box.w * ed.cam.z, h: box.h * ed.cam.z});
}

/*
** THE FOUR CORNER HANDLES OF A SCREEN BOX: [{x, y, hit: "nw" ...}]. THE
** EDGES THEMSELVES RESIZE TOO, AS IN FIGMA (edge_hit), WITHOUT A HANDLE.
*/
function
	handles_of(box)
{
	return ([
		{x: box.x, y: box.y, hit: "nw"},
		{x: box.x + box.w, y: box.y, hit: "ne"},
		{x: box.x + box.w, y: box.y + box.h, hit: "se"},
		{x: box.x, y: box.y + box.h, hit: "sw"}
	]);
}

/* "n", "e", "s" OR "w" WHEN POINT IS ON AN EDGE OF THE SCREEN BOX, ELSE null */
function
	edge_hit(box, point)
{
	const	inside_x = point.x > box.x + HANDLE_PX && point.x < box.x + box.w - HANDLE_PX;
	const	inside_y = point.y > box.y + HANDLE_PX && point.y < box.y + box.h - HANDLE_PX;

	if (inside_x && Math.abs(point.y - box.y) <= EDGE_PX && box.h >= 12)
		return ("n");

	if (inside_x && Math.abs(point.y - box.y - box.h) <= EDGE_PX && box.h >= 12)
		return ("s");

	if (inside_y && Math.abs(point.x - box.x) <= EDGE_PX && box.w >= 12)
		return ("w");

	if (inside_y && Math.abs(point.x - box.x - box.w) <= EDGE_PX && box.w >= 12)
		return ("e");

	return (null);
}

/*
** THE CAMERA MOVED: WHAT IS SELECTED GOES ALONG. THE SAME ZOOM: THE FRAMES DRAWN
** LAST TIME ONLY MOVE WITH IT (overlay_draw PUTS THEM RIGHT AGAIN), ELSE THEY ARE
** DRAWN AGAIN.
*/
function
	overlay_follow()
{
	const	at = ed.overlay_at;

	if (!at || at.z !== ed.cam.z || at.map !== app.map_id || (ed.gesture && ed.gesture.kind !== "pan"))
	{
		overlay_draw();
		return ;
	}

	if (!overlay_svg.firstChild)
		return ;

	ed.overlay_moved = true;
	overlay_svg.style.setProperty("transform", "translate(" + (ed.cam.x - at.x) + "px, " + (ed.cam.y - at.y) + "px)", "important");
}

function
	overlay_draw()
{
	const	gesture = ed.gesture;

	if (overlay_svg.firstChild)
		overlay_svg.innerHTML = "";

	if (ed.overlay_moved)
		overlay_svg.style.removeProperty("transform");

	ed.overlay_moved = false;
	ed.overlay_at = {x: ed.cam.x, y: ed.cam.y, z: ed.cam.z, map: app.map_id};

	if (ed.hover && ed.selection.indexOf(ed.hover) < 0 && !gesture)
	{
		const	item = item_of(ed.hover);

		if (item)
		{
			const	box = screen_box(item_box(item));

			overlay_svg.appendChild(svg("rect", {class: "ov_hover", x: box.x, y: box.y, width: box.w, height: box.h, rx: 4}));
		}
	}

	const	items = selected_items();
	const	editing = ed.shape_edit ? item_of(ed.shape_edit) : null;

	/* A FRAME'S SHAPE BEING EDITED: ITS OUTLINE, A SQUARE AT EACH CORNER, A DOT IN EACH SIDE'S MIDDLE */
	if (editing)
	{
		const	points = frame_points_world(editing).map(to_screen);

		overlay_svg.appendChild(svg("path", {class: "ov_shape", d: "M" + points.map(function(one) { return (one.x + " " + one.y); }).join("L") + "Z"}));
		points.forEach(
			function(one, index)
			{
				const	next = points[(index + 1) % points.length];

				overlay_svg.appendChild(svg("circle", {class: "ov_mid", cx: (one.x + next.x) / 2, cy: (one.y + next.y) / 2, r: 3.5}));
			}
		);
		const	joined = ed.gesture && ed.gesture.kind === "vertex" && ed.gesture.join >= 0;

		points.forEach(
			function(one, index)
			{
				/* THE HELD CORNER IS ON ITS NEIGHBOUR: ONE SQUARE ALREADY, A RING AROUND IT */
				if (joined && index === ed.gesture.index)
				{
					overlay_svg.appendChild(svg("circle", {class: "ov_join", cx: one.x, cy: one.y, r: 10}));
					return ;
				}

				overlay_svg.appendChild(svg("rect", {class: "ov_vertex" + (ed.shape_picked.indexOf(index) >= 0 ? " active" : ""), x: one.x - 4.5, y: one.y - 4.5, width: 9, height: 9, rx: 2}));
			}
		);
	}

	/* ONE LINE: ITS OUTLINE IS THE LINE, ITS HANDLES ITS TWO ENDS, ITS LABEL ITS LENGTH */
	if (items.length === 1 && is_line(items[0]) && !editing)
	{
		const	line = items[0];
		const	a = to_screen({x: line.points[0][0], y: line.points[0][1]});
		const	b = to_screen({x: line.points[1][0], y: line.points[1][1]});
		const	length = Math.round(Math.hypot(line.points[1][0] - line.points[0][0], line.points[1][1] - line.points[0][1]));
		const	text = String(length);
		const	group = svg("g", {class: "ov_size"});
		const	width = text.length * 6.6 + 12;
		const	low = a.y > b.y ? a : b;

		overlay_svg.appendChild(svg("line", {class: "ov_select", x1: a.x, y1: a.y, x2: b.x, y2: b.y}));

		if (!line.locked)
			[a, b].forEach(function(one) { overlay_svg.appendChild(svg("rect", {class: "ov_handle", x: one.x - HANDLE_PX / 2, y: one.y - HANDLE_PX / 2, width: HANDLE_PX, height: HANDLE_PX, rx: HANDLE_PX / 2})); });

		group.appendChild(svg("rect", {x: (a.x + b.x) / 2 - width / 2, y: low.y + 10, width: width, height: 18, rx: 4}));

		const	label = svg("text", {x: (a.x + b.x) / 2, y: low.y + 23, "text-anchor": "middle"});

		label.textContent = text;
		group.appendChild(label);
		overlay_svg.appendChild(group);
	}
	else if (items.length && !editing && !(items.length === 1 && items[0].kind === "text" && ed.renaming === items[0].id))
	{
		const	frame = selection_frame(items);
		const	box = frame.box;
		const	single = items.length === 1 && items[0].kind !== "text" && !items[0].locked;
		const	corners = handles_of(box).map(function(one) { return (Object.assign(rot_point(one, frame.center, frame.angle), {hit: one.hit})); });

		if (frame.angle)
			overlay_svg.appendChild(svg("path", {class: "ov_select", d: "M" + corners.map(function(one) { return (one.x + " " + one.y); }).join("L") + "Z"}));
		else
			overlay_svg.appendChild(svg("rect", {class: "ov_select", x: box.x, y: box.y, width: box.w, height: box.h}));

		if (items.length > 1)
		{
			items.forEach(
				function(item)
				{
					const	one = screen_box(item_box(item));

					overlay_svg.appendChild(svg("rect", {class: "ov_select", x: one.x, y: one.y, width: one.w, height: one.h, "stroke-opacity": 0.45}));
				}
			);
		}

		if (single && (!gesture || gesture.kind === "resize" || gesture.kind === "rotate" || gesture.kind === "radius"))
		{
			corners.forEach(
				function(handle)
				{
					overlay_svg.appendChild(svg("rect", {
						class: "ov_handle",
						x: handle.x - HANDLE_PX / 2,
						y: handle.y - HANDLE_PX / 2,
						width: HANDLE_PX,
						height: HANDLE_PX,
						rx: 1.5,
						transform: frame.angle ? "rotate(" + frame.angle + " " + handle.x + " " + handle.y + ")" : null
					}));
				}
			);

			/* A PLAIN FRAME'S CORNER RADIUS: A SMALL DOT IN FROM EACH CORNER */
			if (!gesture || gesture.kind === "radius")
				radius_handles(items[0], frame).forEach(function(one) { overlay_svg.appendChild(svg("circle", {class: "ov_radius", cx: one.x, cy: one.y, r: 4})); });
		}

		if (!gesture || gesture.kind === "resize" || gesture.kind === "move" || gesture.kind === "rotate" || gesture.kind === "radius")
		{
			const	whole = bounds_of(items.map(item_box));
			const	edge = screen_box(whole);
			var		text = Math.round(items.length === 1 ? items[0].w : whole.w) + " × " + Math.round(items.length === 1 ? items[0].h : whole.h);

			if (gesture && gesture.kind === "rotate")
				text = Math.round((items[0].rotate || 0) * 10) / 10 + "°";
			else if (gesture && gesture.kind === "radius")
				text = t(1313) + " " + Math.round(items[0].radius || 0);

			box.y = edge.y;
			box.h = edge.h;
			const	group = svg("g", {class: "ov_size"});
			const	width = text.length * 6.6 + 12;

			group.appendChild(svg("rect", {x: box.x + box.w / 2 - width / 2, y: box.y + box.h + 8, width: width, height: 18, rx: 4}));

			const	label = svg("text", {x: box.x + box.w / 2, y: box.y + box.h + 21, "text-anchor": "middle"});

			label.textContent = text;
			group.appendChild(label);
			overlay_svg.appendChild(group);
		}
	}

	if (gesture && (gesture.kind === "marquee" || gesture.kind === "corners"))
	{
		const	x = Math.min(gesture.start.x, gesture.now.x);
		const	y = Math.min(gesture.start.y, gesture.now.y);

		overlay_svg.appendChild(svg("rect", {
			class: "ov_marquee",
			x: x,
			y: y,
			width: Math.abs(gesture.now.x - gesture.start.x),
			height: Math.abs(gesture.now.y - gesture.start.y)
		}));
	}

	if (gesture && gesture.kind === "draw_room")
	{
		const	a = to_screen(gesture.start_world);
		const	b = to_screen(gesture.now_world);

		overlay_svg.appendChild(svg("rect", {
			class: "ov_select",
			x: Math.min(a.x, b.x),
			y: Math.min(a.y, b.y),
			width: Math.abs(b.x - a.x),
			height: Math.abs(b.y - a.y)
		}));

		/* ITS SIZE WHILE IT IS DRAWN */
		const	label = svg("text", {class: "ov_size_text", x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) + 21, "text-anchor": "middle"});
		const	group = svg("g", {class: "ov_size"});
		const	text = Math.round(Math.abs(gesture.now_world.x - gesture.start_world.x)) + " × " + Math.round(Math.abs(gesture.now_world.y - gesture.start_world.y));
		const	width = text.length * 6.6 + 12;

		group.appendChild(svg("rect", {x: (a.x + b.x) / 2 - width / 2, y: Math.max(a.y, b.y) + 8, width: width, height: 18, rx: 4}));
		label.textContent = text;
		group.appendChild(label);
		overlay_svg.appendChild(group);
	}

	/* A LINE OR A PENCIL STROKE BEING DRAWN */
	if (gesture && (gesture.kind === "draw_line" || gesture.kind === "pencil"))
	{
		const	points = gesture.kind === "draw_line" ? [gesture.a, gesture.b] : gesture.points.map(function(one) { return ({x: one[0], y: one[1]}); });
		const	screen = points.map(function(one) { const at = to_screen(one); return ([Math.round(at.x * 10) / 10, Math.round(at.y * 10) / 10]); });

		overlay_svg.appendChild(svg("path", {
			class: "ov_draw",
			d: draw_path(screen),
			"stroke-width": Math.max(1, (gesture.width || 2.5) * ed.cam.z)
		}));
	}

	/* A CABLE BEING DRAWN: FROM ITS OBJECT, THROUGH ITS BEND POINTS, TO THE MOUSE */
	if (ed.drawing)
	{
		const	drawing = ed.drawing;
		const	start = drawing_start(drawing);

		if (start)
		{
			const	next = link_next_points(drawing, drawing.now, drawing.keys);
			const	all = (drawing.from ? [start] : []).concat(drawing.points, next);

			overlay_svg.appendChild(svg("path", {class: "ov_link", d: "M" + all.map(function(one) { const at = to_screen(one); return (at.x + " " + at.y); }).join("L")}));

			if (drawing.target)
			{
				const	box = screen_box(item_box(item_of(drawing.target)));

				overlay_svg.appendChild(svg("rect", {class: "ov_target", x: box.x, y: box.y, width: box.w, height: box.h, rx: 6}));
			}
		}
	}

	/*
	** NO DOTS ON THE BENDS: ONLY THE ONE UNDER THE MOUSE SHOWS, TO DRAG IT,
	** TO GO ON FROM A LOOSE END, OR TO START ANOTHER CABLE FROM IT.
	*/
	if (ed.point && (!gesture || gesture.kind === "pivot"))
	{
		const	at = to_screen(ed.point);

		overlay_svg.appendChild(svg("circle", {class: "ov_pivot" + (ed.point.tip ? " tip" : ""), cx: at.x, cy: at.y, r: 5}));
	}

	/* THE POINT A LINE'S END SNAPPED ONTO */
	const	mark = gesture && (gesture.kind === "draw_line" || gesture.kind === "line_end") ? gesture.mark : (!gesture && ed.tool === "line" ? ed.line_mark : null);

	if (mark)
	{
		const	at = to_screen(mark);

		overlay_svg.appendChild(svg("circle", {class: "ov_snap", cx: at.x, cy: at.y, r: 4.5}));
	}

	if (gesture && gesture.guides)
	{
		gesture.guides.forEach(
			function(guide)
			{
				const	a = to_screen(guide.a);
				const	b = to_screen(guide.b);

				overlay_svg.appendChild(svg("line", {class: "ov_guide", x1: a.x, y1: a.y, x2: b.x, y2: b.y}));
				overlay_svg.appendChild(svg("circle", {class: "ov_guide_dot", cx: a.x, cy: a.y, r: 2}));
				overlay_svg.appendChild(svg("circle", {class: "ov_guide_dot", cx: b.x, cy: b.y, r: 2}));
			}
		);
	}
}

/*
** THE BOX AN ITEM TAKES WITH ITS NAME UNDER IT (WHAT THE OUTLINE SHOWS). A
** TURNED FRAME TAKES THE BOX AROUND ITS TURNED CORNERS.
*/
function
	item_box(item)
{
	if (item.kind === "room" && item.rotate)
	{
		const	points = frame_points_world(item);
		const	xs = points.map(function(one) { return (one.x); });
		const	ys = points.map(function(one) { return (one.y); });
		const	x = Math.min.apply(null, xs);
		const	y = Math.min.apply(null, ys);

		return ({x: x, y: y, w: Math.max.apply(null, xs) - x, h: Math.max.apply(null, ys) - y});
	}

	return (item_box_raw(item));
}

/* THE SAME, NOT TURNED */
function
	item_box_raw(item)
{
	if (item.kind === "object")
		return ({x: item.x - 6, y: item.y - 6, w: item.w + 12, h: item.h + 12});

	return ({x: item.x, y: item.y, w: item.w, h: item.h});
}

/* ******************************* FRAMES ******************************* */

/* A POINT TURNED BY deg DEGREES AROUND c */
function
	rot_point(point, c, deg)
{
	const	a = (deg || 0) * Math.PI / 180;
	const	cos = Math.cos(a);
	const	sin = Math.sin(a);

	return ({x: c.x + (point.x - c.x) * cos - (point.y - c.y) * sin, y: c.y + (point.x - c.x) * sin + (point.y - c.y) * cos});
}

/* A FRAME'S CORNERS, 0 TO 1 IN ITS BOX: ITS OWN SHAPE, OR ITS BOX'S FOUR */
function
	frame_shape(item)
{
	if (Array.isArray(item.shape) && item.shape.length >= 3)
		return (item.shape);

	return ([[0, 0], [1, 0], [1, 1], [0, 1]]);
}

/* A FRAME'S CORNERS ON THE MAP: ITS SHAPE IN ITS BOX, TURNED AROUND ITS MIDDLE */
function
	frame_points_world(item)
{
	const	c = {x: item.x + item.w / 2, y: item.y + item.h / 2};

	return (frame_shape(item).map(function(one) { return (rot_point({x: item.x + one[0] * item.w, y: item.y + one[1] * item.h}, c, item.rotate)); }));
}

/*
** A FRAME TAKES THESE CORNERS (ON THE MAP): ITS BOX BECOMES THE BOX AROUND
** THEM, ALONG ITS OWN TURN; ITS SHAPE IS KEPT 0 TO 1 IN THAT BOX, SO A
** RESIZE STRETCHES IT. FOUR CORNERS OF A PLAIN BOX: NO SHAPE.
*/
function
	frame_set_world_points(item, points)
{
	const	turn = item.rotate || 0;
	const	local = points.map(function(one) { return (rot_point(one, {x: 0, y: 0}, -turn)); });
	const	xs = local.map(function(one) { return (one.x); });
	const	ys = local.map(function(one) { return (one.y); });
	const	min_x = Math.min.apply(null, xs);
	const	min_y = Math.min.apply(null, ys);
	const	w = Math.max(16, Math.max.apply(null, xs) - min_x);
	const	h = Math.max(16, Math.max.apply(null, ys) - min_y);
	const	middle = rot_point({x: min_x + w / 2, y: min_y + h / 2}, {x: 0, y: 0}, turn);
	const	shape = local.map(function(one) { return ([Math.round((one.x - min_x) / w * 10000) / 10000, Math.round((one.y - min_y) / h * 10000) / 10000]); });

	item.x = Math.round((middle.x - w / 2) * 10) / 10;
	item.y = Math.round((middle.y - h / 2) * 10) / 10;
	item.w = Math.round(w * 10) / 10;
	item.h = Math.round(h * 10) / 10;

	if (JSON.stringify(shape) === "[[0,0],[1,0],[1,1],[0,1]]")
		delete item.shape;
	else
		item.shape = shape;
}

/* HOW FAR A POINT IS FROM A SIDE (FROM a TO b) */
function
	side_distance(point, a, b)
{
	const	x = b.x - a.x;
	const	y = b.y - a.y;
	const	length = x * x + y * y;
	const	at = length ? Math.max(0, Math.min(1, ((point.x - a.x) * x + (point.y - a.y) * y) / length)) : 0;

	return (Math.hypot(point.x - a.x - x * at, point.y - a.y - y * at));
}

/* PICKED CORNERS MOVED by THAT MUCH: by IS CHANGED SO THAT THE ONE NEAREST TO SOMETHING IS ON IT */
function
	corners_snap(gesture, by)
{
	const	own = gesture.points.filter(function(one, index) { return (ed.shape_picked.indexOf(index) < 0); });

	["x", "y"].forEach(
		function(axis)
		{
			const	other = axis === "x" ? "y" : "x";
			var		best = null;

			ed.shape_picked.forEach(
				function(index)
				{
					const	one = gesture.points[index];

					if (!one)
						return ;

					const	found = axis_snap(one[axis] + by[axis], axis, [gesture.item.id], one[other] + by[other], own);
					const	far = Math.abs(found.v - one[axis] - by[axis]);

					if (found.guide && (!best || far < best.far))
						best = {far: far, by: found.v - one[axis], guide: found.guide};
				}
			);

			if (best)
			{
				by[axis] = best.by;
				gesture.guides.push(best.guide);
			}
		}
	);
}

/*
** THE NEIGHBOUR A HELD CORNER IS OVER, TO BECOME ONE WITH IT: ITS INDEX, OR -1. A CORNER THAT
** STARTED CLOSE TO IT HAS TO COME CLOSER, OR GO AWAY FIRST: A CLICK IS NOT A JOIN.
*/
function
	corner_join(gesture, world)
{
	const	n = gesture.points.length;
	const	at = to_screen(world);
	const	was = to_screen(gesture.points[gesture.index]);
	const	near = [(gesture.index + n - 1) % n, (gesture.index + 1) % n].map(
		function(index)
		{
			const	one = to_screen(gesture.points[index]);
			const	far = Math.hypot(one.x - at.x, one.y - at.y);
			const	first = Math.hypot(one.x - was.x, one.y - was.y);

			if (far > JOIN_PX)
				gesture.left[index] = true;

			return ({index: index, far: far, reach: first > JOIN_PX || gesture.left[index] ? JOIN_PX : first * .6});
		}
	).filter(function(one) { return (one.far <= one.reach); }).sort(function(a, b) { return (a.far - b.far); });

	return (n > 3 && near.length ? near[0].index : -1);
}

/*
** A FRAME'S OUTLINE IN ITS OWN BOX, ITS CORNERS ROUNDED BY item.radius: EACH
** CORNER AN ARC THAT TOUCHES BOTH ITS SIDES (NEVER MORE THAN HALF A SIDE).
*/
function
	frame_path(item)
{
	const	points = frame_shape(item).map(function(one) { return ({x: one[0] * item.w, y: one[1] * item.h}); });
	const	radius = Math.max(0, item.radius || 0);
	const	n = points.length;
	const	r = function(v) { return (Math.round(v * 100) / 100); };
	var		d = "";

	if (!radius)
		return ("M" + points.map(function(one) { return (r(one.x) + " " + r(one.y)); }).join("L") + "Z");

	for (var at = 0; at < n; at++)
	{
		const	p = points[at];
		const	a = points[(at + n - 1) % n];
		const	b = points[(at + 1) % n];
		const	la = Math.hypot(a.x - p.x, a.y - p.y) || 1;
		const	lb = Math.hypot(b.x - p.x, b.y - p.y) || 1;
		const	ua = {x: (a.x - p.x) / la, y: (a.y - p.y) / la};
		const	ub = {x: (b.x - p.x) / lb, y: (b.y - p.y) / lb};
		const	angle = Math.acos(Math.max(-1, Math.min(1, ua.x * ub.x + ua.y * ub.y)));
		const	tan = Math.tan(angle / 2);
		const	cut = Math.min(tan > 1e-6 ? radius / tan : 0, la / 2, lb / 2);
		const	round = cut * tan;
		const	sweep = ua.x * ub.y - ua.y * ub.x < 0 ? 1 : 0;
		const	from = {x: p.x + ua.x * cut, y: p.y + ua.y * cut};
		const	to = {x: p.x + ub.x * cut, y: p.y + ub.y * cut};

		d += (at ? "L" : "M") + r(from.x) + " " + r(from.y);
		d += round > 0.01 ? "A" + r(round) + " " + r(round) + " 0 0 " + sweep + " " + r(to.x) + " " + r(to.y) : "L" + r(to.x) + " " + r(to.y);
	}

	return (d + "Z");
}

/*
** THE SELECTION'S FRAME ON THE SCREEN: ITS BOX AS IF NOT TURNED, ITS TURN
** AND ITS MIDDLE (ONE TURNED FRAME TURNS ITS SELECTION; ANYTHING ELSE: 0).
*/
function
	selection_frame(items)
{
	const	one = items.length === 1 ? items[0] : null;
	const	angle = one && one.kind === "room" ? (one.rotate || 0) : 0;
	const	box = screen_box(angle ? item_box_raw(one) : bounds_of(items.map(item_box)));

	return ({box: box, angle: angle, center: {x: box.x + box.w / 2, y: box.y + box.h / 2}});
}

/* THE SCREEN PLACES OF A CORNER RADIUS HANDLE OF A PLAIN FRAME: [{x, y, corner, sx, sy}] */
function
	radius_handles(item, frame)
{
	const	box = frame.box;
	const	inset = Math.max(RADIUS_MIN_PX, (item.radius || 0) * ed.cam.z);

	if (item.kind !== "room" || item.shape || box.w < 70 || box.h < 70)
		return ([]);

	return (
		[["nw", 1, 1], ["ne", -1, 1], ["se", -1, -1], ["sw", 1, -1]].map(
			function(one)
			{
				const	corner = {x: one[1] > 0 ? box.x : box.x + box.w, y: one[2] > 0 ? box.y : box.y + box.h};
				const	at = rot_point({x: corner.x + one[1] * Math.min(inset, box.w / 2), y: corner.y + one[2] * Math.min(inset, box.h / 2)}, frame.center, frame.angle);

				return ({x: at.x, y: at.y, corner: one[0], sx: one[1], sy: one[2]});
			}
		)
	);
}

/*
** WHERE ONE VALUE SNAPS ON AN AXIS ("x" OR "y"): THE NEAREST EDGE OR MIDDLE
** OF ANOTHER ITEM, WITHIN SNAP_PX ON THE SCREEN. A TURNED OR SHAPED FRAME HAS ITS
** CORNERS TOO. own: MORE POINTS TO SNAP TO. {v, guide} (guide: null).
*/
function
	axis_snap(value, axis, skip_ids, along, own)
{
	const	reach = SNAP_PX / ed.cam.z;
	var		best = null;

	function
		offer(target, box)
	{
		const	distance = Math.abs(target - value);

		if (distance <= reach && (!best || distance < best.distance))
			best = {distance: distance, v: target, other: box};
	}

	function
		offer_point(point)
	{
		offer(axis === "x" ? point.x : point.y, {x: point.x, y: point.y, w: 0, h: 0});
	}

	current_map().items.forEach(
		function(other)
		{
			if (skip_ids.indexOf(other.id) >= 0)
				return ;

			const	box = item_box(other);
			const	start = axis === "x" ? box.x : box.y;
			const	size = axis === "x" ? box.w : box.h;

			[start, start + size / 2, start + size].forEach(function(target) { offer(target, box); });

			if (other.kind === "room" && (other.rotate || other.shape))
				frame_points_world(other).forEach(offer_point);
		}
	);
	(own || []).forEach(offer_point);

	if (!best)
		return ({v: value, guide: null});

	/* THE GUIDE RUNS FROM THE OTHER ITEM TO WHERE THE SNAP IS */
	const	o = best.other;
	const	guide = axis === "x"
		? {a: {x: best.v, y: Math.min(o.y, along)}, b: {x: best.v, y: Math.max(o.y + o.h, along)}}
		: {a: {x: Math.min(o.x, along), y: best.v}, b: {x: Math.max(o.x + o.w, along), y: best.v}};

	return ({v: best.v, guide: guide});
}

/* A POINT SNAPPED ON BOTH AXES (A FRAME BEING DRAWN): {x, y, guides} */
function
	point_axis_snap(world, skip_ids)
{
	const	sx = axis_snap(world.x, "x", skip_ids, world.y);
	const	sy = axis_snap(world.y, "y", skip_ids, world.x);

	return ({x: Math.round(sx.v), y: Math.round(sy.v), guides: [sx.guide, sy.guide].filter(Boolean)});
}

/* 1 = A STRAIGHT LINE (TWO POINTS): IT HAS TWO ENDS TO DRAG, NOT A BOX */
function
	is_line(item)
{
	return (!!item && item.kind === "draw" && item.points.length === 2);
}

/* 1 = THE POINT IS INSIDE THE POLYGON (EVEN-ODD) */
function
	point_in_polygon(point, polygon)
{
	var		inside = false;

	for (var i = 0, j = polygon.length - 1; i < polygon.length; j = i++)
	{
		const	a = polygon[i];
		const	b = polygon[j];

		if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x)
			inside = !inside;
	}

	return (inside);
}

/*
** 1 = THE FRAME HOLDS THE BOX: A PLAIN FRAME, WHEN THE BOX IS ALL INSIDE
** IT (HALF A PIXEL OVER DOES NOT COUNT); A TURNED OR SHAPED ONE, WHEN THE
** BOX'S MIDDLE IS INSIDE ITS OUTLINE.
*/
function
	frame_holds(frame, box)
{
	if (!frame.rotate && !frame.shape)
		return (box.x >= frame.x - 0.5 && box.y >= frame.y - 0.5 && box.x + box.w <= frame.x + frame.w + 0.5 && box.y + box.h <= frame.y + frame.h + 0.5);

	return (point_in_polygon({x: box.x + box.w / 2, y: box.y + box.h / 2}, frame_points_world(frame)));
}

/*
** THE FRAMES OF A MAP, ONE IN THE OTHER (A FLOOR, ITS ROOMS, THE DESKS IN THEM), AS THEY
** STAND ON IT: A FRAME IS IN THE SMALLEST ONE AROUND IT. OF TWO OF THE SAME SIZE THE ONE
** IN FRONT IS IN THE OTHER.
**
** {inside: {ID: ITS FRAME'S ID, OR null}, kids: {ID, OR "" FOR THE MAP: ITS FRAMES}, paint}.
** kids AND paint START WITH THE BOTTOM ONE; IN paint A FRAME IS BEFORE WHAT IS IN IT, SO A
** FLOOR IS NEVER OVER ITS ROOMS.
*/
function
	frame_tree(map)
{
	const	frames = map.items.filter(function(item) { return (item.kind === "room"); });
	const	size = function(frame) { return (frame.w * frame.h); };
	const	tree = {inside: {}, kids: {"": []}, paint: []};

	function
		walk(id)
	{
		(tree.kids[id] || []).forEach(
			function(frame)
			{
				tree.paint.push(frame);
				walk(frame.id);
			}
		);
	}

	frames.forEach(
		function(frame, at)
		{
			var		best = null;

			frames.forEach(
				function(other, index)
				{
					if (other === frame || size(other) < size(frame) || (size(other) === size(frame) && index > at) || !frame_holds(other, frame))
						return ;

					if (!best || size(other) <= size(best))
						best = other;
				}
			);
			tree.inside[frame.id] = best ? best.id : null;

			const	home = best ? best.id : "";

			(tree.kids[home] = tree.kids[home] || []).push(frame);
		}
	);
	walk("");
	return (tree);
}

/* THE SMALLEST FRAME AROUND SOMETHING ON THE MAP (NOT A FRAME: frame_tree), OR null. skip: IDS OF FRAMES THAT DO NOT COUNT */
function
	layer_holder(map, box, skip)
{
	var		best = null;

	map.items.forEach(
		function(item)
		{
			if (item.kind !== "room" || (skip && skip.indexOf(item.id) >= 0) || (best && item.w * item.h > best.w * best.h) || !frame_holds(item, box))
				return ;

			best = item;
		}
	);
	return (best);
}

/* WHAT A FRAME CARRIES: THE ITEMS IN IT (NOT LOCKED ONES' OWN CHOICE: THEY GO TOO) AND THE CABLE BENDS IN IT */
function
	frame_contents(frames, skip)
{
	const	map = current_map();
	const	items = [];
	const	pivots = [];

	map.items.forEach(
		function(other)
		{
			if (skip.indexOf(other) < 0 && frames.some(function(frame) { return (frame !== other && frame_holds(frame, {x: other.x, y: other.y, w: other.w, h: other.h})); }))
				items.push(other);
		}
	);
	map.links.forEach(
		function(link)
		{
			(link.points || []).forEach(
				function(one, index)
				{
					if (frames.some(function(frame) { return (frame_holds(frame, {x: one[0], y: one[1], w: 0, h: 0})); }))
						pivots.push({link: link, index: index, x: one[0], y: one[1]});
				}
			);
		}
	);

	/* A COPY THAT STILL LIES OVER WHAT IT WAS MADE FROM TAKES ONLY WHAT WAS COPIED WITH IT */
	if (ed.fresh && frames.length && frames.every(function(frame) { return (ed.fresh.indexOf(frame.id) >= 0); }))
		return ({items: items.filter(function(item) { return (ed.fresh.indexOf(item.id) >= 0); }), pivots: pivots.filter(function(one) { return (ed.fresh.indexOf(one.link.id) >= 0); })});

	return ({items: items, pivots: pivots});
}

/* THESE, AND ALL THAT STANDS IN THE FRAMES AMONG THEM, IN THE MAP'S ORDER */
function
	with_contents(items)
{
	const	held = frame_contents(items.filter(function(item) { return (item.kind === "room"); }), items).items;

	return (current_map().items.filter(function(item) { return (items.indexOf(item) >= 0 || held.indexOf(item) >= 0); }));
}

/* LOCKS WHAT IS SELECTED (OR UNLOCKS IT, WHEN IT ALL IS): IT CAN NO LONGER BE PICKED ON THE MAP, MOVED OR DELETED */
function
	lock_selection()
{
	const	items = selected_items();
	const	lock = items.some(function(item) { return (!item.locked); });

	if (!items.length || app.readonly)
		return ;

	change(
		function()
		{
			items.forEach(
				function(item)
				{
					if (lock)
						item.locked = true;
					else
						delete item.locked;
				}
			);
		}
	);
	toast(t(lock ? 1311 : 1312, items.length), "good");
}

/* THE PICKED CORNER OF A FRAME'S SHAPE GOES (A SHAPE KEEPS 3 AT LEAST) */
function
	shape_point_delete()
{
	const	item = ed.shape_edit ? item_of(ed.shape_edit) : null;
	const	points = item ? frame_points_world(item) : [];
	const	left = points.filter(function(one, index) { return (ed.shape_picked.indexOf(index) < 0); });

	if (!item || left.length === points.length || left.length < 3)
		return ;

	change(function() { frame_set_world_points(item, left); });
	ed.shape_picked = [];
	overlay_draw();
}

/* THE ARROW KEYS MOVE THE PICKED CORNERS. false: NONE IS PICKED, THE FRAME MOVES */
function
	shape_points_nudge(dx, dy)
{
	const	item = ed.shape_edit ? item_of(ed.shape_edit) : null;

	if (!item || !ed.shape_picked.length)
		return (false);

	change(
		function()
		{
			frame_set_world_points(
				item,
				frame_points_world(item).map(
					function(one, index)
					{
						return (ed.shape_picked.indexOf(index) < 0 ? one : {x: one.x + dx, y: one.y + dy});
					}
				)
			);
		}
	);
	return (true);
}

/* LEAVES OR ENTERS A FRAME'S SHAPE EDITING (ITS CORNERS, LIKE A FIGMA VECTOR) */
function
	shape_edit(item)
{
	ed.shape_edit = item && item.kind === "room" && !item.locked && !app.readonly ? item.id : null;
	ed.shape_picked = [];
	overlay_draw();
}

/* ****************************** SELECTION ***************************** */

function
	select(ids, add)
{
	if (add)
	{
		group_expand(ids).forEach(
			function(id)
			{
				const	at = ed.selection.indexOf(id);

				if (at >= 0)
					ed.selection.splice(at, 1);
				else
					ed.selection.push(id);
			}
		);
	}
	else
		ed.selection = group_expand(ids);

	ed.link = null;
	selection_changed();
}

/*
** A GROUP (CTRL + G ON LINES, STROKES, TEXTS, FRAMES): ITS ITEMS SHARE A
** "group" ID, SO PICKING ONE PICKS THEM ALL, AND THEY MOVE AS ONE.
*/
function
	group_expand(ids)
{
	const	map = current_map();
	const	out = ids.slice();

	if (!map)
		return (out);

	ids.forEach(
		function(id)
		{
			const	item = item_of(id);

			if (!item || !item.group)
				return ;

			map.items.forEach(
				function(other)
				{
					if (other.group === item.group && out.indexOf(other.id) < 0)
						out.push(other.id);
				}
			);
		}
	);
	return (out);
}

/* A COPY OF A GROUPED ITEM GOES INTO A NEW GROUP OF ITS OWN (WITH THE OTHER COPIES) */
function
	group_copy(copy, groups)
{
	if (!copy.group)
		return ;

	if (!groups[copy.group])
		groups[copy.group] = uid();

	copy.group = groups[copy.group];
}

/* PICKS ITEMS EXACTLY AS GIVEN, NOT THEIR WHOLE GROUPS (THE LAYERS LIST) */
function
	select_exact(ids, add)
{
	if (!add)
		ed.selection = ids.slice();
	else
	{
		ids.forEach(
			function(id)
			{
				const	at = ed.selection.indexOf(id);

				if (at >= 0)
					ed.selection.splice(at, 1);
				else
					ed.selection.push(id);
			}
		);
	}

	ed.link = null;
	selection_changed();
}

/* PICKS ONE ITEM ALONE, EVEN INSIDE A GROUP (A DOUBLE CLICK ON IT) */
function
	select_one(id)
{
	ed.selection = [id];
	ed.link = null;
	selection_changed();
}

function
	select_link(id)
{
	ed.selection = [];
	ed.link = id;
	selection_changed();
}

function
	selection_changed()
{
	if (ed.shape_edit && ed.selection.indexOf(ed.shape_edit) < 0)
		ed.shape_edit = null;

	/* SOMETHING ELSE IS PICKED: THE COPY IS LIKE ANY OTHER FRAME NOW */
	if (ed.fresh && !(ed.selection.length && ed.selection.every(function(id) { return (ed.fresh.indexOf(id) >= 0); })))
		ed.fresh = null;

	map_draw();
	layers_draw();
	inspector_draw();

	/* THE OTHERS SEE WHAT WE PICKED */
	session_cursor_send();
}

/* AFTER UNDO, A MAP CHANGE OR A DELETE: ONLY WHAT STILL EXISTS */
function
	editor_selection_clean()
{
	ed.selection = ed.selection.filter(function(id) { return (item_of(id)); });

	if (ed.link && !link_of(ed.link))
		ed.link = null;
}

/* ******************************* TOOLS ******************************** */

const	TOOLS_DRAW = ["room", "line", "pencil", "text"];

/* THE LINE AND THE PENCIL HAVE A PENCIL, THE OTHERS WHAT style.css SAYS (.tool_...) */
function
	tool_cursor()
{
	return (ed.tool === "line" || ed.tool === "pencil" ? cursor_css("pencil", null, "crosshair") : "");
}

function
	tool_set(name)
{
	ed.tool = name;
	CURSOR.calm = name === "line" || name === "pencil";

	link_light(null);

	if (name === "pencil" && (ed.hover || ed.point))
	{
		ed.hover = null;
		ed.point = null;
		overlay_draw();
	}

	if (name !== "link")
		ed.drawing = null;

	document.querySelectorAll(".tool[data-tool]").forEach(
		function(node)
		{
			DOM.CLASS[node.dataset.tool === name ? "ADD" : "REMOVE"](node, "active");
		}
	);
	viewport.className = "viewport tool_" + name;
	viewport.style.cursor = tool_cursor();

	/* THE CABLE TOOL SHOWS WHAT THE NEXT CABLE WILL BE, ON THE RIGHT */
	if (app.doc && (name === "link") !== !!ed.tool_panel)
	{
		ed.tool_panel = name === "link";

		if (name === "link")
		{
			ed.selection = [];
			ed.link = null;
		}

		selection_changed();
	}
}

/* ****************************** CHANGES ******************************* */

/* PUTS A NEW OBJECT OF A TYPE ON THE MAP, ITS CENTRE AT A WORLD POINT */
function
	place_new_object(type_id, point)
{
	const	type = type_of(type_id);
	var		item = null;

	change(
		function()
		{
			const	object = object_new(type_id, null);

			item = {
				id: uid(),
				kind: "object",
				object: object.id,
				x: Math.round(point.x - type.meta.size[0] / 2),
				y: Math.round(point.y - type.meta.size[1] / 2),
				w: type.meta.size[0],
				h: type.meta.size[1]
			};
			current_map().items.push(item);
		}
	);

	if (item)
		select([item.id], false);

	return (item);
}

/* PUTS AN OBJECT THAT IS ALREADY IN THE PROJECT ON THIS MAP */
function
	place_object(object_id, point)
{
	const	object = object_of(object_id);
	const	type = type_of(object.type);
	var		item = null;

	change(
		function()
		{
			item = {
				id: uid(),
				kind: "object",
				object: object_id,
				x: Math.round(point.x - type.meta.size[0] / 2),
				y: Math.round(point.y - type.meta.size[1] / 2),
				w: type.meta.size[0],
				h: type.meta.size[1]
			};
			current_map().items.push(item);
		}
	);
	select([item.id], false);
}

/*
** GROUPS THE OBJECTS SELECTED ON THE MAP: A NEW GROUP OBJECT WHERE THEY
** STOOD, THEY GO INSIDE IT (OFF THE MAP), AND THEIR CONNECTIONS NOW END AT
** THE GROUP. EACH ONE KEEPS WHERE IT STOOD, FOR UNGROUPING.
*/
function
	group_selection()
{
	const	all = selected_items();
	const	items = all.filter(function(item) { return (item.kind === "object"); });

	/* NOT ONLY OBJECTS (LINES, STROKES, TEXTS, FRAMES): THEY BECOME ONE GROUP */
	if (all.length >= 2 && items.length < all.length)
	{
		group_items(all);
		return ;
	}

	const	map = current_map();
	var		made = null;

	if (app.readonly || items.length < 2 || !app.types.group)
		return ;

	const	box = bounds_of(items);
	const	size = app.types.group.meta.size;
	const	middle = {x: box.x + box.w / 2, y: box.y + box.h / 2};

	change(
		function()
		{
			const	group = object_new("group", null);
			const	gone = items.map(function(item) { return (item.id); });

			made = {
				id: uid(),
				kind: "object",
				object: group.id,
				x: Math.round(middle.x - size[0] / 2),
				y: Math.round(middle.y - size[1] / 2),
				w: size[0],
				h: size[1]
			};
			items.forEach(
				function(item)
				{
					const	object = object_of(item.object);

					object.parent = group.id;
					object.group_at = {dx: item.x - middle.x, dy: item.y - middle.y, w: item.w, h: item.h};
				}
			);
			map.items = map.items.filter(function(item) { return (gone.indexOf(item.id) < 0); });
			map.items.push(made);
			map.links = map.links.filter(
				function(link)
				{
					if (gone.indexOf(link.from) >= 0)
						link.from = made.id;

					if (gone.indexOf(link.to) >= 0)
						link.to = made.id;

					return (link.from !== link.to);
				}
			);
		}
	);

	if (made)
		select([made.id], false);
}

/* PUTS ITEMS IN ONE GROUP (A GROUP INSIDE IS TAKEN IN WHOLE) */
function
	group_items(items)
{
	if (app.readonly)
		return ;

	const	id = uid();

	change(function() { items.forEach(function(item) { item.group = id; delete item.group_name; }); });
	select(items.map(function(item) { return (item.id); }), false);
}

/* THE OPPOSITE: WHAT IS IN THE SELECTED GROUP STANDS ON THE MAP AGAIN */
function
	ungroup_selection()
{
	const	grouped = selected_items().filter(function(one) { return (one.group); });

	if (grouped.length)
	{
		if (app.readonly)
			return ;

		change(function() { grouped.forEach(function(one) { delete one.group; delete one.group_name; }); });
		selection_changed();
		return ;
	}

	const	item = selected_items()[0];
	const	map = current_map();
	const	group = item && item.kind === "object" ? object_of(item.object) : null;
	const	made = [];

	if (app.readonly || !group || !type_of(group.type).meta.group)
		return ;

	const	middle = {x: item.x + item.w / 2, y: item.y + item.h / 2};

	change(
		function()
		{
			object_children(group.id).forEach(
				function(child, index)
				{
					const	size = type_of(child.type).meta.size;
					const	at = child.group_at || {dx: index * (size[0] + 24) - size[0] / 2, dy: -size[1] / 2, w: size[0], h: size[1]};
					const	one = {id: uid(), kind: "object", object: child.id, x: Math.round(middle.x + at.dx), y: Math.round(middle.y + at.dy), w: at.w, h: at.h};

					child.parent = null;
					delete child.group_at;
					map.items.push(one);
					made.push(one.id);
				}
			);
			object_delete(group.id);
		}
	);
	select(made, false);
}

/*
** DELETES THE SELECTION FROM THE MAP. AN OBJECT THAT STANDS ON NO OTHER MAP
** IS DELETED FROM THE PROJECT TOO (WITH WHAT IS INSIDE IT), AFTER ASKING.
** A FRAME TAKES ALL THAT IS IN IT ALONG, LOCKED OR NOT, AS WHEN IT IS MOVED;
** alone === true: ONLY WHAT IS PICKED, SO A FRAME GOES AND LEAVES THEM THERE.
*/
async function
	delete_selection(alone)
{
	const	map = current_map();
	const	picked = selected_items().filter(function(item) { return (!item.locked); }); /* LOCKED ONES STAY */
	const	items = alone === true ? picked : with_contents(picked);

	if (ed.link)
	{
		change(function() { map.links = map.links.filter(function(link) { return (link.id !== ed.link); }); });
		ed.link = null;
		selection_changed();
		return ;
	}

	if (!items.length)
		return ;

	const	orphans = items.filter(
		function(item)
		{
			return (item.kind === "object" && object_maps(item.object).length === 1);
		}
	);
	var		drop_objects = false;

	if (orphans.length)
	{
		drop_objects = await ask(
			t(130),
			t(131, orphans.length),
			[
				{text: t(901), value: null},
				{text: t(132), value: "keep"},
				{text: t(133), value: "delete", kind: "danger"}
			]
		);

		if (drop_objects === null)
			return ;
	}

	change(
		function()
		{
			const	ids = items.map(function(item) { return (item.id); });

			map.items = map.items.filter(function(item) { return (ids.indexOf(item.id) < 0); });
			map.links = map.links.filter(
				function(link)
				{
					return (ids.indexOf(link.from) < 0 && ids.indexOf(link.to) < 0);
				}
			);

			if (drop_objects === "delete")
				orphans.forEach(function(item) { object_delete(item.object); });
		}
	);
	ed.selection = [];
	selection_changed();

	if (items.length > picked.length)
		toast(t(1700, items.length - picked.length));
}

/*
** A NEW OBJECT LIKE THIS ONE: THE SAME FIELDS, BUT NOT WHAT ONLY ONE DEVICE CAN HAVE, AND
** THE SAME PORTS, SO THE CABLES COPIED WITH IT STILL HAVE THEIR PLACE.
*/
function
	object_twin(source, parent)
{
	const	object = object_new(source.type, parent);

	object.fields = JSON.parse(JSON.stringify(source.fields));
	["hostname", "ip", "mac", "serial"].forEach(function(key) { delete object.fields[key]; });
	["ports", "ports_off", "ports_none"].forEach(function(key) { if (Array.isArray(source[key])) object[key] = JSON.parse(JSON.stringify(source[key])); });
	return (object);
}

/*
** A COPY OF THESE ITEMS, MOVED BY (DX, DY), WITH ALL THAT STANDS IN THE FRAMES AMONG THEM.
** A DUPLICATED OBJECT IS A NEW OBJECT WITH THE SAME FIELDS (A SECOND PC LIKE THIS ONE),
** NOT A SECOND PLACE OF THE SAME ONE. LINKS BETWEEN COPIED ITEMS ARE COPIED TOO.
**
** GIVES ALL THE NEW ITEMS (links: THE NEW CABLES). PICKED ARE ONLY THE COPIES OF items.
*/
function
	duplicate_items(items, dx, dy, keep)
{
	const	map = current_map();
	const	all = with_contents(items);
	const	twins = {};
	const	groups = {};
	const	made = [];

	made.links = [];
	change(
		function()
		{
			all.forEach(
				function(item)
				{
					const	copy = JSON.parse(JSON.stringify(item));

					copy.id = uid();
					copy.x += dx;
					copy.y += dy;
					item_moved(copy, dx, dy);
					group_copy(copy, groups);

					if (item.kind === "object" && object_of(item.object))
						copy.object = object_twin(object_of(item.object), object_of(item.object).parent).id;

					twins[item.id] = copy.id;
					map.items.push(copy);
					made.push(copy);
				}
			);
			map.links.slice().forEach(
				function(link)
				{
					if (twins[link.from] && twins[link.to])
					{
						const	copy = JSON.parse(JSON.stringify(link));

						copy.id = uid();
						copy.from = twins[link.from];
						copy.to = twins[link.to];
						copy.points = (copy.points || []).map(function(one) { return ([one[0] + dx, one[1] + dy]); });
						map.links.push(copy);
						made.links.push(copy);
					}
				}
			);
		},
		keep
	);
	copy_pick(made, items.map(function(item) { return (twins[item.id]); }));
	return (made);
}

/* A COPY WAS MADE: ITS OWN FRAMES AND THINGS ARE PICKED, NOT ALL THAT IS IN THEM */
function
	copy_pick(made, ids)
{
	ed.fresh = made.concat(made.links).map(function(one) { return (one.id); });
	select(ids, false);
}

/*
** CTRL + D. A FRAME WITH THINGS IN IT GOES BESIDE ITSELF, WHERE NOTHING IS (ONE THAT IS IN
** ANOTHER FRAME: IN THAT ONE); THE REST A LITTLE DOWN AND TO THE RIGHT.
*/
function
	duplicate_selection()
{
	const	map = current_map();
	const	items = selected_items();
	const	all = items.length ? with_contents(items) : [];
	const	gap = 40;
	var		way = {x: 24, y: 24};

	if (!items.length)
		return ;

	if (all.length > items.length)
	{
		const	box = bounds_of(items);
		const	others = map.items.filter(function(item) { return (all.indexOf(item) < 0 && !frame_holds(item, box)); });
		const	home = map.items.filter(function(item) { return (item.kind === "room" && all.indexOf(item) < 0 && frame_holds(item, box)); });
		const	hits = function(spot) { return (others.filter(function(item) { return (spot.x < item.x + item.w && item.x < spot.x + spot.w && spot.y < item.y + item.h && item.y < spot.y + spot.h); })); };
		const	spots = [[box.w + gap, 0], [0, box.h + gap], [-box.w - gap, 0], [0, -box.h - gap]].map(function(one) { return ({x: box.x + one[0], y: box.y + one[1], w: box.w, h: box.h}); });
		var		spot = spots.find(function(one) { return (home.every(function(room) { return (frame_holds(room, one)); }) && !hits(one).length); }) || null;

		/* OUTSIDE EVERY FRAME: TO THE RIGHT, PAST WHAT STANDS THERE */
		if (!home.length)
		{
			spot = spots[0];

			for (var tries = 0, met = hits(spot); met.length && tries < 200; tries++, met = hits(spot))
				spot.x = Math.max.apply(null, met.map(function(item) { return (item.x + item.w); })) + gap;
		}

		if (spot)
			way = {x: Math.round(spot.x - box.x), y: Math.round(spot.y - box.y)};
	}

	const	made = duplicate_items(items, way.x, way.y);
	const	seen = screen_box(bounds_of(made));

	/* THE COPY IS OUT OF SIGHT: BOTH OF THEM ARE SHOWN */
	if (Math.min(seen.x + seen.w, viewport.clientWidth) - Math.max(seen.x, 0) < Math.min(seen.w, viewport.clientWidth) * 0.4 || Math.min(seen.y + seen.h, viewport.clientHeight) - Math.max(seen.y, 0) < Math.min(seen.h, viewport.clientHeight) * 0.4)
		zoom_to(bounds_of(all.concat(made)));
}

/* CTRL + C: THE SELECTION, WITH ALL THAT STANDS IN ITS FRAMES. alone (CTRL + X): NOT, IT IS NOT TAKEN AWAY EITHER */
function
	copy_selection()
{
	const	picked = selected_items();
	const	items = picked.length ? with_contents(picked) : picked;
	const	map = current_map();

	if (!items.length)
		return ;

	const	ids = items.map(function(item) { return (item.id); });

	ed.clipboard = {
		picked: picked.map(function(item) { return (item.id); }),
		items: JSON.parse(JSON.stringify(items)),
		links: JSON.parse(JSON.stringify(map.links.filter(function(link) { return (ids.indexOf(link.from) >= 0 && ids.indexOf(link.to) >= 0); }))),
		objects: items.filter(function(item) { return (item.kind === "object"); }).map(function(item) { return (JSON.parse(JSON.stringify(object_of(item.object)))); })
	};

	/*
	** WINDOWS' CLIPBOARD GETS A MARK TOO: A PICTURE COPIED EARLIER IS NOT
	** ON IT ANY MORE, SO CTRL + V PASTES THESE, NOT THAT PICTURE AS A PHOTO.
	*/
	ed.clipboard.mark = CLIP_MARK + uid();
	app.copy_pending = ed.clipboard.mark;

	try
	{
		navigator.clipboard.writeText(ed.clipboard.mark).catch(function() {});
	}
	catch (error) {}
}

const	CLIP_MARK = "quantum-plan:items:";

/* PASTES WHAT WAS COPIED, AT THE MOUSE (OR NEXT TO WHERE IT WAS) */
function
	paste()
{
	const	clip = ed.clipboard;
	const	map = current_map();

	if (!clip || !clip.items.length)
		return ;

	const	box = bounds_of(clip.items);
	const	at = ed.mouse_world || {x: box.x + 24, y: box.y + 24};
	const	dx = Math.round(at.x - box.x - box.w / 2);
	const	dy = Math.round(at.y - box.y - box.h / 2);
	const	twins = {};
	const	groups = {};
	const	made = [];

	made.links = [];
	change(
		function()
		{
			clip.items.forEach(
				function(source)
				{
					const	item = JSON.parse(JSON.stringify(source));

					item.id = uid();
					item.x += dx;
					item.y += dy;
					item_moved(item, dx, dy);
					group_copy(item, groups);

					if (item.kind === "object")
					{
						const	original = clip.objects.find(function(object) { return (object.id === source.object); });

						item.object = (original ? object_twin(original, null) : object_new("desktop_pc", null)).id;
					}

					twins[source.id] = item.id;
					map.items.push(item);
					made.push(item);
				}
			);
			clip.links.forEach(
				function(source)
				{
					const	link = JSON.parse(JSON.stringify(source));

					link.id = uid();
					link.from = twins[source.from];
					link.to = twins[source.to];
					link.points = (link.points || []).map(function(one) { return ([one[0] + dx, one[1] + dy]); });
					map.links.push(link);
					made.links.push(link);
				}
			);
		}
	);
	copy_pick(made, clip.picked.map(function(id) { return (twins[id]); }));
}

/* FRONT OR BACK OF ITS LAYER (ROOMS STAY UNDER EVERYTHING ANYWAY) */
function
	order_selection(to_front)
{
	const	map = current_map();
	const	ids = ed.selection.slice();

	if (!ids.length)
		return ;

	change(
		function()
		{
			const	moving = map.items.filter(function(item) { return (ids.indexOf(item.id) >= 0); });
			const	rest = map.items.filter(function(item) { return (ids.indexOf(item.id) < 0); });

			map.items = to_front ? rest.concat(moving) : moving.concat(rest);

			/* A LINE IN FRONT IS IN FRONT OF THE DEVICES TOO (layer_lines_over) */
			moving.forEach(
				function(item)
				{
					if (item.kind === "draw" && to_front)
						item.over = true;
					else if (item.kind === "draw")
						delete item.over;
				}
			);
		}
	);
}

function
	nudge(dx, dy)
{
	const	items = selected_items().filter(function(item) { return (!item.locked); });

	if (!items.length)
		return ;

	change(
		function()
		{
			items.forEach(
				function(item)
				{
					item.x += dx;
					item.y += dy;
					item_moved(item, dx, dy);
				}
			);
		}
	);
}

/* ALIGN: "left", "center", "right", "top", "middle", "bottom", "h", "v" */
function
	align_selection(how)
{
	const	items = selected_items().filter(function(item) { return (!item.locked); });

	if (items.length < 2)
		return ;

	const	box = bounds_of(items);

	change(
		function()
		{
			if (how === "h" || how === "v")
			{
				const	key = how === "h" ? "x" : "y";
				const	size = how === "h" ? "w" : "h";
				const	sorted = items.slice().sort(function(a, b) { return (a[key] - b[key]); });
				const	total = sorted.reduce(function(sum, item) { return (sum + item[size]); }, 0);
				const	gap = (box[size] - total) / (sorted.length - 1);
				var		at = box[key];

				sorted.forEach(
					function(item)
					{
						const	before = item[key];

						item[key] = Math.round(at);
						item_moved(item, key === "x" ? item.x - before : 0, key === "y" ? item.y - before : 0);
						at += item[size] + gap;
					}
				);
				return ;
			}

			items.forEach(
				function(item)
				{
					const	before = {x: item.x, y: item.y};

					align_one(item, how, box);
					item_moved(item, item.x - before.x, item.y - before.y);
				}
			);
		}
	);
}

/* ONE ITEM, ALIGNED IN BOX */
function
	align_one(item, how, box)
{
	if (how === "left")
		item.x = box.x;
	else if (how === "center")
		item.x = Math.round(box.x + box.w / 2 - item.w / 2);
	else if (how === "right")
		item.x = box.x + box.w - item.w;
	else if (how === "top")
		item.y = box.y;
	else if (how === "middle")
		item.y = Math.round(box.y + box.h / 2 - item.h / 2);
	else if (how === "bottom")
		item.y = box.y + box.h - item.h;
}

/* EDITS A ROOM'S OR A LABEL'S TEXT IN PLACE, OR AN OBJECT'S NAME */
function
	rename_item(item)
{
	if (!item || item.kind === "draw")
		return ;

	const	node = ed.nodes[item.id];

	if (!node)
		return ;

	const	text_node = node.querySelector(item.kind === "object" ? ".item_label" : "text");
	const	style = getComputedStyle(text_node);
	const	id = item.id;
	const	map_id = app.map_id;
	var		value = item.label || "";

	if (item.kind === "object")
		value = object_of(item.object) ? object_of(item.object).name : "";

	/* THE TEXT ITSELF IS HIDDEN UNTIL THEN */
	node.classList.add("renaming");
	ed.renaming = id;
	edit_in_place(
		{
			fontFamily: style.fontFamily,
			fontWeight: style.fontWeight,
			color: style.fill,
			textTransform: item.kind === "room" ? "uppercase" : "none"
		},
		value,
		function() { return (app.map_id === map_id ? rename_spot(item_of(id)) : null); },
		function(text)
		{
			const	now = item_of(id);

			ed.renaming = null;
			node.classList.remove("renaming");

			if (text === null || !now)
			{
				overlay_draw();
				return ;
			}

			change(
				function()
				{
					if (now.kind === "object")
						object_of(now.object).name = text;
					else
						now.label = text;
				}
			);
		}
	);
	overlay_draw();
}

/* WHERE AN ITEM'S TEXT STANDS ON THE SCREEN NOW, AS item_node_update PUTS IT (edit_in_place) */
function
	rename_spot(item)
{
	if (!item)
		return (null);

	const	z = ed.cam.z;

	if (item.kind === "object")
		return (Object.assign(to_screen({x: item.x + item.w / 2, y: item.y + item.h + 16}), {size: 12 * z, middle: true}));

	if (item.kind === "text")
		return (Object.assign(to_screen({x: item.x, y: item.y + (item.font || 16)}), {size: (item.font || 16) * z}));

	const	spot = rot_point({x: item.x + 16, y: item.y + 28}, {x: item.x + item.w / 2, y: item.y + item.h / 2}, item.rotate || 0);

	return (Object.assign(to_screen(spot), {size: 14 * z, spacing: 0.4 / 14, angle: item.rotate || 0}));
}

/* *************************** THE GESTURES ***************************** */

/* THE ITEM, LINK OR HANDLE UNDER THE MOUSE */
function
	hit_test(event)
{
	const	point = screen_point(event);
	const	items = selected_items();

	/* A POINT OF ANY CABLE: A BEND, OR A LOOSE END */
	const	found_point = point_at(point);

	if (found_point)
		return (Object.assign({kind: "pivot"}, found_point));

	/* EDITING A FRAME'S SHAPE: ITS CORNERS, AND THE MIDDLES OF ITS SIDES (A NEW CORNER) */
	if (ed.shape_edit && item_of(ed.shape_edit))
	{
		const	editing = item_of(ed.shape_edit);
		const	points = frame_points_world(editing).map(to_screen);
		const	far = points.map(function(one) { return (Math.hypot(one.x - point.x, one.y - point.y)); });
		const	corner = far.indexOf(Math.min.apply(null, far)); /* THE NEAREST: TWO CAN BE CLOSE TOGETHER */

		if (far[corner] <= 7)
			return ({kind: "vertex", item: editing, index: corner});

		const	middle = points.findIndex(function(one, index) { const next = points[(index + 1) % points.length]; return (Math.hypot((one.x + next.x) / 2 - point.x, (one.y + next.y) / 2 - point.y) <= 6); });

		if (middle >= 0)
			return ({kind: "vertex_add", item: editing, index: middle});

		const	side = points.findIndex(function(one, index) { return (side_distance(point, one, points[(index + 1) % points.length]) <= 5); });

		if (side >= 0)
		{
			const	a = points[side];
			const	b = points[(side + 1) % points.length];

			return ({kind: "vertex_side", item: editing, index: side, angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI});
		}
	}

	/* A LINE: ITS TWO ENDS */
	if (items.length === 1 && is_line(items[0]) && !items[0].locked)
	{
		const	end = items[0].points.findIndex(function(one) { const at = to_screen({x: one[0], y: one[1]}); return (Math.hypot(at.x - point.x, at.y - point.y) <= HANDLE_PX); });

		if (end >= 0)
			return ({kind: "line_end", item: items[0], index: end});
	}

	if (items.length === 1 && items[0].kind !== "text" && !is_line(items[0]) && !items[0].locked && !ed.shape_edit)
	{
		const	item = items[0];
		const	frame = selection_frame(items);
		const	box = frame.box;

		/* A TURNED FRAME: THE MOUSE IS TURNED BACK, THE HANDLES ARE THE UNTURNED ONES */
		const	local = rot_point(point, frame.center, -frame.angle);
		const	radius = radius_handles(item, frame).find(function(one) { return (Math.hypot(one.x - point.x, one.y - point.y) <= 6); });
		const	found = handles_of(box).find(
			function(handle)
			{
				return (Math.abs(handle.x - local.x) <= HANDLE_PX && Math.abs(handle.y - local.y) <= HANDLE_PX);
			}
		);
		const	edge = found || radius ? null : edge_hit(box, local);

		if (radius)
			return ({kind: "radius", item: item, corner: radius.corner, sx: radius.sx, sy: radius.sy});

		if (found)
			return ({kind: "handle", hit: found.hit, item: item, angle: frame.angle});

		if (edge)
			return ({kind: "handle", hit: edge, item: item, angle: frame.angle});

		/* JUST OUTSIDE A FRAME'S CORNER: IT TURNS */
		if (item.kind === "room")
		{
			const	outside = local.x < box.x || local.x > box.x + box.w || local.y < box.y || local.y > box.y + box.h;
			const	near = handles_of(box).find(function(handle) { return (Math.hypot(handle.x - local.x, handle.y - local.y) <= ROTATE_PX); });

			if (outside && near)
				return ({kind: "rotate", item: item, corner: near.hit, angle: frame.angle});
		}
	}

	const	under = map_under(event);
	const	target = under ? under.closest("[data-id], [data-link]") : null;

	if (!target)
		return ({kind: "empty"});

	if (target.dataset.link)
		return ({kind: "link", id: target.dataset.link, label: !!under.closest(".link_label")});

	return ({kind: "item", item: item_of(target.dataset.id)});
}

/*
** WHERE A MOVING BOX SNAPS: THE NEAREST EDGE OR CENTRE OF THE OTHER ITEMS ON
** EACH AXIS, WITHIN SNAP_PX ON THE SCREEN. {dx, dy, guides}.
*/
function
	snap(box, moving_ids)
{
	const	map = current_map();
	const	reach = SNAP_PX / ed.cam.z;
	const	xs = [box.x, box.x + box.w / 2, box.x + box.w];
	const	ys = [box.y, box.y + box.h / 2, box.y + box.h];
	var		best_x = null;
	var		best_y = null;

	map.items.forEach(
		function(other)
		{
			if (moving_ids.indexOf(other.id) >= 0)
				return ;

			const	ox = [other.x, other.x + other.w / 2, other.x + other.w];
			const	oy = [other.y, other.y + other.h / 2, other.y + other.h];

			xs.forEach(
				function(x)
				{
					ox.forEach(
						function(target)
						{
							const	distance = Math.abs(target - x);

							if (distance <= reach && (!best_x || distance < best_x.distance))
								best_x = {distance: distance, delta: target - x, at: target, other: other};
						}
					);
				}
			);
			ys.forEach(
				function(y)
				{
					oy.forEach(
						function(target)
						{
							const	distance = Math.abs(target - y);

							if (distance <= reach && (!best_y || distance < best_y.distance))
								best_y = {distance: distance, delta: target - y, at: target, other: other};
						}
					);
				}
			);
		}
	);

	const	guides = [];
	const	dx = best_x ? best_x.delta : 0;
	const	dy = best_y ? best_y.delta : 0;

	if (best_x)
	{
		const	o = best_x.other;

		guides.push({
			a: {x: best_x.at, y: Math.min(box.y + dy, o.y)},
			b: {x: best_x.at, y: Math.max(box.y + dy + box.h, o.y + o.h)}
		});
	}

	if (best_y)
	{
		const	o = best_y.other;

		guides.push({
			a: {x: Math.min(box.x + dx, o.x), y: best_y.at},
			b: {x: Math.max(box.x + dx + box.w, o.x + o.w), y: best_y.at}
		});
	}

	return ({dx: dx, dy: dy, guides: guides});
}

/* THE POINTS A LINE'S END CAN SNAP ONTO, ON THE MAP NOW */
function
	snap_targets(skip_ids)
{
	const	map = current_map();
	const	targets = [];

	map.items.forEach(
		function(item)
		{
			if (skip_ids.indexOf(item.id) >= 0)
				return ;

			if (item.kind === "draw")
			{
				const	first = item.points[0];
				const	last = item.points[item.points.length - 1];

				targets.push({x: first[0], y: first[1]});
				targets.push({x: last[0], y: last[1]});
				return ;
			}

			[0, 0.5, 1].forEach(
				function(fx)
				{
					[0, 0.5, 1].forEach(
						function(fy)
						{
							targets.push({x: item.x + item.w * fx, y: item.y + item.h * fy});
						}
					);
				}
			);
		}
	);

	return (targets);
}

/*
** WHERE A LINE'S END SNAPS: FIRST ONTO A POINT (THE ENDS OF OTHER LINES AND
** STROKES, THE CORNERS, EDGE MIDDLES AND CENTRES OF FRAMES AND OBJECTS), ELSE
** ON EACH AXIS ONTO THE SAME X OR Y AS ONE OF THOSE POINTS. {x, y, guides, mark}
*/
function
	point_snap(world, skip_ids, from)
{
	const	reach = SNAP_PX * 1.5 / ed.cam.z;
	const	targets = snap_targets(skip_ids);
	var		best = null;
	var		best_x = null;
	var		best_y = null;

	/* THE OTHER END OF THE LINE ITSELF: STRAIGHT ACROSS OR UP AND DOWN */
	if (from)
		targets.push({x: from.x, y: from.y, own: true});

	targets.forEach(
		function(target)
		{
			const	distance = Math.hypot(target.x - world.x, target.y - world.y);
			const	ax = Math.abs(target.x - world.x);
			const	ay = Math.abs(target.y - world.y);

			if (!target.own && distance <= reach && (!best || distance < best.distance))
				best = {distance: distance, target: target};

			if (ax <= reach && (!best_x || ax < best_x.distance))
				best_x = {distance: ax, target: target};

			if (ay <= reach && (!best_y || ay < best_y.distance))
				best_y = {distance: ay, target: target};
		}
	);

	if (best)
		return ({x: Math.round(best.target.x * 10) / 10, y: Math.round(best.target.y * 10) / 10, guides: [], mark: best.target});

	const	at = {x: Math.round(world.x), y: Math.round(world.y), guides: [], mark: null};

	if (best_x)
	{
		at.x = best_x.target.x;
		at.guides.push({a: {x: at.x, y: best_x.target.y}, b: {x: at.x, y: at.y}});
	}

	if (best_y)
	{
		at.y = best_y.target.y;
		at.guides.push({a: {x: best_y.target.x, y: at.y}, b: {x: at.x, y: at.y}});
	}

	return (at);
}

/*
** SNAPPING WITH SHIFT: THE END STAYS ON ITS LINE FROM START (ONE OF 8
** DIRECTIONS) AND SLIDES ALONG IT ONTO A POINT THAT LIES ON IT, ELSE TO
** WHERE IT MEETS THE X OR Y OF A POINT. {x, y, guides, mark}
*/
function
	ray_snap(start, end)
{
	const	reach = SNAP_PX * 1.5 / ed.cam.z;
	const	length = Math.hypot(end.x - start.x, end.y - start.y);
	const	targets = snap_targets([]);
	var		best = null;

	if (length < 1)
		return ({x: end.x, y: end.y, guides: [], mark: null});

	const	ux = (end.x - start.x) / length;
	const	uy = (end.y - start.y) / length;

	function
		offer(at, target, exact)
	{
		const	along = (at.x - start.x) * ux + (at.y - start.y) * uy;
		const	distance = Math.abs(along - length);

		if (along <= 0 || distance > reach)
			return ;

		/* A POINT ON THE LINE WINS OVER A LINING UP */
		if (!best || (exact && !best.exact) || (exact === best.exact && distance < best.distance))
			best = {distance: distance, exact: exact, at: {x: start.x + ux * along, y: start.y + uy * along}, target: target};
	}

	targets.forEach(
		function(target)
		{
			const	along = (target.x - start.x) * ux + (target.y - start.y) * uy;
			const	off = Math.abs((target.x - start.x) * uy - (target.y - start.y) * ux);

			if (off <= 0.5)
				offer({x: start.x + ux * along, y: start.y + uy * along}, target, true);

			if (Math.abs(ux) > 0.01)
				offer({x: target.x, y: start.y + uy * (target.x - start.x) / ux}, target, false);

			if (Math.abs(uy) > 0.01)
				offer({x: start.x + ux * (target.y - start.y) / uy, y: target.y}, target, false);
		}
	);

	if (!best)
		return ({x: end.x, y: end.y, guides: [], mark: null});

	const	at = {x: Math.round(best.at.x * 10) / 10, y: Math.round(best.at.y * 10) / 10};

	if (best.exact)
		return ({x: at.x, y: at.y, guides: [], mark: best.target});

	return ({x: at.x, y: at.y, guides: [{a: {x: best.target.x, y: best.target.y}, b: at}], mark: null});
}

/*
** THE POINTS A CLICK AT WORLD ADDS TO A CABLE BEING DRAWN: SHIFT KEEPS IT
** TO 8 DIRECTIONS FROM THE LAST POINT, CTRL MAKES A RIGHT ANGLE (ACROSS,
** THEN DOWN: A CORNER IS ADDED). KEYS: {shift, ctrl}.
*/
function
	link_next_points(drawing, world, keys)
{
	const	last = drawing.points.length ? drawing.points[drawing.points.length - 1] : drawing_start(drawing);
	var		point = {x: Math.round(world.x), y: Math.round(world.y)};

	if (drawing.target)
	{
		const	target = item_of(drawing.target);

		point = {x: Math.round(target.x + target.w / 2), y: Math.round(target.y + target.h / 2)};
	}

	keys = keys || {};

	if (keys.ctrl)
		return ([{x: point.x, y: Math.round(last.y)}, point]);

	if (keys.shift && !drawing.target)
		return ([angle_lock(last, point)]);

	return ([point]);
}

/*
** THE CABLE POINT NEAR A SCREEN POINT (8 PIXELS): {link, index, tip, x, y}.
** TIP: IT IS A LOOSE END (THE CABLE CAN GO ON FROM THERE).
*/
function
	point_at(point)
{
	const	map = current_map();
	var		best = null;

	if (!map)
		return (null);

	map.links.forEach(
		function(link)
		{
			const	moved = BENDS_MOVED.get(link) || {};

			(link.points || []).forEach(
				function(one, index)
				{
					const	seen = moved[index] || {x: one[0], y: one[1]};
					const	at = to_screen(seen);
					const	distance = Math.hypot(at.x - point.x, at.y - point.y);

					if (distance <= 8 && (!best || distance < best.distance))
						best = {
							distance: distance,
							link: link,
							index: index,
							tip: (index === link.points.length - 1 && !link.to) || (index === 0 && !link.from),
							x: seen.x,
							y: seen.y,
							kept_x: one[0],
							kept_y: one[1]
						};
				}
			);
		}
	);
	return (best);
}

/* WHERE A CABLE BEING DRAWN STARTS: ITS OBJECT'S MIDDLE, OR ITS FIRST POINT */
function
	drawing_start(drawing)
{
	const	from = drawing.from ? item_of(drawing.from) : null;

	if (from)
		return ({x: from.x + from.w / 2, y: from.y + from.h / 2});

	return (drawing.points[0] || null);
}

/*
** GOES ON DRAWING FROM A CABLE'S POINT: FROM ITS LOOSE END THE SAME CABLE
** GOES ON; FROM A BEND, A NEW CABLE STARTS THERE (BOTH MEET AT IT).
*/
function
	link_drawing_from_point(found)
{
	const	link = found.link;
	var		points = (link.points || []).map(function(one) { return ({x: one[0], y: one[1]}); });

	tool_set("link");

	if (found.tip && found.index === points.length - 1 && !link.to)
		ed.drawing = {from: link.from, points: points, now: {x: found.x, y: found.y}, target: null, keys: {}, resume: link.id};
	else if (found.tip && found.index === 0 && !link.from)
		ed.drawing = {from: link.to, points: points.reverse(), now: {x: found.x, y: found.y}, target: null, keys: {}, resume: link.id, reversed: true};
	else
		ed.drawing = {from: null, points: [{x: found.x, y: found.y}], now: {x: found.x, y: found.y}, target: null, keys: {}, resume: null};

	overlay_draw();
}

/* WRITES THE CABLE BEING DRAWN: A NEW ONE, OR THE ONE IT WENT ON FROM */
function
	link_store(drawing, target, points)
{
	var		made = null;
	const	flat = points.map(function(one) { return ([Math.round(one.x), Math.round(one.y)]); });

	change(
		function()
		{
			const	old = drawing.resume ? link_of(drawing.resume) : null;

			if (old && drawing.reversed)
			{
				old.points = flat.reverse();
				old.from = target;
				old.from_port = null;
				made = old;
			}
			else if (old)
			{
				old.points = flat;
				old.to = target;
				old.to_port = null;
				made = old;
			}
			else
			{
				/* WHAT THE CABLE TOOL IS SET TO (THE RIGHT PANEL WHILE IT IS ON) */
				made = {id: uid(), from: drawing.from, to: target, kind: ed.cable_kind, label: "", points: flat};

				/* ITS OTHER END, WHEN THE TOOL HAS ONE (A PRINTER CABLE: USB-A TO USB-B) */
				if (ed.cable_kind_b && ed.cable_kind_b !== ed.cable_kind)
					made.kind_b = ed.cable_kind_b;

				if (ed.cable_size && ed.cable_size !== "m")
					made.size = ed.cable_size;
				current_map().links.push(made);
			}

			link_ports_auto(made);
		}
	);
	return (made);
}

/*
** RIGHT CLICK WHILE DRAWING: THE CABLE STAYS AS IT IS, ENDING AT ITS LAST
** BEND (NOTHING AFTER IT). CLICK THAT END LATER TO GO ON.
*/
function
	link_keep()
{
	const	drawing = ed.drawing;

	ed.drawing = null;

	if (drawing && drawing.points.length >= (drawing.from ? 1 : 2))
		link_store(drawing, null, drawing.points);
	else
		overlay_draw();
}

/* A CABLE'S NAME, SHOWN ON IT */
async function
	link_rename(link)
{
	if (!link)
		return ;

	const	name = await ask_text(t(1180), null, link.label || "", false);

	if (name !== null)
		change(function() { link.label = name.trim(); });
}

/* A NEW BEND POINT ON A CABLE, IN THE PIECE NEAREST TO WORLD */
function
	link_bend_add(link, world)
{
	if (!link)
		return ;

	const	route = link_route(link, link.from ? item_of(link.from) : null, link.to ? item_of(link.to) : null);

	if (!route)
		return ;

	const	all = route.all;
	var		best = {distance: Infinity, index: 0};

	for (var at = 0; at + 1 < all.length; at++)
	{
		const	p = all[at];
		const	q = all[at + 1];
		const	length = Math.max(1, (q.x - p.x) * (q.x - p.x) + (q.y - p.y) * (q.y - p.y));
		const	k = Math.max(0, Math.min(1, ((world.x - p.x) * (q.x - p.x) + (world.y - p.y) * (q.y - p.y)) / length));
		const	distance = Math.hypot(world.x - (p.x + k * (q.x - p.x)), world.y - (p.y + k * (q.y - p.y)));

		if (distance < best.distance)
			best = {distance: distance, index: at};
	}

	change(
		function()
		{
			/* WITH A LOOSE START THE ROUTE BEGINS AT THE FIRST POINT ITSELF */
			link.points = link.points || [];
			link.points.splice(best.index + (link.from && item_of(link.from) ? 0 : 1), 0, [Math.round(world.x), Math.round(world.y)]);
		}
	);
	select_link(link.id);
}

/* FINISHES THE CABLE BEING DRAWN AT ITS TARGET */
function
	link_finish(keys)
{
	const	drawing = ed.drawing;
	var		made = null;

	ed.drawing = null;

	if (!drawing || !drawing.target)
	{
		overlay_draw();
		return ;
	}

	/* WITH CTRL THE CORNER BEFORE THE TARGET STAYS; THE TARGET ITSELF IS NOT A POINT */
	const	extra = keys && keys.ctrl ? link_next_points(drawing, drawing.now, keys).slice(0, -1) : [];

	/* THE CABLE TOOL STAYS ON FOR THE NEXT ONE (ESC OR V TO STOP) */
	made = link_store(drawing, drawing.target, drawing.points.concat(extra));
	ed.last_link = made.id;
	inspector_draw();
}

/* CANCELS THE CABLE BEING DRAWN (ESC), OR TAKES BACK ITS LAST POINT (BACKSPACE) */
function
	link_drawing_back(all)
{
	if (!ed.drawing)
		return (false);

	if (all || !ed.drawing.points.length)
		ed.drawing = null;
	else
		ed.drawing.points.pop();

	overlay_draw();
	return (true);
}

function
	on_pointer_down(event)
{
	if (!app.doc)
		return ;

	menu_close();

	/* THE MIDDLE BUTTON MOVES THE CAMERA: A NAME BEING TYPED GOES ON */
	if (event.button !== 1 || !PLACE_EDIT.open)
		viewport.focus();

	agent_follow(false);

	const	point = screen_point(event);
	const	world = to_world(point);

	if (event.button === 1 || (event.button === 0 && (ed.space || ed.tool === "hand")))
	{
		event.preventDefault();
		GLIDE.goal = null;
		ed.gesture = {kind: "pan", start: point, cam: Object.assign({}, ed.cam)};
		viewport.classList.add("grabbing");
		map_pad.setPointerCapture(event.pointerId);
		return ;
	}

	if (event.button !== 0)
		return ;

	map_pad.setPointerCapture(event.pointerId);

	if (app.readonly && ed.tool !== "move")
		tool_set("move");

	if (ed.tool === "room")
	{
		/* ITS FIRST CORNER SNAPS TO THE OTHERS' EDGES AND MIDDLES (CTRL: FREE) */
		const	start = event.ctrlKey ? {x: Math.round(world.x), y: Math.round(world.y), guides: []} : point_axis_snap(world, []);

		ed.gesture = {kind: "draw_room", start_world: {x: start.x, y: start.y}, now_world: {x: start.x, y: start.y}, guides: start.guides};
		return ;
	}

	if (ed.tool === "line")
	{
		const	start = event.ctrlKey ? {x: Math.round(world.x), y: Math.round(world.y)} : point_snap(world, [], null);

		ed.gesture = {kind: "draw_line", a: {x: start.x, y: start.y}, b: {x: start.x, y: start.y}, width: 2.5, guides: []};
		return ;
	}

	if (ed.tool === "pencil")
	{
		ed.gesture = {kind: "pencil", points: [[world.x, world.y]], follow: {}, end: [world.x, world.y], width: 2.5};
		pencil_follow(ed.gesture.follow, point, event.timeStamp);
		return ;
	}

	if (ed.tool === "text")
	{
		var		label = null;

		change(
			function()
			{
				label = {id: uid(), kind: "text", x: Math.round(world.x), y: Math.round(world.y - 10), w: 60, h: 21, label: t(134), font: 16};
				current_map().items.push(label);
			}
		);
		tool_set("move");
		select([label.id], false);
		setTimeout(function() { rename_item(label); }, 30);
		return ;
	}

	const	hit = hit_test(event);

	/* A CABLE: CLICK ITS OBJECT, CLICK THE MAP FOR EVERY BEND, CLICK THE OTHER OBJECT */
	if (ed.tool === "link")
	{
		const	keys = {shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey};
		const	on_object = hit.kind === "item" && hit.item && hit.item.kind === "object";

		if (!ed.drawing)
		{
			if (hit.kind === "pivot")
				link_drawing_from_point(hit);
			else if (on_object)
				ed.drawing = {from: hit.item.id, points: [], now: world, target: null, keys: keys, resume: null};

			/* A CABLE WAS OPEN IN THE PANEL: A NEW ONE BEGINS, THE TOOL'S PANEL COMES BACK */
			if (ed.drawing && ed.link)
			{
				ed.link = null;
				selection_changed();
			}

			overlay_draw();
			return ;
		}

		ed.drawing.keys = keys;
		ed.drawing.now = world;

		/* ON ANOTHER CABLE'S POINT: THE BEND GOES EXACTLY THERE (THEY MEET) */
		if (hit.kind === "pivot" && hit.link.id !== ed.drawing.resume)
		{
			ed.drawing.target = null;
			ed.drawing.points.push({x: hit.x, y: hit.y});
			overlay_draw();
			return ;
		}

		if (on_object && (hit.item.id !== ed.drawing.from || ed.drawing.points.length))
		{
			ed.drawing.target = hit.item.id;
			link_finish(keys);
			return ;
		}

		ed.drawing.target = null;
		ed.drawing.points = ed.drawing.points.concat(link_next_points(ed.drawing, world, keys));
		overlay_draw();
		return ;
	}

	if (hit.kind === "pivot" && !app.readonly)
	{
		const	map = current_map();
		const	together = [];

		/* A JUNCTION: EVERY CABLE POINT ON THE SAME SPOT MOVES WITH IT */
		map.links.forEach(
			function(link)
			{
				(link.points || []).forEach(
					function(one, index)
					{
						if (one[0] === hit.kept_x && one[1] === hit.kept_y)
							together.push({link: link, index: index});
					}
				);
			}
		);
		ed.gesture = {kind: "pivot", link: hit.link, index: hit.index, together: together, found: hit, start: point, kept: false};
		return ;
	}

	/*
	** A FRAME'S SHAPE: DRAG A CORNER; A SIDE'S MIDDLE MAKES A NEW ONE THERE; A SIDE TAKES
	** ITS TWO CORNERS. ALL THE PICKED ONES GO ALONG. SHIFT OR CTRL + CLICK: ONE MORE, OR ONE
	** LESS (WHEN IT IS LET GO WITHOUT A DRAG).
	*/
	if ((hit.kind === "vertex" || hit.kind === "vertex_add" || hit.kind === "vertex_side") && !app.readonly)
	{
		const	more = event.shiftKey || event.ctrlKey;
		var		index = hit.index;
		var		mine = [index];

		if (hit.kind === "vertex_side")
			mine.push((index + 1) % frame_shape(hit.item).length);

		if (hit.kind === "vertex_add")
		{
			history_keep();

			const	points = frame_points_world(hit.item);
			const	a = points[index];
			const	b = points[(index + 1) % points.length];

			points.splice(index + 1, 0, {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
			frame_set_world_points(hit.item, points);
			index += 1;
			mine = [index];
			ed.shape_picked = [];
		}

		const	had = mine.every(function(one) { return (ed.shape_picked.indexOf(one) >= 0); });

		if (!had)
			ed.shape_picked = (more ? ed.shape_picked.filter(function(one) { return (mine.indexOf(one) < 0); }) : []).concat(mine);

		ed.gesture = {
			kind: "vertex",
			item: hit.item,
			index: index,
			points: frame_points_world(hit.item),
			start: point,
			from: to_world(point),
			mine: mine,
			had: had,
			more: more,
			join: -1,
			left: {},
			kept: hit.kind === "vertex_add"
		};
		map_draw_items([hit.item]);
		overlay_draw();
		return ;
	}

	/* A DRAG ANYWHERE ELSE PICKS THE CORNERS IN ITS BOX; A CLICK AWAY FROM THE FRAME LEAVES ITS SHAPE EDITING */
	if (ed.shape_edit)
	{
		const	base = event.shiftKey || event.ctrlKey ? ed.shape_picked.slice() : [];

		ed.gesture = {kind: "corners", start: point, now: point, base: base, away: !(hit.kind === "item" && hit.item === item_of(ed.shape_edit))};
		ed.shape_picked = base.slice();
		overlay_draw();
		return ;
	}

	if (hit.kind === "line_end" && !app.readonly)
	{
		ed.gesture = {kind: "line_end", item: hit.item, index: hit.index, guides: [], kept: false};
		return ;
	}

	if (hit.kind === "rotate" && !app.readonly)
	{
		const	item = hit.item;
		const	center = {x: item.x + item.w / 2, y: item.y + item.h / 2};

		/* WHAT IS IN IT TURNS WITH IT (ALT: THE FRAME ALONE) */
		const	held = event.altKey ? {items: [], pivots: []} : frame_contents([item], [item]);

		ed.gesture = {
			kind: "rotate",
			item: item,
			corner: hit.corner,
			center: center,
			start: Math.atan2(world.y - center.y, world.x - center.x),
			origin: item.rotate || 0,
			held: held.items.map(function(one) { return ({item: one, x: one.x, y: one.y, rotate: one.rotate || 0, points: one.points ? JSON.parse(JSON.stringify(one.points)) : null}); }),
			pivots: held.pivots,
			kept: false
		};
		return ;
	}

	if (hit.kind === "radius" && !app.readonly)
	{
		ed.gesture = {kind: "radius", item: hit.item, sx: hit.sx, sy: hit.sy, corner: hit.corner, kept: false};
		return ;
	}

	if (hit.kind === "handle" && !app.readonly)
	{
		ed.gesture = {
			kind: "resize",
			hit: hit.hit,
			item: hit.item,
			start: world,
			origin: {x: hit.item.x, y: hit.item.y, w: hit.item.w, h: hit.item.h},
			points: hit.item.points ? JSON.parse(JSON.stringify(hit.item.points)) : null,
			angle: hit.angle || 0,
			kept: false
		};
		return ;
	}

	if (hit.kind === "link")
	{
		select_link(hit.id);
		return ;
	}

	/*
	** ON A FRAME THAT IS IN A PICKED ONE (A FLOOR FULL OF ROOMS): A DRAG MOVES THE PICKED ONE,
	** A CLICK PICKS THE ONE UNDER THE MOUSE (on_pointer_up)
	*/
	if (hit.kind === "item" && hit.item && hit.item.kind === "room" && !event.shiftKey && !app.readonly && ed.selection.indexOf(hit.item.id) < 0 && frame_in_picked(hit.item))
	{
		ed.gesture = press_gesture(point, world, event.altKey);
		ed.gesture.click = hit.item;
		return ;
	}

	/* A LOCKED ITEM CANNOT BE PICKED ON THE MAP (THE LAYERS LIST STILL CAN): A DRAG THERE SELECTS AROUND IT */
	if (hit.kind === "item" && hit.item && !hit.item.locked)
	{
		if (event.shiftKey)
			select([hit.item.id], true);
		else if (ed.selection.indexOf(hit.item.id) < 0)
			select([hit.item.id], false);

		if (ed.selection.indexOf(hit.item.id) < 0 || app.readonly)
			return ;

		ed.gesture = press_gesture(point, world, event.altKey);
		return ;
	}

	if (!event.shiftKey)
	{
		ed.selection = [];
		ed.link = null;
	}

	ed.gesture = {kind: "marquee", start: point, now: point, base: ed.selection.slice()};
	selection_changed();
}

/*
** WHAT OF THE MAP IS REALLY UNDER THE MOUSE. EVERY EVENT NAMES THE PAD OVER THE MAP:
** THERE WINDOWS' OWN CURSOR SHOWS OURS, SO MOVING THE MOUSE DRAWS NOTHING (ui.js,
** "THE REAL CURSOR, ON A PAD"). null: SOMETHING ELSE IS OVER THE MAP THERE.
*/
function
	map_under(event)
{
	var		node;

	/* NOT elementsFromPoint: THAT ONE LOOKS AT THE WHOLE MAP, 5 TIMES AS SLOW ON A BIG ONE */
	map_pad.style.pointerEvents = "none";
	node = document.elementFromPoint(event.clientX, event.clientY);
	map_pad.style.pointerEvents = "";
	return (node && viewport.contains(node) ? node : null);
}

/* THE CABLE UNDER THE MOUSE LIGHTS UP. null: NONE */
function
	link_light(id)
{
	if (ed.lit === id)
		return ;

	[[ed.lit, false], [id, true]].forEach(
		function(pair)
		{
			if (pair[0] && ed.link_nodes[pair[0]])
				ed.link_nodes[pair[0]].classList.toggle("lit", pair[1]);
		}
	);
	ed.lit = id;
}

/* 1 = A FRAME IS IN ONE THAT IS PICKED (AND NOT LOCKED), HOWEVER DEEP */
function
	frame_in_picked(frame)
{
	const	inside = frame_tree(current_map()).inside;

	for (var id = inside[frame.id]; id; id = inside[id])
		if (ed.selection.indexOf(id) >= 0 && !item_of(id).locked)
			return (true);

	return (false);
}

/*
** WHAT MOVES WHEN THE SELECTION IS DRAGGED: THE SELECTION, AND WHAT STANDS
** INSIDE A SELECTED FRAME (ITS OBJECTS, LINES, OTHER FRAMES), AND THE BEND
** POINTS OF CABLES INSIDE IT. ALT: A COPY OF ALL THAT, MADE WHEN THE MOUSE MOVES.
*/
function
	press_gesture(point, world, alt)
{
	const	map = current_map();
	const	items = selected_items().filter(function(item) { return (!item.locked); });
	const	frames = items.filter(function(item) { return (item.kind === "room"); });
	var		pivots = [];

	if (!alt)
	{
		const	held = frame_contents(frames, items);

		held.items.forEach(function(other) { items.push(other); });
		pivots = held.pivots;
	}

	return ({
		kind: "press",
		start: point,
		start_world: world,
		alt: alt,
		items: items,
		origins: items.map(function(item) { return ({x: item.x, y: item.y, points: item.points ? JSON.parse(JSON.stringify(item.points)) : null}); }),
		pivots: pivots
	});
}

function
	on_pointer_move(event)
{
	const	point = screen_point(event);
	const	world = to_world(point);
	const	gesture = ed.gesture;

	ed.mouse_world = world;
	ed.pointer = event;

	/* THE LINE TOOL SHOWS WHERE A LINE WOULD START (WHAT IT SNAPS ONTO) */
	if (!gesture && ed.tool === "line")
	{
		const	snapped = event.ctrlKey ? null : point_snap(world, [], null);
		const	mark = snapped ? snapped.mark : null;

		if (JSON.stringify(mark) !== JSON.stringify(ed.line_mark))
		{
			ed.line_mark = mark;
			overlay_draw();
		}
	}

	if (!gesture && ed.drawing)
	{
		const	hit = hit_test(event);

		ed.point = hit.kind === "pivot" && hit.link.id !== ed.drawing.resume ? {x: hit.x, y: hit.y, tip: hit.tip} : null;
		ed.drawing.now = ed.point ? {x: ed.point.x, y: ed.point.y} : world;
		ed.drawing.keys = {shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey};
		ed.drawing.target = hit.kind === "item" && hit.item && hit.item.kind === "object" && (hit.item.id !== ed.drawing.from || ed.drawing.points.length) ? hit.item.id : null;
		overlay_draw();
		return ;
	}

	/* THE PENCIL DRAWS OVER EVERYTHING: NOTHING UNDER IT LIGHTS UP */
	if (!gesture && ed.tool === "pencil")
		return ;

	if (!gesture)
	{
		const	hit = hit_test(event);
		const	hover = hit.kind === "item" && hit.item && !hit.item.locked ? hit.item.id : null;
		const	near = hit.kind === "pivot" ? {x: hit.x, y: hit.y, tip: hit.tip} : null;

		if (hover !== ed.hover || JSON.stringify(near) !== JSON.stringify(ed.point))
		{
			ed.hover = hover;
			ed.point = near;
			overlay_draw();
		}

		link_light(hit.kind === "link" ? hit.id : null);

		/* A TOOL THAT DRAWS KEEPS ITS OWN CURSOR: A PRESS DRAWS THERE, A HANDLE UNDER IT OR NOT */
		if (TOOLS_DRAW.indexOf(ed.tool) >= 0)
			viewport.style.cursor = tool_cursor();
		/* THE CURSORS TURN WITH THE FRAME (VISUAL UNIVERSE'S cursor_css) */
		else if (hit.kind === "handle")
			viewport.style.cursor = cursor_css("resize", cursor_facing({angle: hit.angle || 0}, hit.hit), {n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize", nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize"}[hit.hit]);
		else if (hit.kind === "rotate")
			viewport.style.cursor = cursor_css("rotate", cursor_facing({angle: hit.angle || 0}, hit.corner));
		else if (hit.kind === "radius")
			viewport.style.cursor = cursor_css("corner_radius", cursor_facing({angle: hit.item.rotate || 0}, hit.corner));
		else if (hit.kind === "vertex" || hit.kind === "line_end")
			viewport.style.cursor = "move";
		else if (hit.kind === "vertex_add")
			viewport.style.cursor = cursor_css("vector_plus", null, "copy");
		else if (hit.kind === "vertex_side")
			viewport.style.cursor = cursor_css("resize", hit.angle + 90, Math.abs(Math.sin(hit.angle * Math.PI / 180)) > .7 ? "ew-resize" : "ns-resize");
		else if (hit.kind === "pivot")
			viewport.style.cursor = "move";
		else if (hit.label && ed.tool === "move" && !ed.space)
			viewport.style.cursor = "text";
		else
			viewport.style.cursor = "";

		return ;
	}

	if (gesture.kind === "pan")
	{
		ed.cam.x = gesture.cam.x + point.x - gesture.start.x;
		ed.cam.y = gesture.cam.y + point.y - gesture.start.y;
		camera_apply();
		return ;
	}

	if (gesture.kind === "press")
	{
		if (Math.abs(point.x - gesture.start.x) + Math.abs(point.y - gesture.start.y) < 4)
			return ;

		if (gesture.alt)
		{
			const	made = duplicate_items(gesture.items, 0, 0, true);

			gesture.items = made;
			gesture.origins = made.map(function(item) { return ({x: item.x, y: item.y, points: item.points ? JSON.parse(JSON.stringify(item.points)) : null}); });
			gesture.pivots = [];
			made.links.forEach(function(link) { (link.points || []).forEach(function(one, index) { gesture.pivots.push({link: link, index: index, x: one[0], y: one[1]}); }); });
		}
		else
			history_keep();

		gesture.kind = "move";
	}

	if (gesture.kind === "move")
	{
		var		dx = world.x - gesture.start_world.x;
		var		dy = world.y - gesture.start_world.y;

		if (event.shiftKey)
		{
			if (Math.abs(dx) > Math.abs(dy))
				dy = 0;
			else
				dx = 0;
		}

		gesture.items.forEach(
			function(item, index)
			{
				item.x = Math.round(gesture.origins[index].x + dx);
				item.y = Math.round(gesture.origins[index].y + dy);
			}
		);

		const	ids = gesture.items.map(function(item) { return (item.id); });
		const	snapped = event.ctrlKey ? {dx: 0, dy: 0, guides: []} : snap(bounds_of(gesture.items), ids);

		gesture.items.forEach(
			function(item, index)
			{
				const	origin = gesture.origins[index];

				item.x = Math.round(item.x + snapped.dx);
				item.y = Math.round(item.y + snapped.dy);

				if (origin.points)
				{
					item.points = origin.points;
					item_moved(item, item.x - origin.x, item.y - origin.y);
				}
			}
		);

		const	shift = gesture.items.length ? {x: gesture.items[0].x - gesture.origins[0].x, y: gesture.items[0].y - gesture.origins[0].y} : {x: 0, y: 0};

		(gesture.pivots || []).forEach(function(one) { one.link.points[one.index] = [one.x + shift.x, one.y + shift.y]; });
		gesture.guides = snapped.guides;
		map_draw_items(gesture.items);
		return ;
	}

	/* A LINE'S END: IT SNAPS LIKE THE LINE TOOL (SHIFT: 8 DIRECTIONS, CTRL: FREE) */
	if (gesture.kind === "line_end")
	{
		const	item = gesture.item;
		const	other = {x: item.points[1 - gesture.index][0], y: item.points[1 - gesture.index][1]};
		var		at = {x: Math.round(world.x), y: Math.round(world.y)};

		if (!gesture.kept)
		{
			history_keep();
			gesture.kept = true;
		}

		gesture.guides = [];
		gesture.mark = null;

		if (event.shiftKey && event.ctrlKey)
			at = angle_lock(other, at);
		else if (event.shiftKey)
		{
			const	snapped = ray_snap(other, angle_lock(other, at));

			at = {x: snapped.x, y: snapped.y};
			gesture.guides = snapped.guides;
			gesture.mark = snapped.mark;
		}
		else if (!event.ctrlKey)
		{
			const	snapped = point_snap(world, [item.id], other);

			at = {x: snapped.x, y: snapped.y};
			gesture.guides = snapped.guides;
			gesture.mark = snapped.mark;
		}

		item.points[gesture.index] = [at.x, at.y];
		draw_fit(item);
		map_draw_items([item]);
		return ;
	}

	if (gesture.kind === "rotate")
	{
		const	item = gesture.item;
		var		turn = gesture.origin + (Math.atan2(world.y - gesture.center.y, world.x - gesture.center.x) - gesture.start) * 180 / Math.PI;

		if (!gesture.kept)
		{
			history_keep();
			gesture.kept = true;
		}

		/* SHIFT: IN 15 DEGREE STEPS; ELSE IT CATCHES ON THE STRAIGHT ONES */
		if (event.shiftKey)
			turn = Math.round(turn / 15) * 15;
		else if (Math.abs(turn - Math.round(turn / 90) * 90) < 2)
			turn = Math.round(turn / 90) * 90;

		turn = ((turn % 360) + 540) % 360 - 180;
		item.rotate = Math.round(turn * 10) / 10;

		if (!item.rotate)
			delete item.rotate;

		/*
		** WHAT IT CARRIES TURNS AROUND ITS MIDDLE BY AS MUCH: LINES AND FRAMES
		** TURN; OBJECTS AND TEXTS ONLY MOVE (THEY STAY UPRIGHT); CABLE BENDS GO ALONG.
		*/
		const	delta = (item.rotate || 0) - gesture.origin;
		const	moved = [item];

		gesture.held.forEach(
			function(one)
			{
				const	thing = one.item;

				if (thing.kind === "draw")
				{
					thing.points = one.points.map(function(p) { const at = rot_point({x: p[0], y: p[1]}, gesture.center, delta); return ([Math.round(at.x * 10) / 10, Math.round(at.y * 10) / 10]); });
					draw_fit(thing);
				}
				else
				{
					const	at = rot_point({x: one.x + thing.w / 2, y: one.y + thing.h / 2}, gesture.center, delta);

					thing.x = Math.round((at.x - thing.w / 2) * 10) / 10;
					thing.y = Math.round((at.y - thing.h / 2) * 10) / 10;

					if (thing.kind === "room")
					{
						thing.rotate = Math.round((((one.rotate + delta) % 360 + 540) % 360 - 180) * 10) / 10;

						if (!thing.rotate)
							delete thing.rotate;
					}
				}

				moved.push(thing);
			}
		);
		gesture.pivots.forEach(
			function(one)
			{
				const	at = rot_point({x: one.x, y: one.y}, gesture.center, delta);

				one.link.points[one.index] = [Math.round(at.x * 10) / 10, Math.round(at.y * 10) / 10];
			}
		);

		/* THE CURSOR KEEPS POINTING THE WAY OF THE CORNER THAT WAS TAKEN */
		viewport.style.cursor = cursor_css("rotate", cursor_facing({angle: item.rotate || 0}, gesture.corner));
		map_draw_items(moved);
		return ;
	}

	if (gesture.kind === "radius")
	{
		const	item = gesture.item;
		const	c = {x: item.x + item.w / 2, y: item.y + item.h / 2};
		const	local = rot_point(world, c, -(item.rotate || 0));
		const	corner = {x: gesture.sx > 0 ? item.x : item.x + item.w, y: gesture.sy > 0 ? item.y : item.y + item.h};
		const	pulled = ((local.x - corner.x) * gesture.sx + (local.y - corner.y) * gesture.sy) / 2;

		if (!gesture.kept)
		{
			history_keep();
			gesture.kept = true;
		}

		item.radius = Math.round(clamp(pulled, 0, Math.min(item.w, item.h) / 2));

		if (!item.radius)
			delete item.radius;

		map_draw_items([item]);
		return ;
	}

	/*
	** A CORNER OF A FRAME'S SHAPE: IT SNAPS AS A FRAME'S EDGE DOES, TO THE EDGES, MIDDLES
	** AND CORNERS OF THE OTHERS, AND TO ITS OWN FRAME'S OTHER CORNERS (SHIFT: STRAIGHT
	** FROM WHERE IT WAS, CTRL: FREE)
	*/
	if (gesture.kind === "vertex")
	{
		const	points = gesture.points.map(function(one) { return ({x: one.x, y: one.y}); });
		const	picked = ed.shape_picked;
		var		at = {x: world.x, y: world.y};

		/* A CLICK IS NOT A DRAG */
		if (!gesture.kept)
		{
			if (Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) < 2)
				return ;

			history_keep();
			gesture.kept = true;
		}

		gesture.guides = [];

		/* SEVERAL: ALL BY THE SAME, AND WHICHEVER OF THEM IS NEAR SOMETHING SNAPS */
		if (picked.length > 1)
		{
			const	first = gesture.points[gesture.index];
			const	to = {x: first.x + world.x - gesture.from.x, y: first.y + world.y - gesture.from.y};
			const	straight = event.shiftKey ? angle_lock(first, to) : to;
			const	by = {x: straight.x - first.x, y: straight.y - first.y};

			if (!event.shiftKey && !event.ctrlKey)
				corners_snap(gesture, by);

			picked.forEach(
				function(index)
				{
					if (points[index])
						points[index] = {x: Math.round((points[index].x + by.x) * 10) / 10, y: Math.round((points[index].y + by.y) * 10) / 10};
				}
			);
			frame_set_world_points(gesture.item, points);
			map_draw_items([gesture.item]);
			return ;
		}

		gesture.join = event.ctrlKey ? -1 : corner_join(gesture, world);

		/* OVER THE CORNER NEXT TO IT: ON IT, AND ONE WITH IT WHEN IT IS LET GO */
		if (gesture.join >= 0)
			at = gesture.points[gesture.join];
		else if (event.shiftKey)
			at = angle_lock(gesture.points[gesture.index], at);
		else if (!event.ctrlKey)
		{
			const	skip = [gesture.item.id];
			const	own = points.filter(function(one, index) { return (index !== gesture.index); });

			at = {x: axis_snap(at.x, "x", skip, at.y, own).v, y: axis_snap(at.y, "y", skip, at.x, own).v};

			/* THE GUIDES END AT THE CORNER, WHERE IT IS NOW */
			gesture.guides = [axis_snap(at.x, "x", skip, at.y, own).guide, axis_snap(at.y, "y", skip, at.x, own).guide].filter(Boolean);
		}

		points[gesture.index] = {x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10};
		frame_set_world_points(gesture.item, points);
		map_draw_items([gesture.item]);
		return ;
	}

	if (gesture.kind === "resize")
	{
		const	item = gesture.item;
		const	origin = gesture.origin;
		const	turned = rot_point({x: world.x - gesture.start.x, y: world.y - gesture.start.y}, {x: 0, y: 0}, -gesture.angle);
		const	dx = turned.x;
		const	dy = turned.y;
		var		x = origin.x;
		var		y = origin.y;
		var		w = origin.w;
		var		h = origin.h;

		if (!gesture.kept)
		{
			history_keep();
			gesture.kept = true;
		}

		if (gesture.hit.indexOf("e") >= 0)
			w = origin.w + dx;

		if (gesture.hit.indexOf("w") >= 0)
		{
			w = origin.w - dx;
			x = origin.x + dx;
		}

		if (gesture.hit.indexOf("s") >= 0)
			h = origin.h + dy;

		if (gesture.hit.indexOf("n") >= 0)
		{
			h = origin.h - dy;
			y = origin.y + dy;
		}

		if ((event.shiftKey || item.kind === "object") && item.kind !== "draw")
		{
			const	ratio = origin.w / origin.h;

			if (gesture.hit === "n" || gesture.hit === "s")
				w = h * ratio;
			else
				h = w / ratio;

			if (gesture.hit.indexOf("n") >= 0)
				y = origin.y + origin.h - h;

			if (gesture.hit.indexOf("w") >= 0)
				x = origin.x + origin.w - w;
		}

		if (item.kind === "draw")
		{
			/* A DRAWING STRETCHES: ITS POINTS SCALE WITH ITS BOX (A FLAT LINE STAYS FLAT) */
			const	sx = origin.w > 1 ? Math.max(1, w) / origin.w : 1;
			const	sy = origin.h > 1 ? Math.max(1, h) / origin.h : 1;

			item.points = gesture.points.map(function(one) { return ([Math.round((x + (one[0] - origin.x) * sx) * 10) / 10, Math.round((y + (one[1] - origin.y) * sy) * 10) / 10]); });
			draw_fit(item);
			map_draw_items([item]);
			return ;
		}

		/* THE EDGES BEING PULLED SNAP TO THE OTHERS' EDGES AND MIDDLES (NOT TURNED, NOT KEEPING ITS RATIO; CTRL: FREE) */
		gesture.guides = [];

		if (!gesture.angle && !event.shiftKey && !event.ctrlKey && item.kind !== "object")
		{
			const	skip = [item.id];

			if (gesture.hit.indexOf("e") >= 0)
			{
				const	one = axis_snap(x + w, "x", skip, y + h / 2);

				w = one.v - x;
				gesture.guides.push(one.guide);
			}

			if (gesture.hit.indexOf("w") >= 0)
			{
				const	one = axis_snap(x, "x", skip, y + h / 2);

				w += x - one.v;
				x = one.v;
				gesture.guides.push(one.guide);
			}

			if (gesture.hit.indexOf("s") >= 0)
			{
				const	one = axis_snap(y + h, "y", skip, x + w / 2);

				h = one.v - y;
				gesture.guides.push(one.guide);
			}

			if (gesture.hit.indexOf("n") >= 0)
			{
				const	one = axis_snap(y, "y", skip, x + w / 2);

				h += y - one.v;
				y = one.v;
				gesture.guides.push(one.guide);
			}

			gesture.guides = gesture.guides.filter(Boolean);
		}

		w = Math.max(16, Math.round(w));
		h = Math.max(16, Math.round(h));
		x = Math.round(Math.min(x, origin.x + origin.w - 16));
		y = Math.round(Math.min(y, origin.y + origin.h - 16));

		/* A TURNED FRAME: THE CORNER ACROSS STAYS WHERE IT IS ON THE MAP */
		if (gesture.angle)
		{
			const	c0 = {x: origin.x + origin.w / 2, y: origin.y + origin.h / 2};
			const	c1 = rot_point({x: x + w / 2, y: y + h / 2}, c0, gesture.angle);

			x = Math.round((c1.x - w / 2) * 10) / 10;
			y = Math.round((c1.y - h / 2) * 10) / 10;
		}

		item.w = w;
		item.h = h;
		item.x = x;
		item.y = y;
		map_draw_items([item]);
		return ;
	}

	/* A BOX DRAWN WHILE A FRAME'S SHAPE IS EDITED: THE CORNERS IN IT ARE PICKED */
	if (gesture.kind === "corners" && item_of(ed.shape_edit))
	{
		gesture.now = point;
		gesture.dragged = gesture.dragged || Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) >= 3;
		ed.shape_picked = gesture.base.slice();
		frame_points_world(item_of(ed.shape_edit)).map(to_screen).forEach(
			function(one, index)
			{
				if (
					ed.shape_picked.indexOf(index) < 0 &&
					(one.x - gesture.start.x) * (one.x - point.x) <= 0 &&
					(one.y - gesture.start.y) * (one.y - point.y) <= 0
				)
					ed.shape_picked.push(index);
			}
		);
		overlay_draw();
		return ;
	}

	if (gesture.kind === "marquee")
	{
		gesture.now = point;

		const	a = to_world(gesture.start);
		const	box = {
			x: Math.min(a.x, world.x),
			y: Math.min(a.y, world.y),
			w: Math.abs(world.x - a.x),
			h: Math.abs(world.y - a.y)
		};
		const	inside = current_map().items.filter(
			function(item)
			{
				const	b = item_box(item);

				if (item.locked)
					return (false);

				if (item.kind === "room")
					return (b.x >= box.x && b.y >= box.y && b.x + b.w <= box.x + box.w && b.y + b.h <= box.y + box.h);

				return (b.x < box.x + box.w && b.x + b.w > box.x && b.y < box.y + box.h && b.y + b.h > box.y);
			}
		).map(function(item) { return (item.id); });

		ed.selection = gesture.base.concat(inside.filter(function(id) { return (gesture.base.indexOf(id) < 0); }));
		overlay_draw();
		return ;
	}

	if (gesture.kind === "draw_room")
	{
		/* ITS OTHER CORNER SNAPS TOO (CTRL: FREE); SHIFT: A SQUARE */
		const	snapped = event.ctrlKey ? {x: Math.round(world.x), y: Math.round(world.y), guides: []} : point_axis_snap(world, []);
		var		end = {x: snapped.x, y: snapped.y};

		if (event.shiftKey)
		{
			const	side = Math.max(Math.abs(end.x - gesture.start_world.x), Math.abs(end.y - gesture.start_world.y));

			end = {x: gesture.start_world.x + (end.x < gesture.start_world.x ? -side : side), y: gesture.start_world.y + (end.y < gesture.start_world.y ? -side : side)};
		}

		gesture.now_world = end;
		gesture.guides = snapped.guides;
		overlay_draw();
		return ;
	}

	if (gesture.kind === "draw_line")
	{
		const	end = {x: Math.round(world.x), y: Math.round(world.y)};

		/* SHIFT: 8 DIRECTIONS; CTRL: NO SNAPPING; ELSE IT SNAPS (POINTS, THEN X / Y) */
		gesture.guides = [];
		gesture.mark = null;

		if (event.shiftKey && event.ctrlKey)
			gesture.b = angle_lock(gesture.a, end);
		else if (event.shiftKey)
		{
			/* 8 DIRECTIONS, AND STILL SNAPS ALONG THAT DIRECTION */
			const	snapped = ray_snap(gesture.a, angle_lock(gesture.a, end));

			gesture.b = {x: snapped.x, y: snapped.y};
			gesture.guides = snapped.guides;
			gesture.mark = snapped.mark;
		}
		else if (event.ctrlKey)
			gesture.b = end;
		else
		{
			const	snapped = point_snap(world, [], gesture.a);

			gesture.b = {x: snapped.x, y: snapped.y};
			gesture.guides = snapped.guides;
			gesture.mark = snapped.mark;
		}

		overlay_draw();
		return ;
	}

	if (gesture.kind === "pencil")
	{
		const	pen = to_world(pencil_follow(gesture.follow, point, event.timeStamp));
		const	last = gesture.points[gesture.points.length - 1];

		gesture.end = [world.x, world.y];

		if (Math.hypot(pen.x - last[0], pen.y - last[1]) * ed.cam.z < 1.5)
			return ;

		gesture.points.push([pen.x, pen.y]);
		overlay_draw();
		return ;
	}

	if (gesture.kind === "pivot")
	{
		const	link = gesture.link;
		const	before = gesture.index > 0 ? link.points[gesture.index - 1] : null;
		const	from = item_of(link.from);
		const	previous = before ? {x: before[0], y: before[1]} : (from ? {x: from.x + from.w / 2, y: from.y + from.h / 2} : {x: world.x, y: world.y});
		var		at = {x: Math.round(world.x), y: Math.round(world.y)};

		if (!gesture.kept && Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) >= 4)
		{
			history_keep();
			gesture.kept = true;
		}

		if (event.shiftKey)
			at = angle_lock(previous, at);

		if (!gesture.kept && Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) < 4)
			return ;

		gesture.together.forEach(
			function(one)
			{
				one.link.points[one.index] = [at.x, at.y];

				if (ed.link_nodes[one.link.id])
					link_node_update(one.link, ed.link_nodes[one.link.id]);
			}
		);
		ed.point = {x: at.x, y: at.y, tip: gesture.found.tip};
		overlay_draw();
	}
}

function
	on_pointer_up(event)
{
	const	gesture = ed.gesture;

	ed.gesture = null;
	viewport.classList.remove("grabbing");

	if (!gesture)
		return ;

	/* A CLICK (NO DRAG) ON A FRAME IN THE PICKED ONE: NOW IT IS PICKED */
	if (gesture.kind === "press" && gesture.click)
	{
		select(gesture.click.locked ? [] : [gesture.click.id], false);
		return ;
	}

	/* A CLICK (NO DRAG) ON A LOOSE END: THE CABLE GOES ON FROM THERE */
	if (gesture.kind === "pivot" && !gesture.kept)
	{
		if (gesture.found.tip)
			link_drawing_from_point(gesture.found);
		else
			select_link(gesture.link.id);

		return ;
	}

	/* DROPPED ON THE CORNER NEXT TO IT: THE TWO ARE ONE */
	if (gesture.kind === "vertex" && gesture.join >= 0)
	{
		frame_set_world_points(gesture.item, gesture.points.filter(function(one, index) { return (index !== gesture.index); }));
		ed.shape_picked = [gesture.join - (gesture.join > gesture.index ? 1 : 0)];
	}

	/* A CLICK ON ONE THAT WAS PICKED: ONLY IT, OR WITH SHIFT OR CTRL IT IS LET GO */
	if (gesture.kind === "vertex" && !gesture.kept)
	{
		if (gesture.had)
			ed.shape_picked = gesture.more ? ed.shape_picked.filter(function(one) { return (gesture.mine.indexOf(one) < 0); }) : gesture.mine;

		overlay_draw();
		return ;
	}

	if (gesture.kind === "corners")
	{
		if (gesture.away && !gesture.dragged)
			shape_edit(null);
		else
			overlay_draw();

		return ;
	}

	if (gesture.kind === "vertex" || (gesture.kind === "line_end" && gesture.kept))
	{
		mark_dirty();
		render_all();
		return ;
	}

	if ((gesture.kind === "rotate" || gesture.kind === "radius") && gesture.kept)
	{
		mark_dirty();
		render_all();
		return ;
	}

	if (gesture.kind === "move" || gesture.kind === "resize" || (gesture.kind === "pivot" && gesture.kept))
	{
		mark_dirty();
		render_all();
		return ;
	}

	if (gesture.kind === "draw_line" || gesture.kind === "pencil")
	{
		const	points = gesture.kind === "draw_line" ? [[gesture.a.x, gesture.a.y], [gesture.b.x, gesture.b.y]] : pencil_finish(gesture.points, gesture.end, 0.9 / ed.cam.z);
		const	length = points.reduce(function(sum, one, index) { return (index ? sum + Math.hypot(one[0] - points[index - 1][0], one[1] - points[index - 1][1]) : 0); }, 0);

		/* THE TOOL STAYS ON: DRAW THE NEXT ONE (ESC OR V TO STOP) */
		if (length < 3)
		{
			overlay_draw();
			return ;
		}

		change(
			function()
			{
				const	item = {id: uid(), kind: "draw", points: points, width: gesture.width};

				draw_fit(item);
				current_map().items.push(item);
			}
		);
		return ;
	}

	if (gesture.kind === "marquee")
	{
		selection_changed();
		return ;
	}

	if (gesture.kind === "draw_room")
	{
		const	a = gesture.start_world;
		const	b = gesture.now_world;
		var		room = {
			id: uid(),
			kind: "room",
			x: Math.round(Math.min(a.x, b.x)),
			y: Math.round(Math.min(a.y, b.y)),
			w: Math.round(Math.abs(b.x - a.x)),
			h: Math.round(Math.abs(b.y - a.y)),
			label: t(135),
			color: ROOM_COLORS[0]
		};

		if (room.w < 24 || room.h < 24)
		{
			room.x = Math.round(a.x);
			room.y = Math.round(a.y);
			room.w = 320;
			room.h = 220;
		}

		/* FRAMES GO UNDER EVERYTHING; A FRAME INSIDE A FRAME GOES OVER IT */
		change(function() { current_map().items.splice(current_map().items.filter(function(item) { return (item.kind === "room"); }).length, 0, room); });
		tool_set("move");
		select([room.id], false);
		setTimeout(function() { rename_item(room); }, 30);
		return ;
	}

}

function
	on_wheel(event)
{
	event.preventDefault();

	if (ed.gesture && ed.gesture.kind === "pan")
		return ;

	/* THE USER LEADS AGAIN */
	agent_follow(false);

	/* deltaMode: IN LINES, OR IN PAGES */
	const	unit = event.deltaMode === 1 ? 16 : (event.deltaMode === 2 ? viewport.clientHeight : 1);
	const	dx = event.deltaX * unit;
	const	dy = event.deltaY * unit;

	if (event.ctrlKey || event.metaKey)
		zoom_at(screen_point(event), Math.exp(-dy * GLIDE.speed));
	else if (event.shiftKey && !dx)
		camera_pan(dy * GLIDE.scroll, 0);
	else
		camera_pan(dx * GLIDE.scroll, dy * GLIDE.scroll);
}

/* A DOUBLE CLICK: AN OBJECT DOES WHAT ITS TYPE SAYS, A TEXT IS EDITED */
function
	on_double_click(event)
{
	const	hit = hit_test(event);

	/* ON A CABLE: ITS NAME RENAMES IT, ANYWHERE ELSE ADDS A BEND POINT THERE */
	if (hit.kind === "link" && !app.readonly)
	{
		if (hit.label)
			link_rename(link_of(hit.id));
		else
			link_bend_add(link_of(hit.id), to_world(screen_point(event)));

		return ;
	}

	if (hit.kind !== "item" || !hit.item)
		return ;

	/* IN A GROUP, A DOUBLE CLICK PICKS THE ONE LINE OR TEXT ALONE */
	if (hit.item.group && hit.item.kind !== "object" && ed.selection.length > 1)
	{
		select_one(hit.item.id);
		return ;
	}

	if (hit.item.kind === "object")
	{
		object_double_click(object_of(hit.item.object), {x: event.clientX, y: event.clientY});
		return ;
	}

	if (hit.item.locked || app.readonly)
		return ;

	/* A FRAME: ON ITS NAME, RENAME IT; ON ITS EDGE, EDIT ITS SHAPE */
	if (hit.item.kind === "room")
	{
		const	under = map_under(event);

		if (!(under && under.classList.contains("room_label")))
		{
			select([hit.item.id], false);
			shape_edit(hit.item);
			return ;
		}
	}

	rename_item(hit.item);
}

function
	on_context_menu(event)
{
	event.preventDefault();

	if (ed.drawing)
	{
		link_keep();
		return ;
	}

	const	hit = hit_test(event);
	const	items = [];

	if (hit.kind === "pivot" && !app.readonly)
	{
		menu_open(event.clientX, event.clientY, [{label: t(1183), icon: "trash", run: function() { change(function() { hit.link.points.splice(hit.index, 1); }); }}]);
		return ;
	}

	if (hit.kind === "link")
	{
		const	link = link_of(hit.id);

		select_link(hit.id);
		items.push({label: t(1180), icon: "edit", run: function() { link_rename(link); }});

		if ((link.points || []).length)
			items.push({label: t(1181), icon: "link", run: function() { change(function() { link.points = []; }); }});

		items.push("-");
		LINK_QUICK.forEach(
			function(kind)
			{
				items.push({label: local(CONNECTORS[kind].name), icon: "link", run: function() { change(function() { link_kind_set(link_of(hit.id), kind); }); }});
			}
		);
		items.push("-");
		items.push({label: t(136), icon: "trash", danger: true, keys: "Del", run: delete_selection});
		menu_open(event.clientX, event.clientY, items);
		return ;
	}

	/* A LOCKED ITEM: ITS MENU CAN ONLY UNLOCK IT */
	if (hit.kind === "item" && hit.item && hit.item.locked && !app.readonly)
	{
		select_exact([hit.item.id], false);
		menu_open(event.clientX, event.clientY, [{label: t(1310), icon: "unlock", keys: "Ctrl Shift L", run: lock_selection}]);
		return ;
	}

	if (hit.kind === "item" && hit.item)
	{
		if (ed.selection.indexOf(hit.item.id) < 0)
			select([hit.item.id], false);

		if (hit.item.kind === "object" && ed.selection.length === 1)
		{
			const	object = object_of(hit.item.object);

			action_menu_items(object).forEach(function(entry) { items.push(entry); });
			items.push({label: t(800), icon: "open", keys: "Enter", run: function() { object_window(object.id); }});

			/* ITS BRAND AND MODEL AS A VARIANT: THE SAME ONES LINK TO IT */
			if (!app.readonly && variant_can(object))
			{
				if (variant_linked(object))
					items.push({label: t(1348), icon: "unlock", run: function() { change(function() { variant_unlink(object); }); }});
				else
					items.push({label: t(1345), icon: "library", run: function() { variant_add(object); }});
			}

			items.push("-");
		}

		if (hit.item.kind === "object")
			items.push({label: t(1447) + "...", icon: "down", run: function() { export_menu(event.clientX, event.clientY, selected_items().filter(function(one) { return (one.kind === "object"); }).map(function(one) { return (object_of(one.object)); })); }});

		const	picked = selected_items();
		const	only_objects = picked.every(function(one) { return (one.kind === "object"); });

		if (picked.length > 1 && !(hit.item.group && picked.every(function(one) { return (one.group === hit.item.group); })))
			items.push({label: t(only_objects ? 1150 : 1195), icon: "library", keys: "Ctrl G", run: group_selection});

		if (picked.some(function(one) { return (one.group); }))
			items.push({label: t(1196), icon: "library", keys: "Ctrl Shift G", run: ungroup_selection});

		if (ed.selection.length === 1 && hit.item.kind === "object" && type_of(object_of(hit.item.object).type).meta.group)
			items.push({label: t(1151), icon: "library", keys: "Ctrl Shift G", run: ungroup_selection});

		if (hit.item.kind !== "draw")
			items.push({label: t(137), icon: "edit", keys: "F2", run: function() { rename_item(hit.item); }});

		/* A FRAME'S SHAPE, AND ITS TURN BACK TO STRAIGHT */
		if (hit.item.kind === "room" && ed.selection.length === 1 && !app.readonly)
		{
			items.push({label: t(1314), icon: "te_pen", keys: "Enter", run: function() { shape_edit(hit.item); }});

			if (hit.item.rotate || hit.item.shape)
				items.push({label: t(1315), icon: "room", run: function() { change(function() { delete hit.item.rotate; delete hit.item.shape; }); }});
		}

		if (!app.readonly)
			items.push({label: t(1309), icon: "lock", keys: "Ctrl Shift L", run: lock_selection});

		items.push({label: t(138), icon: "copy", keys: "Ctrl D", run: duplicate_selection});
		items.push({label: t(139), icon: "layers", keys: "Ctrl ]", run: function() { order_selection(true); }});
		items.push({label: t(146), icon: "layers", keys: "Ctrl [", run: function() { order_selection(false); }});
		items.push("-");

		/* WHAT IS IN A FRAME GOES WITH IT: OR ONLY THE FRAME */
		if (with_contents(selected_items()).length > selected_items().length)
			items.push({label: t(1699), icon: "room", danger: true, keys: "Alt Del", run: function() { delete_selection(true); }});

		items.push({label: t(136), icon: "trash", danger: true, keys: "Del", run: delete_selection});
		menu_open(event.clientX, event.clientY, items);
		return ;
	}

	items.push({label: t(147), icon: "plus", keys: "Ctrl V", run: paste});
	items.push({label: t(127), icon: "fit", keys: "Shift 1", run: zoom_fit});
	menu_open(event.clientX, event.clientY, items);
}

/* A TYPE DRAGGED FROM THE LIBRARY, OR AN OBJECT FROM A LIST, ONTO THE MAP */
function
	on_drop(event)
{
	const	type_id = event.dataTransfer.getData("qp/type");
	const	object_id = event.dataTransfer.getData("qp/object");

	if (!type_id && !object_id)
		return ;

	event.preventDefault();

	if (app.readonly)
		return ;

	const	world = to_world(screen_point(event));

	if (type_id)
		place_new_object(type_id, world);
	else
		place_object(object_id, world);
}

function
	editor_start()
{
	layer_draws.id = "layer_draws";
	layer_rooms.parentNode.insertBefore(layer_draws, layer_links);
	viewport.addEventListener("pointerdown", on_pointer_down);
	viewport.addEventListener("mousedown", function(event) { if (event.button === 1) event.preventDefault(); });
	viewport.addEventListener("pointermove", on_pointer_move);
	viewport.addEventListener("pointerup", on_pointer_up);
	viewport.addEventListener("pointercancel", on_pointer_up);
	viewport.addEventListener("wheel", on_wheel, {passive: false});
	viewport.addEventListener("dblclick", on_double_click);
	viewport.addEventListener("contextmenu", on_context_menu);
	viewport.addEventListener(
		"pointerleave",
		function()
		{
			ed.pointer = null;
			link_light(null);

			if (ed.hover)
			{
				ed.hover = null;
				overlay_draw();
			}
		}
	);
	viewport.addEventListener(
		"dragover",
		function(event)
		{
			if (event.dataTransfer.types.indexOf("qp/type") >= 0 || event.dataTransfer.types.indexOf("qp/object") >= 0)
			{
				event.preventDefault();
				event.dataTransfer.dropEffect = "copy";
			}
		}
	);
	viewport.addEventListener("drop", on_drop);
	document.querySelectorAll(".tool[data-tool]").forEach(
		function(node)
		{
			node.addEventListener("click", function() { tool_set(node.dataset.tool); });
		}
	);
	DOM.GET.ID("undo_button").addEventListener("click", undo);
	DOM.GET.ID("redo_button").addEventListener("click", redo);
	DOM.GET.ID("zoom_fit").addEventListener("click", function() { zoom_fit(); });
	zoom_value.addEventListener("click", zoom_full);
	new ResizeObserver(function() { overlay_draw(); }).observe(viewport);
	tool_set("move");
}
