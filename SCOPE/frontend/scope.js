/******************************************************************************\
# JS - scope                                     #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/19 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/22 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/

/*
** SCOPE'S PAGE: THE LIST OF WHAT WAS FOUND (CHECKED ONES ARE SAVED), A
** DOUBLE CLICK OPENS ONE TO CHANGE ITS FIELDS, WHAT IS INSIDE IT AND THE
** FILES THAT GO WITH IT (A PRINTER'S DRIVER). "SAVE THE CHECKED ONES"
** WRITES EACH ONE AS AN OBJECT FILE (NAME.png) INTO A FOLDER.
*/

const	list_box = document.getElementById("list");
const	modal_layer = document.getElementById("modal_layer");
const	toast_box = document.getElementById("toasts");
const	count_box = document.getElementById("count");
const	computer_box = document.getElementById("computer");

var		found = []; /* THE ITEMS OF THE LAST SCAN, CHANGED HERE */
var		computer = "";
var		lang = "en";
var		types = {};
var		modal_stack = [];

/* ****************************** TEXTS ********************************* */

const	lang_table = {
	"en": {
		  1: "What is in this PC",
		  2: "Look again",
		  3: "Save the checked ones",
		  4: "Looking at this PC...",
		  5: "{0} of {1} will be saved",
		  6: "Save them into which folder?",
		  7: "{0} saved in the folder. Drop them on Quantum Plan.",
		  8: "Nothing was found.",
		  9: "Name",
		 10: "Note",
		 11: "Inside it",
		 12: "Files that go with it",
		 13: "Add a file (a driver ...)",
		 14: "Close",
		 15: "{0} inside",
		 16: "{0} files",
		 17: "Remove",
		 18: "Saving {0}...",
		 19: "Browser preview: a made-up PC. Run QUANTUM_PLAN_SCOPE.exe for this PC.",
		 20: "Programs"
	}, /* en */
	"tr": {
		  1: "Bu PC'de neler var",
		  2: "Yeniden bak",
		  3: "İşaretlileri kaydet",
		  4: "Bu PC'ye bakılıyor...",
		  5: "{1} taneden {0} tanesi kaydedilecek",
		  6: "Hangi klasöre kaydedilsin?",
		  7: "{0} tanesi klasöre kaydedildi. Quantum Plan'a bırakın.",
		  8: "Bir şey bulunamadı.",
		  9: "Ad",
		 10: "Not",
		 11: "İçindekiler",
		 12: "Onunla giden dosyalar",
		 13: "Dosya ekle (sürücü ...)",
		 14: "Kapat",
		 15: "içinde {0}",
		 16: "{0} dosya",
		 17: "Kaldır",
		 18: "{0} kaydediliyor...",
		 19: "Tarayıcı önizlemesi: uydurma bir PC. Bu PC için QUANTUM_PLAN_SCOPE.exe'yi çalıştırın.",
		 20: "Programlar"
	} /* tr */
};

function
	t(key)
{
	var		text = (lang_table[lang] && lang_table[lang][key]) || lang_table.en[key] || String(key);

	for (var at = 1; at < arguments.length; at++)
		text = text.split("{" + (at - 1) + "}").join(String(arguments[at]));

	return (text);
}

/* {en, tr} -> THE TEXT OF THIS LANGUAGE */
function
	local(value)
{
	if (!value)
		return ("");

	if (typeof(value) === "string")
		return (value);

	return (value[lang] || value.en || "");
}

/* ***************************** THE BRIDGE ***************************** */

const	native = typeof(window.scope) === "object" && window.scope !== null && typeof(window.scope.call) === "function";

async function
	call(command, args)
{
	try
	{
		const	answer = await window.scope.call(command, args || {});

		if (typeof(answer) === "string")
			return (JSON.parse(answer));

		return (answer || {ok: false, error: "No answer"});
	}
	catch (error)
	{
		return ({ok: false, error: String(error)});
	}
}

/* THE BROWSER PREVIEW: A MADE-UP PC, NOTHING IS WRITTEN */
function
	mock_start()
{
	window.scope = {
		call: async function(command, args)
		{
			if (command === "scope.scan")
				return ({ok: true, data: {computer: "MUHASEBE-01", items: [
					{type: "desktop_pc", name: "MUHASEBE-01", check: true, note: "ATLAS\\ayse", fields: {hostname: "MUHASEBE-01", ip: "192.168.1.20", ip_mode: "Static", mac: "A4-BB-6D-11-22-33", brand: "Dell Inc.", model: "OptiPlex 7090", serial: "7G2KQ53", os: "Microsoft Windows 11 Pro 64-bit (10.0.22631)"}, children: [
						{type: "cpu", name: "Intel Core i5-10500", fields: {brand: "Intel", model: "Intel(R) Core(TM) i5-10500 CPU @ 3.10GHz", cores: "6 / 12", speed: "3.10 GHz", socket: "LGA1200"}},
						{type: "ram", name: "8 GB DDR4", fields: {capacity: "8 GB", kind: "DDR4", speed: "2666", brand: "Samsung", slot: "DIMM1"}},
						{type: "ram", name: "8 GB DDR4", fields: {capacity: "8 GB", kind: "DDR4", speed: "2666", brand: "Samsung", slot: "DIMM2"}},
						{type: "disk", name: "477 GB PC SN730 NVMe WDC", fields: {kind: "NVMe SSD", capacity: "477 GB", model: "PC SN730 NVMe WDC 512GB"}},
						{type: "software", name: "Mikro Jump", fields: {version: "18.2", publisher: "Mikro Yazılımevi"}}
					]},
					{type: "monitor", name: "Dell P2419H", check: true, fields: {brand: "Dell", model: "DELL P2419H", serial: "CFV9N93", size: "1920 x 1080", made: "2021", connection: "HDMI"}},
					{type: "input_set", name: "Logitech Keyboard and mouse", check: true, fields: {brand: "Logitech", model: "USB Receiver", connection: "Wireless", receiver: "046D:C52B"}},
					{type: "printer", name: "HP LaserJet Pro M404", check: true, note: "The default printer here", fields: {brand: "HP", model: "HP LaserJet Pro M404-M405 PCL 6 (V3)", ip: "192.168.1.50", ip_mode: "Static", driver: "HP LaserJet Pro M404-M405 PCL 6 (V3)"}}
				]}});

			if (command === "scope.file")
				return ({ok: true, data: {name: String(args.path).split(/[\\/]/).pop(), size: 2048000}});

			return ({ok: true, data: true});
		},
		browse: async function(kind, title)
		{
			const	name = window.prompt(title, kind === "folder" ? "C:\\Scope" : "C:\\Drivers\\hp_m404.zip");

			return (name || null);
		}
	};
}

/* ****************************** LITTLE UI ***************************** */

function
	el(tag, class_name, text)
{
	const	node = document.createElement(tag);

	if (class_name)
		node.className = class_name;

	if (typeof(text) === "string")
		node.textContent = text;

	return (node);
}

function
	button(class_name, text, on_click)
{
	const	node = el("button", class_name, text);

	node.type = "button";

	if (on_click)
		node.addEventListener("click", on_click);

	return (node);
}

function
	toast(text, kind)
{
	const	node = el("div", "toast " + (kind || ""), text);

	toast_box.appendChild(node);
	setTimeout(function() { node.remove(); }, kind === "error" ? 6000 : 3600);
}

/* ONE BOX AT A TIME; A SECOND ONE GOES ON TOP AND THE FIRST COMES BACK */
function
	modal_open(title, body, on_back)
{
	const	box = el("div", "modal big");
	const	head = el("div", "modal_head");
	const	inside = el("div", "modal_body");
	const	foot = el("div", "modal_foot");

	head.appendChild(el("h3", null, title));
	inside.appendChild(body);
	foot.appendChild(button("button primary", t(14), modal_close));
	box.appendChild(head);
	box.appendChild(inside);
	box.appendChild(foot);
	modal_stack.push({box: box, on_back: on_back});
	modal_layer.innerHTML = "";
	modal_layer.appendChild(box);
	modal_layer.hidden = false;
}

function
	modal_close()
{
	const	top = modal_stack.pop();

	modal_layer.innerHTML = "";
	modal_layer.hidden = true;

	if (top && top.on_back)
		top.on_back();

	list_draw();
}

/* ****************************** THE TYPES ***************************** */

/* THE BUILT-IN TYPES (TYPES\, PACKED IN): {meta, inner, view} BY ID */
function
	types_load()
{
	(window.qp_builtin_types || []).forEach(
		function(text)
		{
			try
			{
				const	parsed = new DOMParser().parseFromString(text, "image/svg+xml");
				const	root = parsed.documentElement;
				const	data = root.querySelector("metadata");
				const	raw = data.textContent;
				const	meta = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));

				root.querySelectorAll("metadata").forEach(function(node) { node.remove(); });
				types[meta.id] = {meta: meta, inner: root.innerHTML, view: root.getAttribute("viewBox") || "0 0 64 64"};
			}
			catch (error) {}
		}
	);
}

function
	type_of(id)
{
	return (types[id] || {meta: {id: id, name: {en: id}, fields: []}, inner: "", view: "0 0 64 64"});
}

function
	type_icon(id)
{
	const	type = type_of(id);

	return ("<svg viewBox=\"" + type.view + "\">" + type.inner + "</svg>");
}

/* ****************************** THE LIST ****************************** */

/* WHAT ONE LINE SAYS UNDER THE NAME */
function
	item_summary(item)
{
	const	fields = item.fields || {};
	const	parts = [local(type_of(item.type).meta.name)];
	const	what = [fields.brand, fields.model].filter(Boolean).join(" ");

	if (what)
		parts.push(what);

	if (fields.ip)
		parts.push(fields.ip);

	if (item.children && item.children.length)
		parts.push(t(15, item.children.length));

	if (item.files && item.files.length)
		parts.push(t(16, item.files.length));

	return (parts.join(" · "));
}

function
	list_draw()
{
	const	checked = found.filter(function(item) { return (item.check); }).length;

	list_box.innerHTML = "";

	if (!found.length)
		list_box.appendChild(el("p", "scope_wait", t(8)));

	found.forEach(
		function(item)
		{
			const	row = el("div", "scope_row" + (item.check ? "" : " off"));
			const	box = el("input");
			const	text = el("div");

			box.type = "checkbox";
			box.checked = !!item.check;
			box.addEventListener("change", function() { item.check = box.checked; list_draw(); });
			row.appendChild(box);
			row.insertAdjacentHTML("beforeend", type_icon(item.type));
			text.appendChild(el("b", null, item.name || local(type_of(item.type).meta.name)));
			text.appendChild(el("small", null, item_summary(item)));
			row.appendChild(text);
			row.addEventListener("dblclick", function(event) { if (event.target !== box) item_open(item, null); });
			list_box.appendChild(row);
		}
	);
	count_box.textContent = t(5, checked, found.length);
}

/* ***************************** ONE ITEM ******************************* */

/* ONE ITEM (OR A PART INSIDE ONE) TO CHANGE: NAME, FIELDS, INSIDE, FILES */
function
	item_open(item, parent)
{
	const	body = el("div", "stack");
	const	grid = el("div", "scope_fields");
	const	name = el("input", "input");
	const	note = el("textarea", "input");

	name.value = item.name || "";
	name.addEventListener("input", function() { item.name = name.value; });
	grid.appendChild(el("label", "muted", t(9)));
	grid.appendChild(name);
	item.fields = item.fields || {};
	type_of(item.type).meta.fields.forEach(
		function(field)
		{
			var		input;

			if (field.type === "person" || field.type === "object" || field.type === "secret")
				return ;

			if (field.type === "select")
			{
				input = el("select", "input");
				[""].concat(field.options || []).forEach(
					function(value)
					{
						const	option = el("option", null, value || "-");

						option.value = value;
						input.appendChild(option);
					}
				);

				/* A VALUE THAT IS NOT ONE OF THE OPTIONS STAYS TOO */
				if (item.fields[field.key] && (field.options || []).indexOf(item.fields[field.key]) < 0)
				{
					const	option = el("option", null, item.fields[field.key]);

					option.value = item.fields[field.key];
					input.appendChild(option);
				}
			}
			else
			{
				input = el(field.type === "textarea" ? "textarea" : "input", "input");

				if (field.type === "date")
					input.type = "date";
			}

			input.value = item.fields[field.key] || "";
			input.addEventListener("input", function() { item.fields[field.key] = input.value; });
			input.addEventListener("change", function() { item.fields[field.key] = input.value; });
			grid.appendChild(el("label", "muted", local(field.label) || field.key));
			grid.appendChild(input);
		}
	);
	body.appendChild(grid);
	body.appendChild(el("label", "muted", t(10)));
	note.value = item.note || "";
	note.addEventListener("input", function() { item.note = note.value; });
	body.appendChild(note);

	if (item.children && item.children.length)
	{
		body.appendChild(el("div", "card_sub", t(11)));
		item.children
			.map(function(child, index) { return ({child: child, index: index}); })
			.sort(function(a, b) { return ((a.child.type === "software") - (b.child.type === "software") || a.index - b.index); })
			.forEach(
			function(pair, place, all)
			{
				const	child = pair.child;
				const	index = pair.index;
				const	row = el("div", "scope_row");

				/* THE PROGRAMS UNDER THEIR OWN HEADING, AFTER THE PARTS */
				if (child.type === "software" && (place === 0 || all[place - 1].child.type !== "software"))
					body.appendChild(el("div", "card_sub", t(20)));

				const	text = el("div");

				row.insertAdjacentHTML("beforeend", item_icon(child));
				text.appendChild(el("b", null, child.name || local(type_of(child.type).meta.name)));
				text.appendChild(el("small", null, item_summary(child)));
				row.appendChild(text);
				row.appendChild(
					button("button quiet", t(17), function(event)
					{
						event.stopPropagation();
						item.children.splice(index, 1);
						modal_stack.pop();
						item_open(item, parent);
					})
				);
				row.addEventListener("dblclick", function() { modal_stack.pop(); item_open(child, item); });
				body.appendChild(row);
			}
		);
	}

	body.appendChild(el("div", "card_sub", t(12)));
	(item.files || []).forEach(
		function(file, index)
		{
			const	row = el("div", "scope_row");
			const	text = el("div");

			text.appendChild(el("b", null, file.name));
			text.appendChild(el("small", null, file.path));
			row.appendChild(text);
			row.appendChild(
				button("button quiet", t(17), function()
				{
					item.files.splice(index, 1);
					modal_stack.pop();
					item_open(item, parent);
				})
			);
			body.appendChild(row);
		}
	);
	body.appendChild(
		button("button", t(13), async function()
		{
			const	path = await window.scope.browse("open", t(13));

			if (!path)
				return ;

			const	answer = await call("scope.file", {path: path});

			if (!answer.ok)
			{
				toast(answer.error, "error");
				return ;
			}

			item.files = (item.files || []).concat([{id: new_id(), path: path, name: answer.data.name, size: answer.data.size}]);
			modal_stack.pop();
			item_open(item, parent);
		})
	);
	modal_open(
		item.name || local(type_of(item.type).meta.name),
		body,
		parent ? function() { setTimeout(function() { item_open(parent, null); }, 0); } : null
	);
}

/* ******************************* SAVING ******************************* */

/* 32 HEX CHARACTERS: A FILE'S ID IN AN OBJECT FILE */
function
	new_id()
{
	const	bytes = new Uint8Array(16);

	window.crypto.getRandomValues(bytes);
	return (Array.prototype.map.call(bytes, function(byte) { return (("0" + byte.toString(16)).slice(-2)); }).join(""));
}

/* THE PICTURE OF AN OBJECT FILE: ITS ICON ON A DARK TILE, AS QUANTUM PLAN */
function
	picture_of(type_id)
{
	return (new Promise(
		function(resolve)
		{
			const	type = type_of(type_id);
			const	text = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"" + type.view + "\" style=\"color: #E6E8EE\">" + type.inner + "</svg>";
			const	picture = new Image();

			picture.onload = function()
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
			};
			picture.onerror = function() { resolve(null); };
			picture.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text);
		}
	));
}

/* THE OBJECT FILE'S JSON: THE ITEM AND ITS PARTS, AS QUANTUM PLAN KEEPS THEM */
function
	object_json(item)
{
	const	now = new Date().toISOString().slice(0, 16).replace("T", " ");
	const	objects = [];
	const	files = {};

	function
		add(one, parent_id)
	{
		const	id = new_id();

		(one.files || []).forEach(function(file) { files[file.id] = {name: file.name, size: file.size}; });
		objects.push({
			id: id,
			type: one.type,
			name: one.name || "",
			parent: parent_id,
			fields: one.fields || {},
			icon: one.icon || undefined,
			note: one.note || "",
			files: (one.files || []).map(function(file) { return (file.id); }),
			history: [{at: now, text: "Found by Scope on " + computer}]
		});
		(one.children || []).forEach(function(child) { add(child, id); });
		return (id);
	}

	const	root = add(item, null);

	return ({format: "quantum-plan-object", version: 1, root: root, objects: objects, files: files, types: {}});
}

/* A FILE NAME FROM A NAME: NO \ / : * ? " < > | */
function
	file_name_of(text)
{
	return (String(text).replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "object");
}

async function
	save_checked()
{
	const	items = found.filter(function(item) { return (item.check); });
	const	used = {};
	var		done = 0;

	if (!items.length)
		return ;

	const	folder = await window.scope.browse("folder", t(6));

	if (!folder)
		return ;

	for (const item of items)
	{
		var		name = file_name_of(item.name || local(type_of(item.type).meta.name));
		const	files = [];

		if (used[name.toLowerCase()])
			name += " (" + (++used[name.toLowerCase()]) + ")";
		else
			used[name.toLowerCase()] = 1;

		count_box.textContent = t(18, name);

		(function collect(one)
		{
			(one.files || []).forEach(function(file) { files.push({id: file.id, path: file.path}); });
			(one.children || []).forEach(collect);
		})(item);

		const	answer = await call(
			"scope.export",
			{
				path: folder.replace(/[\\/]$/, "") + "\\" + name + ".png",
				picture: await picture_of(item.type),
				json: JSON.stringify(object_json(item)),
				files: files
			}
		);

		if (!answer.ok)
		{
			toast(answer.error, "error");
			break ;
		}

		done++;
	}

	list_draw();
	toast(t(7, done), "good");
}

/* ******************************* START ******************************** */

async function
	scan()
{
	list_box.innerHTML = "";
	list_box.appendChild(el("p", "scope_wait", t(4)));

	const	answer = await call("scope.scan", {});

	if (!answer.ok)
	{
		toast(answer.error, "error");
		found = [];
		list_draw();
		return ;
	}

	computer = answer.data.computer || "";
	computer_box.textContent = computer;
	found = answer.data.items || [];
	found.forEach(icons_make);
	list_draw();
}

/*
** A PROGRAM'S ICON: SCAN.H GIVES ITS 32 X 32 PIXELS (RGBA, BASE64) IN THE
** "_icon" FIELD; HERE THEY BECOME A SMALL PNG (item.icon, BASE64), WHAT
** QUANTUM PLAN SHOWS INSTEAD OF THE TYPE'S PICTURE.
*/
function
	icons_make(item)
{
	const	fields = item.fields || {};

	if (fields._icon)
	{
		try
		{
			const	raw = atob(fields._icon);
			const	canvas = document.createElement("canvas");
			const	context = canvas.getContext("2d");
			const	pixels = context.createImageData(32, 32);

			for (var at = 0; at < raw.length && at < pixels.data.length; at++)
				pixels.data[at] = raw.charCodeAt(at);

			canvas.width = 32;
			canvas.height = 32;
			context.putImageData(pixels, 0, 0);
			item.icon = canvas.toDataURL("image/png").split(",")[1];
		}
		catch (error) {}

		delete fields._icon;
	}

	(item.children || []).forEach(icons_make);
}

/* AN ITEM'S PICTURE: ITS OWN ICON (A PROGRAM'S), ELSE ITS TYPE'S */
function
	item_icon(item)
{
	if (item.icon)
		return ("<img class=\"item_icon\" alt=\"\" src=\"data:image/png;base64," + item.icon + "\"/>");

	return (type_icon(item.type));
}

function
	main()
{
	lang = (navigator.language || "en").slice(0, 2).toLowerCase() === "tr" ? "tr" : "en";
	document.documentElement.lang = lang;

	if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches)
		document.documentElement.dataset.theme = "light";

	if (!native)
	{
		mock_start();
		toast(t(19));
	}

	document.querySelectorAll("[data-lang]").forEach(function(node) { node.textContent = t(Number(node.dataset.lang)); });
	types_load();
	document.getElementById("scan_again").addEventListener("click", scan);
	document.getElementById("export").addEventListener("click", save_checked);
	document.addEventListener("keydown", function(event) { if (event.key === "Escape" && !modal_layer.hidden) modal_close(); });
	scan();
}

document.addEventListener("DOMContentLoaded", main);
