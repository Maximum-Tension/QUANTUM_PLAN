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
# : License - MIT       :: Update - 2026/12/31 : #    ::::!!!1!!1!!!1!!!::     #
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
const	panel_layer = document.getElementById("panel_layer");
const	menu_box = document.getElementById("menu");
const	toast_box = document.getElementById("toasts");
const	count_box = document.getElementById("count");
const	computer_box = document.getElementById("computer");

var		found = []; /* THE ITEMS OF THE LAST SCAN, CHANGED HERE */
var		computer = "";
var		lang = "en";
var		types = {};
var		own_systems = {}; /* THE USER'S OWN OPERATING SYSTEMS, UNTIL SCOPE CLOSES */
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
		 20: "Programs",
		 21: "Ports, used or not",
		 22: "Correct a number when it is wrong: a few BIOSes do not tell the truth.",
		 24: "from Windows",
		 25: "from the BIOS",
		 26: "from the graphics driver, check it",
		 27: "not sure, check it",
		 28: "not found, the usual number",
		 29: "yours",
		 30: "Monitors",
		 31: "The PC",
		 32: "Ports",
		 33: "Processor, memory, mainboard",
		 34: "Disks and drives",
		 35: "Graphics",
		 36: "Network and shared folders",
		 37: "Programs",
		 38: "Keyboards, mice, what is plugged in",
		 39: "Printers",
		 40: "this DisplayPort goes out of the USB-C",
		 41: "Copy what SCOPE saw",
		 42: "Copied. Paste it where you report the wrong number.",
		 43: "Is a number wrong? This copies what Windows, the BIOS and the graphics driver said.",
		 44: "Another port ..."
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
		 20: "Programlar",
		 21: "Portlar, dolu veya boş",
		 22: "Yanlış olan sayıyı düzeltin: bazı BIOS'lar doğruyu söylemez.",
		 24: "Windows'tan",
		 25: "BIOS'tan",
		 26: "ekran kartı sürücüsünden, kontrol edin",
		 27: "emin değil, kontrol edin",
		 28: "bulunamadı, olağan sayı",
		 29: "sizin yazdığınız",
		 30: "Monitörler",
		 31: "PC",
		 32: "Portlar",
		 33: "İşlemci, bellek, anakart",
		 34: "Diskler ve sürücüler",
		 35: "Ekran kartı",
		 36: "Ağ ve paylaşılan klasörler",
		 37: "Programlar",
		 38: "Klavye, fare, takılı olanlar",
		 39: "Yazıcılar",
		 40: "bu DisplayPort USB-C'den çıkıyor",
		 41: "SCOPE'un gördüğünü kopyala",
		 42: "Kopyalandı. Yanlış sayıyı bildirdiğiniz yere yapıştırın.",
		 43: "Bir sayı yanlış mı? Bu, Windows'un, BIOS'un ve ekran kartı sürücüsünün dediklerini kopyalar.",
		 44: "Başka bir port ..."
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
			/* THE STEPS OF A SCAN, A LITTLE FASTER */
			if (command === "scope.scan")
				for (const step of STEPS)
				{
					step_show({step: step.id, what: "", at: 0, of: 0});

					for (var at = 1; at <= 6; at++)
					{
						step_show({step: step.id, what: step.id === "programs" ? "Program " + at * 9 : "", at: step.id === "programs" ? at * 9 : 0, of: step.id === "programs" ? 54 : 0});
						await new Promise(function(done) { setTimeout(done, window.scope_mock_pause || 2); });
					}
				}

			if (command === "scope.scan")
				return ({ok: true, data: {computer: "MUHASEBE-01", items: [
					{type: "desktop_pc", name: "MUHASEBE-01", check: true, note: "ATLAS\\ayse", fields: {hostname: "MUHASEBE-01", ip: "192.168.1.20", ip_mode: "Static", mac: "A4-BB-6D-11-22-33", brand: "Dell Inc.", model: "OptiPlex 7090", serial: "7G2KQ53", os: "Microsoft Windows 11 Pro 64-bit (10.0.22631)"}, sockets: [{connector: "usb_a", count: 8, from: "windows"}, {connector: "usb_c", count: 1, from: "windows"}, {connector: "rj45", count: 1, from: "windows"}, {connector: "vga", count: 0, from: "bios"}, {connector: "hdmi", count: 1, from: "driver"}, {connector: "dp", count: 2, from: "bios"}, {connector: "dvi", count: 0, from: "bios"}, {connector: "serial", count: 0, from: "bios"}], sockets_seen: "usb: hub, 16 ports, 0 deep\n", children: [
						{type: "cpu", name: "Intel Core i5-10500", fields: {brand: "Intel", model: "Intel(R) Core(TM) i5-10500 CPU @ 3.10GHz", cores: "6 / 12", speed: "3.10 GHz", socket: "LGA1200"}},
						{type: "ram", name: "8 GB DDR4", fields: {capacity: "8 GB", kind: "DDR4", speed: "2666", brand: "Samsung", slot: "DIMM1"}},
						{type: "ram", name: "8 GB DDR4", fields: {capacity: "8 GB", kind: "DDR4", speed: "2666", brand: "Samsung", slot: "DIMM2"}},
						{type: "disk", name: "477 GB PC SN730 NVMe WDC", fields: {kind: "NVMe SSD", capacity: "477 GB", model: "PC SN730 NVMe WDC 512GB"}},
						{type: "optical_drive", name: "HL-DT-ST DVDRAM GH24NSC0", fields: {kind: "DVD-RW", brand: "LG", model: "HL-DT-ST DVDRAM GH24NSC0"}},
						{type: "card_reader", name: "", fields: {cards: "CF, SM/xD, SD, MS"}},
						{type: "software", name: "Mikro Jump", fields: {version: "18.2", publisher: "Mikro Yazılımevi"}}
					]},
					{type: "monitor", name: "Dell P2419H", check: true, fields: {brand: "Dell", model: "DELL P2419H", serial: "CFV9N93", size: "1920 x 1080", made: "2021", connection: "HDMI"}},
					{type: "input_set", name: "Logitech Keyboard and mouse", check: true, fields: {brand: "Logitech", model: "USB Receiver", connection: "Wireless", receiver: "046D:C52B"}},
					{type: "usb_stick", name: "HELPER", check: false, fields: {capacity: "15 GB", brand: "Kingston", model: "Kingston DataTraveler 3.0", label: "HELPER"}},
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

/* A LIST UNDER A FIELD: [{label, icon, run}], "-" IS A LINE. AS QUANTUM PLAN'S, FOR TYPES\systems.js */
function
	menu_open(x, y, items)
{
	menu_box.innerHTML = "";
	items.forEach(
		function(item)
		{
			if (item === "-")
			{
				menu_box.appendChild(el("div", "menu_line"));
				return ;
			}

			const	node = button("menu_item", "", function() { menu_close(); item.run(); });

			node.innerHTML = item.icon ? os_sign(item.icon.replace("os:", "")) : "";
			node.appendChild(el("span", null, item.label));
			menu_box.appendChild(node);
		}
	);
	menu_box.hidden = false;

	const	box = menu_box.getBoundingClientRect();

	menu_box.style.left = Math.max(8, Math.min(x, window.innerWidth - box.width - 8)) + "px";
	menu_box.style.top = Math.max(8, Math.min(y, window.innerHeight - box.height - 8)) + "px";
}

function
	menu_close()
{
	menu_box.hidden = true;
}

/* A SMALL WINDOW OVER THE OPEN BOX, WHICH STAYS AS IT IS UNDER IT */
function
	panel_open(title, body, buttons)
{
	const	box = el("div", "modal os_modal");
	const	head = box.appendChild(el("div", "modal_head"));
	const	inside = box.appendChild(el("div", "modal_body"));
	const	foot = box.appendChild(el("div", "modal_foot"));

	head.appendChild(el("h3", null, title));
	inside.appendChild(body);
	buttons.forEach(function(one) { foot.appendChild(button("button " + (one.kind || ""), one.text, one.run)); });
	panel_layer.innerHTML = "";
	panel_layer.appendChild(box);
	panel_layer.hidden = false;

	const	first = box.querySelector("input");

	if (first)
		first.focus();
}

function
	panel_close()
{
	panel_layer.innerHTML = "";
	panel_layer.hidden = true;
}

/* EVERY FOUND THING, AND WHAT IS INSIDE THEM */
function
	items_all()
{
	const	out = [];

	(function walk(items)
	{
		items.forEach(function(one) { out.push(one); walk(one.children || []); });
	})(found);
	return (out);
}

/* THE SYSTEM AND THE HOSTNAME OF THE OPEN BOX, DRAWN ANEW (item_open) */
function
	systems_draw()
{
	modal_layer.querySelectorAll(".scope_system").forEach(function(node) { node.draw(); });
}

/* THE SYSTEMS' FIELDS AND PANEL (TYPES\systems.js), AS THIS APP DOES THINGS */
Object.assign(
	SYSTEMS,
	{
		lang: function() { return (lang); },
		own: function() { return (own_systems); },
		things: function() { return (items_all().filter(function(item) { return (item.fields && item.fields.os); })); },
		change: function(work) { work(); systems_draw(); },
		window: panel_open,
		close: panel_close
	}
);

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

/* ******************************** PORTS ******************************* */

/* QUANTUM PLAN'S CONNECTORS A PC CAN HAVE: ID, NAME, WHICH WAY (WHEN ITS TYPE DOES NOT SAY) */
const	PORT_KINDS = [
	["usb_a", "USB-A", "in"], ["usb_c", "USB-C", "in"], ["rj45", "Ethernet (RJ45)", "both"], ["hdmi", "HDMI", "out"], ["dp", "DisplayPort", "out"], ["vga", "VGA", "out"],
	["dvi", "DVI", "out"], ["serial", {en: "Serial (RS-232)", tr: "Seri (RS-232)"}, "both"], ["jack", {en: "Audio (3.5 mm)", tr: "Ses (3.5 mm)"}, "both"], ["rj11", {en: "Phone (RJ11)", tr: "Telefon (RJ11)"}, "both"],
	["c13", {en: "Power (C13 / C14)", tr: "Güç (C13 / C14)"}, "in"], ["dc", {en: "Power (DC barrel)", tr: "Güç (DC jak)"}, "in"]
];
/* THEIR PICTURES, AS QUANTUM PLAN DRAWS THEM (CONNECTORS IN ITS core.js) */
const	PORT_PLUGS = {
	"usb_a":
		"<rect class=\"plug_body\" x=\"-10\" y=\"-5\" width=\"20\" height=\"10\" rx=\"1\"/>" +
		"<rect class=\"plug_pin\" x=\"-8\" y=\"-3.5\" width=\"16\" height=\"3.5\"/>",
	"usb_c":
		"<rect class=\"plug_body\" x=\"-9\" y=\"-4\" width=\"18\" height=\"8\" rx=\"4\"/>" +
		"<rect class=\"plug_pin\" x=\"-5.5\" y=\"-1\" width=\"11\" height=\"2\" rx=\"1\"/>",
	"rj45":
		"<path class=\"plug_body\" d=\"M-9 -8h18v12h-4v4h-10v-4h-4z\"/>" +
		"<path class=\"plug_pin\" d=\"M-6.5 -6h1v4.5h-1zM-4.8 -6h1v4.5h-1zM-3.1 -6h1v4.5h-1zM-1.4 -6h1v4.5h-1zM0.3 -6h1v4.5h-1zM2.0 -6h1v4.5h-1zM3.7 -6h1v4.5h-1zM5.4 -6h1v4.5h-1z\"/>",
	"hdmi":
		"<path class=\"plug_body\" d=\"M-11 -5h22v5l-3 4h-16l-3-4z\"/>" +
		"<path class=\"plug_pin\" d=\"M-8 -2.5h16v2.2l-1.6 2h-12.8l-1.6-2z\"/>",
	"dp":
		"<path class=\"plug_body\" d=\"M-10 -5h20v10h-16l-4-4z\"/>" +
		"<path class=\"plug_pin\" d=\"M-7 -2h14v3.5h-11.5l-2.5-2z\"/>",
	"vga":
		"<circle class=\"plug_body\" cx=\"-14\" cy=\"0\" r=\"2.4\"/>" +
		"<circle class=\"plug_body\" cx=\"14\" cy=\"0\" r=\"2.4\"/>" +
		"<path class=\"plug_body\" d=\"M-11 -6h22l-2.5 12h-17z\"/>" +
		"<g class=\"plug_pin\"><circle cx=\"-6\" cy=\"-3\" r=\".9\"/><circle cx=\"-3\" cy=\"-3\" r=\".9\"/><circle cx=\"0\" cy=\"-3\" r=\".9\"/><circle cx=\"3\" cy=\"-3\" r=\".9\"/><circle cx=\"6\" cy=\"-3\" r=\".9\"/><circle cx=\"-5.5\" cy=\"0\" r=\".9\"/><circle cx=\"-2.5\" cy=\"0\" r=\".9\"/><circle cx=\"0.5\" cy=\"0\" r=\".9\"/><circle cx=\"3.5\" cy=\"0\" r=\".9\"/><circle cx=\"6.5\" cy=\"0\" r=\".9\" opacity=\"0\"/><circle cx=\"-5\" cy=\"3\" r=\".9\"/><circle cx=\"-2\" cy=\"3\" r=\".9\"/><circle cx=\"1\" cy=\"3\" r=\".9\"/><circle cx=\"4\" cy=\"3\" r=\".9\"/></g>",
	"dvi":
		"<circle class=\"plug_body\" cx=\"-15\" cy=\"0\" r=\"2.4\"/>" +
		"<circle class=\"plug_body\" cx=\"15\" cy=\"0\" r=\"2.4\"/>" +
		"<path class=\"plug_body\" d=\"M-12 -6h24v9l-3 3h-18l-3-3z\"/>" +
		"<g class=\"plug_pin\"><rect x=\"-9\" y=\"-3.5\" width=\"11\" height=\"1.4\"/><rect x=\"-9\" y=\"-0.7\" width=\"11\" height=\"1.4\"/><rect x=\"-9\" y=\"2.1\" width=\"11\" height=\"1.4\"/><rect x=\"5\" y=\"-0.7\" width=\"5\" height=\"1.4\"/></g>",
	"serial":
		"<circle class=\"plug_body\" cx=\"-12\" cy=\"0\" r=\"2.2\"/>" +
		"<circle class=\"plug_body\" cx=\"12\" cy=\"0\" r=\"2.2\"/>" +
		"<path class=\"plug_body\" d=\"M-9 -5h18l-2.2 10h-13.6z\"/>" +
		"<g class=\"plug_pin\"><circle cx=\"-5\" cy=\"-2\" r=\".9\"/><circle cx=\"-2.5\" cy=\"-2\" r=\".9\"/><circle cx=\"0\" cy=\"-2\" r=\".9\"/><circle cx=\"2.5\" cy=\"-2\" r=\".9\"/><circle cx=\"5\" cy=\"-2\" r=\".9\"/><circle cx=\"-3.7\" cy=\"1.8\" r=\".9\"/><circle cx=\"-1.2\" cy=\"1.8\" r=\".9\"/><circle cx=\"1.2\" cy=\"1.8\" r=\".9\"/><circle cx=\"3.7\" cy=\"1.8\" r=\".9\"/></g>",
	"jack":
		"<circle class=\"plug_body\" cx=\"0\" cy=\"0\" r=\"6\"/>" +
		"<circle class=\"plug_pin\" cx=\"0\" cy=\"0\" r=\"2.2\"/>",
	"rj11":
		"<path class=\"plug_body\" d=\"M-7 -7h14v10h-3v3h-8v-3h-3z\"/>" +
		"<path class=\"plug_pin\" d=\"M-3.8 -5h1.2v3.5h-1.2zM-1.8 -5h1.2v3.5h-1.2zM0.2 -5h1.2v3.5h-1.2zM2.2 -5h1.2v3.5h-1.2z\"/>",
	"c13":
		"<path class=\"plug_body\" d=\"M-9 -6h18v7l-4 5h-10l-4-5z\"/>" +
		"<g class=\"plug_pin\"><rect x=\"-5.5\" y=\"-2.5\" width=\"1.6\" height=\"4\"/><rect x=\"3.9\" y=\"-2.5\" width=\"1.6\" height=\"4\"/><rect x=\"-0.8\" y=\"1\" width=\"1.6\" height=\"3.5\"/></g>",
	"dc":
		"<circle class=\"plug_body\" cx=\"0\" cy=\"0\" r=\"6.5\"/>" +
		"<circle class=\"plug_wave\" cx=\"0\" cy=\"0\" r=\"3.2\"/>" +
		"<circle class=\"plug_pin\" cx=\"0\" cy=\"0\" r=\"1.1\"/>"
};
const	PORT_FROM = {windows: 24, bios: 25, driver: 26, guess: 27, chip: 27, some: 27, type: 28, hand: 29, usb_c: 40};

/* THE PORTS ITS TYPE HAS OF ONE CONNECTOR: [{id, connector, dir, count}] */
function
	type_ports(item, connector)
{
	return ((type_of(item.type).meta.ports || []).filter(function(def) { return (def.connector === connector); }));
}

function
	ports_sum(defs)
{
	return (defs.reduce(function(sum, def) { return (sum + Math.max(1, Number(def.count) || 1)); }, 0));
}

/*
** item.sockets (SCAN.H): WHAT WAS FOUND. WHAT WAS NOT IS AS ITS TYPE HAS IT.
** AFTER THIS item.ports IS EVERY KIND: [{connector, count, from}].
*/
function
	ports_make(item)
{
	if (!Array.isArray(item.sockets))
		return ;

	item.ports = PORT_KINDS.map(
		function(kind)
		{
			const	seen = item.sockets.find(function(one) { return (one.connector === kind[0]); });
			const	usual = ports_sum(type_ports(item, kind[0]));

			/*
			** "chip": THE BOARD DID NOT SAY WHICH PORTS OF ITS CHIPSET ARE SOCKETS. "some": A LAPTOP, SOME OF
			** ITS EMPTY ONES ARE NONE. THE USUAL NUMBER, OR MORE WHEN MORE ARE THERE FOR SURE.
			*/
			if (seen && (seen.from === "chip" || seen.from === "some") && usual)
			{
				const	count = Math.min(seen.count, Math.max(usual, seen.least || 0));

				return ({connector: kind[0], count: count, from: seen.from === "chip" && count === usual ? "type" : "guess"});
			}

			if (seen)
				return ({connector: kind[0], count: Math.min(64, seen.count), from: seen.from});

			return ({connector: kind[0], count: usual, from: usual ? "type" : ""});
		}
	);
	delete item.sockets;
}

/*
** THE SAME AS QUANTUM PLAN KEEPS THEM: ITS TYPE'S PORTS THAT ARE NOT THERE GO
** INTO ports_off ("usb:5"), ONES IT HAS MORE OF BECOME ITS OWN (after: HOW MANY
** COME BEFORE THEM, SO THEIR NUMBERS GO ON).
*/
function
	ports_write(item)
{
	const	out = {ports: [], off: []};

	(item.ports || []).forEach(
		function(one)
		{
			const	kind = PORT_KINDS.find(function(pair) { return (pair[0] === one.connector); });
			const	defs = type_ports(item, one.connector);
			const	keys = [];

			defs.forEach(function(def) { for (var n = 1; n <= Math.max(1, Number(def.count) || 1); n++) keys.push(def.id + ":" + n); });
			out.off = out.off.concat(keys.slice(one.count));

			if (one.count > keys.length)
				out.ports.push({id: "scope_" + one.connector, connector: one.connector, dir: defs.length ? defs[0].dir : kind[2], count: one.count - keys.length, after: keys.length, label: defs.length ? defs[0].label : undefined});
		}
	);
	return (out);
}

/*
** ITS PORTS, INSIDE ITS WINDOW: A PICTURE, WHO SAID IT, AND THE NUMBER TO CHECK AND CHANGE.
** THE KINDS IT DOES NOT HAVE ARE IN THE LIST UNDER THEM.
*/
function
	ports_part(item)
{
	const	part = el("div", "stack");
	const	grid = part.appendChild(el("div", "scope_ports"));
	const	more = part.appendChild(el("select", "input"));
	const	add = function(one)
	{
		const	kind = PORT_KINDS.find(function(pair) { return (pair[0] === one.connector); });
		const	row = grid.appendChild(el("label", "scope_row"));
		const	text = el("div");
		const	input = el("input", "input");
		const	from = el("small");

		row.insertAdjacentHTML("beforeend", "<svg class=\"plug\" viewBox=\"-18 -13 36 26\">" + PORT_PLUGS[one.connector] + "</svg>");
		text.appendChild(el("b", null, local(kind[1])));
		text.appendChild(from);
		from.textContent = one.from ? t(PORT_FROM[one.from]) : "";
		from.title = from.textContent;
		row.appendChild(text);
		input.type = "number";
		input.min = 0;
		input.max = 64;
		input.value = one.count;
		input.addEventListener(
			"input",
			function()
			{
				one.count = Math.max(0, Math.min(64, Math.round(Number(input.value)) || 0));
				one.from = "hand";
				from.textContent = t(PORT_FROM.hand);
				from.title = "";
			}
		);
		row.appendChild(input);
		return (input);
	};

	part.insertBefore(el("p", "muted", t(22)), grid);
	more.appendChild(el("option", null, t(44)));
	item.ports.forEach(
		function(one)
		{
			if (one.count > 0)
			{
				add(one);
				return ;
			}

			const	option = more.appendChild(el("option", null, local(PORT_KINDS.find(function(pair) { return (pair[0] === one.connector); })[1])));

			option.value = one.connector;
		}
	);
	more.addEventListener(
		"change",
		function()
		{
			const	one = item.ports.find(function(port) { return (port.connector === more.value); });

			if (!one)
				return ;

			one.count = 1;
			one.from = "hand";
			more.options[more.selectedIndex].remove();
			more.selectedIndex = 0;
			more.hidden = more.options.length < 2;
			add(one).focus();
		}
	);
	more.hidden = more.options.length < 2;

	/* A WRONG NUMBER: WHAT EACH SOURCE SAID, TO SEND ALONG */
	if (item.sockets_seen)
	{
		const	line = part.appendChild(el("div", "scope_seen"));

		line.appendChild(el("p", "muted", t(43)));
		line.appendChild(button("button quiet", t(41), function() { copy_text((item.fields.brand || "") + " " + (item.fields.model || "") + "\n" + item.sockets_seen); }));
	}

	return (part);
}

/* TO THE CLIPBOARD. THIS PAGE HAS NO ADDRESS, SO navigator.clipboard IS NOT THERE */
function
	copy_text(text)
{
	const	box = document.body.appendChild(el("textarea", "scope_copy"));

	box.value = text;
	box.select();
	document.execCommand("copy");
	box.remove();
	toast(t(42), "good");
}

/* ****************************** THE LIST ****************************** */

/* WHAT ONE LINE SAYS UNDER THE NAME */
function
	item_summary(item)
{
	const	fields = item.fields || {};
	const	parts = [local(type_of(item.type).meta.name)];
	var		what = [fields.brand, fields.model].filter(Boolean).join(" ");

	/* "HP LaserJet", NOT "HP HP LaserJet": MANY MODELS START WITH THEIR MAKER */
	if (fields.brand && fields.model && fields.model.toLowerCase().indexOf(fields.brand.toLowerCase()) === 0)
		what = fields.model;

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

			/* THE SYSTEM, AND THE HOSTNAME, WHOSE LENGTH GOES BY IT */
			if (os_is_field(field) || host_is_field(field))
			{
				const	place = el("div", "scope_system");

				place.draw = function()
				{
					const	value = item.fields[field.key] || "";

					place.innerHTML = "";

					if (os_is_field(field))
						place.appendChild(os_field(value, function(text) { item.fields[field.key] = text; systems_draw(); }));
					else
						place.appendChild(host_field(item, value, function(text) { item.fields[field.key] = text; }));
				};
				place.draw();
				grid.appendChild(el("label", "muted scope_top", local(field.label) || field.key));
				grid.appendChild(place);
				return ;
			}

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

	if (item.ports)
	{
		body.appendChild(el("div", "card_sub", t(21)));
		body.appendChild(ports_part(item));
	}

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
	const	now = new Date().toISOString();
	const	objects = [];
	const	files = {};

	function
		add(one, parent_id)
	{
		const	id = new_id();
		const	ports = ports_write(one);

		(one.files || []).forEach(function(file) { files[file.id] = {name: file.name, size: file.size}; });
		objects.push({
			id: id,
			type: one.type,
			name: one.name || "",
			parent: parent_id,
			fields: one.fields || {},
			icon: one.icon || undefined,
			note: one.note || "",
			ports: ports.ports.length ? ports.ports : undefined,
			ports_off: ports.off.length ? ports.off : undefined,
			files: (one.files || []).map(function(file) { return (file.id); }),
			history: [{at: now, text: "Found by Scope on " + computer}]
		});
		(one.children || []).forEach(function(child) { add(child, id); });
		return (id);
	}

	const	root = add(item, null);

	return ({format: "quantum-plan-object", version: 1, root: root, objects: objects, files: files, types: {}, systems: os_own_of(objects)});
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

/*
** THE PARTS OF A SCAN, IN THE ORDER SCAN.H DOES THEM (STEPS_BEGIN). share: HOW
** MUCH OF THE WHOLE TIME ONE USUALLY TAKES. A STEP THAT KNOWS HOW MANY IT HAS
** (THE PROGRAMS) FILLS ITS SHARE BIT BY BIT, THE OTHERS WHEN THEY ARE DONE.
*/
const	STEPS = [
	{id: "monitors", text: 30, share: 2}, {id: "pc", text: 31, share: 5}, {id: "ports", text: 32, share: 5}, {id: "parts", text: 33, share: 4}, {id: "disks", text: 34, share: 6},
	{id: "graphics", text: 35, share: 1}, {id: "network", text: 36, share: 2}, {id: "programs", text: 37, share: 5}, {id: "inputs", text: 38, share: 2}, {id: "printers", text: 39, share: 2}
];

/* THE LIST OF STEPS AND THE BAR OVER IT, WHERE THE FOUND THINGS WILL STAND */
function
	steps_draw()
{
	const	box = el("div", "scope_steps");
	const	bar = box.appendChild(el("div", "scope_bar"));

	bar.appendChild(el("i"));
	STEPS.forEach(
		function(step)
		{
			const	row = box.appendChild(el("div", "scope_step"));

			row.dataset.step = step.id;
			row.appendChild(el("i"));
			row.appendChild(el("b", null, t(step.text)));
			row.appendChild(el("small"));
		}
	);
	list_box.innerHTML = "";
	list_box.appendChild(box);
}

/* WHAT THE SCAN SAYS IT IS DOING: {step, what, at, of} */
function
	step_show(now)
{
	const	place = STEPS.findIndex(function(step) { return (step.id === now.step); });
	const	bar = list_box.querySelector(".scope_bar > i");
	const	all = STEPS.reduce(function(sum, step) { return (sum + step.share); }, 0);
	var		done = 0;

	if (!bar || place < 0)
		return ;

	STEPS.forEach(
		function(step, index)
		{
			const	row = list_box.querySelector(".scope_step[data-step=\"" + step.id + "\"]");

			row.classList.toggle("done", index < place);
			row.classList.toggle("now", index === place);

			if (index < place)
				done += step.share;
		}
	);

	const	text = list_box.querySelector(".scope_step.now small");

	if (now.of)
		done += STEPS[place].share * Math.min(1, now.at / now.of);

	if (now.what)
		text.textContent = now.what + (now.of ? " (" + now.at + " / " + now.of + ")" : "");

	bar.style.width = (done / all * 100).toFixed(1) + "%";
	count_box.textContent = t(4) + " " + Math.round(done / all * 100) + "%";
}

async function
	scan()
{
	const	buttons = [document.getElementById("scan_again"), document.getElementById("export")];

	found = [];
	steps_draw();
	count_box.textContent = t(4);
	buttons.forEach(function(one) { one.disabled = true; });

	const	answer = await call("scope.scan", {});

	buttons.forEach(function(one) { one.disabled = false; });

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
	found.forEach(names_make);
	found.forEach(ports_make);
	list_draw();
}

/* A THING WITHOUT A NAME OF ITS OWN (A FLOPPY DRIVE) IS CALLED WHAT IT IS */
function
	names_make(item)
{
	item.name = item.name || local(type_of(item.type).meta.name);
	(item.children || []).forEach(names_make);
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
	if (window.webview && typeof(window.webview.on) === "function")
		window.webview.on("scope.step", step_show);

	document.getElementById("scan_again").addEventListener("click", scan);
	document.getElementById("export").addEventListener("click", save_checked);
	document.addEventListener(
		"keydown",
		function(event)
		{
			if (event.key !== "Escape")
				return ;

			if (!menu_box.hidden)
				menu_close();
			else if (!panel_layer.hidden)
				panel_close();
			else if (!modal_layer.hidden)
				modal_close();
		}
	);
	document.addEventListener("pointerdown", function(event) { if (!menu_box.hidden && !menu_box.contains(event.target)) menu_close(); }, true);

	/* A FILE DROPPED BESIDE ITS PLACE DOES NOT OPEN IN THE WINDOW */
	document.addEventListener("dragover", function(event) { event.preventDefault(); });
	document.addEventListener("drop", function(event) { event.preventDefault(); });
	scan();
}

document.addEventListener("DOMContentLoaded", main);
