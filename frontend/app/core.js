/******************************************************************************\
# JS - core                                      #       Maximum Tension       #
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
** THE PROJECT ITSELF: ITS DATA (app.doc), THE TYPES, UNDO AND REDO, AND THE
** TEXTS. EVERYTHING ON A MAP IS AN OBJECT OF A TYPE; A MAP ONLY SAYS WHERE
** IT STANDS. ONE OBJECT CAN STAND ON SEVERAL MAPS, OR ON NONE (IN STOCK, OR
** INSIDE ANOTHER ONE: A RAM STICK IN A PC).
*/

const	DOC_FORMAT = 1;
const	HISTORY_LIMIT = 80;

const	app = {
	state: null, /* WHAT MAIN.C SAYS: SETTINGS, VERSION, GLASS */
	page: {inway: "", recent: [], file_preview: false}, /* ONLY THE PAGE READS IT */
	doc: null,
	path: null,
	readonly: false,
	dirty: false,
	map_id: null,
	view: "map",
	lang: "en",
	types: {},
	type_list: [],
	undo: [],
	redo: [],
	locked_path: null
};

/* ******************************* TEXTS ******************************** */

/* THE TEXT OF A KEY IN THE PAGE'S LANGUAGE, {0} {1} FILLED IN */
function
	t(key)
{
	const	table = lang_table[app.lang] || lang_table.en;
	var		text = table[key];
	var		index;

	if (typeof(text) === "undefined")
		text = lang_table.en[key];

	if (typeof(text) === "undefined")
		return ("#" + key);

	for (index = 1; index < arguments.length; index++)
		text = text.split("{" + (index - 1) + "}").join(String(arguments[index]));

	return (text);
}

/* A {"en": .., "tr": ..} OBJECT (FROM A TYPE FILE) IN THE PAGE'S LANGUAGE */
function
	local(value)
{
	if (value === null || typeof(value) === "undefined")
		return ("");

	if (typeof(value) === "string")
		return (value);

	return (value[app.lang] || value.en || "");
}

function
	apply_lang()
{
	document.documentElement.lang = app.lang;
	document.querySelectorAll("[data-lang]").forEach(
		function(node)
		{
			node.textContent = t(Number(node.dataset.lang));
		}
	);
	document.querySelectorAll("[data-lang-title]").forEach(
		function(node)
		{
			node.title = t(Number(node.dataset.langTitle));
		}
	);
	document.querySelectorAll("[data-lang-placeholder]").forEach(
		function(node)
		{
			node.placeholder = t(Number(node.dataset.langPlaceholder));
		}
	);
}

/* ****************************** HELPERS ******************************* */

/* A SHORT RANDOM ID: 12 LETTERS AND DIGITS */
function
	uid()
{
	const	letters = "abcdefghijklmnopqrstuvwxyz0123456789";
	const	bytes = new Uint8Array(12);
	var		text = "";
	var		index;

	crypto.getRandomValues(bytes);

	for (index = 0; index < bytes.length; index++)
		text += letters[bytes[index] % letters.length];

	return (text);
}

function
	now_text()
{
	return (new Date().toISOString());
}

function
	clamp(value, min, max)
{
	if (value < min)
		return (min);

	if (value > max)
		return (max);

	return (value);
}

function
	escape_html(text)
{
	return (
		String(text === null || typeof(text) === "undefined" ? "" : text)
			.replace(/&/g, "&amp;")
			.replace(/</g, "&lt;")
			.replace(/>/g, "&gt;")
			.replace(/"/g, "&quot;")
	);
}

function
	size_text(bytes)
{
	if (bytes < 1024)
		return (bytes + " B");

	if (bytes < 1024 * 1024)
		return ((bytes / 1024).toFixed(1) + " KB");

	if (bytes < 1024 * 1024 * 1024)
		return ((bytes / 1024 / 1024).toFixed(1) + " MB");

	return ((bytes / 1024 / 1024 / 1024).toFixed(1) + " GB");
}

function
	date_text(iso)
{
	if (!iso)
		return ("");

	const	date = new Date(iso);

	if (isNaN(date.getTime()))
		return (String(iso));

	return (date.toLocaleDateString(app.lang === "tr" ? "tr-TR" : "en-GB"));
}

/* DAYS FROM TODAY TO A "YYYY-MM-DD" DATE (NEGATIVE: PAST), OR null */
function
	days_until(value)
{
	if (!value)
		return (null);

	const	date = new Date(value + "T00:00:00");
	const	today = new Date();

	if (isNaN(date.getTime()))
		return (null);

	today.setHours(0, 0, 0, 0);
	return (Math.round((date - today) / 86400000));
}

/* ******************************* TYPES ******************************** */

/*
** A TYPE FILE IS AN SVG. ITS <metadata> HOLDS THE TYPE AS JSON, THE REST IS
** ITS PICTURE. IT IS PUT INTO THE PAGE AS IT IS, SO IT IS CLEANED FIRST:
** NO SCRIPTS, NO EVENT ATTRIBUTES, NO LINKS OUT OF THE FILE, NO <style>
** (WHICH WOULD CHANGE THE WHOLE PAGE).
*/
const	SVG_ALLOWED = [
	"svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline",
	"polygon", "text", "tspan", "defs", "lineargradient", "radialgradient",
	"stop", "clippath", "mask", "use", "title", "desc", "symbol"
];

function
	svg_clean(node)
{
	var		index;

	for (index = node.children.length - 1; index >= 0; index--)
	{
		const	child = node.children[index];

		if (SVG_ALLOWED.indexOf(child.tagName.toLowerCase()) < 0)
		{
			child.remove();
			continue ;
		}

		svg_clean(child);
	}

	for (index = node.attributes.length - 1; index >= 0; index--)
	{
		const	name = node.attributes[index].name.toLowerCase();
		const	value = node.attributes[index].value;

		if (
			name.indexOf("on") === 0 ||
			((name === "href" || name === "xlink:href") && value.charAt(0) !== "#") ||
			/javascript:|url\(\s*['"]?\s*[a-z]+:/i.test(value)
		)
			node.removeAttribute(node.attributes[index].name);
	}
}

/* {meta, inner, source} FROM A TYPE FILE'S TEXT, OR null */
function
	type_parse(text)
{
	try
	{
		const	parsed = new DOMParser().parseFromString(text, "image/svg+xml");
		const	root = parsed.documentElement;
		const	data = root.querySelector("metadata#qp_type") || root.querySelector("metadata");

		if (root.tagName.toLowerCase() !== "svg" || !data)
			return (null);

		/*
		** ONLY THE JSON IN IT: OTHER TOOLS PUT THEIR OWN THINGS IN <metadata>
		** TOO (A "CONTENT CREDENTIALS" BLOCK, AN EDITOR'S RDF ...)
		*/
		const	raw = data.textContent;
		const	meta = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));

		if (!meta || typeof(meta.id) !== "string" || !/^[a-z0-9_]{1,40}$/.test(meta.id))
			return (null);

		root.querySelectorAll("metadata").forEach(function(node) { node.remove(); });
		svg_clean(root);
		meta.fields = Array.isArray(meta.fields) ? meta.fields : [];
		meta.children = Array.isArray(meta.children) ? meta.children : [];
		meta.actions = Array.isArray(meta.actions) ? meta.actions : [];
		meta.size = Array.isArray(meta.size) ? meta.size : [64, 64];
		meta.category = meta.category || "other";
		return ({
			meta: meta,
			inner: root.innerHTML,
			view: root.getAttribute("viewBox") || "0 0 64 64",
			source: text
		});
	}
	catch (error)
	{
		return (null);
	}
}

/*
** A PLAIN .svg (A PICTURE, NO TYPE IN IT): {inner, view}, CLEANED, OR null.
** WITHOUT A viewBox ITS width AND height ARE USED.
*/
function
	svg_picture(text)
{
	try
	{
		const	parsed = new DOMParser().parseFromString(text, "image/svg+xml");
		const	root = parsed.documentElement;
		var		view = root.getAttribute("viewBox");

		if (root.tagName.toLowerCase() !== "svg" || parsed.querySelector("parsererror"))
			return (null);

		if (!view)
			view = "0 0 " + (parseFloat(root.getAttribute("width")) || 64) + " " + (parseFloat(root.getAttribute("height")) || 64);

		root.querySelectorAll("metadata").forEach(function(node) { node.remove(); });
		svg_clean(root);

		if (!root.innerHTML.trim())
			return (null);

		/* FONTAWESOME AND MOST ICON SETS DRAW IN BLACK: HERE THEY TAKE THE THEME */
		return ({inner: "<g fill=\"" + (root.getAttribute("fill") || "currentColor") + "\">" + root.innerHTML + "</g>", view: view});
	}
	catch (error)
	{
		return (null);
	}
}

/* A TYPE FILE'S TEXT: META AS JSON IN <metadata>, THEN THE PICTURE */
function
	type_text(meta, picture)
{
	const	json = JSON.stringify(meta, null, 1).replace(/\]\]>/g, "]]\\u003e");

	return (
		"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"" + picture.view + "\">\n" +
		" <metadata id=\"qp_type\"><![CDATA[\n" + json + "\n ]]></metadata>\n" +
		picture.inner + "\n</svg>\n"
	);
}

/* THE BUILT-IN TYPES, THEN THE PROJECT'S OWN (WHICH MAY REPLACE ONE) */
function
	types_load()
{
	app.types = {};
	qp_builtin_types.forEach(
		function(text)
		{
			const	type = type_parse(text);

			if (type)
			{
				type.builtin = true;
				app.types[type.meta.id] = type;
			}
		}
	);

	if (app.doc && app.doc.types)
	{
		Object.keys(app.doc.types).forEach(
			function(id)
			{
				const	type = type_parse(app.doc.types[id]);

				if (type)
				{
					type.builtin = false;
					app.types[type.meta.id] = type;
				}
			}
		);
	}

	app.type_list = Object.keys(app.types).map(
		function(id)
		{
			return (app.types[id]);
		}
	);
}

/* THE TYPE OF AN ID; AN UNKNOWN ONE (FROM A NEWER PROJECT) STILL DRAWS */
function
	type_of(id)
{
	if (app.types[id])
		return (app.types[id]);

	return ({
		meta: {
			id: id,
			name: {en: id},
			category: "other",
			fields: [],
			children: [],
			actions: [],
			size: [64, 64],
			placeable: true
		},
		inner: "<rect x=\"8\" y=\"8\" width=\"48\" height=\"48\" rx=\"8\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\" stroke-dasharray=\"6 5\"/>",
		view: "0 0 64 64",
		builtin: true
	});
}

/* THE TYPE'S PICTURE AS AN <svg> TEXT */
function
	type_icon(id, extra)
{
	const	type = type_of(id);

	return (
		"<svg viewBox=\"" + type.view + "\" " + (extra || "") + ">" +
		type.inner + "</svg>"
	);
}

/*
** THE PICTURE OF ONE OBJECT: ITS TYPE'S, BUT A GROUP SHOWS WHAT IS IN IT,
** SMALL (UP TO FOUR). {view, inner, key}: KEY CHANGES WHEN IT MUST BE DRAWN
** AGAIN.
*/
function
	object_art(object)
{
	const	type = type_of(object ? object.type : "");

	if (!object || !type.meta.group)
		return ({view: type.view, inner: type.inner, key: object ? object.type : ""});

	const	kids = object_children(object.id).slice(0, 4);
	const	cells = [
		[],
		[[12, 12, 40]],
		[[5, 19, 26], [33, 19, 26]],
		[[6, 6, 24], [34, 6, 24], [20, 34, 24]],
		[[6, 6, 24], [34, 6, 24], [6, 34, 24], [34, 34, 24]]
	][kids.length];
	var		inner = "<rect x=\"2.5\" y=\"2.5\" width=\"59\" height=\"59\" rx=\"10\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-dasharray=\"5 4\" opacity=\".5\"/>";

	if (!kids.length)
		return ({view: type.view, inner: type.inner, key: "group:"});

	kids.forEach(
		function(kid, index)
		{
			const	kid_type = type_of(kid.type);
			const	cell = cells[index];

			inner += "<svg x=\"" + cell[0] + "\" y=\"" + cell[1] + "\" width=\"" + cell[2] + "\" height=\"" + cell[2] + "\" viewBox=\"" + kid_type.view + "\">" + kid_type.inner + "</svg>";
		}
	);
	return ({view: "0 0 64 64", inner: inner, key: "group:" + kids.map(function(kid) { return (kid.type); }).join(",")});
}

/* THE SAME, AS AN <svg> TEXT FOR LISTS AND CARDS */
function
	object_icon(object, extra)
{
	const	art = object_art(object);

	return ("<svg viewBox=\"" + art.view + "\" " + (extra || "") + ">" + art.inner + "</svg>");
}

const	CATEGORIES = [
	"computers", "servers", "network", "devices", "factory", "furniture",
	"people", "components", "other"
];

function
	category_name(id)
{
	const	index = CATEGORIES.indexOf(id);

	if (index < 0)
		return (id);

	return (t(50 + index));
}

/* ****************************** THE DOC ******************************* */

function
	doc_new(name)
{
	const	map_id = uid();

	return ({
		format: DOC_FORMAT,
		name: name,
		created: now_text(),
		modified: now_text(),
		types: {},
		objects: {},
		maps: [{id: map_id, name: t(700), kind: "network", items: [], links: []}],
		files: {},
		drawer: [],
		counters: {}
	});
}

/* AN OLDER OR PARTLY BROKEN DOC GETS WHAT IT IS MISSING */
function
	doc_repair(doc)
{
	doc.types = doc.types || {};
	doc.objects = doc.objects || {};
	doc.maps = Array.isArray(doc.maps) && doc.maps.length ? doc.maps : doc_new(doc.name || "Project").maps;
	doc.files = doc.files || {};
	doc.drawer = Array.isArray(doc.drawer) ? doc.drawer : [];
	doc.counters = doc.counters || {};
	doc.maps.forEach(
		function(map)
		{
			map.items = Array.isArray(map.items) ? map.items : [];
			map.links = Array.isArray(map.links) ? map.links : [];
		}
	);
	return (doc);
}

function
	current_map()
{
	var		index;

	if (!app.doc)
		return (null);

	for (index = 0; index < app.doc.maps.length; index++)
		if (app.doc.maps[index].id === app.map_id)
			return (app.doc.maps[index]);

	app.map_id = app.doc.maps[0].id;
	return (app.doc.maps[0]);
}

function
	object_of(id)
{
	if (!app.doc || !id)
		return (null);

	return (app.doc.objects[id] || null);
}

/* A NEW OBJECT OF A TYPE: "DESKTOP PC 3", WITH ITS DEFAULT FIELD VALUES */
function
	object_new(type_id, parent)
{
	const	type = type_of(type_id);
	const	object = {
		id: uid(),
		type: type_id,
		name: "",
		parent: parent || null,
		fields: {},
		note: "",
		files: [],
		history: [{at: now_text(), text: "created"}]
	};

	app.doc.counters[type_id] = (app.doc.counters[type_id] || 0) + 1;
	object.name = local(type.meta.name) + " " + app.doc.counters[type_id];
	type.meta.fields.forEach(
		function(field)
		{
			if (typeof(field.default) !== "undefined")
				object.fields[field.key] = field.default;
		}
	);
	app.doc.objects[object.id] = object;
	return (object);
}

function
	object_children(id)
{
	return (
		Object.keys(app.doc.objects)
			.map(function(key) { return (app.doc.objects[key]); })
			.filter(function(object) { return (object.parent === id); })
	);
}

/* THE NAME TO SHOW: ITS OWN NAME, OR ITS HOSTNAME, OR ITS TYPE */
function
	object_label(object)
{
	if (!object)
		return ("?");

	return (object.name || object.fields.hostname || local(type_of(object.type).meta.name));
}

/* THE SECOND LINE UNDER AN OBJECT ON THE MAP: ITS IP, NUMBER OR HOSTNAME */
function
	object_sub(object)
{
	const	fields = object.fields || {};

	return (fields.ip || fields.number || fields.extension || fields.wan_ip || "");
}

/* EVERY MAP AN OBJECT STANDS ON */
function
	object_maps(id)
{
	return (
		app.doc.maps.filter(
			function(map)
			{
				return (map.items.some(function(item) { return (item.object === id); }));
			}
		)
	);
}

/* DELETES AN OBJECT, WHAT IS INSIDE IT, AND ITS PLACES AND LINKS ON MAPS */
function
	object_delete(id)
{
	object_children(id).forEach(
		function(child)
		{
			object_delete(child.id);
		}
	);
	app.doc.maps.forEach(
		function(map)
		{
			const	gone = map.items
				.filter(function(item) { return (item.object === id); })
				.map(function(item) { return (item.id); });

			map.items = map.items.filter(function(item) { return (gone.indexOf(item.id) < 0); });
			map.links = map.links.filter(
				function(link)
				{
					return (gone.indexOf(link.from) < 0 && gone.indexOf(link.to) < 0);
				}
			);
		}
	);
	delete app.doc.objects[id];
}

/* "Created", "Moved to Accounting" ... ON THE OBJECT'S TIMELINE */
function
	object_note_history(object, text)
{
	object.history = object.history || [];
	object.history.push({at: now_text(), text: text});

	if (object.history.length > 200)
		object.history.splice(0, object.history.length - 200);
}

/*
** A TYPE'S TEXT WITH FIELDS IN IT: "{hostname|ip}" IS THE HOSTNAME, OR THE
** IP WHEN THERE IS NONE; "{web_url|https://{ip}}" A WHOLE TEXT WITH A FIELD
** INSIDE; "{parent.hostname}" A FIELD OF THE OBJECT IT IS IN. "" WHEN A
** NEEDED FIELD IS EMPTY.
*/
function
	fill_template(text, object)
{
	var		result = "";
	var		at = 0;

	while (at < text.length)
	{
		const	open = text.indexOf("{", at);

		if (open < 0)
		{
			result += text.slice(at);
			break ;
		}

		result += text.slice(at, open);

		var		depth = 0;
		var		end = open;

		for (; end < text.length; end++)
		{
			if (text[end] === "{")
				depth++;
			else if (text[end] === "}" && --depth === 0)
				break ;
		}

		const	value = fill_choices(text.slice(open + 1, end), object);

		if (value === "")
			return ("");

		result += value;
		at = end + 1;
	}

	return (result);
}

function
	fill_choices(inside, object)
{
	const	choices = [];
	var		depth = 0;
	var		start = 0;
	var		index;

	for (index = 0; index <= inside.length; index++)
	{
		if (index === inside.length || (inside[index] === "|" && depth === 0))
		{
			choices.push(inside.slice(start, index));
			start = index + 1;
		}
		else if (inside[index] === "{")
			depth++;
		else if (inside[index] === "}")
			depth--;
	}

	for (index = 0; index < choices.length; index++)
	{
		const	choice = choices[index];
		var		value = "";

		if (choice.indexOf("{") >= 0 || choice.indexOf(":") >= 0)
			value = fill_template(choice, object);
		else if (choice.indexOf("parent.") === 0)
		{
			const	parent = object_of(object.parent);

			value = parent ? String(parent.fields[choice.slice(7)] || "") : "";
		}
		else
			value = String(object.fields[choice] || "");

		if (value !== "")
			return (value);
	}

	return ("");
}

/* *************************** UNDO AND REDO **************************** */

/*
** BEFORE EVERY CHANGE THE WHOLE DOC IS KEPT AS TEXT (A PROJECT IS SMALL).
** change() IS THE ONE WAY TO CHANGE IT: IT KEEPS, CHANGES, MARKS IT AS NOT
** SAVED AND DRAWS AGAIN.
*/
function
	history_keep()
{
	app.undo.push(JSON.stringify({doc: app.doc, map: app.map_id}));

	if (app.undo.length > HISTORY_LIMIT)
		app.undo.shift();

	app.redo = [];
}

function
	change(work, keep)
{
	if (!app.doc || app.readonly)
		return ;

	if (keep !== false)
		history_keep();

	work();
	mark_dirty();
	render_all();
}

function
	mark_dirty()
{
	app.dirty = true;
	app.doc.modified = now_text();
	show_title();
}

function
	history_step(from, to)
{
	if (!from.length || app.readonly)
		return ;

	to.push(JSON.stringify({doc: app.doc, map: app.map_id}));

	const	state = JSON.parse(from.pop());

	app.doc = state.doc;
	app.map_id = state.map;
	types_load();
	editor_selection_clean();
	mark_dirty();
	render_all();
}

function
	undo()
{
	history_step(app.undo, app.redo);
}

function
	redo()
{
	history_step(app.redo, app.undo);
}

/* THE FILE IDS THE DOC STILL USES: THE OTHERS ARE DROPPED WHEN IT IS SAVED */
function
	doc_file_ids()
{
	const	used = {};

	Object.keys(app.doc.objects).forEach(
		function(id)
		{
			(app.doc.objects[id].files || []).forEach(function(file) { used[file] = true; });
			(app.doc.objects[id].photos || []).forEach(function(file) { used[file] = true; });
		}
	);
	app.doc.drawer.forEach(
		function(entry)
		{
			if (entry.file)
				used[entry.file] = true;
		}
	);
	return (Object.keys(used));
}
