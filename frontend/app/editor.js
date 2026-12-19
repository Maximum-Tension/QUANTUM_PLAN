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
# : License - MIT       :: Update - 2026/12/19 : #    ::::!!!1!!1!!!1!!!::     #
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
const	layer_rooms = DOM.GET.ID("layer_rooms");
const	layer_links = DOM.GET.ID("layer_links");
const	layer_items = DOM.GET.ID("layer_items");
const	overlay_svg = DOM.GET.ID("overlay");
const	grid_pattern = DOM.GET.ID("grid_dots");
const	grid_rect = DOM.GET.ID("grid");
const	zoom_value = DOM.GET.ID("zoom_value");
const	empty_hint = DOM.GET.ID("empty_hint");
const	SVG_NS = "http://www.w3.org/2000/svg";

const	SNAP_PX = 6; /* HOW NEAR (SCREEN PIXELS) AN EDGE SNAPS */
const	HANDLE_PX = 8;
const	ROOM_COLORS = [
	"#8E93A0", "#F5B731", "#E0762E", "#E5484D", "#D16BD9", "#7B6CF6",
	"#3D8BFF", "#2FBFAE", "#4CD486"
];
const	LINK_KINDS = ["ethernet", "fiber", "wifi", "vpn", "power", "phone"];

const	ed = {
	cam: {x: 0, y: 0, z: 1},
	cams: {}, /* EACH MAP'S CAMERA, WHILE THE PROJECT IS OPEN */
	tool: "move",
	space: false,
	selection: [],
	link: null, /* THE SELECTED LINK'S ID */
	hover: null,
	gesture: null,
	clipboard: null,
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

function
	camera_apply()
{
	const	z = ed.cam.z;

	camera_g.setAttribute("transform", "translate(" + ed.cam.x + " " + ed.cam.y + ") scale(" + z + ")");
	grid_pattern.setAttribute("patternTransform", "translate(" + ed.cam.x + " " + ed.cam.y + ") scale(" + z + ")");
	grid_rect.style.display = z < 0.35 ? "none" : "";
	zoom_value.textContent = Math.round(z * 100) + "%";
	ed.cams[app.map_id] = {x: ed.cam.x, y: ed.cam.y, z: z};
	overlay_draw();
}

/* ZOOMS BY FACTOR, KEEPING THE SCREEN POINT WHERE IT IS */
function
	zoom_at(point, factor)
{
	const	before = to_world(point);

	ed.cam.z = clamp(ed.cam.z * factor, 0.05, 8);
	ed.cam.x = point.x - before.x * ed.cam.z;
	ed.cam.y = point.y - before.y * ed.cam.z;
	camera_apply();
}

function
	zoom_center(factor)
{
	zoom_at({x: viewport.clientWidth / 2, y: viewport.clientHeight / 2}, factor);
}

/* THE WHOLE BOX ON THE SCREEN, WITH A MARGIN; NOTHING: THE MIDDLE AT 100% */
function
	zoom_to(box)
{
	const	margin = 80;
	const	width = viewport.clientWidth;
	const	height = viewport.clientHeight;

	if (!box || box.w <= 0 || box.h <= 0)
	{
		ed.cam = {x: width / 2, y: height / 2, z: 1};
		camera_apply();
		return ;
	}

	ed.cam.z = clamp(
		Math.min((width - margin * 2) / box.w, (height - margin * 2) / box.h),
		0.05,
		2
	);
	ed.cam.x = width / 2 - (box.x + box.w / 2) * ed.cam.z;
	ed.cam.y = height / 2 - (box.y + box.h / 2) * ed.cam.z;
	camera_apply();
}

function
	zoom_fit()
{
	const	map = current_map();

	zoom_to(map ? bounds_of(map.items) : null);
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
	if (ed.cams[app.map_id])
	{
		ed.cam = Object.assign({}, ed.cams[app.map_id]);
		camera_apply();
	}
	else
		zoom_fit();
}

/* ****************************** DRAWING ******************************* */

function
	svg(tag, attributes)
{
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
		group.appendChild(svg("rect", {class: "room_fill", rx: 10}));
		group.appendChild(svg("rect", {class: "room_hit", rx: 10, fill: "none", stroke: "transparent", "stroke-width": 10, style: "pointer-events: stroke"}));
		group.appendChild(svg("text", {class: "room_label", style: "pointer-events: auto"}));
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
	group.setAttribute("transform", "translate(" + item.x + " " + item.y + ")");

	if (item.kind === "room")
	{
		const	color = item.color || ROOM_COLORS[0];
		const	fill = group.children[0];
		const	hit = group.children[1];
		const	label = group.children[2];

		fill.setAttribute("width", item.w);
		fill.setAttribute("height", item.h);
		fill.setAttribute("fill", color);
		fill.setAttribute("fill-opacity", "0.06");
		fill.setAttribute("stroke", color);
		fill.setAttribute("stroke-opacity", "0.45");
		hit.setAttribute("width", item.w);
		hit.setAttribute("height", item.h);
		label.setAttribute("x", 16);
		label.setAttribute("y", 28);
		label.setAttribute("font-size", 14);
		label.style.fill = color;
		label.textContent = (item.label || "").toUpperCase();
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

	label.setAttribute("x", item.w / 2);
	label.setAttribute("y", item.h + 16);
	label.setAttribute("font-size", 12);
	label.textContent = object_label(object);
	sub.setAttribute("x", item.w / 2);
	sub.setAttribute("y", item.h + 30);
	sub.setAttribute("font-size", 10.5);
	sub.textContent = object ? object_sub(object) : "";
}

/* WHERE A LINE FROM AN ITEM'S CENTRE TOWARD (TX, TY) LEAVES ITS BOX */
function
	edge_point(item, tx, ty)
{
	const	cx = item.x + item.w / 2;
	const	cy = item.y + item.h / 2;
	const	dx = tx - cx;
	const	dy = ty - cy;
	const	half_w = item.w / 2 + 6;
	const	half_h = item.h / 2 + 6;

	if (dx === 0 && dy === 0)
		return ({x: cx, y: cy});

	const	scale = Math.min(
		dx !== 0 ? half_w / Math.abs(dx) : Infinity,
		dy !== 0 ? half_h / Math.abs(dy) : Infinity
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

function
	link_node_update(link, group)
{
	const	a = item_of(link.from);
	const	b = item_of(link.to);

	if (!a || !b)
	{
		group.style.display = "none";
		return ;
	}

	const	path = link_path(link, a, b);

	group.style.display = "";
	group.setAttribute("class", "link kind_" + (link.kind || "ethernet") + (ed.link === link.id ? " selected" : ""));
	group.children[0].setAttribute("d", path.d);
	group.children[1].setAttribute("d", path.d);
	group.children[2].setAttribute("cx", path.a.x);
	group.children[2].setAttribute("cy", path.a.y);
	group.children[3].setAttribute("cx", path.b.x);
	group.children[3].setAttribute("cy", path.b.y);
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

			if (item.kind === "room")
				layer_rooms.appendChild(node);
			else
				layer_items.appendChild(node);

			item_node_update(item, node);
			seen[item.id] = true;
		}
	);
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
				node = svg("g", {"data-link": link.id});
				node.appendChild(svg("path", {class: "link_line"}));
				node.appendChild(svg("path", {class: "link_hit", style: "pointer-events: stroke"}));
				node.appendChild(svg("circle", {r: 2.5}));
				node.appendChild(svg("circle", {r: 2.5}));
				ed.link_nodes[link.id] = node;
				layer_links.appendChild(node);
			}

			link_node_update(link, node);
			seen_links[link.id] = true;
		}
	);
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
	overlay_draw();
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

/* THE EIGHT HANDLES OF A SCREEN BOX: [{x, y, hit: "nw" ...}] */
function
	handles_of(box)
{
	const	x = [box.x, box.x + box.w / 2, box.x + box.w];
	const	y = [box.y, box.y + box.h / 2, box.y + box.h];

	return ([
		{x: x[0], y: y[0], hit: "nw"}, {x: x[1], y: y[0], hit: "n"},
		{x: x[2], y: y[0], hit: "ne"}, {x: x[2], y: y[1], hit: "e"},
		{x: x[2], y: y[2], hit: "se"}, {x: x[1], y: y[2], hit: "s"},
		{x: x[0], y: y[2], hit: "sw"}, {x: x[0], y: y[1], hit: "w"}
	]);
}

function
	overlay_draw()
{
	const	gesture = ed.gesture;

	overlay_svg.innerHTML = "";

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

	if (items.length)
	{
		const	box = screen_box(bounds_of(items.map(item_box)));
		const	single = items.length === 1 && items[0].kind !== "text";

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

		if (single && (!gesture || gesture.kind === "resize"))
		{
			handles_of(box).forEach(
				function(handle)
				{
					overlay_svg.appendChild(svg("rect", {
						class: "ov_handle",
						x: handle.x - HANDLE_PX / 2,
						y: handle.y - HANDLE_PX / 2,
						width: HANDLE_PX,
						height: HANDLE_PX,
						rx: 1.5
					}));
				}
			);
		}

		if (!gesture || gesture.kind === "resize" || gesture.kind === "move")
		{
			const	whole = bounds_of(items);
			const	text = Math.round(whole.w) + " × " + Math.round(whole.h);
			const	group = svg("g", {class: "ov_size"});
			const	width = text.length * 6.6 + 12;

			group.appendChild(svg("rect", {x: box.x + box.w / 2 - width / 2, y: box.y + box.h + 8, width: width, height: 18, rx: 4}));

			const	label = svg("text", {x: box.x + box.w / 2, y: box.y + box.h + 21, "text-anchor": "middle"});

			label.textContent = text;
			group.appendChild(label);
			overlay_svg.appendChild(group);
		}
	}

	if (gesture && gesture.kind === "marquee")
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
			height: Math.abs(b.y - a.y),
			rx: 8
		}));
	}

	if (gesture && gesture.kind === "link")
	{
		const	from = item_of(gesture.from);
		const	start = to_screen({x: from.x + from.w / 2, y: from.y + from.h / 2});

		overlay_svg.appendChild(svg("path", {class: "ov_link", d: "M" + start.x + " " + start.y + "L" + gesture.now.x + " " + gesture.now.y}));

		if (gesture.target)
		{
			const	box = screen_box(item_box(item_of(gesture.target)));

			overlay_svg.appendChild(svg("rect", {class: "ov_target", x: box.x, y: box.y, width: box.w, height: box.h, rx: 6}));
		}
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

/* THE BOX AN ITEM TAKES WITH ITS NAME UNDER IT (WHAT THE OUTLINE SHOWS) */
function
	item_box(item)
{
	if (item.kind === "object")
		return ({x: item.x - 6, y: item.y - 6, w: item.w + 12, h: item.h + 12});

	return ({x: item.x, y: item.y, w: item.w, h: item.h});
}

/* ****************************** SELECTION ***************************** */

function
	select(ids, add)
{
	if (add)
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
	else
		ed.selection = ids.slice();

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
	map_draw();
	layers_draw();
	inspector_draw();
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

function
	tool_set(name)
{
	ed.tool = name;
	document.querySelectorAll(".tool[data-tool]").forEach(
		function(node)
		{
			DOM.CLASS[node.dataset.tool === name ? "ADD" : "REMOVE"](node, "active");
		}
	);
	viewport.className = "viewport tool_" + name;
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
	const	items = selected_items().filter(function(item) { return (item.kind === "object"); });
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

/* THE OPPOSITE: WHAT IS IN THE SELECTED GROUP STANDS ON THE MAP AGAIN */
function
	ungroup_selection()
{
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
*/
async function
	delete_selection()
{
	const	map = current_map();
	const	items = selected_items();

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
}

/*
** A COPY OF THE SELECTION, MOVED BY (DX, DY). A DUPLICATED OBJECT IS A NEW
** OBJECT WITH THE SAME FIELDS (A SECOND PC LIKE THIS ONE), NOT A SECOND
** PLACE OF THE SAME ONE. LINKS BETWEEN COPIED ITEMS ARE COPIED TOO.
*/
function
	duplicate_items(items, dx, dy, keep)
{
	const	map = current_map();
	const	twins = {};
	const	made = [];

	change(
		function()
		{
			items.forEach(
				function(item)
				{
					const	copy = JSON.parse(JSON.stringify(item));

					copy.id = uid();
					copy.x += dx;
					copy.y += dy;

					if (item.kind === "object" && object_of(item.object))
					{
						const	source = object_of(item.object);
						const	object = object_new(source.type, source.parent);

						object.fields = JSON.parse(JSON.stringify(source.fields));
						delete object.fields.hostname;
						delete object.fields.ip;
						delete object.fields.mac;
						delete object.fields.serial;
						copy.object = object.id;
					}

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
						map.links.push(copy);
					}
				}
			);
		},
		keep
	);
	select(made.map(function(item) { return (item.id); }), false);
	return (made);
}

function
	copy_selection()
{
	const	items = selected_items();
	const	map = current_map();

	if (!items.length)
		return ;

	const	ids = items.map(function(item) { return (item.id); });

	ed.clipboard = {
		items: JSON.parse(JSON.stringify(items)),
		links: JSON.parse(JSON.stringify(map.links.filter(function(link) { return (ids.indexOf(link.from) >= 0 && ids.indexOf(link.to) >= 0); }))),
		objects: items.filter(function(item) { return (item.kind === "object"); }).map(function(item) { return (JSON.parse(JSON.stringify(object_of(item.object)))); })
	};
}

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
	const	made = [];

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

					if (item.kind === "object")
					{
						const	original = clip.objects.find(function(object) { return (object.id === source.object); });
						const	object = object_new(original ? original.type : "desktop_pc", null);

						if (original)
						{
							object.fields = JSON.parse(JSON.stringify(original.fields));
							delete object.fields.hostname;
							delete object.fields.ip;
							delete object.fields.mac;
							delete object.fields.serial;
						}

						item.object = object.id;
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
					map.links.push(link);
				}
			);
		}
	);
	select(made.map(function(item) { return (item.id); }), false);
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
		}
	);
}

function
	nudge(dx, dy)
{
	const	items = selected_items();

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
				}
			);
		}
	);
}

/* ALIGN: "left", "center", "right", "top", "middle", "bottom", "h", "v" */
function
	align_selection(how)
{
	const	items = selected_items();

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
						item[key] = Math.round(at);
						at += item[size] + gap;
					}
				);
				return ;
			}

			items.forEach(
				function(item)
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
			);
		}
	);
}

/* EDITS A ROOM'S OR A LABEL'S TEXT IN PLACE, OR AN OBJECT'S NAME */
function
	rename_item(item)
{
	const	node = ed.nodes[item.id];

	if (!node)
		return ;

	const	text_node = node.querySelector(item.kind === "object" ? ".item_label" : "text");
	const	rect = text_node.getBoundingClientRect();
	var		value = item.label || "";

	if (item.kind === "object")
		value = object_of(item.object) ? object_of(item.object).name : "";

	edit_in_place(
		{left: rect.left - 8, top: rect.top - 6, width: rect.width + 16, height: rect.height + 12},
		value,
		item.kind === "text" ? (item.font || 16) * ed.cam.z : 13,
		function(text)
		{
			change(
				function()
				{
					if (item.kind === "object")
						object_of(item.object).name = text;
					else
						item.label = text;
				}
			);
		}
	);
}

/* *************************** THE GESTURES ***************************** */

/* THE ITEM, LINK OR HANDLE UNDER THE MOUSE */
function
	hit_test(event)
{
	const	point = screen_point(event);
	const	items = selected_items();

	if (items.length === 1 && items[0].kind !== "text")
	{
		const	box = screen_box(item_box(items[0]));
		const	found = handles_of(box).find(
			function(handle)
			{
				return (Math.abs(handle.x - point.x) <= HANDLE_PX && Math.abs(handle.y - point.y) <= HANDLE_PX);
			}
		);

		if (found)
			return ({kind: "handle", hit: found.hit, item: items[0]});
	}

	/* THE ELEMENT REALLY UNDER THE MOUSE: WITH THE POINTER CAPTURED EVERY EVENT NAMES THE VIEWPORT */
	const	under = document.elementFromPoint(event.clientX, event.clientY);
	const	target = under && under.closest && viewport.contains(under) ? under.closest("[data-id], [data-link]") : null;

	if (!target)
		return ({kind: "empty"});

	if (target.dataset.link)
		return ({kind: "link", id: target.dataset.link});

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

function
	on_pointer_down(event)
{
	if (!app.doc)
		return ;

	menu_close();
	viewport.focus();

	const	point = screen_point(event);
	const	world = to_world(point);

	if (event.button === 1 || (event.button === 0 && (ed.space || ed.tool === "hand")))
	{
		event.preventDefault();
		ed.gesture = {kind: "pan", start: point, cam: Object.assign({}, ed.cam)};
		viewport.classList.add("grabbing");
		viewport.setPointerCapture(event.pointerId);
		return ;
	}

	if (event.button !== 0)
		return ;

	viewport.setPointerCapture(event.pointerId);

	if (app.readonly && ed.tool !== "move")
		tool_set("move");

	if (ed.tool === "room")
	{
		ed.gesture = {kind: "draw_room", start_world: world, now_world: world};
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

	if (ed.tool === "link")
	{
		if (hit.kind === "item" && hit.item && hit.item.kind === "object")
			ed.gesture = {kind: "link", from: hit.item.id, now: point, target: null};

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
			kept: false
		};
		return ;
	}

	if (hit.kind === "link")
	{
		select_link(hit.id);
		return ;
	}

	if (hit.kind === "item" && hit.item)
	{
		if (event.shiftKey)
			select([hit.item.id], true);
		else if (ed.selection.indexOf(hit.item.id) < 0)
			select([hit.item.id], false);

		if (ed.selection.indexOf(hit.item.id) < 0 || app.readonly)
			return ;

		ed.gesture = {
			kind: "press",
			start: point,
			start_world: world,
			alt: event.altKey,
			items: selected_items(),
			origins: selected_items().map(function(item) { return ({x: item.x, y: item.y}); })
		};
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

function
	on_pointer_move(event)
{
	const	point = screen_point(event);
	const	world = to_world(point);
	const	gesture = ed.gesture;

	ed.mouse_world = world;

	if (!gesture)
	{
		const	hit = hit_test(event);
		const	hover = hit.kind === "item" && hit.item ? hit.item.id : null;

		if (hover !== ed.hover)
		{
			ed.hover = hover;
			overlay_draw();
		}

		if (hit.kind === "handle")
			viewport.style.cursor = {n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize", nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize"}[hit.hit];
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
			gesture.origins = made.map(function(item) { return ({x: item.x, y: item.y}); });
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
			function(item)
			{
				item.x = Math.round(item.x + snapped.dx);
				item.y = Math.round(item.y + snapped.dy);
			}
		);
		gesture.guides = snapped.guides;
		map_draw_items(gesture.items);
		return ;
	}

	if (gesture.kind === "resize")
	{
		const	item = gesture.item;
		const	origin = gesture.origin;
		const	dx = world.x - gesture.start.x;
		const	dy = world.y - gesture.start.y;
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

		if (event.shiftKey || item.kind === "object")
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

		item.w = Math.max(16, Math.round(w));
		item.h = Math.max(16, Math.round(h));
		item.x = Math.round(Math.min(x, origin.x + origin.w - 16));
		item.y = Math.round(Math.min(y, origin.y + origin.h - 16));
		map_draw_items([item]);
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
		gesture.now_world = world;
		overlay_draw();
		return ;
	}

	if (gesture.kind === "link")
	{
		const	hit = hit_test(event);

		gesture.now = point;
		gesture.target = hit.kind === "item" && hit.item && hit.item.kind === "object" && hit.item.id !== gesture.from ? hit.item.id : null;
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

	if (gesture.kind === "move" || gesture.kind === "resize")
	{
		mark_dirty();
		render_all();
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

		change(function() { current_map().items.unshift(room); });
		tool_set("move");
		select([room.id], false);
		setTimeout(function() { rename_item(room); }, 30);
		return ;
	}

	if (gesture.kind === "link")
	{
		if (gesture.target)
		{
			var		made = null;

			change(
				function()
				{
					made = {id: uid(), from: gesture.from, to: gesture.target, kind: "ethernet", label: ""};
					current_map().links.push(made);
				}
			);
			select_link(made.id);
		}
		else
			overlay_draw();
	}
}

function
	on_wheel(event)
{
	event.preventDefault();

	if (event.ctrlKey || event.metaKey)
	{
		zoom_at(screen_point(event), Math.exp(-event.deltaY * 0.0025));
		return ;
	}

	if (event.shiftKey && !event.deltaX)
		ed.cam.x -= event.deltaY;
	else
	{
		ed.cam.x -= event.deltaX;
		ed.cam.y -= event.deltaY;
	}

	camera_apply();
}

/* A DOUBLE CLICK: AN OBJECT DOES WHAT ITS TYPE SAYS, A TEXT IS EDITED */
function
	on_double_click(event)
{
	const	hit = hit_test(event);

	if (hit.kind !== "item" || !hit.item)
		return ;

	if (hit.item.kind === "object")
	{
		object_double_click(object_of(hit.item.object), {x: event.clientX, y: event.clientY});
		return ;
	}

	if (!app.readonly)
		rename_item(hit.item);
}

function
	on_context_menu(event)
{
	event.preventDefault();

	const	hit = hit_test(event);
	const	items = [];

	if (hit.kind === "link")
	{
		select_link(hit.id);
		LINK_KINDS.forEach(
			function(kind)
			{
				items.push({label: t(140 + LINK_KINDS.indexOf(kind)), icon: "link", run: function() { change(function() { link_of(hit.id).kind = kind; }); }});
			}
		);
		items.push("-");
		items.push({label: t(136), icon: "trash", danger: true, keys: "Del", run: delete_selection});
		menu_open(event.clientX, event.clientY, items);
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
			items.push("-");
		}

		items.push({label: t(1175), icon: "down", run: function() { objects_export(selected_items().filter(function(one) { return (one.kind === "object"); }).map(function(one) { return (object_of(one.object)); })); }});

		if (ed.selection.length > 1)
			items.push({label: t(1150), icon: "library", keys: "Ctrl G", run: group_selection});

		if (ed.selection.length === 1 && hit.item.kind === "object" && type_of(object_of(hit.item.object).type).meta.group)
			items.push({label: t(1151), icon: "library", keys: "Ctrl Shift G", run: ungroup_selection});

		items.push({label: t(137), icon: "edit", keys: "F2", run: function() { rename_item(hit.item); }});
		items.push({label: t(138), icon: "copy", keys: "Ctrl D", run: function() { duplicate_items(selected_items(), 24, 24); }});
		items.push({label: t(139), icon: "layers", keys: "Ctrl ]", run: function() { order_selection(true); }});
		items.push({label: t(146), icon: "layers", keys: "Ctrl [", run: function() { order_selection(false); }});
		items.push("-");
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
	viewport.addEventListener("pointerdown", on_pointer_down);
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
	DOM.GET.ID("zoom_fit").addEventListener("click", zoom_fit);
	zoom_value.addEventListener(
		"click",
		function()
		{
			zoom_center(1 / ed.cam.z);
		}
	);
	new ResizeObserver(function() { overlay_draw(); }).observe(viewport);
	tool_set("move");
}
