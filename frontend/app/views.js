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
# : License - MIT       :: Update - 2026/12/19 : #    ::::!!!1!!1!!!1!!!::     #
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

/*
** THE MAP'S ITEMS AS A LIST, TOP ONE FIRST AS IN FIGMA. AN ITEM WHOSE BOX IS
** INSIDE A ROOM IS LISTED UNDER THAT ROOM.
*/
function
	layers_draw()
{
	const	map = current_map();
	const	rooms = [];
	const	loose = [];

	layer_list.innerHTML = "";

	if (!map)
		return ;

	map.items.slice().reverse().forEach(
		function(item)
		{
			if (item.kind === "room")
				rooms.push({room: item, inside: []});
		}
	);
	map.items.slice().reverse().forEach(
		function(item)
		{
			if (item.kind === "room")
				return ;

			const	holder = rooms.find(
				function(entry)
				{
					const	room = entry.room;

					return (item.x >= room.x && item.y >= room.y && item.x + item.w <= room.x + room.w && item.y + item.h <= room.y + room.h);
				}
			);

			if (holder)
				holder.inside.push(item);
			else
				loose.push(item);
		}
	);

	function
		row_of(item, child)
	{
		const	row = el("div", "layer_row" + (child ? " child" : "") + (ed.selection.indexOf(item.id) >= 0 ? " selected" : ""));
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
			name = line ? t(1192) : t(1193);
		}
		else
			badge.innerHTML = icon(item.kind === "room" ? "room" : "text");

		row.appendChild(badge);
		row.appendChild(el("span", null, name));

		if (detail)
			row.appendChild(el("small", null, detail));

		row.addEventListener(
			"click",
			function(event)
			{
				select([item.id], event.shiftKey || event.ctrlKey);
			}
		);
		row.addEventListener(
			"dblclick",
			function()
			{
				if (item.kind === "object")
					object_double_click(object_of(item.object));
				else
					rename_item(item);
			}
		);
		layer_list.appendChild(row);
	}

	loose.forEach(function(item) { row_of(item, false); });
	rooms.forEach(
		function(entry)
		{
			row_of(entry.room, false);
			entry.inside.forEach(function(item) { row_of(item, true); });
		}
	);
}

/* ****************************** LIBRARY ******************************* */

/* EVERY TYPE THAT CAN STAND ON A MAP, BY CATEGORY, TO DRAG ONTO IT */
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
					return (
						type.meta.category === category &&
						type.meta.placeable !== false &&
						(!query || local(type.meta.name).toLowerCase().indexOf(query) >= 0 || type.meta.id.indexOf(query) >= 0)
					);
				}
			);

			if (!types.length)
				return ;

			const	grid = el("div", "library_grid");

			library_list.appendChild(el("div", "library_group", category_name(category)));
			types.forEach(
				function(type)
				{
					const	item = el("div", "library_item");

					item.draggable = true;
					item.innerHTML = type_icon(type.meta.id);
					item.appendChild(el("span", null, local(type.meta.name)));
					item.title = t(170);
					item.addEventListener(
						"dragstart",
						function(event)
						{
							event.dataTransfer.setData("qp/type", type.meta.id);
							event.dataTransfer.effectAllowed = "copy";
						}
					);
					item.addEventListener(
						"dblclick",
						function()
						{
							if (!app.readonly)
								place_new_object(type.meta.id, to_world({x: viewport.clientWidth / 2, y: viewport.clientHeight / 2}));
						}
					);
					grid.appendChild(item);
				}
			);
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
**   ip:192.168.2    A FIELD: ANY FIELD'S KEY, THEN WHAT IT HOLDS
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

		return ((object_label(one) + " " + local(meta.name) + " " + meta.id + " " + Object.keys(one.fields).map(function(key) { return (one.fields[key]); }).join(" ") + " " + (one.note || "")).toLowerCase());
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
					return (type.meta.id.indexOf(value) >= 0 || local(type.meta.name).toLowerCase().indexOf(value) >= 0 || type.meta.category.indexOf(value) >= 0);

				if (key === "has")
					return (inside(object, value));

				if (key === "in")
					return (object_maps(object.id).some(function(map) { return (map.name.toLowerCase().indexOf(value) >= 0); }));

				if (key === "nomap")
					return (!object.parent && !object_maps(object.id).length);

				if (key === "expires")
				{
					const	days = Number(value) || 60;

					return (
						type.meta.fields.some(
							function(field)
							{
								const	left = field.expiry ? days_until(object.fields[field.key]) : null;

								return (left !== null && left <= days);
							}
						)
					);
				}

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
			return (t(825, object_label(parent)));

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
			const	copy = JSON.parse(JSON.stringify(one));

			if (one === object)
				copy.parent = null;

			delete copy.group_at;
			(one.files || []).concat(one.photos || []).forEach(function(id) { if (app.doc.files[id]) files[id] = app.doc.files[id]; });

			if (app.doc.types[one.type])
				types[one.type] = app.doc.types[one.type];

			return (copy);
		}
	);
	const	json = {format: "quantum-plan-object", version: 1, root: object.id, objects: objects, files: files, types: types};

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
** READS AN OBJECT FILE INTO THE PROJECT: NEW IDS FOR EVERY OBJECT, ITS
** FILES ARE ALREADY IN (object.import), ITS OWN TYPES COME TOO. THE TOP ONE
** STANDS ON THE MAP AT POINT (A WORLD POINT; NULL: THE MIDDLE OF THE VIEW).
** "not_object": IT IS NOT ONE.
*/
async function
	object_import_path(path, point)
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
			types_load();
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
					object.history = (one.history || []).concat([{at: now_text(), text: "imported"}]);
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

				map.items.push({id: uid(), kind: "object", object: root.id, x: Math.round(at.x - type.meta.size[0] / 2), y: Math.round(at.y - type.meta.size[1] / 2), w: type.meta.size[0], h: type.meta.size[1]});
			}
		}
	);

	if (root)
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

	const	columns = ["name", "type", "where"].concat(Object.keys(keys).filter(function(key) { return (key !== "user"); }));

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

/* ******************************* DRAWER ******************************* */

function
	drawer_draw()
{
	const	query = drawer_search.value.trim().toLowerCase();

	drawer_list.innerHTML = "";

	if (!app.doc)
		return ;

	const	entries = app.doc.drawer
		.filter(function(entry) { return (!query || ((entry.title || "") + " " + (entry.text || "")).toLowerCase().indexOf(query) >= 0); })
		.sort(function(a, b) { return (String(b.modified).localeCompare(String(a.modified))); });

	if (!entries.length)
	{
		drawer_list.appendChild(el("p", "muted", t(310)));
		return ;
	}

	entries.forEach(
		function(entry)
		{
			const	node = el("div", "doc_card");
			const	meta = el("div", "doc_meta");
			const	file = entry.file ? app.doc.files[entry.file] : null;

			node.appendChild(el("h3", null, entry.title || t(311)));
			node.appendChild(el("p", null, entry.text || (file ? file.name : "")));
			meta.appendChild(el("span", "pill quiet", date_text(entry.modified)));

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
			node.addEventListener("click", function() { drawer_open(entry); });
			drawer_list.appendChild(node);
		}
	);
}

function
	drawer_new_note()
{
	var		entry = null;

	change(
		function()
		{
			entry = {id: uid(), title: t(312), text: "", file: null, links: [], created: now_text(), modified: now_text()};
			app.doc.drawer.push(entry);
		}
	);
	drawer_open(entry);
}

async function
	drawer_add_file(path)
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
			app.doc.drawer.push({id: uid(), title: data.name.replace(/\.[^.]+$/, ""), text: "", file: data.id, links: [], created: now_text(), modified: now_text()});
		}
	);
}

/* ONE ENTRY: ITS TITLE, TEXT, FILE AND THE OBJECTS IT IS ABOUT */
function
	drawer_open(entry)
{
	const	body = el("div", "stack");
	const	title = el("input", "input");
	const	text = el("textarea", "input");
	const	links = el("div", "doc_meta");
	const	file = entry.file ? app.doc.files[entry.file] : null;

	title.value = entry.title || "";
	text.value = entry.text || "";
	text.style.minHeight = "260px";
	title.disabled = app.readonly;
	text.disabled = app.readonly;
	body.appendChild(title);
	body.appendChild(text);

	if (file)
	{
		const	row = el("div", "file_row");

		row.innerHTML = icon("file");
		row.appendChild(el("span", null, file.name));
		row.appendChild(el("small", null, size_text(file.size)));
		row.appendChild(button("icon_button small", "down", null, function() { file_save_out(file.id); }));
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
	modal_open({
		title: t(300),
		body: body,
		big: false,
		buttons: app.readonly ? [] : [
			{text: t(315), kind: "danger", icon: "trash", run: function() { modal_close(); change(function() { app.doc.drawer = app.doc.drawer.filter(function(one) { return (one.id !== entry.id); }); }); }},
			{text: t(902), kind: "primary", run: function() { modal_close(); }}
		],
		on_close: function()
		{
			if (app.readonly)
				return ;

			if (title.value !== entry.title || text.value !== entry.text)
			{
				change(
					function()
					{
						entry.title = title.value;
						entry.text = text.value;
						entry.modified = now_text();
					}
				);
			}
			else
				render_all();
		}
	});
	modal_layer.querySelector(".modal").style.width = "720px";
}

/* ******************************* TYPES ******************************** */

function
	types_draw()
{
	const	query = type_search.value.trim().toLowerCase();

	type_grid.innerHTML = "";
	app.type_list
		.filter(function(type) { return (!query || local(type.meta.name).toLowerCase().indexOf(query) >= 0 || type.meta.id.indexOf(query) >= 0); })
		.sort(function(a, b) { return (CATEGORIES.indexOf(a.meta.category) - CATEGORIES.indexOf(b.meta.category) || local(a.meta.name).localeCompare(local(b.meta.name))); })
		.forEach(
			function(type)
			{
				const	node = el("div", "type_card");
				const	row = el("div", "row");

				node.innerHTML = type_icon(type.meta.id);
				node.appendChild(el("b", null, local(type.meta.name)));
				node.appendChild(el("small", null, category_name(type.meta.category) + " · " + t(501 + 10, type.meta.fields.length) + (type.builtin ? "" : " · " + t(512))));
				row.appendChild(button("button", "down", t(513), function() { type_export(type); }));

				if (!type.builtin && !app.readonly)
					row.appendChild(button("icon_button", "trash", null, function() { change(function() { delete app.doc.types[type.meta.id]; types_load(); }); }));

				node.appendChild(row);
				type_grid.appendChild(node);
			}
		);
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

function
	settings_draw()
{
	const	settings = (app.state && app.state.settings) || {};
	const	general = card(t(610));
	const	project = card(t(630));
	const	about = card(t(640));
	const	language = el("select", "input");

	settings_body.innerHTML = "";
	[["", 611], ["en", 612], ["tr", 613]].forEach(
		function(pair)
		{
			const	option = el("option", null, t(pair[1]));

			option.value = pair[0];
			language.appendChild(option);
		}
	);
	language.value = settings.language || "";
	language.style.width = "160px";
	language.addEventListener(
		"change",
		async function()
		{
			app.state = await window.qp.setting("language", language.value);
			lang_choose();
			render_all();
		}
	);
	const	look = card(t(1140));
	const	theme = el("select", "input");

	[["system", 1141], ["dark", 1142], ["light", 1143]].forEach(
		function(pair)
		{
			const	option = el("option", null, t(pair[1]));

			option.value = pair[0];
			theme.appendChild(option);
		}
	);
	theme.value = app.page.theme || "system";
	theme.style.width = "160px";
	theme.addEventListener("change", function() { app.page.theme = theme.value; page_save(); look_apply(); });
	look.appendChild(setting_row(t(614), null, language));
	look.appendChild(setting_row(t(1144), null, theme));
	look.appendChild(setting_row(t(615), t(616), switch_control(settings.glass !== false, async function(on) { app.state = await window.qp.setting("glass", on ? "1" : "0"); look_apply(); })));
	look.appendChild(setting_row(t(1145), t(1146), switch_control(app.page.motion !== false, function(on) { app.page.motion = on; page_save(); look_apply(); })));
	general.appendChild(setting_row(t(617), t(618), switch_control(settings.updates !== false, async function(on) { app.state = await window.qp.setting("updates", on ? "1" : "0"); })));
	general.appendChild(setting_row(t(619), null, button("button", "down", t(619), update_check)));
	if (app.doc)
		project.appendChild(icon_row());

	project.appendChild(setting_row(t(631), app.path || "", el("span")));
	project.appendChild(setting_row(t(632), t(633), el("span", "pill quiet", "10")));
	project.appendChild(setting_row(t(634), t(635), switch_control(!!app.page.file_preview, function(on) { app.page.file_preview = on; page_save(); })));
	about.appendChild(setting_row("Quantum Plan", t(641, (app.state && app.state.version) || "?"), button("button", "web", "GitHub", function() { send("app:github"); })));
	about.appendChild(setting_row(t(642), t(643), button("button", null, t(644), function() { send("app:devtools"); })));
	about.appendChild(el("p", "muted", "© 2026 Teoman Deniz · Maximum Tension"));
	var		protection = card(t(1000));
	const	protection_box = el("div");

	protection.appendChild(protection_box);

	if (app.doc)
		protect_card_fill(protection_box);
	else
		protection = null;

	[look, general, protection, project, about].forEach(function(node) { if (node) settings_body.appendChild(node); });
}

async function
	update_check()
{
	toast(t(645));

	const	result = await window.qp.update_check();

	if (result && result.result === 1)
	{
		const	go = await ask(t(646), t(647, result.tag), [{text: t(901), value: false}, {text: t(648), value: true, kind: "primary"}]);

		if (go && await project_close_asked())
			send("app:restart");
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
*/
function
	palette_open(on_pick)
{
	/* SEARCHING EVERYTHING HAPPENS IN THE TITLE BAR NOW; THIS BOX ONLY PICKS */
	if (!on_pick)
	{
		search_focus();
		return ;
	}

	const	body = el("div", "stack");
	const	input = el("input", "input");
	const	list = el("div", "palette_list");
	var		results = [];
	var		active = 0;

	input.placeholder = t(14);
	body.appendChild(input);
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

				if (query && object_matches(object, query))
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
					if (query && ((entry.title || "") + " " + (entry.text || "")).toLowerCase().indexOf(query.toLowerCase()) >= 0)
						results.push({kind: "doc", label: entry.title, sub: t(300), icon: icon("file"), run: function() { view_show("drawer"); drawer_open(entry); }});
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
			if (((entry.title || "") + " " + (entry.text || "")).toLowerCase().indexOf(lower) >= 0)
				results.push({label: entry.title, sub: t(300), icon: icon("file"), run: function() { view_show("drawer"); drawer_open(entry); }});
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
}

function
	views_start()
{
	DOM.GET.ID("map_add").addEventListener("click", function() { if (!app.readonly) map_add(); });
	library_search.addEventListener("input", library_draw);
	object_search.addEventListener("input", objects_draw);
	drawer_search.addEventListener("input", drawer_draw);
	type_search.addEventListener("input", types_draw);
	DOM.GET.ID("object_add").addEventListener("click", function() { if (!app.readonly) object_add(); });
	DOM.GET.ID("object_csv").addEventListener("click", objects_csv);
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
