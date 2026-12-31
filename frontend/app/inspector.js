/******************************************************************************\
# JS - inspector                                 #       Maximum Tension       #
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
** THE CARDS ON THE RIGHT OF THE MAP, AND THE OBJECT WINDOW A DOUBLE CLICK
** OPENS: THE OBJECT, WHAT IT CAN DO (ITS TYPE'S ACTIONS), ITS FIELDS, WHAT
** IS INSIDE IT (EACH ONE OPENS THE SAME WAY: OBJECTS IN OBJECTS), ITS
** LINKS, NOTES, FILES AND HISTORY.
*/

const	inspector_box = DOM.GET.ID("inspector");

/* ****************************** ACTIONS ******************************* */

/*
** RUNS ONE ACTION OF A TYPE ON AN OBJECT. ITS TEXTS ARE FILLED FROM THE
** OBJECT'S FIELDS ("{hostname|ip}"); AN EMPTY ONE SAYS WHICH FIELD IS MISSING.
*/
async function
	action_run(object, action)
{
	var		answer = null;

	if (action.run === "rdp")
	{
		const	target = fill_template(action.target || "{ip|hostname}", object);

		if (!target)
		{
			toast(t(810), "error");
			return ;
		}

		answer = await call("launch.rdp", {target: target});
	}
	else if (action.run === "url")
	{
		const	url = fill_template(action.url || "https://{ip}", object);

		if (!url)
		{
			toast(t(811), "error");
			return ;
		}

		answer = await call("launch.url", {url: url});
	}
	else if (action.run === "folder")
	{
		const	path = fill_template(action.path || "\\\\{hostname|ip}", object);

		if (!path)
		{
			toast(t(810), "error");
			return ;
		}

		answer = await call("launch.folder", {path: path});
	}
	else if (action.run === "command")
	{
		const	program = fill_template(action.program || "", object);
		const	line = fill_template(action.args || "", object);

		if (!program || (action.args && !line))
		{
			toast(t(1110), "error");
			return ;
		}

		if (!(await command_trusted(action, program, line)))
			return ;

		answer = await call("launch.command", {program: program, args: line});
	}
	else
	{
		toast(t(812, action.run), "error");
		return ;
	}

	if (answer && !answer.ok)
		toast_answer(answer);
}

/*
** A COMMAND RUNS A PROGRAM, AND A PROJECT FILE CAN COME FROM SOMEONE ELSE:
** BEFORE THE FIRST RUN OF A COMMAND THE WHOLE LINE IS SHOWN. "ALWAYS" IS
** KEPT ON THIS PC (THE PAGE'S SETTINGS) FOR THAT PROGRAM AND ITS TEMPLATE.
*/
async function
	command_trusted(action, program, line)
{
	const	key = (action.program || "") + "\n" + (action.args || "");
	const	trusted = app.page.trusted_commands || [];

	if (trusted.indexOf(key) >= 0)
		return (true);

	const	choice = await ask(
		t(1111),
		t(1112, program + (line ? " " + line : "")),
		[
			{text: t(901), value: null},
			{text: t(1113), value: "once"},
			{text: t(1114), value: "always", kind: "primary"}
		]
	);

	if (choice === "always")
	{
		app.page.trusted_commands = trusted.concat([key]).slice(-200);
		page_save();
	}

	return (choice !== null);
}

/* THE TYPE'S ACTIONS, THEN THE OBJECT'S OWN */
function
	object_actions(object)
{
	if (!object)
		return ([]);

	return (type_of(object.type).meta.actions.concat(object.actions || []).map(action_old));
}

/*
** AN "inway" ACTION OF AN OLDER PROJECT OR TYPE IS A COMMAND NOW: THE SAME
** "INWAY -c {hostname|ip}" (INWAY IS FOUND THE SAME WAY, NEXT TO THIS APP
** OR WHERE IT WAS INSTALLED).
*/
function
	action_old(action)
{
	if (action.run !== "inway")
		return (action);

	return (Object.assign({}, action, {run: "command", program: "INWAY", args: "-c " + (action.target || "{hostname|ip}"), target: undefined}));
}

/* THE ID OF WHAT A DOUBLE CLICK RUNS: THE OBJECT'S CHOICE, ELSE THE TYPE'S */
function
	object_dblclick_id(object)
{
	if (object.dblclick)
		return (object.dblclick);

	return (type_of(object.type).meta.dblclick);
}

/* THE ACTIONS OF AN OBJECT AS MENU ITEMS */
function
	action_menu_items(object)
{
	if (!object)
		return ([]);

	return (
		object_actions(object).map(
			function(action)
			{
				return ({
					label: local(action.label),
					icon: action.icon || "open",
					run: function() { action_run(object, action); }
				});
			}
		)
	);
}

/*
** WHAT A DOUBLE CLICK DOES: THE CHOSEN ACTION, A GROUP'S SMALL BOX, OR THE
** WINDOW. AT IS WHERE IT WAS CLICKED (THE BOX OPENS THERE).
*/
function
	object_double_click(object, at)
{
	if (!object)
		return ;

	const	wanted = object_dblclick_id(object);
	const	action = object_actions(object).find(function(one) { return (one.id === wanted); });

	if (action)
		action_run(object, action);
	else if (wanted === "group" || type_of(object.type).meta.group)
		group_box_open(object, at);
	else
		object_window(object.id);
}

/* ***************************** GROUP BOX ****************************** */

const	group_box = {node: null, stack: []};

function
	group_box_close()
{
	if (group_box.node)
		group_box.node.remove();

	group_box.node = null;
	group_box.stack = [];
}

/*
** A SMALL BOX BESIDE A GROUP: WHAT IS INSIDE IT. A DOUBLE CLICK ON ONE GOES
** DEEPER WHEN IT HOLDS THINGS ITSELF (A PC: ITS RAM, CPU ...), OR DOES WHAT
** ITS OWN DOUBLE CLICK DOES.
*/
function
	group_box_open(object, at)
{
	group_box_close();
	group_box.node = el("div", "group_box");
	group_box.stack = [object.id];
	document.body.appendChild(group_box.node);

	const	x = at ? at.x : window.innerWidth / 2 - 160;
	const	y = at ? at.y : window.innerHeight / 2 - 120;

	group_box.node.style.left = Math.max(12, Math.min(x + 12, window.innerWidth - 340)) + "px";
	group_box.node.style.top = Math.max(60, Math.min(y - 20, window.innerHeight - 380)) + "px";
	group_box_draw();
	setTimeout(
		function()
		{
			document.addEventListener(
				"mousedown",
				function outside(event)
				{
					if (group_box.node && group_box.node.contains(event.target))
						return ;

					document.removeEventListener("mousedown", outside, true);

					if (!modal_is_open())
						group_box_close();
				},
				true
			);
		},
		0
	);
}

function
	group_box_draw()
{
	const	box = group_box.node;
	const	object = object_of(group_box.stack[group_box.stack.length - 1]);
	const	head = el("div", "group_head");
	const	list = el("div", "group_list");

	if (!box || !object)
	{
		group_box_close();
		return ;
	}

	box.innerHTML = "";

	if (group_box.stack.length > 1)
		head.appendChild(button("icon_button small back", "chevron", null, function() { group_box.stack.pop(); group_box_draw(); }));

	head.appendChild(el("b", null, object_label(object)));
	head.appendChild(button("icon_button small", "open", null, function() { const id = object.id; group_box_close(); object_window(id); }));
	head.appendChild(button("icon_button small", "close", null, group_box_close));
	box.appendChild(head);

	const	children = object_children(object.id);

	if (!children.length)
		list.appendChild(el("p", "muted", t(1152)));

	children.forEach(
		function(child)
		{
			const	row = el("div", "group_row");
			const	text = el("div");
			const	deeper = object_children(child.id).length > 0 || type_of(child.type).meta.group;

			row.innerHTML = object_icon(child);
			text.appendChild(el("b", null, object_label(child)));
			text.appendChild(el("small", null, object_sub(child) || child.fields.model || local(type_of(child.type).meta.name)));
			row.appendChild(text);

			if (deeper)
				row.insertAdjacentHTML("beforeend", icon("chevron"));

			/* ITS WHOLE NAME (THE ROW CUTS IT), AND ITS SECOND LINE */
			row.title = object_label(child) + "\n" + (object_sub(child) || child.fields.model || local(type_of(child.type).meta.name));
			row.draggable = true;
			row.addEventListener("dragstart", function(event) { event.dataTransfer.setData("qp/object", child.id); });
			row.addEventListener(
				"dblclick",
				function(event)
				{
					if (deeper)
					{
						group_box.stack.push(child.id);
						group_box_draw();
						return ;
					}

					group_box_close();
					object_double_click(child, {x: event.clientX, y: event.clientY});
				}
			);
			row.addEventListener(
				"contextmenu",
				function(event)
				{
					event.preventDefault();
					menu_open(event.clientX, event.clientY, action_menu_items(child).concat(["-", {label: t(800), icon: "open", run: function() { group_box_close(); object_window(child.id); }}]));
				}
			);
			list.appendChild(row);
		}
	);
	box.appendChild(list);
}

/* ******************************* FIELDS ******************************* */

/*
** A HOSTNAME: ONLY WHAT ONE MAY HAVE GETS IN, AND NOT MORE THAN ITS SYSTEM TAKES (host_rule).
** ONE THAT IS WRONG ALREADY STAYS AS IT IS, WITH A LINE THAT SAYS WHAT IS WRONG.
*/
function
	host_field(object, value, save)
{
	const	rule = host_rule(object);
	const	box = el("div", "host_field");
	const	input = box.appendChild(el("input", "input"));
	const	count = box.appendChild(el("small", "host_count"));
	const	note = box.appendChild(el("div", "host_note"));
	var		busy = false;

	function
		say(text)
	{
		note.textContent = text;
		note.hidden = !text;
		count.textContent = input.value.length + " / " + rule.most;
		count.classList.toggle("full", input.value.length >= rule.most);
	}

	/* WHAT GOT IN ANOTHER WAY (LETTERS PUT TOGETHER, FILLED IN) IS CLEANED TOO */
	function
		tidy()
	{
		return (host_clean(input.value).replace(/^-+/, "").slice(0, Math.max(rule.most, value.length)));
	}

	input.type = "text";
	input.value = value;
	input.spellcheck = false;
	input.disabled = app.readonly;
	input.addEventListener(
		"beforeinput",
		function(event)
		{
			const	data = event.data !== null && typeof(event.data) === "string" ? event.data : (event.dataTransfer ? event.dataTransfer.getData("text/plain") : null);

			/* DELETING, UNDO ... AND LETTERS STILL BEING PUT TOGETHER (THOSE ARE CHECKED AFTER) */
			if (busy || data === null || event.isComposing || event.inputType.indexOf("insert") !== 0)
				return ;

			const	room = rule.most - (input.value.length - (input.selectionEnd - input.selectionStart));
			const	clean = input.selectionStart === 0 ? host_clean(data).replace(/^-+/, "") : host_clean(data);
			const	text = clean.slice(0, Math.max(0, room));

			if (text === data)
				return ;

			event.preventDefault();

			/* NOT value =: CTRL + Z IN THE BOX STILL WORKS */
			if (text)
			{
				busy = true;
				document.execCommand("insertText", false, text);
				busy = false;
			}

			say(clean.length > text.length ? (rule.name ? t(1722, rule.most, rule.name) : t(1723, rule.most)) : (data.length !== clean.length ? t(1721) : ""));
		}
	);
	input.addEventListener("compositionend", function() { input.value = tidy(); say(""); });
	input.addEventListener(
		"input",
		function()
		{
			const	now = input.value.replace(/-$/, "");

			/* "3D-PRINTER" STARTS WITH A DIGIT: ONLY DIGITS IS SAID AT THE END */
			if (!busy)
				say(/^\d+$/.test(now) ? "" : host_problem(now, rule));
		}
	);
	input.addEventListener("change", function() { save(tidy().replace(/-+$/, "")); });
	say(host_problem(value, rule));
	return (box);
}

/* WHOSE SYSTEM IS BEING TYPED BY HAND, SO THAT ITS BOX STAYS ({ID: true}) */
const	OS_CUSTOM = {};

/*
** A PART OF ITS SYSTEM CHANGED, AND WHAT IS NOT TRUE ANY MORE THEN GOES: ANOTHER WINDOWS HAS
** ANOTHER BUILD. GIVES WHAT IT IS NOW.
*/
function
	os_put(object, now, change_of)
{
	const	next = Object.assign({}, now, change_of);
	const	list = os_version(next);
	const	target = object_of(object.id);

	if ("family" in change_of && change_of.family !== now.family)
		Object.assign(next, {v: "", edition: "", release: "", bits: "", build: "", auto: false});

	if ("v" in change_of && change_of.v !== now.v)
	{
		const	bits = list.bits || [];

		if ((list.editions || []).indexOf(next.edition) < 0)
			next.edition = "";

		if (bits.indexOf(next.bits) < 0)
			next.bits = bits.length === 1 ? bits[0] : "";

		Object.assign(next, {release: "", build: "", auto: !!list.auto});
	}

	if ("release" in change_of || "auto" in change_of)
		next.build = "";

	delete OS_CUSTOM[object.id];

	/* THE LIST CAN STILL BE OPEN AFTER THE OBJECT WENT AWAY */
	if (target && (target.fields.os || "") !== os_text(next))
		change(
			function()
			{
				if (os_text(next))
					target.fields.os = os_text(next);
				else
					delete target.fields.os;
			}
		);
	else
		render_all();

	return (next);
}

/* THE LIST, ONE QUESTION AFTER THE OTHER, WHERE THE FIRST ONE WAS; ESC OR A CLICK BESIDE IT ENDS IT */
function
	os_ask(object, now, step, x, y)
{
	const	list = os_version(now);
	const	own = app.doc.os_icons || {};
	const	signs = step === "v" && os_family(now.family).versions.some(function(one) { return (!!own[now.family + ":" + one.v]); });
	var		items = [];
	var		next = "";

	function
		answer(label, change_of)
	{
		items.push({label: label, icon: signs ? os_icon({family: now.family, v: change_of.v}) : null, run: function() { os_ask(object, os_put(object, now, change_of), next, x, y); }});
	}

	if (step === "v")
	{
		next = "edition";
		os_family(now.family).versions.forEach(function(one) { answer(one.v, {v: one.v}); });
	}
	else if (step === "edition")
	{
		next = "release";
		(list.editions || []).forEach(function(one) { answer(one, {edition: one}); });
	}
	else if (step === "release")
	{
		next = "bits";

		if (list.auto)
		{
			answer(t(1713), {auto: true, release: ""});
			items.push("-");
		}

		if (list.services)
			answer(t(1716), {release: ""});

		(list.services || list.releases || []).forEach(function(one) { answer(one, {auto: false, release: one}); });
	}
	else if (step === "bits")
	{
		if ((list.bits || []).length > 1)
			list.bits.forEach(function(one) { answer(one, {bits: one}); });
	}
	else
		return ;

	/* NOTHING TO CHOOSE HERE: THE NEXT ONE */
	if (items.length)
		menu_open(x, y, items);
	else
		os_ask(object, now, next, x, y);
}

/* A PICTURE FILE AS A SYSTEM'S ICON: {src, plain}, OR null AFTER SAYING WHY */
async function
	os_icon_read(path)
{
	const	name = path.split(/[\\/]/).pop();
	const	drawn = /\.svg$/i.test(name);
	const	read = await call(drawn ? "disk.read_text" : "disk.read_picture", {path: path});
	const	picture = new Image();
	var		out = null;

	if (!read.ok)
	{
		toast_answer(read);
		return (null);
	}

	try
	{
		if (drawn)
		{
			const	bytes = new TextEncoder().encode(read.data);
			const	src = "data:image/svg+xml;base64," + btoa(Array.from(bytes, function(byte) { return (String.fromCharCode(byte)); }).join(""));
			const	paints = (read.data.match(/(?:fill|stroke|stop-color)\s*[=:]\s*["']?\s*[^"';\s>]+/gi) || []).filter(function(one) { return (!/[=:]\s*["']?\s*(?:none|currentcolor|inherit|transparent|black|#0{3}(?:0{3})?)$/i.test(one)); });

			/* ONLY BLACK, OR NO COLOUR SAID: A SHAPE, IT WOULD NOT BE SEEN ON A DARK WINDOW */
			if (bytes.length < 200000)
				out = {src: src, plain: !paints.length && !/<image\b/i.test(read.data)};

			picture.src = src;
			await picture.decode();
		}
		else
		{
			const	canvas = document.createElement("canvas");

			picture.src = "data:image/" + name.split(".").pop().toLowerCase().replace("jpg", "jpeg").replace("ico", "x-icon") + ";base64," + read.data;
			await picture.decode();

			const	scale = Math.min(64 / picture.naturalWidth, 64 / picture.naturalHeight);

			canvas.width = 64;
			canvas.height = 64;
			canvas.getContext("2d").imageSmoothingQuality = "high";
			canvas.getContext("2d").drawImage(picture, (64 - picture.naturalWidth * scale) / 2, (64 - picture.naturalHeight * scale) / 2, picture.naturalWidth * scale, picture.naturalHeight * scale);
			out = {src: canvas.toDataURL("image/png"), plain: false};
		}
	}
	catch (error)
	{
		out = null;
	}

	if (!out)
		toast(t(1753, name), "error");

	return (out);
}

/* FILES AS THE ICONS OF SYSTEMS: OF key, OR (key "") EACH OF THE ONE ITS NAME SAYS */
async function
	os_icons_take(paths, key)
{
	const	found = {};
	const	lost = [];

	for (const path of paths)
	{
		const	to = key && paths.length === 1 ? key : os_from_file(path);
		const	own = to ? await os_icon_read(path) : null;

		if (own)
			found[to] = own;
		else if (!to)
			lost.push(path.split(/[\\/]/).pop());
	}

	if (Object.keys(found).length)
		change(function() { app.doc.os_icons = Object.assign({}, app.doc.os_icons, found); });

	if (lost.length)
		toast(t(1752, lost.slice(0, 5).join(", ")), "error");

	if (os_icons_window.draw)
		os_icons_window.draw();
}

/* EVERY SYSTEM WITH ITS ICON: A CLICK PICKS A FILE FOR IT, FILES DROPPED HERE GO WHERE THEIR NAMES SAY */
function
	os_icons_window()
{
	const	body = el("div", "stack");
	const	list = el("div", "stack");

	body.dataset.drop = "os";
	body.dataset.object = "";
	body.appendChild(el("p", "muted", t(1750)));
	body.appendChild(list);

	function
		tile(grid, family, v)
	{
		const	key = family.id + (v ? ":" + v : "");
		const	own = (app.doc.os_icons || {})[key];
		const	node = grid.appendChild(button("os_tile" + (own ? " given" : ""), os_icon({family: family.id, v: v}), v || family.name, async function()
		{
			const	path = await window.qp.browse("open", t(1749));

			if (path)
				os_icons_take([path], key);
		}));

		node.dataset.drop = "os";
		node.dataset.object = key;
		node.title = v || family.name;

		if (!own)
			return ;

		const	off = node.appendChild(el("span", "os_off"));

		off.innerHTML = icon("close");
		off.title = t(1751);
		off.addEventListener(
			"click",
			function(event)
			{
				event.stopPropagation();
				change(function() { const icons = Object.assign({}, app.doc.os_icons); delete icons[key]; app.doc.os_icons = icons; });
				draw();
			}
		);
	}

	function
		draw()
	{
		list.innerHTML = "";
		OS_LIST.forEach(
			function(family)
			{
				const	grid = list.appendChild(el("div", "os_tiles"));

				tile(grid, family, "");
				family.versions.forEach(function(one) { tile(grid, family, one.v); });
			}
		);
	}

	draw();
	os_icons_window.draw = draw;
	modal_open({title: t(1749).replace(/ \.\.\.$/, ""), body: body, big: true, buttons: [{text: t(902), kind: "primary", run: function() { modal_close(); }}], on_close: function() { os_icons_window.draw = null; render_all(); }});
}

/*
** THE OPERATING SYSTEM: A BUTTON WITH ITS PICTURE OPENS THE LIST, WHICH GOES ON WITH ITS VERSION,
** EDITION AND SERVICE PACK OR RELEASE. UNDER IT EACH OF THEM CAN BE CHANGED. A WINDOWS THAT
** UPDATES ITSELF HAS NO RELEASE TO KEEP UP: AUTO UPDATE OFF, AND IT IS TYPED ("26H2").
*/
function
	os_field(object, value, save)
{
	const	os = os_parse(value);
	const	custom = !!OS_CUSTOM[object.id] || os.family === "custom";
	const	family = custom ? null : os_family(os.family);
	const	version = os_version(os);
	const	box = el("div", "os_field");
	const	pick = box.appendChild(button("input os_pick", custom ? "os_custom" : os_icon(os), custom ? t(1710) : (family ? family.name : t(1709))));
	const	rest = el("div", "os_rest");

	function
		put(change_of)
	{
		os_put(object, os, change_of);
	}

	function
		part(label, node, now, on_change)
	{
		const	wrap = rest.appendChild(el("label", "os_part"));

		wrap.appendChild(el("span", null, label));
		wrap.appendChild(node);
		node.value = now;
		node.disabled = app.readonly;
		node.addEventListener("change", function() { on_change(node.value.replace(/[(),]/g, " ").replace(/\s+/g, " ").trim()); });
		return (wrap);
	}

	function
		choice(label, now, options, on_change)
	{
		const	node = el("select", "input");

		node.appendChild(el("option", null, "\u2014")).value = "";
		options.concat(now && options.indexOf(now) < 0 ? [now] : []).forEach(function(one) { node.appendChild(el("option", null, one)).value = one; });
		part(label, node, now, on_change);
	}

	function
		typed(label, now, hint, options, on_change)
	{
		const	node = el("input", "input");
		const	wrap = part(label, node, now, on_change);

		node.placeholder = hint;

		if (options.length)
		{
			const	list = wrap.appendChild(el("datalist"));

			list.id = "os_list_" + object.id;
			options.forEach(function(one) { list.appendChild(el("option")).value = one; });
			node.setAttribute("list", list.id);
		}
	}

	pick.disabled = app.readonly;
	pick.title = value;
	pick.addEventListener(
		"click",
		function()
		{
			const	at = pick.getBoundingClientRect();

			menu_open(
				at.left,
				at.bottom + 4,
				OS_LIST.map(
					function(one)
					{
						return ({label: one.name, icon: os_icon({family: one.id, v: ""}), run: function() { os_ask(object, os_put(object, os, {family: one.id}), "v", at.left, at.bottom + 4); }});
					}
				).concat([
					"-",
					{
						label: t(1710),
						icon: "os_custom",
						run: function()
						{
							OS_CUSTOM[object.id] = true;
							render_all();
							document.querySelectorAll(".os_custom").forEach(function(node) { node.focus(); node.select(); });
						}
					},
					{label: t(1709), icon: "os_none", run: function() { os_put(object, {family: "", text: ""}, {}); }},
					"-",
					{label: t(1749), icon: "image", run: os_icons_window}
				])
			);
		}
	);

	if (custom)
	{
		const	text = box.appendChild(el("input", "input os_custom"));

		/* ONE THAT THE LIST KNOWS IS SHOWN AS IT THEN */
		text.value = value;
		text.disabled = app.readonly;
		text.placeholder = t(1711);
		text.addEventListener("change", function() { delete OS_CUSTOM[object.id]; save(text.value.trim()); });
		return (box);
	}

	if (!family)
		return (box);

	choice(t(1712), os.v, family.versions.map(function(one) { return (one.v); }), function(v) { put({v: v}); });

	if ((version.editions || []).length || os.edition)
		choice(t(1717), os.edition, version.editions || [], function(edition) { put({edition: edition}); });

	if (version.services)
		choice(t(1715), os.release, version.services, function(release) { put({release: release}); });
	else if (typeof(version.free) === "string" || (os.release && !version.auto) || (!os.v && !family.before))
		typed(t(1719), os.release, version.free || "", [], function(release) { put({release: release}); });

	if ((version.bits || []).length || os.bits)
		choice(t(1718), os.bits, version.bits || [], function(bits) { put({bits: bits}); });

	if (version.auto)
	{
		const	wrap = rest.appendChild(el("label", "check_row os_auto"));
		const	auto = wrap.appendChild(el("input"));

		auto.type = "checkbox";
		auto.checked = os.auto;
		auto.disabled = app.readonly;
		auto.addEventListener("change", function() { put(auto.checked ? {auto: true, release: ""} : {auto: false}); });
		wrap.appendChild(el("span", null, t(1714)));

		if (!os.auto)
			typed(t(1719), os.release, version.releases[0], version.releases, function(release) { put({release: release.toUpperCase()}); });
		else if (os.release)
			rest.appendChild(el("div", "os_seen", t(1720, os.release + (os.build ? " (" + os.build + ")" : ""))));
	}

	box.appendChild(rest);
	return (box);
}

/* AN INPUT FOR ONE FIELD OF A TYPE, ALREADY WIRED TO THE OBJECT */
function
	field_input(object, field)
{
	const	value = object.fields[field.key];
	var		input;

	function
		save(new_value)
	{
		const	variant = variant_linked(object);

		if ((object.fields[field.key] || "") === new_value)
			return ;

		change(
			function()
			{
				/* THE SAME ON EVERY ONE OF ITS MODEL: THE VARIANT AND ALL OF THEM CHANGE */
				if (variant_shared(variant).indexOf(field.key) >= 0)
				{
					variant_field_set(variant, field.key, new_value);
					return ;
				}

				if (new_value === "")
					delete object.fields[field.key];
				else
					object.fields[field.key] = new_value;
			}
		);
	}

	if (field.type === "secret")
		return (vault_field(object, field));

	if (os_is_field(field))
		return (os_field(object, value || "", save));

	if (host_is_field(field))
		return (host_field(object, value || "", save));

	if (field.type === "select")
	{
		input = el("select", "input");
		input.appendChild(el("option", null, "—")).value = "";
		(field.options || []).forEach(
			function(option)
			{
				const	node = el("option", null, local(option));

				node.value = typeof(option) === "string" ? option : option.en;
				input.appendChild(node);
			}
		);
		input.value = value || "";
	}
	else if (field.type === "person" || field.type === "object")
	{
		input = el("select", "input");
		input.appendChild(el("option", null, "—")).value = "";
		Object.keys(app.doc.objects)
			.map(function(id) { return (app.doc.objects[id]); })
			.filter(function(other) { return (other.id !== object.id && (field.type !== "person" || other.type === "person")); })
			.sort(function(a, b) { return (object_label(a).localeCompare(object_label(b))); })
			.forEach(
				function(other)
				{
					const	node = el("option", null, object_label(other));

					node.value = other.id;
					input.appendChild(node);
				}
			);
		input.value = value || "";
	}
	else if (field.type === "textarea")
	{
		input = el("textarea", "input");
		input.value = value || "";
	}
	else
	{
		input = el("input", "input");
		input.type = field.type === "date" ? "date" : (field.type === "number" ? "number" : "text");
		input.value = value || "";

		if (field.type === "ip")
			input.placeholder = "192.168.1.10";
		else if (field.type === "mac")
			input.placeholder = "AA-BB-CC-DD-EE-FF";
		else if (field.hint)
			input.placeholder = local(field.hint);
	}

	input.disabled = app.readonly;
	input.addEventListener("change", function() { save(input.value.trim()); });
	return (input);
}

/*
** "SHOW ON WORKSPACE": THE NAME UNDER THESE OBJECTS ON THE MAP, OR ONLY THEIR
** PICTURE. SOME SHOW IT AND SOME DO NOT: THE BOX IS HALF CHECKED.
*/
function
	title_check(objects)
{
	const	row = el("label", "check_row title_check");
	const	box = el("input");
	const	shown = objects.filter(function(object) { return (!object.title_off); }).length;

	box.type = "checkbox";
	box.checked = shown === objects.length;
	box.indeterminate = shown > 0 && shown < objects.length;
	box.disabled = app.readonly;
	box.addEventListener(
		"change",
		function()
		{
			const	on = box.checked;

			change(
				function()
				{
					objects.forEach(
						function(object)
						{
							if (on)
								delete object.title_off;
							else
								object.title_off = true;
						}
					);
				}
			);
		}
	);
	row.title = t(1643);
	row.appendChild(box);
	row.appendChild(el("span", null, t(objects.length > 1 ? 1644 : 1642)));
	return (row);
}

/* THE FIELDS OF AN OBJECT AS LABEL / INPUT ROWS */
function
	fields_grid(object)
{
	const	grid = el("div", "fields");
	const	meta = type_of(object.type).meta;
	const	name = el("input", "input");
	const	variant = variant_linked(object);

	grid.appendChild(el("label", null, t(820)));
	name.value = object.name || "";
	name.disabled = app.readonly;
	name.addEventListener(
		"change",
		function()
		{
			change(function() { object.name = name.value.trim(); });
		}
	);
	grid.appendChild(name);

	/* ONLY WHAT STANDS ON A MAP HAS A NAME THERE */
	if (!app.viewer && app.doc.maps.some(function(map) { return (map.items.some(function(item) { return (item.object === object.id); })); }))
	{
		grid.appendChild(el("span"));
		grid.appendChild(title_check([object]));
	}

	meta.fields.forEach(
		function(field)
		{
			const	label = el("label", null, local(field.label) || field.key);
			const	input = field_input(object, field);

			label.title = local(field.label);

			/* SHARED BY EVERY ONE OF ITS MODEL: AMBER, AND IT SAYS SO */
			if (variant_shared(variant).indexOf(field.key) >= 0)
			{
				label.classList.add("shared_field");
				input.classList.add("shared");
				label.title = t(1359, local(variant.meta.name));
			}

			if (field.type === "textarea")
			{
				label.className = "wide";
				input.classList.add("wide");
			}

			if (os_is_field(field) || host_is_field(field))
				label.classList.add("tall_label");

			if (field.expiry && object.fields[field.key])
			{
				const	days = days_until(object.fields[field.key]);

				if (days !== null && days <= 60)
					label.innerHTML = escape_html(local(field.label)) + " <span class=\"pill warn\">" + escape_html(days < 0 ? t(821) : t(822, days)) + "</span>";
			}

			grid.appendChild(label);
			grid.appendChild(input);
		}
	);
	return (grid);
}

/* ******************************* CARDS ******************************** */

function
	card(title, class_name)
{
	const	node = el("div", "card " + (class_name || "plain"));

	if (title)
		node.appendChild(el("h3", "card_title", title));

	return (node);
}

/* THE HEAD CARD OF AN OBJECT: PICTURE, NAME, TYPE, FACTS AND ITS ACTIONS */
function
	object_card(object, in_window)
{
	const	type = type_of(object.type);
	const	box = card(null, "");
	const	head = el("div", "object_head");
	const	badge = el("div", "object_badge");
	const	names = el("div", "object_names");
	const	facts = el("div", "object_facts");
	const	actions = el("div", "object_actions");
	const	maps = object_maps(object.id);
	const	parent = object_of(object.parent);

	badge.innerHTML = object_icon(object);
	names.appendChild(el("div", "object_name", object_label(object)));
	names.appendChild(el("div", "object_type", local(type.meta.name)));
	head.appendChild(badge);
	head.appendChild(names);

	if (parent)
		head.appendChild(el("span", "pill quiet", t(823)));
	else if (!maps.length && !app.viewer)
		head.appendChild(el("span", "pill", t(824)));

	box.appendChild(head);

	const	linking = variant_row(object);

	if (linking)
		box.appendChild(linking);

	[
		["web", object.fields.ip],
		["inway", object.fields.hostname],
		[os_icon(os_parse(object.fields.os)), os_text(os_parse(object.fields.os), true)],
		["list", object.fields.number || object.fields.extension],
		["map", app.viewer ? "" : maps.map(function(map) { return (map.name); }).join(", ")],
		["folder", parent ? [t(825, object_label(parent)), rack_place_text(object)].filter(Boolean).join(" · ") : ""]
	].forEach(
		function(fact)
		{
			if (!fact[1])
				return ;

			const	row = el("div", "fact");

			row.innerHTML = icon(fact[0]);
			row.appendChild(el("span", null, fact[1]));
			facts.appendChild(row);
		}
	);

	if (facts.children.length)
		box.appendChild(facts);

	object_actions(object).forEach(
		function(action, index)
		{
			const	node = button("round_button" + (index === 0 ? " primary" : ""), action.icon || "open", null, function() { action_run(object, action); });

			node.title = local(action.label);
			actions.appendChild(node);
		}
	);

	if (!in_window)
	{
		const	open = button("round_button", "open", null, function() { object_window(object.id); });

		open.title = t(800);
		actions.appendChild(open);
	}

	if (actions.children.length)
		box.appendChild(actions);

	return (box);
}

/* WHAT AN ACTION DOES, IN ONE LINE: "INWAY -c {hostname|ip}" */
function
	action_summary(action)
{
	if (action.run === "command")
		return ((action.program || "") + " " + (action.args || ""));

	if (action.run === "url")
		return (action.url || "https://{ip}");

	if (action.run === "folder")
		return (action.path || "\\\\{hostname|ip}");

	if (action.run === "rdp")
		return ("mstsc /v:" + (action.target || "{ip|hostname}"));

	return (action.run);
}

/* PORTS TAKEN AWAY COME BACK: ON THE OBJECT, AND ON ITS VARIANT */
function
	ports_back(object)
{
	const	variant = variant_linked(object);
	const	gone = ports_gone(object);

	/* WHAT IT NEVER HAD STAYS LEFT OUT */
	object.ports_off = (object.ports_off || []).filter(function(key) { return (gone.indexOf(key) < 0); });

	if (!object.ports_off.length)
		delete object.ports_off;

	if (variant && variant.meta.ports_off)
	{
		const	meta = JSON.parse(JSON.stringify(variant.meta));

		delete meta.ports_off;
		variant_meta_save(variant, meta);
	}
}

/*
** THE LINK OF A DEVICE TO ITS VARIANT, UNDER ITS HEAD: LINKED (AND HOW MANY
** MORE ARE), OR ONE CLICK TO LINK IT AGAIN.
*/
function
	variant_row(object)
{
	const	variant = variant_linked(object);
	const	match = variant ? null : variant_match(object);
	const	row = el("div", "variant_row");

	if (app.readonly || (!variant && !match))
		return (null);

	row.innerHTML = icon("link");

	if (variant)
	{
		const	others = variant_objects(variant.meta.id).length - 1;
		const	unlink = button("button small", "unlock", t(1348), function() { change(function() { variant_unlink(object); }); });

		row.appendChild(el("span", null, t(1356) + (others > 0 ? " · " + t(1349, others) : ""))).title = t(1347, local(variant.meta.name));
		unlink.title = t(1350);
		row.appendChild(unlink);
		return (row);
	}

	row.appendChild(el("span", null, t(1351, local(match.meta.name)))).title = t(1351, local(match.meta.name));
	row.appendChild(button("button small", "link", t(1352), function() { change(function() { variant_link(object, match); }); }));
	return (row);
}

/*
** THE ACTIONS CARD: THE TYPE'S ACTIONS (THE SAME FOR EVERY OBJECT OF IT)
** AND THIS OBJECT'S OWN, WHICH CAN BE CHANGED. THE STAR PICKS WHAT A
** DOUBLE CLICK RUNS (NONE: THE OBJECT'S WINDOW OPENS).
*/
function
	actions_card(object)
{
	const	box = card(t(1100));
	const	list = el("div", "stack");
	const	wanted = object_dblclick_id(object);

	object_actions(object).forEach(
		function(action)
		{
			const	own = (object.actions || []).some(function(one) { return (one === action || (one.id && one.id === action.id)); });
			const	row = el("div", "action_row");
			const	text = el("div");
			const	star = button("icon_button small" + (wanted === action.id ? " active" : ""), "star", null, function()
			{
				change(function() { object.dblclick = wanted === action.id ? "window" : action.id; });
			});

			star.title = t(1101);
			star.disabled = app.readonly;
			row.innerHTML = icon(action.icon || "open");
			text.appendChild(el("b", null, local(action.label) + (own ? "" : " · " + t(1102))));
			text.appendChild(el("small", null, action_summary(action)));
			row.appendChild(text);
			row.appendChild(star);
			row.appendChild(button("icon_button small", "chevron", null, function() { action_run(object, action); }));

			if (own && !app.readonly)
			{
				row.appendChild(button("icon_button small", "edit", null, function() { action_edit(object, action); }));
				row.appendChild(button("icon_button small", "trash", null, function()
				{
					change(
						function()
						{
							object.actions = object.actions.filter(function(one) { return (one !== action); });

							if (object.dblclick === action.id)
								delete object.dblclick;
						}
					);
				}));
			}

			list.appendChild(row);
		}
	);

	if (!list.children.length)
		list.appendChild(el("p", "muted", t(1103)));

	box.appendChild(list);

	if (!app.readonly)
		box.appendChild(el("div", "row end")).appendChild(button("button", "plus", t(1104), function() { action_edit(object, null); }));

	return (box);
}

/* A NEW ACTION OF THE OBJECT'S OWN (ACTION NULL), OR ONE CHANGED */
function
	action_edit(object, action)
{
	const	body = el("div", "stack");
	const	label = el("input", "input");
	const	kind = el("select", "input");
	const	program = el("input", "input");
	const	what = el("input", "input");
	const	what_label = el("label", "muted");
	const	program_row = el("div", "stack");
	const	double = el("label", "check_row");
	const	double_box = el("input");
	const	error = el("div", "form_error");
	const	kinds = [["command", 1105], ["rdp", 1107], ["url", 1108], ["folder", 1109]];
	const	start = action || {run: "command", program: "", args: ""};
	const	back = modal_layer.querySelector(".object_modal") ? object_window.stack : null;

	kinds.forEach(
		function(pair)
		{
			const	option = el("option", null, t(pair[1]));

			option.value = pair[0];
			kind.appendChild(option);
		}
	);
	kind.value = start.run;
	label.value = action ? local(action.label) : "";
	label.placeholder = t(1115);
	program.value = start.program || "";
	program.placeholder = "INWAY.exe";
	double_box.type = "checkbox";
	double_box.checked = !!action && object.dblclick === action.id;
	double.appendChild(double_box);
	double.appendChild(el("span", null, t(1101)));

	/* THE ONE TEXT EACH KIND NEEDS, UNDER THE NAME ITS TYPE FILE USES */
	const	what_key = {command: "args", rdp: "target", url: "url", folder: "path"};
	const	what_hint = {command: "-c {hostname|ip}", rdp: "{ip|hostname}", url: "https://{ip}", folder: "\\\\{hostname|ip}\\share"};

	function
		kind_show()
	{
		program_row.hidden = kind.value !== "command";
		what_label.textContent = kind.value === "command" ? t(1117) : t(1118);
		what.placeholder = what_hint[kind.value];
	}

	what.value = start[what_key[start.run]] || "";
	kind.addEventListener("change", kind_show);
	program_row.appendChild(el("label", "muted", t(1116)));
	program_row.appendChild(program);
	[el("label", "muted", t(1119)), label, el("label", "muted", t(845)), kind, program_row, what_label, what, el("p", "muted small", t(1120)), double, error].forEach(function(node) { body.appendChild(node); });
	kind_show();
	modal_open({
		title: action ? t(1121) : t(1104),
		body: body,
		on_close: function()
		{
			/* OPENED FROM AN OBJECT'S WINDOW: BACK TO IT */
			if (back)
				setTimeout(function() { object_window_show(back); }, 0);
		},
		buttons: [
			{text: t(901), run: function() { modal_close(); }},
			{
				text: t(731),
				kind: "primary",
				run: function()
				{
					if (!label.value.trim())
					{
						error.textContent = t(1119);
						return ;
					}

					if (kind.value === "command" && !program.value.trim())
					{
						error.textContent = t(1116);
						return ;
					}

					const	made = {id: action ? action.id : "own_" + Date.now().toString(36), label: {en: label.value.trim(), tr: label.value.trim()}, run: kind.value, icon: kind.value === "command" ? "rdp" : (kind.value === "url" ? "web" : kind.value)};

					if (kind.value === "command")
						made.program = program.value.trim();

					made[what_key[kind.value]] = what.value.trim();
					modal_close();
					change(
						function()
						{
							object.actions = (object.actions || []).filter(function(one) { return (one !== action); }).concat([made]);

							if (double_box.checked)
								object.dblclick = made.id;
							else if (object.dblclick === made.id)
								delete object.dblclick;
						}
					);
				}
			}
		]
	});
	setTimeout(function() { label.focus(); }, 30);
}

/* WHAT IS PICKED AMONG THE THINGS INSIDE AN OBJECT (DEL DELETES THEM) */
const	CHILD_PICK = {owner: null, ids: [], last: null};
const	SOFTWARE_TYPES = ["software", "service", "share"];

/* THE PICKED TILES LIT, THE OTHERS NOT */
function
	children_pick_paint()
{
	document.querySelectorAll("[data-child]").forEach(function(tile) { tile.classList.toggle("picked", CHILD_PICK.ids.indexOf(tile.dataset.child) >= 0); });
}

/* DEL: THE PICKED THINGS INSIDE AN OBJECT GO. 1: THERE WERE SOME (THE KEY IS USED) */
function
	children_pick_delete()
{
	const	ids = CHILD_PICK.ids.filter(function(id) { return (object_of(id) && document.querySelector("[data-child=\"" + id + "\"]")); });

	if (!ids.length || app.readonly)
		return (0);

	CHILD_PICK.ids = [];
	change(function() { ids.forEach(function(id) { object_delete(id); }); });
	object_window_refresh();
	return (1);
}

/*
** WHAT IS INSIDE AN OBJECT, AS TILES: ITS PARTS FIRST, ITS PROGRAMS UNDER
** THEIR OWN HEADING. A CLICK PICKS ONE (CTRL: ONE MORE, SHIFT: ALL BETWEEN),
** DEL DELETES WHAT IS PICKED, A DOUBLE CLICK OPENS ONE. "+" ADDS ONE OF
** WHAT ITS TYPE ALLOWS. A RACK IS DRAWN AS IT STANDS THERE (rack_draw), A PC
** OPEN (case_draw): ONLY WHAT HAS NO PLACE IN THEM IS A TILE.
*/
function
	children_card(object, on_open)
{
	const	meta = type_of(object.type).meta;
	const	children = object_children(object.id);
	const	box = card(t(826));
	const	parts = children.filter(function(child) { return (SOFTWARE_TYPES.indexOf(child.type) < 0); });
	const	programs = children.filter(function(child) { return (SOFTWARE_TYPES.indexOf(child.type) >= 0); });
	const	rack = rack_is(object) ? rack_layout(object) : null;
	const	pc = case_is(object) ? case_layout(object) : null;
	const	loose = parts.filter(function(child) { return (rack ? !rack.at[child.id] : !pc || !pc.at[child.id]); });
	const	placed = parts.filter(function(child) { return (loose.indexOf(child) < 0); }).sort(function(a, b) { return (rack ? rack.at[b.id] - rack.at[a.id] : pc.at[a.id].localeCompare(pc.at[b.id], undefined, {numeric: true})); });
	const	order = placed.concat(loose, programs);
	var		tiles = el("div", "tiles");

	if (!meta.children.length && !children.length)
		return (null);

	if (CHILD_PICK.owner !== object.id)
	{
		CHILD_PICK.owner = object.id;
		CHILD_PICK.ids = [];
		CHILD_PICK.last = null;
	}

	function
		pick(child, event)
	{
		const	at = CHILD_PICK.ids.indexOf(child.id);

		if (event.shiftKey && CHILD_PICK.last)
		{
			const	from = order.findIndex(function(one) { return (one.id === CHILD_PICK.last); });
			const	to = order.indexOf(child);

			order.slice(Math.min(from, to), Math.max(from, to) + 1).forEach(function(one) { if (CHILD_PICK.ids.indexOf(one.id) < 0) CHILD_PICK.ids.push(one.id); });
		}
		else if (event.ctrlKey || event.metaKey)
		{
			if (at >= 0)
				CHILD_PICK.ids.splice(at, 1);
			else
				CHILD_PICK.ids.push(child.id);

			CHILD_PICK.last = child.id;
		}
		else
		{
			CHILD_PICK.ids = [child.id];
			CHILD_PICK.last = child.id;
		}

		children_pick_paint();
	}

	/* WHAT THE MOUSE DOES ON ONE OF THEM, A TILE OR A PLACE IN THE RACK */
	function
		live(node, child)
	{
		node.dataset.child = child.id;
		node.classList.toggle("picked", CHILD_PICK.ids.indexOf(child.id) >= 0);
		node.addEventListener("click", function(event) { pick(child, event); });
		node.addEventListener("dblclick", function() { on_open(child.id); });
		node.addEventListener(
			"contextmenu",
			function(event)
			{
				event.preventDefault();

				if (CHILD_PICK.ids.indexOf(child.id) < 0)
					pick(child, {});

				const	many = CHILD_PICK.ids.length > 1;

				menu_open(
					event.clientX,
					event.clientY,
					[{label: t(800), icon: "open", run: function() { on_open(child.id); }}].concat(
						rack && !many && !app.readonly ? rack_menu(object, rack, child) : [],
						pc && !many && !app.readonly ? case_menu(object, pc, child) : [],
						app.readonly ? [] : ["-", {label: many ? t(1397, CHILD_PICK.ids.length) : t(828), icon: "trash", danger: true, keys: "Del", run: children_pick_delete}]
					)
				);
			}
		);

		if (rack && !app.readonly)
			rack_drag(object, rack, node, child);

		if (pc && !app.readonly)
			case_drag(object, pc, node, child);
	}

	/* WHAT CAN BE ADDED, AS A MENU (place: THE U IT WAS OPENED ON, 0: ANY) */
	function
		add_menu(event, place)
	{
		menu_open(
			event.clientX,
			event.clientY,
			meta.children.filter(function(type_id) { return (!!app.types[type_id]); }).map(
				function(type_id)
				{
					return ({
						label: local(type_of(type_id).meta.name),
						icon: "plus",
						run: function()
						{
							change(
								function()
								{
									const	child = object_new(type_id, object.id);

									if (rack)
										rack_put(rack, child, place);

									object_note_history(object, "added:" + child.type);
								}
							);
						}
					});
				}
			).concat(rack ? ["-", {label: t(1704), icon: "search", run: function() { rack_pick(object, place); }}] : [])
		);
	}

	if (rack)
	{
		box.appendChild(rack_draw(object, rack, live, add_menu));

		if (loose.length)
			box.appendChild(el("div", "tiles_head", t(1703)));
	}

	if (pc)
	{
		box.appendChild(case_draw(object, pc, live));

		if (loose.length)
			box.appendChild(el("div", "tiles_head", t(1736)));
	}

	loose.concat(programs).forEach(
		function(child, index)
		{
			const	tile = el("div", "tile");
			const	child_meta = type_of(child.type).meta;
			const	detail = child.fields.capacity || child.fields.model || child.fields.version || local(child_meta.name);

			/* THE PROGRAMS UNDER THEIR OWN HEADING, AFTER THE PARTS */
			if (index === loose.length && loose.length && programs.length)
			{
				if (!pc)
					box.appendChild(el("div", "tiles_head", t(1395)));

				box.appendChild(tiles);
				tiles = el("div", "tiles");
				box.appendChild(el("div", "tiles_head", t(1396, programs.length)));
			}
			else if (index === 0 && !loose.length && programs.length)
				box.appendChild(el("div", "tiles_head", t(1396, programs.length)));

			tile.innerHTML = object_icon(child);
			tile.appendChild(el("b", null, object_label(child)));
			tile.appendChild(el("small", null, detail));
			tile.title = object_label(child) + "\n" + detail;
			live(tile, child);
			tiles.appendChild(tile);
		}
	);

	if (!app.readonly && meta.children.length)
	{
		const	add = el("div", "tile add");

		add.innerHTML = icon("plus");
		add.appendChild(el("small", null, t(829)));
		add.addEventListener("click", function(event) { add_menu(event, 0); });

		/* A RACK'S FREE PLACES ARE ITS "+", UNLESS IT IS FULL */
		if (!rack || !rack.free)
			tiles.appendChild(add);
	}

	if (tiles.firstChild)
		box.appendChild(tiles);

	return (box);
}

/* ****************************** THE RACK ****************************** */

/* SOMETHING NEW IN A RACK: IN THAT U IF IT FITS (place IS THE HIGHEST IT TAKES, OR ELSE THE LOWEST), ELSE THE HIGHEST FREE PLACE */
function
	rack_put(layout, child, place)
{
	const	high = rack_high(child);
	const	spot = [place - high + 1, place].find(function(one) { return (place && one >= 1 && one + high - 1 <= layout.units && rack_fits(layout, one, high, child)); }) || rack_spot(layout, high);

	if (spot)
		child.place = spot;
	else
		delete child.place;
}

/* ONE THAT IS IN THE PROJECT ALREADY. IT STAYS ON ITS MAP, WITH ITS CABLES */
function
	rack_pick(rack, place)
{
	const	where = object_window.stack && modal_is_open() ? object_window_where() : null;

	palette_open(
		function(object)
		{
			change(
				function()
				{
					object_put_in(object, rack.id);
					rack_put(rack_layout(rack), object, place);
					object_note_history(rack, "added:" + object.type);
				}
			);
			object_window_back(where);
		},
		function(object) { return (object.parent !== rack.id && object.id !== rack.id && object_takes(rack, object)); }
	);
}

/* ITS HEIGHT. OF A MODEL: EVERY ONE OF THEM */
function
	rack_high_set(child, units)
{
	const	variant = variant_linked(child);

	if (variant && variant_shared(variant).indexOf("units") >= 0)
		variant_field_set(variant, "units", String(units));
	else
		child.fields.units = String(units);
}

/* THE RIGHT CLICK ON ONE IN A RACK: HOW HIGH IT IS, OUT OF THE RACK */
function
	rack_menu(rack, layout, child)
{
	const	place = layout.at[child.id] || 0;
	const	high = rack_high(child);
	const	items = ["-"];

	if (type_of(child.type).meta.fields.some(function(field) { return (field.key === "units"); }))
		[1, 2, 3, 4].forEach(
			function(units)
			{
				/* HIGHER: IT GROWS UP, OR DOWN WHEN THERE IS SOMETHING OVER IT */
				const	spot = place ? [place, place + high - units].find(function(one) { return (one + units - 1 <= layout.units && rack_fits(layout, one, units, child)); }) : 1;

				if (units !== high && spot)
					items.push({
						label: t(1706, units),
						icon: "dist_v",
						run: function() { change(function() { rack_high_set(child, units); if (place) child.place = spot; }); }
					});
			}
		);

	items.push({label: t(1705), icon: "up", run: function() { change(function() { object_put_in(child, null); }); }});
	return (items);
}

/*
** THE RACK FROM THE FRONT: ITS U NUMBERS, 1 AT THE BOTTOM, WHAT IS IN THEM AS
** HIGH AS IT IS, AND THE FREE ONES. A CLICK ON A FREE ONE PUTS SOMETHING THERE.
*/
function
	rack_draw(rack, layout, live, add_menu)
{
	const	box = el("div");
	const	head = box.appendChild(el("div", "rack_head"));
	const	units = el("input", "input");
	const	frame = box.appendChild(el("div", "rack"));

	units.type = "number";
	units.min = 1;
	units.max = RACK_MOST;
	units.value = layout.given || "";
	units.placeholder = layout.units;
	units.disabled = app.readonly;
	units.addEventListener(
		"change",
		function()
		{
			/* NOT LOWER THAN WHAT IS IN IT */
			const	top = layout.cells.length - 1;

			change(
				function()
				{
					if (Number(units.value) > 0)
						rack_high_set(rack, clamp(Math.round(Number(units.value)), Math.max(1, top), RACK_MOST));
					else
						delete rack.fields.units;
				}
			);
		}
	);
	head.appendChild(el("span", null, t(1701)));
	head.appendChild(units);
	head.appendChild(el("span", null, "U"));
	head.appendChild(el("small", null, t(layout.free ? 1702 : 1707, layout.free)));
	frame.dataset.units = layout.units;

	for (var u = layout.units; u >= 1; u--)
	{
		const	at = u;
		const	child = layout.cells[u];
		const	number = frame.appendChild(el("span", "rack_u", String(u)));

		number.style.gridRow = layout.units - u + 1;

		if (!child)
		{
			const	free = frame.appendChild(el("div", "rack_free"));

			free.style.gridRow = layout.units - u + 1;

			if (!app.readonly)
			{
				free.innerHTML = icon("plus");
				free.title = t(1708, u);
				free.addEventListener("click", function(event) { add_menu(event, at); });
			}

			continue ;
		}

		if (layout.at[child.id] !== u)
			continue ;

		const	high = rack_high(child);
		const	node = frame.appendChild(el("div", "rack_unit" + (high > 1 ? " tall" : "")));
		const	text = el("div", "rack_text");
		const	detail = child.fields.ip || child.fields.model || local(type_of(child.type).meta.name);

		node.style.gridRow = (layout.units - u - high + 2) + " / span " + high;
		node.innerHTML = object_icon(child);
		text.appendChild(el("b", null, object_label(child)));
		text.appendChild(el("small", null, detail));
		node.appendChild(text);
		node.insertAdjacentHTML("beforeend", rack_face(child));
		node.title = object_label(child) + "\n" + detail + "\nU " + u + (high > 1 ? " - " + (u + high - 1) : "");
		live(node, child);
	}

	return (box);
}

/*
** THE FRONT OF ONE: ITS SOCKETS (THE ONES WITH A CABLE LIT), ITS DISK BAYS (THE
** ONES WITH A DISK LIT), A UPS' BATTERY, OR WHAT STANDS ON A SHELF.
*/
function
	rack_face(child)
{
	const	root = type_root(child.type);
	const	inside = object_children(child.id);
	var		out = "";
	var		n;

	function
		face(width, height, body)
	{
		return ("<svg class=\"rack_face\" viewBox=\"0 0 " + width + " " + height + "\" width=\"" + width + "\" height=\"" + height + "\">" + body + "</svg>");
	}

	if (root === "rack_shelf")
		return ("<span class=\"rack_face\">" + inside.slice(0, 5).map(function(one) { return (object_icon(one)); }).join("") + "</span>");

	if (["server", "storage", "camera_recorder"].indexOf(root) >= 0)
	{
		const	disks = inside.filter(function(one) { return (type_root(one.type) === "disk"); }).length;
		const	bays = clamp(disks, 4, 12);

		for (n = 0; n < bays; n++)
			out += "<rect" + (n < disks ? " class=\"lit\"" : "") + " x=\"" + (n * 6 + .5) + "\" y=\".5\" width=\"4\" height=\"13\" rx=\"1\"/>";

		return (face(bays * 6 - 1, 14, out));
	}

	if (root === "ups")
		return (face(26, 14, "<rect x=\".5\" y=\".5\" width=\"22\" height=\"13\" rx=\"2\"/><path d=\"M25 5v4\"/><rect class=\"lit\" x=\"3\" y=\"3\" width=\"4\" height=\"8\"/><rect class=\"lit\" x=\"9.5\" y=\"3\" width=\"4\" height=\"8\"/><rect class=\"lit\" x=\"16\" y=\"3\" width=\"4\" height=\"8\"/>"));

	const	plugs = ports_of(child).filter(function(port) { return (root === "power_strip" ? port.dir === "out" : ["rj45", "sfp", "fiber", "rj11"].indexOf(port.connector) >= 0); });
	const	used = plugs.map(function(port) { return (!!port_user(child.id, port.key, null)); });
	const	count = clamp(Math.max(plugs.length, Math.round(Number(child.fields.port_count)) || 0), 0, 48);
	const	columns = count > 6 ? Math.ceil(count / 2) : count;

	for (n = 0; n < count; n++)
	{
		/* TWO ROWS, COUNTED AS ON A SWITCH: 1 OVER 2, 3 OVER 4 ... */
		const	x = columns === count ? n : Math.floor(n / 2);
		const	y = columns === count ? .5 : n % 2;

		out += "<rect" + (used[n] ? " class=\"lit\"" : "") + " x=\"" + (x * 5 + .5) + "\" y=\"" + (y * 6 + 1) + "\" width=\"3.6\" height=\"4\" rx=\".6\"/>";
	}

	return (count ? face(columns * 5, 14, out) : "");
}

/*
** DRAGGING ONE UP OR DOWN IN ITS RACK, OR FROM THE TILES INTO IT. WHERE IT
** WOULD GO IS MARKED, RED WHEN IT DOES NOT FIT; OVER THE TILES IT LOSES ITS PLACE.
*/
function
	rack_drag(rack, layout, node, child)
{
	node.addEventListener(
		"pointerdown",
		function(event)
		{
			const	card_node = node.closest(".card");
			const	frame = card_node ? card_node.querySelector(".rack") : null;
			const	high = rack_high(child);
			const	start = {x: event.clientX, y: event.clientY};
			var		mark = null;
			var		ghost = null;
			var		to = null; /* {place, fits}, "out", OR null */
			var		held = 0; /* WHICH OF ITS U THE MOUSE HAS, FROM ITS TOP */

			if (event.button !== 0 || !frame)
				return ;

			const	step = function() { return (frame.querySelector(".rack_u").getBoundingClientRect().height + (parseFloat(getComputedStyle(frame).rowGap) || 0)); };

			if (node.classList.contains("rack_unit"))
				held = clamp(Math.floor((event.clientY - node.getBoundingClientRect().top) / step()), 0, high - 1);

			function
				move(event)
			{
				if (!mark)
				{
					if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 5)
						return ;

					mark = frame.appendChild(el("div", "rack_mark"));
					ghost = document.body.appendChild(el("div", "rack_ghost", object_label(child)));
					node.classList.add("dragged");
				}

				const	box = frame.getBoundingClientRect();
				const	padding = parseFloat(getComputedStyle(frame).paddingTop) || 0;
				const	over = event.clientX > box.left - 30 && event.clientX < box.right + 30 && event.clientY > box.top - 14 && event.clientY < box.bottom + 14;

				ghost.style.left = event.clientX + 14 + "px";
				ghost.style.top = event.clientY + 12 + "px";
				mark.hidden = !over;
				to = null;

				if (over)
				{
					const	row = Math.floor((event.clientY - box.top - padding) / step()) - held;
					const	place = clamp(layout.units - row - high + 1, 1, Math.max(1, layout.units - high + 1));

					to = {place: place, fits: rack_fits(layout, place, high, child) && place + high - 1 <= layout.units};
					mark.style.gridRow = (layout.units - place - high + 2) + " / span " + high;
					mark.classList.toggle("bad", !to.fits);
				}
				else if (event.target && event.target.closest && event.target.closest(".tiles") && card_node.contains(event.target))
					to = "out";
			}

			function
				done(event)
			{
				document.removeEventListener("pointermove", move);
				document.removeEventListener("pointerup", done);
				document.removeEventListener("pointercancel", done);

				if (!mark)
					return ;

				mark.remove();
				ghost.remove();
				node.classList.remove("dragged");

				if (event.type === "pointercancel" || !to || !object_of(child.id))
					return ;

				if (to === "out" && layout.at[child.id])
					change(function() { delete child.place; });
				else if (to.fits && to.place !== layout.at[child.id])
					change(function() { child.place = to.place; });
			}

			document.addEventListener("pointermove", move);
			document.addEventListener("pointerup", done);
			document.addEventListener("pointercancel", done);
		}
	);
}

/* ***************************** THE PC CASE ***************************** */

/* THE RIGHT CLICK ON A PART: THE POWER SUPPLY IS AT THE BOTTOM OR, IN OLDER CASES, AT THE TOP */
function
	case_menu(pc, layout, child)
{
	if (type_root(child.type) !== "psu")
		return ([]);

	return (["-", case_psu_item(pc)]);
}

function
	case_psu_item(pc)
{
	const	top = !!(pc.case_slots && pc.case_slots.psu_top);

	return ({
		label: t(top ? 1739 : 1738),
		icon: top ? "down" : "up",
		run: function() { change(function() { pc.case_slots = Object.assign({}, pc.case_slots, {psu_top: top ? undefined : true}); }); }
	});
}

/* A CLICK ON AN EMPTY PLACE: WHAT GOES THERE, AND HOW MANY OF SUCH PLACES THIS PC HAS */
function
	case_add_menu(pc, layout, kind, number, event)
{
	const	rule = CASE_PLACES[kind];
	const	meta = type_of(pc.type).meta;
	const	count = layout.count[kind];
	const	set = function(value) { return (function() { change(function() { const slots = Object.assign({}, pc.case_slots); slots[kind] = value; pc.case_slots = slots; }); }); };
	const	items = rule.takes.filter(function(type_id) { return (!!app.types[type_id] && meta.children.indexOf(type_id) >= 0); }).map(
		function(type_id)
		{
			return ({
				label: local(type_of(type_id).meta.name),
				icon: "plus",
				run: function()
				{
					change(
						function()
						{
							const	child = object_new(type_id, pc.id);

							case_settle(layout);
							child.place = kind + ":" + number;

							if (type_id === "disk")
								child.fields.kind = {m2: "NVMe SSD", small: "SSD"}[kind] || "HDD";

							object_note_history(pc, "added:" + child.type);
						}
					);
				}
			});
		}
	);

	event.preventDefault();
	event.stopPropagation();

	if (rule.most > 1)
	{
		items.push("-");

		if (count < rule.most)
			items.push({label: t(1734), icon: "plus", run: set(count + 1)});

		/* ONLY THE LAST ONE CAN GO: THE OTHERS KEEP THEIR NUMBERS */
		if (!layout.cells[kind + ":" + count])
			items.push({label: t(1735), icon: "trash", run: set(count - 1)});
	}

	if (kind === "psu")
		items.push("-", case_psu_item(pc));

	menu_open(event.clientX, event.clientY, items);
}

/*
** THE PC FROM ITS SIDE, OPEN. LEFT IS ITS BACK, RIGHT ITS FRONT. WHAT IS NOT IN IT IS A DASHED
** PLACE; A CLICK ON ONE PUTS SOMETHING THERE.
*/
function
	case_draw(pc, layout, live)
{
	const	box = el("div");
	const	frame = el("div", "pc_case" + (pc.case_slots && pc.case_slots.psu_top ? " psu_top" : ""));
	const	board = frame.appendChild(el("div", "pc_plate" + (layout.cells["board:1"] ? "" : " empty")));
	const	bays = frame.appendChild(el("div", "pc_bays"));
	const	names = {ram: t(1740), m2: "M.2", pci: "PCIe", big: "5.25\u2033", mid: "3.5\u2033", small: "2.5\u2033", cpu: "CPU", psu: local(type_of("psu").meta.name), board: local(type_of("mainboard").meta.name)};

	/* ONE PLACE, WITH WHAT IS IN IT */
	function
		place(parent, kind, number)
	{
		const	key = kind + ":" + number;
		const	child = layout.cells[key];
		const	node = parent.appendChild(el("div", "pc_place pc_" + kind + (child ? " full" : "")));

		node.dataset.place = key;

		if (!child)
		{
			node.appendChild(el("small", null, names[kind]));

			if (!app.readonly)
			{
				node.title = t(1737, names[kind]);
				node.classList.add("open");
				node.addEventListener("click", function(event) { case_add_menu(pc, layout, kind, number, event); });
				node.addEventListener("contextmenu", function(event) { case_add_menu(pc, layout, kind, number, event); });
			}

			return ;
		}

		node.innerHTML = object_icon(child);
		node.appendChild(el("b", null, case_short(child)));
		node.title = object_label(child) + (names[kind] ? "\n" + names[kind] + (CASE_PLACES[kind].most > 1 ? " " + number : "") : "") + (child.fields.slot ? " (" + child.fields.slot + ")" : "");
		live(node, child);
	}

	function
		places(parent, kind)
	{
		for (var number = 1; number <= layout.count[kind]; number++)
			place(parent, kind, number);
	}

	const	chips = board.appendChild(el("div", "pc_chips"));
	const	middle = board.appendChild(el("div", "pc_middle"));
	const	sockets = middle.appendChild(el("div", "pc_cpus"));
	const	rams = board.appendChild(el("div", "pc_rams" + (layout.count.ram > 4 ? " two" : "")));
	const	sticks = board.appendChild(el("div", "pc_m2s"));
	const	cards = board.appendChild(el("div", "pc_cards"));

	places(chips, "chip");
	places(sockets, "cpu");
	places(sticks, "m2");
	places(rams, "ram");
	places(cards, "pci");
	place(board, "board", 1);
	places(bays, "big");
	places(bays, "mid");
	places(bays, "small");
	place(frame, "psu", 1);

	/* A CARD DRAGGED TO THE BACK OF THE BOARD IS ON THE BOARD */
	chips.dataset.place = "chip:" + (layout.count.chip + 1);
	chips.title = layout.count.chip ? "" : t(1741);

	/* ONLY WHEN IT IS KNOWN HOW MANY THERE ARE, NOT WHEN IT IS THE USUAL NUMBER */
	if (layout.known.ram)
	{
		var		free = 0;

		for (var number = 1; number <= layout.count.ram; number++)
			free += layout.cells["ram:" + number] ? 0 : 1;

		box.appendChild(el("div", "rack_head")).appendChild(el("small", null, t(1742, layout.count.ram - free, layout.count.ram)));
	}

	box.appendChild(frame);
	return (box);
}

/*
** DRAGGING A PART TO ANOTHER PLACE, OR FROM THE TILES INTO THE CASE. ONTO ONE THAT IS TAKEN: THE
** TWO CHANGE PLACES. RED: IT DOES NOT GO THERE.
*/
function
	case_drag(pc, layout, node, child)
{
	node.addEventListener(
		"pointerdown",
		function(event)
		{
			const	card_node = node.closest(".card");
			const	frame = card_node ? card_node.querySelector(".pc_case") : null;
			const	start = {x: event.clientX, y: event.clientY};
			var		ghost = null;
			var		over = null;
			var		fits = false;

			if (event.button !== 0 || !frame)
				return ;

			function
				off()
			{
				if (over)
					over.classList.remove("over", "bad");

				over = null;
			}

			function
				move(event)
			{
				if (!ghost)
				{
					if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 5)
						return ;

					ghost = document.body.appendChild(el("div", "rack_ghost", case_short(child)));
					node.classList.add("dragged");
				}

				ghost.style.left = event.clientX + 14 + "px";
				ghost.style.top = event.clientY + 12 + "px";
				off();

				const	under = document.elementFromPoint(event.clientX, event.clientY);
				const	spot = under && under.closest ? under.closest("[data-place]") : null;

				if (!spot || !frame.contains(spot) || spot.dataset.place === layout.at[child.id])
					return ;

				const	kind = spot.dataset.place.split(":")[0];
				const	there = layout.cells[spot.dataset.place];
				const	from = (layout.at[child.id] || "").split(":")[0];

				over = spot;
				fits = case_takes(kind, child) && Number(spot.dataset.place.split(":")[1]) <= CASE_PLACES[kind].most && (!there || (!!from && case_takes(from, there)));
				over.classList.add("over");
				over.classList.toggle("bad", !fits);
			}

			function
				done(event)
			{
				const	to = over && fits ? over.dataset.place : "";

				document.removeEventListener("pointermove", move);
				document.removeEventListener("pointerup", done);
				document.removeEventListener("pointercancel", done);
				off();

				if (!ghost)
					return ;

				ghost.remove();
				node.classList.remove("dragged");

				if (event.type === "pointercancel" || !to || !object_of(child.id))
					return ;

				change(
					function()
					{
						const	there = layout.cells[to];

						case_settle(layout);

						if (there && object_of(there.id))
							object_of(there.id).place = layout.at[child.id];

						object_of(child.id).place = to;
					}
				);
			}

			document.addEventListener("pointermove", move);
			document.addEventListener("pointerup", done);
			document.addEventListener("pointercancel", done);
		}
	);
}

/* THE LINKS OF AN OBJECT ON THE CURRENT MAP */
function
	links_card(item)
{
	const	map = current_map();
	const	links = map.links.filter(function(link) { return (link.from === item.id || link.to === item.id); });
	const	box = card(t(830));
	const	list = el("div", "stack");

	if (!links.length)
		return (null);

	links.forEach(
		function(link)
		{
			const	end = link.from === item.id ? "from" : "to";
			const	other = item_of(end === "from" ? link.to : link.from);
			const	port = link[end + "_port"] ? port_find(object_of(item.object), link[end + "_port"]) : null;
			const	row = el("button", "file_row link_row");

			/* A CLICK OPENS THAT CABLE */
			row.type = "button";
			row.innerHTML = connector_icon(link_connector(link, end));
			row.appendChild(el("span", null, other ? object_label(object_of(other.object)) : t(1194)));
			row.appendChild(el("small", null, port ? port_text(port) : t(1206)));
			row.addEventListener("click", function() { select_link(link.id); });
			list.appendChild(row);
		}
	);
	box.appendChild(list);
	return (box);
}

/*
** THE PORTS OF AN OBJECT: EACH ONE, WHICH WAY, AND WHAT IS PLUGGED INTO IT
** (A CLICK OPENS THAT CABLE). ITS OWN EXTRA PORTS CAN BE ADDED AND REMOVED.
*/
function
	ports_card(object)
{
	const	ports = ports_of(object);
	const	box = card(t(1208));
	const	list = el("div", "stack");

	if (!ports.length && app.readonly)
		return (null);

	if (!ports.length)
		box.appendChild(el("p", "muted", t(1322)));

	ports.forEach(
		function(port)
		{
			const	user = port_user(object.id, port.key, null);
			const	row = el("div", "file_row port_row" + (user ? " used" : ""));
			const	other = user ? user.map.items.find(function(one) { return (one.id === user.link[user.end === "from" ? "to" : "from"]); }) : null;

			row.innerHTML = connector_icon(port.connector);
			row.appendChild(el("span", null, port_text(port)));
			row.appendChild(el("small", "port_dir", t(port.dir === "in" ? 1210 : (port.dir === "out" ? 1211 : 1212))));

			if (user)
			{
				const	go = el("button", "port_user", other ? object_label(object_of(other.object)) : t(1194));

				go.type = "button";
				go.addEventListener(
					"click",
					function()
					{
						/* FROM THE OBJECT WINDOW: IT CLOSES, THE CABLE IS ON THE MAP */
						if (object_window.stack && modal_is_open())
							modal_close();

						if (user.map.id !== app.map_id)
							map_show(user.map.id);

						select_link(user.link.id);
					}
				);
				row.appendChild(go);
			}
			else
				row.appendChild(el("small", "port_free", t(1209)));

			/* EVERY PORT CAN BE TAKEN AWAY ON THIS OBJECT (ITS TYPE KEEPS IT) */
			if (!app.readonly)
			{
				const	drop = button("icon_button small port_remove", "trash", null, function() { change(function() { port_remove(object, port); }); });

				drop.title = t(1320);
				row.appendChild(drop);
			}

			list.appendChild(row);
		}
	);
	box.appendChild(list);

	if (!app.readonly)
	{
		const	row = box.appendChild(el("div", "row end"));

		/* PORTS TAKEN AWAY: THEY CAN COME BACK */
		const	variant = variant_linked(object);
		const	gone = ports_gone(object).length + (variant ? (variant.meta.ports_off || []).length : 0);

		if (gone)
			row.appendChild(button("button", "undo", t(1321, gone), function() { change(function() { ports_back(object); }); }));

		row.appendChild(button("button", "plus", t(1213), function() { port_add_ask(object); }));
	}

	return (box);
}

/* ASKS FOR A NEW PORT OF AN OBJECT: ITS PLUG, WHICH WAY, HOW MANY, A NAME */
function
	port_add_ask(object)
{
	const	body = el("div", "stack");
	const	grid = el("div", "fields");
	const	dir = el("select", "input");
	const	count = el("input", "input");
	const	label = el("input", "input");
	var		kind = "usb_a";

	body.appendChild(connector_grid(kind, function(value) { kind = value; }, false));
	[["in", 1210], ["out", 1211], ["both", 1212]].forEach(
		function(pair)
		{
			const	option = el("option", null, t(pair[1]));

			option.value = pair[0];
			dir.appendChild(option);
		}
	);
	dir.value = "both";
	count.type = "number";
	count.min = 1;
	count.max = 64;
	count.value = 1;
	grid.appendChild(el("label", null, t(1225)));
	grid.appendChild(dir);
	grid.appendChild(el("label", null, t(1215)));
	grid.appendChild(count);
	grid.appendChild(el("label", null, t(1224)));
	grid.appendChild(label);
	body.appendChild(grid);
	modal_open({
		title: t(1213),
		body: body,
		buttons: [
			{text: t(901), run: function() { modal_close(); }},
			{
				text: t(1213),
				kind: "primary",
				run: function()
				{
					const	def = {id: "own_" + uid().slice(0, 8), connector: kind, dir: dir.value, count: clamp(Number(count.value) || 1, 1, 64)};

					if (label.value.trim())
						def.label = {en: label.value.trim(), tr: label.value.trim()};

					modal_close();
					change(
						function()
						{
							const	variant = variant_linked(object);

							if (variant)
							{
								const	meta = JSON.parse(JSON.stringify(variant.meta));

								meta.ports = (Array.isArray(meta.ports) ? meta.ports : []).concat([def]);
								variant_meta_save(variant, meta);
								return ;
							}

							object.ports = Array.isArray(object.ports) ? object.ports : [];
							object.ports.push(def);
						}
					);
				}
			}
		]
	});
	modal_layer.querySelector(".modal").style.width = "560px";
}

/*
** EVERY CONNECTOR AS A BUTTON WITH ITS PLUG, BY FAMILY; ONE IS PICKED.
** WITH same: A FIRST BUTTON "THE SAME PLUG" (VALUE "").
*/
function
	connector_grid(value, on_pick, same)
{
	const	node = el("div", "connector_grid");

	function
		pick(id, button_node)
	{
		node.querySelectorAll(".connector_button.active").forEach(function(one) { one.classList.remove("active"); });
		button_node.classList.add("active");
		on_pick(id);
	}

	if (same)
	{
		const	one = el("button", "connector_button same" + (!value ? " active" : ""));

		one.type = "button";
		one.appendChild(el("span", null, t(1204)));
		one.addEventListener("click", function() { pick("", one); });
		node.appendChild(one);
	}

	CONNECTOR_GROUPS.forEach(
		function(group)
		{
			const	ids = Object.keys(CONNECTORS).filter(function(id) { return (CONNECTORS[id].group === group); });

			if (group === "custom" && app.readonly && !ids.length)
				return ;

			node.appendChild(el("div", "connector_family", group === "custom" ? t(1365) : t(1216 + CONNECTOR_GROUPS.indexOf(group))));
			ids.forEach(
				function(id)
				{
					const	one = el("button", "connector_button" + (value === id ? " active" : ""));

					one.type = "button";
					one.title = local(CONNECTORS[id].name);
					one.innerHTML = connector_icon(id);
					one.appendChild(el("span", null, local(CONNECTORS[id].name)));
					one.disabled = app.readonly;
					one.addEventListener("click", function() { pick(id, one); });

					/* ONE OF YOURS: A SMALL PENCIL CHANGES IT (A RIGHT CLICK TOO) */
					if (CONNECTORS[id].custom && !app.readonly)
					{
						const	edit = el("span", "connector_edit");

						edit.innerHTML = icon("edit");
						edit.title = t(1366);
						edit.addEventListener("click", function(event) { event.stopPropagation(); cable_kind_edit(id); });
						one.addEventListener("contextmenu", function(event) { event.preventDefault(); cable_kind_edit(id); });
						one.appendChild(edit);
					}

					node.appendChild(one);
				}
			);

			/* YOUR CABLES END WITH ONE TO MAKE A NEW ONE */
			if (group === "custom" && !app.readonly)
			{
				const	make = el("button", "connector_button make");

				make.type = "button";
				make.innerHTML = icon("plus");
				make.appendChild(el("span", null, t(1367)));
				make.addEventListener("click", function() { cable_kind_edit(null); });
				node.appendChild(make);
			}
		}
	);
	return (node);
}

/* ************************** CABLES YOU MAKE *************************** */

/* A PICTURE FILE PICKED AND KEPT IN THE PROJECT, MADE SMALLER: {id, name, size} OR null */
async function
	picture_store_pick()
{
	const	path = await window.qp.browse("open", t(1161));

	if (!path)
		return (null);

	return (await picture_store_path(path));
}

/* THE SAME FROM A PATH (A PICTURE DROPPED FROM EXPLORER) */
async function
	picture_store_path(path)
{
	const	types = {png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", webp: "image/webp"};
	const	read = await call("disk.read_picture", {path: path});

	if (!read.ok)
	{
		toast_answer(read);
		return (null);
	}

	return (await picture_store_data(read.data, types[path.split(".").pop().toLowerCase()] || "image/jpeg", path.split(/[\\/]/).pop().replace(/\.[^.]+$/, "")));
}

/* THE SAME FROM A PICTURE ITSELF (BASE64, PASTED) */
async function
	picture_store_data(data, mime, base)
{
	const	small = await photo_shrink(data, mime);

	if (!small)
	{
		toast(t(1132), "error");
		return (null);
	}

	const	name = base + ".jpg";
	const	answer = await call("file.add_data", {name: name, data: small});

	if (!answer.ok)
	{
		toast_answer(answer);
		return (null);
	}

	photo_cache[answer.data.id] = "data:image/jpeg;base64," + small;
	return ({id: answer.data.id, name: name, size: answer.data.size, added: now_text()});
}

/* ONE PHOTO, BIG, WITH A WAY TO TAKE IT AWAY (on_remove) */
function
	photo_view(file_id, on_remove)
{
	const	body = el("div", "photo_big");
	const	picture = el("img");

	picture.alt = "";
	body.appendChild(picture);
	photo_url(file_id).then(function(url) { if (url) picture.src = url; });
	modal_open({
		title: (app.doc.files[file_id] || {}).name || "",
		big: true,
		body: body,
		buttons: [{text: t(1163), icon: "down", run: function() { file_save_out(file_id); }}].concat(app.readonly || !on_remove ? [] : [{text: t(828), icon: "trash", kind: "danger", run: function() { modal_close(); on_remove(); }}])
	});
}

/* THUMBNAILS OF FILE IDS; on_add: THE ADD TILE; on_open(id): A CLICK ON ONE */
function
	photo_strip(ids, on_add, on_open)
{
	const	grid = el("div", "photo_grid");

	ids.forEach(
		function(file_id)
		{
			const	thumb = el("button", "photo_thumb");
			const	picture = el("img");

			thumb.type = "button";
			picture.alt = "";
			thumb.appendChild(picture);
			photo_url(file_id).then(function(url) { if (url) picture.src = url; });
			thumb.addEventListener("click", function() { on_open(file_id); });
			grid.appendChild(thumb);
		}
	);

	if (on_add && !app.readonly)
	{
		const	add = button("photo_thumb add", "image", null, on_add);

		add.title = t(1161);
		grid.appendChild(add);
	}

	return (grid);
}

/* A CABLE KIND'S PREVIEW: A PIECE OF ITS LINE WITH ITS PLUG ON BOTH ENDS */
function
	cable_preview(draft)
{
	const	plug = draft.plug_on ? plug_markup(draft.plug) : "";
	const	sign = "<path class=\"plug_wave\" d=\"M-8 -1a11 11 0 0 1 16 0M-5 2.5a6.5 6.5 0 0 1 10 0\"/><circle class=\"plug_pin\" cx=\"0\" cy=\"6\" r=\"1.6\"/>";
	const	face = plug || sign;

	return (
		"<svg class=\"cable_preview\" viewBox=\"0 0 300 70\">" +
		"<g class=\"link group_custom line_" + draft.line + "\" style=\"--cable: " + draft.color + "; --cable_w: 3\">" +
		"<path class=\"link_line\" d=\"M62 35H238\"/>" +
		"<g class=\"plug_end\" transform=\"translate(40 35) scale(1.7)\">" + face + "</g>" +
		"<g class=\"plug_end\" transform=\"translate(260 35) scale(1.7)\">" + face + "</g>" +
		"</g></svg>"
	);
}

/*
** MAKES A KIND OF CABLE, OR CHANGES ONE OF YOURS (id): ITS NAME, ITS
** COLOUR, ITS LINE (SOLID, DASHED, DOTTED), ITS PLUG'S FACE (FROM A BUILT-IN
** PLUG, OR AN .svg; OR NO PLUG, LIKE A RADIO LINK) AND PHOTOS OF HOW IT LOOKS.
*/
function
	cable_kind_edit(id)
{
	const	old = id && app.doc.connectors[id] ? app.doc.connectors[id] : null;
	const	draft = old ? JSON.parse(JSON.stringify(old)) : {name: {en: "", tr: ""}, color: "#E0A030", line: "solid", plug: {inner: CONNECTORS.rj11.plug, view: "-12 -9 24 18", body: false}};
	const	photos = cable_photos(id || "").slice();
	const	added = {};
	const	body = el("div", "cable_editor");
	const	grid = el("div", "fields");
	const	preview = el("div", "cable_preview_box");
	const	name_en = el("input", "input");
	const	name_tr = el("input", "input");
	const	color = el("input", "input color_input");
	const	line = el("select", "input");
	const	start = el("select", "input");
	const	body_tick = el("input");
	const	plug_tick = el("input");
	const	photo_box = el("div");

	draft.plug_on = !!draft.plug;
	draft.plug = draft.plug || {inner: CONNECTORS.rj11.plug, view: "-12 -9 24 18", body: false};

	function
		redraw()
	{
		preview.innerHTML = cable_preview(draft);
		start.disabled = !draft.plug_on;
		body_tick.disabled = !draft.plug_on;
	}

	function
		photos_draw()
	{
		photo_box.innerHTML = "";
		photo_box.appendChild(
			photo_strip(
				photos,
				async function()
				{
					const	file = await picture_store_pick();

					if (file)
					{
						added[file.id] = file;
						photos.push(file.id);
						photos_draw();
					}
				},
				function(file_id) { photos.splice(photos.indexOf(file_id), 1); photos_draw(); }
			)
		);
	}

	function
		row(label, node)
	{
		grid.appendChild(el("label", null, label));
		grid.appendChild(node);
	}

	name_en.value = draft.name.en || "";
	name_tr.value = draft.name.tr || "";
	name_en.placeholder = "RJ12, M12, Profibus ...";
	row(t(1262), name_en);
	row(t(1263), name_tr);
	color.type = "color";
	color.value = draft.color;
	color.addEventListener("input", function() { draft.color = color.value; redraw(); });
	row(t(1368), color);
	[["solid", 1369], ["dashed", 1370], ["dotted", 1371]].forEach(
		function(pair)
		{
			const	option = el("option", null, t(pair[1]));

			option.value = pair[0];
			line.appendChild(option);
		}
	);
	line.value = draft.line;
	line.addEventListener("change", function() { draft.line = line.value; redraw(); });
	row(t(1372), line);

	/* A PLUG, OR NONE (A RADIO-LIKE LINK, NO PORT) */
	plug_tick.type = "checkbox";
	plug_tick.checked = draft.plug_on;
	plug_tick.addEventListener("change", function() { draft.plug_on = plug_tick.checked; redraw(); });
	const	plug_row = el("label", "shared_pick");

	plug_row.append(plug_tick, el("span", null, t(1374)));
	row(t(1373), plug_row);

	/* ITS FACE: FROM A BUILT-IN PLUG, OR AN .svg WITH A BODY BEHIND IT */
	const	pick = el("option", null, "—");

	pick.value = "";
	start.appendChild(pick);
	CONNECTORS_BUILTIN.filter(function(one) { return (!!CONNECTORS[one].plug); }).forEach(
		function(one)
		{
			const	option = el("option", null, local(CONNECTORS[one].name));

			option.value = one;
			start.appendChild(option);
		}
	);
	start.addEventListener(
		"change",
		function()
		{
			if (!start.value)
				return ;

			draft.plug = {inner: CONNECTORS[start.value].plug, view: "-12 -9 24 18", body: false};
			body_tick.checked = false;
			redraw();
		}
	);
	row(t(1375), start);

	const	svg_row = el("div", "row");
	const	import_button = button("button", "image", t(1376), async function()
	{
		const	path = await window.qp.browse("open", t(501));

		if (!path)
			return ;

		const	read = await call("disk.read_text", {path: path});
		const	picture = read.ok ? svg_picture(read.data) : null;

		if (!picture)
		{
			toast(t(514), "error");
			return ;
		}

		draft.plug = {inner: picture.inner, view: picture.view, body: body_tick.checked};
		start.value = "";
		redraw();
	});

	body_tick.type = "checkbox";
	body_tick.checked = !!draft.plug.body;
	body_tick.addEventListener("change", function() { draft.plug.body = body_tick.checked; redraw(); });
	svg_row.appendChild(import_button);
	svg_row.appendChild(el("label", "shared_pick")).append(body_tick, el("span", null, t(1377)));
	row(t(1378), svg_row);
	body.appendChild(preview);
	body.appendChild(grid);
	body.appendChild(el("h3", "card_title", t(1160)));
	body.appendChild(photo_box);
	redraw();
	photos_draw();
	modal_open({
		title: old ? t(1366) : t(1367),
		body: body,
		buttons: (old ? [{text: t(136), icon: "trash", kind: "danger", run: function() { modal_close(); cable_kind_delete(id); }}] : []).concat([
			{text: t(901), run: function() { modal_close(); }},
			{
				text: t(1379),
				icon: "save",
				kind: "primary",
				run: function()
				{
					const	en = name_en.value.trim() || name_tr.value.trim();
					const	tr = name_tr.value.trim() || en;
					var		new_id = id;

					if (!en)
					{
						toast(t(1282), "error");
						return ;
					}

					if (!new_id)
					{
						new_id = "cable_" + (en.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "own").slice(0, 30);

						while (CONNECTORS[new_id])
							new_id += "_2";
					}

					modal_close();
					change(
						function()
						{
							app.doc.connectors = app.doc.connectors || {};
							app.doc.cable_photos = app.doc.cable_photos || {};
							app.doc.connectors[new_id] = {id: new_id, name: {en: en, tr: tr}, color: draft.color, line: draft.line, plug: draft.plug_on ? draft.plug : null};
							Object.keys(added).forEach(function(file_id) { app.doc.files[file_id] = added[file_id]; });
							app.doc.cable_photos[new_id] = photos;

							if (!photos.length)
								delete app.doc.cable_photos[new_id];

							types_load();

							if (!id)
								ed.cable_kind = new_id;
						}
					);
					toast(t(1380, en), "good");
				}
			}
		])
	});
	modal_layer.querySelector(".modal").style.width = "620px";
}

/* TAKES ONE OF YOUR CABLE KINDS AWAY: ITS CABLES BECOME ETHERNET (CTRL + Z BRINGS IT BACK) */
function
	cable_kind_delete(id)
{
	var		used = 0;

	change(
		function()
		{
			app.doc.maps.forEach(
				function(map)
				{
					map.links.forEach(
						function(link)
						{
							if (link.kind === id || link.kind_b === id)
								used++;

							if (link.kind === id)
								link.kind = "rj45";

							if (link.kind_b === id)
								link.kind_b = null;
						}
					);
				}
			);
			delete app.doc.connectors[id];
			delete (app.doc.cable_photos || {})[id];

			if (ed.cable_kind === id)
				ed.cable_kind = "rj45";

			types_load();
		}
	);

	if (used)
		toast(t(1381, used), "good");
}

/* HOW A KIND OF CABLE LOOKS: ITS PHOTOS, FOR EVERY CABLE OF THAT KIND (A BUILT-IN ONE TOO) */
function
	cable_photos_card(kind)
{
	const	box = card(t(1382, local(CONNECTORS[connector_id(kind)].name)));
	const	id = connector_id(kind);

	box.appendChild(
		photo_strip(
			cable_photos(id),
			async function()
			{
				const	file = await picture_store_pick();

				if (file)
					change(function() { app.doc.files[file.id] = file; app.doc.cable_photos = app.doc.cable_photos || {}; app.doc.cable_photos[id] = cable_photos(id).concat([file.id]); });
			},
			function(file_id)
			{
				photo_view(file_id, function() { change(function() { app.doc.cable_photos[id] = cable_photos(id).filter(function(one) { return (one !== file_id); }); }); });
			}
		)
	);

	if (CONNECTORS[id].custom && !app.readonly)
		box.appendChild(el("div", "row end")).appendChild(button("button", "edit", t(1366), function() { cable_kind_edit(id); }));

	return (box);
}

/* A BUTTON SHOWING A CONNECTOR; A CLICK OPENS THE GRID TO PICK ANOTHER */
function
	connector_button(value, on_pick, same)
{
	const	node = el("button", "input connector_pick");

	node.type = "button";

	if (value)
	{
		node.innerHTML = connector_icon(value);
		node.appendChild(el("span", null, local(CONNECTORS[connector_id(value)].name)));
	}
	else
		node.appendChild(el("span", null, t(1204)));

	node.disabled = app.readonly;
	node.addEventListener(
		"click",
		function()
		{
			const	body = connector_grid(value, function(id) { modal_close(); on_pick(id); }, same);

			modal_open({title: t(1202), body: body, buttons: [{text: t(901), run: function() { modal_close(); }}]});
			modal_layer.querySelector(".modal").style.width = "640px";
		}
	);
	return (node);
}

/* WHICH PORT ONE END OF A CABLE IS IN: A LIST OF THE OBJECT'S PORTS THAT FIT */
function
	port_select(link, end)
{
	const	item = link[end] ? item_of(link[end]) : null;
	const	object = item ? object_of(item.object) : null;
	const	kind = link_connector(link, end);
	const	node = el("select", "input");
	const	none = el("option", null, t(1206));

	if (!object || !CONNECTORS[kind].plug)
		return (null);

	none.value = "";
	node.appendChild(none);
	ports_of(object).forEach(
		function(port)
		{
			const	user = port_user(object.id, port.key, link);
			const	option = el("option", null, port_text(port) + (user ? " · " + t(1207) : ""));

			option.value = port.key;
			option.disabled = !connector_fits(kind, port.connector) || !!user;
			node.appendChild(option);
		}
	);
	node.value = link[end + "_port"] || "";
	node.disabled = app.readonly;
	node.addEventListener("change", function() { change(function() { link[end + "_port"] = node.value || null; }); });
	return (node);
}

/* NOTES OF AN OBJECT */
function
	notes_card(object)
{
	const	box = card(t(831));
	const	area = el("textarea", "input");

	area.value = object.note || "";
	area.placeholder = t(832);
	area.disabled = app.readonly;
	area.addEventListener("change", function() { change(function() { object.note = area.value; }); });
	box.appendChild(area);
	return (box);
}

/* ****************************** PHOTOS ******************************** */

const	PHOTO_SIDE = 1600; /* THE LONGEST SIDE OF A PHOTO KEPT IN THE PROJECT */
const	PHOTO_QUALITY = 0.82; /* JPEG */
const	photo_cache = {}; /* FILE ID -> A data: URL, READ ONCE */
const	photo_sizes = {}; /* FILE ID -> {w, h}, OF THE ONES SHOWN IN A LOG */

/* A PICTURE (BASE64) MADE SMALLER: A JPEG, PHOTO_SIDE AT MOST. BASE64 */
function
	photo_shrink(base64, mime)
{
	return (new Promise(
		function(resolve)
		{
			const	picture = new Image();

			picture.onload = function()
			{
				try
				{
					const	scale = Math.min(1, PHOTO_SIDE / Math.max(picture.naturalWidth, picture.naturalHeight));
					const	canvas = document.createElement("canvas");
					const	context = canvas.getContext("2d");

					canvas.width = Math.round(picture.naturalWidth * scale);
					canvas.height = Math.round(picture.naturalHeight * scale);
					context.fillStyle = "#FFF";
					context.fillRect(0, 0, canvas.width, canvas.height);
					context.imageSmoothingQuality = "high";
					context.drawImage(picture, 0, 0, canvas.width, canvas.height);
					resolve(canvas.toDataURL("image/jpeg", PHOTO_QUALITY).split(",")[1]);
				}
				catch (error)
				{
					resolve(null);
				}
			};
			picture.onerror = function() { resolve(null); };
			picture.src = "data:" + mime + ";base64," + base64;
		}
	));
}

/* ASKS FOR PHOTOS, MAKES EACH ONE SMALLER AND PUTS IT IN THE OBJECT */
async function
	photo_add(object)
{
	const	path = await window.qp.browse("open", t(1161));
	const	types = {png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", webp: "image/webp"};

	if (!path)
		return ;

	await photo_add_path(object, path, types[path.split(".").pop().toLowerCase()] || "image/jpeg");
}

async function
	photo_add_path(object, path, mime)
{
	const	read = await call("disk.read_picture", {path: path});

	if (!read.ok)
	{
		toast_answer(read);
		return ;
	}

	await photo_add_data(object, read.data, mime, path.split(/[\\/]/).pop().replace(/\.[^.]+$/, ""));
}

/* A PICTURE (BASE64) AS A PHOTO OF OBJECT, MADE SMALLER: FROM A FILE, OR PASTED */
async function
	photo_add_data(object, data, mime, base)
{
	const	small = await photo_shrink(data, mime);

	if (!small)
	{
		toast(t(1132), "error");
		return ;
	}

	const	name = base + ".jpg";
	const	answer = await call("file.add_data", {name: name, data: small});

	if (!answer.ok)
	{
		toast_answer(answer);
		return ;
	}

	photo_cache[answer.data.id] = "data:image/jpeg;base64," + small;
	change(
		function()
		{
			app.doc.files[answer.data.id] = {id: answer.data.id, name: name, size: answer.data.size, added: now_text()};
			/* ITS OWN, NEXT TO ITS VARIANT'S (MAKE STATIC GIVES IT TO THE VARIANT) */
			object.photos = (object.photos || []).concat([answer.data.id]);
			object_note_history(object, "photo:" + name);
		}
	);
	toast(t(1162, size_text(data.length * 3 / 4), size_text(answer.data.size)), "good");
}

/*
** THE OBJECT A PASTED OR DROPPED PHOTO IS FOR: THE ONE WHOSE WINDOW IS OPEN,
** ELSE THE ONE OBJECT SELECTED ON THE MAP. null: NONE.
*/
function
	photo_target()
{
	if (object_window.stack && modal_layer.querySelector(".object_modal"))
		return (object_of(object_window.stack[object_window.stack.length - 1]));

	if (app.view === "map" && !modal_is_open() && selected_items().length === 1 && selected_items()[0].kind === "object")
		return (object_of(selected_items()[0].object));

	return (null);
}

/* A PICTURE ON THE CLIPBOARD (A SCREENSHOT, A COPIED IMAGE) PASTED AS A PHOTO. true: IT WAS ONE */
function
	photo_paste(event)
{
	const	editor = app.te && app.te.meta.model ? app.te : null;
	const	object = editor ? null : photo_target();
	const	items = event.clipboardData ? Array.prototype.slice.call(event.clipboardData.items || []) : [];
	const	item = items.find(function(one) { return (one.kind === "file" && /^image\//.test(one.type)); });

	if ((!object && !editor) || !item || app.readonly)
		return (false);

	const	blob = item.getAsFile();
	const	reader = new FileReader();
	const	base = t(1357) + " " + date_text(now_text()).replace(/[^0-9A-Za-z]+/g, "-");

	reader.onload = async function()
	{
		const	text = String(reader.result);
		const	data = text.slice(text.indexOf(",") + 1);

		/* THE VARIANT EDITOR IS OPEN: A PHOTO OF THE MODEL */
		if (editor)
		{
			const	file = await picture_store_data(data, item.type, base);

			if (file && app.te === editor)
				te_model_add(file, "photos");

			return ;
		}

		photo_add_data(object, data, item.type, base);
	};
	reader.readAsDataURL(blob);
	return (true);
}

/* A PHOTO'S data: URL, FROM THE CACHE OR READ FROM THE PROJECT */
async function
	photo_url(file_id)
{
	if (photo_cache[file_id])
		return (photo_cache[file_id]);

	const	answer = await call("file.read", {id: file_id});

	if (!answer.ok)
		return (null);

	photo_cache[file_id] = "data:image/jpeg;base64," + answer.data;
	return (photo_cache[file_id]);
}

/* WHAT IS PICKED AMONG AN OBJECT'S PHOTOS (DEL, CTRL + DEL, MAKE STATIC ...) */
const	PHOTO_PICK = {owner: null, ids: [], last: null};

/* IS A PHOTO ONE OF ITS VARIANT'S (STATIC: EVERY ONE OF THE MODEL HAS IT) */
function
	photo_static(object, file_id)
{
	const	variant = variant_linked(object);

	return (!!variant && (variant.meta.photos || []).indexOf(file_id) >= 0);
}

/*
** PHOTOS TAKEN AWAY FROM AN OBJECT: ITS OWN GO; A STATIC ONE IS ONLY HIDDEN
** ON IT (object.photos_off), UNLESS everywhere (CTRL + DEL): THEN IT LEAVES
** THE VARIANT, SO EVERY ONE OF THE MODEL.
*/
function
	photo_drop(object, ids, everywhere)
{
	const	variant = variant_linked(object);

	ids.forEach(
		function(file_id)
		{
			if (photo_static(object, file_id))
			{
				if (everywhere)
				{
					const	meta = JSON.parse(JSON.stringify(variant_linked(object).meta));

					meta.photos = meta.photos.filter(function(id) { return (id !== file_id); });
					variant_meta_save(variant_linked(object), meta);
				}
				else
					object.photos_off = unique_list((object.photos_off || []).concat([file_id]));
			}

			object.photos = (object.photos || []).filter(function(id) { return (id !== file_id); });
		}
	);

	if (variant && object.photos_off && !object.photos_off.length)
		delete object.photos_off;
}

/* MAKE STATIC: ITS OWN PICKED PHOTOS GO TO ITS VARIANT (EVERY ONE OF THE MODEL SHOWS THEM) */
function
	photo_make_static(object, ids)
{
	const	variant = variant_linked(object);
	const	mine = ids.filter(function(id) { return (!photo_static(object, id)); });

	if (!variant || !mine.length)
		return ;

	const	meta = JSON.parse(JSON.stringify(variant.meta));

	meta.photos = unique_list((meta.photos || []).concat(mine));
	variant_meta_save(variant, meta);
	object.photos = (object.photos || []).filter(function(id) { return (mine.indexOf(id) < 0); });
}

/* REMOVE FROM STATIC: THE VARIANT LETS GO OF THEM, THIS OBJECT KEEPS THEM AS ITS OWN */
function
	photo_unstatic(object, ids)
{
	const	variant = variant_linked(object);
	const	shared = ids.filter(function(id) { return (photo_static(object, id)); });

	if (!variant || !shared.length)
		return ;

	const	meta = JSON.parse(JSON.stringify(variant.meta));

	meta.photos = (meta.photos || []).filter(function(id) { return (shared.indexOf(id) < 0); });
	variant_meta_save(variant, meta);
	object.photos = unique_list((object.photos || []).concat(shared));
}

/* DEL (CTRL + DEL: FROM THE VARIANT TOO) ON PICKED PHOTOS. 1: THERE WERE SOME */
function
	photos_pick_delete(everywhere)
{
	const	object = object_of(PHOTO_PICK.owner);
	const	ids = PHOTO_PICK.ids.filter(function(id) { return (document.querySelector(".photo_thumb[data-photo=\"" + id + "\"]")); });

	if (!object || !ids.length || app.readonly)
		return (0);

	PHOTO_PICK.ids = [];
	change(function() { photo_drop(object, ids, everywhere); });
	object_window_refresh();
	return (1);
}

function
	photos_pick_paint()
{
	document.querySelectorAll(".photo_thumb[data-photo]").forEach(function(thumb) { thumb.classList.toggle("picked", PHOTO_PICK.ids.indexOf(thumb.dataset.photo) >= 0); });
	document.querySelectorAll(".photo_tools").forEach(function(row) { row.hidden = !PHOTO_PICK.ids.length; });
}

/*
** THE PHOTOS OF THE DEVICE: ITS VARIANT'S (STATIC, AN AMBER DOT) AND ITS OWN.
** A CLICK PICKS ONE (CTRL: ONE MORE, SHIFT: ALL BETWEEN), A DOUBLE CLICK
** OPENS IT. PICKED: MAKE STATIC, REMOVE FROM STATIC, DEL, CTRL + DEL.
*/
function
	photos_card(object)
{
	const	box = card(t(1160));
	const	grid = el("div", "photo_grid");
	const	variant = variant_linked(object);
	const	list = variant_list(object, "photos");
	const	tools = el("div", "row photo_tools");
	const	hidden = variant ? (object.photos_off || []).filter(function(id) { return ((variant.meta.photos || []).indexOf(id) >= 0); }) : [];

	box.dataset.drop = "photos";
	box.dataset.object = object.id;

	if (PHOTO_PICK.owner !== object.id)
	{
		PHOTO_PICK.owner = object.id;
		PHOTO_PICK.ids = [];
		PHOTO_PICK.last = null;
	}

	PHOTO_PICK.ids = PHOTO_PICK.ids.filter(function(id) { return (list.indexOf(id) >= 0); });

	function
		pick(file_id, event)
	{
		const	at = PHOTO_PICK.ids.indexOf(file_id);

		if (event.shiftKey && PHOTO_PICK.last)
		{
			const	from = list.indexOf(PHOTO_PICK.last);
			const	to = list.indexOf(file_id);

			list.slice(Math.min(from, to), Math.max(from, to) + 1).forEach(function(id) { if (PHOTO_PICK.ids.indexOf(id) < 0) PHOTO_PICK.ids.push(id); });
		}
		else if (event.ctrlKey || event.metaKey)
		{
			if (at >= 0)
				PHOTO_PICK.ids.splice(at, 1);
			else
				PHOTO_PICK.ids.push(file_id);

			PHOTO_PICK.last = file_id;
		}
		else
		{
			PHOTO_PICK.ids = at >= 0 && PHOTO_PICK.ids.length === 1 ? [] : [file_id];
			PHOTO_PICK.last = file_id;
		}

		photos_pick_paint();
	}

	list.forEach(
		function(file_id)
		{
			const	thumb = el("button", "photo_thumb" + (PHOTO_PICK.ids.indexOf(file_id) >= 0 ? " picked" : ""));
			const	picture = el("img");

			thumb.type = "button";
			thumb.dataset.photo = file_id;
			picture.alt = "";
			thumb.appendChild(picture);
			photo_url(file_id).then(function(url) { if (url) picture.src = url; });
			thumb.addEventListener("click", function(event) { pick(file_id, event); });
			thumb.addEventListener("dblclick", function() { photo_open(object, file_id); });

			/* STATIC: EVERY ONE OF THIS MODEL HAS IT */
			if (photo_static(object, file_id))
			{
				thumb.classList.add("shared");
				thumb.title = t(1353, local(variant.meta.name));
			}

			grid.appendChild(thumb);
		}
	);

	if (!app.readonly)
	{
		const	add = button("photo_thumb add", "image", null, function() { photo_add(object); });

		add.title = t(1161);
		grid.appendChild(add);
	}

	box.appendChild(grid);

	/* WHAT CAN BE DONE WITH THE PICKED ONES */
	if (!app.readonly)
	{
		if (variant)
		{
			tools.appendChild(button("button small", "link", t(1398), function() { const ids = PHOTO_PICK.ids.slice(); change(function() { photo_make_static(object, ids); }); })).title = t(1399);
			tools.appendChild(button("button small", "unlock", t(1400), function() { const ids = PHOTO_PICK.ids.slice(); change(function() { photo_unstatic(object, ids); }); })).title = t(1401);
		}

		tools.appendChild(button("button small danger", "trash", t(828), function() { photos_pick_delete(false); })).title = variant ? t(1402) : "Del";
		tools.hidden = !PHOTO_PICK.ids.length;
		box.appendChild(tools);

		/* STATIC ONES HIDDEN ON THIS ONE: THEY CAN COME BACK */
		if (hidden.length)
			box.appendChild(el("div", "row end")).appendChild(button("button small", "undo", t(1403, hidden.length), function() { change(function() { object.photos_off = (object.photos_off || []).filter(function(id) { return (hidden.indexOf(id) < 0); }); }); }));
	}

	return (box);
}

/* FILES PUT IN THE PROJECT FOR THIS OBJECT: DRIVERS, PICTURES, MANUALS */
function
	files_card(object)
{
	const	box = card(t(833));
	const	list = el("div", "stack");

	box.dataset.drop = "files";
	box.dataset.object = object.id;

	variant_list(object, "files").forEach(
		function(file_id)
		{
			const	file = app.doc.files[file_id];
			const	row = el("div", "file_row");
			const	variant = variant_linked(object);

			if (!file)
				return ;

			row.innerHTML = icon(variant && (variant.meta.files || []).indexOf(file_id) >= 0 ? "link" : "file");
			row.appendChild(el("span", null, file.name));
			row.appendChild(el("small", null, size_text(file.size)));

			/* A MANUAL, A PICTURE ...: A CLICK SHOWS IT */
			if (file_kind(file.name))
			{
				row.classList.add("seen");
				row.title = t(1748);
				row.addEventListener("click", function(event) { if (!event.target.closest("button")) file_show(file_id); });
			}

			row.appendChild(button("icon_button small", "down", null, function() { file_save_out(file_id); }));

			if (!app.readonly)
				row.appendChild(button("icon_button small", "trash", null, function() { change(function() { variant_list_remove(object, "files", file_id); }); }));

			list.appendChild(row);
		}
	);

	if (!app.readonly)
		list.appendChild(button("button wide", "plus", t(834), function() { file_add_to(object); }));

	box.appendChild(list);
	return (box);
}

/* A LINE OF AN OBJECT'S HISTORY, IN WORDS */
function
	history_text(entry)
{
	const	text = entry.text;

	if (text === "created")
		return (t(836));

	if (text === "imported")
		return (t(1645));

	if (text.indexOf("ai:") === 0)
		return (t(1671, agent_name(text.slice(3))));

	if (text.indexOf("Found by Scope on ") === 0)
		return (t(1646, text.slice(18)));

	if (text.indexOf("added:") === 0)
		return (t(837, local(type_of(text.slice(6)).meta.name)));

	if (text.indexOf("file:") === 0)
		return (t(838, text.slice(5)));

	if (text.indexOf("variant:") === 0)
		return (t(1354, text.slice(8)));

	if (text.indexOf("unlinked:") === 0)
		return (t(1355, text.slice(9)));

	return (text);
}

function
	time_text(iso)
{
	const	date = new Date(iso);

	return (isNaN(date.getTime()) ? "" : date.toLocaleTimeString(app.lang === "tr" ? "tr-TR" : "en-GB", {hour: "2-digit", minute: "2-digit"}));
}

/* AN ENTRY IN THE HISTORY AS IT IS NOW (SOMEONE ELSE MAY HAVE CHANGED IT MEANWHILE): ITS PLACE, OR -1 */
function
	history_find(object, entry)
{
	return ((object && object.history || []).findIndex(function(one) { return (one.at === entry.at && one.text === entry.text); }));
}

/* TAKES ONE ENTRY OUT, OR PUTS made IN ITS PLACE. THE HISTORY STAYS IN THE ORDER OF TIME */
function
	history_change(object, entry, made)
{
	change(
		function()
		{
			const	now = object_of(object.id);
			const	at = history_find(now, entry);

			if (at < 0)
				return ;

			if (!made)
			{
				now.history.splice(at, 1);
				return ;
			}

			now.history[at] = made;
			now.history.sort(function(a, b) { return ((new Date(a.at) - new Date(b.at)) || 0); });
		}
	);
}

/* AN ENTRY'S WORDS AND ITS TIME, IN A SMALL WINDOW */
function
	history_ask(object, entry)
{
	const	body = el("div", "stack");
	const	text = el("input", "input");
	const	when = el("input", "input");
	const	date = new Date(entry.at);
	const	shown = history_text(entry);
	const	start = isNaN(date.getTime()) ? "" : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

	text.value = shown;
	when.type = "datetime-local";
	when.value = start;
	[[1484, text], [1504, when]].forEach(function(pair) { body.appendChild(el("label", "muted", t(pair[0]))); body.appendChild(pair[1]); });

	function
		save()
	{
		const	words = text.value.trim();

		if (!words)
		{
			text.focus();
			return ;
		}

		/* WHAT WAS NOT TOUCHED STAYS AS IT WAS: OUR OWN WORDS CHANGE WITH THE LANGUAGE */
		const	made = {
			at: when.value && when.value !== start ? new Date(when.value).toISOString() : entry.at,
			text: words === shown ? entry.text : words
		};

		modal_close();

		if (made.at !== entry.at || made.text !== entry.text)
			history_change(object, entry, made);
	}

	[text, when].forEach(function(node) { node.addEventListener("keydown", function(event) { if (event.key === "Enter") { event.preventDefault(); save(); } }); });
	modal_open({
		title: t(835),
		body: body,
		buttons: [
			{text: t(828), kind: "danger", icon: "trash", run: function() { modal_close(); history_change(object, entry, null); }},
			{text: t(901), run: function() { modal_close(); }},
			{text: t(902), kind: "primary", run: save}
		]
	});
	setTimeout(function() { text.focus(); text.select(); }, 30);
}

/*
** THE OBJECT'S HISTORY AS A TIMELINE, NEWEST FIRST (THE LIVE TRACKING CARD). THE
** LAST SIX, THE REST ON A CLICK. EACH ONE CAN BE CHANGED OR TAKEN OUT.
*/
const	HISTORY_SHOWN = 6;

function
	history_card(object)
{
	const	box = card(t(835), "");
	const	line = el("div", "timeline");
	const	history = (object.history || []).slice().reverse();

	if (!history.length)
		return (null);

	history.forEach(
		function(entry, index)
		{
			const	row = el("div", "timeline_row history_row" + (index > 0 ? " old" : ""));
			const	head = row.appendChild(el("div", "log_head"));
			const	words = head.appendChild(el("div"));

			words.appendChild(el("b", null, history_text(entry)));
			words.appendChild(el("small", null, date_text(entry.at) + " " + time_text(entry.at)));

			if (!app.readonly)
			{
				head.appendChild(button("icon_button small", "edit", null, function() { history_ask(object, entry); })).title = t(1523);
				head.appendChild(button("icon_button small", "trash", null, function() { history_change(object, entry, null); })).title = t(828);
			}

			row.hidden = index >= HISTORY_SHOWN;
			line.appendChild(row);
		}
	);
	box.appendChild(line);

	if (history.length > HISTORY_SHOWN)
	{
		const	more = button("button small history_more", null, t(1363, history.length), function() { line.querySelectorAll(".timeline_row").forEach(function(row) { row.hidden = false; }); more.remove(); });

		box.appendChild(more);
	}

	return (box);
}

/* X, Y, W, H OF AN ITEM, AS FIGMA'S DESIGN PANEL */
function
	position_card(item)
{
	const	box = card(t(839));
	const	grid = el("div", "xywh");

	["x", "y", "w", "h"].forEach(
		function(key)
		{
			const	wrap = el("label", "num");
			const	input = el("input", "input");

			wrap.appendChild(el("span", null, key.toUpperCase()));
			input.type = "number";
			input.value = Math.round(item[key]);
			input.disabled = app.readonly || (item.kind === "text" && (key === "w" || key === "h"));
			input.addEventListener(
				"change",
				function()
				{
					const	value = Number(input.value);

					if (!isNaN(value))
						change(
							function()
							{
								/* A DRAWING MOVES ITS POINTS; ITS SIZE COMES FROM THEM */
								if (item.kind === "draw" && (key === "x" || key === "y"))
								{
									item_moved(item, key === "x" ? value - item.x : 0, key === "y" ? value - item.y : 0);
									draw_fit(item);
								}
								else if (item.kind !== "draw")
									item[key] = key === "w" || key === "h" ? Math.max(16, value) : value;
							}
						);
				}
			);
			wrap.appendChild(input);
			grid.appendChild(wrap);
		}
	);
	box.appendChild(grid);

	/* A FRAME: ITS TURN AND ITS CORNER RADIUS */
	if (item.kind === "room")
	{
		const	more = el("div", "xywh");

		[["rotate", "°", -180, 180], ["radius", "R", 0, 9999]].forEach(
			function(one)
			{
				const	wrap = el("label", "num");
				const	input = el("input", "input");

				wrap.appendChild(el("span", null, one[1]));
				input.type = "number";
				input.min = one[2];
				input.max = one[3];
				input.value = Math.round((item[one[0]] || 0) * 10) / 10;
				input.disabled = app.readonly || !!item.locked;
				input.title = t(one[0] === "rotate" ? 1316 : 1313);
				input.addEventListener(
					"change",
					function()
					{
						const	value = clamp(Number(input.value) || 0, one[2], one[0] === "radius" ? Math.min(item.w, item.h) / 2 : one[3]);

						change(
							function()
							{
								if (value)
									item[one[0]] = Math.round(value * 10) / 10;
								else
									delete item[one[0]];
							}
						);
					}
				);
				wrap.appendChild(input);
				more.appendChild(wrap);
			}
		);
		box.appendChild(more);

		if (!app.readonly && !item.locked)
		{
			const	row = el("div", "row");

			row.appendChild(button("button", "te_pen", t(1314), function() { shape_edit(item); }));

			if (item.rotate || item.shape)
				row.appendChild(button("button", "room", t(1315), function() { change(function() { delete item.rotate; delete item.shape; }); }));

			box.appendChild(row);
		}
	}

	/* LOCKED: IT CANNOT BE PICKED ON THE MAP, MOVED OR DELETED */
	if (!app.readonly)
		box.appendChild(setting_row(t(1317), t(1318), switch_control(!!item.locked, function() { select_exact([item.id], false); lock_selection(); })));

	return (box);
}

/* ************************** SEVERAL AT ONCE *************************** */

/* WHAT THEY ALL HAVE IN COMMON, OR null: THEY DIFFER ("MIXED") */
function
	many_value(items, read)
{
	const	first = read(items[0]);

	return (items.every(function(item) { return (read(item) === first); }) ? first : null);
}

/* A NUMBER OF SEVERAL ITEMS: EMPTY AND "MIXED" WHEN THEY DIFFER. on_set GETS WHAT IS TYPED */
function
	many_number(name, value, disabled, on_set)
{
	const	wrap = el("label", "num");
	const	input = el("input", "input");

	wrap.appendChild(el("span", null, name));
	input.type = "number";
	input.value = value === null ? "" : String(value);
	input.placeholder = value === null ? t(1696) : "";
	input.disabled = app.readonly || disabled;
	input.addEventListener("change", function() { if (input.value.trim() !== "" && !isNaN(Number(input.value))) on_set(Number(input.value)); });
	wrap.appendChild(input);
	return (wrap);
}

/* SMALL BUTTONS TO PICK FROM (COLOURS, WIDTHS); make DRESSES EACH ONE */
function
	many_swatches(values, value, make, on_pick)
{
	const	row = el("div", "swatches");

	values.forEach(
		function(one)
		{
			const	node = el("button", "swatch" + (value === one ? " active" : ""));

			node.type = "button";
			node.disabled = app.readonly;
			make(node, one);
			node.addEventListener("click", function() { on_pick(one); });
			row.appendChild(node);
		}
	);

	if (value === null)
		row.appendChild(el("span", "mixed", t(1696)));

	return (row);
}

/*
** WHAT SEVERAL SELECTED ITEMS LET CHANGE TOGETHER: THE COLOUR OF THE FRAMES, TEXTS AND
** DRAWINGS AMONG THEM, AND WHAT ONLY ONE KIND HAS WHEN THEY ARE ALL OF IT. null: NOTHING.
*/
function
	many_look(items)
{
	const	grid = el("div", "fields");
	const	colored = items.filter(function(item) { return (item.kind !== "object"); });
	const	all = function(kind) { return (items.every(function(item) { return (item.kind === kind); })); };
	const	drawings = colored.every(function(item) { return (item.kind === "draw"); });

	if (!colored.length)
		return (null);

	/* A DRAWING'S OWN COLOUR ("") IS THE THEME'S; OTHERS START WITH THE FIRST */
	grid.appendChild(el("label", null, t(852)));
	grid.appendChild(
		many_swatches(
			(drawings ? [""] : []).concat(ROOM_COLORS),
			many_value(colored, function(item) { return (item.color || (item.kind === "draw" ? "" : ROOM_COLORS[0])); }),
			function(node, color) { node.style.background = color || "var(--icon)"; },
			function(color) { change(function() { colored.forEach(function(item) { item.color = color || null; }); }); }
		)
	);

	if (all("draw"))
	{
		grid.appendChild(el("label", null, t(1187)));
		grid.appendChild(
			many_swatches(
				DRAW_WIDTHS,
				many_value(items, function(item) { return (item.width || 2.5); }),
				function(node, width) { node.classList.add("width"); node.title = String(width); node.style.setProperty("--w", Math.max(1.5, width) + "px"); },
				function(width) { change(function() { items.forEach(function(item) { item.width = width; }); }); }
			)
		);
	}

	if (all("text"))
	{
		grid.appendChild(el("label", null, t(851)));
		grid.appendChild(many_number("", many_value(items, function(item) { return (item.font || 16); }), false, function(value) { change(function() { items.forEach(function(item) { item.font = clamp(value || 16, 8, 200); }); }); })).classList.add("plain");
	}

	return (grid);
}

/*
** WHERE SEVERAL SELECTED ITEMS ARE, HOW BIG, AND WHETHER THEY ARE LOCKED. A NUMBER
** TYPED IS EVERY ONE'S. LOCKED ONES STAY AS THEY ARE; A TEXT'S SIZE COMES FROM ITS
** LETTERS, A DRAWING'S FROM ITS POINTS.
*/
function
	many_position(items)
{
	const	box = card(t(839));
	const	grid = el("div", "xywh");
	const	free = items.filter(function(item) { return (!item.locked); });
	const	locked = items.length - free.length;

	["x", "y", "w", "h"].forEach(
		function(key)
		{
			const	size = key === "w" || key === "h";
			const	fixed = !free.length || (size && items.some(function(item) { return (item.kind === "text" || item.kind === "draw"); }));

			grid.appendChild(
				many_number(
					key.toUpperCase(),
					many_value(items, function(item) { return (Math.round(item[key])); }),
					fixed,
					function(value)
					{
						change(
							function()
							{
								free.forEach(
									function(item)
									{
										const	before = item[key];

										item[key] = size ? Math.max(16, value) : value;

										if (item.kind === "draw")
										{
											item_moved(item, key === "x" ? value - before : 0, key === "y" ? value - before : 0);
											draw_fit(item);
										}
									}
								);
							}
						);
					}
				)
			);
		}
	);
	box.appendChild(grid);

	if (items.every(function(item) { return (item.kind === "room"); }))
	{
		const	more = el("div", "xywh");

		[["rotate", "°", 1316], ["radius", "R", 1313]].forEach(
			function(one)
			{
				const	node = many_number(
					one[1],
					many_value(items, function(item) { return (Math.round((item[one[0]] || 0) * 10) / 10); }),
					!free.length,
					function(value)
					{
						change(
							function()
							{
								free.forEach(
									function(item)
									{
										const	now = one[0] === "radius" ? clamp(value, 0, Math.min(item.w, item.h) / 2) : clamp(value, -180, 180);

										if (now)
											item[one[0]] = Math.round(now * 10) / 10;
										else
											delete item[one[0]];
									}
								);
							}
						);
					}
				);

				node.title = t(one[2]);
				more.appendChild(node);
			}
		);
		box.appendChild(more);
	}

	/* SOME ARE LOCKED, SOME ARE NOT: THE SWITCH STANDS IN THE MIDDLE, AND A CLICK LOCKS THEM ALL */
	if (!app.readonly)
	{
		const	lock = switch_control(!free.length, lock_selection);

		if (locked && free.length)
			lock.classList.add("mixed");

		box.appendChild(setting_row(t(1317), locked && free.length ? t(1697, locked, items.length) : t(1318), lock));
	}

	return (box);
}

/* ***************************** THE PANEL ****************************** */

function
	inspector_draw()
{
	inspector_box.innerHTML = "";

	if (!app.doc)
		return ;

	const	items = selected_items();
	const	map = current_map();

	if (ed.link && link_of(ed.link))
	{
		inspector_link(link_of(ed.link));
		return ;
	}

	if (ed.tool === "link" && !items.length)
	{
		inspector_cable_tool();
		return ;
	}

	if (items.length > 1)
	{
		const	box = card(t(840, items.length));
		const	row = el("div", "align_row");

		[["left", "al_left"], ["center", "al_center"], ["right", "al_right"], ["top", "al_top"], ["middle", "al_middle"], ["bottom", "al_bottom"], ["h", "dist_h"], ["v", "dist_v"]].forEach(
			function(pair)
			{
				const	node = button("icon_button", pair[1], null, function() { align_selection(pair[0]); });

				node.title = t(150 + ["left", "center", "right", "top", "middle", "bottom", "h", "v"].indexOf(pair[0]));
				row.appendChild(node);
			}
		);
		box.appendChild(row);

		const	look = many_look(items);

		if (look)
			box.appendChild(look);

		const	picked = items.map(function(item) { return (item.kind === "object" ? object_of(item.object) : null); }).filter(Boolean);

		if (picked.length)
			box.appendChild(title_check(picked));

		if (!app.readonly)
			box.appendChild(el("div", "row end")).appendChild(button("button danger", "trash", t(136), delete_selection));

		inspector_box.appendChild(box);
		inspector_box.appendChild(many_position(items));
		return ;
	}

	if (items.length === 1)
	{
		const	item = items[0];

		if (item.kind === "object" && object_of(item.object))
		{
			const	object = object_of(item.object);

			inspector_box.appendChild(object_card(object, false));

			const	fields = card(t(841));

			fields.appendChild(fields_grid(object));
			inspector_box.appendChild(fields);
			[vault_object_card(object), photos_card(object), totals_card([object], t(1507), false), children_card(object, object_window), actions_card(object), links_card(item), ports_card(object), notes_card(object), files_card(object), history_card(object), position_card(item)].forEach(
				function(node)
				{
					if (node)
						inspector_box.appendChild(node);
				}
			);
			return ;
		}

		if (item.kind === "draw")
			inspector_drawing(item);
		else
			inspector_room_or_text(item);

		return ;
	}

	inspector_map(map);
}

function
	inspector_link(link)
{
	const	box = card(t(842));
	const	grid = el("div", "fields");
	const	name = el("input", "input");
	const	bends = (link.points || []).length;

	/* EACH END: THE OBJECT, ITS PLUG (A PRINTER CABLE: USB-A HERE, USB-B THERE), WHICH OF ITS PORTS */
	[["from", 843], ["to", 844]].forEach(
		function(pair)
		{
			const	end = pair[0];
			const	item = link[end] ? item_of(link[end]) : null;
			const	object = item ? object_of(item.object) : null;
			const	cell = el("div", "link_end");
			const	ports = port_select(link, end);

			cell.appendChild(el("b", null, object ? object_label(object) : t(1194)));
			cell.appendChild(connector_button(link_connector(link, end), function(id) { change(function() { link_end_set(link, end, id); }); }, false));

			if (ports)
				cell.appendChild(ports);

			/* A PLUG THE OBJECT HAS NO FREE PORT FOR */
			if (object && CONNECTORS[link_connector(link, end)].plug && !link[end + "_port"] && !port_pick(object, link_connector(link, end), "both", link))
				cell.appendChild(el("small", "warn", t(1214, local(CONNECTORS[link_connector(link, end)].name))));

			grid.appendChild(el("label", null, t(pair[1])));
			grid.appendChild(cell);
		}
	);

	/* ITS NAME, SHOWN ON THE CABLE ITSELF */
	name.value = link.label || "";
	name.placeholder = "Cat6 · port 12";
	name.disabled = app.readonly;
	name.addEventListener("change", function() { change(function() { link.label = name.value.trim(); }); });
	grid.appendChild(el("label", null, t(820)));
	grid.appendChild(name);
	grid.appendChild(el("label", null, t(1324)));
	grid.appendChild(size_pick(link.size || "m", function(size) { change(function() { if (size === "m") delete link.size; else link.size = size; }); }));
	grid.appendChild(el("label", null, t(1182)));
	grid.appendChild(el("span", null, String(bends)));
	box.appendChild(grid);
	box.appendChild(el("p", "muted small", t(1188)));

	if (!app.readonly)
	{
		const	row = box.appendChild(el("div", "row end"));

		if (bends || link.style === "elbow")
			row.appendChild(button("button", "link", t(1181), function() { change(function() { link.points = []; delete link.style; }); }));

		row.appendChild(button("button danger", "trash", t(136), delete_selection));
	}

	inspector_box.appendChild(box);
	inspector_box.appendChild(cable_photos_card(link.kind));
}

/* SMALL, MEDIUM, LARGE: THREE BUTTONS; on_pick GETS "s", "m" OR "l" */
function
	size_pick(value, on_pick)
{
	const	node = el("div", "size_pick");

	[["s", 1325], ["m", 1326], ["l", 1327]].forEach(
		function(pair)
		{
			const	one = el("button", value === pair[0] ? "active" : "", t(pair[1]));

			one.type = "button";
			one.disabled = app.readonly;
			one.addEventListener(
				"click",
				function()
				{
					node.querySelectorAll("button").forEach(function(other) { other.classList.toggle("active", other === one); });
					on_pick(pair[0]);
				}
			);
			node.appendChild(one);
		}
	);
	return (node);
}

/* WHILE THE CABLE TOOL IS ON: WHAT THE NEXT CABLE WILL BE */
function
	inspector_cable_tool()
{
	const	box = card(t(1200));

	box.appendChild(el("p", "muted small", t(1201)));

	/* THE CABLE JUST DRAWN: ONE CLICK OPENS IT (THE TOOL STAYS ON) */
	if (ed.last_link && link_of(ed.last_link))
	{
		const	link = link_of(ed.last_link);
		const	a = link.from ? item_of(link.from) : null;
		const	b = link.to ? item_of(link.to) : null;
		const	row = el("button", "file_row link_row");

		row.type = "button";
		row.innerHTML = connector_icon(link.kind);
		row.appendChild(el("span", null, (a ? object_label(object_of(a.object)) : t(1194)) + "  →  " + (b ? object_label(object_of(b.object)) : t(1194))));
		row.appendChild(el("small", null, t(1290)));
		row.addEventListener("click", function() { select_link(link.id); });
		box.appendChild(row);
	}

	box.appendChild(setting_row(t(1324), null, size_pick(ed.cable_size || "m", function(size) { ed.cable_size = size; })));

	box.appendChild(connector_grid(ed.cable_kind, function(id) { ed.cable_kind = id; }, false));
	inspector_box.appendChild(box);
}

function
	inspector_room_or_text(item)
{
	const	box = card(item.kind === "room" ? t(849) : t(850));
	const	grid = el("div", "fields");
	const	name = el("input", "input");
	const	swatches = el("div", "swatches");

	name.value = item.label || "";
	name.disabled = app.readonly;
	name.addEventListener("change", function() { change(function() { item.label = name.value; }); });
	grid.appendChild(el("label", null, t(820)));
	grid.appendChild(name);

	if (item.kind === "text")
	{
		const	size = el("input", "input");

		size.type = "number";
		size.value = item.font || 16;
		size.disabled = app.readonly;
		size.addEventListener("change", function() { change(function() { item.font = clamp(Number(size.value) || 16, 8, 200); }); });
		grid.appendChild(el("label", null, t(851)));
		grid.appendChild(size);
	}

	ROOM_COLORS.forEach(
		function(color)
		{
			const	swatch = el("button", "swatch" + ((item.color || ROOM_COLORS[0]) === color ? " active" : ""));

			swatch.type = "button";
			swatch.style.background = color;
			swatch.disabled = app.readonly;
			swatch.addEventListener("click", function() { change(function() { item.color = color; }); });
			swatches.appendChild(swatch);
		}
	);
	grid.appendChild(el("label", null, t(852)));
	grid.appendChild(swatches);
	box.appendChild(grid);
	inspector_box.appendChild(box);

	if (item.kind === "room")
	{
		const	inside = current_map().items.filter(
			function(other)
			{
				return (other.kind === "object" && other.x >= item.x && other.y >= item.y && other.x + other.w <= item.x + item.w && other.y + other.h <= item.y + item.h);
			}
		);
		const	stats = card(t(853));

		stats.appendChild(el("p", "muted", t(854, inside.length)));
		inspector_box.appendChild(stats);
	}

	inspector_box.appendChild(position_card(item));
}

/* A LINE OR A PENCIL STROKE: ITS COLOUR AND THICKNESS */
function
	inspector_drawing(item)
{
	const	box = card(t(1186));
	const	grid = el("div", "fields");
	const	swatches = el("div", "swatches");
	const	widths = el("div", "swatches");

	[""].concat(ROOM_COLORS).forEach(
		function(color)
		{
			const	swatch = el("button", "swatch" + ((item.color || "") === color ? " active" : ""));

			swatch.type = "button";
			swatch.style.background = color || "var(--icon)";
			swatch.disabled = app.readonly;
			swatch.addEventListener("click", function() { change(function() { item.color = color || null; }); });
			swatches.appendChild(swatch);
		}
	);
	DRAW_WIDTHS.forEach(
		function(width)
		{
			const	one = el("button", "swatch width" + ((item.width || 2.5) === width ? " active" : ""));

			one.type = "button";
			one.title = String(width);
			one.style.setProperty("--w", Math.max(1.5, width) + "px");
			one.disabled = app.readonly;
			one.addEventListener("click", function() { change(function() { item.width = width; }); });
			widths.appendChild(one);
		}
	);
	grid.appendChild(el("label", null, t(852)));
	grid.appendChild(swatches);
	grid.appendChild(el("label", null, t(1187)));
	grid.appendChild(widths);
	box.appendChild(grid);

	if (!app.readonly)
		box.appendChild(el("div", "row end")).appendChild(button("button danger", "trash", t(136), delete_selection));

	inspector_box.appendChild(box);
	inspector_box.appendChild(position_card(item));
}

/* NOTHING SELECTED: THE MAP ITSELF, AND HOW MANY OF WHAT STAND ON IT */
function
	inspector_map(map)
{
	const	box = card(t(855), "");
	const	grid = el("div", "fields");
	const	name = el("input", "input");
	const	kind = el("select", "input");
	const	counts = {};
	const	stats = el("div", "stat_row");

	name.value = map.name;
	name.disabled = app.readonly;
	name.addEventListener("change", function() { change(function() { map.name = name.value.trim() || map.name; }); });
	grid.appendChild(el("label", null, t(820)));
	grid.appendChild(name);
	[["network", 160], ["floor", 161], ["site", 162], ["rack", 163]].forEach(
		function(pair)
		{
			const	option = el("option", null, t(pair[1]));

			option.value = pair[0];
			kind.appendChild(option);
		}
	);
	kind.value = map.kind || "network";
	kind.disabled = app.readonly;
	kind.addEventListener("change", function() { change(function() { map.kind = kind.value; }); });
	grid.appendChild(el("label", null, t(845)));
	grid.appendChild(kind);
	box.appendChild(grid);
	map.items.forEach(
		function(item)
		{
			if (item.kind !== "object" || !object_of(item.object))
				return ;

			const	category = type_of(object_of(item.object).type).meta.category;

			counts[category] = (counts[category] || 0) + 1;
		}
	);
	[["computers", "inway"], ["network", "web"], ["devices", "list"]].forEach(
		function(pair)
		{
			const	node = el("div", "stat");

			node.innerHTML = icon(pair[1]);
			node.appendChild(el("span", null, (counts[pair[0]] || 0) + " " + category_name(pair[0])));
			stats.appendChild(node);
		}
	);
	box.appendChild(stats);
	inspector_box.appendChild(box);

	const	inside = totals_card(map.items.map(function(item) { return (item.object ? object_of(item.object) : null); }), t(1507), true);

	if (inside)
		inspector_box.appendChild(inside);

	const	expiring = expiring_objects(60);
	const	soon = card(t(856));

	if (expiring.length)
	{
		const	line = el("div", "timeline");

		expiring.slice(0, 6).forEach(
			function(entry)
			{
				const	row = el("div", "timeline_row" + (entry.days >= 0 ? "" : ""));

				row.appendChild(el("b", null, object_label(entry.object) + " · " + local(entry.field.label)));
				row.appendChild(el("small", null, date_text(entry.value) + " — " + (entry.days < 0 ? t(821) : t(822, entry.days))));
				row.style.cursor = "pointer";
				row.addEventListener("click", function() { object_window(entry.object.id); });
				line.appendChild(row);
			}
		);
		soon.appendChild(line);
	}
	else
		soon.appendChild(el("p", "muted", t(857)));

	inspector_box.appendChild(soon);

	const	help = card(t(858));

	help.appendChild(el("p", "muted", t(859)));
	inspector_box.appendChild(help);
}

/*
** WHAT IS DUE ON ONE OBJECT WITHIN DAYS (OR IS OVERDUE): ITS DATE FIELDS MARKED
** "expiry", AND ITS MAINTENANCE. [{object, field: {label}, value, days}]
*/
function
	object_due(object, days)
{
	const	found = [];

	type_of(object.type).meta.fields.forEach(
		function(field)
		{
			const	left = field.expiry ? days_until(object.fields[field.key]) : null;

			if (left !== null && left <= days)
				found.push({object: object, field: field, value: object.fields[field.key], days: left});
		}
	);
	(object.care || []).forEach(
		function(plan)
		{
			const	state = care_state(object, plan);

			if (state.days !== null && state.days <= days)
				found.push({object: object, field: {label: plan.title}, value: state.next, days: state.days});
		}
	);
	return (found);
}

function
	expiring_objects(days)
{
	var		found = [];

	Object.keys(app.doc.objects).forEach(function(id) { found = found.concat(object_due(app.doc.objects[id], days)); });
	return (found.sort(function(a, b) { return (a.days - b.days); }));
}

/* ************************* THE HARDWARE IN ALL ************************ */

/*
** object.fields.capacity IS TEXT ("8 GB", "2x16GB", "477 GB", "1,5 TB"): GB, OR
** null. A NUMBER ALONE IS GB; WITHOUT A CAPACITY THE NAME MAY SAY IT.
*/
function
	capacity_gb(object)
{
	const	text = String(object.fields.capacity || "").trim();
	const	alone = /^\d+(?:[.,]\d+)?$/.exec(text);
	const	found = /(?:(\d+)\s*[x×*]\s*)?(\d+(?:[.,]\d+)*)\s*([TGM])i?B(?![a-z])/i.exec(text) || (text ? null : /(?:(\d+)\s*[x×*]\s*)?(\d+(?:[.,]\d+)*)\s*([TGM])i?B(?![a-z])/i.exec(object_label(object)));

	if (alone)
		return (Number(text.replace(",", ".")));

	if (!found)
		return (null);

	/* "1.000 GB": A THOUSAND, NOT ONE */
	const	number = Number(/^\d{1,3}(?:[.,]\d{3})+$/.test(found[2]) ? found[2].replace(/[.,]/g, "") : found[2].replace(",", "."));
	const	unit = {T: 1024, G: 1, M: 1 / 1024}[found[3].toUpperCase()];

	return (isFinite(number) ? Number(found[1] || 1) * number * unit : null);
}

function
	capacity_text(gb)
{
	const	short = function(number, places) { return (String(Number(number.toFixed(places)))); };

	if (gb >= 1024)
		return (short(gb / 1024, 2) + " TB");

	if (gb < 1)
		return (short(gb * 1024, 0) + " MB");

	return (short(gb, 1) + " GB");
}

/* THE RAM, DISKS, PROCESSORS AND GRAPHICS CARDS IN OBJECTS AND IN WHAT IS INSIDE THEM (EACH ONE ONCE) */
function
	totals_of(objects)
{
	const	seen = {};
	const	out = {ram: {count: 0, gb: 0, unknown: 0, sizes: []}, disk: {count: 0, gb: 0, unknown: 0, sizes: [], kinds: {}}, cpu: {count: 0, cores: 0, threads: 0, names: []}, gpu: {count: 0, names: []}};

	objects.forEach(
		function(top)
		{
			if (!top || seen[top.id])
				return ;

			object_tree(top).forEach(
				function(one)
				{
					const	kind = out[one.type] ? one.type : type_of(one.type).meta.variant_of;
					const	total = out[kind];

					if (seen[one.id])
						return ;

					seen[one.id] = true;

					if (!total)
						return ;

					total.count++;

					if (kind === "ram" || kind === "disk")
					{
						const	gb = capacity_gb(one);

						if (gb === null)
							total.unknown++;
						else
						{
							total.gb += gb;
							total.sizes.push(gb);

							if (kind === "disk" && one.fields.kind)
								total.kinds[one.fields.kind] = (total.kinds[one.fields.kind] || 0) + gb;
						}

						return ;
					}

					total.names.push(one.fields.model ? [one.fields.brand, one.fields.model].filter(Boolean).join(" ") : object_label(one));

					if (kind === "cpu")
					{
						const	numbers = String(one.fields.cores || "").match(/\d+/g) || [];

						total.cores += Number(numbers[0] || 0);
						total.threads += Number(numbers[1] || 0);
					}
				}
			);
		}
	);
	return (out);
}

/* THE SAME TO READ: [{label, value, detail}], WHAT THERE IS NONE OF LEFT OUT. one: OF ONE DEVICE, SO ITS PARTS ARE NAMED */
function
	totals_rows(totals, one)
{
	const	rows = [];

	[["ram", 1508], ["disk", 1509]].forEach(
		function(pair)
		{
			const	total = totals[pair[0]];
			const	notes = [];
			const	kinds = Object.keys(total.kinds || {});

			if (!total.count)
				return ;

			if (one && total.sizes.length > 1 && total.sizes.every(function(gb) { return (gb === total.sizes[0]); }))
				notes.push(total.sizes.length + " × " + capacity_text(total.sizes[0]));
			else if (one && total.sizes.length > 1 && total.sizes.length <= 4)
				notes.push(total.sizes.map(capacity_text).join(" + "));
			else if (total.count > 1)
				notes.push(t(1524, total.count));

			if (kinds.length > 1 || (kinds.length && !one))
				notes.push(kinds.map(function(kind) { return (kind + " " + capacity_text(total.kinds[kind])); }).join(", "));

			if (total.unknown)
				notes.push(t(1512, total.unknown));

			rows.push({key: pair[0], label: t(pair[1]), value: total.sizes.length ? capacity_text(total.gb) : "?", detail: notes.join("; ")});
		}
	);

	if (totals.cpu.count)
		rows.push({key: "cpu", label: t(1510), value: String(totals.cpu.count), detail: [one ? totals.cpu.names.join(", ") : "", totals.cpu.cores ? t(1514, totals.cpu.cores) + (totals.cpu.threads ? ", " + t(1525, totals.cpu.threads) : "") : ""].filter(Boolean).join("; ")});

	if (totals.gpu.count)
		rows.push({key: "gpu", label: t(1511), value: String(totals.gpu.count), detail: one ? totals.gpu.names.join(", ") : ""});

	return (rows);
}

/* A CARD WITH THE TOTALS OF OBJECTS, OR null WHEN THERE IS NOTHING TO ADD UP */
function
	totals_card(objects, title, many)
{
	const	rows = totals_rows(totals_of(objects), !many);
	const	box = card(title);
	const	grid = el("div", "totals");

	/* A RAM OR A DISK ITSELF SAYS IT IN ITS OWN FIELDS */
	if (!rows.length || (!many && !object_children(objects[0].id).length))
		return (null);

	rows.forEach(
		function(row)
		{
			const	node = grid.appendChild(el("div", "total"));

			node.dataset.total = row.key;
			node.appendChild(el("small", null, row.label));
			node.appendChild(el("b", null, row.value));

			if (row.detail)
				node.appendChild(el("span", null, row.detail));
		}
	);
	box.appendChild(grid);
	return (box);
}

/* **************************** SERVICE LOG ***************************** */

/*
** WHAT WAS DONE TO A DEVICE, BY DATE, AND WHAT HAS TO BE DONE AGAIN:
**   object.log   [{id, at: "YYYY-MM-DD", title, body: [{t: TEXT} OR {p: FILE ID}], care}]
**   object.care  [{id, title, months, from}]
** AN ENTRY'S BODY IS TEXT AND PHOTOS MIXED, IN THE ORDER THEY WERE PUT. care IS
** THE MAINTENANCE THE ENTRY DID: THE NEWEST ONE SAYS WHEN IT IS DUE AGAIN.
** THE ENTRY BEING WRITTEN IS IN LOG_DRAFT; IT IS KEPT WHEN THE WINDOW CLOSES OR
** THE PROJECT IS SAVED, SO NOTHING WRITTEN IS LOST. ONLY "CANCEL" DROPS IT.
*/
const	LOG_DRAFT = {object: null, id: null, care: null, node: null, date: null, title: null, area: null, range: null, files: {}};
const	CARE_KINDS = [[1490, 6], [1491, 24]];
const	CARE_TYPES = ["printer", "camera_recorder", "handheld"];

function
	log_photo_ids(object)
{
	var		ids = [];

	(object.log || []).forEach(function(entry) { ids = ids.concat((entry.body || []).map(function(part) { return (part.p); }).filter(Boolean)); });
	return (ids);
}

function
	log_text(entry)
{
	return ((entry.body || []).map(function(part) { return (part.t || ""); }).join("\n").replace(/\n{2,}/g, "\n").trim());
}

/* NEWEST FIRST; ON THE SAME DAY THE ONE WRITTEN LAST */
function
	log_sorted(object)
{
	return ((object.log || []).map(function(entry, index) { return ({entry: entry, index: index}); }).sort(function(a, b) { return (a.entry.at === b.entry.at ? b.index - a.index : (a.entry.at < b.entry.at ? 1 : -1)); }).map(function(one) { return (one.entry); }));
}

/* "YYYY-MM-DD" OF TODAY, ON THIS PC'S CLOCK */
function
	today_text()
{
	const	now = new Date();

	return (now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0"));
}

/* A DATE MONTHS LATER (31 JANUARY + 1 IS THE LAST OF FEBRUARY) */
function
	months_after(day, months)
{
	const	parts = day.split("-").map(Number);
	const	at = parts[1] - 1 + months;
	const	year = parts[0] + Math.floor(at / 12);
	const	month = at % 12;
	const	last = new Date(year, month + 1, 0).getDate();

	return (year + "-" + String(month + 1).padStart(2, "0") + "-" + String(Math.min(parts[2], last)).padStart(2, "0"));
}

/* {last, next, days}: WHEN IT WAS DONE LAST (OR null), WHEN IT IS DUE, IN HOW MANY DAYS */
function
	care_state(object, plan)
{
	const	last = log_sorted(object).find(function(entry) { return (entry.care === plan.id); });
	const	begin = last ? last.at : plan.from;
	const	next = begin && plan.months ? months_after(begin, plan.months) : null;

	return ({last: last ? last.at : null, next: next, days: next ? days_until(next) : null});
}

/* WHICH OBJECTS HAVE A LOG: COMPUTERS, SERVERS, NETWORK DEVICES, THE ONES THAT ARE SERVICED TOO, AND ANY ONE THAT HAS SOMETHING IN IT */
function
	log_wanted(object)
{
	const	meta = type_of(object.type).meta;

	return ((object.log || []).length > 0 || (object.care || []).length > 0 || ["computers", "servers", "network", "factory"].indexOf(meta.category) >= 0 || CARE_TYPES.indexOf(object.type) >= 0 || CARE_TYPES.indexOf(meta.variant_of) >= 0);
}

/* TEXT AND PHOTOS OF AN ENTRY AS NODES */
function
	log_body_nodes(entry)
{
	return (
		(entry.body || []).map(
			function(part)
			{
				if (!part.p)
					return (document.createTextNode(part.t));

				const	picture = el("img", "log_photo");

				/* ITS PLACE IS KEPT BEFORE IT IS LOADED, SO THE CARD DOES NOT JUMP WHEN IT IS DRAWN AGAIN */
				function
					size_set()
				{
					const	size = photo_sizes[part.p];

					if (!size)
						return ;

					picture.style.width = Math.round(size.w * Math.min(1, 380 / size.w, 260 / size.h)) + "px";
					picture.style.aspectRatio = size.w + " / " + size.h;
				}

				size_set();
				picture.addEventListener("load", function() { photo_sizes[part.p] = {w: picture.naturalWidth, h: picture.naturalHeight}; size_set(); });
				picture.dataset.photo = part.p;
				picture.alt = "";
				photo_url(part.p).then(function(url) { if (url) picture.src = url; });
				return (picture);
			}
		)
	);
}

function
	log_card(object)
{
	const	box = card(t(1482));
	const	entries = log_sorted(object);
	const	plans = object.care || [];
	const	writing = LOG_DRAFT.object === object.id;

	if (!log_wanted(object))
		return (null);

	box.classList.add("log_card");
	box.dataset.drop = "log";
	box.dataset.object = object.id;

	/* WHAT IS DONE AGAIN AND AGAIN */
	plans.forEach(
		function(plan)
		{
			const	state = care_state(object, plan);
			const	row = box.appendChild(el("div", "care_row"));
			const	text = row.appendChild(el("div", "care_text"));

			text.appendChild(el("b", null, plan.title));
			text.appendChild(el("small", null, t(1494, plan.months) + " · " + (state.last ? t(1495, date_text(state.last)) : t(1496))));
			row.appendChild(el("span", "pill " + (state.days < 0 ? "warn" : state.days <= 30 ? "" : "quiet"), state.days < 0 ? t(1498, date_text(state.next)) : state.days === 0 ? t(1499) : t(1497, date_text(state.next))));

			if (app.readonly)
				return ;

			row.appendChild(button("button small", null, t(1493), function() { care_done(object, plan); }));
			row.appendChild(button("icon_button small", "edit", null, function() { care_ask(object, plan); })).title = t(1523);
		}
	);

	if (!app.readonly && !writing)
	{
		const	row = box.appendChild(el("div", "row log_tools"));
		const	more = button("button small", "plus", t(1489), function() { const place = more.getBoundingClientRect(); care_menu(object, place.left, place.bottom + 6); });

		row.appendChild(button("button small primary", "plus", t(1483), function() { log_draft_open(object, null); }));
		row.appendChild(more);
	}

	if (writing && !LOG_DRAFT.id)
		box.appendChild(LOG_DRAFT.node);

	if (!entries.length && !writing)
		box.appendChild(el("p", "muted", t(1488)));

	const	line = el("div", "timeline log_list");

	entries.forEach(
		function(entry)
		{
			/* THE ONE BEING CHANGED IS ITS EDITOR */
			if (writing && LOG_DRAFT.id === entry.id)
			{
				line.appendChild(LOG_DRAFT.node);
				return ;
			}

			const	row = line.appendChild(el("div", "timeline_row log_entry"));
			const	head = row.appendChild(el("div", "log_head"));

			head.appendChild(el("small", null, date_text(entry.at)));
			head.appendChild(el("b", null, entry.title || t(1482)));

			if (!app.readonly)
			{
				head.appendChild(button("icon_button small", "edit", null, function() { log_draft_open(object, entry); })).title = t(1523);
				head.appendChild(button("icon_button small", "trash", null, function() { change(function() { const now = object_of(object.id); now.log = now.log.filter(function(one) { return (one.id !== entry.id); }); }); })).title = t(828);
			}

			if ((entry.body || []).length)
			{
				const	body = row.appendChild(el("div", "log_body"));

				log_body_nodes(entry).forEach(function(node) { body.appendChild(node); });
				body.addEventListener("click", function(event) { if (event.target.dataset && event.target.dataset.photo) photo_view(event.target.dataset.photo, null); });
			}
		}
	);

	if (line.children.length)
		box.appendChild(line);

	return (box);
}

/* THE EDITOR OF AN ENTRY (null: A NEW ONE), IN THE CARD */
function
	log_draft_open(object, entry)
{
	if (app.readonly)
		return ;

	log_draft_commit();

	const	node = el("div", "log_editor");
	const	head = node.appendChild(el("div", "row"));
	const	date = head.appendChild(el("input", "input log_date"));
	const	title = head.appendChild(el("input", "input"));
	const	area = node.appendChild(el("div", "input log_area"));
	const	foot = node.appendChild(el("div", "row"));

	date.type = "date";
	date.value = entry ? entry.at : today_text();
	title.placeholder = t(1484);
	title.value = entry ? entry.title || "" : "";
	area.contentEditable = "plaintext-only";

	if (area.contentEditable !== "plaintext-only")
		area.contentEditable = "true";

	area.dataset.hint = t(1485);
	area.setAttribute("role", "textbox");
	area.setAttribute("aria-label", t(1485));
	area.spellcheck = false;

	if (entry)
		log_body_nodes(entry).forEach(function(one) { area.appendChild(one); });

	/* WHERE THE NEXT PHOTO GOES: WHERE THE TEXT CURSOR WAS LAST */
	["keyup", "mouseup", "blur", "input"].forEach(
		function(name)
		{
			area.addEventListener(
				name,
				function()
				{
					const	picked = window.getSelection();

					if (picked.rangeCount && area.contains(picked.getRangeAt(0).startContainer))
						LOG_DRAFT.range = picked.getRangeAt(0).cloneRange();
				}
			);
		}
	);
	area.addEventListener("paste", log_paste);
	foot.appendChild(button("button small", "image", t(1486), log_photo_pick));
	foot.appendChild(el("div", "grow"));
	foot.appendChild(button("button small", null, t(901), log_draft_drop));
	foot.appendChild(button("button small primary", "save", t(1487), log_draft_commit));
	node.dataset.drop = "log";
	node.dataset.object = object.id;
	Object.assign(LOG_DRAFT, {object: object.id, id: entry ? entry.id : null, care: entry ? entry.care || null : null, node: node, date: date, title: title, area: area, range: null, files: {}});
	object_window_refresh();
	setTimeout(function() { (title.value ? area : title).focus(); }, 30);
}

/* A PICTURE FROM THE CLIPBOARD STANDS WHERE THE TEXT CURSOR IS. TEXT IS PASTED WITHOUT ITS LOOKS */
function
	log_paste(event)
{
	const	items = event.clipboardData ? Array.prototype.slice.call(event.clipboardData.items || []) : [];
	const	item = items.find(function(one) { return (one.kind === "file" && /^image\//.test(one.type)); });
	const	draft = LOG_DRAFT.node;

	event.stopPropagation();

	if (!item)
	{
		if (LOG_DRAFT.area.contentEditable !== "plaintext-only")
		{
			event.preventDefault();
			document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
		}

		return ;
	}

	event.preventDefault();

	const	reader = new FileReader();

	reader.onload = async function()
	{
		const	text = String(reader.result);
		const	file = await picture_store_data(text.slice(text.indexOf(",") + 1), item.type, t(1357) + " " + today_text());

		if (file && LOG_DRAFT.node === draft)
			log_photo_insert(file);
	};
	reader.readAsDataURL(item.getAsFile());
}

async function
	log_photo_pick()
{
	const	draft = LOG_DRAFT.node;
	const	path = await window.qp.browse("open", t(1486));
	const	file = path ? await picture_store_path(path) : null;

	if (file && LOG_DRAFT.node === draft)
		log_photo_insert(file);
}

/* A PICTURE DROPPED ON THE CARD: INTO THE ENTRY BEING WRITTEN, OR A NEW ONE */
async function
	log_photo_drop(object, path)
{
	const	file = await picture_store_path(path);

	if (!file || !object_of(object.id))
		return ;

	if (LOG_DRAFT.object !== object.id)
		log_draft_open(object_of(object.id), null);

	log_photo_insert(file);
}

function
	log_photo_insert(file)
{
	const	picture = log_body_nodes({body: [{p: file.id}]})[0];
	const	range = LOG_DRAFT.range;

	LOG_DRAFT.files[file.id] = file;

	if (range && LOG_DRAFT.area.contains(range.startContainer))
	{
		range.collapse(false);
		range.insertNode(picture);
	}
	else
		LOG_DRAFT.area.appendChild(picture);

	/* THE NEXT ONE, AND THE NEXT WORD, AFTER THIS ONE */
	const	after = document.createRange();

	after.setStartAfter(picture);
	after.collapse(true);
	LOG_DRAFT.range = after;
	LOG_DRAFT.area.focus();
	window.getSelection().removeAllRanges();
	window.getSelection().addRange(after);
}

/* THE EDITOR'S CONTENT AS [{t} OR {p}] */
function
	log_area_read(area)
{
	const	out = [];

	function
		text(value)
	{
		if (out.length && typeof(out[out.length - 1].t) === "string")
			out[out.length - 1].t += value;
		else
			out.push({t: value});
	}

	function
		walk(node)
	{
		node.childNodes.forEach(
			function(one)
			{
				if (one.nodeType === 3)
					text(one.nodeValue);
				else if (one.nodeName === "BR")
					text("\n");
				else if (one.nodeName === "IMG")
				{
					if (one.dataset.photo)
						out.push({p: one.dataset.photo});
				}
				else
				{
					const	last = out[out.length - 1];

					if (last && !(typeof(last.t) === "string" && last.t.endsWith("\n")) && !last.p)
						text("\n");

					walk(one);
				}
			}
		);
	}

	walk(area);
	out.forEach(function(part) { if (typeof(part.t) === "string") part.t = part.t.replace(/\u00A0/g, " ").replace(/\r/g, ""); });

	/* NO EMPTY LINES AT THE BEGINNING, THE END OR AROUND A PHOTO */
	return (out.map(function(part) { return (part.p ? part : {t: part.t.replace(/^\s*\n|\s+$/g, "")}); }).filter(function(part) { return (part.p || part.t.trim()); }));
}

function
	log_draft_forget()
{
	Object.assign(LOG_DRAFT, {object: null, id: null, care: null, node: null, date: null, title: null, area: null, range: null, files: {}});
}

function
	log_draft_drop()
{
	log_draft_forget();
	object_window_refresh();
}

/* THE ENTRY BEING WRITTEN GOES INTO THE LOG (NOTHING WRITTEN: NOTHING IS KEPT) */
function
	log_draft_commit()
{
	if (!LOG_DRAFT.object)
		return ;

	const	draft = Object.assign({}, LOG_DRAFT);
	const	object = app.doc ? object_of(draft.object) : null;
	const	old = object && draft.id ? (object.log || []).find(function(one) { return (one.id === draft.id); }) : null;
	const	entry = {id: draft.id || uid(), at: draft.date.value || (old ? old.at : today_text()), title: draft.title.value.trim(), body: log_area_read(draft.area)};

	if (draft.care)
		entry.care = draft.care;

	log_draft_forget();

	if (!object || app.readonly || (!entry.title && !entry.body.length) || (old && JSON.stringify(old) === JSON.stringify(entry)))
	{
		object_window_refresh();
		return ;
	}

	change(
		function()
		{
			Object.keys(draft.files).forEach(function(id) { app.doc.files[id] = draft.files[id]; });

			if (old)
				object.log = object.log.map(function(one) { return (one.id === entry.id ? entry : one); });
			else
				object.log = (object.log || []).concat([entry]);
		}
	);
}

/* WHICH MAINTENANCE TO ADD */
function
	care_menu(object, x, y)
{
	menu_open(
		x,
		y,
		CARE_KINDS.map(
			function(kind)
			{
				return ({label: t(kind[0]) + " (" + t(1494, kind[1]) + ")", icon: "plus", run: function() { care_ask(object, null, t(kind[0]), kind[1]); }});
			}
		).concat([{label: t(1492), icon: "edit", run: function() { care_ask(object, null, "", 12); }}])
	);
}

/* DONE TODAY: AN ENTRY OF ITS OWN IN THE LOG (IT CAN GET TEXT AND PHOTOS LATER) */
function
	care_done(object, plan)
{
	log_draft_commit();
	change(function() { const now = object_of(object.id); now.log = (now.log || []).concat([{id: uid(), at: today_text(), title: plan.title, body: [], care: plan.id}]); });
	toast(t(1497, date_text(months_after(today_text(), plan.months))), "good");
}

/* A MAINTENANCE: ITS NAME, HOW OFTEN, WHEN IT WAS DONE LAST. plan null: A NEW ONE */
function
	care_ask(object, plan, title_text, months_count)
{
	const	body = el("div", "stack");
	const	title = el("input", "input");
	const	months = el("input", "input");
	const	last = el("input", "input");
	const	buttons = [{text: t(901), run: function() { modal_close(); }}];

	title.value = plan ? plan.title : title_text || "";
	months.type = "number";
	months.min = 1;
	months.max = 240;
	months.value = plan ? plan.months : months_count;
	last.type = "date";
	last.max = today_text();
	[[1503, title], [1501, months]].concat(plan ? [] : [[1502, last]]).forEach(function(pair) { body.appendChild(el("label", "muted", t(pair[0]))); body.appendChild(pair[1]); });

	if (plan)
		buttons.unshift({
			text: t(828),
			kind: "danger",
			icon: "trash",
			run: function()
			{
				modal_close();
				change(function() { const now = object_of(object.id); now.care = now.care.filter(function(one) { return (one.id !== plan.id); }); });
			}
		});

	buttons.push({
		text: t(902),
		kind: "primary",
		run: function()
		{
			const	made = {id: plan ? plan.id : uid(), title: title.value.trim(), months: clamp(Math.round(Number(months.value)) || 1, 1, 240), from: plan ? plan.from : today_text()};

			if (!made.title)
			{
				title.focus();
				return ;
			}

			modal_close();
			change(
				function()
				{
					const	now = object_of(object.id);

					if (plan)
						now.care = now.care.map(function(one) { return (one.id === plan.id ? made : one); });
					else
						now.care = (now.care || []).concat([made]);

					if (last.value)
						now.log = (now.log || []).concat([{id: uid(), at: last.value, title: made.title, body: [], care: made.id}]);
				}
			);
		}
	});
	modal_open({title: t(1500), body: body, buttons: buttons});
}

/* ************************** THE OBJECT WINDOW ************************* */

/*
** A BIG WINDOW FOR ONE OBJECT. A DOUBLE CLICK ON A TILE INSIDE IT OPENS THAT
** ONE IN THE SAME WINDOW; THE PATH AT THE TOP GOES BACK (PC > RAM).
*/
function
	object_window(id)
{
	const	stack = [];
	var		object = object_of(id);

	if (!object)
		return ;

	while (object)
	{
		stack.unshift(object.id);
		object = object_of(object.parent);
	}

	object_window_show(stack);
}

function
	object_window_show(stack)
{
	const	object = object_of(stack[stack.length - 1]);
	const	crumbs = el("div", "crumbs");
	const	body = el("div", "window_grid");
	const	left = el("div");
	const	right = el("div");

	if (!object)
	{
		modal_close();
		return ;
	}

	/* A LOG ENTRY STILL BEING WRITTEN FOR ANOTHER ONE IS KEPT NOW */
	if (LOG_DRAFT.object && LOG_DRAFT.object !== object.id)
		log_draft_commit();

	stack.forEach(
		function(id, index)
		{
			if (index > 0)
				crumbs.insertAdjacentHTML("beforeend", icon("chevron"));

			crumbs.appendChild(button(null, null, object_label(object_of(id)), function() { object_window_show(stack.slice(0, index + 1)); }));
		}
	);

	const	out = button("export_button", "down", t(1447), function() { const place = out.getBoundingClientRect(); export_menu(place.left, place.bottom + 6, [object]); });

	crumbs.appendChild(out);
	left.appendChild(object_card(object, true));
	left.appendChild(actions_card(object));

	/* A PART OR A PROGRAM INSIDE ANOTHER ONE HAS NO CABLES (A GROUP'S OBJECTS DO, AND WHAT STANDS ON A MAP TOO) */
	[
		!object.parent || type_of((object_of(object.parent) || {}).type).meta.group || object_maps(object.id).length ? ports_card(object) : null,
		history_card(object)
	].forEach(
		function(node)
		{
			if (node)
				left.appendChild(node);
		}
	);

	const	fields = card(t(841));

	fields.appendChild(fields_grid(object));
	right.appendChild(fields);
	[
		vault_object_card(object),
		photos_card(object),
		totals_card([object], t(1507), false),
		children_card(object, function(child_id) { object_window_show(stack.concat([child_id])); }),
		log_card(object),
		notes_card(object),
		files_card(object)
	].forEach(
		function(node)
		{
			if (node)
				right.appendChild(node);
		}
	);
	body.appendChild(left);
	body.appendChild(right);
	object_window.stack = stack;

	if (modal_is_open() && modal_layer.querySelector(".modal.big.object_modal"))
	{
		const	box = modal_layer.querySelector(".modal.big.object_modal");

		box.querySelector(".modal_head").replaceChild(crumbs, box.querySelector(".modal_head").firstChild);
		box.querySelector(".modal_body").innerHTML = "";
		box.querySelector(".modal_body").appendChild(body);
		return ;
	}

	modal_open({head: crumbs, body: body, big: true, class_name: "object_modal", on_close: function() { object_window.stack = null; log_draft_commit(); }});
}

/* WHERE THE OBJECT WINDOW IS NOW, FOR object_window_back() */
function
	object_window_where()
{
	return ({stack: object_window.stack, scroll: modal_layer.querySelector(".modal_body").scrollTop});
}

/* THE OBJECT WINDOW AGAIN, AS IT WAS LEFT, AFTER WHAT WAS OPENED FROM IT CLOSES */
function
	object_window_back(where)
{
	const	stack = app.doc && where && where.stack ? where.stack.filter(function(id) { return (object_of(id)); }) : [];

	if (!stack.length || modal_is_open() || app.pe)
		return ;

	object_window_show(stack);
	modal_layer.querySelector(".modal_body").scrollTop = where.scroll;
}

/* AFTER A CHANGE WHILE THE WINDOW IS OPEN: DRAW IT AGAIN, SAME PLACE */
function
	object_window_refresh()
{
	if (object_window.stack && modal_layer.querySelector(".object_modal"))
	{
		const	scroll = modal_layer.querySelector(".modal_body").scrollTop;

		object_window_show(object_window.stack.filter(function(id) { return (object_of(id)); }));

		if (modal_layer.querySelector(".modal_body"))
			modal_layer.querySelector(".modal_body").scrollTop = scroll;
	}
}

/* ******************************* FILES ******************************** */

/* PICKS A FILE AND PUTS IT IN THE PROJECT FOR AN OBJECT */
async function
	file_add_to(object)
{
	const	path = await window.qp.browse("open", t(834));

	if (path)
		file_add_path_to(object, path);
}

async function
	file_add_path_to(object, path)
{
	const	answer = await call("file.add", {path: path});

	if (!answer.ok)
	{
		toast_answer(answer);
		return (null);
	}

	change(
		function()
		{
			app.doc.files[answer.data.id] = {id: answer.data.id, name: answer.data.name, size: answer.data.size, added: now_text()};

			if (object)
			{
				variant_list_add(object, "files", answer.data.id);
				object_note_history(object, "file:" + answer.data.name);
			}
		}
	);
	toast(t(860, answer.data.name), "good");
	return (answer.data);
}

/* WRITES A FILE OF THE PROJECT OUT, DECRYPTED, WHERE THE PERSON PICKS */
async function
	file_save_out(file_id)
{
	const	file = app.doc.files[file_id];
	const	path = await window.qp.browse("save", file ? file.name : "file");

	if (!path)
		return ;

	const	answer = await call("file.extract", {id: file_id, path: path});

	if (!answer.ok)
		toast_answer(answer);
	else
		toast(t(861), "good");
}

/* ***************************** PHOTO EDITOR ***************************** */

/*
** A PHOTO OPENED (A DOUBLE CLICK ON IT) IS EDITED: WRITE ON IT, PUT OTHER
** PICTURES OVER IT, DRAW, ARROWS; ZOOM WITH THE WHEEL, DRAG THE VIEW. WHAT
** IS ADDED STAYS IN LAYERS (object.photo_edits[RESULT] = {base, layers}), SO
** IT OPENS AGAIN AS IT WAS LEFT. SAVE MAKES A NEW PICTURE (JPEG) FOR THIS
** OBJECT ONLY: A STATIC ONE STAYS ON ITS VARIANT, THIS ONE SHOWS ITS EDIT.
** LAYERS (IN THE PICTURE'S OWN PIXELS):
**   text   {x, y, text, size, color}
**   pen    {points: [[x, y] ...], width, color}
**   arrow  {x1, y1, x2, y2, width, color}
**   image  {x, y, w, h, file}
*/
const	PE_TOOLS = [["move", "move", "V"], ["text", "text", "T"], ["pen", "pencil", "P"], ["arrow", "line", "A"], ["image", "image", "I"]];

/* A PICTURE OF THE PROJECT AS AN <img>, LOADED */
function
	pe_picture(file_id)
{
	return (
		photo_url(file_id).then(
			function(url)
			{
				return (new Promise(
					function(resolve)
					{
						const	picture = new Image();

						picture.onload = function() { resolve(picture); };
						picture.onerror = function() { resolve(null); };
						picture.src = url || "";
					}
				));
			}
		)
	);
}

/* OPENS A PHOTO OF AN OBJECT IN THE EDITOR (ITS ORIGINAL AND ITS LAYERS WHEN IT WAS EDITED) */
async function
	photo_open(object, file_id)
{
	/* ONE EDITOR AT A TIME: MORE DOUBLE CLICKS WHILE THE PHOTO IS READ DO NOTHING */
	if (app.pe || photo_open.busy)
		return ;

	photo_open.busy = true;

	try
	{
		await photo_open_now(object, file_id);
	}
	finally
	{
		photo_open.busy = false;
	}
}

async function
	photo_open_now(object, file_id)
{
	const	edit = (object.photo_edits || {})[file_id];
	const	base_id = edit ? edit.base : file_id;
	const	base = await pe_picture(base_id);

	if (!base)
	{
		toast(t(1132), "error");
		return ;
	}

	const	pe = {
		object: object,
		file: file_id,
		base_id: base_id,
		base: base,
		layers: edit ? JSON.parse(JSON.stringify(edit.layers)) : [],
		pictures: {},
		tool: "move",
		color: "#FF3B30",
		size: 4,
		sel: -1,
		drag: null,
		view: {k: 1, x: 0, y: 0},
		undo: [],
		redo: [],
		dirty: false,
		space: false,
		back: null
	};

	for (const layer of pe.layers)
		if (layer.kind === "image" && !pe.pictures[layer.file])
			pe.pictures[layer.file] = await pe_picture(layer.file);

	/* CLOSED (OR LOCKED) WHILE THE PHOTO WAS READ */
	if (!app.doc || !object_of(object.id))
		return ;

	/* OPENED FROM THE OBJECT WINDOW: THAT ONE WAITS UNTIL THE EDITOR CLOSES */
	if (modal_layer.querySelector(".object_modal"))
	{
		pe.back = object_window_where();
		modal_close();
	}

	app.pe = pe;
	pe_build();
}

function
	pe_build()
{
	const	pe = app.pe;
	const	layer = el("div", "te_layer pe_layer");
	const	frame = el("div", "te_window");
	const	head = el("div", "te_head");
	const	body = el("div", "pe_body");
	const	tools = el("div", "te_tools");
	const	stage = el("div", "pe_stage");
	const	canvas = el("canvas", "pe_canvas");
	const	color = el("input", "input color_input pe_color");
	const	size = el("input", "pe_size");

	head.appendChild(el("h2", null, t(1404, (app.doc.files[pe.file] || {}).name || "")));
	head.appendChild(el("div", "grow"));
	color.type = "color";
	color.value = pe.color;
	color.title = t(1368);
	color.addEventListener("input", function() { pe.color = color.value; pe_layer_style("color", color.value); });
	size.type = "range";
	size.min = 1;
	size.max = 40;
	size.value = pe.size;
	size.title = t(1405);
	size.addEventListener("input", function() { pe.size = Number(size.value); pe_layer_style("size", pe.size); });
	head.appendChild(color);
	head.appendChild(size);
	head.appendChild(button("button", "fit", t(1385), function() { pe_fit(); pe_draw(); }));
	head.appendChild(button("button", null, t(901), function() { pe_close(false); }));
	head.appendChild(button("button primary", "save", t(1406), pe_save));
	PE_TOOLS.forEach(
		function(one)
		{
			const	node = button("icon_button te_tool" + (pe.tool === one[0] ? " active" : ""), one[1], null, function() { pe_tool(one[0]); });

			node.title = t(1407 + PE_TOOLS.indexOf(one)) + " (" + one[2] + ")";
			node.dataset.tool = one[0];
			tools.appendChild(node);
		}
	);
	tools.appendChild(el("div", "te_tools_gap"));
	tools.appendChild(button("icon_button", "undo", null, pe_undo)).title = "Ctrl Z";
	tools.appendChild(button("icon_button", "redo", null, pe_redo)).title = "Ctrl Y";
	stage.appendChild(canvas);
	body.appendChild(tools);
	body.appendChild(stage);
	frame.appendChild(head);
	frame.appendChild(body);
	layer.appendChild(frame);
	document.body.appendChild(layer);
	pe.layer = layer;
	pe.stage = stage;
	pe.canvas = canvas;
	canvas.addEventListener("pointerdown", pe_down);
	canvas.addEventListener("pointermove", pe_move);
	canvas.addEventListener("pointerup", pe_up);
	canvas.addEventListener("dblclick", pe_double);
	canvas.addEventListener("wheel", pe_wheel, {passive: false});
	new ResizeObserver(function() { if (app.pe === pe) { pe_size_canvas(); pe_draw(); } }).observe(stage);
	pe_size_canvas();
	pe_fit();
	pe_draw();
}

function
	pe_size_canvas()
{
	const	pe = app.pe;
	const	ratio = window.devicePixelRatio || 1;

	pe.canvas.width = Math.max(1, pe.stage.clientWidth * ratio);
	pe.canvas.height = Math.max(1, pe.stage.clientHeight * ratio);
	pe.canvas.style.width = pe.stage.clientWidth + "px";
	pe.canvas.style.height = pe.stage.clientHeight + "px";
}

/* THE WHOLE PICTURE IN VIEW */
function
	pe_fit()
{
	const	pe = app.pe;
	const	width = pe.stage.clientWidth;
	const	height = pe.stage.clientHeight;
	const	k = Math.min((width - 40) / pe.base.naturalWidth, (height - 40) / pe.base.naturalHeight);

	pe.view.k = Math.max(0.02, k);
	pe.view.x = (width - pe.base.naturalWidth * pe.view.k) / 2;
	pe.view.y = (height - pe.base.naturalHeight * pe.view.k) / 2;
}

/* A MOUSE POINT IN THE PICTURE'S OWN PIXELS */
function
	pe_point(event)
{
	const	pe = app.pe;
	const	box = pe.canvas.getBoundingClientRect();

	return ({x: (event.clientX - box.left - pe.view.x) / pe.view.k, y: (event.clientY - box.top - pe.view.y) / pe.view.k});
}

/* ONE LAYER DRAWN ON A CANVAS (ITS CONTEXT ALREADY IN PICTURE PIXELS) */
function
	pe_paint_layer(context, layer, pictures)
{
	context.save();
	context.strokeStyle = layer.color;
	context.fillStyle = layer.color;
	context.lineCap = "round";
	context.lineJoin = "round";

	if (layer.kind === "text")
	{
		context.font = "600 " + layer.size + "px Segoe UI, Arial, sans-serif";
		context.textBaseline = "top";
		context.lineWidth = Math.max(2, layer.size / 8);
		context.strokeStyle = "rgba(0, 0, 0, 0.55)";
		String(layer.text).split("\n").forEach(
			function(line, index)
			{
				context.strokeText(line, layer.x, layer.y + index * layer.size * 1.2);
				context.fillText(line, layer.x, layer.y + index * layer.size * 1.2);
			}
		);
	}
	else if (layer.kind === "pen" && layer.points.length)
	{
		context.lineWidth = layer.width;
		context.beginPath();
		context.moveTo(layer.points[0][0], layer.points[0][1]);
		layer.points.forEach(function(one) { context.lineTo(one[0], one[1]); });
		context.stroke();
	}
	else if (layer.kind === "arrow")
	{
		const	angle = Math.atan2(layer.y2 - layer.y1, layer.x2 - layer.x1);
		const	head = Math.max(10, layer.width * 4);

		context.lineWidth = layer.width;
		context.beginPath();
		context.moveTo(layer.x1, layer.y1);
		context.lineTo(layer.x2, layer.y2);
		context.stroke();
		context.beginPath();
		context.moveTo(layer.x2, layer.y2);
		context.lineTo(layer.x2 - head * Math.cos(angle - 0.45), layer.y2 - head * Math.sin(angle - 0.45));
		context.lineTo(layer.x2 - head * Math.cos(angle + 0.45), layer.y2 - head * Math.sin(angle + 0.45));
		context.closePath();
		context.fill();
	}
	else if (layer.kind === "image" && pictures[layer.file])
		context.drawImage(pictures[layer.file], layer.x, layer.y, layer.w, layer.h);

	context.restore();
}

/* A LAYER'S BOX IN PICTURE PIXELS {x, y, w, h} */
function
	pe_box(layer)
{
	if (layer.kind === "text")
	{
		const	context = app.pe.canvas.getContext("2d");
		const	lines = String(layer.text).split("\n");

		context.font = "600 " + layer.size + "px Segoe UI, Arial, sans-serif";
		return ({x: layer.x, y: layer.y, w: Math.max.apply(null, lines.map(function(line) { return (context.measureText(line).width); })), h: lines.length * layer.size * 1.2});
	}

	if (layer.kind === "pen")
	{
		const	xs = layer.points.map(function(one) { return (one[0]); });
		const	ys = layer.points.map(function(one) { return (one[1]); });

		return ({x: Math.min.apply(null, xs), y: Math.min.apply(null, ys), w: Math.max.apply(null, xs) - Math.min.apply(null, xs), h: Math.max.apply(null, ys) - Math.min.apply(null, ys)});
	}

	if (layer.kind === "arrow")
		return ({x: Math.min(layer.x1, layer.x2), y: Math.min(layer.y1, layer.y2), w: Math.abs(layer.x2 - layer.x1), h: Math.abs(layer.y2 - layer.y1)});

	return ({x: layer.x, y: layer.y, w: layer.w, h: layer.h});
}

function
	pe_draw()
{
	const	pe = app.pe;
	const	context = pe.canvas.getContext("2d");
	const	ratio = window.devicePixelRatio || 1;

	context.setTransform(1, 0, 0, 1, 0, 0);
	context.clearRect(0, 0, pe.canvas.width, pe.canvas.height);
	context.setTransform(ratio * pe.view.k, 0, 0, ratio * pe.view.k, ratio * pe.view.x, ratio * pe.view.y);
	context.imageSmoothingQuality = "high";
	context.drawImage(pe.base, 0, 0);
	pe.layers.forEach(function(layer) { pe_paint_layer(context, layer, pe.pictures); });

	/* THE PICKED LAYER: A BLUE BOX, A PICTURE'S CORNER TO SIZE IT */
	if (pe.sel >= 0 && pe.layers[pe.sel])
	{
		const	box = pe_box(pe.layers[pe.sel]);
		const	pad = 6 / pe.view.k;

		context.strokeStyle = "#2F8CFF";
		context.lineWidth = 1.5 / pe.view.k;
		context.setLineDash([5 / pe.view.k, 4 / pe.view.k]);
		context.strokeRect(box.x - pad, box.y - pad, box.w + pad * 2, box.h + pad * 2);
		context.setLineDash([]);

		if (pe.layers[pe.sel].kind === "image")
		{
			context.fillStyle = "#FFFFFF";
			context.fillRect(box.x + box.w - 5 / pe.view.k, box.y + box.h - 5 / pe.view.k, 10 / pe.view.k, 10 / pe.view.k);
			context.strokeRect(box.x + box.w - 5 / pe.view.k, box.y + box.h - 5 / pe.view.k, 10 / pe.view.k, 10 / pe.view.k);
		}
	}

	pe.canvas.style.cursor = pe.drag && pe.drag.kind === "pan" ? "grabbing" : (pe.space ? "grab" : (pe.tool === "move" ? "default" : (pe.tool === "text" ? "text" : (pe.tool === "pen" ? cursor_css("pencil", null, "crosshair") : "crosshair"))));
}

function
	pe_keep()
{
	const	pe = app.pe;

	pe.undo.push(JSON.stringify(pe.layers));
	pe.redo = [];
	pe.dirty = true;

	if (pe.undo.length > 100)
		pe.undo.shift();
}

function
	pe_undo()
{
	const	pe = app.pe;

	if (!pe.undo.length)
		return ;

	pe.redo.push(JSON.stringify(pe.layers));
	pe.layers = JSON.parse(pe.undo.pop());
	pe.sel = -1;
	pe_draw();
}

function
	pe_redo()
{
	const	pe = app.pe;

	if (!pe.redo.length)
		return ;

	pe.undo.push(JSON.stringify(pe.layers));
	pe.layers = JSON.parse(pe.redo.pop());
	pe.sel = -1;
	pe_draw();
}

function
	pe_tool(name)
{
	const	pe = app.pe;

	if (name === "image")
	{
		pe_add_picture();
		return ;
	}

	pe.tool = name;
	pe.layer.querySelectorAll(".te_tool").forEach(function(node) { node.classList.toggle("active", node.dataset.tool === name); });
	pe_draw();
}

/* THE PICKED LAYER TAKES THE COLOUR OR SIZE JUST CHOSEN */
function
	pe_layer_style(what, value)
{
	const	pe = app.pe;
	const	layer = pe.layers[pe.sel];

	if (!layer || layer.kind === "image")
		return ;

	pe_keep();

	if (what === "color")
		layer.color = value;
	else if (layer.kind === "text")
		layer.size = value * 6;
	else
		layer.width = value;

	pe_draw();
}

/* THE TOP LAYER UNDER A POINT, OR -1 */
function
	pe_hit(point)
{
	const	pe = app.pe;
	const	pad = 8 / pe.view.k;

	for (var index = pe.layers.length - 1; index >= 0; index--)
	{
		const	box = pe_box(pe.layers[index]);

		if (point.x >= box.x - pad && point.x <= box.x + box.w + pad && point.y >= box.y - pad && point.y <= box.y + box.h + pad)
			return (index);
	}

	return (-1);
}

/* A PICTURE PICKED, OVER THE PHOTO (A THIRD OF ITS WIDTH, IN THE MIDDLE) */
async function
	pe_add_picture()
{
	const	pe = app.pe;
	const	file = await picture_store_pick();

	if (!file || app.pe !== pe)
		return ;

	app.doc.files[file.id] = file;
	pe.pictures[file.id] = await pe_picture(file.id);

	if (!pe.pictures[file.id])
		return ;

	const	w = pe.base.naturalWidth / 3;
	const	h = w * pe.pictures[file.id].naturalHeight / pe.pictures[file.id].naturalWidth;

	pe_keep();
	pe.layers.push({kind: "image", file: file.id, x: (pe.base.naturalWidth - w) / 2, y: (pe.base.naturalHeight - h) / 2, w: w, h: h});
	pe.sel = pe.layers.length - 1;
	pe_tool("move");
}

/* A TEXT BOX OVER THE PHOTO AT point; ENTER KEEPS IT (SHIFT + ENTER: A NEW LINE), ESC DROPS IT */
function
	pe_text_ask(point, index)
{
	const	pe = app.pe;
	const	old = index >= 0 ? pe.layers[index] : null;
	const	box = el("textarea", "pe_text");
	const	size = old ? old.size : pe.size * 6;

	box.value = old ? old.text : "";
	box.style.left = (pe.view.x + point.x * pe.view.k) + "px";
	box.style.top = (pe.view.y + point.y * pe.view.k) + "px";
	box.style.fontSize = Math.max(12, size * pe.view.k) + "px";
	box.style.color = old ? old.color : pe.color;
	pe.stage.appendChild(box);
	setTimeout(function() { box.focus(); }, 0);

	var		done = false;

	function
		finish(keep)
	{
		const	text = box.value.replace(/\s+$/, "");

		/* ONCE: TAKING THE BOX AWAY BLURS IT, WHICH WOULD FINISH IT AGAIN */
		if (done)
			return ;

		done = true;
		pe.typing = null;
		box.remove();

		if (!keep)
			return ;

		pe_keep();

		if (old && text)
			old.text = text;
		else if (old)
			pe.layers.splice(index, 1);
		else if (text)
		{
			pe.layers.push({kind: "text", x: point.x, y: point.y, text: text, size: size, color: pe.color});
			pe.sel = pe.layers.length - 1;
		}

		pe_draw();
	}

	pe.typing = finish;
	box.addEventListener(
		"keydown",
		function(event)
		{
			event.stopPropagation();

			if (event.key === "Enter" && !event.shiftKey)
			{
				event.preventDefault();
				finish(true);
			}
			else if (event.key === "Escape")
				finish(false);
		}
	);
	box.addEventListener("blur", function() { if (pe.typing === finish) finish(true); });
}

function
	pe_down(event)
{
	const	pe = app.pe;
	const	point = pe_point(event);

	pe.canvas.setPointerCapture(event.pointerId);

	/* THE MIDDLE BUTTON, OR SPACE HELD: THE VIEW MOVES */
	if (event.button === 1 || pe.space)
	{
		pe.drag = {kind: "pan", x: event.clientX, y: event.clientY, vx: pe.view.x, vy: pe.view.y};
		pe_draw();
		return ;
	}

	/* THE TEXT BOX OPENS WHEN THE BUTTON IS LET GO (ELSE THE CLICK TAKES ITS FOCUS AWAY) */
	if (pe.tool === "text")
	{
		event.preventDefault();
		pe.drag = {kind: "text", at: point};
		return ;
	}

	if (pe.tool === "pen")
	{
		pe_keep();
		pe.layers.push({kind: "pen", points: [[point.x, point.y]], width: pe.size, color: pe.color});
		pe.drag = {kind: "pen"};
		return ;
	}

	if (pe.tool === "arrow")
	{
		pe_keep();
		pe.layers.push({kind: "arrow", x1: point.x, y1: point.y, x2: point.x, y2: point.y, width: pe.size, color: pe.color});
		pe.drag = {kind: "arrow"};
		return ;
	}

	/* MOVE: A PICTURE'S CORNER SIZES IT, A LAYER MOVES, EMPTY PLACES MOVE THE VIEW */
	const	picked = pe.layers[pe.sel];

	if (picked && picked.kind === "image" && Math.abs(point.x - (picked.x + picked.w)) <= 9 / pe.view.k && Math.abs(point.y - (picked.y + picked.h)) <= 9 / pe.view.k)
	{
		pe_keep();
		pe.drag = {kind: "size", ratio: picked.h / picked.w};
		return ;
	}

	pe.sel = pe_hit(point);

	if (pe.sel >= 0)
	{
		pe_keep();
		pe.drag = {kind: "layer", from: point, was: JSON.parse(JSON.stringify(pe.layers[pe.sel]))};
	}
	else
		pe.drag = {kind: "pan", x: event.clientX, y: event.clientY, vx: pe.view.x, vy: pe.view.y};

	pe_draw();
}

function
	pe_move(event)
{
	const	pe = app.pe;
	const	drag = pe.drag;
	const	point = pe_point(event);
	const	layer = pe.layers[pe.layers.length - 1];

	if (!drag)
		return ;

	if (drag.kind === "pan")
	{
		pe.view.x = drag.vx + event.clientX - drag.x;
		pe.view.y = drag.vy + event.clientY - drag.y;
	}
	else if (drag.kind === "pen")
		layer.points.push([point.x, point.y]);
	else if (drag.kind === "arrow")
	{
		layer.x2 = point.x;
		layer.y2 = point.y;
	}
	else if (drag.kind === "size")
	{
		const	picked = pe.layers[pe.sel];

		picked.w = Math.max(10, point.x - picked.x);
		picked.h = picked.w * drag.ratio;
	}
	else if (drag.kind === "layer")
	{
		const	dx = point.x - drag.from.x;
		const	dy = point.y - drag.from.y;
		const	one = pe.layers[pe.sel];
		const	was = drag.was;

		if (one.kind === "pen")
			one.points = was.points.map(function(p) { return ([p[0] + dx, p[1] + dy]); });
		else if (one.kind === "arrow")
		{
			one.x1 = was.x1 + dx;
			one.y1 = was.y1 + dy;
			one.x2 = was.x2 + dx;
			one.y2 = was.y2 + dy;
		}
		else
		{
			one.x = was.x + dx;
			one.y = was.y + dy;
		}
	}

	pe_draw();
}

function
	pe_up()
{
	const	pe = app.pe;

	/* A CLICK ON NOTHING: NOTHING WAS DRAWN (AN ARROW OF NO LENGTH, A MOVE THAT DID NOT MOVE) */
	if (pe.drag && pe.drag.kind === "arrow")
	{
		const	last = pe.layers[pe.layers.length - 1];

		if (Math.hypot(last.x2 - last.x1, last.y2 - last.y1) < 3)
		{
			pe.layers.pop();
			pe.undo.pop();
		}
	}

	if (pe.drag && pe.drag.kind === "text")
	{
		const	at = pe.drag.at;

		pe.drag = null;
		setTimeout(function() { if (app.pe === pe) pe_text_ask(at, -1); }, 0);
		return ;
	}

	pe.drag = null;
	pe_draw();
}

/* A DOUBLE CLICK ON A TEXT CHANGES IT */
function
	pe_double(event)
{
	const	pe = app.pe;
	const	index = pe_hit(pe_point(event));

	if (index >= 0 && pe.layers[index].kind === "text")
		pe_text_ask({x: pe.layers[index].x, y: pe.layers[index].y}, index);
}

/* THE WHEEL ZOOMS AROUND THE MOUSE */
function
	pe_wheel(event)
{
	const	pe = app.pe;
	const	box = pe.canvas.getBoundingClientRect();
	const	mx = event.clientX - box.left;
	const	my = event.clientY - box.top;
	const	k = clamp(pe.view.k * Math.pow(1.0015, -event.deltaY), 0.02, 20);

	event.preventDefault();
	pe.view.x = mx - (mx - pe.view.x) * k / pe.view.k;
	pe.view.y = my - (my - pe.view.y) * k / pe.view.k;
	pe.view.k = k;
	pe_draw();
}

/* THE EDITOR'S KEYS (WHILE IT IS OPEN THE MAP'S WAIT) */
function
	pe_key(event)
{
	const	pe = app.pe;
	const	ctrl = event.ctrlKey || event.metaKey;
	const	key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

	if (pe.typing || typing(event))
		return ;

	if (key === "Escape")
	{
		if (pe.sel >= 0)
		{
			pe.sel = -1;
			pe_draw();
		}
		else
			pe_close(false);
	}
	else if (ctrl && key === "z")
		pe_undo();
	else if (ctrl && key === "y")
		pe_redo();
	else if (ctrl && key === "s")
	{
		event.preventDefault();
		pe_save();
	}
	else if ((key === "Delete" || key === "Backspace") && pe.sel >= 0)
	{
		pe_keep();
		pe.layers.splice(pe.sel, 1);
		pe.sel = -1;
		pe_draw();
	}
	else if (key === " ")
	{
		event.preventDefault();
		pe.space = true;
		pe_draw();
	}
	else if (!ctrl)
	{
		const	tool = PE_TOOLS.find(function(one) { return (one[2].toLowerCase() === key); });

		if (tool)
			pe_tool(tool[0]);
	}
}

function
	pe_key_up(event)
{
	if (app.pe && event.key === " ")
	{
		app.pe.space = false;
		pe_draw();
	}
}

/* CLOSES THE EDITOR; WITH CHANGES NOT SAVED IT ASKS FIRST (UNLESS force) */
function
	pe_close(force)
{
	const	pe = app.pe;

	if (!pe)
		return ;

	if (pe.dirty && !force)
	{
		modal_open({
			title: t(1412),
			body: el("p", null, t(1413)),
			buttons: [
				{text: t(1414), kind: "danger", run: function() { modal_close(); pe_close(true); }},
				{text: t(1415), kind: "primary", run: function() { modal_close(); }}
			]
		});
		return ;
	}

	pe.layer.remove();
	app.pe = null;
	object_window_back(pe.back);
}

/*
** SAVE: THE PHOTO WITH ITS LAYERS BECOMES A NEW JPEG OF THIS OBJECT, IN THE
** PLACE OF THE ONE OPENED. A STATIC ONE STAYS ON ITS VARIANT (HIDDEN HERE),
** THIS OBJECT SHOWS ITS EDIT. NO LAYERS: THE ORIGINAL AGAIN.
*/
async function
	pe_save()
{
	const	pe = app.pe;
	const	object = pe.object;
	var		result = pe.base_id;

	if (pe.typing)
		pe.typing(true);

	if (pe.layers.length)
	{
		const	canvas = document.createElement("canvas");
		const	context = canvas.getContext("2d");

		canvas.width = pe.base.naturalWidth;
		canvas.height = pe.base.naturalHeight;
		context.fillStyle = "#FFFFFF";
		context.fillRect(0, 0, canvas.width, canvas.height);
		context.drawImage(pe.base, 0, 0);
		pe.layers.forEach(function(layer) { pe_paint_layer(context, layer, pe.pictures); });

		const	data = canvas.toDataURL("image/jpeg", PHOTO_QUALITY).split(",")[1];
		const	name = String((app.doc.files[pe.base_id] || {}).name || "photo").replace(/\.[^.]+$/, "") + " (edited).jpg";
		const	answer = await call("file.add_data", {name: name, data: data});

		if (!answer.ok)
		{
			toast_answer(answer);
			return ;
		}

		photo_cache[answer.data.id] = "data:image/jpeg;base64," + data;
		app.doc.files[answer.data.id] = {id: answer.data.id, name: name, size: answer.data.size, added: now_text()};
		result = answer.data.id;
	}

	change(
		function()
		{
			const	was_static = photo_static(object, pe.file);
			const	own = object.photos || [];
			const	at = own.indexOf(pe.file);

			object.photo_edits = object.photo_edits || {};
			delete object.photo_edits[pe.file];

			/* A STATIC ONE: HIDDEN HERE, ITS EDIT IS THIS OBJECT'S OWN */
			if (was_static)
			{
				if (result !== pe.file)
				{
					object.photos_off = unique_list((object.photos_off || []).concat([pe.file]));
					object.photos = own.concat([result]);
				}
			}
			else if (at >= 0)
				own[at] = result;
			else
				object.photos = own.concat([result]);

			if (pe.layers.length)
				object.photo_edits[result] = {base: pe.base_id, layers: pe.layers};

			if (!Object.keys(object.photo_edits).length)
				delete object.photo_edits;

			object_note_history(object, "photo:" + ((app.doc.files[result] || {}).name || ""));
		}
	);
	pe_close(true);
	object_window_refresh();
	toast(t(1416), "good");
}
