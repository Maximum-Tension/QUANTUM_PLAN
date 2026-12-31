/******************************************************************************\
# JS - views                                     #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/19 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/31 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/

/*
** THE PANELS AROUND THE MAP (MAPS, LAYERS, LIBRARY) AND THE OTHER PARTS OF
** THE DOCK: OBJECTS (EVERYTHING, SEARCHABLE), DRAWER (REPORTS AND NOTES),
** TYPES, SETTINGS, AND THE SEARCH OF CTRL+K.
*/

const	map_list = DOM.GET.ID("map_list");
const	layer_list = DOM.GET.ID("layer_list");
const	library_list = DOM.GET.ID("library_list");
const	library_search = DOM.GET.ID("library_search");
const	object_search = DOM.GET.ID("object_search");
const	object_table = DOM.GET.ID("object_table");
const	object_chips = DOM.GET.ID("object_chips");
const	drawer_list = DOM.GET.ID("drawer_list");
const	drawer_search = DOM.GET.ID("drawer_search");
const	type_grid = DOM.GET.ID("type_grid");
const	type_search = DOM.GET.ID("type_search");
const	settings_body = DOM.GET.ID("settings_body");

const	objects_view = {sort: "name", up: true, chip: "all"};

/* ****************************** MAP LIST ****************************** */

function
	maps_draw()
{
	map_list.innerHTML = "";

	if (!app.doc)
		return ;

	app.doc.maps.forEach(
		function(map)
		{
			const	row = el("div", "map_row" + (map.id === app.map_id ? " active" : ""));

			row.innerHTML = icon(map.kind === "floor" ? "room" : (map.kind === "site" ? "web" : "map"));
			row.appendChild(el("span", null, map.name));
			row.appendChild(el("span", "map_count", String(map.items.filter(function(item) { return (item.kind === "object"); }).length)));
			row.addEventListener("click", function() { map_show(map.id); });
			row.addEventListener("dblclick", function() { map_rename(map); });
			row.addEventListener(
				"contextmenu",
				function(event)
				{
					event.preventDefault();

					if (app.readonly)
						return ;

					menu_open(
						event.clientX,
						event.clientY,
						[
							{label: t(137), icon: "edit", run: function() { map_rename(map); }},
							{label: t(138), icon: "copy", run: function() { map_duplicate(map); }},
							"-",
							{label: t(165), icon: "trash", danger: true, run: function() { map_delete(map); }}
						]
					);
				}
			);
			map_list.appendChild(row);
		}
	);
}

function
	map_show(id)
{
	app.map_id = id;
	ed.selection = [];
	ed.link = null;
	ed.hover = null;
	render_all();
	camera_for_map();
}

async function
	map_add()
{
	const	name = await ask_text(t(101), t(166), t(167, app.doc.maps.length + 1));
	var		map = null;

	if (!name)
		return ;

	change(
		function()
		{
			map = {id: uid(), name: name, kind: "floor", items: [], links: []};
			app.doc.maps.push(map);
		}
	);
	map_show(map.id);
}

async function
	map_rename(map)
{
	const	name = await ask_text(t(137), t(166), map.name);

	if (name)
		change(function() { map.name = name.trim(); });
}

/* A COPY OF A MAP: THE SAME OBJECTS IN THE SAME PLACES (NOT NEW OBJECTS) */
function
	map_duplicate(map)
{
	const	copy = JSON.parse(JSON.stringify(map));

	copy.id = uid();
	copy.name = map.name + " 2";
	change(function() { app.doc.maps.push(copy); });
	map_show(copy.id);
}

async function
	map_delete(map)
{
	if (app.doc.maps.length < 2)
	{
		toast(t(168), "error");
		return ;
	}

	const	sure = await ask(t(165), t(169, map.name), [{text: t(901), value: false}, {text: t(165), value: true, kind: "danger"}]);

	if (!sure)
		return ;

	change(function() { app.doc.maps = app.doc.maps.filter(function(one) { return (one.id !== map.id); }); });
	map_show(app.doc.maps[0].id);
}

/* ******************************* LAYERS ******************************* */

/* THE GROUPS AND FRAMES THAT ARE FOLDED IN THE LIST, BY ID. IT STAYS WITH THIS PC */
function
	layer_is_shut(id)
{
	return ((app.page.shut || []).indexOf(id) >= 0);
}

/* FOLDS OR UNFOLDS ONE; WITH ALT, ALL THERE ARE ON THIS MAP */
function
	layer_fold(id, all)
{
	const	shut = !layer_is_shut(id);
	const	ids = all ? Array.prototype.map.call(layer_list.querySelectorAll(".layer_row[data-fold]"), function(row) { return (row.dataset.fold); }).concat([id]) : [id];

	app.page.shut = (app.page.shut || []).filter(function(one) { return (ids.indexOf(one) < 0); }).concat(shut ? ids.filter(function(one, at) { return (ids.indexOf(one) === at); }) : []).slice(-400);
	page_save();
	layers_draw();
}

/*
** A NAME IS CHANGED WHERE IT STANDS IN THE LIST. ENTER OR A CLICK SOMEWHERE ELSE
** KEEPS IT, ESC DOES NOT. row_key: THE ROW MAY HAVE BEEN DRAWN AGAIN SINCE THE CLICK.
*/
function
	layer_rename(row_key, value, save)
{
	const	row = layer_list.querySelector(".layer_row[data-key=\"" + row_key + "\"]");
	const	name = row && row.querySelector(".layer_name");
	const	input = el("input", "layer_edit");
	var		done = false;

	if (!name || app.readonly)
		return ;

	function
		finish(keep)
	{
		const	text = input.value.trim();

		if (done)
			return ;

		done = true;
		input.remove();

		if (keep && text !== value)
			save(text);
		else
			layers_draw();
	}

	input.value = value;
	input.placeholder = name.textContent;
	input.spellcheck = false;
	["click", "dblclick", "pointerdown"].forEach(function(kind) { input.addEventListener(kind, function(event) { event.stopPropagation(); }); });
	input.addEventListener(
		"keydown",
		function(event)
		{
			event.stopPropagation();

			if (event.key === "Enter")
				finish(true);
			else if (event.key === "Escape")
				finish(false);
		}
	);
	input.addEventListener("blur", function() { finish(true); });
	name.replaceWith(input);
	input.focus();
	input.select();
}

/*
** A CLICK ON A ROW, AS IN WINDOWS' EXPLORER. CTRL: THIS ONE IN OR OUT. SHIFT: EVERY ROW
** FROM THE LAST ONE CLICKED TO THIS ONE (CTRL TOO: WHAT IS PICKED STAYS). ONLY WHAT THE
** LIST SHOWS: A FOLDED FRAME IS JUST THE FRAME, A FOLDED GROUP ALL THAT IS IN IT.
*/
function
	layer_pick(key, event)
{
	const	rows = LAYERS.rows;
	const	to = rows.findIndex(function(row) { return (row.key === key); });
	const	ctrl = event.ctrlKey || event.metaKey;
	const	picked = function(row) { return (row.ids.every(function(id) { return (ed.selection.indexOf(id) >= 0); })); };
	const	ids = [];
	var		from = rows.findIndex(function(row) { return (row.key === LAYERS.last && picked(row)); });

	/* THE LAST ONE WAS PICKED ON THE MAP, NOT HERE */
	if (from < 0 && ed.selection.length)
		from = rows.findIndex(function(row) { return (row.kind !== "group" && row.key === ed.selection[ed.selection.length - 1]); });

	if (to < 0)
		return ;

	if (!event.shiftKey || from < 0)
	{
		LAYERS.last = key;

		/* A GROUP THAT IS PICKED ONLY IN PART IS PICKED WHOLE FIRST */
		if (ctrl && rows[to].kind === "group" && !picked(rows[to]))
			select_exact(rows[to].ids.filter(function(id) { return (ed.selection.indexOf(id) < 0); }), true);
		else
			select_exact(rows[to].ids, ctrl);

		return ;
	}

	LAYERS.last = rows[from].key;

	if (ctrl)
		ed.selection.forEach(function(id) { ids.push(id); });

	rows.forEach(
		function(row, at)
		{
			if (at < Math.min(from, to) || at > Math.max(from, to))
				return ;

			/* AN OPEN GROUP ON THE WAY: ITS ITEMS HAVE ROWS OF THEIR OWN */
			if (row.kind === "group" && row.open && at !== from && at !== to)
				return ;

			row.ids.forEach(function(id) { if (ids.indexOf(id) < 0) ids.push(id); });
		}
	);
	select_exact(ids, false);
}

/*
** THE MAP'S ITEMS AS A LIST, TOP ONE FIRST AS IN FIGMA. WHAT STANDS IN A FRAME IS LISTED
** UNDER IT, OTHER FRAMES TOO (THE SMALLEST ONE AROUND IT: frame_tree, layer_holder).
*/
function
	layers_draw()
{
	const	map = current_map();
	const	held = {"": []};

	/* A NAME IS BEING TYPED IN IT: IT IS DRAWN AGAIN WHEN THAT IS DONE */
	if (layer_list.querySelector(".layer_edit"))
		return ;

	layer_list.innerHTML = "";
	LAYERS.rows = [];

	if (!map)
		return ;

	const	tree = frame_tree(map);

	map.items.slice().reverse().forEach(
		function(item)
		{
			if (item.kind === "room")
				return ;

			const	holder = layer_holder(map, item);
			const	home = holder ? holder.id : "";

			(held[home] = held[home] || []).push(item);
		}
	);

	/* EVERYTHING IN A FRAME, ALSO WHAT IS IN THE FRAMES IN IT */
	function
		all_in(id)
	{
		return ((tree.kids[id] || []).reduce(function(list, frame) { return (list.concat(frame, all_in(frame.id))); }, (held[id] || []).slice()));
	}

	/* THE ARROW IN FRONT OF A GROUP OR A FRAME WITH THINGS IN IT; NOTHING, AS WIDE, FOR THE REST */
	function
		fold_add(row, id, inside)
	{
		const	place = row.appendChild(el("span", "layer_fold"));

		if (!inside.length)
			return ;

		const	shut = layer_is_shut(id);
		const	arrow = place.appendChild(button("icon_button small", "chevron", null, function(event) { event.stopPropagation(); layer_fold(id, event.altKey); }));

		row.dataset.fold = id;
		arrow.title = t(shut ? 1648 : 1647);
		arrow.addEventListener("dblclick", function(event) { event.stopPropagation(); });
		row.classList.toggle("shut", shut);

		/* FOLDED, BUT SOMETHING IN IT IS PICKED ON THE MAP: IT SAYS SO */
		row.classList.toggle("holds", shut && inside.some(function(one) { return (ed.selection.indexOf(one.id) >= 0); }));
	}

	function
		row_of(item, depth, inside, under, group, room)
	{
		const	row = el("div", "layer_row" + (ed.selection.indexOf(item.id) >= 0 ? " selected" : "") + (under ? " under" : ""));
		const	badge = el("span", "layer_icon");
		var		name = item.label || "";
		var		detail = "";

		if (item.kind === "object")
		{
			const	object = object_of(item.object);

			badge.innerHTML = object ? object_icon(object) : "";
			name = object_label(object);
			detail = object ? object_sub(object) : "";
		}
		else if (item.kind === "draw")
		{
			/* A LINE IS TWO POINTS, A PENCIL STROKE MORE */
			const	line = item.points.length === 2;

			badge.innerHTML = icon(line ? "line" : "pencil");
			name = item.label || (line ? t(1192) : t(1193));
		}
		else
			badge.innerHTML = icon(item.kind === "room" ? "room" : "text");

		row.dataset.key = item.id;
		row.style.paddingLeft = layer_indent(depth) + 2 + "px";
		LAYERS.rows.push({key: item.id, kind: item.kind === "room" ? "room" : "item", ids: [item.id], group: group || null, room: room || null, depth: depth, open: !!inside && inside.length > 0 && !layer_is_shut(item.id)});
		fold_add(row, item.id, inside || []);
		row.appendChild(badge);
		row.appendChild(el("span", "layer_name", name));

		if (detail)
			row.appendChild(el("small", null, detail));

		/* ITS LOCK: SHOWN WHEN LOCKED, ELSE ON HOVER; A CLICK TURNS IT */
		if (!app.readonly)
		{
			const	lock = button("icon_button small layer_lock" + (item.locked ? " on" : ""), item.locked ? "lock" : "unlock", null, function(event) { event.stopPropagation(); select_exact([item.id], false); lock_selection(); });

			lock.title = t(item.locked ? 1310 : 1309);
			row.appendChild(lock);
		}

		if (item.locked)
			row.classList.add("locked");

		row.addEventListener(
			"click",
			function(event)
			{
				/* A ROW IS THAT ONE ITEM, EVEN INSIDE A GROUP (ITS GROUP ROW PICKS THEM ALL) */
				layer_pick(item.id, event);
			}
		);

		/* TWICE ON ITS NAME: THE NAME IS CHANGED HERE. ON ITS PICTURE: WHAT IT DOES ON THE MAP */
		row.addEventListener(
			"dblclick",
			function(event)
			{
				const	object = item.kind === "object" ? object_of(item.object) : null;

				if (event.target.closest(".layer_name") && !app.readonly)
					layer_rename(
						item.id,
						(object ? object.name : item.label) || "",
						function(text)
						{
							change(
								function()
								{
									if (object)
										object_of(object.id).name = text;
									else
										item_of(item.id).label = text;
								}
							);
						}
					);
				else if (object)
					object_double_click(object);
				else
					rename_item(item);
			}
		);
		layer_list.appendChild(row);
	}

	/* A GROUP: ONE ROW FOR IT, ITS ITEMS UNDER IT */
	function
		group_row(id, members, depth, room)
	{
		const	all = members.every(function(one) { return (ed.selection.indexOf(one.id) >= 0); });
		const	row = el("div", "layer_row group" + (all ? " selected" : ""));
		const	badge = el("span", "layer_icon");
		const	named = members.find(function(one) { return (one.group_name); });

		badge.innerHTML = icon("library");
		row.dataset.key = "group_" + id;
		row.style.paddingLeft = layer_indent(depth) + 2 + "px";
		LAYERS.rows.push({key: "group_" + id, kind: "group", ids: members.map(function(one) { return (one.id); }), group: null, room: room || null, depth: depth, open: !layer_is_shut(id)});
		fold_add(row, id, members);
		row.classList.toggle("holds", row.classList.contains("holds") && !all);
		row.appendChild(badge);
		row.appendChild(el("span", "layer_name", named ? named.group_name : t(1197)));
		row.appendChild(el("small", null, String(members.length)));
		row.addEventListener(
			"click",
			function(event)
			{
				layer_pick("group_" + id, event);
			}
		);

		/* A GROUP HAS NO PLACE OF ITS OWN IN THE FILE: ITS ITEMS CARRY ITS NAME */
		row.addEventListener(
			"dblclick",
			function(event)
			{
				if (!event.target.closest(".layer_name"))
					return ;

				layer_rename(
					"group_" + id,
					named ? named.group_name : "",
					function(text)
					{
						change(
							function()
							{
								current_map().items.forEach(
									function(one)
									{
										if (one.group !== id)
											return ;

										if (text)
											one.group_name = text;
										else
											delete one.group_name;
									}
								);
							}
						);
					}
				);
			}
		);
		layer_list.appendChild(row);

		if (!layer_is_shut(id))
			members.forEach(function(one) { row_of(one, depth + 1, null, all, id, room); });
	}

	/* ROWS OF A LIST, A GROUP'S ITEMS TOGETHER WHERE ITS FIRST ONE IS */
	function
		rows_of(list, depth, room)
	{
		const	done = {};

		list.forEach(
			function(item)
			{
				if (!item.group)
				{
					row_of(item, depth, null, false, null, room);
					return ;
				}

				if (done[item.group])
					return ;

				done[item.group] = true;
				group_row(item.group, list.filter(function(one) { return (one.group === item.group); }), depth, room);
			}
		);
	}

	/* A FRAME'S THINGS ARE IN FRONT OF THE FRAMES IN IT, SO THEY COME FIRST */
	function
		frame_rows(id, depth)
	{
		rows_of(held[id] || [], depth, id || null);
		(tree.kids[id] || []).slice().reverse().forEach(
			function(frame)
			{
				row_of(frame, depth, all_in(frame.id), false, null, id || null);

				if (!layer_is_shut(frame.id))
					frame_rows(frame.id, depth + 1);
			}
		);
	}

	frame_rows("", 0);

	/* DRAWN AGAIN IN THE MIDDLE OF A DRAG (SOMEBODY ELSE CHANGED SOMETHING) */
	if (LAYERS.drag)
	{
		LAYERS.drag.target = layer_target(LAYERS.press.x, LAYERS.press.y);
		layer_target_draw();
	}
}

/* ------------------------- DRAGGING IN THE LIST ------------------------ */

/*
** A ROW DRAGGED TO ANOTHER PLACE, AS IN FIGMA: BETWEEN TWO ROWS (WHAT IS HIGHER IN THE
** LIST IS IN FRONT ON THE MAP), INTO A GROUP OR OUT OF IT, INTO A FRAME OR OUT OF IT. A
** FRAME HOLDS WHAT STANDS IN IT, SO THERE THE THING MOVES ON THE MAP TOO. A FRAME GOES
** WITH ALL THAT IS IN IT.
**
** LAYERS.rows ARE THE ROWS AS THEY ARE SHOWN: {key, kind: "item", "group" OR "room", ids,
** group, room, depth}. LAYERS.drag IS WHAT IS ON ITS WAY: {ids, kind, target}, AND WITH
** FRAMES (kind "room": ids ARE THE FRAMES) others, WHAT ELSE IS PICKED, AND picked, ALL IDS.
** LAYERS.last: THE KEY OF THE ROW CLICKED LAST, WHERE A SHIFT + CLICK COUNTS FROM.
*/
const	LAYERS = {rows: [], last: null, drag: null, press: null, scroll: 0};

/* HOW FAR A ROW IS TO THE RIGHT. VERY DEEP ONES STAY READABLE */
function
	layer_indent(depth)
{
	return (Math.min(depth, 9) * 18);
}

/* IS A FRAME (OR null: THE MAP) ONE OF THESE, OR IN ONE OF THEM */
function
	layer_in_any(tree, id, ids)
{
	for (var at = id; at; at = tree.inside[at])
		if (ids.indexOf(at) >= 0)
			return (true);

	return (false);
}

/* WHAT GOES ALONG WHEN A ROW IS DRAGGED: ALL THAT IS PICKED WHEN IT IS ONE OF THEM, ELSE IT ALONE */
function
	layer_drag_of(row)
{
	const	map = current_map();
	const	item = row.kind === "group" ? null : map.items.find(function(one) { return (one.id === row.key); });
	const	picked = ed.selection.slice();
	var		ids = row.ids.slice();

	/* A FRAME, OR SOMETHING PICKED TOGETHER WITH ONE: THE FRAMES GO, WITH ALL THAT IS IN THEM, AND THE REST BESIDE THEM */
	if (row.kind !== "group" && picked.length > 1 && picked.indexOf(row.key) >= 0)
		ids = picked;

	if (map.items.some(function(one) { return (one.kind === "room" && ids.indexOf(one.id) >= 0); }))
	{
		const	tree = frame_tree(map);
		const	frames = map.items.filter(function(one) { return (one.kind === "room" && ids.indexOf(one.id) >= 0 && !layer_in_any(tree, tree.inside[one.id], ids)); });
		const	loose = map.items.filter(function(one) { return (one.kind !== "room" && ids.indexOf(one.id) >= 0 && !layer_in_any(tree, (layer_holder(map, one) || {}).id, ids)); });

		/* WHAT IS LOCKED STAYS */
		if (frames.concat(loose).some(function(one) { return (one.locked); }))
			return (null);

		return ({ids: frames.map(function(one) { return (one.id); }), others: loose.map(function(one) { return (one.id); }), picked: ids, kind: "room", target: null});
	}

	ids = row.ids.slice();

	if (row.kind === "item" && picked.length > 1 && picked.indexOf(row.key) >= 0)
	{
		const	group = item.group ? map.items.filter(function(one) { return (one.group === item.group); }).map(function(one) { return (one.id); }) : [];

		/* ITS WHOLE GROUP IS PICKED, AND NOTHING ELSE: THE ROW IN IT IS STILL ONLY THAT ONE */
		if (!(group.length === picked.length && group.every(function(id) { return (picked.indexOf(id) >= 0); })))
			ids = picked;
	}

	const	items = map.items.filter(function(one) { return (ids.indexOf(one.id) >= 0); });

	/* WHAT IS LOCKED STAYS */
	if (!items.length || items.some(function(one) { return (one.locked); }))
		return (null);

	return ({ids: items.map(function(one) { return (one.id); }), kind: row.kind, target: null});
}

/* DOES A WHOLE GROUP GO: IT CAN NOT GO INTO ANOTHER ONE */
function
	layer_whole_groups(map, ids)
{
	const	groups = {};

	map.items.forEach(function(item) { if (item.group) (groups[item.group] = groups[item.group] || []).push(item.id); });
	return (Object.keys(groups).filter(function(id) { return (groups[id].length > 1 && groups[id].every(function(one) { return (ids.indexOf(one) >= 0); })); }));
}

/*
** WHERE IT WOULD GO WITH THE MOUSE AT (x, y): {group, room, at, line, depth, into}. at IS THE
** PLACE BETWEEN THE ROWS. BETWEEN THE LAST ROW OF A GROUP AND THE NEXT ONE BOTH ARE
** POSSIBLE, IN IT AND AFTER IT: HOW FAR LEFT THE MOUSE IS SAYS WHICH.
*/
function
	layer_target(x, y)
{
	const	drag = LAYERS.drag;
	const	nodes = Array.prototype.slice.call(layer_list.querySelectorAll(".layer_row"));
	const	rows = LAYERS.rows;
	const	left = layer_list.getBoundingClientRect().left;
	var		index = nodes.findIndex(function(node) { return (y < node.getBoundingClientRect().bottom); });

	if (nodes.length !== rows.length || !rows.length)
		return (null);

	const	past = index < 0;

	if (past)
		index = rows.length - 1;

	const	box = nodes[index].getBoundingClientRect();
	const	part = past ? 1 : (y - box.top) / box.height;
	const	row = rows[index];
	const	whole = drag.kind === "group" || layer_whole_groups(current_map(), drag.ids).length > 0;
	const	mine = function(one) { return (one.ids.every(function(id) { return (drag.ids.indexOf(id) >= 0); })); };

	const	deep = function(id) { return (id ? rows.find(function(one) { return (one.key === id); }).depth + 1 : 0); };

	if (drag.kind === "room")
		return (layer_target_frame(rows, nodes, index, part, x - left, deep));

	/* ON A GROUP OR A FRAME: INTO IT, AT ITS TOP */
	if (!past && row.kind !== "item" && part > 0.25 && !(row.kind === "group" && whole) && !mine(row) && (part < 0.75 || row.open))
		return ({group: row.kind === "group" ? row.key.slice(6) : null, room: row.kind === "group" ? row.room : row.key, at: index + 1, into: index, depth: row.depth + 1, top: true});

	const	at = part < 0.5 ? index : index + 1;
	const	before = rows[at - 1] || null;
	const	after = rows[at] || null;
	const	ways = [];
	const	add = function(group, room)
	{
		if (group && whole)
			return ;

		if (!ways.some(function(one) { return (one.group === group && one.room === room); }))
			ways.push({group: group, room: room, depth: deep(room) + (group ? 1 : 0)});
	};

	if (after && after.kind !== "room")
		add(after.group, after.room);

	if (before && !(before.kind !== "item" && before.open))
	{
		/* AFTER A SHUT FRAME COMES ONLY ANOTHER FRAME */
		if (before.kind === "room")
			add(null, before.key);
		else
		{
			add(before.group, before.room);

			if (!after || after.group !== before.group)
				add(null, before.room);
		}
	}

	/* BETWEEN AN OPEN FRAME AND THE FIRST FRAME IN IT: IN IT TOO */
	else if (before && before.kind === "room")
		add(null, before.key);

	/* OUT OF EVERY FRAME: ABOVE THE FIRST ONE */
	if ((!after || after.kind === "room") && !rows.slice(0, at).some(function(one) { return (one.kind === "room"); }))
		add(null, null);

	if (!ways.length)
		add(null, before ? before.room : null);

	const	wanted = (x - left - 20) / 18;
	const	best = ways.sort(function(a, b) { return (Math.abs(a.depth - wanted) - Math.abs(b.depth - wanted)); })[0];

	return (Object.assign({at: at, line: at < rows.length ? nodes[at].getBoundingClientRect().top : box.bottom}, best));
}

/*
** THE SAME FOR FRAMES: {rooms, room, at, line, depth, into}. IN A LIST A FRAME STANDS AFTER
** THE THINGS BESIDE IT, SO ONLY BETWEEN FRAMES, OR AFTER THE THINGS IN ONE. ONE THAT IS TOO
** SMALL FOR THEM IS NO PLACE TO GO INTO.
*/
function
	layer_target_frame(rows, nodes, index, part, x, deep)
{
	const	drag = LAYERS.drag;
	const	map = current_map();
	const	tree = frame_tree(map);
	const	things = drag.ids.concat(drag.others);
	const	going = map.items.filter(function(item) { return (things.indexOf(item.id) >= 0); });
	const	levels = [];
	const	home = function(row) { return (row.kind === "room" ? row.key : row.room); };
	const	at_home = function(id) { return (going.every(function(item) { return ((item.kind === "room" ? tree.inside[item.id] : (layer_holder(map, item) || {}).id || null) === id); })); };

	/* NOT INTO ITSELF, AND NOT INTO ONE IT IS TOO BIG FOR */
	const	fits = function(id)
	{
		const	frame = id ? item_of(id) : null;

		if (layer_in_any(tree, id, drag.ids))
			return (false);

		return (!frame || at_home(id) || going.every(function(item) { return (item.w <= frame.w + 0.5 && item.h <= frame.h + 0.5); }));
	};

	/* THE PLACE OF ITS FIRST FRAME: AFTER THE THINGS IN IT */
	const	first = function(id)
	{
		const	from = id ? rows.findIndex(function(row) { return (row.key === id); }) + 1 : 0;
		const	after = rows.slice(from).findIndex(function(row) { return (row.kind === "room" || (id && row.room !== id)); });

		return (after < 0 ? rows.length : from + after);
	};
	var		row = rows[index];
	var		id = home(row);

	/* ON THE ONE THAT IS DRAGGED, OR ON SOMETHING IN IT: IT STAYS THERE */
	if (layer_in_any(tree, id, drag.ids))
	{
		while (drag.ids.indexOf(id) < 0)
			id = tree.inside[id];

		const	at = rows.findIndex(function(one) { return (one.key === id); });

		return ({rooms: true, room: tree.inside[id], at: at, depth: rows[at].depth, line: nodes[at].getBoundingClientRect().top});
	}

	/* ON A FRAME, OR ON A THING THAT IS IN ONE: INTO IT, IN FRONT OF THE FRAMES IN IT */
	const	next = rows[index + 1] || null;
	const	last = row.kind !== "room" && part > 0.75 && !!id && (!next || (next.kind === "room" && next.room !== id));

	if (id && !last && fits(id) && (row.kind !== "room" || (part > 0.25 && (part < 0.75 || row.open))))
		return ({rooms: true, room: id, at: first(id), depth: deep(id), into: rows.findIndex(function(one) { return (one.key === id); })});

	if (row.kind !== "room" && !last)
	{
		/* A THING OUTSIDE EVERY FRAME, OR IN ONE THAT IS TOO SMALL: BEFORE THAT FRAME */
		const	at = id ? rows.findIndex(function(one) { return (one.key === id); }) : first(null);

		id = id ? tree.inside[id] : null;

		if (!fits(id))
			return (null);

		return ({rooms: true, room: id, at: at, depth: deep(id), line: at < rows.length ? nodes[at].getBoundingClientRect().top : nodes[rows.length - 1].getBoundingClientRect().bottom});
	}

	/* BETWEEN TWO: AFTER THE LAST ONE IN A FRAME, HOW FAR LEFT THE MOUSE IS SAYS IN WHICH */
	var		at = part < 0.5 ? index : index + 1;

	while (row.kind === "room" && at > index && at < rows.length && layer_in_any(tree, home(rows[at]), [row.key]))
		at++;

	const	before = rows[at - 1] || null;
	const	after = rows[at] || null;
	const	least = after ? after.depth : 0;

	if (after)
		levels.push(after.room);

	for (id = before ? before.room : null; id && deep(id) > least; id = tree.inside[id])
		levels.push(id);

	if (!after)
		levels.push(null);

	const	best = levels.filter(fits).sort(function(a, b) { return (Math.abs(deep(a) - (x - 20) / 18) - Math.abs(deep(b) - (x - 20) / 18)); });

	if (!best.length)
		return (null);

	return ({rooms: true, room: best[0], at: at, depth: deep(best[0]), line: after ? nodes[at].getBoundingClientRect().top : nodes[rows.length - 1].getBoundingClientRect().bottom});
}

/* THE LINE WHERE IT WOULD GO, OR THE GROUP OR FRAME IT WOULD GO INTO */
function
	layer_target_draw()
{
	const	drag = LAYERS.drag;
	const	target = drag ? drag.target : null;
	const	base = layer_list.getBoundingClientRect();
	var		line = layer_list.querySelector(".layer_line");

	layer_list.querySelectorAll(".layer_row.into").forEach(function(row) { row.classList.remove("into"); });

	if (!target || typeof(target.into) === "number")
	{
		if (line)
			line.remove();

		if (target)
			layer_list.querySelectorAll(".layer_row")[target.into].classList.add("into");

		return ;
	}

	if (!line)
		line = layer_list.appendChild(el("div", "layer_line"));

	line.style.top = (target.line - base.top + layer_list.scrollTop - 1) + "px";
	line.style.left = (6 + layer_indent(target.depth)) + "px";
}

/* A FREE PLACE FOR A BOX IN A FRAME, THE NEAREST TO WHERE IT IS; null: IT IS BIGGER THAN THE FRAME; "full": IT IS IN IT, AND THE FRAMES IN IT LEAVE NO PLACE */
function
	layer_place_in(map, box, room, ids)
{
	const	others = map.items.filter(function(item) { return (ids.indexOf(item.id) < 0 && item.kind !== "room" && item.kind !== "draw"); });
	const	x_1 = room.x + 14;
	const	y_1 = room.y + 40;
	const	x_2 = room.x + room.w - box.w - 14;
	const	y_2 = room.y + room.h - box.h - 34;
	const	x_near = clamp(box.x, x_1, Math.max(x_1, x_2));
	const	y_near = clamp(box.y, y_1, Math.max(y_1, y_2));
	const	free = function(x, y)
	{
		const	spot = {x: x, y: y, w: box.w, h: box.h};
		const	holder = layer_holder(map, spot);

		return (!!holder && holder.id === room.id && !others.some(function(item) { return (x < item.x + item.w + 16 && item.x < x + box.w + 16 && y < item.y + item.h + 32 && item.y < y + box.h + 32); }));
	};
	var		best = null;
	var		x;
	var		y;

	if (box.w > room.w || box.h > room.h)
		return (null);

	if (free(x_near, y_near))
		return ({x: x_near, y: y_near});

	for (y = y_1; y <= y_2; y += 12)
		for (x = x_1; x <= x_2; x += 12)
		{
			const	far = Math.hypot(x - x_near, y - y_near);

			if ((!best || far < best.far) && free(x, y))
				best = {x: x, y: y, far: far};
		}

	if (!best && frame_holds(room, box))
		return ("full");

	/* IT IS FULL: OVER WHAT IS THERE, BUT IN IT */
	return (best || {x: clamp(box.x, room.x, room.x + room.w - box.w), y: clamp(box.y, room.y, room.y + room.h - box.h)});
}

/*
** THE SAME FOR FRAMES (AND WHAT GOES WITH THEM), WHICH MAY STAND EDGE TO EDGE. BEST IS A
** PLACE WITH NOTHING UNDER IT; ELSE ONE WHERE THEY ARE IN THIS FRAME AND NOT IN ANOTHER ONE.
** ids: ALL THAT MOVES, WITH WHAT IS IN THE FRAMES.
*/
function
	layer_place_frames(map, box, room, going, ids)
{
	const	others = map.items.filter(function(item) { return (item.id !== room.id && ids.indexOf(item.id) < 0 && item.kind !== "draw" && frame_holds(room, item)); });
	const	x_2 = room.x + room.w - box.w;
	const	y_2 = room.y + room.h - box.h;
	const	x_near = clamp(box.x, room.x, Math.max(room.x, x_2));
	const	y_near = clamp(box.y, room.y, Math.max(room.y, y_2));
	const	step = Math.max(10, Math.min(room.w, room.h) / 60);
	var		best = null;

	function
		look(x, y)
	{
		const	far = Math.hypot(x - x_near, y - y_near);
		const	spots = going.map(function(item) { return ({x: item.x + x - box.x, y: item.y + y - box.y, w: item.w, h: item.h}); });
		const	clear = !others.some(function(item) { return (spots.some(function(spot) { return (spot.x < item.x + item.w - 0.5 && item.x < spot.x + spot.w - 0.5 && spot.y < item.y + item.h - 0.5 && item.y < spot.y + spot.h - 0.5); })); });

		if (best && (best.clear && !clear || best.clear === clear && best.far <= far))
			return ;

		if (spots.every(function(spot) { const holder = layer_holder(map, spot, ids); return (!!holder && holder.id === room.id); }))
			best = {x: x, y: y, far: far, clear: clear};
	}

	if (box.w > room.w + 0.5 || box.h > room.h + 0.5)
		return (null);

	look(x_near, y_near);

	/* BESIDE WHAT IS THERE, EDGE TO EDGE, AND THEN ANYWHERE */
	others.concat(room).forEach(
		function(item)
		{
			[item.x - box.w, item.x, item.x + item.w - box.w, item.x + item.w].forEach(
				function(x)
				{
					[item.y - box.h, item.y, item.y + item.h - box.h, item.y + item.h].forEach(
						function(y)
						{
							if (x >= room.x && x <= x_2 && y >= room.y && y <= y_2)
								look(x, y);
						}
					);
				}
			);
		}
	);

	if (!best || !best.clear)
		for (var y = room.y; y <= y_2; y += step)
			for (var x = room.x; x <= x_2; x += step)
				look(x, y);

	if (!best && frame_holds(room, box))
		return ("full");

	return (best || {x: x_near, y: y_near});
}

/* THE NEAREST PLACE FOR A BOX OUTSIDE EVERY FRAME */
function
	layer_place_out(map, box, ids)
{
	const	rooms = map.items.filter(function(item) { return (item.kind === "room" && ids.indexOf(item.id) < 0); });
	const	others = map.items.filter(function(item) { return (ids.indexOf(item.id) < 0 && item.kind !== "draw" && item.kind !== "room"); });
	const	spots = [];

	rooms.forEach(
		function(room)
		{
			spots.push({x: box.x, y: room.y - box.h - 46});
			spots.push({x: room.x + room.w + 30, y: box.y});
			spots.push({x: box.x, y: room.y + room.h + 30});
			spots.push({x: room.x - box.w - 30, y: box.y});
		}
	);
	spots.forEach(
		function(spot)
		{
			const	hit = function(item, near) { return (spot.x < item.x + item.w + near && item.x < spot.x + box.w + near && spot.y < item.y + item.h + near && item.y < spot.y + box.h + near); };

			spot.far = Math.hypot(spot.x - box.x, spot.y - box.y) + (rooms.some(function(room) { return (hit(room, 0)); }) ? 1000000 : 0) + (others.some(function(item) { return (hit(item, 14)); }) ? 10000 : 0);
		}
	);
	return (spots.sort(function(a, b) { return (a.far - b.far); })[0] || {x: box.x, y: box.y});
}

/* LETS FRAMES GO THERE, WITH ALL THAT IS IN THEM AND WHAT WAS PICKED BESIDE THEM */
function
	layer_drop_frames(drag)
{
	const	target = drag.target;
	const	map = current_map();
	const	tree = frame_tree(map);
	const	mine = function(item) { return (drag.ids.indexOf(item.id) >= 0); };
	const	moving = map.items.filter(mine);
	const	rest = map.items.filter(function(item) { return (!mine(item)); });
	const	place_of = function(id) { return (rest.findIndex(function(item) { return (item.id === id); })); };
	const	beside = function(row) { return (row.kind === "room" && (row.room || null) === target.room && drag.ids.indexOf(row.key) < 0); };
	const	below = LAYERS.rows.slice(target.at).find(beside);
	const	above = LAYERS.rows.slice(0, target.at).reverse().find(beside);

	/* IN A SHUT FRAME NO ROW SAYS WHERE: ON TOP OF THE FRAMES IN IT */
	const	kids = (tree.kids[target.room || ""] || []).filter(function(item) { return (!mine(item)); });
	const	top = kids.length ? kids[kids.length - 1].id : target.room;
	const	spot = below ? place_of(below.key) + 1 : above ? place_of(above.key) : top ? place_of(top) + 1 : 0;
	const	list = rest.slice(0, spot).concat(moving, rest.slice(spot));

	/* WHERE SOME OF THEM GO TOGETHER: {all, pivots, dx, dy}, OR WHY NOT (null, "full") */
	function
		way_of(pack)
	{
		const	held = frame_contents(pack.filter(mine), pack);
		const	all = pack.concat(held.items);
		const	ids = all.map(function(item) { return (item.id); });
		const	box = bounds_of(pack);
		const	place = target.room ? layer_place_frames(map, box, item_of(target.room), pack, ids) : layer_place_out(map, box, ids);

		if (!place || place === "full")
			return (place);

		return ({all: all, pivots: held.pivots, dx: Math.round(place.x - box.x), dy: Math.round(place.y - box.y)});
	}

	/* ONES THAT ARE IN THAT FRAME ALREADY STAY WHERE THEY ARE */
	const	going = map.items.filter(function(item) { return (mine(item) ? tree.inside[item.id] !== target.room : drag.others.indexOf(item.id) >= 0 && ((layer_holder(map, item) || {}).id || null) !== target.room); });
	const	room = target.room ? item_of(target.room) : null;
	const	box = going.length ? bounds_of(going) : null;

	/* TOO FAR APART TO FIT AS THEY STAND: ONE BY ONE, THE BIG ONES FIRST */
	const	apart = !!box && !!room && going.length > 1 && (box.w > room.w + 0.5 || box.h > room.h + 0.5);
	const	packs = apart ? going.slice().sort(function(a, b) { return (b.w * b.h - a.w * a.h); }).map(function(item) { return ([item]); }) : box ? [going] : [];
	const	way = packs.length === 1 ? way_of(packs[0]) : null;

	if (packs.length === 1 && (!way || way === "full"))
	{
		toast(t(way ? 1698 : 1681), "error");
		return ;
	}

	if (!packs.length && list.every(function(item, at) { return (item === map.items[at]); }))
		return ;

	change(
		function()
		{
			map.items = list;
			packs.forEach(
				function(pack)
				{
					const	go = way || way_of(pack);

					if (!go || go === "full")
						return ;

					go.all.forEach(
						function(item)
						{
							item.x += go.dx;
							item.y += go.dy;
							item_moved(item, go.dx, go.dy);
						}
					);
					go.pivots.forEach(function(one) { one.link.points[one.index] = [one.x + go.dx, one.y + go.dy]; });
				}
			);
		}
	);
	select_exact(drag.picked, false);
}

/* LETS IT GO THERE */
function
	layer_drop(drag)
{
	const	target = drag.target;
	const	map = current_map();
	const	rows = LAYERS.rows;
	const	moving = map.items.filter(function(item) { return (drag.ids.indexOf(item.id) >= 0); });
	const	rest = map.items.filter(function(item) { return (drag.ids.indexOf(item.id) < 0); });
	const	left = function(row) { return (row.ids.filter(function(id) { return (drag.ids.indexOf(id) < 0); })); };
	const	same = function(row) { return (row.kind !== "room" && (row.group || null) === target.group && (row.room || null) === target.room && left(row).length > 0); };
	const	places = function(row) { return (left(row).map(function(id) { return (rest.findIndex(function(item) { return (item.id === id); })); })); };

	if (!target || !moving.length)
		return ;

	/* THE LIST IS TOP FIRST, THE FILE BOTTOM FIRST: ABOVE A ROW IS AFTER IT IN THE FILE */
	const	below = rows.slice(target.at).find(same);
	const	above = rows.slice(0, target.at).reverse().find(same);

	/* A SHUT GROUP OR FRAME SHOWS NO ROWS TO STAND BETWEEN: ON TOP OF WHAT IS IN IT */
	const	held = rest.map(function(item, at) { return (target.group ? item.group === target.group ? at : -1 : target.room && item.kind !== "room" && (layer_holder(map, item) || {}).id === target.room ? at : -1); });
	const	inside = Math.max.apply(null, held.concat([-1]));
	const	spot = below ? Math.max.apply(null, places(below)) + 1 : above ? Math.min.apply(null, places(above)) : inside >= 0 ? inside + 1 : target.room ? rest.filter(function(item) { return (item.kind === "room"); }).length : rest.length;
	const	list = rest.slice(0, spot).concat(moving, rest.slice(spot));
	const	kept = layer_whole_groups(map, drag.ids);
	const	room = target.room ? map.items.find(function(item) { return (item.id === target.room); }) : null;
	const	going = moving.filter(function(item) { const holder = layer_holder(map, item); return ((holder ? holder.id : null) !== target.room); });
	const	box = going.length ? bounds_of(going) : null;
	const	place = box ? room ? layer_place_in(map, box, room, drag.ids) : layer_place_out(map, box, drag.ids) : null;
	const	named = target.group ? rest.find(function(item) { return (item.group === target.group && item.group_name); }) : null;
	const	regroup = moving.some(function(item) { return (kept.indexOf(item.group) < 0 && (item.group || null) !== target.group); });

	if (box && (!place || place === "full"))
	{
		toast(t(place ? 1698 : 1681), "error");
		return ;
	}

	if (!box && !regroup && list.every(function(item, at) { return (item === map.items[at]); }))
		return ;

	change(
		function()
		{
			map.items = list;

			if (place)
				going.forEach(
					function(item)
					{
						const	dx = Math.round(place.x - box.x);
						const	dy = Math.round(place.y - box.y);

						item.x += dx;
						item.y += dy;
						item_moved(item, dx, dy);
					}
				);

			moving.forEach(
				function(item)
				{
					if (target.group)
					{
						item.group = target.group;

						if (named)
							item.group_name = named.group_name;
						else
							delete item.group_name;
					}
					else if (kept.indexOf(item.group) < 0)
					{
						delete item.group;
						delete item.group_name;
					}
				}
			);
			layer_lines_over(map, drag.ids);
		}
	);
	select_exact(drag.ids, false);
}

/*
** LINES ARE DRAWN UNDER THE DEVICES AND CABLES (A WALL, A TABLE). ONE THE USER PUT ABOVE A
** DEVICE IN THE LIST IS IN FRONT OF IT (item.over), AS THE LIST SAYS.
*/
function
	layer_lines_over(map, ids)
{
	const	holder = function(item) { const room = layer_holder(map, item); return (room ? room.id : null); };

	map.items.forEach(
		function(line, at)
		{
			if (line.kind !== "draw")
				return ;

			const	home = holder(line);
			const	under = map.items.slice(0, at).filter(function(item) { return (item.kind !== "draw" && item.kind !== "room" && holder(item) === home); });

			if (ids.indexOf(line.id) >= 0)
			{
				if (under.length)
					line.over = true;
				else
					delete line.over;
			}
			else if (under.some(function(item) { return (ids.indexOf(item.id) >= 0); }))
				line.over = true;
		}
	);
}

/* THE MOUSE ON THE LIST. A FEW PIXELS ARE STILL A CLICK */
function
	layer_drag_start()
{
	function
		stop()
	{
		LAYERS.drag = null;
		LAYERS.press = null;
		cancelAnimationFrame(LAYERS.scroll);
		LAYERS.scroll = 0;
		layer_target_draw();
		layer_list.classList.remove("dragging");
		document.querySelectorAll(".layer_ghost").forEach(function(node) { node.remove(); });
		document.removeEventListener("keydown", on_key, true);
	}

	function
		on_key(event)
	{
		if (event.key !== "Escape")
			return ;

		event.preventDefault();
		event.stopPropagation();
		LAYERS.quiet = true;
		stop();
	}

	/* NEAR ITS TOP OR BOTTOM THE LIST GOES ON BY ITSELF */
	function
		scroll()
	{
		const	press = LAYERS.press;
		const	box = layer_list.getBoundingClientRect();

		LAYERS.scroll = 0;

		if (!LAYERS.drag)
			return ;

		const	step = press.y < box.top + 26 ? -Math.min(12, (box.top + 26 - press.y) / 2) : press.y > box.bottom - 26 ? Math.min(12, (press.y - box.bottom + 26) / 2) : 0;

		if (step)
		{
			layer_list.scrollTop += step;
			LAYERS.drag.target = layer_target(press.x, press.y);
			layer_target_draw();
		}

		LAYERS.scroll = requestAnimationFrame(scroll);
	}

	layer_list.addEventListener(
		"pointerdown",
		function(event)
		{
			const	node = event.target.closest(".layer_row");

			LAYERS.quiet = false;

			if (event.button !== 0 || !node || app.readonly || event.target.closest("button, input"))
				return ;

			LAYERS.press = {key: node.dataset.key, at: Array.prototype.indexOf.call(layer_list.querySelectorAll(".layer_row"), node), x: event.clientX, y: event.clientY, x_0: event.clientX, y_0: event.clientY, id: event.pointerId};
		}
	);
	layer_list.addEventListener(
		"pointermove",
		function(event)
		{
			const	press = LAYERS.press;

			if (!press)
				return ;

			press.x = event.clientX;
			press.y = event.clientY;

			if (!LAYERS.drag)
			{
				if (Math.hypot(press.x - press.x_0, press.y - press.y_0) < 5)
					return ;

				const	row = LAYERS.rows[press.at];
				const	drag = row && row.key === press.key ? layer_drag_of(row) : null;

				if (!drag)
				{
					LAYERS.press = null;
					return ;
				}

				const	node = layer_list.querySelectorAll(".layer_row")[press.at];
				const	ghost = el("div", "layer_ghost");

				ghost.appendChild(node.querySelector(".layer_icon").cloneNode(true));
				ghost.appendChild(el("span", null, node.querySelector(".layer_name").textContent));

				const	count = (drag.picked || drag.ids).length;

				if (count > 1)
					ghost.appendChild(el("b", null, String(count)));

				document.body.appendChild(ghost);
				LAYERS.drag = drag;
				LAYERS.quiet = true;
				layer_list.setPointerCapture(press.id);
				layer_list.classList.add("dragging");
				document.addEventListener("keydown", on_key, true);
				LAYERS.scroll = requestAnimationFrame(scroll);
			}

			const	ghost = document.querySelector(".layer_ghost");

			ghost.style.transform = "translate(" + (press.x + 14) + "px, " + (press.y + 10) + "px)";
			LAYERS.drag.target = layer_target(press.x, press.y);
			layer_target_draw();
		}
	);
	layer_list.addEventListener(
		"pointerup",
		function()
		{
			const	drag = LAYERS.drag;

			stop();

			if (drag && drag.target && drag.kind === "room")
				layer_drop_frames(drag);
			else if (drag && drag.target)
				layer_drop(drag);
		}
	);
	layer_list.addEventListener("pointercancel", stop);

	/* THE CLICK THAT ENDS A DRAG PICKS NOTHING */
	layer_list.addEventListener(
		"click",
		function(event)
		{
			if (!LAYERS.quiet)
				return ;

			LAYERS.quiet = false;
			event.stopPropagation();
			event.preventDefault();
		},
		true
	);
}

/* ****************************** LIBRARY ******************************* */

/* THE VARIANTS OF A TYPE (HP PRINTER, BROTHER PRINTER ... OF PRINTER) */
function
	variants_of(id)
{
	return (app.type_list.filter(function(type) { return (type.meta.variant_of === id && type.meta.placeable !== false); }));
}

/* ONE TYPE AS A LIBRARY TILE: DRAG IT ONTO THE MAP, OR DOUBLE CLICK IT */
function
	library_tile(type)
{
	const	item = el("div", "library_item");
	const	count = variants_of(type.meta.id).length;

	item.draggable = true;
	item.innerHTML = type_icon(type.meta.id);
	item.appendChild(el("span", null, local(type.meta.name)));
	item.title = t(170) + (count ? "\n" + t(1230) : "");

	/* IT HAS VARIANTS: A SMALL NUMBER IN ITS CORNER */
	if (count)
		item.appendChild(el("b", "variant_count", String(count)));

	item.addEventListener(
		"dragstart",
		function(event)
		{
			event.dataTransfer.setData("qp/type", type.meta.id);
			event.dataTransfer.effectAllowed = "copy";
			variants_close();
		}
	);
	item.addEventListener(
		"dblclick",
		function()
		{
			variants_close();

			if (!app.readonly)
				place_new_object(type.meta.id, to_world({x: viewport.clientWidth / 2, y: viewport.clientHeight / 2}));
		}
	);
	item.addEventListener(
		"contextmenu",
		function(event)
		{
			event.preventDefault();
			variants_open(type, event.clientX, event.clientY);
		}
	);
	return (item);
}

/*
** RIGHT CLICK ON A LIBRARY TILE: ITS VARIANTS IN A SMALL BOX, TO DRAG OR
** DOUBLE CLICK THE SAME WAY, AND TO MAKE A NEW ONE IN THE TYPE EDITOR.
*/
function
	variants_open(type, x, y)
{
	const	base = type.meta.variant_of ? type_of(type.meta.variant_of) : type;
	const	box = el("div", "variant_pop");
	const	grid = el("div", "library_grid");

	variants_close();
	box.appendChild(el("div", "library_group", local(base.meta.name)));
	[base].concat(variants_of(base.meta.id)).forEach(function(one) { grid.appendChild(library_tile(one)); });
	box.appendChild(grid);

	if (!app.readonly)
	{
		const	row = el("div", "row end");

		row.appendChild(button("button", "edit", t(1231), function() { variants_close(); type_editor_open(base, false); }));
		row.appendChild(button("button primary", "plus", t(1232), function() { variants_close(); type_editor_open(base, true); }));
		box.appendChild(row);
	}

	document.body.appendChild(box);
	box.style.left = Math.min(x, window.innerWidth - box.offsetWidth - 12) + "px";
	box.style.top = Math.min(y, window.innerHeight - box.offsetHeight - 12) + "px";
	app.variant_pop = box;
}

function
	variants_close()
{
	if (app.variant_pop)
		app.variant_pop.remove();

	app.variant_pop = null;
}

/* EVERY TYPE THAT CAN STAND ON A MAP, BY CATEGORY, TO DRAG ONTO IT (VARIANTS: RIGHT CLICK) */
function
	library_draw()
{
	const	query = library_search.value.trim().toLowerCase();

	library_list.innerHTML = "";
	CATEGORIES.forEach(
		function(category)
		{
			const	types = app.type_list.filter(
				function(type)
				{
					const	found = !query || type_matches(type, query);

					/* A SEARCH FINDS VARIANTS TOO; ELSE THEY WAIT BEHIND THEIR TYPE */
					return (
						type.meta.category === category &&
						type.meta.placeable !== false &&
						found &&
						(query || !type_behind(type))
					);
				}
			);

			if (!types.length)
				return ;

			const	grid = el("div", "library_grid");

			library_list.appendChild(el("div", "library_group", category_name(category)));
			types.forEach(function(type) { grid.appendChild(library_tile(type)); });
			library_list.appendChild(grid);
		}
	);
}

/* ****************************** OBJECTS ******************************* */

/*
** THE SEARCH OF THE OBJECTS LIST. WORDS MUST ALL BE FOUND (IN THE NAME, THE
** TYPE OR ANY FIELD); AND:
**   type:printer    ITS TYPE (THE ID OR THE NAME)
**   has:mikro       SOMETHING INSIDE IT (A PROGRAM, A PART) BY NAME OR FIELD
**   ip:10.40.0      A FIELD: ANY FIELD'S KEY, THEN WHAT IT HOLDS
**   expires:60      A DATE MARKED AS AN END WITHIN 60 DAYS (OR PAST)
**   in:office       ON A MAP OF THAT NAME
**   nomap:          ON NO MAP AND IN NOTHING (IN STOCK)
*/
function
	object_matches(object, query)
{
	const	tokens = query.toLowerCase().match(/(\S+:"[^"]*"|\S+)/g) || [];
	const	type = type_of(object.type);

	function
		text_of(one)
	{
		const	meta = type_of(one.type).meta;
		const	base = meta.variant_of && app.types[meta.variant_of] ? app.types[meta.variant_of].meta : null;

		/* A VARIANT'S OBJECT IS FOUND BY ITS TYPE TOO: "monitor" FINDS A LINKED "AOC 2280W" */
		return ((object_label(one) + " " + local(meta.name) + " " + meta.id + " " + (base ? local(base.name) + " " + base.id + " " : "") + Object.keys(one.fields).map(function(key) { return (one.fields[key]); }).join(" ") + " " + (one.note || "")).toLowerCase());
	}

	function
		inside(one, word)
	{
		return (
			object_children(one.id).some(
				function(child)
				{
					return (text_of(child).indexOf(word) >= 0 || inside(child, word));
				}
			)
		);
	}

	return (
		tokens.every(
			function(token)
			{
				const	colon = token.indexOf(":");
				const	key = colon > 0 ? token.slice(0, colon) : "";
				const	value = colon > 0 ? token.slice(colon + 1).replace(/"/g, "") : token;

				if (key === "type")
					return (type.meta.category.indexOf(value) >= 0 || type_matches(type, value));

				if (key === "has")
					return (inside(object, value));

				if (key === "in")
					return (object_maps(object.id).some(function(map) { return (map.name.toLowerCase().indexOf(value) >= 0); }));

				if (key === "nomap")
					return (!object.parent && !object_maps(object.id).length);

				if (key === "expires")
					return (object_due(object, Number(value) || 60).length > 0);

				if (key && Object.prototype.hasOwnProperty.call(object.fields, key))
					return (String(object.fields[key]).toLowerCase().indexOf(value) >= 0);

				return (text_of(object).indexOf(token) >= 0);
			}
		)
	);
}

const	OBJECT_CHIPS = [
	["all", 210, ""], ["computers", 211, "type:computers"], ["servers", 212, "type:servers"],
	["network", 213, "type:network"], ["devices", 214, "type:devices"], ["people", 215, "type:people"],
	["expiring", 216, "expires:60"], ["stock", 217, "nomap:"]
];

const	OBJECT_COLUMNS = [
	["name", 220], ["type", 221], ["hostname", 222], ["ip", 223], ["user", 224], ["where", 225]
];

function
	object_cell(object, column)
{
	if (column === "name")
		return (object_label(object));

	if (column === "type")
		return (local(type_of(object.type).meta.name));

	if (column === "user")
		return (object.fields.user ? object_label(object_of(object.fields.user)) : "");

	if (column === "where")
	{
		const	parent = object_of(object.parent);

		if (parent)
			return ([t(825, object_label(parent)), rack_place_text(object)].filter(Boolean).join(" · "));

		return (object_maps(object.id).map(function(map) { return (map.name); }).join(", "));
	}

	return (object.fields[column] || "");
}

function
	objects_found()
{
	const	chip = OBJECT_CHIPS.find(function(one) { return (one[0] === objects_view.chip); });
	const	query = ((chip ? chip[2] : "") + " " + object_search.value).trim();

	return (
		Object.keys(app.doc.objects)
			.map(function(id) { return (app.doc.objects[id]); })
			.filter(function(object) { return (object_matches(object, query)); })
			.sort(
				function(a, b)
				{
					const	result = String(object_cell(a, objects_view.sort)).localeCompare(String(object_cell(b, objects_view.sort)), undefined, {numeric: true});

					return (objects_view.up ? result : -result);
				}
			)
	);
}

function
	objects_draw()
{
	const	head = object_table.querySelector("thead tr");
	const	body = object_table.querySelector("tbody");

	if (!app.doc)
		return ;

	object_chips.innerHTML = "";
	OBJECT_CHIPS.forEach(
		function(chip)
		{
			const	node = button("chip" + (objects_view.chip === chip[0] ? " active" : ""), null, t(chip[1]), function() { objects_view.chip = chip[0]; objects_draw(); });

			object_chips.appendChild(node);
		}
	);
	head.innerHTML = "";
	OBJECT_COLUMNS.forEach(
		function(column)
		{
			const	th = el("th", null, t(column[1]) + (objects_view.sort === column[0] ? (objects_view.up ? " ↑" : " ↓") : ""));

			th.addEventListener(
				"click",
				function()
				{
					objects_view.up = objects_view.sort === column[0] ? !objects_view.up : true;
					objects_view.sort = column[0];
					objects_draw();
				}
			);
			head.appendChild(th);
		}
	);
	body.innerHTML = "";

	const	found = objects_found();
	const	totals = DOM.GET.ID("object_totals");

	/* WHAT THE LIST ADDS UP TO: ITS RAM, ITS DISKS */
	totals.innerHTML = "";
	totals_rows(totals_of(found), false).forEach(
		function(row)
		{
			const	node = totals.appendChild(el("span"));

			node.appendChild(el("small", null, row.label));
			node.appendChild(el("b", null, row.value));
			node.title = row.detail;
		}
	);
	totals.hidden = !totals.children.length;

	if (!found.length)
	{
		const	row = el("tr");
		const	cell = el("td", "empty", t(226));

		cell.colSpan = OBJECT_COLUMNS.length;
		row.appendChild(cell);
		body.appendChild(row);
		return ;
	}

	found.slice(0, 2000).forEach(
		function(object)
		{
			const	row = el("tr");

			OBJECT_COLUMNS.forEach(
				function(column, index)
				{
					const	cell = el("td");

					if (index === 0)
					{
						const	name = el("div", "cell_name");

						name.innerHTML = object_icon(object);
						name.appendChild(el("span", null, object_cell(object, column[0])));
						cell.appendChild(name);
					}
					else
						cell.textContent = object_cell(object, column[0]);

					row.appendChild(cell);
				}
			);
			row.draggable = true;
			row.addEventListener("dragstart", function(event) { event.dataTransfer.setData("qp/object", object.id); });
			row.addEventListener("dblclick", function() { object_window(object.id); });
			row.addEventListener(
				"contextmenu",
				function(event)
				{
					const	items = action_menu_items(object);
					const	maps = object_maps(object.id);

					event.preventDefault();
					items.push({label: t(800), icon: "open", run: function() { object_window(object.id); }});

					if (maps.length)
						items.push({label: t(227), icon: "map", run: function() { show_on_map(object.id); }});

					items.push({label: t(1447) + "...", icon: "down", run: function() { export_menu(event.clientX, event.clientY, [object]); }});
					items.push("-");
					items.push({label: t(828), icon: "trash", danger: true, run: function() { object_delete_asked(object); }});
					menu_open(event.clientX, event.clientY, items);
				}
			);
			body.appendChild(row);
		}
	);
}

async function
	object_delete_asked(object)
{
	const	sure = await ask(t(828), t(228, object_label(object)), [{text: t(901), value: false}, {text: t(828), value: true, kind: "danger"}]);

	if (sure)
		change(function() { object_delete(object.id); });
}

/* SWITCHES TO THE MAP THE OBJECT STANDS ON, SELECTS IT AND BRINGS IT INTO VIEW */
function
	show_on_map(object_id)
{
	const	map = object_maps(object_id)[0];

	if (!map)
		return ;

	view_show("map");
	map_show(map.id);

	const	item = map.items.find(function(one) { return (one.object === object_id); });

	select([item.id], false);
	zoom_to({x: item.x - 200, y: item.y - 150, w: item.w + 400, h: item.h + 300});
}

async function
	object_add()
{
	const	items = app.type_list
		.slice()
		.sort(function(a, b) { return (CATEGORIES.indexOf(a.meta.category) - CATEGORIES.indexOf(b.meta.category)); })
		.map(
			function(type)
			{
				return ({
					label: local(type.meta.name),
					icon: "plus",
					run: function()
					{
						var		object = null;

						change(function() { object = object_new(type.meta.id, null); });
						object_window(object.id);
					}
				});
			}
		);
	const	box = DOM.GET.ID("object_add").getBoundingClientRect();

	if (!items.length)
	{
		toast(t(516), "error");
		return ;
	}

	menu_open(box.left, box.bottom + 6, items);
	menu_box.style.maxHeight = "60vh";
	menu_box.style.overflow = "auto";
}

/* ************************ OBJECTS IN AND OUT ************************* */

/* AN OBJECT AND EVERYTHING INSIDE IT (AND INSIDE THAT ...) */
function
	object_tree(object)
{
	var		list = [object];

	object_children(object.id).forEach(function(child) { list = list.concat(object_tree(child)); });
	return (list);
}

/* A FILE NAME FROM A LABEL: NO \ / : * ? " < > | */
function
	file_name_of(text)
{
	return (String(text).replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "object");
}

/* THE PICTURE OF AN OBJECT FILE: ITS TYPE'S ICON ON A DARK TILE, 256 X 256 */
function
	object_picture(type_id)
{
	return (new Promise(
		function(resolve)
		{
			const	type = type_of(type_id);
			const	text = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"" + type.view + "\" style=\"color: #E6E8EE\">" + type.inner + "</svg>";
			const	picture = new Image();

			picture.onload = function()
			{
				try
				{
					const	canvas = document.createElement("canvas");
					const	context = canvas.getContext("2d");
					const	glow = context.createRadialGradient(190, 50, 4, 190, 50, 200);

					canvas.width = 256;
					canvas.height = 256;
					context.beginPath();
					context.roundRect(8, 8, 240, 240, 52);
					context.fillStyle = "#1C1C21";
					context.fill();
					glow.addColorStop(0, "rgba(245, 161, 61, 0.30)");
					glow.addColorStop(1, "rgba(245, 161, 61, 0)");
					context.fillStyle = glow;
					context.fill();
					context.strokeStyle = "rgba(255, 255, 255, 0.10)";
					context.lineWidth = 2;
					context.stroke();
					context.drawImage(picture, 48, 48, 160, 160);
					resolve(canvas.toDataURL("image/png").split(",")[1]);
				}
				catch (error)
				{
					resolve(null);
				}
			};
			picture.onerror = function() { resolve(null); };
			picture.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text);
		}
	));
}

/* THE FILES THE EDITED PHOTOS OF AN OBJECT ARE MADE OF */
function
	photo_edit_ids(object)
{
	const	edits = object.photo_edits || {};
	var		ids = [];

	Object.keys(edits).forEach(function(key) { ids = ids.concat([edits[key].base], (edits[key].layers || []).map(function(layer) { return (layer.file); })); });
	return (ids.filter(Boolean));
}

/* THE SAME EDITS WITH OTHER FILE IDS (AN OBJECT THAT CAME IN). ONE WITH A FILE MISSING IS LEFT OUT */
function
	photo_edits_moved(edits, file_ids)
{
	const	out = {};

	Object.keys(edits).forEach(
		function(key)
		{
			const	edit = JSON.parse(JSON.stringify(edits[key]));

			if (!file_ids[key] || !file_ids[edit.base] || (edit.layers || []).some(function(layer) { return (layer.file && !file_ids[layer.file]); }))
				return ;

			edit.base = file_ids[edit.base];
			(edit.layers || []).forEach(function(layer) { if (layer.file) layer.file = file_ids[layer.file]; });
			out[file_ids[key]] = edit;
		}
	);
	return (out);
}

/* WRITES ONE OBJECT (WITH WHAT IS INSIDE IT, ITS FILES AND PHOTOS) TO PATH */
async function
	object_export_to(object, path)
{
	const	tree = object_tree(object);
	const	files = {};
	const	types = {};
	const	objects = tree.map(
		function(one)
		{
			const	copy = variant_flat(one);

			if (one === object)
				copy.parent = null;

			delete copy.group_at;
			delete copy.variant_off;
			(copy.files || []).concat(copy.photos || [], log_photo_ids(copy), photo_edit_ids(copy)).forEach(function(id) { if (app.doc.files[id]) files[id] = app.doc.files[id]; });

			if (app.doc.types[copy.type])
				types[copy.type] = app.doc.types[copy.type];

			return (copy);
		}
	);
	const	icons = {};

	objects.forEach(function(one) { if (icon_data(one.icon)) icons[one.icon] = icon_data(one.icon); });

	const	json = {format: "quantum-plan-object", version: 1, root: object.id, objects: objects, files: files, types: types, icons: icons, systems: os_own_of(objects)};

	return (await call("object.export", {path: path, picture: await object_picture(object.type), json: JSON.stringify(json), files: Object.keys(files)}));
}

/* EXPORTS OBJECTS: ONE TO A FILE YOU NAME, MORE INTO A FOLDER */
async function
	objects_export(list)
{
	if (!list.length)
		return ;

	if (list.length === 1)
	{
		const	path = await window.qp.browse("save", file_name_of(object_label(list[0])) + ".png");

		if (!path)
			return ;

		const	answer = await object_export_to(list[0], /\.png$/i.test(path) ? path : path + ".png");

		if (!answer.ok)
			toast_answer(answer);
		else
			toast(t(1171, 1), "good");

		return ;
	}

	const	folder = await window.qp.browse("folder", t(1172));
	const	used = {};
	var		done = 0;

	if (!folder)
		return ;

	for (const object of list)
	{
		var		name = file_name_of(object_label(object));

		if (used[name.toLowerCase()])
			name += " (" + (++used[name.toLowerCase()]) + ")";
		else
			used[name.toLowerCase()] = 1;

		const	answer = await object_export_to(object, folder.replace(/[\\/]$/, "") + "\\" + name + ".png");

		if (!answer.ok)
		{
			toast_answer(answer);
			break ;
		}

		done++;
	}

	toast(t(1171, done), "good");
}

/*
** ITEMS JUST PUT ON THE MAP TOGETHER, SIDE BY SIDE AS IN FIGMA: IN ROWS OF
** UP TO SIX, AN EVEN GAP BETWEEN THEM (ROOM FOR THEIR NAMES UNDER THEM),
** THE WHOLE GROUP CENTRED ON point. THEY END UP SELECTED.
*/
const	LAYOUT_GAP = 48;
const	LAYOUT_ROW = 6;

function
	items_lay_out(items, point)
{
	const	columns = Math.min(LAYOUT_ROW, Math.max(1, Math.ceil(Math.sqrt(items.length * 1.6))));
	const	rows = [];
	var		total_h = 0;
	var		widest = 0;

	if (!items.length)
		return ;

	/* EACH ONE'S SPOT IS AS WIDE AS IT, OR AS ITS NAME UNDER IT (12 PX TEXT) */
	items.forEach(
		function(item)
		{
			const	name = item.kind === "object" ? object_label(object_of(item.object)) : "";

			item.slot = Math.max(item.w, Math.min(260, name.length * 6.6));
		}
	);

	for (var at = 0; at < items.length; at += columns)
		rows.push(items.slice(at, at + columns));

	rows.forEach(
		function(row)
		{
			row.w = row.reduce(function(sum, item) { return (sum + item.slot); }, 0) + LAYOUT_GAP * (row.length - 1);
			row.h = Math.max.apply(null, row.map(function(item) { return (item.h); })) + 34;
			widest = Math.max(widest, row.w);
			total_h += row.h;
		}
	);
	total_h += LAYOUT_GAP * (rows.length - 1);

	var		y = point.y - total_h / 2;

	rows.forEach(
		function(row)
		{
			var		x = point.x - widest / 2;

			row.forEach(
				function(item)
				{
					item.x = Math.round(x + (item.slot - item.w) / 2);
					item.y = Math.round(y + (row.h - 34 - item.h) / 2);
					x += item.slot + LAYOUT_GAP;
					delete item.slot;
				}
			);
			y += row.h + LAYOUT_GAP;
		}
	);
	mark_dirty();
	select(items.map(function(item) { return (item.id); }), false);
	render_all();
}

/*
** READS AN OBJECT FILE INTO THE PROJECT: NEW IDS FOR EVERY OBJECT, ITS
** FILES ARE ALREADY IN (object.import), ITS OWN TYPES COME TOO. THE TOP ONE
** STANDS ON THE MAP AT POINT (A WORLD POINT; NULL: THE MIDDLE OF THE VIEW).
** "not_object": IT IS NOT ONE.
*/
async function
	object_import_path(path, point, batch)
{
	const	answer = await call("object.import", {path: path});
	var		data = null;

	if (!answer.ok)
	{
		if (answer.code !== "not_object")
			toast_answer(answer);

		return (answer.code === "not_object" ? "not_object" : null);
	}

	try
	{
		data = JSON.parse(answer.data.json);
	}
	catch (error)
	{
		data = null;
	}

	if (!data || data.format !== "quantum-plan-object" || !Array.isArray(data.objects))
	{
		toast(t(1173), "error");
		return (null);
	}

	const	ids = {};
	const	file_ids = answer.data.files || {};
	var		root = null;

	data.objects.forEach(function(one) { ids[one.id] = uid(); });
	change(
		function()
		{
			Object.keys(data.types || {}).forEach(
				function(type_id)
				{
					if (!app.types[type_id] && type_parse(data.types[type_id]))
						app.doc.types[type_id] = data.types[type_id];
				}
			);
			types_renew(app.doc.types);
			types_load();
			os_own_take(data.systems);
			Object.keys(data.files || {}).forEach(
				function(old)
				{
					const	now = file_ids[old];

					if (now)
						app.doc.files[now] = {id: now, name: data.files[old].name, size: data.files[old].size, added: now_text()};
				}
			);
			data.objects.forEach(
				function(one)
				{
					const	object = Object.assign({fields: {}, note: "", files: [], history: []}, one);

					object.id = ids[one.id];
					object.parent = one.parent && ids[one.parent] ? ids[one.parent] : null;
					object.files = (one.files || []).map(function(id) { return (file_ids[id]); }).filter(Boolean);
					object.photos = (one.photos || []).map(function(id) { return (file_ids[id]); }).filter(Boolean);

					/* THE PHOTOS BETWEEN THE LOG'S TEXT, AND WHAT AN EDITED PHOTO IS MADE OF */
					(object.log || []).forEach(
						function(entry)
						{
							entry.body = (entry.body || []).filter(function(part) { return (!part.p || file_ids[part.p]); }).map(function(part) { return (part.p ? {p: file_ids[part.p]} : part); });
						}
					);

					if (object.photo_edits)
						object.photo_edits = photo_edits_moved(object.photo_edits, file_ids);

					/* ITS ICON, KEPT ONCE IN THIS PROJECT */
					if (one.icon && data.icons && data.icons[one.icon])
						object.icon = icon_keep(data.icons[one.icon]);
					else if (one.icon && one.icon.length > 64)
						object.icon = icon_keep(one.icon);
					else
						delete object.icon;

					/* WHAT IT CAME WITHOUT IS NOT "REMOVED" HERE */
					object.ports_none = Array.isArray(one.ports_off) ? one.ports_off.slice() : [];
					object.history = (one.history || []).concat([{at: now_text(), text: "imported"}]);
					history_times(object.history);
					app.doc.objects[object.id] = object;

					if (one.id === data.root)
						root = object;
				}
			);

			const	type = root ? type_of(root.type) : null;
			const	map = current_map();

			if (root && map && type.meta.placeable !== false && app.view === "map")
			{
				const	at = point || to_world({x: viewport.clientWidth / 2, y: viewport.clientHeight / 2});

				const	item = {id: uid(), kind: "object", object: root.id, x: Math.round(at.x - type.meta.size[0] / 2), y: Math.round(at.y - type.meta.size[1] / 2), w: type.meta.size[0], h: type.meta.size[1]};

				map.items.push(item);

				/* MORE THAN ONE AT ONCE: THEY ARE LAID OUT TOGETHER AFTERWARDS */
				if (batch)
					batch.push(item);
			}
		}
	);

	if (root && !app.viewer)
		toast(t(1174, object_label(root)), "good");

	return (root);
}

async function
	objects_import()
{
	const	path = await window.qp.browse("open", t(1170));

	if (path && (await object_import_path(path, null)) === "not_object")
		toast(t(1173), "error");
}

/* THE LIST AS IT IS FOUND NOW, AS A CSV FILE EXCEL OPENS (UTF-8, ";") */
async function
	objects_csv()
{
	const	found = objects_found();
	const	keys = {};
	const	lines = [];

	found.forEach(function(object) { Object.keys(object.fields).forEach(function(key) { keys[key] = true; }); });

	const	columns = ["name", "type", "where"].concat(Object.keys(keys).filter(function(key) { return (key !== "user" && !Object.keys(app.types).some(function(id) { return (app.types[id].meta.fields.some(function(field) { return (field.key === key && field.type === "secret"); })); })); }));

	function
		quote(value)
	{
		return ("\"" + String(value === null || typeof(value) === "undefined" ? "" : value).replace(/"/g, "\"\"") + "\"");
	}

	lines.push(columns.map(quote).join(";"));
	found.forEach(
		function(object)
		{
			lines.push(
				columns.map(
					function(column)
					{
						if (column === "name" || column === "type" || column === "where")
							return (quote(object_cell(object, column)));

						return (quote(object.fields[column]));
					}
				).join(";")
			);
		}
	);

	const	path = await window.qp.browse("save", (app.doc.name || "objects") + ".csv");

	if (!path)
		return ;

	const	answer = await call("disk.write_text", {path: path, text: "\ufeff" + lines.join("\r\n")});

	if (answer.ok)
		toast(t(861), "good");
	else
		toast_answer(answer);
}

/* ***************************** EXPORT AS ****************************** */

/*
** THE SAME CONTENT FOR EVERY FORMAT: export_collect() SORTS OBJECTS AND WHAT
** IS INSIDE THEM INTO DEVICES, PARTS, PROGRAMS AND PEOPLE, WITH THEIR CABLES.
** EXCEL AND CSV GET TABLES OF IT, PDF, WORD AND TEXT ONE SECTION A DEVICE.
** A SECRET FIELD IS NEVER IN IT: THESE FILES ARE NOT ENCRYPTED.
*/
const	EXPORT_KINDS = [["png", 1448, "down"], ["xlsx", 1449, "list"], ["pdf", 1450, "file"], ["txt", 1451, "file"], ["docx", 1452, "file"]];

/* THE MENU: WHICH KIND OF FILE */
function
	export_menu(x, y, list, with_csv)
{
	const	objects = list.filter(function(object, index) { return (object && list.indexOf(object) === index); });
	const	items = EXPORT_KINDS.map(function(kind) { return ({label: t(kind[1]), icon: kind[2], run: function() { export_as(kind[0], objects); }}); });

	if (!objects.length)
	{
		toast(t(1475));
		return ;
	}

	if (with_csv)
		items.push("-", {label: t(1453), icon: "list", run: objects_csv});

	menu_open(x, y, items);
}

/* A FIELD'S VALUE TO READ: {text, number, date}. SECRETS AND EMPTY ONES ARE null */
function
	export_value(object, field)
{
	const	value = object.fields[field.key];

	if (field.type === "secret" || value === null || typeof(value) === "undefined" || value === "")
		return (null);

	if (field.type === "person" || field.type === "object")
		return (object_of(value) ? {text: object_label(object_of(value))} : null);

	if (field.type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(value))
		return ({text: date_text(value), date: value});

	if (field.type === "number" && isFinite(Number(value)))
		return ({text: String(value), number: Number(value)});

	if (field.type === "select")
	{
		const	option = (field.options || []).find(function(one) { return ((typeof(one) === "string" ? one : one.en) === value); });

		return ({text: option ? local(option) : String(value)});
	}

	return ({text: typeof(value) === "object" ? JSON.stringify(value) : String(value)});
}

/* [{label, value}] OF AN OBJECT, IN ITS TYPE'S ORDER, THEN WHAT ITS TYPE DOES NOT KNOW */
function
	export_fields(object)
{
	const	known = {};
	const	out = [];

	type_of(object.type).meta.fields.forEach(
		function(field)
		{
			const	value = export_value(object, field);

			known[field.key] = true;

			if (value)
				out.push({label: local(field.label), value: value});
		}
	);
	Object.keys(object.fields).forEach(
		function(key)
		{
			/* ANOTHER TYPE MAY KNOW IT (THE OBJECT'S TYPE WAS CHANGED): ITS NAME, AND WHETHER IT IS A SECRET */
			const	others = Object.keys(app.types).map(function(id) { return (app.types[id].meta.fields.find(function(field) { return (field.key === key); })); }).filter(Boolean);
			const	field = others.find(function(one) { return (one.type === "secret"); }) || others[0] || {key: key, type: "text", label: key};
			const	value = known[key] || key.charAt(0) === "_" ? null : export_value(object, field);

			if (value)
				out.push({label: local(field.label), value: value});
		}
	);
	return (out);
}

/* "device", "part", "program" OR "person". WHAT IS IN A RACK OR A GROUP IS STILL A DEVICE */
function
	export_role(object)
{
	const	category = type_of(object.type).meta.category;
	const	parent = object_of(object.parent);
	const	around = parent ? type_of(parent.type).meta : null;

	if (SOFTWARE_TYPES.indexOf(object.type) >= 0 || SOFTWARE_TYPES.indexOf(type_of(object.type).meta.variant_of) >= 0)
		return ("program");

	if (category === "people")
		return ("person");

	if (category === "components" || (parent && !around.group && around.category !== "furniture" && around.category !== "people"))
		return ("part");

	return ("device");
}

/* THE DEVICE A PART OR A PROGRAM IS IN, OR null */
function
	export_owner(object)
{
	var		parent = object_of(object.parent);

	while (parent && export_role(parent) !== "device" && object_of(parent.parent))
		parent = object_of(parent.parent);

	return (parent);
}

function
	export_collect(list)
{
	const	seen = {};
	const	out = {device: [], part: [], program: [], person: [], cables: [], sections: []};

	list.forEach(
		function(object)
		{
			object_tree(object).forEach(
				function(one)
				{
					if (seen[one.id])
						return ;

					seen[one.id] = true;
					out[export_role(one)].push(one);
				}
			);
		}
	);

	/* A SECTION FOR EACH DEVICE AND PERSON, AND FOR A PART WHOSE DEVICE IS NOT IN THE LIST */
	Object.keys(seen).map(object_of).forEach(
		function(object)
		{
			const	role = export_role(object);
			const	owner = export_owner(object);

			if (role === "device" || role === "person" || !owner || !seen[owner.id])
				out.sections.push({object: object, parts: [], programs: [], cables: []});
		}
	);

	const	section_of = function(id) { return (out.sections.find(function(section) { return (section.object.id === id); })); };

	["part", "program"].forEach(
		function(role)
		{
			out[role].forEach(
				function(object)
				{
					const	owner = export_owner(object);
					const	section = !section_of(object.id) && owner ? section_of(owner.id) : null;

					if (section)
						section[role + "s"].push(object);
				}
			);
		}
	);

	/* EVERY CABLE THAT TOUCHES ONE OF THEM */
	app.doc.maps.forEach(
		function(map)
		{
			const	objects = {};

			map.items.forEach(function(item) { if (item.object) objects[item.id] = object_of(item.object); });
			map.links.forEach(
				function(link)
				{
					const	from = objects[link.from] || null;
					const	to = objects[link.to] || null;

					if (!(from && seen[from.id]) && !(to && seen[to.id]))
						return ;

					const	port = function(object, end)
					{
						const	found = object && link[end + "_port"] ? port_find(object, link[end + "_port"]) : null;

						return (found ? port_text(found) : "");
					};
					const	plug = function(end) { return (local((CONNECTORS[link_connector(link, end)] || {name: ""}).name)); };
					const	cable = {
						map: map.name,
						from: from ? object_label(from) : "",
						from_port: port(from, "from"),
						to: to ? object_label(to) : "",
						to_port: port(to, "to"),
						plug: plug("from") === plug("to") ? plug("from") : plug("from") + " - " + plug("to"),
						label: link.label || ""
					};

					out.cables.push(cable);
					[from, to].forEach(function(object, index) { const section = object && !(index && object === from) ? section_of(object.id) : null; if (section) section.cables.push(cable); });
				}
			);
		}
	);
	return (out);
}

/* AN OBJECT'S MAINTENANCE, A ROW EACH: WHAT, HOW OFTEN, LAST, NEXT */
function
	export_care(object)
{
	return ((object.care || []).map(function(plan) { const state = care_state(object, plan); return ([plan.title, t(1494, plan.months), state.last ? date_text(state.last) : t(1496), date_text(state.next)]); }));
}

/* SEVERAL DEVICES: WHAT THEY ADD UP TO, AND EACH ONE'S SHARE. null FOR ONE ALONE */
function
	export_summary(data)
{
	const	devices = data.device.filter(function(object) { const totals = totals_of([object]); return (totals.ram.count + totals.disk.count + totals.cpu.count > 0); });
	const	rows = totals_rows(totals_of(data.device.concat(data.part)), false);

	if (data.sections.length < 2 || !rows.length)
		return (null);

	const	value = function(object, key) { const row = totals_rows(totals_of([object]), true).find(function(one) { return (one.key === key); }); return (row ? (key === "cpu" ? row.detail.split("; ")[0] : row.value) : ""); };
	const	out = [{title: t(1507), head: null, rows: [[t(1454), String(data.device.length)]].concat(rows.map(function(row) { return ([row.label, row.value + (row.detail ? " (" + row.detail + ")" : "")]); }))}];

	if (devices.length)
		out.push({title: t(1454), head: [t(1459), t(1508), t(1509), t(1510)], rows: devices.map(function(object) { return ([object_label(object), value(object, "ram"), value(object, "disk"), value(object, "cpu")]); })});

	return (out);
}

/*
** EACH KIND OF TABLE HAS ITS OWN COLOUR, SO THE PROGRAMS ARE NOT TAKEN FOR THE
** HARDWARE: head BEHIND THE FIRST ROW, row BEHIND THE OTHERS, title THE HEADING.
** PDF GETS THE SAME ONES FROM STYLE.CSS (.print_page .programs ...).
*/
const	EXPORT_TINTS = {
	hardware: {head: "FBE3AE", row: null, title: "9A6A00"},
	programs: {head: "CFE2FA", row: "F6FAFF", title: "1F5F9E"},
	other: {head: "E6E7EB", row: null, title: "9A6A00"}
};

/* WHICH ICON A PROGRAM SHOWS: ITS OWN, OR ITS TYPE'S */
function
	export_icon_key(object)
{
	return ("icon:" + (icon_data(object.icon) ? object.icon : "type:" + object.type));
}

/* THE ICONS OF EVERY PROGRAM IN THE REPORT AS PNG, EACH ONE ONCE: {KEY: {url, w, h}} */
async function
	export_icons(data)
{
	const	out = {};

	for (const object of data.program)
	{
		const	key = export_icon_key(object);
		const	picture = new Image();
		const	art = object_art(object);

		if (out[key])
			continue ;

		if (icon_data(object.icon))
			picture.src = "data:image/png;base64," + icon_data(object.icon);
		else
			picture.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"64\" height=\"64\" viewBox=\"" + art.view + "\" style=\"color: #3A3D45; --qp_accent: #D98E00\">" + art.inner + "</svg>");

		try
		{
			await picture.decode();

			const	canvas = document.createElement("canvas");

			canvas.width = picture.naturalWidth || 64;
			canvas.height = picture.naturalHeight || 64;
			canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
			out[key] = {url: canvas.toDataURL("image/png"), w: canvas.width, h: canvas.height};
		}
		catch (error) {}
	}

	return (out);
}

/*
** A SECTION AS PARTS: [{title, head (OR null), rows, kind, icons}], [{title,
** log}] OR [{title, photos}]. FOR PDF, WORD AND TEXT.
*/
function
	export_tables(section)
{
	const	object = section.object;
	const	facts = [[t(1460), local(type_of(object.type).meta.name)]];
	const	out = [];
	const	rest = function(one, name) { return (export_fields(one).filter(function(field) { return (field.value.text !== name); }).map(function(field) { return (field.label + ": " + field.value.text); }).join("\n")); };

	if (object_cell(object, "where"))
		facts.push([t(1461), object_cell(object, "where")]);

	export_fields(object).forEach(function(field) { facts.push([field.label, field.value.text]); });
	out.push({title: t(1470), head: null, rows: facts});

	/* ITS OWN PHOTOS AND ITS PARTS' (A PART HAS NO SECTION OF ITS OWN) */
	const	photos = unique_list([object].concat(section.parts).reduce(function(list, one) { return (list.concat(variant_list(one, "photos"))); }, []));

	if (photos.length)
		out.push({title: t(1506), photos: photos});

	const	totals = object_children(object.id).length ? totals_rows(totals_of([object]), true) : [];

	if (totals.length)
		out.push({title: t(1507), kind: "sum", head: null, rows: totals.map(function(row) { return ([row.label, row.value + (row.detail ? " (" + row.detail + ")" : "")]); })});

	if (section.parts.length)
		out.push({title: t(1455), kind: "hardware", head: [t(1460), t(1459), t(1470)], rows: section.parts.map(function(one) { return ([local(type_of(one.type).meta.name), object_label(one), rest(one, object_label(one))]); })});

	if (section.programs.length)
		out.push({title: t(1456), kind: "programs", icons: section.programs.map(export_icon_key), head: [t(1459), t(1470)], rows: section.programs.map(function(one) { return ([object_label(one), rest(one, object_label(one))]); })});

	if (section.cables.length)
		out.push({title: t(1458), head: [t(1464), t(1466), t(1468)], rows: section.cables.map(function(one) { return ([one.from + (one.from_port ? " (" + one.from_port + ")" : ""), one.to + (one.to_port ? " (" + one.to_port + ")" : ""), one.plug + (one.label ? ", " + one.label : "")]); })});

	if (object.note)
		out.push({title: t(1462), head: null, rows: [[object.note]]});

	if ((object.care || []).length)
		out.push({title: t(1489), head: [t(1503), t(1520), t(1518), t(1519)], rows: export_care(object)});

	if ((object.log || []).length)
		out.push({title: t(1482), log: log_sorted(object)});

	if ((object.history || []).length)
		out.push({title: t(1471), head: null, rows: object.history.slice(-20).reverse().map(function(entry) { return ([date_text(entry.at) + " " + time_text(entry.at), history_text(entry)]); })});

	return (out);
}

/* WHERE TO, WRITE IT, SAY SO */
async function
	export_as(kind, list)
{
	if (kind === "png")
	{
		objects_export(list);
		return ;
	}

	const	name = list.length === 1 ? object_label(list[0]) : app.doc.name || "objects";
	var		path = await window.qp.browse("save", file_name_of(name) + "." + kind);
	var		answer = null;

	if (!path)
		return ;

	if (!path.toLowerCase().endsWith("." + kind))
		path += "." + kind;

	const	data = export_collect(list);

	data.summary = export_summary(data);
	data.photos = kind === "pdf" || kind === "docx" ? await export_photos(data) : {};
	data.icons = kind === "pdf" || kind === "docx" ? await export_icons(data) : {};

	if (kind === "txt")
		answer = await call("disk.write_text", {path: path, text: "\ufeff" + export_text(name, data)});
	else if (kind === "pdf")
		answer = await export_pdf(path, name, data);
	else
		answer = await call("disk.write_base64", {path: path, data: await zip_make(kind === "xlsx" ? export_xlsx(data) : export_docx(name, data))});

	if (answer.ok)
		toast(t(1473, path.split(/[\\/]/).pop()), "good");
	else
		toast_answer(answer);
}

/* EVERY PHOTO THE REPORT SHOWS, READ AND MEASURED ONCE: {FILE ID: {url, w, h}} */
async function
	export_photos(data)
{
	const	out = {};
	var		ids = [];

	data.sections.forEach(
		function(section)
		{
			export_tables(section).forEach(
				function(table)
				{
					ids = ids.concat(table.photos || []);
					(table.log || []).forEach(function(entry) { (entry.body || []).forEach(function(part) { if (part.p) ids.push(part.p); }); });
				}
			);
		}
	);

	for (const id of unique_list(ids))
	{
		const	picture = await pe_picture(id);

		if (picture)
			out[id] = {url: picture.src, w: picture.naturalWidth, h: picture.naturalHeight};
	}

	return (out);
}

/* ******************************** TEXT ******************************** */

function
	export_text(name, data)
{
	const	lines = [name, t(1472, date_text(now_text())), ""];

	const	file_name = function(id) { return ("[" + ((app.doc.files[id] || {}).name || t(1506)) + "]"); };

	(data.summary ? [{title: t(1513), tables: data.summary}] : []).concat(data.sections.map(function(section) { return ({title: object_label(section.object), tables: export_tables(section)}); })).forEach(
		function(part)
		{
			lines.push("=".repeat(72), part.title, "=".repeat(72), "");
			part.tables.forEach(
				function(table)
				{
					/* A TEXT FILE HOLDS NO PICTURES: THEIR NAMES */
					if (table.photos || table.log)
					{
						lines.push(table.title, "-".repeat(table.title.length));
						(table.photos || []).forEach(function(id) { lines.push(file_name(id)); });
						(table.log || []).forEach(
							function(entry)
							{
								lines.push(date_text(entry.at) + "  " + (entry.title || t(1482)));
								(entry.body || []).forEach(function(one) { (one.p ? file_name(one.p) : one.t).split("\n").forEach(function(line) { lines.push("    " + line); }); });
							}
						);
						lines.push("");
						return ;
					}

					const	wide = table.rows[0].length > 1 ? Math.min(28, Math.max.apply(null, table.rows.map(function(row) { return (row[0].length); }))) : 0;

					lines.push(table.title, "-".repeat(table.title.length));
					table.rows.forEach(
						function(row)
						{
							const	rest = row.slice(1).filter(function(cell) { return (cell); }).map(function(cell) { return (cell.replace(/\s*\n\s*/g, ", ")); });

							if (row.length === 1)
								lines.push(row[0].replace(/\r?\n/g, "\r\n"));
							else
								lines.push((row[0].padEnd(wide) + "  " + rest.join(" | ")).trimEnd());
						}
					);
					lines.push("");
				}
			);
		}
	);
	return (lines.join("\r\n"));
}

/* ******************************** PDF ********************************* */

/*
** THE PAGE PRINTS ITSELF: THE REPORT IS PUT INTO IT FOR A MOMENT, SEEN ONLY
** ON PAPER (@media print), AND WEBVIEW2 WRITES THE PDF. ITS TEXT IS REAL TEXT.
*/
async function
	export_pdf(path, name, data)
{
	const	report = el("div", "print_page");
	const	old = document.querySelector(".print_page");

	if (old)
		return ({ok: false, code: "busy", error: t(1474)});

	const	picture = function(id)
	{
		const	node = el("img", "print_photo");

		node.alt = "";
		node.src = data.photos[id].url;
		return (node);
	};

	(data.summary ? [{title: t(1513) + ": " + name, icon: "", tables: data.summary}] : []).concat(data.sections.map(function(section) { return ({title: object_label(section.object), icon: object_icon(section.object), tables: export_tables(section)}); })).forEach(
		function(part)
		{
			const	box = report.appendChild(el("section"));
			const	head = box.appendChild(el("header"));

			head.innerHTML = part.icon;
			head.appendChild(el("h1", null, part.title));
			part.tables.forEach(
				function(table)
				{
					if (table.photos)
					{
						const	shown = table.photos.filter(function(id) { return (data.photos[id]); });

						if (!shown.length)
							return ;

						box.appendChild(el("h2", null, table.title));

						const	grid = box.appendChild(el("div", "print_photos"));

						shown.forEach(function(id) { grid.appendChild(picture(id)); });
						return ;
					}

					if (table.log)
					{
						box.appendChild(el("h2", null, table.title));
						table.log.forEach(
							function(entry)
							{
								const	one = box.appendChild(el("div", "print_log"));

								one.appendChild(el("h3", null, date_text(entry.at) + "  " + (entry.title || "")));
								(entry.body || []).forEach(
									function(piece)
									{
										if (piece.p && data.photos[piece.p])
											one.appendChild(picture(piece.p));
										else if (piece.t)
											one.appendChild(el("p", null, piece.t));
									}
								);
							}
						);
						return ;
					}

					const	node = el("table", table.head ? "lines " + (table.kind || "other") : table.rows[0].length === 1 ? "note" : "facts " + (table.kind || ""));

					box.appendChild(el("h2", table.kind || null, table.title));

					if (table.head)
					{
						const	row = node.appendChild(el("thead")).appendChild(el("tr"));

						table.head.forEach(function(cell) { row.appendChild(el("th", null, cell)); });
					}

					const	rows = node.appendChild(el("tbody"));

					table.rows.forEach(
						function(cells, at)
						{
							const	row = rows.appendChild(el("tr"));

							cells.forEach(
								function(cell, column)
								{
									const	place = row.appendChild(el("td", null, table.icons && !column ? null : cell));

									if (!table.icons || column)
										return ;

									/* A PROGRAM: ITS ICON AT THE LEFT OF ITS NAME */
									const	line = place.appendChild(el("div", "print_program"));
									const	image = line.appendChild(el("img"));

									image.alt = "";

									if (data.icons[table.icons[at]])
										image.src = data.icons[table.icons[at]].url;
									else
										image.style.visibility = "hidden";

									line.appendChild(el("span", null, cell));
								}
							);
						}
					);
					box.appendChild(node);
				}
			);
		}
	);
	document.body.appendChild(report);

	try
	{
		/* PRINTED ONLY WHEN EVERY PICTURE CAN BE SEEN */
		await Promise.all(Array.from(report.querySelectorAll("img")).map(function(node) { return (node.decode ? node.decode().catch(function() {}) : null); }));
		return (await window.qp.pdf(path, name));
	}
	finally
	{
		report.remove();
	}
}

/* ************************** OFFICE FILES (ZIP) ************************* */

/* TEXT FOR XML: ESCAPED, WITHOUT THE CONTROL CHARACTERS XML DOES NOT ALLOW */
function
	xml_text(text)
{
	return (
		String(text)
			.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
			.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "$1")
			.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
	);
}

function
	crc32(bytes)
{
	var		crc = -1;

	if (!crc32.table)
		crc32.table = Array.from({length: 256}, function(unused, index) { var one = index; for (var bit = 0; bit < 8; bit++) one = one & 1 ? 0xEDB88320 ^ (one >>> 1) : one >>> 1; return (one >>> 0); });

	for (var at = 0; at < bytes.length; at++)
		crc = crc32.table[(crc ^ bytes[at]) & 255] ^ (crc >>> 8);

	return ((crc ^ -1) >>> 0);
}

/* {NAME: TEXT OR BYTES} INTO A .zip (WHAT .xlsx AND .docx ARE). RESOLVES WITH IT IN BASE64 */
async function
	zip_make(files)
{
	const	coder = new TextEncoder();
	const	parts = [];
	const	list = [];
	var		at = 0;

	const	numbers = function(pairs)
	{
		const	out = new Uint8Array(pairs.reduce(function(sum, pair) { return (sum + pair[0]); }, 0));
		var		place = 0;

		pairs.forEach(function(pair) { for (var byte = 0; byte < pair[0]; byte++) out[place++] = Math.floor(pair[1] / Math.pow(256, byte)) & 255; });
		return (out);
	};

	for (const name of Object.keys(files))
	{
		const	title = coder.encode(name);
		const	plain = typeof(files[name]) === "string" ? coder.encode(files[name]) : files[name];
		const	small = new Uint8Array(await new Response(new Blob([plain]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());

		/* VERSION 2.0, UTF-8 NAMES, DEFLATE, 1 JANUARY 2026 */
		const	facts = [[2, 20], [2, 0x0800], [2, 8], [2, 0], [2, 0x5C21], [4, crc32(plain)], [4, small.length], [4, plain.length], [2, title.length], [2, 0]];
		const	head = numbers([[4, 0x04034B50]].concat(facts));

		parts.push(head, title, small);
		list.push(numbers([[4, 0x02014B50], [2, 20]].concat(facts, [[2, 0], [2, 0], [2, 0], [4, 0], [4, at]])), title);
		at += head.length + title.length + small.length;
	}

	const	size = list.reduce(function(sum, part) { return (sum + part.length); }, 0);
	const	count = Object.keys(files).length;
	const	blob = new Blob(parts.concat(list, [numbers([[4, 0x06054B50], [2, 0], [2, 0], [2, count], [2, count], [4, size], [4, at], [2, 0]])]));

	return (new Promise(
		function(resolve)
		{
			const	reader = new FileReader();

			reader.onload = function() { resolve(reader.result.slice(reader.result.indexOf(",") + 1)); };
			reader.readAsDataURL(blob);
		}
	));
}

/* ************************* READING A DOCUMENT ************************* */

const	ZIP_MOST = 64 * 1024 * 1024; /* ONE FILE OF A .zip, UNPACKED. MORE THAN THAT IS NOT TEXT */

/*
** THE FILES OF A .zip WHOSE NAMES want(name) SAYS YES TO: {NAME: BYTES}. null: NOT A .zip.
** ONE THAT IS BROKEN OR TOO BIG IS LEFT OUT.
*/
async function
	zip_read(bytes, want)
{
	const	view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
	const	out = {};
	var		end = bytes.length - 22;

	/* ITS LIST IS AT THE END, BEFORE A COMMENT OF UP TO 64 KB */
	while (end >= 0 && end > bytes.length - 65558 && view.getUint32(end, true) !== 0x06054B50)
		end--;

	if (end < 0 || view.getUint32(end, true) !== 0x06054B50)
		return (null);

	var		at = view.getUint32(end + 16, true);
	var		count = view.getUint16(end + 10, true);

	for (; count > 0 && at + 46 <= bytes.length && view.getUint32(at, true) === 0x02014B50; count--)
	{
		const	title = view.getUint16(at + 28, true);
		const	name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + title));
		const	place = view.getUint32(at + 42, true);

		if (want(name) && place + 30 <= bytes.length)
		{
			const	start = place + 30 + view.getUint16(place + 26, true) + view.getUint16(place + 28, true);
			const	raw = bytes.slice(start, start + view.getUint32(at + 20, true));
			const	plain = view.getUint16(at + 10, true) === 0 ? raw : await zip_unpack(raw);

			if (plain)
				out[name] = plain;
		}

		at += 46 + title + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
	}

	return (out);
}

async function
	zip_unpack(raw)
{
	const	parts = [];
	var		size = 0;

	try
	{
		const	reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();

		for (;;)
		{
			const	step = await reader.read();

			if (step.done)
				break ;

			size += step.value.length;

			if (size > ZIP_MOST)
			{
				reader.cancel();
				return (null);
			}

			parts.push(step.value);
		}

		return (new Uint8Array(await new Blob(parts).arrayBuffer()));
	}
	catch (error)
	{
		return (null);
	}
}

/* THE TEXT IN A PARAGRAPH OF WORD OR POWERPOINT */
function
	office_words(node)
{
	return (
		Array.prototype.map.call(
			node.children,
			function(child)
			{
				const	name = child.localName;

				if (name === "t")
					return (child.textContent);

				if (name === "tab")
					return ("\t");

				if (name === "br" || name === "cr")
					return ("\n");

				/* THE SAME TEXT AGAIN FOR AN OLDER OFFICE; ITS LOOK, NOT ITS WORDS */
				if (name === "Fallback" || name === "pPr" || name === "rPr")
					return ("");

				return (office_words(child));
			}
		).join("")
	);
}

/* THE PARAGRAPHS AND TABLES OF A WORD DOCUMENT AS LINES: "# A HEADING", "- A POINT", "A | ROW" */
function
	office_lines(node, out)
{
	Array.prototype.forEach.call(
		node.children,
		function(child)
		{
			const	kids = function(of, name) { return (Array.prototype.filter.call(of.children, function(one) { return (one.localName === name); })); };

			if (child.localName === "p")
			{
				const	look = kids(child, "pPr")[0];
				const	style = look && kids(look, "pStyle")[0] ? kids(look, "pStyle")[0].getAttribute("w:val") || "" : "";
				const	level = /^(?:Heading|Balk)(\d)/i.exec(style);
				const	words = office_words(child).trim();

				out.push(words && level ? "#".repeat(Number(level[1])) + " " + words : words && look && kids(look, "numPr").length ? "- " + words : words);
			}
			else if (child.localName === "tbl")
				kids(child, "tr").forEach(
					function(row)
					{
						out.push(kids(row, "tc").map(function(cell) { const lines = []; office_lines(cell, lines); return (lines.filter(Boolean).join(" ")); }).join(" | "));
					}
				);
			else if (child.localName === "sdt" || child.localName === "sdtContent" || child.localName === "body")
				office_lines(child, out);
		}
	);
}

function
	office_xml(bytes)
{
	return (new DOMParser().parseFromString(new TextDecoder().decode(bytes), "application/xml"));
}

/* AN EXCEL CELL'S NUMBER AS IT IS SEEN: DAYS SINCE 1900 AS A DATE, 0.25 AS 25 % */
function
	office_cell(text, format)
{
	const	value = Number(text);

	if (!format || text === "" || isNaN(value))
		return (text);

	if (format === "%")
		return (Math.round(value * 10000) / 100 + " %");

	const	date = new Date(Math.round((value - 25569) * 86400) * 1000);

	if (isNaN(date.getTime()))
		return (text);

	return ([/d/.test(format) ? date.toISOString().slice(0, 10) : "", /t/.test(format) ? date.toISOString().slice(11, 16) : ""].filter(Boolean).join(" "));
}

/* THE SHEETS OF AN EXCEL FILE: [{name, rows: [{number, cells: [TEXT]}]}], WITHOUT THE EMPTY ROWS */
function
	office_sheets(files)
{
	const	all = function(node, name) { return (Array.prototype.slice.call(node.getElementsByTagNameNS("*", name))); };
	const	shared = files["xl/sharedStrings.xml"] ? all(office_xml(files["xl/sharedStrings.xml"]), "si").map(function(one) { return (all(one, "t").filter(function(text) { return (text.parentNode.localName !== "rPh"); }).map(function(text) { return (text.textContent); }).join("")); }) : [];
	const	where = {};
	const	own = {};
	var		formats = [];

	if (!files["xl/workbook.xml"] || !files["xl/_rels/workbook.xml.rels"])
		return ([]);

	/* WHICH LOOKS ARE A DATE ("d"), A TIME ("t"), BOTH, OR A PERCENTAGE */
	if (files["xl/styles.xml"])
	{
		const	styles = office_xml(files["xl/styles.xml"]);

		all(styles, "numFmt").forEach(function(one) { own[one.getAttribute("numFmtId")] = String(one.getAttribute("formatCode")).replace(/"[^"]*"|\\.|\[[^\]]*\]/g, ""); });
		formats = word_kids(all(styles, "cellXfs")[0], "xf").map(
			function(one)
			{
				const	id = Number(one.getAttribute("numFmtId")) || 0;
				const	code = own[id] || (id >= 14 && id <= 17 ? "d" : id === 22 ? "dh" : (id >= 18 && id <= 21) || (id >= 45 && id <= 47) ? "h" : id === 9 || id === 10 ? "%" : "");

				return (/%/.test(code) ? "%" : (/[dy]/i.test(code) ? "d" : "") + (/[hs]/i.test(code) ? "t" : ""));
			}
		);
	}

	all(office_xml(files["xl/_rels/workbook.xml.rels"]), "Relationship").forEach(function(one) { where[one.getAttribute("Id")] = one.getAttribute("Target").replace(/^\/?(?:xl\/)?/, "xl/"); });
	return (
		all(office_xml(files["xl/workbook.xml"]), "sheet").filter(function(sheet) { return (!!files[where[word_attr(sheet, "id")]]); }).map(
			function(sheet)
			{
				const	rows = all(office_xml(files[where[word_attr(sheet, "id")]]), "row").map(
					function(row, index)
					{
						const	cells = [];

						all(row, "c").forEach(
							function(cell)
							{
								const	letters = /^[A-Z]+/.exec(cell.getAttribute("r") || "");
								const	value = all(cell, "v")[0];
								const	kind = cell.getAttribute("t");
								const	column = letters ? letters[0].split("").reduce(function(sum, letter) { return (sum * 26 + letter.charCodeAt(0) - 64); }, 0) - 1 : cells.length;

								if (column >= 1000)
									return ;

								if (kind === "inlineStr")
									cells[column] = all(cell, "t").map(function(text) { return (text.textContent); }).join("");
								else if (!value)
									cells[column] = "";
								else if (kind === "s")
									cells[column] = shared[Number(value.textContent)] || "";
								else if (kind === "b")
									cells[column] = value.textContent === "1" ? "TRUE" : "FALSE";
								else
									cells[column] = kind && kind !== "n" ? value.textContent : office_cell(value.textContent, formats[Number(cell.getAttribute("s")) || 0]);
							}
						);
						return ({number: Number(row.getAttribute("r")) || index + 1, cells: Array.from(cells, function(cell) { return (cell || ""); })});
					}
				).filter(function(row) { return (row.cells.some(Boolean)); });

				return ({name: sheet.getAttribute("name"), rows: rows});
			}
		)
	);
}

/* WHAT OF AN OFFICE FILE HAS ITS WORDS */
function
	paper_parts(name)
{
	return (/^word\/document\.xml$|^xl\/(?:workbook|sharedStrings|styles)\.xml$|^xl\/_rels\/workbook\.xml\.rels$|^xl\/worksheets\/[^/]+\.xml$|^ppt\/slides\/slide\d+\.xml$/.test(name));
}

const	PAPER_TEXT = ["txt", "csv", "md", "log", "json", "xml", "ini", "conf", "cfg", "yml", "yaml", "html", "htm", "sql", "bat", "cmd", "ps1", "sh", "reg", "rsc", "svg"];

/* THE WORDS IN A FILE, OR null WHEN IT IS NONE OF THOSE THAT CAN BE READ HERE (.pdf, .doc ...) */
async function
	paper_text(name, bytes)
{
	const	ending = name.split(".").pop().toLowerCase();

	if (PAPER_TEXT.indexOf(ending) >= 0)
	{
		if (bytes[0] === 0xFF && bytes[1] === 0xFE)
			return (new TextDecoder("utf-16le").decode(bytes));

		try
		{
			return (new TextDecoder("utf-8", {fatal: true}).decode(bytes));
		}
		catch (error)
		{
			/* AN OLD TURKISH NOTEPAD'S */
			return (new TextDecoder("windows-1254").decode(bytes));
		}
	}

	if (["docx", "docm", "xlsx", "xlsm", "pptx", "pptm"].indexOf(ending) < 0)
		return (null);

	const	files = await zip_read(bytes, paper_parts);

	if (!files)
		return (null);

	if (files["word/document.xml"])
	{
		const	lines = [];

		office_lines(office_xml(files["word/document.xml"]).documentElement, lines);
		return (lines.join("\n").replace(/\n{3,}/g, "\n\n").trim());
	}

	if (files["xl/workbook.xml"])
		return (office_sheets(files).map(function(sheet) { return ("# " + sheet.name + "\n" + sheet.rows.map(function(row) { return (row.cells.join("\t")); }).join("\n")); }).join("\n\n").trim());

	return (
		Object.keys(files)
			.filter(function(one) { return (one.indexOf("ppt/") === 0); })
			.sort(function(a, b) { return (parseInt(a.replace(/\D/g, ""), 10) - parseInt(b.replace(/\D/g, ""), 10)); })
			.map(
				function(one, index)
				{
					return ("# " + (index + 1) + "\n" + Array.prototype.map.call(office_xml(files[one]).getElementsByTagNameNS("*", "p"), function(line) { return (office_words(line).trim()); }).filter(Boolean).join("\n"));
				}
			)
			.join("\n\n")
	);
}

/* ************************ A WORD DOCUMENT AS PAGES ************************ */

/*
** A .docx DRAWN AS WORD WOULD PRINT IT, NEARLY: ITS PAGES, STYLES, LISTS, TABLES, PICTURES, HEADER
** AND FOOTER. NO WORD IS NEEDED ON THE PC. EVERY NODE IS MADE HERE FROM WHAT THE FILE SAYS, NOTHING
** OF IT IS PUT INTO THE PAGE AS IT IS. WHERE A PAGE ENDS IS MEASURED (word_paginate), SO A LINE CAN
** STAND ON ANOTHER PAGE THAN IN WORD.
**
** WORD'S UNITS: 20 TO A POINT (/ 15 = PIXELS), BORDERS 8 TO A POINT, LETTERS 2 TO A POINT,
** PICTURES 9525 TO A PIXEL.
*/
const	WORD_SIGNS = {F0B7: "\u2022", F0A7: "\u25aa", F0D8: "\u27a2", F0FC: "\u2713", F076: "\u2756", F0E0: "\u2192", F06F: "\u25cb", F0A8: "\u25a1", F0FE: "\u2611"};

function
	word_kids(node, name)
{
	return (node ? Array.prototype.filter.call(node.children, function(one) { return (one.localName === name); }) : []);
}

function
	word_kid(node, name)
{
	return (word_kids(node, name)[0] || null);
}

/* AN ATTRIBUTE BY ITS NAME WITHOUT "w:" OR "r:" */
function
	word_attr(node, name)
{
	const	found = node ? Array.prototype.find.call(node.attributes, function(one) { return (one.localName === name); }) : null;

	return (found ? found.value : "");
}

function
	word_val(node, name)
{
	return (word_attr(word_kid(node, name), "val"));
}

/* <w:b/> IS ON, <w:b w:val="0"/> OFF, NONE: undefined */
function
	word_on(node, name)
{
	const	kid = word_kid(node, name);

	return (kid ? !/^(?:0|false|off|none)$/i.test(word_attr(kid, "val")) : undefined);
}

function
	word_color(value)
{
	return (/^[0-9A-F]{6}$/i.test(value || "") ? "#" + value : "");
}

function
	word_border(node)
{
	const	kind = word_attr(node, "val");

	if (!node || !kind)
		return ("");

	if (kind === "nil" || kind === "none")
		return ("none");

	return (Math.max(1, Math.round(Number(word_attr(node, "sz") || 4) / 6 * 10) / 10) + "px " + ({double: "double", dashed: "dashed", dotted: "dotted", dashSmallGap: "dashed"}[kind] || "solid") + " " + (word_color(word_attr(node, "color")) || "#000"));
}

/* HOW LETTERS LOOK, FROM A <w:rPr>, ONTO WHAT from SAYS ALREADY */
function
	word_run_look(node, from, book)
{
	const	look = Object.assign({}, from);
	const	fonts = word_kid(node, "rFonts");
	const	theme = word_attr(fonts, "asciiTheme");
	const	font = theme ? book.fonts[/^major/.test(theme) ? "major" : "minor"] : word_attr(fonts, "ascii") || word_attr(fonts, "hAnsi");

	if (!node)
		return (look);

	["b", "i", "strike", "dstrike", "caps", "smallCaps", "vanish"].forEach(function(name) { const on = word_on(node, name); if (typeof(on) !== "undefined") look[name] = on; });

	if (word_kid(node, "u"))
		look.u = word_val(node, "u") !== "none";

	if (font)
		look.font = font;

	if (Number(word_val(node, "sz")))
		look.size = Number(word_val(node, "sz")) / 2;

	if (word_kid(node, "color"))
		look.color = word_color(word_val(node, "color"));

	if (word_kid(node, "highlight"))
		look.back = {none: "", darkYellow: "#808000", darkBlue: "#000080", darkRed: "#800000", darkGreen: "#008000", darkCyan: "#008080", darkMagenta: "#800080", lightGray: "#C0C0C0", darkGray: "#808080"}[word_val(node, "highlight")];

	if (word_kid(node, "highlight") && typeof(look.back) === "undefined")
		look.back = /^[a-z]+$/i.test(word_val(node, "highlight")) ? word_val(node, "highlight") : "";

	if (word_kid(node, "shd"))
		look.back = word_color(word_attr(word_kid(node, "shd"), "fill")) || look.back;

	if (word_kid(node, "vertAlign"))
		look.up = {superscript: "super", subscript: "sub"}[word_val(node, "vertAlign")] || "";

	return (look);
}

function
	word_run_paint(node, look)
{
	const	lines = [look.u ? "underline" : "", look.strike || look.dstrike ? "line-through" : ""].filter(Boolean).join(" ");
	const	style = node.style;

	if (look.b)
		style.fontWeight = "700";

	if (look.i)
		style.fontStyle = "italic";

	if (lines)
		style.textDecoration = lines;

	if (look.font)
		style.fontFamily = word_font(look.font);

	if (look.size)
		style.fontSize = (look.up ? look.size * 0.65 : look.size) + "pt";

	if (look.color)
		style.color = look.color;

	if (look.back)
		style.backgroundColor = look.back;

	if (look.up)
		style.verticalAlign = look.up;

	if (look.caps)
		style.textTransform = "uppercase";

	if (look.smallCaps)
		style.fontVariant = "small-caps";
}

/* HOW A PARAGRAPH STANDS, FROM A <w:pPr> */
function
	word_line_look(node, from)
{
	const	look = Object.assign({}, from);
	const	space = word_kid(node, "spacing");
	const	indent = word_kid(node, "ind");
	const	list = word_kid(node, "numPr");
	const	borders = word_kid(node, "pBdr");
	const	number = function(of, names) { const text = names.map(function(name) { return (word_attr(of, name)); }).find(Boolean); return (text && !isNaN(Number(text)) ? Number(text) / 15 : undefined); };
	const	set = function(name, value) { if (typeof(value) !== "undefined") look[name] = value; };

	if (!node)
		return (look);

	if (word_kid(node, "jc"))
		look.align = {center: "center", right: "right", end: "right", both: "justify", distribute: "justify"}[word_val(node, "jc")] || "left";

	set("before", number(space, ["before"]));
	set("after", number(space, ["after"]));

	if (word_attr(space, "line"))
		look.line = /^(?:exact|atLeast)$/.test(word_attr(space, "lineRule")) ? Number(word_attr(space, "line")) / 15 + "px" : Number(word_attr(space, "line")) / 240;

	set("left", number(indent, ["left", "start"]));
	set("right", number(indent, ["right", "end"]));

	if (indent && (word_attr(indent, "firstLine") || word_attr(indent, "hanging")))
		look.first = word_attr(indent, "hanging") ? -Number(word_attr(indent, "hanging")) / 15 : Number(word_attr(indent, "firstLine")) / 15;

	if (list)
	{
		if (word_kid(list, "numId"))
			look.list = word_val(list, "numId");

		if (word_kid(list, "ilvl"))
			look.level = Number(word_val(list, "ilvl")) || 0;
	}

	if (word_kid(node, "shd"))
		look.back = word_color(word_attr(word_kid(node, "shd"), "fill"));

	["top", "bottom", "left", "right"].forEach(function(side) { const border = word_border(word_kid(borders, side)); if (border) look["border_" + side] = border; });
	["keepNext", "contextualSpacing", "pageBreakBefore"].forEach(function(name) { const on = word_on(node, name); if (typeof(on) !== "undefined") look[name] = on; });

	/* ITS TAB STOPS, FROM LEFT TO RIGHT; "clear" TAKES ONE OF THE STYLE AWAY */
	if (word_kid(node, "tabs"))
	{
		const	stops = word_kids(word_kid(node, "tabs"), "tab").map(function(tab) { return ({kind: word_attr(tab, "val"), at: Number(word_attr(tab, "pos")) || 0, leader: word_attr(tab, "leader")}); });

		look.tabs = (look.tabs || []).filter(function(old) { return (!stops.some(function(stop) { return (stop.at === old.at); })); }).concat(stops.filter(function(stop) { return (stop.kind !== "clear"); })).sort(function(a, b) { return (a.at - b.at); });
	}

	return (look);
}

/* A STYLE AND THOSE IT IS BASED ON: {line, run, table} */
function
	word_style(book, id)
{
	const	node = book.styles[id];

	if (!node)
		return ({line: {}, run: {}, nodes: []});

	if (book.known[id])
		return (book.known[id]);

	/* A FILE THAT GOES IN CIRCLES ENDS HERE */
	book.known[id] = {line: {}, run: {}, nodes: []};

	const	from = word_style(book, word_val(node, "basedOn"));

	book.known[id] = {line: word_line_look(word_kid(node, "pPr"), from.line), run: word_run_look(word_kid(node, "rPr"), from.run, book), nodes: from.nodes.concat([node])};
	return (book.known[id]);
}

/* THE FILE, READ: STYLES, LISTS, FONTS, WHERE ITS PICTURES ARE */
function
	word_book(files, urls)
{
	const	book = {files: files, urls: urls, styles: {}, known: {}, lists: {}, kinds: {}, counts: {}, fonts: {major: "Calibri Light", minor: "Calibri"}, line: {}, run: {size: 10, font: "Times New Roman"}, usual: "", page: 0, pages: 0};
	const	styles = files["word/styles.xml"] ? office_xml(files["word/styles.xml"]).documentElement : null;
	const	numbers = files["word/numbering.xml"] ? office_xml(files["word/numbering.xml"]).documentElement : null;
	const	theme = files["word/theme/theme1.xml"] ? office_xml(files["word/theme/theme1.xml"]) : null;

	if (theme)
		["major", "minor"].forEach(function(name) { const latin = word_kid(theme.getElementsByTagNameNS("*", name + "Font")[0], "latin"); if (word_attr(latin, "typeface")) book.fonts[name] = word_attr(latin, "typeface"); });

	if (styles)
	{
		const	usual = word_kid(styles, "docDefaults");

		book.run = word_run_look(word_kid(word_kid(usual, "rPrDefault"), "rPr"), book.run, book);
		book.line = word_line_look(word_kid(word_kid(usual, "pPrDefault"), "pPr"), book.line);
		word_kids(styles, "style").forEach(
			function(one)
			{
				book.styles[word_attr(one, "styleId")] = one;

				if (word_attr(one, "type") === "paragraph" && /^(?:1|true)$/.test(word_attr(one, "default")))
					book.usual = word_attr(one, "styleId");
			}
		);
	}

	word_kids(numbers, "abstractNum").forEach(function(one) { book.kinds[word_attr(one, "abstractNumId")] = one; });
	word_kids(numbers, "num").forEach(
		function(one)
		{
			const	levels = {};
			const	starts = {};

			word_kids(book.kinds[word_val(one, "abstractNumId")], "lvl").forEach(function(level) { levels[word_attr(level, "ilvl")] = level; });
			word_kids(one, "lvlOverride").forEach(
				function(over)
				{
					const	at = word_attr(over, "ilvl");

					if (word_kid(over, "lvl"))
						levels[at] = word_kid(over, "lvl");

					if (word_kid(over, "startOverride"))
						starts[at] = Number(word_val(over, "startOverride"));
				}
			);
			book.lists[word_attr(one, "numId")] = {kind: word_val(one, "abstractNumId"), levels: levels, starts: starts};
		}
	);
	return (book);
}

/* A PART'S PICTURES AND LINKS BY THEIR IDS ("word/header1.xml": word/_rels/header1.xml.rels) */
function
	word_rels(book, part)
{
	const	bytes = book.files[part.replace(/([^/]+)$/, "_rels/$1.rels")];
	const	out = {};

	if (bytes)
		word_kids(office_xml(bytes).documentElement, "Relationship").forEach(function(one) { out[word_attr(one, "Id")] = word_attr(one, "TargetMode") === "External" ? "" : "word/" + word_attr(one, "Target").replace(/^\/?word\//, ""); });

	return (out);
}

function
	word_number(value, kind)
{
	const	letters = function(number) { return (String.fromCharCode(97 + (number - 1) % 26).repeat(Math.floor((number - 1) / 26) + 1)); };
	const	roman = function(number) { var out = ""; [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]].forEach(function(pair) { while (number >= pair[0]) { out += pair[1]; number -= pair[0]; } }); return (out); };

	if (value < 1 || value > 5000)
		return (String(value));

	return ({lowerLetter: letters(value), upperLetter: letters(value).toUpperCase(), lowerRoman: roman(value), upperRoman: roman(value).toUpperCase(), decimalZero: (value < 10 ? "0" : "") + value, none: ""}[kind] || (kind === "none" ? "" : String(value)));
}

/* THE NUMBER OR THE POINT BEFORE A PARAGRAPH OF A LIST: {text, look, run} OR null */
function
	word_mark(book, look)
{
	const	list = book.lists[look.list];
	const	at = look.level || 0;
	const	level = list ? list.levels[at] : null;

	if (!level)
		return (null);

	const	counts = book.counts[list.kind] = book.counts[list.kind] || [];
	const	begin = function(index) { const one = list.levels[index]; return (typeof(list.starts[index]) === "number" ? list.starts[index] : one && word_kid(one, "start") ? Number(word_val(one, "start")) : 1); };

	/* ANOTHER LIST OF THE SAME KIND THAT STARTS ANEW */
	if (typeof(list.starts[at]) === "number" && !list["begun" + at])
		counts[at] = undefined;

	list["begun" + at] = true;
	counts[at] = typeof(counts[at]) === "number" ? counts[at] + 1 : begin(at);
	counts.length = at + 1;

	const	kind = word_val(level, "numFmt");
	const	run = word_run_look(word_kid(level, "rPr"), {}, book);
	var		text = word_val(level, "lvlText");

	if (kind === "bullet")
		text = text.split("").map(function(letter) { const code = letter.charCodeAt(0); return (WORD_SIGNS[code.toString(16).toUpperCase()] || (code >= 0xE000 && code <= 0xF8FF ? "\u2022" : letter === "o" && /courier/i.test(run.font || "") ? "\u25cb" : letter)); }).join("");
	else
		text = text.replace(/%(\d)/g, function(all, number) { const index = Number(number) - 1; return (word_number(typeof(counts[index]) === "number" ? counts[index] : begin(index), word_on(level, "isLgl") ? "decimal" : word_val(list.levels[index], "numFmt"))); });

	run.font = kind === "bullet" ? "Arial" : undefined;

	if (!run.font)
		delete run.font;

	return ({text: text, run: run, line: word_line_look(word_kid(level, "pPr"), {})});
}

/* A PICTURE IN THE TEXT, OR AN EMPTY BOX AS BIG AS ONE THAT A BROWSER CAN'T SHOW (.emf, .wmf) */
function
	word_picture(book, part, id, width, height)
{
	const	name = part.rels[id] || "";
	const	bytes = book.files[name];
	const	kind = {png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", webp: "image/webp", svg: "image/svg+xml"}[name.split(".").pop().toLowerCase()];
	const	node = el(bytes && kind ? "img" : "span", "word_picture");

	if (bytes && kind)
	{
		node.src = URL.createObjectURL(new Blob([bytes], {type: kind}));
		book.urls.push(node.src);
	}
	else
		node.classList.add("none");

	if (width)
		node.style.width = Math.round(width) + "px";

	if (height)
		node.style[bytes && kind ? "aspectRatio" : "height"] = bytes && kind ? Math.round(width) + " / " + Math.round(height) : Math.round(height) + "px";

	return (node);
}

function
	word_drawing(book, part, node, look)
{
	const	place = word_kid(node, "inline") || word_kid(node, "anchor");
	const	size = word_kid(place, "extent");
	const	blip = node.getElementsByTagNameNS("*", "blip")[0];
	const	words = node.getElementsByTagNameNS("*", "txbxContent")[0];
	const	width = Number(word_attr(size, "cx")) / 9525 || 0;
	const	height = Number(word_attr(size, "cy")) / 9525 || 0;
	var		out = null;

	if (words)
	{
		out = el("span", "word_box");
		out.style.width = width + "px";
		word_blocks(book, part, words, out, {run: look});
	}
	else if (blip)
		out = word_picture(book, part, word_attr(blip, "embed"), width, height);

	/* ONE THAT THE TEXT GOES AROUND: AT ITS SIDE */
	if (out && place && place.localName === "anchor")
	{
		const	across = word_kid(place, "positionH");
		const	side = across && word_kid(across, "align") ? word_kid(across, "align").textContent : "";
		const	offset = across && word_kid(across, "posOffset") ? Number(word_kid(across, "posOffset").textContent) / 9525 : 0;

		if (word_kid(place, "wrapSquare") || word_kid(place, "wrapTight") || word_kid(place, "wrapThrough"))
			out.style.cssText += side === "right" || offset > 300 ? "float: right; margin: 0 0 6px 12px;" : "float: left; margin: 0 12px 6px 0;";
		else if (side === "center" || side === "right")
			out.style.cssText += "display: block; margin-left: auto;" + (side === "center" ? " margin-right: auto;" : "");
	}

	return (out);
}

/* A PAGE'S NUMBER IS NOT WHAT IT WAS WHEN THE FILE WAS SAVED: WRITTEN AT THE END. false: ANOTHER FIELD */
function
	word_page_number(field, out)
{
	const	kind = /^\s*(PAGE|NUMPAGES|SECTIONPAGES)\b/i.exec(field.asks);

	if (kind && !field.done)
		out.appendChild(el("span", null, "")).dataset.page = kind[1].toUpperCase() === "PAGE" ? "at" : "of";

	field.done = true;
	return (!!kind);
}

/* THE WORDS, PICTURES AND SIGNS IN A PARAGRAPH, INTO out. state.fields: "PAGE" AND THE LIKE, OPEN ONES */
function
	word_inline(book, part, node, out, look, state)
{
	Array.prototype.forEach.call(
		node.children,
		function(child)
		{
			const	name = child.localName;
			const	field = state.fields[state.fields.length - 1];

			if (name === "r")
			{
				const	style = word_val(word_kid(child, "rPr"), "rStyle");
				const	own = word_run_look(word_kid(child, "rPr"), style ? Object.assign({}, look, word_style(book, style).run) : look, book);
				const	span = el("span");

				if (own.vanish)
					return ;

				word_inline(book, part, child, span, own, state);

				if (span.firstChild)
				{
					word_run_paint(span, own);
					out.appendChild(span);
				}
			}
			else if (name === "t")
			{
				if (field && field.said && word_page_number(field, out))
					return ;

				/* SOME PROGRAMS WRITE A TAB AS A LETTER */
				child.textContent.split("\t").forEach(
					function(words, at)
					{
						if (at)
							out.appendChild(el("span", "word_tab", "\t"));

						if (words)
							out.appendChild(document.createTextNode(words));
					}
				);
			}
			else if (name === "tab")
				out.appendChild(el("span", "word_tab", "\t"));
			else if ((name === "br" && word_attr(child, "type") !== "page") || name === "cr")
				out.appendChild(el("br"));
			else if (name === "noBreakHyphen")
				out.appendChild(document.createTextNode("\u2011"));
			else if (name === "softHyphen")
				out.appendChild(document.createTextNode("\u00ad"));
			else if (name === "sym")
				out.appendChild(document.createTextNode(WORD_SIGNS[word_attr(child, "char").toUpperCase()] || "\u2022"));
			else if (name === "fldChar")
			{
				const	kind = word_attr(child, "fldCharType");

				if (kind === "begin")
					state.fields.push({asks: "", said: false, done: false});
				else if (field && kind === "separate")
					field.said = true;
				else if (kind === "end")
				{
					/* ONE THAT HAS NO TEXT IN THE FILE */
					if (field)
						word_page_number(field, out);

					state.fields.pop();
				}
			}
			else if (name === "instrText" && field)
				field.asks += child.textContent;
			else if (name === "fldSimple")
			{
				state.fields.push({asks: word_attr(child, "instr"), said: true, done: false});
				word_inline(book, part, child, out, look, state);
				state.fields.pop();
			}
			else if (name === "drawing")
			{
				const	picture = word_drawing(book, part, child, look);

				if (picture)
					out.appendChild(picture);
			}
			else if (name === "pict" || name === "object")
			{
				/* AS OLDER WORDS WROTE THEM: ITS SIZE IS IN A STYLE */
				const	image = child.getElementsByTagNameNS("*", "imagedata")[0];
				const	style = image ? word_attr(image.parentNode, "style") : "";
				const	size = function(which) { const found = new RegExp("(?:^|;)\\s*" + which + ":\\s*([\\d.]+)(pt|px|in)").exec(style); return (found ? Number(found[1]) * {pt: 4 / 3, px: 1, in: 96}[found[2]] : 0); };

				if (image)
					out.appendChild(word_picture(book, part, word_attr(image, "id"), size("width"), size("height")));
			}
			else if (name === "footnoteReference" || name === "endnoteReference")
				out.appendChild(el("sup", null, word_attr(child, "id")));
			else if (name === "AlternateContent")
				word_inline(book, part, word_kid(child, "Choice") || word_kid(child, "Fallback") || child, out, look, state);
			else if (["hyperlink", "ins", "moveTo", "smartTag", "sdt", "sdtContent", "Choice", "Fallback", "oMath", "oMathPara", "e", "num", "den", "sup", "sub", "f", "rad", "sSup", "sSub", "d"].indexOf(name) >= 0)
				word_inline(book, part, child, out, look, state);
		}
	);
}

/*
** "TITLE ........ 7", "LOGO     Confidential     Page 3": THE FIRST TAB GOES TO THE FIRST STOP, THE
** NEXT TO THE NEXT. ONE TO THE MIDDLE OR THE RIGHT EDGE TAKES THE ROOM THERE IS.
*/
function
	word_tabs_set(line, stops)
{
	const	tabs = Array.prototype.slice.call(line.querySelectorAll(".word_tab"));
	const	wide = tabs.filter(function(tab, at) { return (stops[at] && /^(?:center|right|end)$/.test(stops[at].kind)); });

	if (!wide.length)
		return ;

	line.classList.add("word_tabbed");
	wide.forEach(
		function(tab)
		{
			const	stop = stops[tabs.indexOf(tab)];

			tab.className = "word_tab wide" + (/dot/i.test(stop.leader) ? " dots" : /hyphen|under|heavy/i.test(stop.leader) ? " under" : "");
			tab.textContent = "";

			/* THE PIECES HAVE TO STAND IN ONE ROW */
			if (tab.parentNode !== line)
				tab.parentNode.replaceWith.apply(tab.parentNode, tab.parentNode.childNodes);
		}
	);

	if (stops[tabs.indexOf(wide[wide.length - 1])].kind === "center")
		line.appendChild(el("span", "word_tab wide"));
}

/* HOW HIGH A FONT'S LINE IS, FOR EACH PIXEL OF ITS SIZE (CALIBRI 1.22, ARIAL 1.15 ...) */
function
	word_font_high(font)
{
	const	known = word_font_high.known = word_font_high.known || {};

	if (!known[font])
	{
		const	pen = document.createElement("canvas").getContext("2d");

		pen.font = "100px " + word_font(font);

		const	size = pen.measureText("x");

		known[font] = clamp((size.fontBoundingBoxAscent + size.fontBoundingBoxDescent) / 100 || 1.2, 1, 1.6);
	}

	return (known[font]);
}

function
	word_font(name)
{
	return ("\"" + String(name || "Calibri").replace(/["\\;]/g, "") + "\", Calibri, Carlito, Arial, sans-serif");
}

function
	word_paragraph(book, part, node, frame)
{
	const	own = word_kid(node, "pPr");
	const	id = word_val(own, "pStyle") || book.usual;
	const	style = word_style(book, id);
	const	named = Object.assign({}, book.line, frame.line, style.line);
	const	direct = word_line_look(own, {});
	const	run = Object.assign({}, book.run, frame.run, style.run);
	const	out = el("div", "word_line");
	const	mark = word_mark(book, Object.assign({}, named, direct));
	const	look = Object.assign({}, named, mark ? mark.line : {}, direct);
	const	state = {fields: []};
	const	css = out.style;

	word_run_paint(out, {size: run.size, font: run.font, color: run.color});
	css.marginTop = (look.before || 0) + "px";
	css.marginBottom = (look.after || 0) + "px";
	css.textAlign = look.align || "left";

	css.lineHeight = typeof(look.line) === "string" ? look.line : String(Math.round((look.line || 1) * word_font_high(run.font) * 1000) / 1000);

	if (look.left || look.right)
		css.padding = "0 " + (look.right || 0) + "px 0 " + (look.left || 0) + "px";

	if (look.first)
		css.textIndent = look.first + "px";

	if (look.back)
		css.backgroundColor = look.back;

	["top", "bottom", "left", "right"].forEach(function(side) { if (look["border_" + side]) css["border" + side[0].toUpperCase() + side.slice(1)] = look["border_" + side]; });
	out.dataset.style = id;

	if (look.contextualSpacing)
		out.dataset.tight = "1";

	if (look.keepNext)
		out.dataset.keep = "1";

	/* A PAGE ENDS HERE: AFTER THIS LINE, UNLESS THE BREAK STANDS BEFORE ITS WORDS */
	const	order = Array.prototype.filter.call(node.getElementsByTagNameNS("*", "*"), function(one) { return ((one.localName === "br" && word_attr(one, "type") === "page") || (one.localName === "t" && one.textContent.trim())); });

	if (look.pageBreakBefore || (order.length > 1 && order[0].localName === "br"))
		out.dataset.cut = "before";
	else if (order.some(function(one) { return (one.localName === "br"); }))
		out.dataset.cut = "after";

	if (mark && mark.text)
	{
		const	sign = out.appendChild(el("span", "word_mark", mark.text));

		word_run_paint(sign, Object.assign({}, run, word_run_look(word_kid(own, "rPr"), {}, book), {u: false}, mark.run));
		sign.style.minWidth = look.first < 0 ? -look.first + "px" : "1.6em";
	}

	word_inline(book, part, node, out, run, state);

	word_tabs_set(out, look.tabs || []);

	/* AN EMPTY LINE IS AS HIGH AS ONE WITH WORDS */
	if (!out.textContent && !out.querySelector("img, .word_box, .word_picture, [data-page]"))
		out.appendChild(el("br"));

	return (out);
}

/* IS A COLOUR SO DARK THAT BLACK LETTERS ON IT TURN WHITE (WORD DOES THAT) */
function
	word_dark(color)
{
	const	value = parseInt(color.slice(1), 16);

	return (((value >> 16) * 0.3 + ((value >> 8) & 255) * 0.59 + (value & 255) * 0.11) < 100);
}

function
	word_table(book, part, node, frame)
{
	const	own = word_kid(node, "tblPr");
	const	style = word_style(book, word_val(own, "tblStyle"));
	const	table = el("table", "word_table");
	const	columns = word_kids(word_kid(node, "tblGrid"), "gridCol").map(function(one) { return (Number(word_attr(one, "w")) / 15 || 0); });
	const	total = columns.reduce(function(sum, one) { return (sum + one); }, 0);
	const	asked = word_kid(own, "tblW");
	const	look = word_kid(own, "tblLook");
	const	flag = function(name, bit) { const text = word_attr(look, name); return (text ? /^(?:1|true)$/.test(text) : !!(parseInt(word_attr(look, "val") || "04A0", 16) & bit)); };
	const	rows = word_kids(node, "tr");
	const	sides = {};
	const	pad = {top: 0, right: 7.2, bottom: 0, left: 7.2};
	const	down = {}; /* COLUMN: THE CELL THAT GOES ON DOWN */
	const	parts = {};

	/* THE TABLE'S STYLE FIRST, THEN WHAT IT SAYS ITSELF */
	style.nodes.map(function(one) { word_kids(one, "tblStylePr").forEach(function(piece) { parts[word_attr(piece, "type")] = piece; }); return (word_kid(one, "tblPr")); }).concat([own]).forEach(
		function(one)
		{
			["top", "left", "bottom", "right", "insideH", "insideV"].forEach(function(side) { const border = word_border(word_kid(word_kid(one, "tblBorders"), side)) || word_border(word_kid(word_kid(one, "tblBorders"), {left: "start", right: "end"}[side] || "-")); if (border) sides[side] = border; });
			["top", "left", "bottom", "right"].forEach(function(side) { const margin = word_kid(word_kid(one, "tblCellMar"), side); if (margin) pad[side] = Number(word_attr(margin, "w")) / 15 || 0; });
		}
	);

	if (total)
	{
		const	group = table.appendChild(el("colgroup"));

		columns.forEach(function(width) { group.appendChild(el("col")).style.width = width / total * 100 + "%"; });
		table.style.tableLayout = "fixed";
	}

	table.style.width = word_attr(asked, "type") === "pct" ? Math.min(100, parseFloat(word_attr(asked, "w")) / (/%/.test(word_attr(asked, "w")) ? 1 : 50)) + "%" : word_attr(asked, "type") === "dxa" && Number(word_attr(asked, "w")) ? Number(word_attr(asked, "w")) / 15 + "px" : total ? total + "px" : "auto";

	if (word_val(own, "jc") === "center")
		table.style.margin = "0 auto";
	else if (/^(?:right|end)$/.test(word_val(own, "jc")))
		table.style.marginLeft = "auto";
	else if (word_kid(own, "tblInd"))
		table.style.marginLeft = Number(word_attr(word_kid(own, "tblInd"), "w")) / 15 + "px";

	const	body = table.appendChild(el("tbody"));

	rows.forEach(
		function(row, at)
		{
			const	line = body.appendChild(el("tr"));
			const	high = Number(word_val(word_kid(row, "trPr"), "trHeight")) / 15;
			const	cells = word_kids(row, "tc").concat(word_kids(row, "sdt").reduce(function(list, one) { return (list.concat(word_kids(word_kid(one, "sdtContent"), "tc"))); }, []));
			var		column = Number(word_val(word_kid(row, "trPr"), "gridBefore")) || 0;

			if (high)
				line.style.height = high + "px";

			if (word_on(word_kid(row, "trPr"), "tblHeader"))
				line.dataset.head = "1";

			cells.forEach(
				function(cell, index)
				{
					const	cell_look = word_kid(cell, "tcPr");
					const	wide = Number(word_val(cell_look, "gridSpan")) || 1;
					const	merge = word_kid(cell_look, "vMerge");
					const	begin = column;

					column += wide;

					/* THE ONE OVER IT GOES ON */
					if (merge && word_attr(merge, "val") !== "restart" && down[begin])
					{
						down[begin].rowSpan++;
						return ;
					}

					const	out = line.appendChild(el("td"));
					const	used = [];
					const	band = at - (parts.firstRow && flag("firstRow", 0x20) ? 1 : 0);
					var		run = Object.assign({}, frame.run, style.run);
					var		back = "";

					down[begin] = merge ? out : null;

					if (!flag("noHBand", 0x200) && band >= 0)
						used.push(band % 2 ? "band2Horz" : "band1Horz");

					if (flag("firstColumn", 0x80) && index === 0)
						used.push("firstCol");

					if (flag("lastColumn", 0x100) && index === cells.length - 1)
						used.push("lastCol");

					if (flag("lastRow", 0x40) && at === rows.length - 1)
						used.push("lastRow");

					if (flag("firstRow", 0x20) && at === 0)
						used.push("firstRow");

					const	edges = {
						top: at === 0 ? sides.top : sides.insideH,
						bottom: at === rows.length - 1 ? sides.bottom : sides.insideH,
						left: index === 0 ? sides.left : sides.insideV,
						right: index === cells.length - 1 ? sides.right : sides.insideV
					};

					style.nodes.map(function(one) { return (word_kid(one, "tcPr")); }).concat(used.map(function(name) { return (word_kid(parts[name], "tcPr")); }), [cell_look]).forEach(
						function(one)
						{
							const	shade = word_kid(one, "shd");

							if (shade)
								back = word_color(word_attr(shade, "fill"));

							["top", "left", "bottom", "right"].forEach(function(side) { const border = word_border(word_kid(word_kid(one, "tcBorders"), side)); if (border) edges[side] = border; });
							["top", "left", "bottom", "right"].forEach(function(side) { const margin = word_kid(word_kid(one, "tcMar"), side); if (margin) out.style["padding" + side[0].toUpperCase() + side.slice(1)] = Number(word_attr(margin, "w")) / 15 + "px"; });
						}
					);
					used.forEach(function(name) { run = word_run_look(word_kid(parts[name], "rPr"), run, book); });

					if (wide > 1)
						out.colSpan = wide;

					["top", "left", "bottom", "right"].forEach(
						function(side)
						{
							const	name = side[0].toUpperCase() + side.slice(1);

							out.style["padding" + name] = out.style["padding" + name] || pad[side] + "px";

							if (edges[side])
								out.style["border" + name] = edges[side];
						}
					);

					if (back)
					{
						out.style.backgroundColor = back;

						if (word_dark(back) && !run.color)
							out.style.color = "#FFF";
					}

					out.style.verticalAlign = {center: "middle", bottom: "bottom"}[word_val(cell_look, "vAlign")] || "top";
					word_blocks(book, part, cell, out, {run: run, line: style.line});
				}
			);
		}
	);
	return (table);
}

/* PARAGRAPHS AND TABLES OF A PAGE, A CELL, A HEADER, A BOX */
function
	word_blocks(book, part, node, out, frame)
{
	Array.prototype.forEach.call(
		node.children,
		function(child)
		{
			if (child.localName === "p")
			{
				const	line = word_paragraph(book, part, child, frame);
				const	last = out.lastChild;

				/* THE SAME KIND AFTER ANOTHER, "NO SPACE BETWEEN THEM" */
				if (last && last.dataset && last.dataset.tight && line.dataset.tight && last.dataset.style === line.dataset.style)
				{
					last.style.marginBottom = "0";
					line.style.marginTop = "0";
				}

				out.appendChild(line);
			}
			else if (child.localName === "tbl")
				out.appendChild(word_table(book, part, child, frame));
			else if (["sdt", "sdtContent", "ins", "smartTag", "customXml"].indexOf(child.localName) >= 0)
				word_blocks(book, part, child, out, frame);
			else if (child.localName === "AlternateContent")
				word_blocks(book, part, word_kid(child, "Choice") || child, out, frame);
		}
	);
}

/*
** ALL OF IT INTO node, WHICH HAS TO BE IN THE PAGE ALREADY (IT IS MEASURED). urls GETS THE PICTURES'
** ADDRESSES: revokeObjectURL WHEN IT IS CLOSED.
*/
async function
	word_draw(bytes, node, urls)
{
	const	files = await zip_read(bytes, function(name) { return (/^word\/(?:document|styles|numbering|header\d*|footer\d*)\.xml$|^word\/theme\/theme1\.xml$|^word\/_rels\/[^/]+\.rels$|^word\/media\//.test(name)); });

	if (!files || !files["word/document.xml"])
		return (false);

	const	book = word_book(files, urls);
	const	part = {name: "word/document.xml", rels: word_rels(book, "word/document.xml")};
	const	body = word_kid(office_xml(files["word/document.xml"]).documentElement, "body");
	const	sections = [{nodes: [], look: word_kid(body, "sectPr")}];

	/* EACH SECTION HAS ITS OWN PAPER, HEADER AND FOOTER. ITS LAST PARAGRAPH SAYS WHICH */
	Array.prototype.forEach.call(
		body ? body.children : [],
		function(child)
		{
			const	end = child.localName === "p" ? word_kid(word_kid(child, "pPr"), "sectPr") : null;

			if (child.localName === "sectPr")
				return ;

			sections[sections.length - 1].nodes.push(child);

			if (end)
			{
				const	last = sections[sections.length - 1].look;

				sections[sections.length - 1].look = end;
				sections.push({nodes: [], look: last});
			}
		}
	);

	const	kept = {};
	var		first = true;

	sections.filter(function(section, at) { return (section.nodes.length || !at); }).forEach(
		function(section)
		{
			const	size = word_kid(section.look, "pgSz");
			const	margin = word_kid(section.look, "pgMar");
			const	px = function(from, name, usual) { const value = Number(word_attr(from, name)); return (word_attr(from, name) && !isNaN(value) ? Math.abs(value) / 15 : usual); };
			const	paper = {w: px(size, "w", 794), h: px(size, "h", 1123), top: px(margin, "top", 96), right: px(margin, "right", 96), bottom: px(margin, "bottom", 96), left: px(margin, "left", 96), header: px(margin, "header", 48), footer: px(margin, "footer", 48)};
			const	frames = {};
			const	holder = document.createDocumentFragment();

			/* A SECTION WITHOUT ITS OWN HAS THOSE OF THE ONE BEFORE */
			["header", "footer"].forEach(function(which) { word_kids(section.look, which + "Reference").forEach(function(one) { kept[which + "_" + (word_attr(one, "type") || "default")] = part.rels[word_attr(one, "id")]; }); });
			["header_default", "footer_default", "header_first", "footer_first"].forEach(
				function(name)
				{
					const	bytes = files[kept[name]];

					if (!bytes)
						return ;

					frames[name] = el("div");
					word_blocks(book, {name: kept[name], rels: word_rels(book, kept[name])}, office_xml(bytes).documentElement, frames[name], {});
				}
			);
			frames.first = first && !!word_on(section.look, "titlePg");
			section.nodes.forEach(function(one) { word_blocks(book, part, {children: [one]}, holder, {}); });
			word_paginate(node, holder, paper, frames);
			first = false;
		}
	);

	const	pages = node.querySelectorAll(".word_page");

	pages.forEach(function(page, at) { page.querySelectorAll("[data-page]").forEach(function(one) { one.textContent = one.dataset.page === "at" ? at + 1 : pages.length; }); });
	return (true);
}

/* A NEW SHEET WITH ITS HEADER AND FOOTER. A HEADER HIGHER THAN THE MARGIN PUSHES THE TEXT DOWN */
function
	word_sheet(node, paper, frames)
{
	const	page = node.appendChild(el("div", "word_page"));
	const	text = page.appendChild(el("div", "word_text"));
	var		top = paper.top;
	var		bottom = paper.bottom;

	page.style.width = paper.w + "px";
	page.style.minHeight = paper.h + "px";
	["header", "footer"].forEach(
		function(which)
		{
			const	from = frames.first ? frames[which + "_first"] : frames[which + "_default"];

			if (!from)
				return ;

			const	copy = page.appendChild(from.cloneNode(true));

			copy.className = "word_" + which;
			copy.style.cssText = "left: " + paper.left + "px; right: " + paper.right + "px; " + (which === "header" ? "top" : "bottom") + ": " + paper[which] + "px;";

			if (which === "header")
				top = Math.max(top, paper.header + copy.offsetHeight + 4);
			else
				bottom = Math.max(bottom, paper.footer + copy.offsetHeight + 4);
		}
	);
	frames.first = false;
	page.style.padding = top + "px " + paper.right + "px " + bottom + "px " + paper.left + "px";
	return ({text: text, room: paper.h - top - bottom});
}

/* THE BLOCKS ONTO SHEETS: WHAT DOES NOT FIT GOES TO THE NEXT ONE, A TABLE ROW BY ROW */
function
	word_paginate(node, holder, paper, frames)
{
	const	blocks = Array.prototype.slice.call(holder.childNodes);
	var		sheet = word_sheet(node, paper, frames);
	var		cut = false;

	function
		over()
	{
		return (sheet.text.offsetHeight > sheet.room + 1);
	}

	function
		next()
	{
		sheet = word_sheet(node, paper, frames);
		cut = false;
	}

	while (blocks.length)
	{
		const	block = blocks.shift();
		const	before = sheet.text.lastChild;

		if ((cut || block.dataset.cut === "before") && before)
			next();

		sheet.text.appendChild(block);
		cut = block.dataset.cut === "after";

		if (!over())
			continue ;

		if (block.tagName === "TABLE" && block.rows.length > 1)
		{
			const	rest = word_table_cut(block, over);

			if (rest)
			{
				blocks.unshift(rest);

				/* NOT EVEN ITS FIRST ROW */
				if (!block.rows.length)
					block.remove();

				if (sheet.text.firstChild)
					next();

				continue ;
			}
		}

		/* IT IS ALONE ON ITS SHEET AND STILL TOO HIGH: THE SHEET GROWS */
		if (block === sheet.text.firstChild)
			continue ;

		/* A HEADING DOES NOT STAY BEHIND */
		const	taken = [block];

		while (taken[0].previousSibling && taken[0].previousSibling.dataset.keep && taken[0].previousSibling !== sheet.text.firstChild)
			taken.unshift(taken[0].previousSibling);

		next();
		taken.forEach(function(one) { sheet.text.appendChild(one); });
	}
}

/* THE ROWS THAT DO NOT FIT, AS A TABLE OF THEIR OWN WITH THE HEAD AGAIN. null: IT CAN'T BE CUT */
function
	word_table_cut(table, over)
{
	const	rest = table.cloneNode(false);
	const	group = table.querySelector("colgroup");
	const	heads = Array.prototype.filter.call(table.rows, function(row) { return (row.dataset.head); });
	const	moved = [];

	while (table.rows.length > heads.length && over())
	{
		moved.unshift(table.rows[table.rows.length - 1]);
		moved[0].remove();
	}

	/* NOT THROUGH A CELL THAT GOES OVER SEVERAL ROWS */
	while (table.rows.length > heads.length && Array.prototype.some.call(table.rows, function(row, at) { return (Array.prototype.some.call(row.cells, function(cell) { return (at + cell.rowSpan > table.rows.length); })); }))
	{
		moved.unshift(table.rows[table.rows.length - 1]);
		moved[0].remove();
	}

	/* NOTHING OF IT FITS: ALL OF IT GOES ON; ONE ROW HIGHER THAN A SHEET STAYS WHERE IT IS */
	if (table.rows.length <= heads.length && !table.previousSibling)
	{
		moved.forEach(function(row) { table.tBodies[0].appendChild(row); });
		return (null);
	}

	if (group)
		rest.appendChild(group.cloneNode(true));

	const	body = rest.appendChild(el("tbody"));

	heads.forEach(function(row) { body.appendChild(table.rows.length > heads.length ? row.cloneNode(true) : row); });
	moved.forEach(function(row) { body.appendChild(row); });
	return (rest);
}

/* ************************* SEEING WHAT IS IN A FILE ************************* */

/*
** A FILE OF THE PROJECT, SHOWN: PICTURES, GIFS, VIDEOS AND SOUND AS THEY ARE, A .pdf IN THE READER
** WEBVIEW2 HAS INSIDE, A .docx AS PAGES (word_draw), A .xlsx AS TABLES, TEXT AS TEXT. IT COMES OUT OF
** THE PROJECT IN PIECES (file.part) INTO MEMORY; NOTHING IS WRITTEN ON THE DISK.
*/
const	FILE_KINDS = {
	picture: {png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", jfif: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp", svg: "image/svg+xml", ico: "image/x-icon", avif: "image/avif"},
	video: {mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/mp4", mkv: "video/webm", ogv: "video/ogg"},
	sound: {mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4", aac: "audio/aac", flac: "audio/flac", opus: "audio/ogg"},
	pdf: {pdf: "application/pdf"},
	word: {docx: "", docm: ""},
	sheet: {xlsx: "", xlsm: ""},
	slides: {pptx: "", pptm: ""}
};
const	FILE_TEXT_MOST = 400000; /* LETTERS OF A TEXT THAT ARE SHOWN */
const	FILE_THUMBS = {}; /* FILE ID -> A SMALL data: PICTURE FOR ITS CARD. FORGOTTEN WITH THE PROJECT */

/* "picture", "pdf" ...; "": NOTHING THAT CAN BE SHOWN */
function
	file_kind(name)
{
	const	ending = String(name).split(".").pop().toLowerCase();

	return (Object.keys(FILE_KINDS).find(function(kind) { return (Object.prototype.hasOwnProperty.call(FILE_KINDS[kind], ending)); }) || (PAPER_TEXT.indexOf(ending) >= 0 ? "text" : ""));
}

/* THE WHOLE FILE AS A Blob. on_step(0 TO 1); gone() SAYS IT IS NOT WANTED ANY MORE (THEN null) */
async function
	file_blob(file_id, mime, on_step, gone)
{
	const	parts = [];
	var		at = 0;

	for (;;)
	{
		const	answer = await call("file.part", {id: file_id, at: at});

		if (!answer.ok)
			throw new Error(answer.error);

		if (gone && gone())
		{
			call("file.part", {id: file_id, at: -1});
			return (null);
		}

		const	part = await (await fetch("data:application/octet-stream;base64," + answer.data.data)).arrayBuffer();

		parts.push(part);
		at += part.byteLength;

		if (at >= answer.data.size || !part.byteLength)
			break ;

		if (on_step)
			on_step(at / answer.data.size);
	}

	return (new Blob(parts, {type: mime || "application/octet-stream"}));
}

/* A NODE THAT SHOWS A FILE. node.stop() WHEN ITS WINDOW CLOSES: ITS MEMORY IS GIVEN BACK */
function
	file_view(file_id)
{
	const	file = app.doc.files[file_id] || {name: "", size: 0};
	const	kind = file_kind(file.name);
	const	ending = file.name.split(".").pop().toLowerCase();
	const	node = el("div", "file_view " + (kind || "none"));
	const	wait = node.appendChild(el("p", "file_wait muted", kind ? t(1743, 0) : t(1744)));
	const	urls = [];
	var		gone = false;

	node.dataset.name = file.name;
	node.stop = function()
	{
		gone = true;
		node.querySelectorAll("video, audio").forEach(function(one) { one.pause(); one.removeAttribute("src"); one.load(); });

		if (node.querySelector("iframe"))
			cursor_suspend(false);

		node.innerHTML = "";
		urls.forEach(function(url) { URL.revokeObjectURL(url); });
	};

	if (!kind)
		return (node);

	function
		say(text)
	{
		node.innerHTML = "";
		node.className = "file_view none";
		node.appendChild(el("p", "file_wait muted", text));
	}

	function
		url_of(blob)
	{
		urls.push(URL.createObjectURL(blob));
		return (urls[urls.length - 1]);
	}

	/* PAGES AND TABLES: AS WIDE AS THE WINDOW AT FIRST, THEN "-" AND "+", OR CTRL + WHEEL */
	function
		zoom_add(pages, wide)
	{
		const	bar = node.parentNode ? el("div", "file_zoom") : null;
		const	text = el("span");
		var		zoom = clamp(Math.floor((node.clientWidth - 48) / wide * 20) / 20, 0.4, 1);

		if (!bar)
			return ;

		function
			set(value)
		{
			zoom = clamp(Math.round(value * 20) / 20, 0.3, 3);
			pages.style.zoom = zoom;
			text.textContent = Math.round(zoom * 100) + " %";
		}

		bar.appendChild(button("icon_button small", "zoom_out", null, function() { set(zoom - 0.1); }));
		bar.appendChild(text);
		bar.appendChild(button("icon_button small", "plus", null, function() { set(zoom + 0.1); }));
		node.appendChild(bar);
		node.addEventListener("wheel", function(event) { if (event.ctrlKey) { event.preventDefault(); set(zoom + (event.deltaY < 0 ? 0.1 : -0.1)); } }, {passive: false});
		set(zoom);
	}

	async function
		show()
	{
		const	blob = await file_blob(file_id, kind === "text" ? "" : FILE_KINDS[kind][ending], function(part) { wait.textContent = t(1743, Math.round(part * 100)); }, function() { return (gone); });

		if (!blob || gone)
			return ;

		if (kind === "picture")
		{
			const	picture = el("img");

			picture.alt = "";
			picture.onerror = function() { say(t(1744)); };

			/* A CLICK: AS BIG AS IT IS, AND BACK */
			picture.addEventListener("click", function() { node.classList.toggle("whole"); });
			picture.src = url_of(blob);
			wait.replaceWith(picture);
		}
		else if (kind === "video" || kind === "sound")
		{
			const	player = el(kind === "video" ? "video" : "audio");

			player.controls = true;
			player.onerror = function() { if (!gone) say(t(1744)); };
			player.src = url_of(blob);
			wait.replaceWith(player);
		}
		else if (kind === "pdf")
		{
			const	reader = el("iframe");

			reader.src = url_of(blob) + "#navpanes=0&view=FitH";
			wait.replaceWith(reader);

			if (!CURSOR.off)
				cursor_suspend(true);
		}
		else if (kind === "word")
		{
			const	pages = node.appendChild(el("div", "word_pages"));

			/* IT IS MEASURED AS IT IS DRAWN, SO THE LETTERS HAVE TO BE THERE */
			if (!(await word_draw(new Uint8Array(await blob.arrayBuffer()), pages, urls)))
			{
				say(t(1744));
				return ;
			}

			wait.remove();
			zoom_add(pages, pages.firstChild ? pages.firstChild.offsetWidth : 800);
		}
		else if (kind === "sheet")
		{
			const	files = await zip_read(new Uint8Array(await blob.arrayBuffer()), paper_parts);
			const	sheets = files ? office_sheets(files) : [];

			if (!sheets.length)
			{
				say(t(1744));
				return ;
			}

			wait.remove();
			file_sheets_draw(node, sheets);
		}
		else
		{
			const	text = await paper_text(file.name, new Uint8Array(await blob.arrayBuffer()));

			if (text === null)
			{
				say(t(1744));
				return ;
			}

			wait.replaceWith(el("pre", "file_text", text.slice(0, FILE_TEXT_MOST) + (text.length > FILE_TEXT_MOST ? "\n\n..." : "")));
		}
	}

	/* WHEN IT STANDS IN ITS WINDOW */
	setTimeout(function() { if (!gone) show().catch(function(error) { if (!gone) say(t(1744) + "\n" + error.message); }); }, 0);
	return (node);
}

/* THE SHEETS OF AN .xlsx: A TAB FOR EACH, ITS CELLS AS A TABLE */
function
	file_sheets_draw(node, sheets)
{
	const	tabs = node.appendChild(el("div", "sheet_tabs"));
	const	box = node.appendChild(el("div", "sheet_box"));

	function
		open(sheet, tab)
	{
		const	table = el("table");
		const	wide = Math.min(100, sheet.rows.reduce(function(most, row) { return (Math.max(most, row.cells.length)); }, 0));
		const	head = table.appendChild(el("tr"));

		tabs.querySelectorAll(".active").forEach(function(one) { one.classList.remove("active"); });
		tab.classList.add("active");
		box.innerHTML = "";
		head.appendChild(el("th"));

		for (var column = 0; column < wide; column++)
			head.appendChild(el("th", null, (column >= 26 ? String.fromCharCode(64 + Math.floor(column / 26)) : "") + String.fromCharCode(65 + column % 26)));

		sheet.rows.slice(0, 2000).forEach(
			function(row)
			{
				const	line = table.appendChild(el("tr"));

				line.appendChild(el("th", null, String(row.number)));

				for (var column = 0; column < wide; column++)
					line.appendChild(el("td", /^-?[\d.,]+ ?%?$/.test(row.cells[column] || "") ? "number" : null, row.cells[column] || ""));
			}
		);
		box.appendChild(table);
		box.scrollTop = 0;
	}

	sheets.forEach(
		function(sheet, index)
		{
			const	tab = tabs.appendChild(button("chip", null, sheet.name, function() { open(sheet, tab); }));

			if (!index)
				open(sheet, tab);
		}
	);
}

/* A FILE IN A WINDOW OF ITS OWN: ONE OF AN OBJECT'S (A MANUAL, A DRIVER) */
function
	file_show(file_id)
{
	const	view = file_view(file_id);

	modal_open({
		title: (app.doc.files[file_id] || {}).name || "",
		big: true,
		class_name: "doc_modal alone",
		body: view,
		buttons: [{text: t(1163), icon: "down", run: function() { file_save_out(file_id); }}],
		on_close: view.stop
	});
}

/* THE SMALL PICTURE ON A CARD OF THE DRAWER, MADE WHEN THE CARD IS SEEN */
function
	file_thumb(file, node)
{
	function
		put()
	{
		node.style.backgroundImage = "url(\"" + FILE_THUMBS[file.id] + "\")";
	}

	if (FILE_THUMBS[file.id])
	{
		put();
		return ;
	}

	const	watch = new IntersectionObserver(
		async function(seen)
		{
			if (!seen.some(function(one) { return (one.isIntersecting); }))
				return ;

			watch.disconnect();

			try
			{
				const	blob = await file_blob(file.id, FILE_KINDS.picture[file.name.split(".").pop().toLowerCase()], null, function() { return (!node.isConnected); });
				const	url = blob ? URL.createObjectURL(blob) : "";
				const	picture = new Image();

				if (!url)
					return ;

				picture.src = url;
				await picture.decode();

				const	scale = Math.min(1, 640 / picture.naturalWidth);
				const	canvas = document.createElement("canvas");

				canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale));
				canvas.height = Math.max(1, Math.min(480, Math.round(picture.naturalHeight * scale)));
				canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, Math.round(picture.naturalHeight * scale));
				FILE_THUMBS[file.id] = canvas.toDataURL("image/webp", 0.8);
				URL.revokeObjectURL(url);
				put();
			}
			catch (error)
			{
				node.remove();
			}
		},
		{root: drawer_list, rootMargin: "200px"}
	);

	watch.observe(node);
}

const	XML_HEAD = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n";
const	OFFICE = "http://schemas.openxmlformats.org/";

function
	office_rels(list)
{
	return (XML_HEAD + "<Relationships xmlns=\"" + OFFICE + "package/2006/relationships\">" + list.map(function(one, index) { return ("<Relationship Id=\"rId" + (index + 1) + "\" Type=\"" + OFFICE + "officeDocument/2006/relationships/" + one[0] + "\" Target=\"" + one[1] + "\"/>"); }).join("") + "</Relationships>");
}

function
	office_types(list)
{
	return (XML_HEAD + "<Types xmlns=\"" + OFFICE + "package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Default Extension=\"jpg\" ContentType=\"image/jpeg\"/><Default Extension=\"png\" ContentType=\"image/png\"/>" + list.map(function(one) { return ("<Override PartName=\"" + one[0] + "\" ContentType=\"application/vnd.openxmlformats-officedocument." + one[1] + "+xml\"/>"); }).join("") + "</Types>");
}

/* ******************************* EXCEL ******************************** */

/* A TABLE OF OBJECTS: first IS WHAT EVERY ONE HAS, THEN A COLUMN FOR EACH FIELD ANY OF THEM HAS */
function
	export_sheet(title, objects, first)
{
	const	columns = [];
	const	rows = objects.map(
		function(object)
		{
			const	row = {};

			export_fields(object).forEach(
				function(field)
				{
					if (columns.indexOf(field.label) < 0)
						columns.push(field.label);

					row[field.label] = field.value;
				}
			);
			return (first.map(function(one) { const value = one[1](object); return (typeof(value) === "number" ? {text: String(value), number: value} : {text: value === null ? "" : value}); }).concat(row, {text: object.note || ""}));
		}
	);

	return ({
		title: title,
		head: first.map(function(one) { return (one[0]); }).concat(columns, t(1462)),
		rows: rows.map(function(row) { const fields = row[first.length]; return (row.slice(0, first.length).concat(columns.map(function(label) { return (fields[label] || null); }), row[first.length + 1])); })
	});
}

function
	export_xlsx(data)
{
	const	name = [t(1459), object_label];
	const	type = [t(1460), function(object) { return (local(type_of(object.type).meta.name)); }];
	const	owner = [t(1469), function(object) { return (export_owner(object) ? object_label(export_owner(object)) : ""); }];
	const	where = [t(1461), function(object) { return (object_cell(object, "where")); }];
	const	sheets = [];

	const	number = function(key) { return (function(object) { const total = totals_of([object])[key]; return (total.sizes.length ? Math.round(total.gb * 100) / 100 : null); }); };

	if (data.summary)
		sheets.push({title: t(1513), head: [t(1507), t(1526), t(1470)], rows: [[{text: t(1454)}, {text: String(data.device.length), number: data.device.length}, null]].concat(totals_rows(totals_of(data.device.concat(data.part)), false).map(function(row) { return ([{text: row.label}, /^\d+$/.test(row.value) ? {text: row.value, number: Number(row.value)} : {text: row.value}, {text: row.detail}]); }))});

	/* RAM AND DISKS AS NUMBERS (GB), SO EXCEL CAN ADD THEM UP AND SORT THEM */
	if (data.device.length)
		sheets.push(export_sheet(t(1454), data.device, [name, type, where, [t(1515), number("ram")], [t(1516), number("disk")]]));

	if (data.part.length)
		sheets.push(Object.assign(export_sheet(t(1455), data.part, [owner, type, name]), {kind: "hardware"}));

	if (data.program.length)
		sheets.push(Object.assign(export_sheet(t(1456), data.program, [owner, name, type]), {kind: "programs"}));

	if (data.person.length)
		sheets.push(export_sheet(t(1457), data.person, [name, where]));

	const	all = data.device.concat(data.part, data.person);
	const	cared = all.filter(function(object) { return ((object.care || []).length); });
	const	logged = all.filter(function(object) { return ((object.log || []).length); });

	if (cared.length)
		sheets.push({
			title: t(1489),
			head: [t(1459), t(1503), t(1501), t(1518), t(1519)],
			rows: cared.reduce(function(rows, object) { return (rows.concat(object.care.map(function(plan) { const state = care_state(object, plan); return ([{text: object_label(object)}, {text: plan.title}, {text: String(plan.months), number: plan.months}, state.last ? {text: date_text(state.last), date: state.last} : null, {text: date_text(state.next), date: state.next}]); }))); }, [])
		});

	if (logged.length)
		sheets.push({
			title: t(1482),
			head: [t(1459), t(1504), t(1484), t(1505), t(1506)],
			rows: logged.reduce(function(rows, object) { return (rows.concat(log_sorted(object).map(function(entry) { const count = entry.body.filter(function(part) { return (part.p); }).length; return ([{text: object_label(object)}, {text: date_text(entry.at), date: entry.at}, {text: entry.title}, {text: log_text(entry)}, count ? {text: String(count), number: count} : null]); }))); }, [])
		});

	if (data.cables.length)
		sheets.push({
			title: t(1458),
			head: [t(1464), t(1465), t(1466), t(1467), t(1468), t(1476), t(1463)],
			rows: data.cables.map(function(one) { return ([one.from, one.from_port, one.to, one.to_port, one.plug, one.label, one.map].map(function(text) { return ({text: text}); })); })
		});

	const	letters = function(index) { return ((index >= 26 ? String.fromCharCode(64 + Math.floor(index / 26)) : "") + String.fromCharCode(65 + index % 26)); };
	const	files = {
		"[Content_Types].xml": office_types([["/xl/workbook.xml", "spreadsheetml.sheet.main"], ["/xl/styles.xml", "spreadsheetml.styles"]].concat(sheets.map(function(unused, index) { return (["/xl/worksheets/sheet" + (index + 1) + ".xml", "spreadsheetml.worksheet"]); }))),
		"_rels/.rels": office_rels([["officeDocument", "xl/workbook.xml"]]),
		"xl/workbook.xml": XML_HEAD + "<workbook xmlns=\"" + OFFICE + "spreadsheetml/2006/main\" xmlns:r=\"" + OFFICE + "officeDocument/2006/relationships\"><sheets>" + sheets.map(function(sheet, index) { return ("<sheet name=\"" + xml_text(sheet.title.slice(0, 31)) + "\" sheetId=\"" + (index + 1) + "\" r:id=\"rId" + (index + 1) + "\"/>"); }).join("") + "</sheets></workbook>",
		"xl/_rels/workbook.xml.rels": office_rels(sheets.map(function(unused, index) { return (["worksheet", "worksheets/sheet" + (index + 1) + ".xml"]); }).concat([["styles", "styles.xml"]])),

		/* STYLES: 0 TEXT, 1 THE HEAD ROW, 2 A DATE, 3 THE HEAD ROW OF THE PROGRAMS */
		"xl/styles.xml": XML_HEAD + "<styleSheet xmlns=\"" + OFFICE + "spreadsheetml/2006/main\"><fonts count=\"2\"><font><sz val=\"11\"/><name val=\"Calibri\"/></font><font><b/><sz val=\"11\"/><name val=\"Calibri\"/></font></fonts><fills count=\"4\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFFBE3AE\"/></patternFill></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFCFE2FA\"/></patternFill></fill></fills><borders count=\"2\"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style=\"thin\"><color rgb=\"FFB98A1E\"/></bottom><diagonal/></border></borders><cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs><cellXfs count=\"4\"><xf numFmtId=\"49\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\" applyAlignment=\"1\"><alignment vertical=\"top\"/></xf><xf numFmtId=\"49\" fontId=\"1\" fillId=\"2\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\"/><xf numFmtId=\"14\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\" applyAlignment=\"1\"><alignment horizontal=\"left\" vertical=\"top\"/></xf><xf numFmtId=\"49\" fontId=\"1\" fillId=\"3\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\"/></cellXfs><cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles></styleSheet>"
	};

	sheets.forEach(
		function(sheet, index)
		{
			const	cell = function(value, column, row, head)
			{
				const	place = letters(column) + row;

				if (!value || value.text === "")
					return ("");

				if (value.date)
					return ("<c r=\"" + place + "\" s=\"2\"><v>" + Math.round((Date.parse(value.date + "T00:00:00Z") - Date.UTC(1899, 11, 30)) / 86400000) + "</v></c>");

				if (typeof(value.number) === "number")
					return ("<c r=\"" + place + "\"><v>" + value.number + "</v></c>");

				return ("<c r=\"" + place + "\"" + (head ? " s=\"" + (sheet.kind === "programs" ? 3 : 1) + "\"" : "") + " t=\"inlineStr\"><is><t xml:space=\"preserve\">" + xml_text(String(value.text).slice(0, 32000)) + "</t></is></c>");
			};
			const	last = letters(sheet.head.length - 1);

			files["xl/worksheets/sheet" + (index + 1) + ".xml"] = XML_HEAD + "<worksheet xmlns=\"" + OFFICE + "spreadsheetml/2006/main\">" + (sheet.kind ? "<sheetPr><tabColor rgb=\"FF" + (sheet.kind === "programs" ? "4A90D9" : "F5B731") + "\"/></sheetPr>" : "") + "<sheetViews><sheetView workbookViewId=\"0\"><pane ySplit=\"1\" topLeftCell=\"A2\" activePane=\"bottomLeft\" state=\"frozen\"/></sheetView></sheetViews><cols>" +
				sheet.head.map(function(text, column) { return ("<col min=\"" + (column + 1) + "\" max=\"" + (column + 1) + "\" width=\"" + clamp(Math.max.apply(null, [text.length + 4].concat(sheet.rows.slice(0, 500).map(function(row) { return (row[column] ? String(row[column].text).length + 2 : 0); }))), 8, 60) + "\" customWidth=\"1\"/>"); }).join("") +
				"</cols><sheetData>" + [sheet.head.map(function(text) { return ({text: text}); })].concat(sheet.rows).map(function(row, at) { return ("<row r=\"" + (at + 1) + "\">" + row.map(function(value, column) { return (cell(value, column, at + 1, at === 0)); }).join("") + "</row>"); }).join("") +
				"</sheetData><autoFilter ref=\"A1:" + last + (sheet.rows.length + 1) + "\"/></worksheet>";
		}
	);
	return (files);
}

/* ******************************** WORD ******************************** */

function
	export_docx(name, data)
{
	const	run = function(text, bold) { return (String(text).split(/\r?\n/).map(function(line, index) { return ("<w:r>" + (bold ? "<w:rPr><w:b/></w:rPr>" : "") + (index ? "<w:br/>" : "") + "<w:t xml:space=\"preserve\">" + xml_text(line) + "</w:t></w:r>"); }).join("")); };
	const	line = function(text, style, fresh, color) { return ("<w:p><w:pPr><w:pStyle w:val=\"" + style + "\"/>" + (fresh ? "<w:pageBreakBefore/>" : "") + "</w:pPr>" + (color ? run(text).replace(/<w:r>/g, "<w:r><w:rPr><w:color w:val=\"" + color + "\"/></w:rPr>") : run(text)) + "</w:p>"); };
	const	WIDE = 9638; /* THE TEXT'S WIDTH ON A4, IN 1/20 POINTS */

	const	table = function(one)
	{
		const	widths = one.head ? {2: [0.45, 0.55], 3: [0.24, 0.36, 0.4], 4: [0.34, 0.22, 0.22, 0.22]}[one.head.length] : [0.3, 0.7];
		const	tint = EXPORT_TINTS[one.kind] || EXPORT_TINTS.other;
		const	row = function(cells, head, at) { return ("<w:tr><w:trPr><w:cantSplit/>" + (head ? "<w:tblHeader/>" : "") + "</w:trPr>" + cells.map(function(text, index) { return ("<w:tc><w:tcPr><w:tcW w:w=\"" + Math.round(WIDE * widths[index]) + "\" w:type=\"dxa\"/>" + ((head || tint.row) && one.head ? "<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"" + (head ? tint.head : tint.row) + "\"/>" : "") + (one.icons ? "<w:vAlign w:val=\"center\"/>" : "") + "</w:tcPr><w:p><w:pPr><w:pStyle w:val=\"Cell\"/>" + (head || (one.kind === "sum" && at < one.rows.length - 1) ? "<w:keepNext/>" : "") + (one.icons && !index && !head ? "<w:ind w:left=\"340\" w:hanging=\"340\"/>" : "") + "</w:pPr>" + (one.icons && !index && !head ? image(one.icons[at], 0.42) + "<w:r><w:tab/></w:r>" : "") + run(text, head || (!one.head && index === 0)) + "</w:p></w:tc>"); }).join("") + "</w:tr>"); };

		if (one.rows[0].length === 1)
			return (line(one.rows[0][0], "Normal"));

		return ("<w:tbl><w:tblPr><w:tblStyle w:val=\"Lines\"/><w:tblW w:w=\"" + WIDE + "\" w:type=\"dxa\"/><w:tblLayout w:type=\"fixed\"/></w:tblPr><w:tblGrid>" + widths.map(function(part) { return ("<w:gridCol w:w=\"" + Math.round(WIDE * part) + "\"/>"); }).join("") + "</w:tblGrid>" + (one.head ? row(one.head, true) : "") + one.rows.map(function(cells, at) { return (row(cells, false, at)); }).join("") + "</w:tbl>");
	};
	/* A PICTURE IN THE TEXT (A PHOTO, OR A PROGRAM'S ICON), AT MOST limit WIDE AND 9 CM HIGH (WORD COUNTS IN EMU: 360000 A CM) */
	const	media = {};
	const	image = function(id, limit)
	{
		const	one = data.photos[id] || data.icons[id];

		if (!one || !one.w || !one.h)
			return ("");

		if (!media[id])
			media[id] = Object.keys(media).length + 1;

		const	scale = Math.min(limit * 360000 / one.w, 9 * 360000 / one.h, 9525);
		const	w = Math.round(one.w * scale);
		const	h = Math.round(one.h * scale);
		const	title = xml_text((app.doc.files[id] || {}).name || "");

		image.count = (image.count || 0) + 1;
		return ("<w:r>" + (data.icons[id] ? "<w:rPr><w:position w:val=\"-4\"/></w:rPr>" : "") + "<w:drawing><wp:inline distT=\"0\" distB=\"0\" distL=\"0\" distR=\"0\"><wp:extent cx=\"" + w + "\" cy=\"" + h + "\"/><wp:docPr id=\"" + image.count + "\" name=\"" + title + "\" descr=\"" + title + "\"/><a:graphic xmlns:a=\"" + OFFICE + "drawingml/2006/main\"><a:graphicData uri=\"" + OFFICE + "drawingml/2006/picture\"><pic:pic xmlns:pic=\"" + OFFICE + "drawingml/2006/picture\"><pic:nvPicPr><pic:cNvPr id=\"" + image.count + "\" name=\"" + title + "\"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed=\"rId" + (media[id] + 2) + "\"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"" + w + "\" cy=\"" + h + "\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>");
	};
	const	part = function(one)
	{
		if (one.photos)
		{
			const	pictures = one.photos.map(function(id) { return (image(id, 8)); }).filter(Boolean);

			/* TWO NEXT TO EACH OTHER */
			return (pictures.length ? line(one.title, "Heading2") + pictures.map(function(picture, index) { return (index % 2 ? "" : "<w:p>" + picture + (pictures[index + 1] ? "<w:r><w:t xml:space=\"preserve\"> </w:t></w:r>" + pictures[index + 1] : "") + "</w:p>"); }).join("") : "");
		}

		if (one.log)
			return (
				line(one.title, "Heading2") +
				one.log.map(
					function(entry)
					{
						return (
							line(date_text(entry.at) + "  " + (entry.title || ""), "Heading3") +
							(entry.body || []).map(
								function(piece)
								{
									const	picture = piece.p ? image(piece.p, 12) : "";

									if (piece.p)
										return (picture ? "<w:p>" + picture + "</w:p>" : "");

									return (line(piece.t, "Normal"));
								}
							).join("")
						);
					}
				).join("")
			);

		return (line(one.title, "Heading2", false, one.kind === "programs" ? EXPORT_TINTS.programs.title : null) + table(one));
	};
	const	media_name = function(id) { return ("media/" + (data.photos[id] ? "photo" + media[id] + ".jpg" : "icon" + media[id] + ".png")); };
	const	sections = (data.summary ? [{title: t(1513) + ": " + name, tables: data.summary}] : []).concat(data.sections.map(function(section) { return ({title: object_label(section.object), tables: export_tables(section)}); }));
	const	content = sections.map(function(section, index) { return (line(section.title, "Heading1", index > 0) + section.tables.map(part).join("")); }).join("");
	const	pictures = {};

	Object.keys(media).forEach(function(id) { const binary = atob((data.photos[id] || data.icons[id]).url.split(",")[1]); pictures["word/" + media_name(id)] = Uint8Array.from(binary, function(letter) { return (letter.charCodeAt(0)); }); });

	const	word = "xmlns:w=\"" + OFFICE + "wordprocessingml/2006/main\"";
	const	style = function(id, title, more) { return ("<w:style w:type=\"paragraph\" w:styleId=\"" + id + "\"" + (id === "Normal" ? " w:default=\"1\"" : "") + "><w:name w:val=\"" + title + "\"/>" + (id === "Normal" ? "" : "<w:basedOn w:val=\"Normal\"/><w:next w:val=\"Normal\"/>") + "<w:qFormat/>" + more + "</w:style>"); };

	return (Object.assign({
		"[Content_Types].xml": office_types([["/word/document.xml", "wordprocessingml.document.main"], ["/word/styles.xml", "wordprocessingml.styles"], ["/word/footer1.xml", "wordprocessingml.footer"]]),
		"_rels/.rels": office_rels([["officeDocument", "word/document.xml"]]),
		"word/_rels/document.xml.rels": office_rels([["styles", "styles.xml"], ["footer", "footer1.xml"]].concat(Object.keys(media).map(function(id) { return (["image", media_name(id)]); }))),
		"word/styles.xml": XML_HEAD + "<w:styles " + word + "><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii=\"Calibri\" w:hAnsi=\"Calibri\" w:cs=\"Calibri\" w:eastAsia=\"Calibri\"/><w:sz w:val=\"22\"/><w:szCs w:val=\"22\"/><w:lang w:val=\"" + (app.lang === "tr" ? "tr-TR" : "en-GB") + "\"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after=\"120\"/></w:pPr></w:pPrDefault></w:docDefaults>" +
			style("Normal", "Normal", "") +
			style("Heading1", "heading 1", "<w:pPr><w:keepNext/><w:spacing w:before=\"0\" w:after=\"60\"/><w:outlineLvl w:val=\"0\"/></w:pPr><w:rPr><w:b/><w:sz w:val=\"36\"/></w:rPr>") +
			style("Heading2", "heading 2", "<w:pPr><w:keepNext/><w:spacing w:before=\"280\" w:after=\"100\"/><w:outlineLvl w:val=\"1\"/></w:pPr><w:rPr><w:b/><w:color w:val=\"9A6A00\"/><w:sz w:val=\"25\"/></w:rPr>") +
			style("Heading3", "heading 3", "<w:pPr><w:keepNext/><w:spacing w:before=\"160\" w:after=\"60\"/><w:outlineLvl w:val=\"2\"/></w:pPr><w:rPr><w:b/><w:sz w:val=\"22\"/></w:rPr>") +
			style("Cell", "Cell", "<w:pPr><w:spacing w:before=\"30\" w:after=\"30\"/></w:pPr><w:rPr><w:sz w:val=\"20\"/></w:rPr>") +
			style("Footer", "footer", "<w:pPr><w:jc w:val=\"right\"/><w:spacing w:after=\"0\"/></w:pPr><w:rPr><w:color w:val=\"777777\"/><w:sz w:val=\"18\"/></w:rPr>") +
			"<w:style w:type=\"table\" w:styleId=\"Lines\"><w:name w:val=\"Lines\"/><w:tblPr><w:tblBorders><w:top w:val=\"single\" w:sz=\"4\" w:color=\"D9D9D9\"/><w:bottom w:val=\"single\" w:sz=\"4\" w:color=\"D9D9D9\"/><w:insideH w:val=\"single\" w:sz=\"4\" w:color=\"D9D9D9\"/></w:tblBorders><w:tblCellMar><w:left w:w=\"80\" w:type=\"dxa\"/><w:right w:w=\"80\" w:type=\"dxa\"/></w:tblCellMar></w:tblPr></w:style></w:styles>",
		"word/footer1.xml": XML_HEAD + "<w:ftr " + word + "><w:p><w:pPr><w:pStyle w:val=\"Footer\"/></w:pPr>" + run(name + " · " + t(1472, date_text(now_text())) + " · ") + "<w:r><w:fldChar w:fldCharType=\"begin\"/></w:r><w:r><w:instrText xml:space=\"preserve\"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType=\"separate\"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType=\"end\"/></w:r></w:p></w:ftr>",
		"word/document.xml": XML_HEAD + "<w:document " + word + " xmlns:r=\"" + OFFICE + "officeDocument/2006/relationships\" xmlns:wp=\"" + OFFICE + "drawingml/2006/wordprocessingDrawing\"><w:body>" +
			content +
			"<w:p/><w:sectPr><w:footerReference w:type=\"default\" r:id=\"rId2\"/><w:pgSz w:w=\"11906\" w:h=\"16838\"/><w:pgMar w:top=\"1134\" w:right=\"1134\" w:bottom=\"1134\" w:left=\"1134\" w:header=\"567\" w:footer=\"567\" w:gutter=\"0\"/></w:sectPr></w:body></w:document>"
	}, pictures));
}

/* ******************************* DRAWER ******************************* */

/*
** NOTES AND DOCUMENTS. THE ONES THAT BELONG TOGETHER (A REPORT IN TWO LANGUAGES, ITS OLDER
** VERSIONS) ARE A GROUP, ONE CARD WITH ALL OF THEM. entry.group IS THE GROUP'S NAME: THE SAME
** NAME IS THE SAME GROUP. ONE CARD DRAGGED ONTO ANOTHER MAKES ONE; ONE DRAGGED OUT LEAVES IT.
*/
function
	drawer_group(name)
{
	return (
		app.doc.drawer
			.filter(function(entry) { return (!!name && entry.group === name); })
			.sort(function(a, b) { return (String(a.title).localeCompare(String(b.title))); })
	);
}

function
	drawer_groups()
{
	return (unique_list(app.doc.drawer.map(function(entry) { return (entry.group); }).filter(Boolean)).sort(function(a, b) { return (a.localeCompare(b)); }));
}

/* ITS DAY: THE ONE THAT WAS GIVEN IT (WHEN IT HAPPENED), ELSE WHEN IT WAS CHANGED LAST */
function
	drawer_day(entry)
{
	return (entry.date || String(entry.modified || entry.created || ""));
}

/* WHAT A SEARCH LOOKS IN */
function
	drawer_words(entry)
{
	const	file = entry.file ? app.doc.files[entry.file] : null;

	return ([entry.title, entry.text, entry.group, entry.date, file ? file.name : ""].join(" ").toLowerCase());
}

/* INTO A GROUP, OR OUT OF IT (""). ONE THAT IS LEFT ALONE BY THAT IS NO GROUP ANY MORE */
function
	drawer_group_put(ids, name)
{
	change(
		function()
		{
			const	left = [];

			app.doc.drawer.forEach(
				function(entry)
				{
					if (ids.indexOf(entry.id) < 0 || (entry.group || "") === name)
						return ;

					if (entry.group)
						left.push(entry.group);

					if (name)
						entry.group = name;
					else
						delete entry.group;
				}
			);
			left.forEach(function(one) { const rest = drawer_group(one); if (rest.length === 1) delete rest[0].group; });
		}
	);
}

/* A NAME NO GROUP HAS YET */
function
	drawer_group_new(name)
{
	const	have = drawer_groups();
	var		count = 2;

	if (have.indexOf(name) < 0)
		return (name);

	while (have.indexOf(name + " " + count) >= 0)
		count++;

	return (name + " " + count);
}

/* "Server olay raporu" AND "Server incident report": "Server". NOTHING THE SAME: THE FIRST ONE */
function
	drawer_common(a, b)
{
	const	one = String(a || "").trim().split(/\s+/);
	const	two = String(b || "").trim().split(/\s+/);
	var		count = 0;

	while (count < one.length && count < two.length && one[count].toLowerCase() === two[count].toLowerCase())
		count++;

	return (one.slice(0, count).join(" ").replace(/[\s\-_:,.(]+$/, "") || one.join(" ") || t(1727));
}

/* WHAT A TITLE SAYS BESIDE ITS GROUP'S NAME: IN "Server", "Server olay raporu" IS "olay raporu". SHOWN WHEN ALL OF IT START SO */
function
	drawer_rest(title, group)
{
	const	text = String(title || "").trim();
	const	rest = text.slice(group.length).replace(/^[\s\-_:,.]+/, "");

	return (rest && text.slice(0, group.length).toLowerCase() === group.toLowerCase() && !/^[^\s\-_:,.(]/.test(text.slice(group.length)) ? rest : text);
}

/* THESE ONTO THAT CARD: INTO ITS GROUP, OR A NEW ONE OF THEM, WHOSE NAME IS ASKED WHERE IT STANDS */
function
	drawer_join(ids, target)
{
	const	first = app.doc.drawer.find(function(entry) { return (entry.id === ids[0]); });
	const	entry = app.doc.drawer.find(function(one) { return (one.id === target); });

	if (!first || !entry)
		return ;

	/* A WHOLE GROUP DRAGGED ONTO A SINGLE ONE KEEPS ITS NAME */
	if (first.group && drawer_group(first.group).length === ids.length)
	{
		drawer_group_put([target], first.group);
		return ;
	}

	const	name = drawer_group_new(drawer_common(entry.title, first.title));

	drawer_group_put(ids.concat([target]), name);
	drawer_rename(name);
}

/* A GROUP'S NAME, CHANGED WHERE IT STANDS (ENTER OR A CLICK SOMEWHERE ELSE KEEPS IT, ESC NOT) */
function
	drawer_rename(name)
{
	const	card = Array.prototype.find.call(drawer_list.querySelectorAll(".doc_group"), function(node) { return (node.dataset.group === name); });
	const	head = card && card.querySelector("h3");
	const	input = el("input", "layer_edit");
	var		done = false;

	if (!head || app.readonly)
		return ;

	function
		finish(keep)
	{
		const	text = input.value.trim();

		if (done)
			return ;

		done = true;

		/* THE NAME OF ANOTHER GROUP: THEY BECOME ONE */
		if (keep && text && text !== name)
			drawer_group_put(drawer_group(name).map(function(entry) { return (entry.id); }), text);
		else
			drawer_draw();
	}

	input.value = name;
	input.spellcheck = false;
	input.addEventListener(
		"keydown",
		function(event)
		{
			event.stopPropagation();

			if (event.key === "Enter")
				finish(true);
			else if (event.key === "Escape")
				finish(false);
		}
	);
	input.addEventListener("blur", function() { finish(true); });
	head.replaceWith(input);
	input.focus();
	input.select();
	card.scrollIntoView({block: "nearest"});
}

function
	drawer_delete(ids)
{
	change(function() { app.doc.drawer = app.doc.drawer.filter(function(one) { return (ids.indexOf(one.id) < 0); }); });
}

/* A CARD WITH SEVERAL IN IT: ITS NAME, A LINE FOR EACH */
function
	drawer_group_card(name, entries)
{
	const	card = el("div", "doc_card doc_group");
	const	head = el("div", "doc_group_head");
	const	same = drawer_group(name).every(function(entry) { return (drawer_rest(entry.title, name) !== String(entry.title || "").trim()); });

	card.dataset.group = name;

	/* FILES DROPPED ON IT FROM EXPLORER GO INTO IT (files_dropped) */
	if (!app.readonly)
	{
		card.dataset.drop = "drawer";
		card.dataset.object = name;
	}

	head.innerHTML = icon("layers");
	head.appendChild(el("h3", null, name)).title = name;
	head.appendChild(el("span", "muted", String(drawer_group(name).length)));

	if (!app.readonly)
	{
		const	add = button("icon_button small", "plus", null, function() { drawer_add_menu(add, name); });

		add.title = t(1731);
		head.appendChild(add);
	}

	card.appendChild(head);
	entries.forEach(
		function(entry)
		{
			const	row = el("div", "doc_row");
			const	file = entry.file ? app.doc.files[entry.file] : null;

			row.dataset.entry = entry.id;
			row.innerHTML = icon(file ? "file" : "edit");
			row.appendChild(el("span", null, (same ? drawer_rest(entry.title, name) : entry.title) || t(311)));
			row.appendChild(el("small", null, file ? file.name.split(".").pop().toUpperCase() : ""));
			row.title = [entry.title, file ? size_text(file.size) : "", date_text(drawer_day(entry))].filter(Boolean).join(" · ");
			card.appendChild(row);
		}
	);
	return (card);
}

function
	drawer_card(entry)
{
	const	node = el("div", "doc_card");
	const	meta = el("div", "doc_meta");
	const	file = entry.file ? app.doc.files[entry.file] : null;

	node.dataset.entry = entry.id;

	if (file && file_kind(file.name) === "picture")
		file_thumb(file, node.appendChild(el("div", "doc_thumb")));

	node.appendChild(el("h3", null, entry.title || t(311)));
	node.appendChild(el("p", null, entry.text || (file ? file.name : "")));
	meta.appendChild(el("span", "pill quiet", date_text(drawer_day(entry))));

	if (file)
		meta.appendChild(el("span", "pill", file.name.split(".").pop().toUpperCase() + " · " + size_text(file.size)));

	(entry.links || []).forEach(
		function(id)
		{
			if (object_of(id))
				meta.appendChild(el("span", "pill quiet", object_label(object_of(id))));
		}
	);
	node.appendChild(meta);
	return (node);
}

function
	drawer_draw()
{
	const	query = drawer_search.value.trim().toLowerCase();
	const	scroll = drawer_list.scrollTop;
	const	drawn = {};

	drawer_list.innerHTML = "";

	if (!app.doc)
		return ;

	/* THE NEWEST FIRST; A GROUP STANDS WHERE ITS NEWEST ONE WOULD */
	const	entries = app.doc.drawer
		.filter(function(entry) { return (!query || drawer_words(entry).indexOf(query) >= 0); })
		.sort(function(a, b) { return (drawer_day(b).localeCompare(drawer_day(a))); });

	if (!entries.length)
	{
		drawer_list.appendChild(el("p", "muted", t(310)));
		return ;
	}

	entries.forEach(
		function(entry)
		{
			if (!entry.group)
				drawer_list.appendChild(drawer_card(entry));
			else if (!drawn[entry.group])
			{
				drawn[entry.group] = true;
				drawer_list.appendChild(drawer_group_card(entry.group, drawer_group(entry.group).filter(function(one) { return (entries.indexOf(one) >= 0); })));
			}
		}
	);

	/* HOW TO, UNTIL THERE IS A FIRST GROUP */
	if (!query && !app.readonly && entries.length > 1 && !Object.keys(drawn).length)
		drawer_list.appendChild(el("p", "muted small drawer_hint", t(1732)));

	drawer_list.scrollTop = scroll;
}

/* WHAT A CARD OR A LINE OF ONE HOLDS: {ids, row, card, group} */
function
	drawer_at(node)
{
	const	card = node && node.closest ? node.closest(".doc_card") : null;
	const	row = node && node.closest ? node.closest(".doc_row") : null;

	if (!card || !drawer_list.contains(card))
		return (null);

	if (row)
		return ({ids: [row.dataset.entry], row: row, card: card, group: card.dataset.group});

	return ({ids: card.dataset.entry ? [card.dataset.entry] : drawer_group(card.dataset.group).map(function(entry) { return (entry.id); }), row: null, card: card, group: card.dataset.group || ""});
}

/*
** ONE IS DRAGGED: ONTO ANOTHER CARD (THEY ARE A GROUP), ONTO A GROUP (INTO IT), OR A LINE OF
** A GROUP TO WHERE NO CARD IS (OUT OF IT). A SMALL COPY GOES ALONG AND SAYS WHAT WILL HAPPEN.
*/
function
	drawer_press(event)
{
	const	what = drawer_at(event.target);
	const	from = {x: event.clientX, y: event.clientY};
	const	last = {x: event.clientX, y: event.clientY};
	var		ghost = null;
	var		over = null;
	var		out = false;
	var		frame_id = 0;

	if (!what || event.button !== 0 || app.readonly || event.target.closest("button, input"))
		return ;

	function
		look()
	{
		const	under = document.elementFromPoint(last.x, last.y);
		const	hit = drawer_at(under);
		const	card = hit && hit.card !== what.card ? hit.card : null;
		const	title = card ? card.dataset.group || (app.doc.drawer.find(function(entry) { return (entry.id === card.dataset.entry); }) || {}).title || t(311) : "";

		if (over && over !== card)
			over.classList.remove("over");

		over = card;
		out = !hit && !!what.row && !!under && drawer_list.contains(under);

		if (over)
			over.classList.add("over");

		ghost.style.transform = "translate(" + (last.x + 12) + "px, " + (last.y + 10) + "px)";
		ghost.lastChild.textContent = over ? t(over.dataset.group ? 1730 : 1729, title) : out ? t(1728) : "";
		ghost.lastChild.hidden = !ghost.lastChild.textContent;
	}

	/* NEAR THE TOP OR THE BOTTOM THE LIST GOES ON */
	function
		roll()
	{
		const	box = drawer_list.getBoundingClientRect();
		const	step = last.y < box.top + 40 ? -9 : last.y > box.bottom - 40 ? 9 : 0;

		if (step)
		{
			drawer_list.scrollTop += step;
			look();
		}

		frame_id = requestAnimationFrame(roll);
	}

	function
		move(now)
	{
		last.x = now.clientX;
		last.y = now.clientY;

		if (!ghost)
		{
			if (Math.hypot(last.x - from.x, last.y - from.y) < 6)
				return ;

			const	first = app.doc.drawer.find(function(entry) { return (entry.id === what.ids[0]); });

			ghost = el("div", "doc_ghost");
			ghost.appendChild(el("b", null, what.row || !what.group ? (first && first.title) || t(311) : what.group));
			ghost.appendChild(el("span"));
			document.body.appendChild(ghost);
			(what.row || what.card).classList.add("dragged");
			frame_id = requestAnimationFrame(roll);
		}

		look();
	}

	function
		stop(now)
	{
		window.removeEventListener("pointermove", move);
		window.removeEventListener("pointerup", stop);
		window.removeEventListener("pointercancel", stop);
		window.removeEventListener("keydown", key, true);
		cancelAnimationFrame(frame_id);

		if (!ghost)
		{
			/* NOT DRAGGED: A CLICK. A GROUP ITSELF HAS NOTHING TO OPEN */
			if (now.type === "pointerup" && what.ids.length && (what.row || !what.group))
				drawer_open(app.doc.drawer.find(function(entry) { return (entry.id === what.ids[0]); }));

			return ;
		}

		ghost.remove();
		(what.row || what.card).classList.remove("dragged");

		if (over)
			over.classList.remove("over");

		if (now.type !== "pointerup")
			return ;

		if (over && over.dataset.group)
			drawer_group_put(what.ids, over.dataset.group);
		else if (over)
			drawer_join(what.ids, over.dataset.entry);
		else if (out)
			drawer_group_put(what.ids, "");
	}

	function
		key(now)
	{
		if (now.key !== "Escape")
			return ;

		now.preventDefault();
		now.stopPropagation();
		stop(now);
	}

	window.addEventListener("pointermove", move);
	window.addEventListener("pointerup", stop);
	window.addEventListener("pointercancel", stop);
	window.addEventListener("keydown", key, true);
}

/* "+" ON A GROUP: ANOTHER NOTE OR FILE IN IT */
function
	drawer_add_menu(node, group)
{
	const	at = node.getBoundingClientRect();

	menu_open(at.left, at.bottom + 4, [
		{label: t(302), icon: "edit", run: function() { drawer_new_note(group); }},
		{label: t(303), icon: "file", run: function() { drawer_add_file(null, group); }}
	]);
}

function
	drawer_menu(event)
{
	const	what = drawer_at(event.target);
	const	entry = what && app.doc.drawer.find(function(one) { return (one.id === what.ids[0]); });
	const	x = event.clientX;
	const	y = event.clientY;
	const	items = [];

	event.preventDefault();

	if (!entry || event.target.closest("input"))
		return ;

	if (what.row || !what.group)
	{
		items.push({label: t(800), icon: "open", run: function() { drawer_open(entry); }});

		if (entry.file && app.doc.files[entry.file])
			items.push({label: t(1733), icon: "down", run: function() { file_save_out(entry.file); }});

		if (!app.readonly)
		{
			items.push(
				"-",
				{
					label: t(1726),
					icon: "layers",
					run: function()
					{
						const	make = function() { const name = drawer_group_new(drawer_common(entry.title, "")); drawer_group_put([entry.id], name); drawer_rename(name); };

						/* THE CLICK THAT ASKED FOR IT HAS TO BE OVER */
						setTimeout(function() { menu_open(x, y, [{label: t(1727), icon: "plus", run: make}].concat(drawer_groups().length ? ["-"] : [], drawer_groups().filter(function(name) { return (name !== entry.group); }).map(function(name) { return ({label: name, icon: "layers", run: function() { drawer_group_put([entry.id], name); }}); }))); }, 0);
					}
				}
			);

			if (entry.group)
				items.push({label: t(1728), icon: "logout", run: function() { drawer_group_put([entry.id], ""); }});

			items.push("-", {label: t(315), icon: "trash", danger: true, run: function() { drawer_delete([entry.id]); }});
		}
	}
	else if (!app.readonly)
		items.push(
			{label: t(137), icon: "edit", run: function() { drawer_rename(what.group); }},
			{label: t(302), icon: "edit", run: function() { drawer_new_note(what.group); }},
			{label: t(303), icon: "file", run: function() { drawer_add_file(null, what.group); }},
			"-",
			{label: t(1196), icon: "logout", run: function() { drawer_group_put(what.ids, ""); }}
		);

	if (items.length)
		menu_open(x, y, items);
}

function
	drawer_new_note(group)
{
	var		entry = null;

	change(
		function()
		{
			entry = {id: uid(), title: t(312), text: "", file: null, links: [], created: now_text(), modified: now_text()};

			if (group)
				entry.group = group;

			app.doc.drawer.push(entry);
		}
	);
	drawer_open(entry);
}

async function
	drawer_add_file(path, group)
{
	if (!path)
		path = await window.qp.browse("open", t(303));

	if (!path)
		return ;

	const	data = await file_add_path_to(null, path);

	if (!data)
		return ;

	change(
		function()
		{
			const	entry = {id: uid(), title: data.name.replace(/\.[^.]+$/, ""), text: "", file: data.id, links: [], created: now_text(), modified: now_text()};

			if (group)
				entry.group = group;

			app.doc.drawer.push(entry);
		}
	);
}

/*
** ONE ENTRY: ITS TITLE, DAY, GROUP, TEXT AND THE OBJECTS IT IS ABOUT. ONE WITH A FILE HAS THE FILE
** ITSELF AT THE LEFT, AS IT LOOKS (file_view).
*/
function
	drawer_open(entry)
{
	const	file = entry.file ? app.doc.files[entry.file] : null;
	const	body = el("div", "stack doc_side");
	const	title = el("input", "input");
	const	text = el("textarea", "input");
	const	grid = el("div", "fields");
	const	day = el("input", "input");
	const	group = el("input", "input");
	const	groups = el("datalist");
	const	links = el("div", "doc_meta");
	const	view = file ? file_view(file.id) : null;

	title.value = entry.title || "";
	text.value = entry.text || "";
	day.type = "date";
	day.value = entry.date || local_day(entry.modified || entry.created);
	group.value = entry.group || "";
	groups.id = "drawer_groups";
	drawer_groups().forEach(function(name) { groups.appendChild(el("option")).value = name; });
	group.setAttribute("list", groups.id);
	text.placeholder = t(1747);
	[title, text, day, group].forEach(function(node) { node.disabled = app.readonly; });

	/* THE OTHERS OF ITS GROUP, ONE CLICK AWAY */
	if (entry.group && drawer_group(entry.group).length > 1)
	{
		const	others = body.appendChild(el("div", "doc_meta"));

		drawer_group(entry.group).forEach(
			function(one)
			{
				const	chip = button("chip" + (one.id === entry.id ? " active" : ""), null, one.title || t(311), function()
				{
					if (one.id === entry.id)
						return ;

					/* WHAT WAS TYPED IS KEPT AS IT CLOSES */
					modal_close();
					drawer_open(app.doc.drawer.find(function(each) { return (each.id === one.id); }));
				});

				others.appendChild(chip);
			}
		);
	}

	body.appendChild(title);
	grid.appendChild(el("label", null, t(1745)));
	grid.appendChild(day);
	grid.appendChild(el("label", null, t(1725)));
	grid.appendChild(group);
	grid.appendChild(groups);
	body.appendChild(grid);
	body.appendChild(text);

	if (file)
	{
		const	row = el("div", "file_row");

		row.innerHTML = icon("file");
		row.appendChild(el("span", null, file.name)).title = file.name;
		row.appendChild(el("small", null, size_text(file.size)));
		row.appendChild(button("icon_button small", "down", null, function() { file_save_out(file.id); })).title = t(1163);
		body.appendChild(row);
	}

	function
		links_draw()
	{
		links.innerHTML = "";
		(entry.links || []).forEach(
			function(id)
			{
				const	object = object_of(id);

				if (!object)
					return ;

				const	chip = button("chip active", null, object_label(object) + " ×", function()
				{
					if (app.readonly)
						return ;

					entry.links = entry.links.filter(function(one) { return (one !== id); });
					mark_dirty();
					links_draw();
				});

				links.appendChild(chip);
			}
		);

		if (!app.readonly)
			links.appendChild(button("chip", null, "+ " + t(313), function() { palette_open(function(object) { entry.links = entry.links || []; if (entry.links.indexOf(object.id) < 0) entry.links.push(object.id); mark_dirty(); links_draw(); }); }));
	}

	body.appendChild(el("div", "card_sub", t(314)));
	body.appendChild(links);
	links_draw();
	body.appendChild(el("p", "muted small", t(1746, date_text(entry.created), date_text(entry.modified))));

	const	both = view ? el("div", "doc_both") : body;

	if (view)
	{
		both.appendChild(view);
		both.appendChild(body);
	}

	modal_open({
		title: entry.group || t(300),
		body: both,
		big: !!view,
		class_name: view ? "doc_modal" : "note_modal",
		buttons: app.readonly ? [] : [
			{text: t(315), kind: "danger", icon: "trash", run: function() { modal_close(); drawer_delete([entry.id]); }},
			{text: t(902), kind: "primary", run: function() { modal_close(); }}
		],
		on_close: function()
		{
			const	said = title.value !== (entry.title || "") || text.value !== (entry.text || "");
			const	moved = group.value.trim() !== (entry.group || "");
			const	dated = day.value !== (entry.date || local_day(entry.modified || entry.created));

			if (view)
				view.stop();

			if (app.readonly || !app.doc)
				return ;

			if (!said && !moved && !dated)
			{
				render_all();
				return ;
			}

			change(
				function()
				{
					if (said)
					{
						entry.title = title.value;
						entry.text = text.value;
						entry.modified = now_text();
					}

					if (dated && day.value)
						entry.date = day.value;
					else if (dated)
						delete entry.date;
				}
			);

			if (moved)
				drawer_group_put([entry.id], group.value.trim());
		}
	});
}

/* ******************************* TYPES ******************************** */

/*
** THE CATALOG: EVERY TYPE, BY CATEGORY, AS IN THE LIBRARY. A TYPE WITH
** VARIANTS IS ONE CARD WITH THEM FANNED UP TO ITS RIGHT; A CLICK OPENS
** THE FAMILY IN A ROW OF ITS OWN (UNTIL THE CATALOG IS LEFT). A SEARCH
** SHOWS EVERY TYPE IT FINDS, VARIANTS TOO, ON ITS OWN.
*/
function
	types_draw()
{
	const	query = type_search.value.trim().toLowerCase();

	app.catalog_open = app.catalog_open || {};
	type_grid.innerHTML = "";
	CATEGORIES.forEach(
		function(category)
		{
			const	types = app.type_list
				.filter(
					function(type)
					{
						if (type.meta.category !== category)
							return (false);

						if (query)
							return (type_matches(type, query));

						return (!type_behind(type));
					}
				)
				.sort(function(a, b) { return (local(a.meta.name).localeCompare(local(b.meta.name))); });
			const	grid = el("div", "catalog_grid");

			if (!types.length)
				return ;

			types.forEach(
				function(type)
				{
					const	family = query ? [] : catalog_family(type);

					if (family.length < 2)
						grid.appendChild(catalog_tile(type));
					else if (app.catalog_open[type.meta.id])
						grid.appendChild(catalog_family_row(type, family));
					else
						grid.appendChild(catalog_deck(type, family));
				}
			);
			type_grid.appendChild(el("div", "library_group", category_name(category)));
			type_grid.appendChild(grid);
		}
	);

	if (!type_grid.children.length)
		type_grid.appendChild(el("p", "muted", t(226)));
}

/*
** THE CURSOR SETTINGS: THE DRAWN CURSOR (VISUAL UNIVERSE'S ENGINE) ON OR OFF
** (WINDOWS' OWN CURSORS), AND ITS SWING ON OR OFF.
*/
function
	cursor_settings_apply()
{
	const	drawn = !app.page || app.page.cursor_drawn !== false;
	var		swing = false;

	if (!app.page || app.page.cursor_swing !== false)
		swing = "spring";

	if (typeof(CURSOR) === "undefined" || (CURSOR.swing === swing && CURSOR.off === !drawn))
		return ;

	/* ONLY THE SWING: THE CURSOR THAT IS THERE GOES ON WITHOUT IT, OR WITH IT */
	if (CURSOR.started && drawn)
	{
		CURSOR.swing = swing;
		CURSOR.started.set_swing(swing);
		return ;
	}

	CURSOR.swing = swing;
	CURSOR.off = !drawn;

	if (CURSOR.started)
	{
		CURSOR.started.stop();
		CURSOR.started = null;
	}

	if (drawn && !CURSOR.suspended)
		cursor_start();
}

/* "1 VARIANT", "3 VARIANTS" */
function
	variants_text(count)
{
	return (count === 1 ? t(1364) : t(1362, count));
}

/* A TYPE AND ITS VARIANTS, IT FIRST */
function
	catalog_family(type)
{
	return ([type].concat(app.type_list.filter(function(one) { return (one.meta.variant_of === type.meta.id); }).sort(function(a, b) { return (local(a.meta.name).localeCompare(local(b.meta.name))); })));
}

/* ONE TYPE: ITS PICTURE, NAME, WHAT IT IS, AND WHAT CAN BE DONE WITH IT */
function
	catalog_tile(type)
{
	const	node = el("div", "type_card");
	const	row = el("div", "row");
	const	base = type.meta.variant_of && app.types[type.meta.variant_of] ? app.types[type.meta.variant_of] : null;
	const	facts = [t(511, type.meta.fields.length)];

	/* ITS CATEGORY IS THE HEADING ABOVE IT; WHAT IT IS A VARIANT OF IS NOT */
	if (base)
		facts.unshift(t(1360, local(base.meta.name)));

	if (!type.builtin)
		facts.push(t(512));

	if (type.meta.model)
		facts.push(t(1361, variant_objects(type.meta.id).length));

	node.innerHTML = type_icon(type.meta.id);
	node.appendChild(el("b", null, local(type.meta.name)));
	node.appendChild(el("small", null, facts.join(" · ")));
	row.appendChild(button("button", "edit", t(1231), function() { type_editor_open(type, false); }));
	row.appendChild(button("icon_button", "plus", null, function() { type_editor_open(type, true); })).title = t(1232);
	row.appendChild(button("icon_button", "down", null, function() { type_export(type); })).title = t(513);

	if (!type.builtin && !app.readonly)
		row.appendChild(button("icon_button", "trash", null, function() { change(function() { variant_objects(type.meta.id).forEach(function(one) { variant_unlink(one); }); delete app.doc.types[type.meta.id]; types_load(); }); })).title = t(136);

	node.appendChild(row);
	return (node);
}

/* A TYPE WITH VARIANTS, SHUT: ITS PICTURE, AND UP TO THREE OF THEM FANNED BEHIND IT */
function
	catalog_deck(type, family)
{
	const	node = el("button", "type_card catalog_deck");
	const	fan = el("div", "catalog_fan");

	node.type = "button";
	family.slice(0, 4).forEach(
		function(one, index)
		{
			const	chip = el("span", "fan_chip");

			chip.innerHTML = type_icon(one.meta.id);
			chip.style.setProperty("--n", index);
			fan.appendChild(chip);
		}
	);
	node.appendChild(fan);
	node.appendChild(el("b", null, local(type.meta.name)));
	node.appendChild(el("small", null, variants_text(family.length - 1)));
	node.appendChild(el("span", "catalog_more", t(1363, family.length)));
	node.addEventListener("click", function() { app.catalog_open[type.meta.id] = true; types_draw(); });

	/* TWO CARDS PEEK OUT BEHIND IT, UP TO THE RIGHT: A DECK */
	const	deck = el("div", "deck_wrap");

	deck.appendChild(el("div", "deck_back"));
	deck.appendChild(el("div", "deck_back"));
	deck.appendChild(node);
	return (deck);
}

/* A TYPE WITH VARIANTS, OPEN: ALL OF THEM, IN A ROW OF THEIR OWN */
function
	catalog_family_row(type, family)
{
	const	box = el("div", "catalog_family");
	const	grid = el("div", "catalog_grid");

	box.appendChild(el("div", "catalog_family_head", local(type.meta.name) + " · " + variants_text(family.length - 1)));
	family.forEach(function(one) { grid.appendChild(catalog_tile(one)); });
	box.appendChild(grid);
	return (box);
}

async function
	type_export(type)
{
	const	path = await window.qp.browse("save", type.meta.id + ".svg");

	if (!path)
		return ;

	const	answer = await call("disk.write_text", {path: path, text: type.source || ""});

	if (answer.ok)
		toast(t(861), "good");
	else
		toast_answer(answer);
}

/* READS A TYPE FILE AND KEEPS IT IN THE PROJECT (IT TRAVELS WITH THE FILE) */
async function
	type_import(path)
{
	if (!path)
		path = await window.qp.browse("open", t(501));

	if (!path)
		return ;

	const	answer = await call("disk.read_text", {path: path});

	if (!answer.ok)
	{
		toast_answer(answer);
		return ;
	}

	const	type = type_parse(answer.data);

	if (!type)
	{
		const	picture = svg_picture(answer.data);

		if (picture)
			type_picture_ask(path, picture);
		else
			toast(t(514), "error");

		return ;
	}

	change(
		function()
		{
			app.doc.types[type.meta.id] = answer.data;
			types_load();
		}
	);
	toast(t(515, local(type.meta.name)), "good");
}

/* A NEW TYPE'S ID FROM A FILE NAME: "Fax Machine.svg" -> "fax_machine" */
function
	type_id_from(name)
{
	var		id = name.toLowerCase().replace(/\.svg$/, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32) || "type";
	var		base = id;
	var		count = 2;

	while (app.types[id])
		id = base + "_" + count++;

	return (id);
}

/*
** A PLAIN .svg WAS IMPORTED: IT HAS NO TYPE IN IT, ONLY A PICTURE. IT
** BECOMES THE PICTURE OF A TYPE THAT IS THERE (ITS FIELDS STAY), OR OF A
** NEW TYPE NAMED AFTER THE FILE.
*/
function
	type_picture_ask(path, picture)
{
	const	file = path.split(/[\\/]/).pop();
	const	name = file.replace(/\.svg$/i, "");
	const	body = el("div", "stack");
	const	preview = el("div", "type_picture_preview");
	const	select = el("select", "input");
	const	choice_new = el("option", null, t(518, name));

	preview.innerHTML = "<svg viewBox=\"" + picture.view + "\">" + picture.inner + "</svg>";
	body.appendChild(preview);
	body.appendChild(el("p", "muted", t(517)));
	choice_new.value = "";
	select.appendChild(choice_new);
	app.type_list
		.slice()
		.sort(function(a, b) { return (local(a.meta.name).localeCompare(local(b.meta.name))); })
		.forEach(
			function(type)
			{
				const	option = el("option", null, t(519, local(type.meta.name)));

				option.value = type.meta.id;
				select.appendChild(option);
			}
		);
	body.appendChild(select);
	modal_open({
		title: file,
		body: body,
		buttons: [
			{text: t(901), run: function() { modal_close(); }},
			{
				text: t(520),
				kind: "primary",
				run: function()
				{
					var		meta;

					if (select.value)
						meta = JSON.parse(JSON.stringify(app.types[select.value].meta));
					else
						meta = {
							id: type_id_from(file),
							name: {en: name, tr: name},
							category: "other",
							placeable: true,
							size: [64, 64],
							dblclick: "window",
							fields: [
								{key: "brand", label: {en: "Brand", tr: "Marka"}, type: "text"},
								{key: "model", label: {en: "Model", tr: "Model"}, type: "text"},
								{key: "serial", label: {en: "Serial number", tr: "Seri numarası"}, type: "text"},
								{key: "ip", label: {en: "IP address", tr: "IP adresi"}, type: "ip"},
								{key: "location", label: {en: "Where exactly", tr: "Tam yeri"}, type: "text"}
							],
							children: [],
							actions: []
						};

					const	text = type_text(meta, picture);

					modal_close();

					if (!type_parse(text))
					{
						toast(t(514), "error");
						return ;
					}

					change(
						function()
						{
							app.doc.types[meta.id] = text;
							types_load();
						}
					);
					toast(t(515, local(meta.name)), "good");
				}
			}
		]
	});
}

/* ****************************** SETTINGS ****************************** */

function
	setting_row(title, hint, control)
{
	const	row = el("div", "setting");
	const	text = el("div");

	text.appendChild(el("b", null, title));

	if (hint)
		text.appendChild(el("small", null, hint));

	row.appendChild(text);
	row.appendChild(control);
	return (row);
}

function
	switch_control(on, on_change)
{
	const	node = el("button", "switch" + (on ? " on" : ""));

	node.type = "button";
	node.addEventListener(
		"click",
		function()
		{
			const	now = !DOM.CLASS.CHECK(node, "on");

			DOM.CLASS[now ? "ADD" : "REMOVE"](node, "on");
			on_change(now);
		}
	);
	return (node);
}

/* THE GRAPHICS CARDS OF THIS PC, LOOKED UP ONCE: WHAT MAIN.C SAID, AND THE ONE THAT DRAWS */
const	GRAPHICS = {cards: null, now: null};

/* THE CARD THIS PAGE IS DRAWN WITH, AS THE BROWSER NAMES IT; "" WHEN IT DOES NOT SAY */
function
	graphics_now()
{
	var		gl = null;
	var		about = null;
	var		name = "";

	if (GRAPHICS.now !== null)
		return (GRAPHICS.now);

	try
	{
		gl = document.createElement("canvas").getContext("webgl");
		about = gl && gl.getExtension("WEBGL_debug_renderer_info");
		name = about ? String(gl.getParameter(about.UNMASKED_RENDERER_WEBGL)) : "";
	}
	catch (error) {}

	if (gl && gl.getExtension("WEBGL_lose_context"))
		gl.getExtension("WEBGL_lose_context").loseContext();

	/* "ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 (0x000025A2) Direct3D11 vs_5_0 ps_5_0, D3D11)" */
	const	part = /^ANGLE \([^,]*, (.+?)(?: \(0x[0-9a-f]+\))? Direct3D/i.exec(name);

	GRAPHICS.now = part ? part[1] : name;
	return (GRAPHICS.now);
}

/*
** WHICH GRAPHICS CARD DRAWS THE APP, WHERE THERE ARE TWO (MOST LAPTOPS). THE BROWSER
** TAKES ITS CARD WHEN IT STARTS, SO A CHANGE COMES WITH A RESTART.
*/
async function
	graphics_rows(box)
{
	const	cards = GRAPHICS.cards || await window.qp.graphics();
	const	picked = (app.state && app.state.gpu) || 0;
	const	select = el("select", "input card_pick");

	GRAPHICS.cards = cards;

	/* ONE CARD, OR ANOTHER SECTION IS OPEN BY NOW */
	if (!cards || !cards.saving || !cards.fast || cards.saving === cards.fast || !box.isConnected)
		return ;

	[["0", t(1690)], ["1", t(1691, cards.saving)], ["2", t(1692, cards.fast)]].forEach(
		function(pair)
		{
			const	option = el("option", null, pair[1]);

			option.value = pair[0];
			select.appendChild(option);
		}
	);
	select.value = String(picked);
	select.addEventListener("change", async function() { app.state = await window.qp.setting("gpu", select.value); settings_draw(); });
	box.appendChild(setting_row(t(1689), t(1693, graphics_now() || "?"), select));

	if (picked !== cards.running)
		box.appendChild(setting_row(t(1694), t(1695), button("button primary", null, t(648), function() { window_leave("app:restart"); })));
}

/*
** THE SETTINGS, IN A WINDOW OF THEIR OWN: SECTIONS ON THE LEFT, WHAT IS IN
** ONE ON THE RIGHT. THE PICKED SECTION'S TAB SLIDES TO IT AND JOINS THE
** RIGHT SIDE. TWO OF THEM: THE APP'S (THE GEAR, TOP RIGHT) AND THE OPEN
** PROJECT'S (THE DOCK).
*/
const	SETTINGS_SECTIONS = {
	app: [["general", 610, "settings"], ["look", 1140, "image"], ["agent", 1655, "spark"], ["about", 640, "info"]],
	project: [["project", 630, "map"], ["protection", 1000, "shield"]]
};

function
	settings_open(kind, section)
{
	const	layer = el("div", "settings_layer");
	const	frame_node = el("div", "settings_window");
	const	nav = el("nav", "settings_nav");
	const	tab = el("div", "settings_tab");
	const	pane = el("div", "settings_pane");
	const	body = el("div", "settings_content");
	const	close = el("button", "settings_close");
	const	buttons = {};

	if (kind === "project" && !app.doc)
		return ;

	settings_close(true);
	nav.appendChild(el("div", "settings_title", t(kind === "app" ? 600 : 1300)));
	nav.appendChild(tab);
	SETTINGS_SECTIONS[kind].forEach(
		function(one)
		{
			const	node = el("button", "settings_section");

			node.type = "button";
			node.innerHTML = icon(one[2]);
			node.appendChild(el("span", null, t(one[1])));
			node.addEventListener("click", function() { settings_section(one[0], true); });
			buttons[one[0]] = node;
			nav.appendChild(node);
		}
	);

	/* THE OTHER SETTINGS, ONE CLICK AWAY */
	if (kind === "app" && app.doc)
		nav.appendChild(button("button settings_other", "map", t(1300), function() { settings_open("project"); }));
	else if (kind === "project")
		nav.appendChild(button("button settings_other", "settings", t(600), function() { settings_open("app"); }));

	close.type = "button";
	close.innerHTML = icon("close");
	close.title = t(901);
	close.addEventListener("click", function() { settings_close(false); });
	pane.appendChild(body);
	frame_node.appendChild(nav);
	frame_node.appendChild(pane);
	frame_node.appendChild(close);
	layer.appendChild(frame_node);
	layer.addEventListener("pointerdown", function(event) { if (event.target === layer) settings_close(false); });
	document.body.appendChild(layer);
	app.settings = {kind: kind, section: null, layer: layer, tab: tab, body: body, buttons: buttons};
	settings_section(section || SETTINGS_SECTIONS[kind][0][0], false);
	requestAnimationFrame(function() { DOM.CLASS.ADD(layer, "open"); });
}

/*
** THE ABOUT PAGE'S ATOM, IN REAL DEPTH: THREE ROUND ORBITS STANDING AROUND A
** GLOWING NUCLEUS, SEEN FROM ONE SIDE WHILE ALL OF IT SLOWLY TURNS. AN ELECTRON
** IS FASTER, BIGGER AND BRIGHTER AS IT COMES NEAR, AND GOES BEHIND THE NUCLEUS.
** NOW AND THEN ONE JUMPS TO A HIGHER ORBIT AND FALLS BACK, GIVING ITS LIGHT AWAY.
** IT LEANS TOWARDS THE CURSOR; A CLICK ON IT WAKES IT UP.
**
** ONE UNIT IS ATOM_SCALE PIXELS OF THE PAGE. z POINTS AT US.
*/
const	ATOM_RADIUS = 92;
const	ATOM_CORE = 17;
const	ATOM_FAR = 430; /* HOW FAR WE ARE FROM IT */
const	ATOM_SCALE = 0.8;
const	ATOM_LEAN = 1.13; /* HOW FAR AN ORBIT LIES BACK (RADIANS) */
const	ATOM_TAIL = 20; /* LAYERS OF A TAIL */
const	ATOM_LOOKS = {
	dark: {mix: "lighter", head: [255, 240, 205], body: [245, 183, 49], end: [226, 92, 30], halo: 0.62, tail: 0.085, dot: "#FFF6DF"},
	light: {mix: "source-over", head: [214, 122, 10], body: [240, 160, 20], end: [232, 113, 42], halo: 0.5, tail: 0.1, dot: "#C96A06"}
};
const	ATOM = {canvas: null, frame: 0, last: 0, time: 0, age: 0, energy: 0, next: 0, turn: 0, lean: {x: 0, y: 0}, aim: {x: 0, y: 0}, orbits: [], waves: [], glow: {}};

/* ITS CANVAS, AND IT STARTS: EACH ELECTRON DRAWS ITS OWN ORBIT FIRST */
function
	atom_open()
{
	const	canvas = el("canvas", "about_atom");

	canvas.setAttribute("aria-hidden", "true");
	cancelAnimationFrame(ATOM.frame);
	ATOM.canvas = canvas;
	ATOM.time = 0;
	ATOM.age = 0;
	ATOM.energy = 0;
	ATOM.next = 0;
	ATOM.wait = 4.5;
	ATOM.lean = {x: 0, y: 0};
	ATOM.aim = {x: 0, y: 0};
	ATOM.waves = [];
	ATOM.orbits = [[0, 1.72, 2.6], [1, 1.36, 0.4], [-1, 1.54, 4.7]].map(
		function(one)
		{
			return ({side: one[0] * Math.PI / 3, pace: one[1], at: one[2], size: 1, speed: 0, goal: 1, hold: 0, flash: 0});
		}
	);
	canvas.addEventListener("click", atom_wake);

	/* ANIMATIONS OFF: ONE PICTURE OF IT, STANDING STILL */
	if (app.page.motion === false)
	{
		ATOM.time = 1.8;
		ATOM.age = 9;
		atom_step(0);
		requestAnimationFrame(atom_draw);
		return (canvas);
	}

	ATOM.last = performance.now();
	ATOM.frame = requestAnimationFrame(atom_loop);
	return (canvas);
}

function
	atom_loop(now)
{
	const	seconds = Math.min(0.05, Math.max(0, now - ATOM.last) / 1000);

	ATOM.frame = 0;

	/* THE PAGE WAS LEFT */
	if (!ATOM.canvas.isConnected)
		return ;

	ATOM.last = now;
	atom_step(seconds);
	atom_draw();
	ATOM.frame = requestAnimationFrame(atom_loop);
}

/* THE CURSOR OVER THE PAGE: THE ATOM LEANS THAT WAY */
function
	atom_look(event)
{
	const	box = ATOM.canvas.getBoundingClientRect();

	ATOM.aim.x = Math.max(-1, Math.min(1, (event.clientX - box.left - box.width / 2) / 320));
	ATOM.aim.y = Math.max(-1, Math.min(1, (event.clientY - box.top - box.height / 2) / 260));
}

/* A CLICK: EVERYTHING SPEEDS UP AND SWELLS, AND A WAVE GOES OUT OF THE NUCLEUS */
function
	atom_wake()
{
	if (app.page.motion === false)
		return ;

	ATOM.energy = Math.min(2.2, ATOM.energy + 1);
	ATOM.waves.push({x: 0, y: 0, age: 0, from: ATOM_CORE, to: 150, last: 1.3});
	ATOM.orbits.forEach(function(orbit) { orbit.speed = Math.min(2, orbit.speed + 1.5); orbit.flash = 1; });
}

function
	atom_step(seconds)
{
	ATOM.time += seconds;
	ATOM.age += seconds;
	ATOM.energy *= Math.exp(-seconds * 1.1);
	ATOM.turn = ATOM.time * 0.07;
	ATOM.lean.x += (ATOM.aim.x - ATOM.lean.x) * (1 - Math.exp(-seconds * 3.5));
	ATOM.lean.y += (ATOM.aim.y - ATOM.lean.y) * (1 - Math.exp(-seconds * 3.5));

	/* WHOSE TURN IT IS TO JUMP */
	ATOM.wait -= seconds;

	if (ATOM.wait <= 0)
	{
		const	jumper = ATOM.orbits[ATOM.next];

		ATOM.next = (ATOM.next + 1) % ATOM.orbits.length;
		ATOM.wait = 3.6 + Math.random() * 2.4;
		jumper.goal = 1.2;
		jumper.hold = 1.5;
		jumper.flash = 1;
	}

	ATOM.orbits.forEach(
		function(orbit)
		{
			const	place = atom_place(orbit, orbit.at);

			/* FAST WHERE IT IS NEAR, SLOW WHERE IT IS FAR */
			orbit.rate = orbit.pace * (1 + 0.5 * place.near) * (1 + 0.16 * Math.sin(ATOM.time * 0.6 + orbit.side)) * (1 + ATOM.energy * 1.5);
			orbit.at += (orbit.rate + 3.4 * Math.pow(Math.max(0, 1 - ATOM.age / 1.5), 2)) * seconds;
			orbit.flash *= Math.exp(-seconds * 2.2);

			/* ITS SIZE IS ON A SPRING */
			orbit.speed += ((orbit.goal - orbit.size) * 75 - orbit.speed * 6.5) * seconds;
			orbit.size += orbit.speed * seconds;

			if (orbit.hold > 0 && (orbit.hold -= seconds) <= 0)
			{
				orbit.goal = 1;
				orbit.flash = 1;
				ATOM.waves.push({x: place.x, y: place.y, age: 0, from: 5, to: 58, last: 1.1});
			}
		}
	);
	ATOM.waves.forEach(function(wave) { wave.age += seconds; });
	ATOM.waves = ATOM.waves.filter(function(wave) { return (wave.age < wave.last); });
}

/* A DIRECTION IN THE ATOM, AS WE SEE IT: TURNED WITH ALL OF IT */
function
	atom_turned(x, y, z)
{
	const	roll = ATOM.turn;
	const	pitch = 0.15 * Math.sin(ATOM.time * 0.37 + 0.6) + ATOM.lean.y * 0.45;
	const	yaw = 0.2 * Math.sin(ATOM.time * 0.29) + ATOM.lean.x * 0.55;
	const	x_1 = x * Math.cos(roll) - y * Math.sin(roll);
	const	y_1 = x * Math.sin(roll) + y * Math.cos(roll);
	const	y_2 = y_1 * Math.cos(pitch) - z * Math.sin(pitch);
	const	z_2 = y_1 * Math.sin(pitch) + z * Math.cos(pitch);

	return ([x_1 * Math.cos(yaw) + z_2 * Math.sin(yaw), y_2, z_2 * Math.cos(yaw) - x_1 * Math.sin(yaw)]);
}

/* THE ORBIT'S TWO DIRECTIONS (ITS CIRCLE IS cos * across + sin * along) */
function
	atom_plane(orbit)
{
	const	lean = ATOM_LEAN + 0.09 * Math.sin(ATOM.time * 0.45 + orbit.side * 2);

	return ({
		across: atom_turned(Math.cos(orbit.side), Math.sin(orbit.side), 0),
		along: atom_turned(-Math.sin(orbit.side) * Math.cos(lean), Math.cos(orbit.side) * Math.cos(lean), Math.sin(lean))
	});
}

/* WHERE A POINT OF AN ORBIT IS ON THE PICTURE. near: -1 (BEHIND) TO 1 (IN FRONT) */
function
	atom_place(orbit, at, plane)
{
	const	open = plane || atom_plane(orbit);
	const	radius = ATOM_RADIUS * orbit.size * (0.45 + 0.55 * atom_grown(1.3));
	const	x = (Math.cos(at) * open.across[0] + Math.sin(at) * open.along[0]) * radius;
	const	y = (Math.cos(at) * open.across[1] + Math.sin(at) * open.along[1]) * radius;
	const	z = (Math.cos(at) * open.across[2] + Math.sin(at) * open.along[2]) * radius;
	const	zoom = ATOM_FAR / (ATOM_FAR - z);

	return ({x: x * zoom, y: y * zoom, zoom: zoom, near: z / radius});
}

/* 0 TO 1 IN THE FIRST SECONDS, FAST AND THEN SOFT */
function
	atom_grown(seconds)
{
	return (1 - Math.pow(1 - Math.min(1, ATOM.age / seconds), 3));
}

/* A SOFT ROUND LIGHT, DRAWN ONCE FOR EACH THEME AND THEN ONLY COPIED */
function
	atom_glow(theme, look)
{
	if (!ATOM.glow[theme])
	{
		const	canvas = document.createElement("canvas");
		const	context = canvas.getContext("2d");
		const	light = context.createRadialGradient(128, 128, 0, 128, 128, 128);

		canvas.width = 256;
		canvas.height = 256;
		[[0, 1], [0.12, 0.72], [0.28, 0.36], [0.5, 0.13], [0.75, 0.03], [1, 0]].forEach(function(stop) { light.addColorStop(stop[0], "rgba(" + look.body.join(", ") + ", " + stop[1] + ")"); });
		context.fillStyle = light;
		context.fillRect(0, 0, 256, 256);
		ATOM.glow[theme] = canvas;
	}

	return (ATOM.glow[theme]);
}

/*
** A COLOUR FOR ONE ORBIT, STRONG WHERE IT IS NEAR AND WEAK WHERE IT IS FAR. ON A
** FLAT CIRCLE THE DEPTH CHANGES EVENLY OVER THE PICTURE, SO IT IS ONE GRADIENT.
*/
function
	atom_shade(context, plane, radius, colour, near, far)
{
	const	a = plane.across;
	const	b = plane.along;
	const	x = a[1] * b[2] - a[2] * b[1];
	const	y = a[2] * b[0] - a[0] * b[2];
	const	z = a[0] * b[1] - a[1] * b[0];
	const	flat = Math.sqrt(x * x + y * y) || 1;
	const	way = z > 0 ? -1 : 1;
	const	reach = Math.max(4, radius * Math.abs(z));
	const	shade = context.createLinearGradient(
		-way * x / flat * reach, -way * y / flat * reach, way * x / flat * reach, way * y / flat * reach
	);

	shade.addColorStop(0, "rgba(" + colour + ", " + far + ")");
	shade.addColorStop(1, "rgba(" + colour + ", " + near + ")");
	return (shade);
}

/* THE POINTS OF AN ORBIT FROM ONE ANGLE TO ANOTHER */
function
	atom_line(orbit, plane, from, to, count)
{
	const	line = [];
	var		index;

	for (index = 0; index <= count; index++)
		line.push(atom_place(orbit, from + (to - from) * index / count, plane));

	return (line);
}

/* DRAWS THE FIRST count OF THEM; front: ONLY WHAT IS NEARER THAN THE NUCLEUS */
function
	atom_trace(context, line, count, front)
{
	var		down = false;
	var		index;

	context.beginPath();

	for (index = 0; index <= count; index++)
	{
		const	place = line[index];

		if (front && place.near < 0)
			down = false;
		else if (down)
			context.lineTo(place.x, place.y);
		else
		{
			context.moveTo(place.x, place.y);
			down = true;
		}
	}

	context.stroke();
}

/*
** AN ELECTRON AND ITS TAIL: THE SAME LINE MANY TIMES, EACH LONGER, THINNER AND
** REDDER THAN THE ONE BEFORE. TOGETHER THEY FADE WITHOUT A STEP.
*/
function
	atom_electron(context, orbit, plane, look, glow, front)
{
	const	radius = ATOM_RADIUS * orbit.size;
	const	length = Math.min(4.6, 0.75 + orbit.rate * 0.62) * atom_grown(2);
	const	line = atom_line(orbit, plane, orbit.at, orbit.at - length, 72);
	const	place = line[0];
	const	size = 2.9 * place.zoom * place.zoom * (1 + orbit.flash * 0.55);
	const	halo = (15 + 9 * orbit.flash) * place.zoom * place.zoom;
	var		index;

	for (index = ATOM_TAIL; index > 0; index--)
	{
		const	part = Math.pow(index / ATOM_TAIL, 1.35);
		const	count = Math.max(1, Math.round(part * 72));
		const	from = part < 0.35 ? look.head : look.body;
		const	to = part < 0.35 ? look.body : look.end;
		const	mix = part < 0.35 ? part / 0.35 : (part - 0.35) / 0.65;
		const	colour = from.map(function(one, at) { return (Math.round(one + (to[at] - one) * mix)); }).join(", ");

		context.strokeStyle = atom_shade(context, plane, radius, colour, look.tail * 1.25, look.tail * 0.4);
		context.lineWidth = (0.35 + 3.5 * Math.pow(1 - part, 1.15)) * place.zoom;
		atom_trace(context, line, count, front);

		/* THE LIGHT AROUND IT */
		if (index % 5 === 0)
		{
			context.strokeStyle = atom_shade(context, plane, radius, colour, look.tail * 0.42, look.tail * 0.1);
			context.lineWidth = 4 + 9 * (1 - part);
			atom_trace(context, line, count, front);
		}
	}

	if (front && place.near < 0)
		return ;

	context.globalAlpha = Math.min(1, 0.62 + 0.38 * place.near + orbit.flash * 0.3);
	context.drawImage(glow, place.x - halo, place.y - halo, halo * 2, halo * 2);
	context.fillStyle = look.dot;
	context.beginPath();
	context.arc(place.x, place.y, size, 0, Math.PI * 2);
	context.fill();
	context.globalAlpha = 1;
}

/* THE NUCLEUS: A BALL LIT FROM THE UPPER LEFT, WITH BRIGHT SPOTS DRIFTING OVER IT */
function
	atom_nucleus(context, radius)
{
	const	ball = context.createRadialGradient(-radius * 0.3 + ATOM.lean.x * 5, -radius * 0.36 + ATOM.lean.y * 5, 0, 0, 0, radius);
	var		index;

	ball.addColorStop(0, "#FFF0C4");
	ball.addColorStop(0.3, "#FFCB57");
	ball.addColorStop(0.68, "#F39A2B");
	ball.addColorStop(1, "#C9501B");
	context.fillStyle = ball;
	context.beginPath();
	context.arc(0, 0, radius, 0, Math.PI * 2);
	context.fill();
	context.save();
	context.clip();
	context.globalCompositeOperation = "lighter";

	for (index = 0; index < 5; index++)
	{
		const	x = Math.sin(ATOM.time * (0.7 + index * 0.17) + index * 2.1) * radius * 0.7;
		const	y = Math.cos(ATOM.time * (0.55 + index * 0.13) + index * 1.3) * radius * 0.7;
		const	size = radius * (0.5 + 0.12 * Math.sin(ATOM.time * 1.3 + index));
		const	spot = context.createRadialGradient(x, y, 0, x, y, size);

		spot.addColorStop(0, "rgba(255, 214, 120, " + (0.34 + Math.min(0.3, ATOM.energy * 0.2)) + ")");
		spot.addColorStop(1, "rgba(255, 150, 40, 0)");
		context.fillStyle = spot;
		context.fillRect(x - size, y - size, size * 2, size * 2);
	}

	context.restore();
	context.strokeStyle = "rgba(255, 244, 214, .4)";
	context.lineWidth = 0.9;
	context.beginPath();
	context.arc(0, 0, Math.max(0, radius - 0.4), 0, Math.PI * 2);
	context.stroke();
}

function
	atom_draw()
{
	const	canvas = ATOM.canvas;
	const	context = canvas.getContext("2d");
	const	theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
	const	look = ATOM_LOOKS[theme];
	const	glow = atom_glow(theme, look);
	const	dots = Math.min(3, window.devicePixelRatio || 1);
	const	wide = canvas.clientWidth;
	const	high = canvas.clientHeight;
	const	ink = theme === "light" ? "0, 0, 0" : "255, 255, 255";
	const	born = Math.min(1, ATOM.age / 0.7);
	const	breath = 0.05 * Math.sin(ATOM.time * 1.5) + 0.03 * Math.sin(ATOM.time * 2.63) + ATOM.energy * 0.12;

	/* IT COMES A LITTLE TOO BIG AND SETTLES */
	const	core = Math.max(0.01, ATOM_CORE * (1 + breath * 0.45) * (1 + 2.4 * Math.pow(born - 1, 3) + 1.4 * Math.pow(born - 1, 2)));
	const	halo = 66 * (1 + breath * 1.6) * born;

	if (!wide || !high)
		return ;

	if (canvas.width !== Math.round(wide * dots) || canvas.height !== Math.round(high * dots))
	{
		canvas.width = Math.round(wide * dots);
		canvas.height = Math.round(high * dots);
	}

	context.setTransform(dots * ATOM_SCALE, 0, 0, dots * ATOM_SCALE, canvas.width / 2, canvas.height / 2);
	context.clearRect(-wide, -high, wide * 2, high * 2);
	context.globalAlpha = Math.min(1, look.halo + ATOM.energy * 0.25);
	context.drawImage(glow, -halo, -halo, halo * 2, halo * 2);
	context.globalAlpha = 1;

	const	planes = ATOM.orbits.map(function(orbit) { return (atom_plane(orbit)); });
	const	round = Math.PI * 2 * atom_grown(1.5);

	function
		orbits_draw(front)
	{
		ATOM.orbits.forEach(
			function(orbit, index)
			{
				context.strokeStyle = atom_shade(context, planes[index], ATOM_RADIUS * orbit.size, ink, 0.3, 0.07);
				context.lineWidth = 1.2;
				atom_trace(context, atom_line(orbit, planes[index], orbit.at, orbit.at - round, 96), 96, front);
			}
		);
		context.globalCompositeOperation = look.mix;
		ATOM.orbits.forEach(function(orbit, index) { atom_electron(context, orbit, planes[index], look, glow, front); });
		context.globalCompositeOperation = "source-over";
	}

	context.lineCap = "butt";
	context.lineJoin = "round";
	orbits_draw(false);
	atom_nucleus(context, core);

	/* WHAT IS NEARER THAN THE NUCLEUS, AGAIN OVER IT AND ONLY THERE: NO SEAM WHERE A LINE COMES ROUND */
	context.save();
	context.beginPath();
	context.arc(0, 0, core, 0, Math.PI * 2);
	context.clip();
	orbits_draw(true);
	context.restore();
	context.globalCompositeOperation = look.mix;
	ATOM.waves.forEach(
		function(wave)
		{
			const	part = wave.age / wave.last;

			context.beginPath();
			context.arc(wave.x, wave.y, wave.from + (wave.to - wave.from) * (1 - Math.pow(1 - part, 3)), 0, Math.PI * 2);

			/* SOFT AT BOTH EDGES: WIDE AND WEAK FIRST, THIN AND STRONGER OVER IT */
			[[13, 0.07], [6, 0.14], [1.3, 0.42]].forEach(
				function(line)
				{
					context.strokeStyle = "rgba(" + look.body.join(", ") + ", " + line[1] * Math.pow(1 - part, 1.5) + ")";
					context.lineWidth = line[0];
					context.stroke();
				}
			);
		}
	);
	context.globalCompositeOperation = "source-over";
}

/* CLOSES THE SETTINGS WINDOW (now: AT ONCE, WITHOUT ITS FADE) */
function
	settings_close(now)
{
	const	open = app.settings;

	if (!open)
		return ;

	app.settings = null;

	if (now)
	{
		open.layer.remove();
		return ;
	}

	DOM.CLASS.REMOVE(open.layer, "open");
	setTimeout(function() { open.layer.remove(); }, 260);
}

/* SHOWS A SECTION: ITS TAB SLIDES THERE, ITS SETTINGS FADE IN */
function
	settings_section(name, animate)
{
	const	open = app.settings;
	const	node = open ? open.buttons[name] : null;

	if (!node)
		return ;

	open.section = name;
	Object.keys(open.buttons).forEach(function(key) { DOM.CLASS[key === name ? "ADD" : "REMOVE"](open.buttons[key], "active"); });
	open.tab.style.transform = "translateY(" + node.offsetTop + "px)";
	open.tab.style.height = node.offsetHeight + "px";
	DOM.CLASS[animate ? "ADD" : "REMOVE"](open.tab, "moving");
	settings_fill();

	if (animate)
	{
		DOM.CLASS.REMOVE(open.body, "fade");
		void open.body.offsetWidth;
		DOM.CLASS.ADD(open.body, "fade");
	}
}

/* DRAWS THE OPEN SECTION AGAIN (AFTER A CHANGE); NOTHING WHEN THE WINDOW IS SHUT */
function
	settings_draw()
{
	if (!app.settings)
		return ;

	/* THE PROJECT WAS CLOSED: ITS SETTINGS GO TOO */
	if (app.settings.kind === "project" && !app.doc)
	{
		settings_close(true);
		return ;
	}

	settings_fill();
}

function
	settings_fill()
{
	const	open = app.settings;
	const	body = open.body;
	const	settings = (app.state && app.state.settings) || {};
	const	scroll = body.scrollTop;
	const	add = function(node) { body.appendChild(node); return (node); };
	const	group = function(title) { const node = add(el("div", "settings_group")); if (title) node.appendChild(el("div", "settings_group_title", title)); return (node); };

	body.innerHTML = "";
	add(el("h2", "settings_heading", t(SETTINGS_SECTIONS[open.kind].find(function(one) { return (one[0] === open.section); })[1])));

	if (open.section === "general")
	{
		const	language = el("select", "input");
		const	box = group(null);
		const	updates = group(t(1301));

		[["", 611], ["en", 612], ["tr", 613]].forEach(
			function(pair)
			{
				const	option = el("option", null, t(pair[1]));

				option.value = pair[0];
				language.appendChild(option);
			}
		);
		language.value = settings.language || "";
		language.addEventListener(
			"change",
			async function()
			{
				app.state = await window.qp.setting("language", language.value);
				lang_choose();
				render_all();
				settings_open(open.kind, open.section);
			}
		);
		box.appendChild(setting_row(t(614), null, language));
		updates.appendChild(setting_row(t(617), t(618), switch_control(settings.updates !== false, async function(on) { app.state = await window.qp.setting("updates", on ? "1" : "0"); })));
		updates.appendChild(setting_row(t(619), null, button("button", "down", t(619), update_check)));
	}
	else if (open.section === "look")
	{
		const	theme = el("select", "input");
		const	box = group(null);

		[["system", 1141], ["dark", 1142], ["light", 1143]].forEach(
			function(pair)
			{
				const	option = el("option", null, t(pair[1]));

				option.value = pair[0];
				theme.appendChild(option);
			}
		);
		theme.value = app.page.theme || "system";
		theme.addEventListener("change", function() { app.page.theme = theme.value; page_save(); look_apply(); });
		box.appendChild(setting_row(t(1144), null, theme));
		box.appendChild(setting_row(t(615), t(616), switch_control(settings.glass !== false, async function(on) { app.state = await window.qp.setting("glass", on ? "1" : "0"); look_apply(); glass_send(); })));
		box.appendChild(setting_row(t(1145), t(1146), switch_control(app.page.motion !== false, function(on) { app.page.motion = on; page_save(); look_apply(); settings_draw(); })));

		/* ALL ANIMATIONS OFF: IT STANDS STILL ALREADY */
		if (app.page.motion !== false)
			box.appendChild(setting_row(t(1480), t(1481), switch_control(app.page.start_moving !== false, function(on) { app.page.start_moving = on; page_save(); look_apply(); })));

		/* THE CURSOR: DRAWN BY THE APP (IT SWINGS AND TURNS WITH WHAT IT POINTS AT), OR WINDOWS' OWN */
		box.appendChild(setting_row(t(1417), t(1418), switch_control(app.page.cursor_drawn !== false, function(on) { app.page.cursor_drawn = on; page_save(); look_apply(); settings_draw(); })));

		if (app.page.cursor_drawn !== false)
			box.appendChild(setting_row(t(1419), t(1420), switch_control(app.page.cursor_swing !== false, function(on) { app.page.cursor_swing = on; page_save(); look_apply(); })));

		graphics_rows(box);
	}
	else if (open.section === "agent")
	{
		const	box = group(null);
		const	on = app.page.agent === true;

		box.appendChild(setting_row(t(1656), t(1657), switch_control(on, function(now) { app.page.agent = now; page_save(); agent_apply(); settings_draw(); })));

		if (on)
		{
			box.appendChild(setting_row(t(1658), t(1659), switch_control(app.page.agent_look === true, function(now) { app.page.agent_look = now; page_save(); })));
			box.appendChild(setting_row(t(1660), t(1661), switch_control(app.page.agent_awake === true, function(now) { app.page.agent_awake = now; page_save(); })));
			agent_ways(group(t(1662)));
		}

		group(t(1669)).appendChild(el("p", "setting_text", t(1670)));
	}
	else if (open.section === "about")
	{
		const	about = add(el("div", "about"));
		const	links = el("div", "about_links");
		const	tools = el("button", "about_tools", t(642));

		body.querySelector(".settings_heading").remove();
		about.appendChild(atom_open());
		about.addEventListener("pointermove", atom_look);
		about.addEventListener("pointerleave", function() { ATOM.aim = {x: 0, y: 0}; });
		about.appendChild(el("h2", "about_name", "Quantum Plan"));
		about.appendChild(el("div", "about_version", "QUANTUM_PLAN · " + t(641, (app.state && app.state.version) || "?")));
		about.appendChild(el("p", "about_text", t(1330)));
		about.appendChild(el("p", "about_owner", "© 2026 Teoman Deniz · Maximum Tension Lab."));
		about.appendChild(el("p", "about_small", t(1331)));
		about.appendChild(el("p", "about_small", t(1332)));
		links.appendChild(button("button", "web", t(1333), function() { send("app:github"); }));
		links.appendChild(button("button", "help", t(1334) + " help@maximum-tension.com", function() { send("app:help"); }));
		about.appendChild(links);
		tools.type = "button";
		tools.title = t(643);
		tools.addEventListener("click", function() { send("app:devtools"); });
		about.appendChild(tools);
	}
	else if (open.section === "project")
	{
		const	box = group(null);
		const	file = group(t(1302));

		box.appendChild(icon_row());
		file.appendChild(setting_row(t(631), app.untitled ? t(1478) : app.path || "", el("span")));
		file.appendChild(setting_row(t(632), t(633), el("span", "pill quiet", "10")));
		file.appendChild(setting_row(t(634), t(635), switch_control(!!app.page.file_preview, function(on) { app.page.file_preview = on; app.picture_now = true; page_save(); })));
	}
	else if (open.section === "protection")
		protect_card_fill(group(null));

	body.scrollTop = scroll;
}

/* WHAT AN AI APP HAS TO BE TOLD ONCE, EACH WITH A COPY BUTTON */
async function
	agent_ways(box)
{
	const	answer = await call("agent.where", {});
	const	path = answer.ok ? answer.data : "C:\\...\\QUANTUM_PLAN.exe";

	[
		["Claude", t(1663), JSON.stringify({mcpServers: {quantum_plan: {command: path, args: ["--mcp"]}}}, null, 2)],
		["Claude Code", t(1664), "claude mcp add --scope user quantum_plan -- \"" + path + "\" --mcp"],
		[t(1665), t(1666), "\"" + path + "\" --mcp"]
	].forEach(
		function(way)
		{
			const	row = el("div", "agent_way");
			const	head = el("div", "agent_way_head");
			const	copy = button("button", "copy", t(1667), async function() { await navigator.clipboard.writeText(way[2]); toast(t(1668), "good"); });

			head.appendChild(el("b", null, way[0]));
			head.appendChild(copy);
			row.appendChild(head);
			row.appendChild(el("small", null, way[1]));
			row.appendChild(el("pre", null, way[2]));
			box.appendChild(row);
		}
	);
}

async function
	update_check()
{
	toast(t(645));

	const	result = await window.qp.update_check();

	if (result && result.result === 1)
	{
		const	go = await ask(t(646), t(647, result.tag), [{text: t(901), value: false}, {text: t(648), value: true, kind: "primary"}]);

		if (go)
			window_leave("app:restart");
	}
	else if (result && result.result === 2)
		toast(t(649, result.tag));
	else
		toast(t(650), "good");
}

/*
** THE LOOK: THE THEME (WINDOWS' OWN, DARK OR LIGHT), GLASS OR A SOLID
** WINDOW, AND ANIMATIONS. CALLED AT START, ON EVERY STATE AND WHEN WINDOWS
** CHANGES ITS THEME.
*/
function
	look_apply()
{
	const	root = document.documentElement;
	const	settings = (app.state && app.state.settings) || {};
	var		theme = (app.page && app.page.theme) || "system";

	if (theme === "system")
		theme = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";

	root.dataset.theme = theme;
	root.dataset.glass = (settings.glass === false || (app.state && app.state.alpha === false)) ? "0" : "1";
	root.dataset.motion = (app.page && app.page.motion === false) ? "0" : "1";
	cursor_settings_apply();

	/* THE START'S FLOW FOLLOWS THE THEME AND THE ANIMATIONS SETTING */
	if (typeof(start_bg_update) === "function")
		start_bg_update();
}

/* THE PAGE'S OWN SETTINGS, KEPT BY MAIN.C IN THE REGISTRY */
function
	page_save()
{
	call("settings.page", {text: JSON.stringify(app.page)});
}

/* ************************** SEARCH (CTRL+K) *************************** */

/*
** ONE BOX FOR EVERYTHING: OBJECTS (ANY FIELD), MAPS AND DRAWER ENTRIES.
** WITH A CALLBACK IT ONLY PICKS AN OBJECT (FOR LINKING ONE TO A REPORT).
** fits(object): ONLY THESE, AND ALL OF THEM ARE THERE BEFORE A WORD IS TYPED.
*/
function
	palette_open(on_pick, fits)
{
	/* SEARCHING EVERYTHING HAPPENS IN THE TITLE BAR NOW; THIS BOX ONLY PICKS */
	if (!on_pick)
	{
		search_focus();
		return ;
	}

	const	body = el("div", "stack");
	const	input = el("input", "input");
	const	box = el("div", "search_box");
	const	list = el("div", "palette_list");
	var		results = [];
	var		active = 0;

	input.placeholder = t(14);
	box.innerHTML = icon("search");
	box.appendChild(input);
	body.appendChild(box);
	body.appendChild(list);

	function
		search()
	{
		const	query = input.value.trim();

		results = [];

		if (!on_pick)
		{
			app.doc.maps.forEach(
				function(map)
				{
					if (!query || map.name.toLowerCase().indexOf(query.toLowerCase()) >= 0)
						results.push({kind: "map", label: map.name, sub: t(100), icon: icon("map"), run: function() { view_show("map"); map_show(map.id); }});
				}
			);
		}

		Object.keys(app.doc.objects).forEach(
			function(id)
			{
				const	object = app.doc.objects[id];

				if (fits ? fits(object) && (!query || object_matches(object, query)) : query && object_matches(object, query))
					results.push({
						kind: "object",
						label: object_label(object),
						sub: local(type_of(object.type).meta.name) + (object_sub(object) ? " · " + object_sub(object) : ""),
						icon: object_icon(object),
						run: function()
						{
							if (on_pick)
								on_pick(object);
							else if (object_maps(object.id).length)
								show_on_map(object.id);
							else
								object_window(object.id);
						}
					});
			}
		);

		if (!on_pick)
		{
			app.doc.drawer.forEach(
				function(entry)
				{
					if (query && drawer_words(entry).indexOf(query.toLowerCase()) >= 0)
						results.push({kind: "doc", label: entry.title, sub: entry.group || t(300), icon: icon("file"), run: function() { view_show("drawer"); drawer_open(entry); }});
				}
			);
		}

		results = results.slice(0, 60);
		active = 0;
		draw();
	}

	function
		draw()
	{
		list.innerHTML = "";
		results.forEach(
			function(result, index)
			{
				const	row = el("div", "palette_row" + (index === active ? " active" : ""));
				const	text = el("div");

				row.innerHTML = result.icon;
				text.appendChild(el("b", null, result.label));
				text.appendChild(el("small", null, result.sub));
				row.appendChild(text);
				row.addEventListener("click", function() { pick(index); });
				list.appendChild(row);
			}
		);
	}

	function
		pick(index)
	{
		const	result = results[index];

		if (!result)
			return ;

		modal_close();
		result.run();
	}

	input.addEventListener("input", search);
	input.addEventListener(
		"keydown",
		function(event)
		{
			if (event.key === "ArrowDown")
			{
				active = Math.min(active + 1, results.length - 1);
				draw();
				event.preventDefault();
			}
			else if (event.key === "ArrowUp")
			{
				active = Math.max(active - 1, 0);
				draw();
				event.preventDefault();
			}
			else if (event.key === "Enter")
				pick(active);
		}
	);
	modal_open({title: on_pick ? t(313) : t(14), body: body, class_name: "palette"});
	input.focus();
	search();
}

/* ************************* THE TITLE BAR SEARCH ************************ */

const	search_input = DOM.GET.ID("search_input");
const	search_drop = DOM.GET.ID("search_drop");
const	search_state = {results: [], active: 0};

/* WHAT THE TEXT FINDS: MAPS, OBJECTS (WITH THE OBJECTS IT FOUND) AND DRAWER NOTES */
function
	search_find(query)
{
	const	results = [];
	const	found = {};
	const	lower = query.toLowerCase();

	app.doc.maps.forEach(
		function(map)
		{
			if (map.name.toLowerCase().indexOf(lower) >= 0)
				results.push({label: map.name, sub: t(100), icon: icon("map"), run: function() { view_show("map"); map_show(map.id); }});
		}
	);
	Object.keys(app.doc.objects).forEach(
		function(id)
		{
			const	object = app.doc.objects[id];

			if (!object_matches(object, query))
				return ;

			found[id] = true;
			results.push({
				label: object_label(object),
				sub: local(type_of(object.type).meta.name) + (object_sub(object) ? " · " + object_sub(object) : ""),
				icon: object_icon(object),
				run: function()
				{
					if (object_maps(object.id).length)
						show_on_map(object.id);
					else
						object_window(object.id);
				}
			});
		}
	);
	app.doc.drawer.forEach(
		function(entry)
		{
			if (drawer_words(entry).indexOf(lower) >= 0)
				results.push({label: entry.title, sub: entry.group || t(300), icon: icon("file"), run: function() { view_show("drawer"); drawer_open(entry); }});
		}
	);
	return ({results: results, found: found});
}

/* AS YOU TYPE: THE LIST UNDER THE BAR, AND WHAT IT FOUND LIGHTS UP ON THE MAP */
function
	search_run()
{
	const	query = search_input.value.trim();

	if (!app.doc || !query)
	{
		search_drop.hidden = true;
		map_highlight(null);
		return ;
	}

	const	find = search_find(query);

	search_state.results = find.results.slice(0, 60);
	search_state.active = 0;
	map_highlight(find.found);
	search_draw(find.results.length);
}

function
	search_draw(total)
{
	const	box = DOM.GET.ID("search_box").getBoundingClientRect();
	const	head = el("div", "search_head");

	search_drop.innerHTML = "";
	search_drop.style.left = Math.round(box.left) + "px";
	search_drop.style.top = Math.round(box.bottom + 6) + "px";
	search_drop.style.width = Math.round(Math.max(box.width, 380)) + "px";
	head.textContent = total ? t(1190, total) : t(1191);
	search_drop.appendChild(head);
	search_state.results.forEach(
		function(result, index)
		{
			const	row = el("div", "palette_row" + (index === search_state.active ? " active" : ""));
			const	text = el("div");

			row.innerHTML = result.icon;
			text.appendChild(el("b", null, result.label));
			text.appendChild(el("small", null, result.sub));
			row.appendChild(text);

			/* mousedown: IT COMES BEFORE THE BOX LOSES FOCUS */
			row.addEventListener("mousedown", function(event) { event.preventDefault(); search_pick(index); });
			search_drop.appendChild(row);
		}
	);
	search_drop.hidden = false;
}

function
	search_pick(index)
{
	const	result = search_state.results[index];

	if (!result)
		return ;

	search_drop.hidden = true;
	search_input.blur();
	result.run();
}

/* CTRL+K: TO THE BAR, ITS TEXT SELECTED */
function
	search_focus()
{
	if (!app.doc)
		return ;

	search_input.focus();
	search_input.select();
	search_run();
}

/*
** THE (X) AT THE RIGHT OF EVERY SEARCH BOX, THE ONES MADE LATER TOO: IT IS PUT IN
** WHEN THE BOX IS FIRST CLICKED, AND style.css SHOWS IT WHILE THE BOX HAS THE
** CURSOR (A LIST'S BOX ALSO WHILE THERE IS TEXT IN IT: THE LIST IS STILL FILTERED).
** IT EMPTIES THE BOX AND THE CURSOR STAYS; PRESSED IN AN EMPTY ONE, IT LEAVES.
*/
function
	search_x(event)
{
	const	input = event.target;
	const	box = input.closest && input.closest(".search_box, .title_search");

	if (!box || input.tagName !== "INPUT" || box.querySelector(".search_x"))
		return ;

	const	node = button("search_x", "close", null, null);

	node.tabIndex = -1;
	node.title = t(1641);

	/* THE BOX KEEPS THE CURSOR WHILE IT IS PRESSED: WITHOUT IT THIS IS HIDDEN, AND THE CLICK LANDS ON THE LABEL */
	node.addEventListener("mousedown", function(press) { press.preventDefault(); press.stopPropagation(); });
	node.addEventListener(
		"click",
		function(press)
		{
			/* A LABEL SENDS ITS CLICKS TO THE INPUT */
			press.preventDefault();
			press.stopPropagation();

			if (!input.value)
			{
				input.blur();
				return ;
			}

			input.value = "";
			input.dispatchEvent(new Event("input", {bubbles: true}));
			input.focus();
		}
	);

	input.insertAdjacentElement("afterend", node);
}

/* EMPTIES THE BAR: NOTHING IS LIT ANY MORE */
function
	search_clear()
{
	search_input.value = "";
	search_drop.hidden = true;
	map_highlight(null);
}

function
	search_start()
{
	search_input.addEventListener("input", search_run);
	search_input.addEventListener(
		"focus",
		function()
		{
			search_input.placeholder = t(14);

			if (!app.doc)
				search_input.blur();
			else if (search_input.value.trim())
				search_run();
		}
	);
	search_input.addEventListener("blur", function() { setTimeout(function() { search_drop.hidden = true; }, 120); });
	search_input.addEventListener(
		"keydown",
		function(event)
		{
			if (event.key === "ArrowDown" || event.key === "ArrowUp")
			{
				search_state.active = clamp(search_state.active + (event.key === "ArrowDown" ? 1 : -1), 0, Math.max(0, search_state.results.length - 1));
				search_draw(search_state.results.length);
				event.preventDefault();
			}
			else if (event.key === "Enter")
				search_pick(search_state.active);
			else if (event.key === "Escape")
			{
				search_clear();
				search_input.blur();
				event.stopPropagation();
			}
		}
	);
	search_input.placeholder = t(14);
	document.addEventListener("focusin", search_x);
}

function
	views_start()
{
	DOM.GET.ID("map_add").addEventListener("click", function() { if (!app.readonly) map_add(); });
	library_search.addEventListener("input", library_draw);
	object_search.addEventListener("input", objects_draw);
	drawer_search.addEventListener("input", drawer_draw);
	drawer_list.addEventListener("pointerdown", drawer_press);
	drawer_list.addEventListener("contextmenu", drawer_menu);
	drawer_list.addEventListener("dblclick", function(event) { const head = event.target.closest(".doc_group_head"); if (head && !event.target.closest("button, input")) drawer_rename(head.parentNode.dataset.group); });
	type_search.addEventListener("input", types_draw);
	DOM.GET.ID("type_new").addEventListener("click", function() { if (!app.readonly) type_editor_open(null, false); });
	DOM.GET.ID("object_add").addEventListener("click", function() { if (!app.readonly) object_add(); });
	DOM.GET.ID("object_export").addEventListener("click", function(event) { const place = event.currentTarget.getBoundingClientRect(); export_menu(place.left, place.bottom + 6, objects_found(), true); });
	DOM.GET.ID("object_import").addEventListener("click", function() { if (!app.readonly) objects_import(); });
	DOM.GET.ID("drawer_note").addEventListener("click", function() { if (!app.readonly) drawer_new_note(); });
	DOM.GET.ID("drawer_file").addEventListener("click", function() { if (!app.readonly) drawer_add_file(null); });
	DOM.GET.ID("type_import").addEventListener("click", function() { if (!app.readonly) type_import(null); });
	document.querySelectorAll(".tab").forEach(
		function(tab)
		{
			tab.addEventListener(
				"click",
				function()
				{
					document.querySelectorAll(".tab").forEach(function(other) { DOM.CLASS[other === tab ? "ADD" : "REMOVE"](other, "active"); });
					DOM.GET.ID("tab_layers").hidden = tab.dataset.tab !== "layers";
					DOM.GET.ID("tab_library").hidden = tab.dataset.tab !== "library";
				}
			);
		}
	);
}

/* ***************************** TYPE EDITOR **************************** */

/*
** A TYPE'S PICTURE AND WHAT IT HOLDS, MADE OR CHANGED HERE: A SMALL DRAWING
** BOARD (SHAPES, PEN, PENCIL, TEXT, COLOURS) AND ITS NAME, FIELDS AND PORTS.
** IT IS SAVED INTO THE PROJECT (IT TRAVELS WITH THE FILE), AND CAN BE
** EXPORTED AS A .svg FOR THE TYPES FOLDER (BUILT INTO THE NEXT BUILD).
*/
const	TE_SHAPES = ["rect", "circle", "ellipse", "line", "path", "polyline", "polygon", "text"];
const	TE_FIELD_KINDS = ["text", "number", "date", "ip", "mac", "select", "secret", "person", "object", "textarea"];
const	TE_WIDTHS = [1, 1.5, 2, 2.5, 3, 4];
const	TE_ACCENT = "var(--qp_accent, #F5B731)";
const	TE_COLORS = ["#3B82F6", "#22C55E", "#EF4444", "#A855F7", "#14B8A6", "#F97316", "#8E93A0", "#FFFFFF", "#000000"];
const	TE_TOOLS = [
	["select", "move", "V"],
	["rect", "room", "R"],
	["ellipse", "te_ellipse", "O"],
	["line", "line", "L"],
	["pen", "te_pen", "P"],
	["pencil", "pencil", "B"],
	["text", "text", "T"]
];

/*
** OPENS THE EDITOR. base: A TYPE TO CHANGE (OR null FOR A NEW ONE);
** as_variant: A NEW TYPE MADE FROM base, AS ITS VARIANT. from: AN OBJECT IT
** IS MADE FROM ("ADD AS VARIANT"): ITS BRAND, MODEL, PHOTOS, FILES AND PORTS
** ARE FILLED IN, AND IT IS LINKED TO THE NEW VARIANT WHEN IT IS CREATED.
*/
function
	type_editor_open(base, as_variant, from)
{
	var		meta;
	var		picture;

	if (base && base.meta.variant_of && as_variant && app.types[base.meta.variant_of] && !from)
		base = app.types[base.meta.variant_of];

	if (base)
	{
		meta = JSON.parse(JSON.stringify(base.meta));
		picture = {view: base.view, inner: base.inner};
	}
	else
	{
		meta = {
			id: "",
			name: {en: "", tr: ""},
			category: "devices",
			placeable: true,
			size: [64, 64],
			dblclick: "window",
			fields: [
				{key: "brand", label: {en: "Brand", tr: "Marka"}, type: "text"},
				{key: "model", label: {en: "Model", tr: "Model"}, type: "text"},
				{key: "serial", label: {en: "Serial number", tr: "Seri numarası"}, type: "text"}
			],
			children: [],
			actions: [],
			ports: []
		};
		picture = {view: "0 0 64 64", inner: "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></g>"};
	}

	if (as_variant)
	{
		meta.variant_of = base.meta.id;
		meta.name = {en: local(base.meta.name) + " 2", tr: (base.meta.name.tr || local(base.meta.name)) + " 2"};
		meta.id = "";
	}

	if (as_variant && from)
		variant_meta_from(meta, base, from);

	/*
	** A NEW VARIANT OF A DEVICE (NOT A COMPUTER, A PERSON OR A GROUP) IS ONE
	** MODEL TOO: ITS BRAND AND MODEL LINK DEVICES TO IT, IT HAS ITS PHOTOS,
	** FILES AND SHARED VALUES (THE SAME MODEL CARD).
	*/
	if (as_variant && !from && !meta.group && VARIANT_SKIP.indexOf(meta.category) < 0)
	{
		const	brand = meta.fields.find(function(field) { return (field.key === "brand"); });

		meta.model = {brand: brand && brand.default ? String(brand.default) : "", model: ""};
		meta.shared = ["brand", "model"];
		meta.photos = [];
		meta.files = [];
		meta.from_type = base.meta.id;
		meta.fields.forEach(function(field) { if (field.key === "model") delete field.default; });
	}

	meta.ports = Array.isArray(meta.ports) ? meta.ports : [];
	app.te = {
		meta: meta,
		is_new: !base || as_variant,
		was_builtin: !!(base && base.builtin && !as_variant),
		view: picture.view,
		tool: "select",
		sel: null,
		drag: null,
		pen: null,
		undo: [],
		redo: [],
		from: from ? from.id : null,
		added: {}
	};
	te_build(picture);
}

/*
** A NEW VARIANT'S META FROM AN OBJECT: ITS NAME IS THE BRAND AND MODEL, ITS
** PORTS ARE THE OBJECT'S (WHAT WAS TAKEN AWAY ON IT LEFT OUT), ITS PHOTOS
** AND FILES ARE THE OBJECT'S.
*/
function
	variant_meta_from(meta, base, from)
{
	const	brand = String(from.fields.brand || "").trim();
	const	model = String(from.fields.model || "").trim();
	const	name = (brand + " " + model).trim() || object_label(from);
	const	ports = [];

	meta.variant_of = type_root(base.meta.id);
	meta.from_type = base.meta.id;
	meta.name = {en: name, tr: name};
	meta.model = {brand: brand, model: model};
	meta.photos = (from.photos || []).slice();
	meta.files = (from.files || []).slice();
	meta.placeable = true;

	/* WHAT DESCRIBES THE MODEL (FILLED IN ON IT) IS THE SAME ON EVERY ONE: ITS NUMBERS AND DATES ARE NOT */
	meta.shared = meta.fields
		.filter(function(field) { return (field_sharable(field) && (field.key === "brand" || field.key === "model" || String(from.fields[field.key] || "") !== "")); })
		.map(function(field) { return (field.key); });
	meta.fields.forEach(
		function(field)
		{
			if (meta.shared.indexOf(field.key) >= 0 && String(from.fields[field.key] || "") !== "")
				field.default = from.fields[field.key];
		}
	);
	delete meta.ports_off;

	/* ONE PORT ROW FOR EACH KIND IT HAS, COUNTED AGAIN: "USB-A x 3" */
	ports_of(from).forEach(
		function(port)
		{
			const	last = ports[ports.length - 1];

			if (last && last.id === port.def.id)
			{
				last.count++;
				return ;
			}

			const	def = JSON.parse(JSON.stringify(port.def));

			def.count = 1;
			ports.push(def);
		}
	);
	meta.ports = ports;
}

/* "ADD AS VARIANT" ON AN OBJECT ON THE MAP */
function
	variant_add(object)
{
	if (!object || !variant_can(object) || variant_linked(object))
		return ;

	type_editor_open(type_of(object.type), true, object);
}

/* THE EDITOR'S WINDOW: TOOLS ON THE LEFT, THE BOARD, THE TYPE ON THE RIGHT */
function
	te_build(picture)
{
	const	te = app.te;
	const	layer = el("div", "te_layer");
	const	frame = el("div", "te_window");
	const	head = el("div", "te_head");
	const	body = el("div", "te_body");
	const	tools = el("div", "te_tools");
	const	stage = el("div", "te_stage");
	const	side = el("div", "te_side");
	const	parts = te.view.split(/[\s,]+/).map(Number);

	head.appendChild(el("h2", null, te.is_new ? (te.meta.variant_of ? t(1233, local(type_of(te.meta.variant_of).meta.name)) : t(1234)) : t(1235, local(te.meta.name))));
	head.appendChild(el("div", "te_space"));
	head.appendChild(button("button", "image", t(1236), te_import_picture));
	head.appendChild(button("button", "down", t(513), te_export));
	head.appendChild(button("button", null, t(901), te_close));
	head.appendChild(button("button primary", "save", t(1237), te_save));
	TE_TOOLS.forEach(
		function(one)
		{
			const	node = button("icon_button te_tool" + (one[0] === te.tool ? " active" : ""), one[1], null, function() { te_tool(one[0]); });

			node.dataset.tool = one[0];
			node.title = t(1240 + TE_TOOLS.indexOf(one)) + " (" + one[2] + ")";
			tools.appendChild(node);
		}
	);
	tools.appendChild(el("div", "te_tools_gap"));
	tools.appendChild(button("icon_button", "undo", null, te_undo)).title = t(1247) + " (Ctrl Z)";
	tools.appendChild(button("icon_button", "redo", null, te_redo)).title = t(1248) + " (Ctrl Y)";

	te.svg = svg("svg", {class: "te_canvas", viewBox: te.view});
	te.grid = svg("g", {class: "te_grid"});
	te.content = svg("g", {class: "te_content"});
	te.overlay = svg("g", {class: "te_overlay"});

	/* THE GRID: A LINE EVERY 4, STRONGER EVERY 16 */
	for (var x = 0; x <= parts[2]; x += 4)
		te.grid.appendChild(svg("line", {x1: parts[0] + x, y1: parts[1], x2: parts[0] + x, y2: parts[1] + parts[3], class: x % 16 ? "" : "strong"}));

	for (var y = 0; y <= parts[3]; y += 4)
		te.grid.appendChild(svg("line", {x1: parts[0], y1: parts[1] + y, x2: parts[0] + parts[2], y2: parts[1] + y, class: y % 16 ? "" : "strong"}));

	te.content.innerHTML = picture.inner;
	te.svg.appendChild(te.grid);
	te.svg.appendChild(te.content);
	te.svg.appendChild(te.overlay);
	stage.appendChild(te.svg);
	te.preview = el("div", "te_preview");
	stage.appendChild(te.preview);
	te.side = side;
	body.appendChild(tools);
	body.appendChild(stage);
	body.appendChild(side);
	frame.appendChild(head);
	frame.appendChild(body);
	layer.appendChild(frame);
	document.body.appendChild(layer);
	te.layer = layer;
	te.svg.addEventListener("pointerdown", te_down);
	te.svg.addEventListener("pointermove", te_move);
	te.svg.addEventListener("pointerup", te_up);
	te.svg.addEventListener("dblclick", te_double_click);
	te_side_draw();
	te_preview_draw();
}

function
	te_close()
{
	if (!app.te)
		return ;

	app.te.layer.remove();
	app.te = null;
}

function
	te_tool(name)
{
	const	te = app.te;

	te_pen_finish();
	te.tool = name;
	te.layer.querySelectorAll(".te_tool").forEach(function(node) { node.classList.toggle("active", node.dataset.tool === name); });
	te.svg.dataset.tool = name;
	te.svg.style.cursor = name === "pencil" ? cursor_css("pencil", null, "crosshair") : (name === "text" ? "text" : "");
}

/* ****** POINTS AND BOXES ON THE BOARD ****** */

/* A MOUSE EVENT'S PLACE IN THE PICTURE'S OWN UNITS; ON THE GRID UNLESS ALT */
function
	te_point(event, free)
{
	const	at = new DOMPoint(event.clientX, event.clientY).matrixTransform(app.te.svg.getScreenCTM().inverse());

	if (free || event.altKey)
		return ({x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10});

	return ({x: Math.round(at.x * 2) / 2, y: Math.round(at.y * 2) / 2});
}

/* FROM A SHAPE'S OWN UNITS TO THE PICTURE'S */
function
	te_to_canvas(node)
{
	return (DOMMatrix.fromMatrix(app.te.svg.getScreenCTM()).inverse().multiply(DOMMatrix.fromMatrix(node.getScreenCTM())));
}

/* A SHAPE'S BOX IN THE PICTURE'S UNITS */
function
	te_box(node)
{
	const	box = node.getBBox();
	const	m = te_to_canvas(node);
	const	corners = [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]].map(
		function(one)
		{
			return (new DOMPoint(one[0], one[1]).matrixTransform(m));
		}
	);
	const	xs = corners.map(function(one) { return (one.x); });
	const	ys = corners.map(function(one) { return (one.y); });
	const	x = Math.min.apply(null, xs);
	const	y = Math.min.apply(null, ys);

	return ({x: x, y: y, w: Math.max.apply(null, xs) - x, h: Math.max.apply(null, ys) - y});
}

/* A SHAPE'S OWN transform AS A MATRIX */
function
	te_matrix(node)
{
	const	list = node.transform && node.transform.baseVal;
	const	one = list && list.numberOfItems ? list.consolidate() : null;

	return (one ? DOMMatrix.fromMatrix(one.matrix) : new DOMMatrix());
}

function
	te_matrix_text(m)
{
	return ("matrix(" + [m.a, m.b, m.c, m.d, m.e, m.f].map(function(v) { return (Math.round(v * 1000) / 1000); }).join(" ") + ")");
}

/*
** MOVES OR STRETCHES A SHAPE BY S (A MATRIX IN THE PICTURE'S UNITS), FROM
** WHERE IT WAS WHEN THE DRAG BEGAN (start: ITS MATRIX, parent: P).
*/
function
	te_apply(node, start, parent, s)
{
	const	next = parent.inverse().multiply(s).multiply(parent).multiply(start);

	node.setAttribute("transform", te_matrix_text(next));
}

/*
** A SHAPE THAT WAS ONLY MOVED OR STRETCHED (NO TURN) GETS ITS NEW PLACE
** WRITTEN INTO ITS OWN NUMBERS, NOT AS A transform: THE PICTURE STAYS CLEAN
** AND LINES KEEP THEIR WIDTH. A SHAPE INSIDE A MOVED GROUP KEEPS ITS transform.
*/
function
	te_bake(node)
{
	const	m = te_matrix(node);
	const	tag = node.tagName.toLowerCase();
	const	r = function(v) { return (Math.round(v * 100) / 100); };
	const	px = function(x) { return (r(m.a * x + m.e)); };
	const	py = function(y) { return (r(m.d * y + m.f)); };
	const	num = function(name) { return (parseFloat(node.getAttribute(name)) || 0); };

	if (Math.abs(m.b) > 1e-6 || Math.abs(m.c) > 1e-6 || m.isIdentity)
		return ;

	if (tag === "rect")
	{
		const	x1 = px(num("x"));
		const	x2 = px(num("x") + num("width"));
		const	y1 = py(num("y"));
		const	y2 = py(num("y") + num("height"));

		node.setAttribute("x", Math.min(x1, x2));
		node.setAttribute("y", Math.min(y1, y2));
		node.setAttribute("width", r(Math.abs(x2 - x1)));
		node.setAttribute("height", r(Math.abs(y2 - y1)));
	}
	else if (tag === "circle" && Math.abs(Math.abs(m.a) - Math.abs(m.d)) < 1e-3)
	{
		node.setAttribute("cx", px(num("cx")));
		node.setAttribute("cy", py(num("cy")));
		node.setAttribute("r", r(num("r") * Math.abs(m.a)));
	}
	else if (tag === "ellipse")
	{
		node.setAttribute("cx", px(num("cx")));
		node.setAttribute("cy", py(num("cy")));
		node.setAttribute("rx", r(num("rx") * Math.abs(m.a)));
		node.setAttribute("ry", r(num("ry") * Math.abs(m.d)));
	}
	else if (tag === "line")
	{
		node.setAttribute("x1", px(num("x1")));
		node.setAttribute("y1", py(num("y1")));
		node.setAttribute("x2", px(num("x2")));
		node.setAttribute("y2", py(num("y2")));
	}
	else if (tag === "polyline" || tag === "polygon")
	{
		const	list = (node.getAttribute("points") || "").trim().split(/[\s,]+/).map(Number);
		const	out = [];

		for (var i = 0; i + 1 < list.length; i += 2)
			out.push(px(list[i]) + "," + py(list[i + 1]));

		node.setAttribute("points", out.join(" "));
	}
	else if (tag === "path")
	{
		const	d = te_path_scale(node.getAttribute("d") || "", m);

		if (d === null)
			return ;

		node.setAttribute("d", d);
	}
	else if (tag === "text" && Math.abs(Math.abs(m.a) - Math.abs(m.d)) < 1e-3)
	{
		node.setAttribute("x", px(num("x")));
		node.setAttribute("y", py(num("y")));
		node.setAttribute("font-size", r((num("font-size") || 10) * Math.abs(m.d)));
	}
	else
		return ;

	node.removeAttribute("transform");
}

/*
** A PATH'S d, MOVED AND STRETCHED BY m (NO TURN): ABSOLUTE POINTS GO
** THROUGH m, RELATIVE ONES ONLY STRETCH; ARCS STRETCH THEIR RADII.
*/
function
	te_path_scale(d, m)
{
	const	tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g);
	const	sizes = {m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0};
	const	r = function(v) { return (Math.round(v * 100) / 100); };
	var		out = "";
	var		index = 0;
	var		command = "";

	if (!tokens)
		return (null);

	while (index < tokens.length)
	{
		if (/[a-zA-Z]/.test(tokens[index]))
		{
			command = tokens[index++];
			out += command;

			if (command.toLowerCase() === "z")
				continue ;
		}

		const	lower = command.toLowerCase();
		const	size = sizes[lower];
		const	rel = command !== command.toUpperCase();
		const	args = tokens.slice(index, index + size).map(Number);

		if (typeof(size) === "undefined" || args.length < size || args.some(isNaN))
			return (null);

		index += size;

		if (lower === "a")
		{
			const	sweep = m.a * m.d < 0 ? 1 - args[4] : args[4];

			args[0] = r(args[0] * Math.abs(m.a));
			args[1] = r(args[1] * Math.abs(m.d));
			args[4] = sweep;
			args[5] = r(rel ? args[5] * m.a : args[5] * m.a + m.e);
			args[6] = r(rel ? args[6] * m.d : args[6] * m.d + m.f);
		}
		else if (lower === "h")
			args[0] = r(rel ? args[0] * m.a : args[0] * m.a + m.e);
		else if (lower === "v")
			args[0] = r(rel ? args[0] * m.d : args[0] * m.d + m.f);
		else
		{
			for (var i = 0; i < size; i += 2)
			{
				args[i] = r(rel ? args[i] * m.a : args[i] * m.a + m.e);
				args[i + 1] = r(rel ? args[i + 1] * m.d : args[i + 1] * m.d + m.f);
			}
		}

		out += args.join(" ") + " ";

		/* AFTER A MOVE, MORE NUMBERS ARE LINES */
		if (lower === "m")
			command = rel ? "l" : "L";
	}

	return (out.trim());
}

/* ****** DRAWING AND PICKING ****** */

/* THE SHAPE A CLICK IS ON (THE DEEPEST ONE), OR null */
function
	te_shape_at(event)
{
	var		node = event.target;

	while (node && node !== app.te.content && node !== app.te.svg)
	{
		if (TE_SHAPES.indexOf(node.tagName.toLowerCase()) >= 0)
			return (node);

		node = node.parentNode;
	}

	return (null);
}

/* WHERE NEW SHAPES GO: THE PICTURE'S OWN GROUP (ITS LINE STYLE) WHEN IT HAS ONE */
function
	te_holder()
{
	const	first = app.te.content.firstElementChild;

	if (app.te.content.children.length === 1 && first && first.tagName.toLowerCase() === "g" && !first.getAttribute("transform"))
		return (first);

	return (app.te.content);
}

/* A NEW SHAPE WITH THE USUAL LOOK: AN OUTLINE IN THE THEME'S COLOUR */
function
	te_new_shape(tag, attrs)
{
	const	node = svg(tag, attrs);

	if (te_holder() === app.te.content && tag !== "text")
	{
		node.setAttribute("fill", "none");
		node.setAttribute("stroke", "currentColor");
		node.setAttribute("stroke-width", "2.5");
		node.setAttribute("stroke-linecap", "round");
		node.setAttribute("stroke-linejoin", "round");
	}

	te_holder().appendChild(node);
	return (node);
}

function
	te_down(event)
{
	const	te = app.te;
	const	at = te_point(event, false);
	const	handle = event.target.dataset ? event.target.dataset.handle : null;

	te.svg.setPointerCapture(event.pointerId);

	/* A CORNER OF THE SELECTED SHAPE: STRETCH IT */
	if (handle && te.sel)
	{
		te_keep();
		te.drag = {kind: "size", handle: handle, start: at, box: te_box(te.sel), matrix: te_matrix(te.sel), parent: te_to_canvas(te.sel).multiply(te_matrix(te.sel).inverse())};
		return ;
	}

	if (te.tool === "select")
	{
		const	shape = te_shape_at(event);

		te.sel = shape;
		te_side_draw();

		if (shape)
		{
			te_keep();
			te.drag = {kind: "move", start: at, matrix: te_matrix(shape), parent: te_to_canvas(shape).multiply(te_matrix(shape).inverse()), moved: false};
		}

		te_overlay_draw();
		return ;
	}

	if (te.tool === "pen")
	{
		te_pen_click(at, event);
		return ;
	}

	te_keep();

	if (te.tool === "rect")
		te.drag = {kind: "draw", start: at, node: te_new_shape("rect", {x: at.x, y: at.y, width: 0, height: 0, rx: 2})};
	else if (te.tool === "ellipse")
		te.drag = {kind: "draw", start: at, node: te_new_shape("ellipse", {cx: at.x, cy: at.y, rx: 0, ry: 0})};
	else if (te.tool === "line")
		te.drag = {kind: "draw", start: at, node: te_new_shape("line", {x1: at.x, y1: at.y, x2: at.x, y2: at.y})};
	else if (te.tool === "pencil")
	{
		const	free = te_point(event, true);

		te.drag = {kind: "pencil", points: [[free.x, free.y]], follow: {}, end: [free.x, free.y], node: te_new_shape("path", {d: "M" + free.x + " " + free.y})};
		pencil_follow(te.drag.follow, {x: event.clientX, y: event.clientY}, event.timeStamp);
	}
	else if (te.tool === "text")
	{
		te.undo.pop();
		te_text_add(at);
	}
}

function
	te_move(event)
{
	const	te = app.te;
	const	drag = te ? te.drag : null;

	if (!drag)
	{
		if (te && te.pen)
		{
			te.pen.now = te_point(event, false);
			te_overlay_draw();
		}

		return ;
	}

	const	at = te_point(event, false);

	if (drag.kind === "move")
	{
		var		dx = at.x - drag.start.x;
		var		dy = at.y - drag.start.y;

		if (event.shiftKey)
		{
			if (Math.abs(dx) > Math.abs(dy))
				dy = 0;
			else
				dx = 0;
		}

		drag.moved = drag.moved || dx !== 0 || dy !== 0;
		te_apply(te.sel, drag.matrix, drag.parent, new DOMMatrix().translate(dx, dy));
	}
	else if (drag.kind === "size")
	{
		const	b = drag.box;
		var		x1 = b.x;
		var		y1 = b.y;
		var		x2 = b.x + b.w;
		var		y2 = b.y + b.h;

		if (drag.handle.indexOf("w") >= 0)
			x1 = at.x;
		else
			x2 = at.x;

		if (drag.handle.indexOf("n") >= 0)
			y1 = at.y;
		else
			y2 = at.y;

		/* SHIFT KEEPS ITS SHAPE (THE SAME RATIO) */
		if (event.shiftKey && b.w > 0 && b.h > 0)
		{
			const	scale = Math.max(Math.abs(x2 - x1) / b.w, Math.abs(y2 - y1) / b.h);

			if (drag.handle.indexOf("w") >= 0)
				x1 = x2 - b.w * scale;
			else
				x2 = x1 + b.w * scale;

			if (drag.handle.indexOf("n") >= 0)
				y1 = y2 - b.h * scale;
			else
				y2 = y1 + b.h * scale;
		}

		const	sx = b.w > 0.01 ? (x2 - x1) / b.w : 1;
		const	sy = b.h > 0.01 ? (y2 - y1) / b.h : 1;
		const	s = new DOMMatrix().translate(x1, y1).scale(sx || 0.01, sy || 0.01).translate(-b.x, -b.y);

		te_apply(te.sel, drag.matrix, drag.parent, s);
	}
	else if (drag.kind === "draw")
	{
		const	node = drag.node;
		var		w = at.x - drag.start.x;
		var		h = at.y - drag.start.y;
		const	tag = node.tagName.toLowerCase();

		/* SHIFT: A SQUARE, A CIRCLE, A LINE IN 8 DIRECTIONS */
		if (event.shiftKey && tag !== "line")
		{
			const	side = Math.max(Math.abs(w), Math.abs(h));

			w = w < 0 ? -side : side;
			h = h < 0 ? -side : side;
		}

		if (tag === "rect")
		{
			node.setAttribute("x", Math.min(drag.start.x, drag.start.x + w));
			node.setAttribute("y", Math.min(drag.start.y, drag.start.y + h));
			node.setAttribute("width", Math.abs(w));
			node.setAttribute("height", Math.abs(h));
		}
		else if (tag === "ellipse")
		{
			node.setAttribute("cx", drag.start.x + w / 2);
			node.setAttribute("cy", drag.start.y + h / 2);
			node.setAttribute("rx", Math.abs(w / 2));
			node.setAttribute("ry", Math.abs(h / 2));
		}
		else
		{
			const	end = event.shiftKey ? angle_lock(drag.start, at) : at;

			node.setAttribute("x2", end.x);
			node.setAttribute("y2", end.y);
		}
	}
	else if (drag.kind === "pencil")
	{
		/* THE SAME PEN ON A STRING AS ON THE MAP */
		const	pen = pencil_follow(drag.follow, {x: event.clientX, y: event.clientY}, event.timeStamp);
		const	at_pen = te_point({clientX: pen.x, clientY: pen.y, altKey: true}, true);
		const	last = drag.points[drag.points.length - 1];

		drag.end = [te_point(event, true).x, te_point(event, true).y];

		if (Math.hypot(at_pen.x - last[0], at_pen.y - last[1]) < 0.25)
			return ;

		drag.points.push([at_pen.x, at_pen.y]);
		drag.node.setAttribute("d", draw_path(drag.points));
	}

	te_overlay_draw();
}

function
	te_up(event)
{
	const	te = app.te;
	const	drag = te ? te.drag : null;

	if (!drag)
		return ;

	te.drag = null;

	if (drag.kind === "pencil")
		drag.node.setAttribute("d", draw_path(pencil_finish(drag.points, drag.end, 0.15)));

	if (drag.kind === "draw" || drag.kind === "pencil")
	{
		const	box = drag.node.getBBox();

		/* A CLICK, NOT A DRAG: NOTHING IS DRAWN */
		if (box.width < 0.5 && box.height < 0.5)
		{
			drag.node.remove();
			te.undo.pop();
			te_overlay_draw();
			return ;
		}

		te.sel = drag.node;
		te_tool("select");
	}
	else if (drag.kind === "move" && !drag.moved)
		te.undo.pop();
	else if (te.sel)
		te_bake(te.sel);

	te_side_draw();
	te_overlay_draw();
	te_preview_draw();
}

/* A DOUBLE CLICK: THE PEN ENDS ITS LINE; ON A TEXT, ITS WORDS CHANGE */
async function
	te_double_click(event)
{
	const	te = app.te;

	if (te.pen)
	{
		te_pen_finish();
		return ;
	}

	const	shape = te_shape_at(event);

	if (shape && shape.tagName.toLowerCase() === "text")
	{
		const	text = await ask_text(t(1246), t(1246), shape.textContent, false);

		if (text === null || !app.te)
			return ;

		te_keep();
		shape.textContent = text;
		te_overlay_draw();
		te_preview_draw();
	}
}

async function
	te_text_add(at)
{
	const	text = await ask_text(t(1246), t(1246), "", false);

	if (!text || !app.te)
		return ;

	te_keep();

	const	node = svg("text", {x: at.x, y: at.y, "font-size": 10, "font-weight": 700, "font-family": "Segoe UI, Arial, sans-serif", fill: "currentColor", stroke: "none"});

	node.textContent = text;
	te_holder().appendChild(node);
	te.sel = node;
	te_tool("select");
	te_side_draw();
	te_overlay_draw();
	te_preview_draw();
}

/* THE PEN: EACH CLICK A CORNER (SHIFT: 8 DIRECTIONS); ON THE FIRST ONE IT CLOSES */
function
	te_pen_click(at, event)
{
	const	te = app.te;

	if (!te.pen)
	{
		te_keep();
		te.pen = {points: [at], now: at, node: te_new_shape("path", {d: "M" + at.x + " " + at.y})};
		return ;
	}

	const	last = te.pen.points[te.pen.points.length - 1];
	const	first = te.pen.points[0];
	const	point = event.shiftKey ? angle_lock(last, at) : at;

	if (te.pen.points.length > 2 && Math.hypot(point.x - first.x, point.y - first.y) < 1.2)
	{
		te.pen.closed = true;
		te_pen_finish();
		return ;
	}

	te.pen.points.push(point);
	te.pen.node.setAttribute("d", "M" + te.pen.points.map(function(one) { return (one.x + " " + one.y); }).join("L"));
	te_overlay_draw();
}

function
	te_pen_finish()
{
	const	te = app.te;
	const	pen = te ? te.pen : null;

	if (!pen)
		return ;

	te.pen = null;

	if (pen.points.length < 2)
	{
		pen.node.remove();
		te.undo.pop();
	}
	else
	{
		pen.node.setAttribute("d", "M" + pen.points.map(function(one) { return (one.x + " " + one.y); }).join("L") + (pen.closed ? "Z" : ""));
		te.sel = pen.node;
	}

	te_side_draw();
	te_overlay_draw();
	te_preview_draw();
}

/* THE SELECTED SHAPE'S BOX AND CORNERS, AND THE PEN'S NEXT LINE */
function
	te_overlay_draw()
{
	const	te = app.te;
	const	zoom = te.svg.getScreenCTM() ? te.svg.getScreenCTM().a : 8;
	const	size = 9 / zoom;

	te.overlay.innerHTML = "";

	if (te.pen)
	{
		const	last = te.pen.points[te.pen.points.length - 1];

		te.overlay.appendChild(svg("line", {class: "te_pen_next", x1: last.x, y1: last.y, x2: te.pen.now.x, y2: te.pen.now.y, "stroke-width": 1.5 / zoom}));
	}

	if (!te.sel || !te.sel.isConnected)
	{
		te.sel = null;
		return ;
	}

	const	b = te_box(te.sel);

	te.overlay.appendChild(svg("rect", {class: "te_sel", x: b.x, y: b.y, width: b.w, height: b.h, "stroke-width": 1.5 / zoom}));
	[["nw", b.x, b.y], ["ne", b.x + b.w, b.y], ["sw", b.x, b.y + b.h], ["se", b.x + b.w, b.y + b.h]].forEach(
		function(one)
		{
			const	node = svg("rect", {class: "te_handle", x: one[1] - size / 2, y: one[2] - size / 2, width: size, height: size, "stroke-width": 1.2 / zoom});

			node.dataset.handle = one[0];
			te.overlay.appendChild(node);
		}
	);
}

/* THE PICTURE AS IT WILL BE: ON THE MAP'S SIZE, AND SMALL */
function
	te_preview_draw()
{
	const	te = app.te;
	const	inner = te.content.innerHTML;

	te.preview.innerHTML = "";
	[64, 32].forEach(
		function(px)
		{
			te.preview.insertAdjacentHTML("beforeend", "<svg viewBox=\"" + te.view + "\" width=\"" + px + "\" height=\"" + px + "\">" + inner + "</svg>");
		}
	);
}

/* ****** UNDO ****** */

function
	te_snapshot()
{
	return ({inner: app.te.content.innerHTML, meta: JSON.stringify(app.te.meta)});
}

/* KEEPS HOW IT IS NOW, BEFORE A CHANGE */
function
	te_keep()
{
	const	te = app.te;

	te.undo.push(te_snapshot());

	if (te.undo.length > 100)
		te.undo.shift();

	te.redo = [];
}

function
	te_restore(state)
{
	const	te = app.te;

	te.content.innerHTML = state.inner;
	te.meta = JSON.parse(state.meta);
	te.sel = null;
	te_side_draw();
	te_overlay_draw();
	te_preview_draw();
}

function
	te_undo()
{
	const	te = app.te;

	if (!te.undo.length)
		return ;

	te.redo.push(te_snapshot());
	te_restore(te.undo.pop());
}

function
	te_redo()
{
	const	te = app.te;

	if (!te.redo.length)
		return ;

	te.undo.push(te_snapshot());
	te_restore(te.redo.pop());
}

/* THE EDITOR'S KEYS (THE MAP'S DO NOTHING WHILE IT IS OPEN) */
function
	te_key(event)
{
	const	te = app.te;
	const	ctrl = event.ctrlKey || event.metaKey;
	const	key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

	if (modal_is_open())
	{
		if (key === "Escape")
			modal_close();

		return ;
	}

	if (typing(event))
		return ;

	if (ctrl && key === "z")
	{
		event.preventDefault();

		if (event.shiftKey)
			te_redo();
		else
			te_undo();

		return ;
	}

	if (ctrl && key === "y")
	{
		event.preventDefault();
		te_redo();
		return ;
	}

	if (ctrl && key === "s")
	{
		event.preventDefault();
		te_save();
		return ;
	}

	if (ctrl && key === "d" && te.sel)
	{
		event.preventDefault();
		te_keep();

		const	copy = te.sel.cloneNode(true);

		te.sel.parentNode.insertBefore(copy, te.sel.nextSibling);
		te.sel = copy;
		te_apply(copy, te_matrix(copy), te_to_canvas(copy).multiply(te_matrix(copy).inverse()), new DOMMatrix().translate(2, 2));
		te_bake(copy);
		te_overlay_draw();
		te_preview_draw();
		return ;
	}

	if (key === "Escape")
	{
		if (te.pen)
			te_pen_finish();
		else if (te.sel)
		{
			te.sel = null;
			te_side_draw();
			te_overlay_draw();
		}
		else
			te_close();

		return ;
	}

	if (key === "Enter" && te.pen)
	{
		te_pen_finish();
		return ;
	}

	if ((key === "Delete" || key === "Backspace") && te.sel)
	{
		te_keep();
		te.sel.remove();
		te.sel = null;
		te_side_draw();
		te_overlay_draw();
		te_preview_draw();
		return ;
	}

	/* ARROWS NUDGE THE SELECTED SHAPE (SHIFT: 4) */
	if (te.sel && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].indexOf(key) >= 0)
	{
		const	step = event.shiftKey ? 4 : 0.5;
		const	dx = key === "ArrowLeft" ? -step : (key === "ArrowRight" ? step : 0);
		const	dy = key === "ArrowUp" ? -step : (key === "ArrowDown" ? step : 0);

		event.preventDefault();
		te_keep();
		te_apply(te.sel, te_matrix(te.sel), te_to_canvas(te.sel).multiply(te_matrix(te.sel).inverse()), new DOMMatrix().translate(dx, dy));
		te_bake(te.sel);
		te_overlay_draw();
		te_preview_draw();
		return ;
	}

	if (ctrl || event.altKey)
		return ;

	TE_TOOLS.forEach(
		function(one)
		{
			if (one[2].toLowerCase() === key)
				te_tool(one[0]);
		}
	);
}

/* ****** THE RIGHT SIDE: THE SHAPE, THEN THE TYPE ****** */

/* A COLOUR CHOICE: NONE, THE THEME'S, THE ACCENT, OR A COLOUR */
function
	te_colour_row(current, on_pick, with_none)
{
	const	row = el("div", "swatches");
	const	choices = (with_none ? ["none"] : []).concat(["currentColor", TE_ACCENT], TE_COLORS);

	choices.forEach(
		function(value)
		{
			const	one = el("button", "swatch te_swatch" + (current === value ? " active" : ""));

			one.type = "button";
			one.title = value === "none" ? t(1250) : (value === "currentColor" ? t(1251) : (value === TE_ACCENT ? t(1252) : value));

			if (value === "none")
				one.classList.add("none");
			else if (value === "currentColor")
				one.style.background = "var(--icon)";
			else
				one.style.background = value;

			one.addEventListener("click", function() { on_pick(value); });
			row.appendChild(one);
		}
	);
	return (row);
}

/* WHAT A SHAPE'S fill OR stroke IS SET TO ITSELF (NOT INHERITED), OR "" */
function
	te_paint(node, name)
{
	return (node.style.getPropertyValue(name) || node.getAttribute(name) || "");
}

function
	te_paint_set(node, name, value)
{
	node.style.removeProperty(name);

	if (value === TE_ACCENT)
		node.style.setProperty(name, value);
	else
		node.setAttribute(name, value);
}

function
	te_side_draw()
{
	const	te = app.te;

	te.side.innerHTML = "";

	if (te.sel)
		te.side.appendChild(te_shape_card(te.sel));

	te.side.appendChild(te_type_card());

	if (te.meta.model)
		te.side.appendChild(te_model_card());

	te.side.appendChild(te_fields_card());
	te.side.appendChild(te_ports_card());
}

/* THE SELECTED SHAPE: ITS FILL, LINE, WIDTH, SEE-THROUGH, CORNERS, ORDER */
function
	te_shape_card(node)
{
	const	te = app.te;
	const	box = card(t(1253));
	const	grid = el("div", "fields");
	const	widths = el("div", "swatches");
	const	opacity = el("input", "input");
	const	order = el("div", "row");
	const	redraw = function() { te_side_draw(); te_overlay_draw(); te_preview_draw(); };

	grid.appendChild(el("label", null, t(1254)));
	grid.appendChild(te_colour_row(te_paint(node, "fill"), function(value) { te_keep(); te_paint_set(node, "fill", value); redraw(); }, true));
	grid.appendChild(el("label", null, t(1255)));
	grid.appendChild(te_colour_row(te_paint(node, "stroke"), function(value) { te_keep(); te_paint_set(node, "stroke", value); redraw(); }, true));
	TE_WIDTHS.forEach(
		function(width)
		{
			const	one = el("button", "swatch width" + (Number(node.getAttribute("stroke-width")) === width ? " active" : ""));

			one.type = "button";
			one.title = String(width);
			one.style.setProperty("--w", Math.max(1.5, width) + "px");
			one.addEventListener("click", function() { te_keep(); node.setAttribute("stroke-width", width); redraw(); });
			widths.appendChild(one);
		}
	);
	grid.appendChild(el("label", null, t(1256)));
	grid.appendChild(widths);
	opacity.type = "range";
	opacity.min = 0.1;
	opacity.max = 1;
	opacity.step = 0.05;
	opacity.value = node.getAttribute("opacity") || 1;
	opacity.addEventListener("pointerdown", te_keep);
	opacity.addEventListener("input", function() { node.setAttribute("opacity", opacity.value); te_preview_draw(); });
	grid.appendChild(el("label", null, t(1257)));
	grid.appendChild(opacity);

	if (node.tagName.toLowerCase() === "rect")
	{
		const	corner = el("input", "input");

		corner.type = "number";
		corner.min = 0;
		corner.step = 0.5;
		corner.value = node.getAttribute("rx") || 0;
		corner.addEventListener("change", function() { te_keep(); node.setAttribute("rx", Math.max(0, Number(corner.value) || 0)); redraw(); });
		grid.appendChild(el("label", null, t(1258)));
		grid.appendChild(corner);
	}

	box.appendChild(grid);
	order.appendChild(button("button", "up", t(1259), function() { te_keep(); if (node.nextElementSibling) node.parentNode.insertBefore(node.nextElementSibling, node); redraw(); }));
	order.appendChild(button("button", "down", t(1260), function() { te_keep(); if (node.previousElementSibling) node.parentNode.insertBefore(node, node.previousElementSibling); redraw(); }));
	order.appendChild(button("icon_button", "trash", null, function() { te_keep(); node.remove(); te.sel = null; redraw(); }));
	box.appendChild(order);
	return (box);
}

/* THE TYPE: ITS NAMES, ID, CATEGORY, WHAT IT IS A VARIANT OF, ITS SIZE */
function
	te_type_card()
{
	const	te = app.te;
	const	meta = te.meta;
	const	box = card(t(1261));
	const	grid = el("div", "fields");
	const	name_en = el("input", "input");
	const	name_tr = el("input", "input");
	const	id = el("input", "input");
	const	category = el("select", "input");
	const	variant = el("select", "input");
	const	none = el("option", null, "—");
	const	size_row = el("div", "row");
	const	width = el("input", "input");
	const	height = el("input", "input");

	name_en.value = meta.name.en || "";
	name_tr.value = meta.name.tr || "";
	name_en.addEventListener("change", function() { te_keep(); meta.name.en = name_en.value.trim(); });
	name_tr.addEventListener("change", function() { te_keep(); meta.name.tr = name_tr.value.trim(); });
	grid.appendChild(el("label", null, t(1262)));
	grid.appendChild(name_en);
	grid.appendChild(el("label", null, t(1263)));
	grid.appendChild(name_tr);

	/* ITS ID ONLY WHILE IT IS NEW (OBJECTS POINT TO IT) */
	id.value = meta.id;
	id.placeholder = t(1264);
	id.disabled = !te.is_new;
	id.addEventListener("change", function() { meta.id = id.value.toLowerCase().replace(/[^a-z0-9_]+/g, "_").slice(0, 40); id.value = meta.id; });
	grid.appendChild(el("label", null, "ID"));
	grid.appendChild(id);
	CATEGORIES.forEach(
		function(name)
		{
			const	option = el("option", null, category_name(name));

			option.value = name;
			category.appendChild(option);
		}
	);
	category.value = meta.category;
	category.addEventListener("change", function() { te_keep(); meta.category = category.value; });
	grid.appendChild(el("label", null, t(1265)));
	grid.appendChild(category);
	none.value = "";
	variant.appendChild(none);
	app.type_list
		.filter(function(type) { return (!type.meta.variant_of && type.meta.id !== meta.id && type.meta.placeable !== false); })
		.sort(function(a, b) { return (local(a.meta.name).localeCompare(local(b.meta.name))); })
		.forEach(
			function(type)
			{
				const	option = el("option", null, local(type.meta.name));

				option.value = type.meta.id;
				variant.appendChild(option);
			}
		);
	variant.value = meta.variant_of || "";
	variant.addEventListener("change", function() { te_keep(); meta.variant_of = variant.value || undefined; });
	grid.appendChild(el("label", null, t(1266)));
	grid.appendChild(variant);
	[width, height].forEach(
		function(node, index)
		{
			node.type = "number";
			node.min = 16;
			node.max = 512;
			node.value = meta.size[index];
			node.addEventListener("change", function() { te_keep(); meta.size[index] = clamp(Number(node.value) || 64, 16, 512); });
			size_row.appendChild(node);
		}
	);
	grid.appendChild(el("label", null, t(1267)));
	grid.appendChild(size_row);
	box.appendChild(grid);

	if (te.was_builtin)
		box.appendChild(el("p", "muted small", t(1268)));

	return (box);
}

/* THE SAME MODEL CARD AGAIN, IN ITS PLACE (THE REST OF THE SIDE, AND WHAT IS BEING TYPED, STAY) */
function
	te_model_refresh()
{
	const	old = app.te && app.te.side ? app.te.side.querySelector(".te_model") : null;

	if (old)
		old.replaceWith(te_model_card());
}

/* A DEVICE'S VARIANT: THE BRAND AND MODEL THAT LINK OBJECTS TO IT, WHAT THEY SHARE */
function
	te_model_card()
{
	const	meta = app.te.meta;
	const	box = card(t(1341), "plain te_model");
	const	grid = el("div", "fields");

	["brand", "model"].forEach(
		function(key, index)
		{
			const	input = el("input", "input");

			input.value = meta.model[key] || "";
			input.addEventListener("change", function() { te_keep(); meta.model[key] = input.value.trim(); });
			grid.appendChild(el("label", null, t(1342 + index)));
			grid.appendChild(input);
		}
	);
	box.appendChild(grid);
	box.appendChild(el("p", "muted small", t(1344, (meta.photos || []).length, (meta.files || []).length)));

	/* THE SAME ON EVERY ONE: A SWITCH FOR EACH FIELD THAT MAY BE */
	const	list = el("div", "shared_list");

	meta.shared = Array.isArray(meta.shared) ? meta.shared : ["brand", "model"];
	list.appendChild(el("b", "small", t(1358)));
	meta.fields.filter(function(field) { return (field_sharable(field) && local(field.label)); }).forEach(
		function(field)
		{
			const	line = el("div", "shared_row");
			const	row = el("label", "shared_pick");
			const	model_key = field.key === "brand" || field.key === "model";

			field.key = field.key || te_field_key(local(field.label));
			const	tick = el("input");

			tick.type = "checkbox";
			tick.checked = meta.shared.indexOf(field.key) >= 0;
			tick.disabled = field.key === "brand" || field.key === "model";
			tick.addEventListener(
				"change",
				function()
				{
					te_keep();
					meta.shared = meta.shared.filter(function(key) { return (key !== field.key); });

					if (tick.checked)
						meta.shared.push(field.key);

					te_model_refresh();
				}
			);
			row.appendChild(tick);
			row.appendChild(el("span", null, local(field.label) || field.key));
			line.appendChild(row);

			/* SHARED: ITS VALUE FOR THE MODEL, HERE (BRAND AND MODEL ARE ABOVE) */
			if (tick.checked && !model_key)
				line.appendChild(te_shared_value(field));

			list.appendChild(line);
		}
	);
	box.appendChild(list);
	box.appendChild(te_model_files(meta));
	return (box);
}

/* A FILE KEPT IN THE PROJECT ({id, name, size}) AS ONE OF THE MODEL'S PHOTOS OR FILES (key) */
function
	te_model_add(file, key)
{
	const	te = app.te;

	if (!te || !te.meta.model)
		return ;

	te_keep();
	te.added[file.id] = file;
	te.meta[key] = (te.meta[key] || []).concat([file.id]);
	te_model_refresh();
}

/* THE MODEL'S PHOTOS AND FILES (DRIVERS, MANUALS): EVERY LINKED DEVICE SHOWS THEM */
function
	te_model_files(meta)
{
	const	te = app.te;
	const	part = el("div", "te_model_files");
	const	list = el("div", "stack");

	function
		file_of(file_id)
	{
		return (te.added[file_id] || app.doc.files[file_id] || {name: "?", size: 0});
	}

	meta.photos = Array.isArray(meta.photos) ? meta.photos : [];
	meta.files = Array.isArray(meta.files) ? meta.files : [];

	/* PICTURES AND FILES DROPPED FROM EXPLORER, OR A PICTURE PASTED, COME HERE (files_dropped, photo_paste) */
	part.dataset.drop = "te_model";
	part.appendChild(el("b", "small", t(1160)));
	part.appendChild(
		photo_strip(
			meta.photos,
			async function()
			{
				const	file = await picture_store_pick();

				if (file && app.te === te)
				{
					te_keep();
					te.added[file.id] = file;
					meta.photos.push(file.id);
					te_model_refresh();
				}
			},
			function(file_id)
			{
				photo_view(file_id, function() { te_keep(); meta.photos = meta.photos.filter(function(one) { return (one !== file_id); }); te_model_refresh(); });
			}
		)
	);
	part.appendChild(el("b", "small", t(833)));
	meta.files.forEach(
		function(file_id)
		{
			const	row = el("div", "file_row");

			row.innerHTML = icon("file");
			row.appendChild(el("span", null, file_of(file_id).name));
			row.appendChild(el("small", null, size_text(file_of(file_id).size)));
			row.appendChild(button("icon_button small", "trash", null, function() { te_keep(); meta.files = meta.files.filter(function(one) { return (one !== file_id); }); te_model_refresh(); }));
			list.appendChild(row);
		}
	);
	list.appendChild(
		button("button wide", "plus", t(834), async function()
		{
			const	path = await window.qp.browse("open", t(834));

			if (!path)
				return ;

			const	answer = await call("file.add", {path: path});

			if (!answer.ok)
			{
				toast_answer(answer);
				return ;
			}

			if (app.te !== te)
				return ;

			te_keep();
			te.added[answer.data.id] = {id: answer.data.id, name: answer.data.name, size: answer.data.size, added: now_text()};
			meta.files.push(answer.data.id);
			te_model_refresh();
		})
	);
	part.appendChild(list);
	return (part);
}

/*
** A SHARED FIELD'S VALUE FOR THE WHOLE MODEL (ITS DEFAULT): EVERY DEVICE
** LINKED TO THE VARIANT GETS IT WHEN IT IS SAVED. A CHOICE IS A LIST.
*/
function
	te_shared_value(field)
{
	var		input;

	if (field.type === "select" && Array.isArray(field.options))
	{
		const	none = el("option", null, "—");

		input = el("select", "input");
		none.value = "";
		input.appendChild(none);
		field.options.forEach(
			function(one)
			{
				const	option = el("option", null, one);

				option.value = one;
				input.appendChild(option);
			}
		);
	}
	else
	{
		input = el("input", "input");
		input.type = field.type === "number" ? "number" : "text";
		input.placeholder = local(field.label);
	}

	input.value = typeof(field.default) === "undefined" ? "" : String(field.default);
	input.addEventListener(
		"change",
		function()
		{
			te_keep();

			if (input.value.trim() === "")
				delete field.default;
			else
				field.default = field.type === "number" ? Number(input.value) : input.value.trim();
		}
	);
	return (input);
}

/* WHAT ITS OBJECTS HOLD: A ROW EACH (NAME, KIND, CHOICES, ENDS ON A DATE) */
function
	te_fields_card()
{
	const	te = app.te;
	const	meta = te.meta;
	const	box = card(t(841));
	const	list = el("div", "stack");

	meta.fields.forEach(
		function(field, index)
		{
			const	row = el("div", "te_row");
			const	label = el("input", "input");
			const	kind = el("select", "input");

			label.value = local(field.label);
			label.addEventListener(
				"change",
				function()
				{
					te_keep();
					field.label = {en: label.value.trim(), tr: label.value.trim()};

					if (!field.key)
						field.key = te_field_key(label.value);

					/* A NEW OR RENAMED FIELD: THE "SAME ON EVERY ONE" LIST HAS IT AT ONCE */
					te_model_refresh();
				}
			);
			TE_FIELD_KINDS.forEach(
				function(name)
				{
					const	option = el("option", null, t(1270 + TE_FIELD_KINDS.indexOf(name)));

					option.value = name;
					kind.appendChild(option);
				}
			);
			kind.value = field.type || "text";
			kind.addEventListener("change", function() { te_keep(); field.type = kind.value; te_side_draw(); });
			row.appendChild(label);
			row.appendChild(kind);
			row.appendChild(button("icon_button small", "up", null, function() { if (index) { te_keep(); meta.fields.splice(index - 1, 0, meta.fields.splice(index, 1)[0]); te_side_draw(); } }));
			row.appendChild(button("icon_button small", "trash", null, function() { te_keep(); meta.fields.splice(index, 1); te_side_draw(); }));
			list.appendChild(row);

			/* A LIST OF CHOICES, COMMAS BETWEEN */
			if (field.type === "select")
			{
				const	options = el("input", "input te_sub");

				options.value = (field.options || []).join(", ");
				options.placeholder = t(1269);
				options.addEventListener("change", function() { te_keep(); field.options = options.value.split(",").map(function(one) { return (one.trim()); }).filter(Boolean); });
				list.appendChild(options);
			}

			/* A DATE CAN BE AN END (WARRANTY, LICENSE): IT IS WARNED ABOUT */
			if (field.type === "date")
			{
				const	line = el("label", "te_sub te_check");
				const	check = el("input");

				check.type = "checkbox";
				check.checked = !!field.expiry;
				check.addEventListener("change", function() { te_keep(); field.expiry = check.checked || undefined; });
				line.appendChild(check);
				line.appendChild(el("span", null, t(1280)));
				list.appendChild(line);
			}
		}
	);
	box.appendChild(list);
	box.appendChild(el("div", "row end")).appendChild(button("button", "plus", t(1281), function() { te_keep(); meta.fields.push({key: "", label: {en: "", tr: ""}, type: "text"}); te_side_draw(); }));
	return (box);
}

/* A FIELD'S KEY FROM ITS NAME, NOT USED YET IN THIS TYPE */
function
	te_field_key(text)
{
	const	base = text.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32) || "field";
	var		key = base;
	var		count = 2;

	while (app.te.meta.fields.some(function(field) { return (field.key === key); }))
		key = base + "_" + count++;

	return (key);
}

/* ITS PORTS: THE PLUG, WHICH WAY, HOW MANY, A NAME */
function
	te_ports_card()
{
	const	te = app.te;
	const	meta = te.meta;
	const	box = card(t(1208));
	const	list = el("div", "stack");

	meta.ports.forEach(
		function(port, index)
		{
			const	row = el("div", "te_row te_port");
			const	dir = el("select", "input");
			const	count = el("input", "input");
			const	label = el("input", "input");

			row.appendChild(connector_button(port.connector, function(id) { te_keep(); port.connector = id; te_side_draw(); }, false));
			[["in", 1210], ["out", 1211], ["both", 1212]].forEach(
				function(pair)
				{
					const	option = el("option", null, t(pair[1]));

					option.value = pair[0];
					dir.appendChild(option);
				}
			);
			dir.value = port.dir || "both";
			dir.addEventListener("change", function() { te_keep(); port.dir = dir.value; });
			count.type = "number";
			count.min = 1;
			count.max = 64;
			count.value = port.count || 1;
			count.title = t(1215);
			count.addEventListener("change", function() { te_keep(); port.count = clamp(Number(count.value) || 1, 1, 64); });
			label.value = port.label ? local(port.label) : "";
			label.placeholder = t(1224);
			label.addEventListener("change", function() { te_keep(); port.label = label.value.trim() ? {en: label.value.trim(), tr: label.value.trim()} : undefined; });
			row.appendChild(dir);
			row.appendChild(count);
			row.appendChild(label);
			row.appendChild(button("icon_button small", "trash", null, function() { te_keep(); meta.ports.splice(index, 1); te_side_draw(); }));
			list.appendChild(row);
		}
	);
	box.appendChild(list);
	box.appendChild(el("div", "row end")).appendChild(
		button(
			"button",
			"plus",
			t(1213),
			function()
			{
				te_keep();
				meta.ports.push({id: "port_" + uid().slice(0, 6), connector: "usb_a", dir: "both", count: 1});
				te_side_draw();
			}
		)
	);
	return (box);
}

/* ****** SAVING ****** */

/* THE TYPE FILE'S TEXT FROM WHAT IS IN THE EDITOR, OR null (AFTER SAYING WHY) */
function
	te_text()
{
	const	te = app.te;
	const	meta = JSON.parse(JSON.stringify(te.meta));

	te_pen_finish();
	meta.name.en = meta.name.en || meta.name.tr;
	meta.name.tr = meta.name.tr || meta.name.en;

	if (!meta.name.en)
	{
		toast(t(1282), "error");
		return (null);
	}

	if (te.is_new && !meta.id)
		meta.id = type_id_from(meta.name.en);

	if (!/^[a-z0-9_]{1,40}$/.test(meta.id) || (te.is_new && app.types[meta.id]))
	{
		toast(t(1283), "error");
		return (null);
	}

	meta.fields = meta.fields.filter(function(field) { return (local(field.label)); });
	meta.fields.forEach(function(field) { field.key = field.key || te_field_key(local(field.label)); });

	if (!meta.ports.length)
		delete meta.ports;

	if (!meta.variant_of)
		delete meta.variant_of;

	if (meta.model && Array.isArray(meta.shared))
		meta.shared = meta.shared.filter(function(key) { return (meta.fields.some(function(field) { return (field.key === key); })); });

	/* A DEVICE'S VARIANT: ITS BRAND AND MODEL ARE WHAT A NEW ONE FROM THE LIBRARY HAS */
	if (meta.model)
		meta.fields.forEach(
			function(field)
			{
				if (field.key === "brand" || field.key === "model")
					field.default = meta.model[field.key] || undefined;
			}
		);

	te.meta.id = meta.id;
	return (type_text(meta, {view: te.view, inner: te.content.innerHTML}));
}

/* INTO THE PROJECT: IT TRAVELS WITH THE FILE, AND REPLACES A BUILT-IN OF THE SAME ID */
function
	te_save()
{
	const	text = te_text();

	if (!text)
		return ;

	const	type = type_parse(text);

	if (!type)
	{
		toast(t(514), "error");
		return ;
	}

	const	from = app.te.from ? object_of(app.te.from) : null;
	const	added = app.te.added || {};
	var		linked = 0;

	change(
		function()
		{
			Object.keys(added).forEach(function(file_id) { app.doc.files[file_id] = added[file_id]; });
			app.doc.types[type.meta.id] = text;
			types_load();

			if (app.types[type.meta.id].meta.model)
				variant_objects(type.meta.id).forEach(function(one) { variant_fields_push(app.types[type.meta.id], one); });

			if (from && !variant_linked(from))
			{
				variant_link_new(from, app.types[type.meta.id]);
				linked = variant_auto();
			}
		}
	);
	te_close();
	library_draw();
	types_draw();
	toast(t(515, local(type.meta.name)) + (linked ? " " + t(1346, linked) : ""), "good");
}

/*
** THE OBJECT A VARIANT WAS MADE FROM, LINKED TO IT. ITS PORTS WERE COUNTED
** AGAIN (variant_meta_from), SO ITS CABLES MOVE TO THE SAME PORT UNDER ITS
** NEW NUMBER ("usb_a:4" WAS THE THIRD ONE IT HAD: NOW "usb_a:3").
*/
function
	variant_link_new(object, variant)
{
	const	moved = {};
	const	seen = {};

	ports_of(object).forEach(
		function(port)
		{
			seen[port.def.id] = (seen[port.def.id] || 0) + 1;
			moved[port.key] = port.def.id + ":" + seen[port.def.id];
		}
	);
	app.doc.maps.forEach(
		function(map)
		{
			const	mine = map.items.filter(function(item) { return (item.object === object.id); }).map(function(item) { return (item.id); });

			map.links.forEach(
				function(link)
				{
					["from", "to"].forEach(
						function(end)
						{
							if (mine.indexOf(link[end]) >= 0 && link[end + "_port"] && moved[link[end + "_port"]])
								link[end + "_port"] = moved[link[end + "_port"]];
						}
					);
				}
			);
		}
	);
	variant_link(object, variant);
}

/* AS A .svg FILE (FOR THE TYPES FOLDER, OR TO SHARE) */
async function
	te_export()
{
	const	text = te_text();

	if (!text)
		return ;

	const	path = await window.qp.browse("save", app.te.meta.id + ".svg");

	if (!path)
		return ;

	const	answer = await call("disk.write_text", {path: path, text: text});

	if (answer.ok)
		toast(t(861), "good");
	else
		toast_answer(answer);
}

/* A PLAIN .svg (FONTAWESOME ...) ADDED INTO THE PICTURE, FITTED IN THE MIDDLE */
async function
	te_import_picture()
{
	const	path = await window.qp.browse("open", t(501));

	if (!path || !app.te)
		return ;

	const	answer = await call("disk.read_text", {path: path});
	const	picture = answer.ok ? svg_picture(answer.data) : null;

	if (!picture)
	{
		toast(t(514), "error");
		return ;
	}

	const	te = app.te;
	const	view = picture.view.split(/[\s,]+/).map(Number);
	const	space = te.view.split(/[\s,]+/).map(Number);
	const	scale = Math.min(space[2] * 0.75 / view[2], space[3] * 0.75 / view[3]);
	const	x = space[0] + (space[2] - view[2] * scale) / 2 - view[0] * scale;
	const	y = space[1] + (space[3] - view[3] * scale) / 2 - view[1] * scale;
	const	group = svg("g", {transform: "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ") scale(" + scale.toFixed(4) + ")", stroke: "none"});

	te_keep();
	group.innerHTML = picture.inner;
	te.content.appendChild(group);
	te.sel = group.querySelector(TE_SHAPES.join(","));
	te_side_draw();
	te_overlay_draw();
	te_preview_draw();
}

/* ******************************* THE VAULT ****************************** */

/*
** PASSWORDS, OUTSIDE IPS, TAILSCALE, REMOTE ACCESS ... ENCRYPTED ON THEIR OWN
** INSIDE THE PROJECT (VAULT.H): ALSO IN ONE THAT IS NOT PROTECTED, AND ALSO FOR
** SOMEONE WHO HAS THE PROJECT OPEN.
**
** app.doc.vault = {id, minutes, hide, map, slots: [{id, kind, label, data}],
** items: [{id, data}]}. AN ITEM IS ONE SEALED TEXT: "e:ID" IS AN ENTRY (JSON),
** "f:OBJECT:FIELD" A DEVICE'S SECRET FIELD. SO SAVING, UNDO AND THE OTHERS'
** CHANGES WORK LIKE FOR ANYTHING ELSE, AND NONE OF THEM EVER SEES A SECRET.
** THE KEY STAYS IN THE EXE; WHAT WAS READ STAYS IN VAULT.values, ONLY WHILE IT
** IS OPEN. EVERY NODE THAT SHOWS A SECRET HAS data-private: mirror_copy COVERS
** IT FOR WHOEVER FOLLOWS US.
*/
const	VAULT = {
	id: null, /* THE VAULT THAT IS OPEN (null: LOCKED) */
	by: "",
	values: {}, /* {ITEM: ITS TEXT} */
	seen: {}, /* {ITEM: THE data THAT TEXT CAME FROM} */
	entries: null, /* values, AS ENTRIES */
	lines: null, /* {OBJECT: ITS LINES ON THE MAP} */
	used: 0, /* WHEN THE MOUSE OR A KEY WAS LAST USED */
	timer: 0,
	stick: 0, /* WHEN ITS USB KEY WAS LAST LOOKED FOR */
	work: Promise.resolve(), /* WHAT IS BEING WRITTEN */
	edit: null, /* KEEPS THE ENTRY BEING EDITED, WHEN IT LOCKS BY ITSELF */
	look: null, /* THE OPEN DIALOG LOOKS FOR USB KEYS AGAIN */
	find: "",
	kind: "",
	drawn: ""
};
const	VAULT_MINUTES = [0, 1, 5, 10, 30, 60];

/* EACH KIND OF ENTRY: ITS FIELDS, AND WHICH OF THEM STAND UNDER A DEVICE ON THE MAP */
const	VAULT_KINDS = {
	password: {icon: "key", name: 1534, group: 1566, map: ["user", "password"], fields: [["user", 1577], ["password", 1534, "password"], ["url", 1578, "url"], ["note", 1579, "area"]]},
	static_ip: {icon: "web", name: 1574, group: 1567, map: ["ip"], fields: [["ip", 1580], ["mask", 1581], ["gateway", 1582], ["dns", 1583], ["provider", 1584], ["note", 1579, "area"]]},
	tailscale: {icon: "mesh", name: 1568, group: 1568, map: ["ip"], fields: [["ip", 1585], ["machine", 1586], ["network", 1587], ["account", 1588], ["password", 1589, "password"], ["note", 1579, "area"]]},
	remote: {icon: "inway", name: 1569, group: 1569, map: ["address", "user", "password"], fields: [["address", 1590], ["user", 1577], ["password", 1534, "password"], ["note", 1579, "area"]]},
	wifi: {icon: "wifi", name: 1570, group: 1570, map: ["ssid", "password"], fields: [["ssid", 1591], ["password", 1534, "password"], ["note", 1579, "area"]]},
	license: {icon: "file", name: 1575, group: 1571, map: ["key"], fields: [["key", 1592], ["until", 1593, "date"], ["note", 1579, "area"]]},
	note: {icon: "text", name: 1576, group: 1572, map: ["note"], fields: [["note", 1579, "area"]]}
};

/* THE WAYS TO OPEN IT: WHICH SLOTS EACH ONE IS */
const	VAULT_WAYS = {
	usb: {icon: "usb", name: 1532, hint: 1533, stick: true},
	password: {icon: "key", name: 1534, hint: 1535, password: true},
	either: {icon: "shield", name: 1536, hint: 1537, stick: true, password: true},
	both: {icon: "lock", name: 1538, hint: 1539, stick: true, password: true},
	open: {icon: "unlock", name: 1540, hint: 1541}
};

/* THE PROJECT'S VAULT, OR null */
function
	vault_doc()
{
	return ((app.doc && !app.viewer && app.doc.vault) || null);
}

function
	vault_is_open()
{
	const	vault = vault_doc();

	return (!!vault && VAULT.id === vault.id);
}

/* WHICH OF VAULT_WAYS ITS SLOTS ARE */
function
	vault_way(vault)
{
	const	kinds = {};

	vault.slots.forEach(function(slot) { kinds[slot.kind] = true; });

	if (kinds.open)
		return ("open");

	if (kinds.both)
		return ("both");

	if (kinds.usb && kinds.password)
		return ("either");

	return (kinds.usb ? "usb" : "password");
}

/* THE LOCK IN THE DOCK: GREEN AND SHUT, OR RED AND OPEN */
function
	vault_icon()
{
	const	node = document.querySelector(".dock_button[data-view=\"vault\"]");
	const	open = vault_is_open();
	const	use = node.querySelector("use");
	const	href = open ? "#i_unlock" : "#i_lock";

	node.classList.toggle("vault_open", open);
	node.title = t(23) + " · " + t(open ? 1528 : 1527);

	if (use.getAttribute("href") !== href)
		use.setAttribute("href", href);
}

/* ------------------------------ OPEN AND LOCK ---------------------------- */

/* TRIES TO OPEN IT WITH args {password, recovery}. THE EXE'S ANSWER */
async function
	vault_open(args)
{
	const	vault = vault_doc();

	if (!vault)
		return ({ok: false, code: "args", error: t(900)});

	const	answer = await call("vault.open", Object.assign({id: vault.id, slots: vault.slots}, args || {}));

	if (!answer.ok)
		return (answer);

	/* THE PROJECT WENT WHILE IT WAS WORKING */
	if (vault_doc() !== vault && (vault_doc() || {}).id !== vault.id)
	{
		call("vault.lock", {});
		return ({ok: false, code: "args", error: t(900)});
	}

	VAULT.id = vault.id;
	VAULT.by = answer.data.by;
	VAULT.values = {};
	VAULT.seen = {};
	VAULT.entries = null;
	VAULT.lines = null;
	VAULT.used = Date.now();
	VAULT.stick = Date.now();
	clearInterval(VAULT.timer);
	VAULT.timer = setInterval(vault_tick, 1000);
	vault_private();
	await vault_read();
	await vault_take_in();
	render_all();
	return (answer);
}

/* WHAT WAS READ, AND THE KEY, ARE FORGOTTEN. NOTHING IS DRAWN */
function
	vault_forget()
{
	if (!VAULT.id)
		return ;

	VAULT.id = null;
	VAULT.by = "";
	VAULT.values = {};
	VAULT.seen = {};
	VAULT.entries = null;
	VAULT.lines = null;
	VAULT.edit = null;
	VAULT.find = "";
	clearInterval(VAULT.timer);
	VAULT.timer = 0;
	call("vault.lock", {});
	send("win:private:0");
}

/* A FIELD OR AN ENTRY STILL BEING TYPED GOES INTO THE VAULT NOW */
async function
	vault_keep()
{
	const	active = document.activeElement;
	const	edit = VAULT.edit;

	if (active && active.closest && active.closest(".vault_field"))
		active.blur();

	VAULT.edit = null;

	if (edit)
		await edit();

	await VAULT.work;
}

/*
** LOCKS IT. WHAT IS STILL BEING TYPED (A FIELD, AN ENTRY) IS KEPT FIRST, AND A
** DIALOG THAT SHOWS SECRETS CLOSES. note: WHAT IS SAID IN THE CORNER.
*/
async function
	vault_lock(note)
{
	if (!VAULT.id)
		return ;

	await vault_keep();
	vault_forget();

	if (modal_is_open() && modal_layer.querySelector(".vault_modal, .vault_settings, .vault_way"))
		modal_close();

	if (app.doc)
		render_all();

	if (note)
		toast(note);
}

/* EVERY SECOND WHILE IT IS OPEN: NOT USED FOR LONG ENOUGH, OR ITS USB KEY IS GONE */
function
	vault_tick()
{
	const	vault = vault_doc();
	const	minutes = vault ? vault.minutes : 0;
	const	left = minutes * 60 - (Date.now() - VAULT.used) / 1000;
	const	node = DOM.GET.ID("vault_left");

	if (minutes && left <= 0)
	{
		vault_lock(t(1623));
		return ;
	}

	if (node)
		node.textContent = vault_left_text();

	if (Date.now() - VAULT.stick > 10000)
		vault_stick_check();
}

function
	vault_left_text()
{
	const	vault = vault_doc();
	const	left = vault ? Math.ceil(vault.minutes * 60 - (Date.now() - VAULT.used) / 1000) : 0;

	if (!vault || !vault.minutes)
		return (t(1605));

	if (left > 60)
		return (t(1604, t(1615, Math.ceil(left / 60))));

	return (t(1604, t(1636, Math.max(0, left))));
}

/* OPENED WITH A USB KEY THAT IS NOT THERE ANY MORE: IT LOCKS */
async function
	vault_stick_check()
{
	VAULT.stick = Date.now();

	if (!VAULT.id || (VAULT.by !== "usb" && VAULT.by !== "both"))
		return ;

	const	answer = await call("vault.here", {});

	if (answer.ok && answer.data === false)
		vault_lock(t(1622));
}

/* WINDOWS SAYS A DEVICE CAME OR WENT (IT SAYS SO SEVERAL TIMES) */
function
	vault_devices()
{
	clearTimeout(vault_devices.timer);
	vault_devices.timer = setTimeout(
		function()
		{
			vault_stick_check();

			if (VAULT.look)
				VAULT.look();
		},
		500
	);
}

/* OPEN AND ASKED FOR IT: THE WINDOW IS LEFT OUT OF EVERY SCREEN CAPTURE */
function
	vault_private()
{
	const	vault = vault_doc();

	send("win:private:" + (vault_is_open() && vault.hide ? 1 : 0));
}

/* THE MOUSE OR A KEY WAS USED: THE CLOCK STARTS AGAIN */
function
	vault_used()
{
	if (VAULT.id)
		VAULT.used = Date.now();
}

/* CTRL + L, AND THE DOCK'S RIGHT CLICK */
function
	vault_toggle()
{
	if (vault_is_open())
		vault_lock();
	else
		vault_ask();
}

/* ------------------------------ ITS SECRETS ------------------------------ */

/* BEFORE EVERYTHING IS DRAWN: WHAT CHANGED IN THE DOC (UNDO, THE OTHERS) IS READ */
function
	vault_check()
{
	if (VAULT.id && !vault_is_open())
	{
		vault_forget();

		if (modal_is_open() && modal_layer.querySelector(".vault_modal, .vault_settings, .vault_way"))
			modal_close();
	}

	if (VAULT.id)
		vault_read().then(function(some) { if (some && app.doc) sync_redraw(); });

	vault_icon();
}

/* READS THE ITEMS NOT READ YET. true: THERE WERE SOME */
async function
	vault_read()
{
	const	vault = vault_doc();
	const	here = {};
	var		gone = false;

	vault.items.forEach(function(item) { here[item.id] = true; });
	Object.keys(VAULT.values).forEach(
		function(id)
		{
			if (here[id])
				return ;

			delete VAULT.values[id];
			delete VAULT.seen[id];
			gone = true;
		}
	);

	if (gone)
	{
		VAULT.entries = null;
		VAULT.lines = null;
	}

	const	list = vault.items.filter(function(item) { return (VAULT.seen[item.id] !== item.data); });

	if (!list.length)
		return (false);

	/* NOT ASKED FOR TWICE WHILE IT IS READ */
	list.forEach(function(item) { VAULT.seen[item.id] = item.data; });

	const	answer = await call("vault.unseal", {items: list.map(function(item) { return ({id: item.id, data: item.data}); })});

	if (!answer.ok || VAULT.id !== vault.id)
		return (false);

	answer.data.forEach(
		function(one, index)
		{
			if (one.text !== null && VAULT.seen[one.id] === list[index].data)
				VAULT.values[one.id] = one.text;
		}
	);
	VAULT.entries = null;
	VAULT.lines = null;
	return (true);
}

/*
** WRITES ONE SECRET ("" TAKES IT AWAY). ONE AFTER THE OTHER: LOCKING WAITS FOR
** THEM. true: IT IS IN THE DOC.
*/
function
	vault_set(id, text)
{
	const	work = VAULT.work.then(function() { return (vault_set_now(id, text)); });

	VAULT.work = work.catch(function() {});
	return (work);
}

async function
	vault_set_now(id, text)
{
	var		data = null;

	if (!vault_is_open() || app.readonly)
		return (false);

	if ((VAULT.values[id] || "") === text)
		return (true);

	if (text !== "")
	{
		const	answer = await call("vault.seal", {items: [{id: id, text: text}]});

		if (!answer.ok || !vault_is_open())
		{
			toast_answer(answer);
			return (false);
		}

		data = answer.data[0].data;
	}

	history_keep();
	vault_put(id, data);

	if (data === null)
	{
		delete VAULT.values[id];
		delete VAULT.seen[id];
	}
	else
	{
		VAULT.values[id] = text;
		VAULT.seen[id] = data;
	}

	VAULT.entries = null;
	VAULT.lines = null;
	mark_dirty();

	/* SOMEONE TYPING IN THE NEXT FIELD IS NOT INTERRUPTED */
	sync_redraw();
	DOM.GET.ID("undo_button").disabled = false;
	return (true);
}

/* ONE SEALED ITEM INTO THE DOC, IN ITS PLACE (null: IT GOES) */
function
	vault_put(id, data)
{
	const	vault = vault_doc();
	const	at = vault.items.findIndex(function(item) { return (item.id === id); });

	if (data === null)
		vault.items = vault.items.filter(function(item) { return (item.id !== id); });
	else if (at >= 0)
		vault.items[at] = {id: id, data: data};
	else
		vault.items.push({id: id, data: data});
}

/*
** A FIELD THAT WAS NOT SECRET WHEN IT WAS FILLED IN (ITS TYPE WAS CHANGED, OR
** THE OBJECT CAME FROM A FILE) IS IN PLAIN TEXT: IT MOVES INTO THE VAULT, AND
** UNDO STARTS AGAIN FROM HERE.
*/
async function
	vault_take_in()
{
	const	list = [];

	if (app.readonly)
		return ;

	Object.keys(app.doc.objects).forEach(
		function(id)
		{
			const	object = app.doc.objects[id];

			vault_fields(object).forEach(
				function(field)
				{
					if (object.fields[field.key] && !VAULT.values["f:" + id + ":" + field.key])
						list.push({id: "f:" + id + ":" + field.key, text: String(object.fields[field.key]), object: object, key: field.key});
				}
			);
		}
	);

	if (!list.length)
		return ;

	const	answer = await call("vault.seal", {items: list.map(function(one) { return ({id: one.id, text: one.text}); })});

	if (!answer.ok || !vault_is_open())
		return ;

	list.forEach(
		function(one, index)
		{
			vault_put(one.id, answer.data[index].data);
			VAULT.values[one.id] = one.text;
			VAULT.seen[one.id] = answer.data[index].data;
			delete one.object.fields[one.key];
		}
	);
	VAULT.lines = null;

	/* THE STEPS TO UNDO STILL HAVE THEM IN PLAIN TEXT */
	app.undo = [];
	app.redo = [];
	mark_dirty();
	toast(t(1637, list.length), "good");
}

/* THE SECRETS OF OBJECTS THAT ARE GONE FOR GOOD. ONLY WHEN A PROJECT OPENS: UNDO MAY BRING ONE BACK */
function
	vault_prune(doc)
{
	if (!doc.vault || app.readonly || app.guest)
		return ;

	doc.vault.items = doc.vault.items.filter(
		function(item)
		{
			return (item.id.slice(0, 2) !== "f:" || !!doc.objects[item.id.split(":")[1]]);
		}
	);
}

/* UNDO AND REDO BRING BACK A SECRET, NEVER AN OLD WAY IN OR A DELETED VAULT */
function
	vault_history(doc)
{
	const	now = app.doc.vault;

	if (now && doc.vault && now.id === doc.vault.id)
		doc.vault = Object.assign({}, now, {items: doc.vault.items});
	else if (now)
		doc.vault = now;
	else
		delete doc.vault;
}

/* THE SECRET FIELDS OF AN OBJECT'S TYPE */
function
	vault_fields(object)
{
	return ((type_of(object.type).meta.fields || []).filter(function(field) { return (field.type === "secret"); }));
}

/* EVERY ENTRY, BY KIND AND NAME */
function
	vault_entries()
{
	const	order = Object.keys(VAULT_KINDS);

	if (VAULT.entries)
		return (VAULT.entries);

	VAULT.entries = [];
	Object.keys(VAULT.values).forEach(
		function(id)
		{
			if (id.slice(0, 2) !== "e:")
				return ;

			try
			{
				const	entry = JSON.parse(VAULT.values[id]);

				entry.id = id;
				entry.kind = VAULT_KINDS[entry.kind] ? entry.kind : "note";
				entry.fields = entry.fields || {};
				VAULT.entries.push(entry);
			}
			catch (error) {}
		}
	);
	VAULT.entries.sort(function(a, b) { return (order.indexOf(a.kind) - order.indexOf(b.kind) || String(a.name).localeCompare(String(b.name))); });
	return (VAULT.entries);
}

/* WHAT STANDS UNDER AN OBJECT ON THE MAP WHILE THE VAULT IS OPEN */
function
	vault_lines(object)
{
	if (!object || !vault_is_open() || vault_doc().map === false)
		return ([]);

	if (!VAULT.lines)
	{
		VAULT.lines = {};
		Object.keys(VAULT.values).forEach(
			function(id)
			{
				const	part = id.split(":");
				const	owner = part[0] === "f" ? object_of(part[1]) : null;
				const	field = owner ? vault_fields(owner).find(function(one) { return (one.key === part.slice(2).join(":")); }) : null;

				if (field)
					vault_line_add(owner.id, VAULT.values[id]);
			}
		);
		vault_entries().forEach(
			function(entry)
			{
				const	values = VAULT_KINDS[entry.kind].map.map(function(key) { return (String(entry.fields[key] || "").split("\n")[0]); }).filter(Boolean);

				if (entry.object && entry.map !== false && values.length)
					vault_line_add(entry.object, values.join(" / "));
			}
		);
	}

	return (VAULT.lines[object.id] || []);
}

/* ONLY THE VALUES (THEIR NAMES ARE IN THE DEVICE'S PANEL). AT MOST FOUR, NONE ENDLESS, NONE TWICE */
function
	vault_line_add(id, text)
{
	const	list = VAULT.lines[id] = VAULT.lines[id] || [];

	list.more = list.more || 0;
	text = text.length > 34 ? text.slice(0, 33) + "\u2026" : text;

	if (list.indexOf(text) >= 0)
		return ;

	if (list.length < 4 && !list.more)
	{
		list.push(text);
		return ;
	}

	/* THE FOURTH SAYS HOW MANY MORE THERE ARE */
	list.more += list.more ? 1 : 2;
	list[3] = "+" + list.more;
}

async function
	vault_copy(text)
{
	const	answer = await call("secret.copy", {text: text});

	if (answer.ok)
		toast(t(1598), "good");
	else
		toast_answer(answer);
}

/* A PASSWORD NOBODY GUESSES: 20 SYMBOLS, WITHOUT THE ONES THAT LOOK ALIKE */
function
	vault_password()
{
	const	symbols = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_.!+*=?@";
	const	most = 256 - 256 % symbols.length;
	const	bytes = new Uint8Array(64);
	var		text = "";

	while (text.length < 20)
	{
		crypto.getRandomValues(bytes);

		for (var at = 0; at < bytes.length && text.length < 20; at++)
			if (bytes[at] < most)
				text += symbols[bytes[at] % symbols.length];
	}

	return (text);
}

/* ------------------------------ ITS DIALOGS ------------------------------ */

/* WHAT OPENS IT, AS A SMALL FORM: IN ITS VIEW, AND IN THE DIALOG OF A LOCKED FIELD */
function
	vault_open_form(done)
{
	const	vault = vault_doc();
	const	way = vault_way(vault);
	const	needs = VAULT_WAYS[way];
	const	body = el("div", "stack vault_form");
	const	input = el("input", "input");
	const	code = el("input", "input");
	const	error = el("div", "form_error");
	const	buttons = [];
	var		busy = false;

	async function
		go(args, node)
	{
		if (busy)
			return ;

		const	label = node.querySelector("span");
		const	text = label.textContent;

		busy = true;
		error.textContent = "";
		label.textContent = t(1551);
		buttons.forEach(function(one) { one.disabled = true; });

		const	answer = await vault_open(args);

		busy = false;
		label.textContent = text;
		buttons.forEach(function(one) { one.disabled = false; });

		if (answer.ok)
		{
			input.value = "";
			code.value = "";
			done();
			return ;
		}

		if (answer.code === "wrong")
			error.textContent = t(args.recovery ? 1560 : 1559);
		else if (answer.code === "usb")
			error.textContent = t(1558);
		else if (answer.code === "password")
			error.textContent = t(way === "either" && !args.password ? 1558 : 1561);
		else
			error.textContent = answer.error;

		if (args.recovery)
			code.select();
		else if (needs.password)
			input.select();
	}

	function
		line(field, kind, icon_name, text, args)
	{
		const	node = button("button " + kind, icon_name, t(text), function() { go(args(), node); });

		buttons.push(node);

		if (!field)
		{
			node.classList.add("tall");
			body.appendChild(node);
			return (node);
		}

		const	row = el("div", "vault_enter");

		field.autocomplete = "off";
		field.spellcheck = false;
		field.addEventListener("keydown", function(event) { if (event.key === "Enter") go(args(), node); });
		row.appendChild(field);
		row.appendChild(node);
		body.appendChild(row);
		return (row);
	}

	input.type = "password";
	input.placeholder = t(1534);
	code.type = "password";
	code.placeholder = t(1609);

	if (way === "both")
		body.appendChild(el("p", "muted", t(1556)));

	if (needs.password)
		line(input, "primary", "unlock", 1554, function() { return ({password: input.value}); });

	if (way === "usb" || way === "either")
		line(null, way === "usb" ? "primary" : "", "usb", 1555, function() { return ({}); });

	if (way === "open")
		line(null, "primary", "unlock", 1553, function() { return ({}); });

	body.appendChild(error);

	if (vault.slots.some(function(slot) { return (slot.kind === "recovery"); }))
	{
		const	link = button("link_button", null, t(1557), function() { row.hidden = false; link.hidden = true; code.focus(); });
		const	row = line(code, "", "unlock", 1554, function() { return ({recovery: code.value}); });

		row.hidden = true;
		body.appendChild(link);
	}

	return (body);
}

/* A LOCKED FIELD WAS CLICKED, OR CTRL + L: OPEN IT WITHOUT LEAVING THE MAP */
function
	vault_ask()
{
	if (!app.doc || app.viewer)
		return ;

	if (!vault_doc())
	{
		if (!app.readonly)
			vault_way_open(null);

		return ;
	}

	if (vault_is_open())
		return ;

	modal_open({title: t(1553), body: vault_open_form(function() { modal_close(); }), class_name: "vault_ask"});
}

/*
** HOW IT OPENS: FOR A NEW VAULT, AND TO CHANGE IT WHILE IT IS OPEN. A USB KEY
** HAS TO BE PLUGGED IN TO BE ADDED; ONE ALREADY KNOWN STAYS WITHOUT IT (NOT WITH
** "BOTH": ITS PASSWORD IS NEW). THE RECOVERY CODE OF AN OLD VAULT STAYS.
*/
async function
	vault_way_open(start)
{
	const	vault = vault_doc();
	const	keys = await call("usb.keys", {});
	const	body = el("div", "stack");
	const	ways = el("div", "stick_list");
	const	sticks = el("div", "stack");
	const	list = el("div", "stick_list");
	const	words = el("div", "stack");
	const	first = el("input", "input");
	const	again = el("input", "input");
	const	recovery = el("label", "check_row");
	const	recovery_box = el("input");
	const	recovery_text = el("div");
	const	warning = el("p", "pill_note");
	const	error = el("div", "form_error");
	const	old = vault ? vault.slots.filter(function(slot) { return (slot.kind === "usb" || slot.kind === "both"); }) : [];
	const	picked = {};
	var		plugged = keys.ok ? keys.data.list || [] : [];
	var		way = start || (vault ? vault_way(vault) : (plugged.length ? "usb" : "password"));
	var		go = null;
	var		busy = false;

	if (!app.doc || app.readonly || (vault && !vault_is_open()))
		return ;

	old.forEach(function(slot) { picked[slot.id] = true; });

	if (!old.length && plugged.length === 1)
		picked[plugged[0].id] = true;

	function
		sticks_draw()
	{
		const	missing = old.filter(function(slot) { return (!plugged.some(function(key) { return (key.id === slot.id); })); });

		list.innerHTML = "";
		plugged.concat(missing).forEach(
			function(key)
			{
				const	away = missing.indexOf(key) >= 0;
				const	lost = away && (way === "both" || key.kind === "both");
				const	row = button("stick_row" + (picked[key.id] && !lost ? " active" : ""), "usb", null, function() { picked[key.id] = !picked[key.id]; error.textContent = ""; sticks_draw(); });
				const	text = el("div");

				text.appendChild(el("b", null, key.label || "USB"));
				text.appendChild(el("small", null, t(away ? (lost ? 1546 : 1545) : 1061)));
				row.appendChild(text);
				row.disabled = lost;
				list.appendChild(row);
			}
		);

		if (!list.children.length)
			list.appendChild(el("p", "muted", t(1544)));
	}

	function
		draw()
	{
		const	needs = VAULT_WAYS[way];

		ways.querySelectorAll(".stick_row").forEach(function(row) { row.classList.toggle("active", row.dataset.way === way); });
		sticks.hidden = !needs.stick;
		words.hidden = !needs.password;
		recovery.hidden = way === "open" || !!(vault && vault.slots.some(function(slot) { return (slot.kind === "recovery"); }));
		warning.hidden = way !== "open" || app.protected;
		error.textContent = "";
		sticks_draw();
	}

	Object.keys(VAULT_WAYS).forEach(
		function(name)
		{
			const	row = button("stick_row", VAULT_WAYS[name].icon, null, function() { way = name; draw(); });
			const	text = el("div");

			row.dataset.way = name;
			text.appendChild(el("b", null, t(VAULT_WAYS[name].name)));
			text.appendChild(el("small", null, t(VAULT_WAYS[name].hint)));
			row.appendChild(text);
			ways.appendChild(row);
		}
	);

	const	make = button("button", "usb", t(1017), function() { const now = way; modal_close(); setTimeout(function() { usb_make(function() { vault_way_open(now); }); }, 0); });

	sticks.appendChild(el("label", "muted", t(1543)));
	sticks.appendChild(list);
	sticks.appendChild(el("div", "row end")).appendChild(make);
	first.type = "password";
	again.type = "password";
	first.placeholder = t(710);
	again.placeholder = t(711);
	words.appendChild(first);
	words.appendChild(again);
	recovery_box.type = "checkbox";
	recovery_box.checked = true;
	recovery_text.appendChild(el("b", null, t(1547)));
	recovery_text.appendChild(el("small", null, t(1548)));
	recovery.appendChild(recovery_box);
	recovery.appendChild(recovery_text);
	recovery.classList.add("tall");
	warning.innerHTML = icon("info") + "<span>" + escape_html(t(1542)) + "</span>";

	if (!vault)
		body.appendChild(el("p", "muted", t(401)));

	/* THE WAYS ON THE LEFT, WHAT THE PICKED ONE NEEDS ON THE RIGHT */
	const	left = el("div", "stack");
	const	right = el("div", "stack");
	const	both = el("div", "vault_ways");

	left.appendChild(el("label", "muted", t(1531)));
	left.appendChild(ways);
	words.insertBefore(el("label", "muted", t(1534)), words.firstChild);
	[sticks, words, recovery, warning, error].forEach(function(node) { right.appendChild(node); });
	both.appendChild(left);
	both.appendChild(right);
	body.appendChild(both);

	async function
		run()
	{
		const	needs = VAULT_WAYS[way];
		const	chosen = plugged.concat(old.filter(function(slot) { return (!plugged.some(function(key) { return (key.id === slot.id); })); }))
			.filter(function(key) { return (picked[key.id] && !(key.kind && (way === "both" || key.kind === "both"))); });

		if (busy)
			return ;

		if (needs.stick && !chosen.length)
		{
			error.textContent = t(1549);
			return ;
		}

		if (needs.password && first.value.length < 8)
		{
			error.textContent = t(715);
			return ;
		}

		if (needs.password && first.value !== again.value)
		{
			error.textContent = t(716);
			return ;
		}

		busy = true;
		go.disabled = true;
		go.querySelector("span").textContent = t(1551);

		const	made = await vault_way_make(way, chosen, first.value, !recovery.hidden && recovery_box.checked);

		busy = false;
		go.disabled = false;
		go.querySelector("span").textContent = t(vault ? 731 : 1550);

		if (!made.ok)
		{
			error.textContent = made.error;
			return ;
		}

		first.value = "";
		again.value = "";
		modal_close();

		if (made.code)
			await recovery_show(made.code, t(1628));

		toast(t(vault ? 1633 : 1632), "good");
	}

	draw();

	const	box = modal_open({
		title: t(vault ? 1607 : 1530),
		body: body,
		class_name: "vault_way",
		on_close: function() { VAULT.look = null; },
		buttons: [
			{text: t(901), run: function() { modal_close(); }},
			{text: t(vault ? 731 : 1550), kind: "primary", run: run}
		]
	});

	go = box.querySelector(".modal_foot .button:last-child");
	again.addEventListener("keydown", function(event) { if (event.key === "Enter") run(); });

	/* A STICK IS PLUGGED IN OR PULLED OUT WHILE THIS IS OPEN */
	VAULT.look = async function()
	{
		const	now = await call("usb.keys", {});

		if (!now.ok || !VAULT.look)
			return ;

		plugged = now.data.list || [];
		sticks_draw();
	};
}

/* THE WAYS IN ARE MADE (AND THE VAULT, WHEN THERE IS NONE). {ok, error, code: A NEW RECOVERY CODE} */
async function
	vault_way_make(way, keys, password, recovery)
{
	const	vault = vault_doc();
	const	slots = [];
	const	wanted = [];
	var		id = vault ? vault.id : null;
	var		code = null;

	if (!vault)
	{
		const	made = await call("vault.make", {});

		if (!made.ok)
			return (made);

		id = made.data.id;
	}

	if (way === "open")
		wanted.push({kind: "open"});

	if (way === "password" || way === "either")
		wanted.push({kind: "password", password: password});

	if (way !== "open" && way !== "password")
		keys.forEach(
			function(key)
			{
				const	old = vault && way !== "both" ? vault.slots.find(function(slot) { return (slot.kind === "usb" && slot.id === key.id); }) : null;

				if (old)
					slots.push(old);
				else if (way === "both")
					wanted.push({kind: "both", key: key.id, password: password});
				else
					wanted.push({kind: "usb", key: key.id});
			}
		);

	if (recovery)
		wanted.push({kind: "recovery"});
	else if (vault && way !== "open")
		vault.slots.forEach(function(slot) { if (slot.kind === "recovery") slots.push(slot); });

	for (const one of wanted)
	{
		const	made = await call("vault.slot", one);

		if (!made.ok)
		{
			if (!vault)
				call("vault.lock", {});

			return (made);
		}

		code = made.data.code || code;
		slots.push({id: made.data.id, kind: made.data.kind, label: made.data.label, data: made.data.data});
	}

	/* THE PROJECT WENT, OR SOMEONE ELSE MADE ONE, WHILE IT WAS WORKING */
	if (!app.doc || (vault_doc() || {}).id !== (vault || {}).id)
		return ({ok: false, error: t(900)});

	/* THE NEW WAY OPENS IT ONCE BEFORE THE OLD ONE GOES */
	const	tried = await call("vault.open", {id: id, slots: slots, password: password});

	if (!tried.ok)
	{
		if (!vault)
			call("vault.lock", {});

		return (tried);
	}

	change(
		function()
		{
			if (vault_doc())
				vault_doc().slots = slots;
			else
				app.doc.vault = {id: id, minutes: 10, hide: false, map: true, slots: slots, items: []};
		},
		false
	);

	if (vault)
	{
		VAULT.by = tried.data.by;
		render_all();
		return ({ok: true, code: code});
	}

	const	opened = await vault_open({password: password});

	return ({ok: opened.ok, error: opened.error, code: code});
}

/* THE VAULT'S OWN SETTINGS */
function
	vault_settings()
{
	const	vault = vault_doc();
	const	body = el("div", "stack");
	const	minutes = el("select", "input");
	const	way = vault_way(vault);
	const	names = vault.slots.filter(function(slot) { return (slot.kind === "usb" || slot.kind === "both"); }).map(function(slot) { return (slot.label || "USB"); });
	const	has = vault.slots.some(function(slot) { return (slot.kind === "recovery"); });

	function
		set(key, value)
	{
		if (vault_doc())
			change(function() { vault_doc()[key] = value; }, false);
	}

	VAULT_MINUTES.forEach(function(one) { minutes.appendChild(el("option", null, one ? t(1615, one) : t(1614))).value = one; });
	minutes.value = String(vault.minutes);
	minutes.addEventListener("change", function() { set("minutes", Number(minutes.value)); });
	body.appendChild(setting_row(t(1607), t(VAULT_WAYS[way].name) + (names.length ? " (" + names.join(", ") + ")" : ""), button("button", "key", t(1608), function() { modal_close(); vault_way_open(null); })));

	if (way !== "open")
		body.appendChild(setting_row(t(1609), t(has ? 1610 : 1611), button("button", "file", t(1612), vault_recovery_new)));

	body.appendChild(setting_row(t(1613), null, minutes));
	body.appendChild(setting_row(t(1616), t(1617), switch_control(vault.map !== false, function(on) { VAULT.lines = null; set("map", on); })));
	body.appendChild(setting_row(t(1618), t(1619), switch_control(!!vault.hide, function(on) { set("hide", on); vault_private(); })));
	body.appendChild(setting_row(t(1620), t(1621), button("button danger", "trash", t(136), vault_delete)));
	modal_open({title: t(1606), body: body, class_name: "vault_settings", buttons: [{text: t(902), kind: "primary", run: function() { modal_close(); }}]});
}

/* ANOTHER RECOVERY CODE: THE OLD ONE OPENS NOTHING ANY MORE */
async function
	vault_recovery_new()
{
	const	made = await call("vault.slot", {kind: "recovery"});

	if (!made.ok || !vault_is_open())
	{
		toast_answer(made);
		return ;
	}

	change(
		function()
		{
			vault_doc().slots = vault_doc().slots.filter(function(slot) { return (slot.kind !== "recovery"); })
				.concat([{id: made.data.id, kind: "recovery", label: "", data: made.data.data}]);
		},
		false
	);
	await recovery_show(made.data.code, t(1628));
}

async function
	vault_delete()
{
	const	go = await ask(t(1620), t(1621), [{text: t(901), value: false}, {text: t(1620), value: true, kind: "danger"}]);

	if (!go || !vault_doc())
		return ;

	vault_forget();
	change(function() { delete app.doc.vault; }, false);
}

/* A NEW ENTRY (entry null), OR ONE CHANGED. object: THE DEVICE A NEW ONE BELONGS TO */
function
	vault_entry_edit(entry, object, kind)
{
	const	body = el("div", "stack vault_editor");
	const	kinds = el("div", "chips");
	const	name = el("input", "input");
	const	box = el("div", "fields");
	const	owner = el("select", "input");
	const	error = el("div", "form_error");
	const	id = entry ? entry.id : "e:" + uid();
	const	draft = {kind: entry ? entry.kind : (kind || "password"), fields: entry ? Object.assign({}, entry.fields) : {}, map: !entry || entry.map !== false};
	const	shown = switch_control(draft.map, function(on) { draft.map = on; });
	const	shown_row = el("div", "vault_shown");
	const	buttons = [];

	if (!vault_is_open())
		return ;

	function
		text()
	{
		const	now = {kind: draft.kind, name: name.value.trim(), fields: {}, created: (entry && entry.created) || now_text(), modified: now_text()};

		VAULT_KINDS[draft.kind].fields.forEach(function(field) { if (String(draft.fields[field[0]] || "").trim()) now.fields[field[0]] = String(draft.fields[field[0]]).trim(); });

		if (owner.value)
			now.object = owner.value;

		if (!draft.map)
			now.map = false;

		return (now);
	}

	/* CHANGED AT ALL: AN ENTRY ONLY LOOKED AT IS NOT WRITTEN AGAIN */
	function
		same(now)
	{
		const	was = entry || {fields: {}};

		return (
			now.kind === (was.kind || now.kind) &&
			now.name === (was.name || "") &&
			(now.object || "") === (was.object || (entry ? "" : object || "")) &&
			(now.map !== false) === (was.map !== false) &&
			JSON.stringify(Object.keys(now.fields).sort().map(function(key) { return ([key, now.fields[key]]); })) ===
				JSON.stringify(Object.keys(was.fields).sort().map(function(key) { return ([key, was.fields[key]]); }))
		);
	}

	async function
		keep()
	{
		const	now = text();

		if (same(now) || app.readonly)
			return (true);

		return (await vault_set(id, JSON.stringify(now)));
	}

	function
		fields_draw()
	{
		kinds.querySelectorAll(".chip").forEach(function(chip) { chip.classList.toggle("active", chip.dataset.kind === draft.kind); });
		box.innerHTML = "";
		VAULT_KINDS[draft.kind].fields.forEach(
			function(field)
			{
				const	input = el(field[2] === "area" ? "textarea" : "input", "input" + (field[2] === "area" ? " wide" : " mono"));
				const	label = el("label", field[2] === "area" ? "wide" : null, t(field[1]));

				if (field[2] !== "area")
					input.type = field[2] === "date" ? "date" : "text";

				input.value = draft.fields[field[0]] || "";
				input.dataset.field = field[0];
				input.spellcheck = false;
				input.autocomplete = "off";
				input.disabled = app.readonly;
				input.addEventListener("input", function() { draft.fields[field[0]] = input.value; error.textContent = ""; });
				box.appendChild(label);

				if (field[2] !== "password")
				{
					box.appendChild(input);
					return ;
				}

				/* A PASSWORD CAN BE MADE HERE */
				const	row = el("div", "vault_enter");
				const	dice = button("icon_button", "dice", null, function() { input.value = vault_password(); draft.fields[field[0]] = input.value; });

				dice.title = t(1597);
				dice.disabled = app.readonly;
				row.appendChild(input);
				row.appendChild(dice);
				box.appendChild(row);
			}
		);
	}

	Object.keys(VAULT_KINDS).forEach(
		function(one)
		{
			const	chip = button("chip", null, t(VAULT_KINDS[one].name), function() { draft.kind = one; fields_draw(); });

			chip.dataset.kind = one;
			chip.disabled = app.readonly;
			kinds.appendChild(chip);
		}
	);
	name.value = entry ? entry.name || "" : "";
	name.disabled = app.readonly;
	owner.appendChild(el("option", null, "\u2014")).value = "";
	Object.keys(app.doc.objects)
		.map(function(one) { return (app.doc.objects[one]); })
		.sort(function(a, b) { return (object_label(a).localeCompare(object_label(b))); })
		.forEach(function(one) { owner.appendChild(el("option", null, object_label(one))).value = one.id; });
	owner.value = (entry ? entry.object : object) || "";
	owner.disabled = app.readonly;
	owner.addEventListener("change", function() { shown_row.hidden = !owner.value; });
	shown.disabled = app.readonly;
	shown_row.hidden = !owner.value;
	shown_row.appendChild(el("span", null, t(1596)));
	shown_row.appendChild(shown);
	[kinds, el("label", "muted", t(1594)), name, box, el("label", "muted", t(1595)), owner, shown_row, error].forEach(function(node) { body.appendChild(node); });
	body.setAttribute("data-private", "cover");
	fields_draw();

	if (entry && !app.readonly)
		buttons.push({text: t(136), icon: "trash", kind: "danger left", run: function() { modal_close(); vault_entry_delete(entry); }});

	buttons.push({text: t(901), run: function() { modal_close(); }});

	if (!app.readonly)
		buttons.push({
			text: t(731),
			kind: "primary",
			run: async function()
			{
				const	now = text();

				if (!now.name)
				{
					error.textContent = t(1601);
					name.focus();
					return ;
				}

				if (await keep())
				{
					VAULT.edit = null;
					modal_close();
				}
			}
		});

	modal_open({title: t(entry ? 1599 : 1563), body: body, class_name: "vault_modal", on_close: function() { VAULT.edit = null; }, buttons: buttons});
	VAULT.edit = keep;
	setTimeout(function() { name.focus(); }, 30);
}

async function
	vault_entry_delete(entry)
{
	const	go = await ask(t(1600), t(1638), [{text: t(901), value: false}, {text: t(136), value: true, kind: "danger"}]);

	if (go)
		vault_set(entry.id, "");
}

/* ------------------------------- ITS VIEW -------------------------------- */

/* THE VAULT'S PAGE: NONE YET, LOCKED (WHAT OPENS IT), OR OPEN (ITS LIST) */
function
	vault_draw()
{
	const	box = DOM.GET.ID("vault_body");
	const	vault = vault_doc();
	const	open = vault_is_open();
	const	state = [open, vault ? vault.slots.map(function(slot) { return (slot.id); }).join() : "", app.lang, app.readonly, vault ? vault.items.length > 0 : 0].join("|");

	/* NOT DRAWN AGAIN UNDER SOMEONE TYPING THE PASSWORD OR A SEARCH */
	if (VAULT.drawn !== state || !box.firstChild)
	{
		VAULT.drawn = state;
		box.innerHTML = "";
		box.className = "panel wide_panel" + (open ? "" : " center_panel");

		if (open)
			vault_open_draw(box);
		else
			vault_shut_draw(box, vault);
	}

	if (open)
		vault_list_draw();

	vault_mist_update();
}

function
	vault_shut_draw(box, vault)
{
	const	node = el("div", "vault_card");

	node.insertAdjacentHTML("beforeend", "<div class=\"vault_seal\">" + icon("lock") + "</div>");
	node.appendChild(el("h2", null, t(vault ? 1527 : 400)));

	if (!vault)
	{
		node.appendChild(el("p", null, t(401)));

		if (!app.readonly)
			node.appendChild(button("button primary tall", "shield", t(1530), function() { vault_way_open(null); }));
	}
	else
	{
		node.appendChild(el("p", "muted", vault.items.length ? t(1630, vault.items.length) : t(1639)));
		node.appendChild(vault_open_form(function() {}));
	}

	box.appendChild(node);
}

/* ITS HEAD: STAYS WHILE THE LIST UNDER IT CHANGES */
function
	vault_open_draw(box)
{
	const	head = el("div", "wide_head vault_head");
	const	search = el("div", "search_box big");
	const	input = el("input");
	const	left = el("span", "pill warn", vault_left_text());
	const	settings = button("icon_button", "settings", null, vault_settings);

	head.insertAdjacentHTML("beforeend", "<span class=\"vault_seal open\">" + icon("unlock") + "</span>");
	head.appendChild(el("h2", null, t(400)));
	search.innerHTML = icon("search");
	input.type = "text";
	input.placeholder = t(1564);
	input.value = VAULT.find;
	input.spellcheck = false;
	input.setAttribute("data-private", "");
	input.addEventListener("input", function() { VAULT.find = input.value; vault_list_draw(); });
	search.appendChild(input);
	left.id = "vault_left";
	head.appendChild(search);
	head.appendChild(left);

	if (!app.readonly)
	{
		settings.title = t(1606);
		head.appendChild(settings);
	}

	head.appendChild(button("button danger", "lock", t(1562), function() { vault_lock(); }));

	if (!app.readonly)
		head.appendChild(button("button primary", "plus", t(1563), function() { vault_entry_edit(null, null, VAULT.kind); }));

	box.appendChild(head);
	box.appendChild(el("div", "chips")).id = "vault_kinds";

	const	list = el("div", "vault_list");

	list.id = "vault_list";
	list.setAttribute("data-private", "cover");
	box.appendChild(list);
}

/* WHAT IS IN IT: THE ENTRIES BY KIND, THEN THE DEVICES WITH THEIR SECRET FIELDS */
function
	vault_list_draw()
{
	const	list = DOM.GET.ID("vault_list");
	const	kinds = DOM.GET.ID("vault_kinds");
	const	query = VAULT.find.trim().toLocaleLowerCase();
	const	groups = {};
	const	devices = {};
	const	scroll = list.scrollTop;
	var		all = 0;

	vault_entries().forEach(function(entry) { (groups[entry.kind] = groups[entry.kind] || []).push(entry); });
	Object.keys(VAULT.values).forEach(
		function(id)
		{
			const	owner = id.slice(0, 2) === "f:" ? object_of(id.split(":")[1]) : null;

			if (owner && vault_fields(owner).some(function(field) { return ("f:" + owner.id + ":" + field.key === id); }))
				devices[owner.id] = owner;
		}
	);

	if (Object.keys(devices).length)
		groups.fields = Object.keys(devices).map(function(id) { return (devices[id]); }).sort(function(a, b) { return (object_label(a).localeCompare(object_label(b))); });

	if (VAULT.kind && !groups[VAULT.kind])
		VAULT.kind = "";

	/* WHICH KINDS THERE ARE, AND HOW MANY */
	kinds.innerHTML = "";
	Object.keys(groups).forEach(function(kind) { all += groups[kind].length; });

	if (Object.keys(groups).length > 1)
		[""].concat(Object.keys(VAULT_KINDS), ["fields"]).forEach(
			function(kind)
			{
				if (kind && !groups[kind])
					return ;

				kinds.appendChild(button("chip" + (VAULT.kind === kind ? " active" : ""), null, t(kind ? (kind === "fields" ? 1573 : VAULT_KINDS[kind].group) : 1565) + " " + (kind ? groups[kind].length : all), function() { VAULT.kind = kind; vault_list_draw(); }));
			}
		);

	list.innerHTML = "";

	function
		found(texts)
	{
		return (!query || texts.join("\n").toLocaleLowerCase().indexOf(query) >= 0);
	}

	const	grid = el("div", "vault_grid");

	Object.keys(VAULT_KINDS).concat(["fields"]).forEach(
		function(kind)
		{
			if (!groups[kind] || (VAULT.kind && VAULT.kind !== kind))
				return ;

			groups[kind].forEach(
				function(one)
				{
					const	owner = kind === "fields" ? one : object_of(one.object);
					const	texts = kind === "fields" ? vault_fields(one).map(function(field) { return (VAULT.values["f:" + one.id + ":" + field.key] || ""); }) : Object.keys(one.fields).map(function(key) { return (one.fields[key]); }).concat([one.name]);

					if (found(texts.concat([owner ? object_label(owner) : ""])))
						grid.appendChild(kind === "fields" ? vault_device_card(one) : vault_entry_card(one));
				}
			);
		}
	);
	list.appendChild(grid.children.length ? grid : el("p", "muted vault_empty", t(all ? 1603 : 1602)));

	list.scrollTop = scroll;
}

/* A NAME AND ITS VALUE: A CLICK ON THE VALUE COPIES IT */
function
	vault_row(label, value, kind)
{
	const	row = el("div", "vault_row" + (kind === "area" ? " area" : ""));
	const	text = button("vault_value", null, null, function() { vault_copy(value); });

	text.textContent = value;
	text.title = t(1024);
	row.appendChild(el("small", null, label));
	row.appendChild(text);

	if (kind === "url")
	{
		const	open = button("icon_button small", "web", null, function() { call("launch.url", {url: /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : "https://" + value}).then(function(answer) { if (!answer.ok) toast_answer(answer); }); });

		open.title = t(1108);
		row.appendChild(open);
	}

	if (kind === "date")
	{
		const	days = days_until(value);

		if (days !== null && days <= 60)
			row.appendChild(el("span", "pill warn", days < 0 ? t(821) : t(822, days)));
	}

	row.appendChild(button("icon_button small", "copy", null, function() { vault_copy(value); })).title = t(1024);
	return (row);
}

/* THE ROWS OF AN ENTRY: ITS FIELDS THAT HAVE SOMETHING IN THEM */
function
	vault_entry_rows(entry, box)
{
	VAULT_KINDS[entry.kind].fields.forEach(
		function(field)
		{
			if (entry.fields[field[0]])
				box.appendChild(vault_row(t(field[1]), entry.fields[field[0]], field[2]));
		}
	);
}

function
	vault_entry_card(entry)
{
	const	node = el("div", "vault_item");
	const	head = el("div", "vault_item_head");
	const	names = el("div");
	const	owner = object_of(entry.object);

	head.innerHTML = icon(VAULT_KINDS[entry.kind].icon);
	const	where = el("small", null, t(VAULT_KINDS[entry.kind].name));

	names.appendChild(el("b", null, entry.name || t(VAULT_KINDS[entry.kind].name)));

	if (owner)
	{
		where.appendChild(document.createTextNode(" \u00B7 "));
		where.appendChild(button("link_button", null, object_label(owner), function() { object_window(owner.id); }));
	}

	names.appendChild(where);
	head.appendChild(names);
	head.appendChild(button("icon_button small", app.readonly ? "eye" : "edit", null, function() { vault_entry_edit(entry); })).title = t(1599);
	node.appendChild(head);
	vault_entry_rows(entry, node);
	node.addEventListener("dblclick", function(event) { if (!event.target.closest("button")) vault_entry_edit(entry); });
	node.addEventListener(
		"contextmenu",
		function(event)
		{
			const	items = [{label: t(1599), icon: "edit", run: function() { vault_entry_edit(entry); }}];

			event.preventDefault();

			if (owner && object_maps(owner.id).length)
				items.push({label: t(227), icon: "map", run: function() { show_on_map(owner.id); }});

			if (app.readonly)
				items.shift();
			else
				items.push("-", {label: t(136), icon: "trash", danger: true, run: function() { vault_entry_delete(entry); }});

			if (items.length)
				menu_open(event.clientX, event.clientY, items);
		}
	);
	return (node);
}

/* A DEVICE AND ITS SECRET FIELDS */
function
	vault_device_card(object)
{
	const	node = el("div", "vault_item");
	const	head = el("div", "vault_item_head");
	const	names = el("div");

	head.innerHTML = object_icon(object);
	names.appendChild(el("b", null, object_label(object)));
	names.appendChild(el("small", null, object_sub(object) || local(type_of(object.type).meta.name)));
	head.appendChild(names);
	head.appendChild(button("icon_button small", "open", null, function() { object_window(object.id); })).title = t(800);
	node.appendChild(head);
	vault_fields(object).forEach(
		function(field)
		{
			const	value = VAULT.values["f:" + object.id + ":" + field.key];

			if (value)
				node.appendChild(vault_row(local(field.label) || field.key, value));
		}
	);
	return (node);
}

/* ------------------------------ ITS SMOKE -------------------------------- */

/*
** BEHIND THE LOCKED VAULT: SLOW SMOKE IN THE START'S COLORS. SOFT NOISE IN FIVE
** SIZES (m) IS BENT BY ITSELF TWICE (DOMAIN WARPING), AND THE CORNERS GO DARK.
** THE LOOK CAME FROM "MERCURIAL" BY HAKAN YORGANCI (CODEPEN); THIS CODE IS OURS.
** IT IS SO SOFT THAT A THIRD OF THE PIXELS IS ENOUGH. IT RUNS ONLY WHILE THE
** LOCKED VAULT IS LOOKED AT, ABOUT 30 FRAMES A SECOND; WITH THE START'S SETTING
** OFF IT IS ONE PICTURE, AND WHEN THE VAULT OPENS WEBGL IS LET GO.
*/
const	VAULT_SMOKE =
	"precision highp float;uniform vec2 r;uniform float t;uniform vec3 back,line,line_end,second;" +
	"float h(vec2 p){p=fract(p*vec2(.3183,.3679));p+=dot(p,p.yx+19.19);return fract(p.x*p.y*95.7);}" +
	"float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);" +
	" return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}" +
	"float m(vec2 p){float v=0.,a=.54;for(int i=0;i<5;i++){v+=a*n(p);p=mat2(.8,.6,-.6,.8)*p*2.03+7.7;a*=.46;}return v;}" +
	"void main(){" +
	" vec2 u=gl_FragCoord.xy/r-.5;vec2 p=u*vec2(r.x/r.y,1.)*1.9+4.;float s=t*.1;" +
	" vec2 a=vec2(m(p+vec2(0.,s*.3)),m(p+vec2(5.2,1.3-s*.25)));" +
	" vec2 b=vec2(m(p+1.25*a+vec2(1.6,8.4)+s),m(p+1.25*a+vec2(7.9,3.1)-s*.8));" +
	" float f=m(p+1.5*b);" +
	" float g=f*f*f*1.3+f*f*.35+f*.1;" +
	" float k=1.-smoothstep(.1,.72,length(u*vec2(1.,1.05)));" +
	" vec3 c=mix(line_end,line,smoothstep(.3,.8,b.x));" +
	" c=mix(c,second,smoothstep(.35,.75,length(a)-.2)*.5);" +
	" gl_FragColor=vec4(back+(c-back)*min(g*k*1.15,1.),1.);" +
	"}";
const	VAULT_MIST = {canvas: null, one: null, failed: false, frame: 0, last: 0, begin: 0};

function
	vault_mist_draw(seconds)
{
	const	canvas = VAULT_MIST.canvas;

	shader_paint(VAULT_MIST.one, seconds, Math.max(1, Math.round(canvas.clientWidth * 0.35)), Math.max(1, Math.round(canvas.clientHeight * 0.35)));
}

function
	vault_mist_loop(now)
{
	VAULT_MIST.frame = 0;

	if (!VAULT_MIST.one || app.view !== "vault" || start_bg_is_still())
		return ;

	if (!document.hidden && now - VAULT_MIST.last >= 32)
	{
		VAULT_MIST.last = now;
		vault_mist_draw((now - VAULT_MIST.begin) / 1000);
	}

	VAULT_MIST.frame = requestAnimationFrame(vault_mist_loop);
}

/* STARTS, STOPS OR REDRAWS IT, AS THE VAULT AND THE SETTINGS SAY */
function
	vault_mist_update()
{
	const	box = DOM.GET.ID("vault_body");
	const	wanted = !!app.doc && app.view === "vault" && !vault_is_open();

	cancelAnimationFrame(VAULT_MIST.frame);
	VAULT_MIST.frame = 0;

	if (!wanted)
	{
		/* ONLY LOOKED AWAY FOR A MOMENT: IT WAITS */
		if (VAULT_MIST.one && (!app.doc || vault_is_open()))
		{
			shader_lose(VAULT_MIST.one);
			VAULT_MIST.one = null;
			VAULT_MIST.canvas.remove();
			VAULT_MIST.canvas = null;
		}

		return ;
	}

	if (VAULT_MIST.failed)
		return ;

	if (!VAULT_MIST.one)
	{
		VAULT_MIST.canvas = el("canvas", "start_bg vault_mist");
		VAULT_MIST.canvas.setAttribute("aria-hidden", "true");
		VAULT_MIST.one = shader_open(VAULT_MIST.canvas, VAULT_SMOKE);
		VAULT_MIST.begin = performance.now() - 40000;

		if (!VAULT_MIST.one)
		{
			VAULT_MIST.failed = true;
			return ;
		}
	}

	if (VAULT_MIST.canvas.parentNode !== box)
		box.insertBefore(VAULT_MIST.canvas, box.firstChild);

	if (start_bg_is_still())
		vault_mist_draw(40);
	else
		VAULT_MIST.frame = requestAnimationFrame(vault_mist_loop);
}

/* -------------------------- IN A DEVICE'S PANEL -------------------------- */

/* A SECRET FIELD: A SHUT LOCK, OR ITS VALUE WHILE THE VAULT IS OPEN */
function
	vault_field(object, field)
{
	const	id = "f:" + object.id + ":" + field.key;
	const	vault = vault_doc();
	const	has = (!!vault && vault.items.some(function(item) { return (item.id === id); })) || !!object.fields[field.key];

	if (!vault_is_open())
	{
		const	shut = button("field_secret" + (has ? " has" : ""), "lock", t(has || app.viewer ? 813 : 1626), vault_ask);

		shut.title = t(vault ? 1627 : 1530);
		shut.disabled = !!app.viewer || (!vault && app.readonly);
		return (shut);
	}

	const	box = el("div", "vault_field");
	const	input = el("input", "input mono");

	input.type = "text";
	input.value = VAULT.values[id] || "";
	input.spellcheck = false;
	input.autocomplete = "off";
	input.disabled = app.readonly;
	input.setAttribute("data-private", "");
	input.addEventListener("change", function() { vault_set(id, input.value.trim()); });
	box.appendChild(input);

	if (VAULT.values[id])
		box.appendChild(button("icon_button small", "copy", null, function() { vault_copy(input.value.trim()); })).title = t(1024);

	return (box);
}

/* THE VAULT'S ENTRIES THAT BELONG TO A DEVICE. ONLY WHILE IT IS OPEN */
function
	vault_object_card(object)
{
	if (!vault_is_open())
		return (null);

	const	box = card(t(1629), "plain vault_object");
	const	list = el("div", "stack");

	vault_entries().forEach(
		function(entry)
		{
			if (entry.object !== object.id)
				return ;

			const	node = el("div", "vault_item inside");
			const	head = el("div", "vault_item_head");
			const	names = el("div");

			head.innerHTML = icon(VAULT_KINDS[entry.kind].icon);
			names.appendChild(el("b", null, entry.name || t(VAULT_KINDS[entry.kind].name)));
			head.appendChild(names);
			head.appendChild(button("icon_button small", app.readonly ? "eye" : "edit", null, function() { vault_entry_edit(entry); })).title = t(1599);
			node.appendChild(head);
			vault_entry_rows(entry, node);
			list.appendChild(node);
		}
	);

	if (!list.children.length && app.readonly)
		return (null);

	if (!list.children.length)
		list.appendChild(el("p", "muted", t(1640)));

	list.setAttribute("data-private", "");
	box.appendChild(list);

	if (!app.readonly)
		box.appendChild(el("div", "row end")).appendChild(button("button", "plus", t(1563), function() { vault_entry_edit(null, object.id); }));

	return (box);
}

/* THE KEYS, THE DOCK AND WHAT WINDOWS SAYS */
function
	vault_start()
{
	const	node = document.querySelector(".dock_button[data-view=\"vault\"]");

	["pointermove", "pointerdown", "keydown", "wheel"].forEach(function(name) { document.addEventListener(name, vault_used, {capture: true, passive: true}); });
	listen("devices", vault_devices);
	node.addEventListener(
		"contextmenu",
		function(event)
		{
			event.preventDefault();

			if (vault_doc())
				menu_open(event.clientX, event.clientY - 60, [{label: t(vault_is_open() ? 1562 : 1553), icon: vault_is_open() ? "lock" : "unlock", keys: "Ctrl L", run: vault_toggle}]);
		}
	);
}
