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
# : License - MIT       :: Update - 2026/12/31 : #    ::::!!!1!!1!!!1!!!::     #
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
	page: {recent: [], file_preview: false}, /* ONLY THE PAGE READS IT */
	doc: null,
	path: null,
	readonly: false,
	guest: false, /* SOMEONE ELSE HAS THE LOCK: WE EDIT, THEY SAVE */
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

/* THE DAY HERE OF A TIME, AS A DATE BOX WANTS IT: "YYYY-MM-DD" */
function
	local_day(iso)
{
	const	date = new Date(iso || "");

	if (isNaN(date.getTime()))
		return ("");

	return (date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0"));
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

/* ***************************** CONNECTORS ***************************** */

/*
** EVERY KIND OF CABLE END. group: ITS FAMILY (COLOUR OF THE CABLE). plug:
** THE FACE OF THE PLUG, AS IF IT POINTED AT US, DRAWN AROUND 0,0 IN ABOUT
** 24 x 16 (B: THE BODY, DARK; P: A PIN OR A HOLE, FILLED). NO plug: A
** CABLE WITHOUT A PLUG (RADIO, VPN), DRAWN DASHED.
*/
const	PLUG_B = "class=\"plug_body\"";
const	PLUG_P = "class=\"plug_pin\"";
const	CONNECTOR_GROUPS = ["network", "video", "usb", "power", "audio", "other", "wireless", "custom"];
const	CONNECTORS = {
	rj45: {name: {en: "Ethernet (RJ45)", tr: "Ethernet (RJ45)"}, group: "network", plug:
		"<path " + PLUG_B + " d=\"M-9 -8h18v12h-4v4h-10v-4h-4z\"/>" +
		"<path " + PLUG_P + " d=\"M-6.5 -6h1v4.5h-1zM-4.8 -6h1v4.5h-1zM-3.1 -6h1v4.5h-1zM-1.4 -6h1v4.5h-1zM0.3 -6h1v4.5h-1zM2.0 -6h1v4.5h-1zM3.7 -6h1v4.5h-1zM5.4 -6h1v4.5h-1z\"/>"},
	rj11: {name: {en: "Phone (RJ11)", tr: "Telefon (RJ11)"}, group: "network", plug:
		"<path " + PLUG_B + " d=\"M-7 -7h14v10h-3v3h-8v-3h-3z\"/>" +
		"<path " + PLUG_P + " d=\"M-3.8 -5h1.2v3.5h-1.2zM-1.8 -5h1.2v3.5h-1.2zM0.2 -5h1.2v3.5h-1.2zM2.2 -5h1.2v3.5h-1.2z\"/>"},
	fiber: {name: {en: "Fiber (LC)", tr: "Fiber (LC)"}, group: "network", plug:
		"<rect " + PLUG_B + " x=\"-11\" y=\"-6\" width=\"10\" height=\"12\" rx=\"1.5\"/><rect " + PLUG_B + " x=\"1\" y=\"-6\" width=\"10\" height=\"12\" rx=\"1.5\"/>" +
		"<circle " + PLUG_P + " cx=\"-6\" cy=\"0\" r=\"2\"/><circle " + PLUG_P + " cx=\"6\" cy=\"0\" r=\"2\"/>"},
	sfp: {name: {en: "SFP module", tr: "SFP modülü"}, group: "network", plug:
		"<rect " + PLUG_B + " x=\"-10\" y=\"-6\" width=\"20\" height=\"12\" rx=\"1\"/>" +
		"<rect " + PLUG_P + " x=\"-7\" y=\"-3\" width=\"5\" height=\"6\" rx=\"1\"/><rect " + PLUG_P + " x=\"2\" y=\"-3\" width=\"5\" height=\"6\" rx=\"1\"/>"},
	hdmi: {name: {en: "HDMI", tr: "HDMI"}, group: "video", plug:
		"<path " + PLUG_B + " d=\"M-11 -5h22v5l-3 4h-16l-3-4z\"/>" +
		"<path " + PLUG_P + " d=\"M-8 -2.5h16v2.2l-1.6 2h-12.8l-1.6-2z\"/>"},
	mini_hdmi: {name: {en: "Mini / micro HDMI", tr: "Mini / mikro HDMI"}, group: "video", plug:
		"<path " + PLUG_B + " d=\"M-8 -4h16v3l-3 4h-10l-3-4z\"/>" +
		"<path " + PLUG_P + " d=\"M-5 -1.6h10v1l-1.4 1.6h-7.2l-1.4-1.6z\"/>"},
	dp: {name: {en: "DisplayPort", tr: "DisplayPort"}, group: "video", plug:
		"<path " + PLUG_B + " d=\"M-10 -5h20v10h-16l-4-4z\"/>" +
		"<path " + PLUG_P + " d=\"M-7 -2h14v3.5h-11.5l-2.5-2z\"/>"},
	mini_dp: {name: {en: "Mini DisplayPort", tr: "Mini DisplayPort"}, group: "video", plug:
		"<path " + PLUG_B + " d=\"M-7 -4h14v5l-3 3h-8l-3-3z\"/>" +
		"<rect " + PLUG_P + " x=\"-4.5\" y=\"-1.5\" width=\"9\" height=\"2\" rx=\".6\"/>"},
	vga: {name: {en: "VGA (D-sub)", tr: "VGA (D-sub)"}, group: "video", plug:
		"<circle " + PLUG_B + " cx=\"-14\" cy=\"0\" r=\"2.4\"/><circle " + PLUG_B + " cx=\"14\" cy=\"0\" r=\"2.4\"/>" +
		"<path " + PLUG_B + " d=\"M-11 -6h22l-2.5 12h-17z\"/>" +
		"<g " + PLUG_P + "><circle cx=\"-6\" cy=\"-3\" r=\".9\"/><circle cx=\"-3\" cy=\"-3\" r=\".9\"/><circle cx=\"0\" cy=\"-3\" r=\".9\"/><circle cx=\"3\" cy=\"-3\" r=\".9\"/><circle cx=\"6\" cy=\"-3\" r=\".9\"/>" +
		"<circle cx=\"-5.5\" cy=\"0\" r=\".9\"/><circle cx=\"-2.5\" cy=\"0\" r=\".9\"/><circle cx=\"0.5\" cy=\"0\" r=\".9\"/><circle cx=\"3.5\" cy=\"0\" r=\".9\"/><circle cx=\"6.5\" cy=\"0\" r=\".9\" opacity=\"0\"/>" +
		"<circle cx=\"-5\" cy=\"3\" r=\".9\"/><circle cx=\"-2\" cy=\"3\" r=\".9\"/><circle cx=\"1\" cy=\"3\" r=\".9\"/><circle cx=\"4\" cy=\"3\" r=\".9\"/></g>"},
	dvi: {name: {en: "DVI", tr: "DVI"}, group: "video", plug:
		"<circle " + PLUG_B + " cx=\"-15\" cy=\"0\" r=\"2.4\"/><circle " + PLUG_B + " cx=\"15\" cy=\"0\" r=\"2.4\"/>" +
		"<path " + PLUG_B + " d=\"M-12 -6h24v9l-3 3h-18l-3-3z\"/>" +
		"<g " + PLUG_P + "><rect x=\"-9\" y=\"-3.5\" width=\"11\" height=\"1.4\"/><rect x=\"-9\" y=\"-0.7\" width=\"11\" height=\"1.4\"/><rect x=\"-9\" y=\"2.1\" width=\"11\" height=\"1.4\"/><rect x=\"5\" y=\"-0.7\" width=\"5\" height=\"1.4\"/></g>"},
	usb_a: {name: {en: "USB-A", tr: "USB-A"}, group: "usb", plug:
		"<rect " + PLUG_B + " x=\"-10\" y=\"-5\" width=\"20\" height=\"10\" rx=\"1\"/>" +
		"<rect " + PLUG_P + " x=\"-8\" y=\"-3.5\" width=\"16\" height=\"3.5\"/>"},
	usb_b: {name: {en: "USB-B (printer)", tr: "USB-B (yazıcı)"}, group: "usb", plug:
		"<path " + PLUG_B + " d=\"M-6 -4l2-3h8l2 3v10h-12z\"/>" +
		"<path " + PLUG_P + " d=\"M-3 -2l1-1.5h4l1 1.5v5h-6z\"/>"},
	usb_c: {name: {en: "USB-C", tr: "USB-C"}, group: "usb", plug:
		"<rect " + PLUG_B + " x=\"-9\" y=\"-4\" width=\"18\" height=\"8\" rx=\"4\"/>" +
		"<rect " + PLUG_P + " x=\"-5.5\" y=\"-1\" width=\"11\" height=\"2\" rx=\"1\"/>"},
	micro_usb: {name: {en: "Micro USB", tr: "Mikro USB"}, group: "usb", plug:
		"<path " + PLUG_B + " d=\"M-8 -3.5h16l-2 7h-12z\"/>" +
		"<rect " + PLUG_P + " x=\"-5\" y=\"-1.5\" width=\"10\" height=\"1.6\"/>"},
	mini_usb: {name: {en: "Mini USB", tr: "Mini USB"}, group: "usb", plug:
		"<path " + PLUG_B + " d=\"M-8 -4h16v3l-2 2v3h-12v-3l-2-2z\"/>" +
		"<rect " + PLUG_P + " x=\"-5\" y=\"-1.5\" width=\"10\" height=\"1.8\"/>"},
	lightning: {name: {en: "Lightning", tr: "Lightning"}, group: "usb", plug:
		"<rect " + PLUG_B + " x=\"-9\" y=\"-3\" width=\"18\" height=\"6\" rx=\"3\"/>" +
		"<g " + PLUG_P + "><rect x=\"-5\" y=\"-1\" width=\"1.4\" height=\"2\"/><rect x=\"-2\" y=\"-1\" width=\"1.4\" height=\"2\"/><rect x=\"1\" y=\"-1\" width=\"1.4\" height=\"2\"/><rect x=\"4\" y=\"-1\" width=\"1.4\" height=\"2\"/></g>"},
	receiver: {name: {en: "Wireless receiver (USB)", tr: "Kablosuz alıcı (USB)"}, group: "wireless", plug:
		"<rect " + PLUG_B + " x=\"-10\" y=\"-5\" width=\"20\" height=\"10\" rx=\"1\"/>" +
		"<rect " + PLUG_P + " x=\"-8\" y=\"-3.5\" width=\"16\" height=\"3.5\"/>" +
		"<path class=\"plug_wave\" d=\"M-4 -9a6 6 0 0 1 8 0M-2 -7a3 3 0 0 1 4 0\"/>"},
	schuko: {name: {en: "Power plug (Schuko)", tr: "Priz fişi (Schuko)"}, group: "power", plug:
		"<circle " + PLUG_B + " cx=\"0\" cy=\"0\" r=\"8\"/>" +
		"<circle " + PLUG_P + " cx=\"-3.5\" cy=\"0\" r=\"1.5\"/><circle " + PLUG_P + " cx=\"3.5\" cy=\"0\" r=\"1.5\"/>" +
		"<path " + PLUG_P + " d=\"M-1.5 -8h3v2h-3zM-1.5 8h3v-2h-3z\"/>"},
	c13: {name: {en: "Power (IEC C13 / C14)", tr: "Güç (IEC C13 / C14)"}, group: "power", plug:
		"<path " + PLUG_B + " d=\"M-9 -6h18v7l-4 5h-10l-4-5z\"/>" +
		"<g " + PLUG_P + "><rect x=\"-5.5\" y=\"-2.5\" width=\"1.6\" height=\"4\"/><rect x=\"3.9\" y=\"-2.5\" width=\"1.6\" height=\"4\"/><rect x=\"-0.8\" y=\"1\" width=\"1.6\" height=\"3.5\"/></g>"},
	c5: {name: {en: "Power (cloverleaf C5)", tr: "Güç (yonca C5)"}, group: "power", plug:
		"<path " + PLUG_B + " d=\"M-2.6 -5.2a4 4 0 0 1 5.2 0a4 4 0 0 1 3.6 6.8a4 4 0 0 1 -6.2 3.6a4 4 0 0 1 -6.2 -3.6a4 4 0 0 1 3.6 -6.8z\"/>" +
		"<g " + PLUG_P + "><circle cx=\"0\" cy=\"-3.5\" r=\"1.2\"/><circle cx=\"-3.5\" cy=\"1.5\" r=\"1.2\"/><circle cx=\"3.5\" cy=\"1.5\" r=\"1.2\"/></g>"},
	c7: {name: {en: "Power (figure 8, C7)", tr: "Güç (8 şekli, C7)"}, group: "power", plug:
		"<path " + PLUG_B + " d=\"M-4 -5h8a5 5 0 0 1 0 10h-8a5 5 0 0 1 0-10z\"/>" +
		"<circle " + PLUG_P + " cx=\"-4\" cy=\"0\" r=\"1.4\"/><circle " + PLUG_P + " cx=\"4\" cy=\"0\" r=\"1.4\"/>"},
	dc: {name: {en: "DC barrel (adapter)", tr: "DC jak (adaptör)"}, group: "power", plug:
		"<circle " + PLUG_B + " cx=\"0\" cy=\"0\" r=\"6.5\"/>" +
		"<circle class=\"plug_wave\" cx=\"0\" cy=\"0\" r=\"3.2\"/><circle " + PLUG_P + " cx=\"0\" cy=\"0\" r=\"1.1\"/>"},
	jack: {name: {en: "Audio jack (3.5 mm)", tr: "Ses jakı (3.5 mm)"}, group: "audio", plug:
		"<circle " + PLUG_B + " cx=\"0\" cy=\"0\" r=\"6\"/>" +
		"<circle " + PLUG_P + " cx=\"0\" cy=\"0\" r=\"2.2\"/>"},
	xlr: {name: {en: "XLR", tr: "XLR"}, group: "audio", plug:
		"<circle " + PLUG_B + " cx=\"0\" cy=\"0\" r=\"8\"/>" +
		"<g " + PLUG_P + "><circle cx=\"-3.5\" cy=\"-2\" r=\"1.3\"/><circle cx=\"3.5\" cy=\"-2\" r=\"1.3\"/><circle cx=\"0\" cy=\"3.5\" r=\"1.3\"/><rect x=\"-1\" y=\"-8\" width=\"2\" height=\"2.5\"/></g>"},
	serial: {name: {en: "Serial (RS-232, DB9)", tr: "Seri (RS-232, DB9)"}, group: "other", plug:
		"<circle " + PLUG_B + " cx=\"-12\" cy=\"0\" r=\"2.2\"/><circle " + PLUG_B + " cx=\"12\" cy=\"0\" r=\"2.2\"/>" +
		"<path " + PLUG_B + " d=\"M-9 -5h18l-2.2 10h-13.6z\"/>" +
		"<g " + PLUG_P + "><circle cx=\"-5\" cy=\"-2\" r=\".9\"/><circle cx=\"-2.5\" cy=\"-2\" r=\".9\"/><circle cx=\"0\" cy=\"-2\" r=\".9\"/><circle cx=\"2.5\" cy=\"-2\" r=\".9\"/><circle cx=\"5\" cy=\"-2\" r=\".9\"/>" +
		"<circle cx=\"-3.7\" cy=\"1.8\" r=\".9\"/><circle cx=\"-1.2\" cy=\"1.8\" r=\".9\"/><circle cx=\"1.2\" cy=\"1.8\" r=\".9\"/><circle cx=\"3.7\" cy=\"1.8\" r=\".9\"/></g>"},
	rs485: {name: {en: "RS-485 (screw terminal)", tr: "RS-485 (vidalı klemens)"}, group: "other", plug:
		"<rect " + PLUG_B + " x=\"-11\" y=\"-6\" width=\"22\" height=\"12\" rx=\"1.5\"/>" +
		"<g " + PLUG_P + "><circle cx=\"-6.5\" cy=\"0\" r=\"2.4\"/><circle cx=\"0\" cy=\"0\" r=\"2.4\"/><circle cx=\"6.5\" cy=\"0\" r=\"2.4\"/></g>" +
		"<path " + PLUG_B + " d=\"M-8 0h3M-1.5 0h3M5 0h3\"/>"},
	sata: {name: {en: "SATA", tr: "SATA"}, group: "other", plug:
		"<path " + PLUG_B + " d=\"M-10 -3h20v6h-17l-3-2z\"/>" +
		"<rect " + PLUG_P + " x=\"-7\" y=\"-1\" width=\"14\" height=\"2\"/>"},
	wifi: {name: {en: "Wi-Fi", tr: "Wi-Fi"}, group: "wireless"},
	bluetooth: {name: {en: "Bluetooth", tr: "Bluetooth"}, group: "wireless", sign: "<path class=\"plug_wave\" d=\"M-7 -5a7 7 0 0 0 0 10M7 -5a7 7 0 0 1 0 10M-3.5 -2.5a3.5 3.5 0 0 0 0 5M3.5 -2.5a3.5 3.5 0 0 1 0 5\"/><circle class=\"plug_pin\" cx=\"0\" cy=\"0\" r=\"1.6\"/>"},
	vpn: {name: {en: "VPN / tunnel", tr: "VPN / tünel"}, group: "wireless", sign: "<path class=\"plug_wave\" d=\"M-3.5 -1v-3a3.5 3.5 0 0 1 7 0v3\"/><rect class=\"plug_body\" x=\"-5.5\" y=\"-1\" width=\"11\" height=\"8\" rx=\"1.5\"/><circle class=\"plug_pin\" cx=\"0\" cy=\"3\" r=\"1.3\"/>"}
};

/* WHAT AN OLD PROJECT CALLED ITS CABLES */
const	CONNECTOR_OLD = {ethernet: "rj45", power: "schuko", phone: "rj11"};
const	CONNECTORS_BUILTIN = Object.keys(CONNECTORS);

/*
** CABLES MADE IN THE PROJECT (doc.connectors): {id, name, color, line,
** plug: {inner, view, body} OR null}. THEY ARE IN CONNECTORS (FAMILY
** "custom") WHILE THE PROJECT IS OPEN, SO EVERY LIST AND PORT HAS THEM.
** line: "solid", "dashed" OR "dotted".
*/
function
	connectors_load()
{
	Object.keys(CONNECTORS).forEach(
		function(id)
		{
			if (CONNECTORS_BUILTIN.indexOf(id) < 0)
				delete CONNECTORS[id];
		}
	);

	if (!app.doc || !app.doc.connectors)
		return ;

	Object.keys(app.doc.connectors).forEach(
		function(id)
		{
			const	def = app.doc.connectors[id];

			if (!def || CONNECTORS_BUILTIN.indexOf(id) >= 0)
				return ;

			CONNECTORS[id] = {
				name: def.name,
				group: "custom",
				custom: true,
				color: def.color || "#A0A4AE",
				line: def.line || "solid",
				plug: plug_markup(def.plug) || undefined
			};
		}
	);
}

/* A MADE CABLE'S PLUG FACE: ITS PICTURE FITTED IN THE PLUG'S BOX, A BODY BEHIND IT IF ASKED */
function
	plug_markup(plug)
{
	if (!plug || !plug.inner)
		return ("");

	return (
		(plug.body ? "<rect " + PLUG_B + " x=\"-12\" y=\"-9\" width=\"24\" height=\"18\" rx=\"3\"/>" : "") +
		"<svg x=\"-12\" y=\"-9\" width=\"24\" height=\"18\" overflow=\"visible\" viewBox=\"" + escape_html(plug.view || "-12 -9 24 18") + "\">" + plug.inner + "</svg>"
	);
}

/* THE STYLE A CABLE OF A MADE KIND CARRIES: ITS COLOUR (EMPTY FOR A BUILT-IN ONE) */
function
	connector_style(id)
{
	const	one = CONNECTORS[connector_id(id)];

	return (one.custom ? "color: " + one.color + "; --cable: " + one.color : "");
}

/* THE PHOTOS OF A KIND OF CABLE (ANY KIND: HOW AN RJ45 OR YOUR OWN ONE LOOKS) */
function
	cable_photos(id)
{
	return ((app.doc && app.doc.cable_photos && app.doc.cable_photos[connector_id(id)]) || []);
}

/*
** WHAT A PLUG FITS BESIDES A PORT OF ITS OWN KIND: A WIRELESS RECEIVER IS
** A USB STICK (IT GOES INTO A USB-A PORT).
*/
const	CONNECTOR_FITS = {receiver: ["usb_a"]};

/* 1 = A PLUG OF THIS KIND GOES INTO A PORT OF THAT KIND */
function
	connector_fits(plug, port)
{
	plug = connector_id(plug);
	port = connector_id(port);
	return (plug === port || (CONNECTOR_FITS[plug] || []).indexOf(port) >= 0);
}

/* THE CONNECTOR OF A NAME, OLD NAMES TOO (AN UNKNOWN ONE IS ETHERNET) */
function
	connector_id(name)
{
	if (CONNECTORS[name])
		return (name);

	if (CONNECTOR_OLD[name])
		return (CONNECTOR_OLD[name]);

	return ("rj45");
}

function
	connector_of(name)
{
	return (CONNECTORS[connector_id(name)]);
}

/* THE SIGN OF A CABLE WITHOUT A PLUG (WI-FI WAVES, A LOCK FOR VPN ...) */
function
	connector_sign(id)
{
	const	one = CONNECTORS[connector_id(id)];

	if (one.sign)
		return (one.sign);

	return ("<path class=\"plug_wave\" d=\"M-8 -1a11 11 0 0 1 16 0M-5 2.5a6.5 6.5 0 0 1 10 0\"/><circle class=\"plug_pin\" cx=\"0\" cy=\"6\" r=\"1.6\"/>");
}

/* A CONNECTOR'S PLUG AS A SMALL <svg> (FOR LISTS AND BUTTONS) */
function
	connector_icon(name)
{
	const	id = connector_id(name);
	const	one = CONNECTORS[id];

	const	style = connector_style(id) ? " style=\"" + connector_style(id) + "\"" : "";

	if (!one.plug)
		return ("<svg viewBox=\"-12 -12 24 24\" class=\"plug group_" + one.group + "\"" + style + ">" + connector_sign(id) + "</svg>");

	return ("<svg viewBox=\"-17 -12 34 24\" class=\"plug group_" + one.group + "\"" + style + ">" + one.plug + "</svg>");
}

/* ******************************** PORTS ******************************* */

/*
** A TYPE LISTS ITS PORTS: [{id, connector, dir, count, label}], dir IS "in",
** "out" OR "both". AN OBJECT MAY ADD ITS OWN (object.ports, THE SAME WAY; after:
** HOW MANY OF THE KIND COME BEFORE THEM, SO USB-A 7 FOLLOWS THE TYPE'S SIX).
** EACH ONE COUNTED APART HAS A KEY: "hdmi:1", "hdmi:2" ... A CABLE END
** REMEMBERS THE KEY IT IS PLUGGED INTO (link.from_port, link.to_port).
*/
function
	ports_of(object)
{
	const	out = [];

	if (!object)
		return (out);

	const	own = Array.isArray(object.ports) ? object.ports : [];
	const	type_ports = Array.isArray(type_of(object.type).meta.ports) ? type_of(object.type).meta.ports : [];
	const	type_off = type_of(object.type).meta.ports_off;

	const	defs = type_ports.slice();

	/* MORE OF A KIND THE TYPE HAS STAND NEXT TO THOSE, ANY OTHER AT THE END */
	own.forEach(
		function(def)
		{
			const	last = def && def.after ? defs.map(function(one) { return (one.connector); }).lastIndexOf(def.connector) : -1;

			defs.splice(last < 0 ? defs.length : last + 1, 0, def);
		}
	);

	defs.forEach(
		function(def)
		{
			const	count = Math.max(1, Math.min(64, Number(def.count) || 1));

			if (!def || !def.id)
				return ;

			for (var n = 1; n <= count; n++)
			{
				/* A PORT THIS ONE DOES NOT HAVE (A MONITOR WITH ONLY VGA): TAKEN AWAY ON IT, NOT ON ITS TYPE */
				if (Array.isArray(object.ports_off) && object.ports_off.indexOf(def.id + ":" + n) >= 0)
					continue ;

				if (Array.isArray(type_off) && type_off.indexOf(def.id + ":" + n) >= 0)
					continue ;

				out.push({key: def.id + ":" + n, def: def, n: n + (Number(def.after) || 0), count: count + (Number(def.after) || 0), connector: connector_id(def.connector), dir: def.dir || "both", own: own.indexOf(def) >= 0});
			}
		}
	);
	return (out);
}

/*
** THE PORTS SOMEBODY TOOK AWAY FROM AN OBJECT, OF ALL THAT ARE LEFT OUT ON IT.
** THE OTHERS IT NEVER HAD (object.ports_none): SCOPE FOUND THAT THIS PC HAS NO
** DISPLAYPORT, ITS TYPE HAS ONE. NOBODY MISSES THOSE.
*/
function
	ports_gone(object)
{
	const	none = Array.isArray(object.ports_none) ? object.ports_none : [];

	return ((Array.isArray(object.ports_off) ? object.ports_off : []).filter(function(key) { return (none.indexOf(key) < 0); }));
}

/*
** TAKES A PORT AWAY FROM AN OBJECT: AN OWN PORT OF ONE GOES; ANY OTHER IS
** LEFT OUT ON THIS OBJECT (object.ports_off). A CABLE IN IT IS UNPLUGGED.
*/
function
	port_remove(object, port)
{
	const	variant = variant_linked(object);
	const	user = port_user(object.id, port.key, null);

	if (variant)
	{
		const	meta = JSON.parse(JSON.stringify(variant.meta));

		variant_objects(variant.meta.id).forEach(
			function(one)
			{
				const	used = port_user(one.id, port.key, null);

				if (used)
					used.link[used.end + "_port"] = null;
			}
		);
		meta.ports_off = Array.isArray(meta.ports_off) ? meta.ports_off : [];
		meta.ports_off.push(port.key);
		variant_meta_save(variant, meta);
		return ;
	}

	if (user)
		user.link[user.end + "_port"] = null;

	if (port.own && port.count === 1)
	{
		object.ports = object.ports.filter(function(def) { return (def !== port.def); });
		return ;
	}

	object.ports_off = Array.isArray(object.ports_off) ? object.ports_off : [];
	object.ports_off.push(port.key);
}

/* A PORT'S NAME: ITS LABEL OR ITS CONNECTOR, ITS NUMBER WHEN THERE ARE MORE */
function
	port_text(port)
{
	var		name = port.def.label ? local(port.def.label) : local(CONNECTORS[port.connector].name);

	if (port.count > 1)
		name += " " + port.n;

	return (name);
}

/* THE PORT OF A KEY ON AN OBJECT, OR null */
function
	port_find(object, key)
{
	return (ports_of(object).find(function(port) { return (port.key === key); }) || null);
}

/* THE CONNECTOR AT ONE END OF A CABLE ("from" OR "to"; AN ADAPTER CABLE DIFFERS) */
function
	link_connector(link, end)
{
	if (end === "to" && link.kind_b)
		return (connector_id(link.kind_b));

	return (connector_id(link.kind));
}

/* THE CABLE PLUGGED INTO A PORT OF AN OBJECT, ON ANY MAP (BUT except), OR null */
function
	port_user(object_id, key, except)
{
	var		found = null;

	app.doc.maps.forEach(
		function(map)
		{
			map.links.forEach(
				function(link)
				{
					if (found || link === except)
						return ;

					["from", "to"].forEach(
						function(end)
						{
							const	item = map.items.find(function(one) { return (one.id === link[end]); });

							if (item && item.object === object_id && link[end + "_port"] === key)
								found = {link: link, map: map, end: end};
						}
					);
				}
			);
		}
	);
	return (found);
}

/*
** A FREE PORT FOR A CABLE END: THE SAME CONNECTOR, THE WAY IT WANTS FIRST
** ("out" FOR THE START, "in" FOR THE END), ELSE ANY FREE ONE OF IT. OR null.
*/
function
	port_pick(object, connector, want, except)
{
	const	free = ports_of(object).filter(
		function(port)
		{
			return (connector_fits(connector, port.connector) && !port_user(object.id, port.key, except));
		}
	);
	const	best = free.find(function(port) { return (port.dir === want || port.dir === "both"); });

	return (best || free[0] || null);
}

/* PLUGS A CABLE'S EMPTY ENDS INTO FREE PORTS OF THE OBJECTS THEY TOUCH */
function
	link_ports_auto(link)
{
	if (!CONNECTORS[link_connector(link, "from")].plug && !CONNECTORS[link_connector(link, "to")].plug)
		return ;

	[["from", "out"], ["to", "in"]].forEach(
		function(pair)
		{
			const	end = pair[0];
			const	item = link[end] ? item_of(link[end]) : null;
			const	object = item ? object_of(item.object) : null;

			if (!object || link[end + "_port"])
				return ;

			var		port = port_pick(object, link_connector(link, end), pair[1], link);

			/* NO PORT FOR ITS PLUG: THAT END BECOMES ONE OF THE SAME FAMILY IT HAS (A PRINTER'S USB-B) */
			if (!port && link_end_adapt(link, end, object, pair[1]))
				port = port_pick(object, link_connector(link, end), pair[1], link);

			if (port)
				link[end + "_port"] = port.key;
		}
	);
}

/*
** A CABLE END ON AN OBJECT WITHOUT A FREE PORT FOR ITS PLUG, BUT WITH A FREE
** ONE OF THE SAME FAMILY: IT BECOMES THAT PLUG, AS A REAL CABLE IS (USB-A TO
** A PRINTER'S USB-B, A SCHUKO PLUG TO A PC'S C13, RJ45 TO A PHONE'S RJ11).
** ONLY AN END STILL "THE SAME PLUG": ONE PICKED BY HAND STAYS. 1: IT CHANGED.
*/
function
	link_end_adapt(link, end, object, want)
{
	const	plug = CONNECTORS[link_connector(link, end)];
	const	others = ports_of(object).filter(
		function(port)
		{
			const	one = CONNECTORS[port.connector];

			return (one && one.plug && one.group === plug.group && !port_user(object.id, port.key, link));
		}
	);
	const	best = others.find(function(port) { return (port.dir === want || port.dir === "both"); }) || others[0];

	if (!plug.plug || link.kind_b || !best)
		return (0);

	if (end === "to")
		link.kind_b = best.connector;
	else
	{
		link.kind_b = link.kind;
		link.kind = best.connector;
	}

	return (1);
}

/* *********************** ONE MODEL: A VARIANT ************************ */

/*
** A DEVICE MADE AS A VARIANT ("ADD AS VARIANT" ON IT): A PROJECT TYPE WITH
** meta.model = {brand, model}, ITS OWN PHOTOS AND FILES (meta.photos,
** meta.files) AND PORTS. AN OBJECT OF THAT TYPE IS LINKED TO IT: IT SHOWS
** THE VARIANT'S PHOTOS, FILES AND PORTS, AND WHAT IS ADDED OR TAKEN AWAY
** ON IT IS DONE ON THE VARIANT (SO ON ALL OF THEM). ANOTHER OBJECT OF THE
** SAME KIND WITH THE SAME BRAND AND MODEL LINKS ITSELF (variant_auto).
** UNLINKING GIVES IT A COPY OF ALL THAT AND IT IS ON ITS OWN AGAIN
** (object.variant_off: NOT LINKED TO THAT ONE BY ITSELF AGAIN).
** COMPUTERS ARE NEVER LINKED: TWO OF ONE MODEL ARE STILL NOT THE SAME.
*/
const	VARIANT_SKIP = ["computers", "servers", "people"];

/* "dell|p2419h": WHAT TWO OF ONE MODEL HAVE THE SAME. "" = NO MODEL */
function
	model_key(brand, model)
{
	if (!String(model || "").trim())
		return ("");

	return ([brand, model].map(function(part) { return (String(part || "").toLowerCase().replace(/\s+/g, " ").trim()); }).join("|"));
}

/* THE TYPE A VARIANT IS OF (OR THE TYPE ITSELF) */
function
	type_root(id)
{
	const	type = type_of(id);

	if (type.meta.variant_of && app.types[type.meta.variant_of])
		return (type.meta.variant_of);

	return (id);
}

/* THE VARIANT AN OBJECT IS LINKED TO, OR null */
function
	variant_linked(object)
{
	const	type = object ? type_of(object.type) : null;

	if (type && type.meta.model)
		return (type);

	return (null);
}

/* MAY IT BE MADE A VARIANT OR LINKED (NOT A COMPUTER, A PERSON OR A GROUP) */
function
	variant_can(object)
{
	const	type = object ? type_of(object.type) : null;

	return (!!type && !type.meta.group && VARIANT_SKIP.indexOf(type.meta.category) < 0);
}

/* THE OBJECTS LINKED TO A VARIANT */
function
	variant_objects(id)
{
	return (
		Object.keys(app.doc.objects)
			.map(function(key) { return (app.doc.objects[key]); })
			.filter(function(object) { return (object.type === id); })
	);
}

/* THE VARIANT AN UNLINKED OBJECT BELONGS TO BY ITS BRAND AND MODEL, OR null */
function
	variant_match(object)
{
	if (!variant_can(object) || variant_linked(object))
		return (null);

	const	key = model_key(object.fields.brand, object.fields.model);
	const	root = type_root(object.type);

	if (!key)
		return (null);

	return (
		app.type_list.find(
			function(type)
			{
				return (
					!!type.meta.model &&
					type.meta.variant_of === root &&
					model_key(type.meta.model.brand, type.meta.model.model) === key
				);
			}
		) || null
	);
}

/* A VARIANT'S CHANGED META INTO THE PROJECT (types_load AFTERWARDS) */
function
	variant_meta_save(type, meta)
{
	app.doc.types[meta.id] = type_text(meta, {view: type.view, inner: type.inner});
	types_load();
}

/* CABLE ENDS IN PORTS THE OBJECT DOES NOT HAVE NOW: PLUGGED INTO FREE ONES THAT FIT */
function
	variant_ports_fix(object)
{
	const	keys = ports_of(object).map(function(port) { return (port.key); });

	app.doc.maps.forEach(
		function(map)
		{
			const	mine = map.items.filter(function(item) { return (item.object === object.id); }).map(function(item) { return (item.id); });

			map.links.forEach(
				function(link)
				{
					var		loose = false;

					["from", "to"].forEach(
						function(end)
						{
							if (mine.indexOf(link[end]) >= 0 && link[end + "_port"] && keys.indexOf(link[end + "_port"]) < 0)
							{
								link[end + "_port"] = null;
								loose = true;
							}
						}
					);

					if (loose)
						link_ports_auto(link);
				}
			);
		}
	);
}

/*
** WHAT ONE OF A MODEL HAS THAT ANOTHER DOES NOT: NEVER SHARED BY A VARIANT
** (ITS NUMBER, ADDRESS, PERSON, PLACE, DATES ...).
*/
const	FIELDS_OWN = [
	"serial", "ip", "ip_mode", "hostname", "mac", "number", "extension",
	"wan_ip", "user", "location", "purchase_date", "warranty_until", "login",
	"web_url", "base", "line", "os", "firmware", "via", "wifi_profile",
	"service_no", "ppp_user", "vlan", "admin_user"
];
const	FIELD_TYPES_OWN = ["date", "person", "object", "secret", "ip", "mac", "textarea"];

/* MAY A FIELD BE THE SAME ON EVERY ONE OF A MODEL */
function
	field_sharable(field)
{
	return (FIELDS_OWN.indexOf(field.key) < 0 && FIELD_TYPES_OWN.indexOf(field.type) < 0);
}

/* THE FIELDS EVERY OBJECT LINKED TO A VARIANT HAS THE SAME (BRAND AND MODEL AT LEAST) */
function
	variant_shared(variant)
{
	if (!variant || !variant.meta.model)
		return ([]);

	return (Array.isArray(variant.meta.shared) ? variant.meta.shared : ["brand", "model"]);
}

/* A VARIANT'S SHARED VALUES INTO ONE OF ITS OBJECTS */
function
	variant_fields_push(variant, object)
{
	const	shared = variant_shared(variant);

	variant.meta.fields.forEach(
		function(field)
		{
			if (shared.indexOf(field.key) < 0)
				return ;

			if (typeof(field.default) === "undefined" || field.default === "")
				delete object.fields[field.key];
			else
				object.fields[field.key] = field.default;
		}
	);
}

/*
** A SHARED FIELD CHANGED ON ONE OBJECT: THE VARIANT CHANGES (ITS BRAND AND
** MODEL TOO), AND SO DOES EVERY OBJECT LINKED TO IT.
*/
function
	variant_field_set(variant, key, value)
{
	const	meta = JSON.parse(JSON.stringify(variant.meta));
	const	id = meta.id;

	meta.fields.forEach(
		function(field)
		{
			if (field.key === key)
				field.default = value === "" ? undefined : value;
		}
	);

	if (key === "brand" || key === "model")
		meta.model[key] = value;

	variant_meta_save(variant, meta);
	variant_objects(id).forEach(function(one) { variant_fields_push(app.types[id], one); });
}

/* LINKS AN OBJECT TO A VARIANT: ITS OWN PORTS GO, ITS OWN COPIES OF THE VARIANT'S FILES TOO */
function
	variant_link(object, variant)
{
	const	shared = (variant.meta.photos || []).concat(variant.meta.files || []);

	object.type = variant.meta.id;
	object.photos = (object.photos || []).filter(function(id) { return (shared.indexOf(id) < 0); });
	object.files = (object.files || []).filter(function(id) { return (shared.indexOf(id) < 0); });
	delete object.ports;
	delete object.ports_off;
	delete object.ports_none;
	delete object.variant_off;
	variant_fields_push(variant, object);
	variant_ports_fix(object);
	object_note_history(object, "variant:" + local(variant.meta.name));
}

/*
** UNLINKS AN OBJECT: BACK TO THE TYPE IT WAS MADE FROM, WITH ITS OWN COPY OF
** THE VARIANT'S PHOTOS, FILES AND PORTS (THE SAME PORT KEYS, SO ITS CABLES
** STAY WHERE THEY ARE). copy: A COPY FOR EXPORTING, NOTHING ELSE CHANGES.
*/
function
	variant_unlink(object, copy)
{
	const	variant = variant_linked(object);

	if (!variant)
		return ;

	const	from = variant.meta.from_type && app.types[variant.meta.from_type] ? variant.meta.from_type : type_root(object.type);
	const	base = Array.isArray(type_of(from).meta.ports) ? type_of(from).meta.ports : [];
	const	mine = Array.isArray(variant.meta.ports) ? variant.meta.ports : [];
	const	own = [];
	const	off = (variant.meta.ports_off || []).slice();
	const	none = [];

	mine.forEach(
		function(def)
		{
			if (!base.some(function(one) { return (one.id === def.id); }))
				own.push(JSON.parse(JSON.stringify(def)));
		}
	);
	base.forEach(
		function(def)
		{
			const	same = mine.find(function(one) { return (one.id === def.id); });
			const	have = same ? Math.max(1, Number(same.count) || 1) : 0;

			for (var n = have + 1; n <= Math.max(1, Number(def.count) || 1); n++)
				none.push(def.id + ":" + n);
		}
	);
	object.type = from;
	object.photos = unique_list((variant.meta.photos || []).filter(function(id) { return ((object.photos_off || []).indexOf(id) < 0); }).concat(object.photos || []));
	delete object.photos_off;
	object.files = unique_list((variant.meta.files || []).concat(object.files || []));
	object.ports = own;
	object.ports_off = off.concat(none);
	object.ports_none = none;

	if (!own.length)
		delete object.ports;

	if (!object.ports_off.length)
		delete object.ports_off;

	if (copy)
		return ;

	object.variant_off = variant.meta.id;
	variant_ports_fix(object);
	object_note_history(object, "unlinked:" + local(variant.meta.name));
}

function
	unique_list(list)
{
	return (list.filter(function(one, index) { return (list.indexOf(one) === index); }));
}

/* LINKS EVERY OBJECT THAT HAS A VARIANT BY ITS BRAND AND MODEL. HOW MANY */
function
	variant_auto()
{
	var		count = 0;

	if (!app.doc || !app.type_list.some(function(type) { return (!!type.meta.model); }))
		return (0);

	Object.keys(app.doc.objects).forEach(
		function(id)
		{
			const	object = app.doc.objects[id];
			const	variant = variant_match(object);

			if (!variant || object.variant_off === variant.meta.id)
				return ;

			variant_link(object, variant);
			count++;
		}
	);
	return (count);
}

/* AN OBJECT'S PHOTOS OR FILES (key): THE VARIANT'S FIRST, THEN ITS OWN */
function
	variant_list(object, key)
{
	const	variant = variant_linked(object);
	const	off = object[key + "_off"] || [];

	/* A STATIC ONE HIDDEN ON THIS OBJECT (DEL ON IT) IS NOT SHOWN HERE */
	return (unique_list((variant ? variant.meta[key] || [] : []).filter(function(id) { return (off.indexOf(id) < 0); }).concat(object[key] || [])));
}

/* ADDS A PHOTO OR FILE: TO THE VARIANT WHEN IT IS LINKED (SO TO ALL OF THEM) */
function
	variant_list_add(object, key, file_id)
{
	const	variant = variant_linked(object);

	if (!variant)
	{
		object[key] = (object[key] || []).concat([file_id]);
		return ;
	}

	const	meta = JSON.parse(JSON.stringify(variant.meta));

	meta[key] = (meta[key] || []).concat([file_id]);
	variant_meta_save(variant, meta);
}

/* TAKES A PHOTO OR FILE AWAY, FROM THE OBJECT AND FROM ITS VARIANT */
function
	variant_list_remove(object, key, file_id)
{
	const	variant = variant_linked(object);

	object[key] = (object[key] || []).filter(function(id) { return (id !== file_id); });

	if (variant && (variant.meta[key] || []).indexOf(file_id) >= 0)
	{
		const	meta = JSON.parse(JSON.stringify(variant.meta));

		meta[key] = meta[key].filter(function(id) { return (id !== file_id); });
		variant_meta_save(variant, meta);
	}
}

/*
** A LINKED OBJECT AS IF IT WERE ON ITS OWN (A COPY, FOR EXPORTING): THE
** PROJECT IT GOES TO LINKS IT AGAIN WHEN IT HAS THE SAME MODEL.
*/
function
	variant_flat(object)
{
	const	copy = JSON.parse(JSON.stringify(object));

	if (!variant_linked(object))
		return (copy);

	variant_unlink(copy, true);
	return (copy);
}

/*
** A MODEL IN A PROJECT HAS THE FIELDS ITS BUILT-IN TYPE HAD THE DAY IT WAS MADE.
** WHAT THE BUILT-IN GOT SINCE THEN COMES TO IT ONCE: "step" IN A TYPE COUNTS
** THESE TIMES, "since" ON A FIELD SAYS WHICH ONE BROUGHT IT, "was" HAS THE NAMES
** IT HAD BEFORE. A NAME THE USER GAVE STAYS, AND A FIELD TAKEN OUT AFTERWARDS
** DOES NOT COME BACK. VALUES ARE NEVER TOUCHED.
*/
const	TYPES_SEEN = {};
var		types_stepped = null;

function
	types_renew(types)
{
	const	metas = {};

	if (!types_stepped)
	{
		types_stepped = {};
		qp_builtin_types.forEach(
			function(text)
			{
				const	type = text.indexOf("\"step\"") >= 0 ? type_parse(text) : null;

				if (type)
					types_stepped[type.meta.id] = type.meta;
			}
		);
	}

	Object.keys(types).forEach(
		function(id)
		{
			if (!TYPES_SEEN[id] || TYPES_SEEN[id].text !== types[id])
				TYPES_SEEN[id] = {text: types[id], type: type_parse(types[id])};

			if (TYPES_SEEN[id].type)
				metas[id] = TYPES_SEEN[id].type.meta;
		}
	);
	Object.keys(metas).forEach(
		function(id)
		{
			const	step = Number(metas[id].step) || 0;
			var		root = id;
			var		count;

			/* A VARIANT OF A VARIANT OF THE BUILT-IN */
			for (count = 0; count < 8 && !types_stepped[root] && metas[root] && metas[root].variant_of; count++)
				root = metas[root].variant_of;

			const	built = types_stepped[root];

			if (!built || step >= built.step)
				return ;

			const	type = TYPES_SEEN[id].type;
			const	meta = JSON.parse(JSON.stringify(type.meta));

			built.fields.forEach(function(field, at) { type_field_renew(meta, built, field, at, step); });

			/* WHAT CAN GO INSIDE IT SINCE THEN */
			Object.keys(built.children_since || {}).forEach(
				function(child)
				{
					if (built.children_since[child] > step && Array.isArray(meta.children) && meta.children.indexOf(child) < 0)
						meta.children.push(child);
				}
			);
			meta.step = built.step;
			types[id] = type_text(meta, {view: type.view, inner: type.inner});
		}
	);
}

/* ONE FIELD OF THE BUILT-IN TYPE INTO A COPY OF IT: ITS NEW NAME, OR ALL OF IT IF IT IS NEW */
function
	type_field_renew(meta, built, field, at, step)
{
	const	mine = meta.fields.find(function(one) { return (one.key === field.key); });
	const	name = local(field.label).toLowerCase();
	var		place = meta.fields.length;
	var		before;

	if (mine)
	{
		if ((field.was || []).indexOf(mine.label && mine.label.en) < 0)
			return ;

		mine.label = JSON.parse(JSON.stringify(field.label));

		if (field.hint)
			mine.hint = JSON.parse(JSON.stringify(field.hint));

		return ;
	}

	/* THE USER MAY HAVE MADE THE SAME ONE BY HAND */
	if (!(field.since > step) || meta.fields.some(function(one) { return (local(one.label).toLowerCase() === name); }))
		return ;

	/* AFTER THE ONE IT COMES AFTER IN THE BUILT-IN */
	for (before = at - 1; before >= 0; before--)
	{
		const	found = meta.fields.findIndex(function(one) { return (one.key === built.fields[before].key); });

		if (found >= 0)
		{
			place = found + 1;
			break ;
		}
	}

	meta.fields.splice(place, 0, JSON.parse(JSON.stringify(field)));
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

	/*
	** A BUILT-IN "retired": NOT OFFERED ANYWHERE ANY MORE. A PROJECT THAT HAS
	** SOME FROM BEFORE STILL DRAWS THEM.
	*/
	app.type_list = Object.keys(app.types).map(function(id) { return (app.types[id]); }).filter(function(type) { return (!type_retired(type)); });
	connectors_load();
}

/* A TYPE IS BEHIND THE ONE IT IS A VARIANT OF, UNLESS THAT ONE IS NOT SHOWN */
function
	type_behind(type)
{
	const	base = type.meta.variant_of ? app.types[type.meta.variant_of] : null;

	return (!!base && !type_retired(base));
}

/* THE PROJECT'S OWN ONES ARE NEVER: A VARIANT MADE FROM ONE HAS A COPY OF ITS "retired" */
function
	type_retired(type)
{
	return (!!type.builtin && !!type.meta.retired);
}

/*
** DOES A SEARCH FIND A TYPE: ITS NAMES (BOTH LANGUAGES), ITS ID, ITS
** CATEGORY, THE TYPE IT IS A VARIANT OF ("monitor" FINDS "AOC 2280W") AND A
** DEVICE VARIANT'S BRAND AND MODEL. EVERY WORD SOMEWHERE.
*/
function
	type_matches(type, query)
{
	const	base = type.meta.variant_of && app.types[type.meta.variant_of] ? app.types[type.meta.variant_of].meta : null;
	const	model = type.meta.model || {};
	const	text = [
		type.meta.name.en, type.meta.name.tr, type.meta.id, category_name(type.meta.category),
		base ? base.name.en : "", base ? base.name.tr : "", base ? base.id : "",
		model.brand, model.model
	].join(" ").toLowerCase();

	return (String(query || "").toLowerCase().split(/\s+/).filter(Boolean).every(function(word) { return (text.indexOf(word) >= 0); }));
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
	const	own = object ? icon_data(object.icon) : "";

	/* ITS OWN ICON (A PROGRAM'S, FROM SCOPE): THAT, NOT ITS TYPE'S PICTURE */
	if (own)
		return ({view: "0 0 64 64", inner: "<image href=\"data:image/png;base64," + own + "\" x=\"4\" y=\"4\" width=\"56\" height=\"56\"/>", key: "icon:" + object.icon});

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

/*
** ICONS ARE KEPT ONCE IN THE PROJECT (doc.icons: {KEY: PNG BASE64}); AN
** OBJECT POINTS TO ONE (object.icon = ITS KEY). THE SAME PROGRAM ON TWENTY
** PCS IS ONE ICON. THE KEY IS MADE FROM THE PICTURE ITSELF.
*/
function
	icon_keep(png)
{
	var		hash = 0X811C9DC5;

	for (var at = 0; at < png.length; at++)
	{
		hash ^= png.charCodeAt(at);
		hash = Math.imul(hash, 0X01000193) >>> 0;
	}

	const	key = "i" + hash.toString(16) + png.length.toString(16);

	app.doc.icons = app.doc.icons || {};
	app.doc.icons[key] = png;
	return (key);
}

/* AN OBJECT'S ICON (ITS KEY) AS PNG BASE64, OR "" */
function
	icon_data(key)
{
	if (!key || !app.doc || !app.doc.icons)
		return ("");

	return (app.doc.icons[key] || "");
}

/* ICONS NO OBJECT POINTS TO ANY MORE ARE LET GO (BEFORE A SAVE) */
function
	icons_prune()
{
	const	used = {};

	if (!app.doc || !app.doc.icons)
		return ;

	Object.keys(app.doc.objects).forEach(function(id) { if (app.doc.objects[id].icon) used[app.doc.objects[id].icon] = true; });
	Object.keys(app.doc.icons).forEach(function(key) { if (!used[key]) delete app.doc.icons[key]; });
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
		counters: {},
		connectors: {},
		cable_photos: {},
		icons: {}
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
	doc.connectors = doc.connectors || {};
	doc.cable_photos = doc.cable_photos || {};
	doc.icons = doc.icons || {};
	types_renew(doc.types);

	/* AN OBJECT'S OLD "inway" ACTIONS ARE COMMANDS NOW (action_old) */
	Object.keys(doc.objects).forEach(
		function(key)
		{
			const	object = doc.objects[key];

			if (object && Array.isArray(object.actions))
				object.actions = object.actions.map(action_old);

			/* FROM SCOPE BEFORE ports_none: WHAT IS LEFT OUT ON IT, IT NEVER HAD */
			if (object && !Array.isArray(object.ports_none) && Array.isArray(object.history) && object.history.some(function(one) { return (/^Found by Scope/.test(String(one && one.text))); }))
				object.ports_none = Array.isArray(object.ports_off) ? object.ports_off.slice() : [];

			if (object)
				history_times(object.history);
		}
	);
	doc.maps.forEach(
		function(map)
		{
			map.items = Array.isArray(map.items) ? map.items : [];
			map.links = Array.isArray(map.links) ? map.links : [];

			/* OLD CABLE KINDS (ethernet, power, phone) ARE CONNECTORS NOW */
			map.links.forEach(function(link) { link.kind = connector_id(link.kind); });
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

/* INTO ANOTHER OBJECT (AN ID), OR OUT OF IT (null). ITS PLACE IN A RACK WAS THE OLD ONE'S */
function
	object_put_in(object, parent)
{
	if (object.parent !== parent)
		delete object.place;

	object.parent = parent;
}

/* ************************ THE OPERATING SYSTEM ************************ */

/*
** A DEVICE'S fields.os IS ONE LINE OF TEXT, SO THE SEARCH, THE LISTS, AN EXPORT AND AN AI READ
** IT AS IT IS. THE PICKER (os_field) AND SCOPE WRITE IT IN ONE WAY:
**
**     Windows 10 Pro 22H2 64-bit (19045)
**     Windows 11 Pro 64-bit, auto update
**     Windows 7 Professional SP1 64-bit
**     Ubuntu 24.04 LTS 64-bit
**
** os_parse TAKES IT APART AGAIN, ALSO AS OLDER SCOPES WROTE IT ("Microsoft Windows 10 Pro 64 bit
** (10.0.19045)"). WHAT IT DOES NOT KNOW IS family "custom": SHOWN AND KEPT AS IT IS.
**
** OS_LIST: before IS WHAT ITS NAME STARTS WITH, host HOW LONG A HOSTNAME MAY BE. A version:
** v ITS NAME, editions, releases (OR services: SERVICE PACKS), builds {BUILD: RELEASE}, bits;
** auto: IT CAN UPDATE ITSELF; free: ITS NUMBER IS TYPED.
*/
const	OS_BITS = ["64-bit", "32-bit"];
const	OS_HOST_WINDOWS = 15; /* THE NETBIOS NAME */
const	OS_HOST = 63; /* ONE PART OF A DNS NAME */
const	OS_LIST = [
	{id: "windows", name: "Windows", before: "Windows", icon: "os_windows", host: OS_HOST_WINDOWS, versions: [
		{
			v: "11", auto: true, bits: ["64-bit", "ARM64"],
			editions: ["Home", "Home Single Language", "Pro", "Pro Education", "Pro for Workstations", "Education", "Enterprise", "Enterprise LTSC", "IoT Enterprise", "IoT Enterprise LTSC", "SE"],
			builds: {28000: "26H1", 26300: "26H2", 26200: "25H2", 26100: "24H2", 22631: "23H2", 22621: "22H2", 22000: "21H2"},
			releases: ["26H2", "26H1", "25H2", "24H2", "23H2", "22H2", "21H2"]
		},
		{
			v: "10", auto: true, bits: ["64-bit", "32-bit", "ARM64"],
			editions: ["Home", "Home Single Language", "Pro", "Pro Education", "Pro for Workstations", "Education", "Enterprise", "Enterprise LTSC", "IoT Enterprise", "IoT Enterprise LTSC"],
			builds: {19045: "22H2", 19044: "21H2", 19043: "21H1", 19042: "20H2", 19041: "2004", 18363: "1909", 18362: "1903", 17763: "1809", 17134: "1803", 16299: "1709", 15063: "1703", 14393: "1607", 10586: "1511", 10240: "1507"},
			releases: ["22H2", "21H2", "21H1", "20H2", "2004", "1909", "1903", "1809", "1803", "1709", "1703", "1607", "1511", "1507"]
		},
		{v: "8.1", editions: ["Home", "Single Language", "Pro", "Enterprise"], bits: OS_BITS},
		{v: "8", editions: ["Home", "Single Language", "Pro", "Enterprise"], bits: OS_BITS},
		{v: "7", editions: ["Starter", "Home Basic", "Home Premium", "Professional", "Enterprise", "Ultimate"], services: ["SP1"], builds: {7601: "SP1"}, bits: OS_BITS},
		{v: "Vista", editions: ["Starter", "Home Basic", "Home Premium", "Business", "Enterprise", "Ultimate"], services: ["SP2", "SP1"], builds: {6002: "SP2", 6001: "SP1"}, bits: OS_BITS},
		{v: "XP", editions: ["Home Edition", "Professional", "Professional x64 Edition", "Media Center Edition", "Tablet PC Edition"], services: ["SP3", "SP2", "SP1"], bits: OS_BITS},
		{v: "2000", editions: ["Professional", "Server", "Advanced Server"], services: ["SP4", "SP3", "SP2", "SP1"]},
		{v: "Me"},
		{v: "98", editions: ["Second Edition"]},
		{v: "95"},
		{v: "NT 4.0", editions: ["Workstation", "Server"], services: ["SP6a", "SP6", "SP5", "SP4", "SP3"]},
		{v: "3.11"},
		{v: "Embedded Standard 7", services: ["SP1"], bits: OS_BITS},
		{v: "Mobile", free: "6.5"},
		{v: "CE", free: "6.0"}
	]},
	{id: "windows_server", name: "Windows Server", before: "Windows Server", icon: "os_server", host: OS_HOST_WINDOWS, versions: [
		{v: "2025", editions: ["Essentials", "Standard", "Datacenter"], bits: ["64-bit"]},
		{v: "2022", editions: ["Essentials", "Standard", "Datacenter"], bits: ["64-bit"]},
		{v: "2019", editions: ["Essentials", "Standard", "Datacenter"], bits: ["64-bit"]},
		{v: "2016", editions: ["Essentials", "Standard", "Datacenter"], bits: ["64-bit"]},
		{v: "2012 R2", editions: ["Foundation", "Essentials", "Standard", "Datacenter"], bits: ["64-bit"]},
		{v: "2012", editions: ["Foundation", "Essentials", "Standard", "Datacenter"], bits: ["64-bit"]},
		{v: "2008 R2", editions: ["Foundation", "Web", "Standard", "Enterprise", "Datacenter"], services: ["SP1"], builds: {7601: "SP1"}, bits: ["64-bit"]},
		{v: "2008", editions: ["Foundation", "Web", "Standard", "Enterprise", "Datacenter"], services: ["SP2", "SP1"], builds: {6002: "SP2", 6001: "SP1"}, bits: OS_BITS},
		{v: "2003 R2", editions: ["Web", "Standard", "Enterprise", "Datacenter"], services: ["SP2", "SP1"], bits: OS_BITS},
		{v: "2003", editions: ["Web", "Standard", "Enterprise", "Datacenter"], services: ["SP2", "SP1"], bits: OS_BITS}
	]},
	{id: "linux", name: "Linux", before: "", icon: "os_linux", host: OS_HOST, versions: [
		{v: "Ubuntu", free: "24.04 LTS"}, {v: "Ubuntu Server", free: "24.04 LTS"}, {v: "Debian", free: "13"}, {v: "Linux Mint", free: "22"}, {v: "Pardus", free: "23"}, {v: "Fedora", free: "43"},
		{v: "Red Hat Enterprise Linux", free: "10"}, {v: "Rocky Linux", free: "10"}, {v: "AlmaLinux", free: "10"}, {v: "CentOS", free: "7"}, {v: "openSUSE", free: "Leap 15.6"},
		{v: "Arch Linux", free: ""}, {v: "Kali Linux", free: "2026.1"}, {v: "Alpine Linux", free: "3.22"}, {v: "Raspberry Pi OS", free: "13"}, {v: "Proxmox VE", free: "9"}
	]},
	{id: "macos", name: "macOS", before: "macOS", icon: "os_macos", host: OS_HOST, versions: [
		{v: "27 Golden Gate"}, {v: "26 Tahoe"}, {v: "15 Sequoia"}, {v: "14 Sonoma"}, {v: "13 Ventura"}, {v: "12 Monterey"}, {v: "11 Big Sur"}, {v: "10.15 Catalina"}, {v: "10.14 Mojave"},
		{v: "10.13 High Sierra"}, {v: "10.12 Sierra"}, {v: "10.11 El Capitan"}, {v: "10.10 Yosemite"}, {v: "10.9 Mavericks"}, {v: "10.8 Mountain Lion"}, {v: "10.7 Lion"}, {v: "10.6 Snow Leopard"}
	]},
	{id: "dos", name: "DOS", before: "", icon: "os_dos", host: OS_HOST_WINDOWS, versions: [
		{v: "MS-DOS", free: "6.22"}, {v: "PC DOS", free: "7.0"}, {v: "DR-DOS", free: "7.03"}, {v: "FreeDOS", free: "1.4"}
	]},
	{id: "android", name: "Android", before: "Android", icon: "os_android", host: OS_HOST, versions: [
		{v: "17"}, {v: "16"}, {v: "15"}, {v: "14"}, {v: "13"}, {v: "12"}, {v: "11"}, {v: "10"}, {v: "9"}, {v: "8.1"}, {v: "8.0"}, {v: "7.1"}, {v: "7.0"}, {v: "6.0"}, {v: "5.1"}, {v: "4.4"}
	]},
	{id: "bsd", name: "BSD", before: "", icon: "os_bsd", host: OS_HOST, versions: [
		{v: "FreeBSD", free: "15.0"}, {v: "OpenBSD", free: "7.8"}, {v: "NetBSD", free: "10.1"}, {v: "pfSense", free: "2.8"}, {v: "OPNsense", free: "26.1"}
	]}
];

/* THE FIELD OF A DEVICE THAT HOLDS IT (A PROJECT'S OWN COPY OF A TYPE HAS THE SAME KEY) */
function
	os_is_field(field)
{
	return (field.key === "os" && field.type === "text");
}

function
	os_family(id)
{
	return (OS_LIST.find(function(one) { return (one.id === id); }) || null);
}

/* THE VERSION OF WHAT os_parse GAVE, FROM THE LIST; {} WHEN IT IS NOT IN IT */
function
	os_version(os)
{
	const	family = os_family(os.family);

	return ((family ? family.versions.find(function(one) { return (one.v === os.v); }) : null) || {});
}

/* THE LONGEST OF names THAT text STARTS WITH */
function
	os_starts(text, names)
{
	return (
		names.filter(
			/* NOT "8" OF "8.1", NOT "Pro" OF "Professional" */
			function(name)
			{
				return (text.slice(0, name.length).toLowerCase() === name.toLowerCase() && !/[\w.]/.test(text.charAt(name.length)));
			}
		).sort(function(a, b) { return (b.length - a.length); })[0] || ""
	);
}

function
	os_parse(value)
{
	const	os = {family: "", v: "", edition: "", release: "", bits: "", build: "", auto: false, text: String(value || "").trim()};
	var		text = os.text.replace(/\bmicrosoft\b/gi, " ").replace(/\u00ae|\u2122|\((?:r|tm)\)/gi, " ");
	var		found;

	if (!os.text)
		return (os);

	os.auto = /,\s*auto update\s*$/i.test(text);
	text = text.replace(/,\s*auto update\s*$/i, "").replace(/,/g, " ");

	/* (10.0.19045), (19045.5247), (Build 19045) */
	found = text.match(/\((?:build )?(?:\d{1,2}\.\d{1,2}\.)?(\d{3,5}(?:\.\d+)?)\)/i);

	if (found)
	{
		os.build = found[1];
		text = text.replace(found[0], " ");
	}

	/* 64-bit, 64 bit, (x64), ARM 64-bit Processor. "Professional x64 Edition" IS AN EDITION */
	text = text.replace(/\(?\bx64\b\)?(?! edition)/i, " 64-bit ").replace(/\(?\bx86\b\)?/i, " 32-bit ");
	found = text.match(/\b(32|64)[- ]?bits?\b/i);

	if (/\barm(?:64)?\b/i.test(text))
		os.bits = "ARM64";
	else if (found)
		os.bits = found[1] + "-bit";

	text = text.replace(/\barm(?:64)?\b/i, " ").replace(/\b(?:32|64)[- ]?bits?\b/i, " ").replace(/\bprocessor\b/i, " ");
	text = text.replace(/\s+/g, " ").trim().replace(/^mac ?os x\b|^os x\b|^mac ?os\b/i, "macOS");

	/* WHICH ONE: "Windows Server" BEFORE "Windows", "Linux Mint" BEFORE "Linux" */
	const	named = os_starts(text, OS_LIST.map(function(one) { return (one.before); }).filter(Boolean));
	const	family = OS_LIST.find(
		function(one)
		{
			if (one.before)
				return (one.before === named);

			return (!named && !!os_starts(text, one.versions.map(function(version) { return (version.v); }).concat(one.name)));
		}
	);

	if (!family)
	{
		os.family = "custom";
		return (os);
	}

	os.family = family.id;
	text = text.slice(family.before.length).trim();
	os.v = os_starts(text, family.versions.map(function(one) { return (one.v); }));

	/* "Linux": NOT SAID WHICH */
	if (!os.v && !family.before)
	{
		os.release = text.slice(family.name.length).trim();
		return (os);
	}

	/* A VERSION THAT IS NOT IN THE LIST: ITS FIRST WORD ("26" ALONE IS "26 Tahoe") */
	if (!os.v)
	{
		const	word = text.split(" ")[0];
		const	whole = family.versions.find(function(one) { return (one.v.split(" ")[0] === word); });

		os.v = whole ? whole.v : word;
		text = text.slice(word.length).trim();
	}
	else
		text = text.slice(os.v.length).trim();

	const	version = os_version(os);

	/* THE EDITION, THEN THE REST; WITH ONE THAT IS NOT KNOWN, WHAT IS NOT A RELEASE IS IT */
	text = text.replace(/\bservice pack (\d\w?)/i, "SP$1");
	os.edition = os_starts(text, version.editions || []);

	if (os.edition)
	{
		text = text.slice(os.edition.length).trim().replace(/^edition\b\s*/i, "");
		found = text.match(/^(?:KN|N|E)\b/);

		if (found)
		{
			os.edition += " " + found[0];
			text = text.slice(found[0].length).trim();
		}

		os.release = text;
	}
	else if (typeof(version.free) === "string")
		os.release = text;
	else
	{
		found = text.match(/\b(?:SP\d\w?|\d\dH\d|(?:1[5-9]|20)\d\d)\b/i);
		os.release = found ? found[0] : "";
		os.edition = (found ? text.replace(found[0], " ") : text).replace(/\s+/g, " ").trim();
	}

	if (!os.release && !os.auto && os.build)
		os.release = (version.builds || {})[os.build.split(".")[0]] || "";

	return (os);
}

/* ITS LINE OF TEXT. short: WITHOUT THE BITS AND THE BUILD */
function
	os_text(os, short)
{
	const	family = os_family(os.family);

	if (!family)
		return (os.text || "");

	const	parts = [family.before || (os.v ? "" : family.name), os.v, os.edition, os.release, short ? "" : os.bits];

	return (parts.filter(Boolean).join(" ") + (os.build && !short ? " (" + os.build + ")" : "") + (os.auto && !short ? ", auto update" : ""));
}

/*
** ITS SIGN: icon() DRAWS IT. OURS ARE PLAIN SIGNS; THE MAKERS' OWN ICONS ARE THEIRS, SO THE USER
** GIVES THOSE (os_icons_window). THEY ARE IN THE PROJECT: doc.os_icons {"windows": {src, plain},
** "windows:11": ...}. A VERSION WITHOUT ONE HAS ITS FAMILY'S. plain: A SHAPE WITHOUT COLOURS, IT
** TAKES THE COLOUR OF THE TEXT.
*/
function
	os_icon(os)
{
	const	own = (app.doc && app.doc.os_icons) || {};
	const	key = [os.family + ":" + os.v, os.family].find(function(one) { return (!!own[one]); });

	if (key)
		return ("own:" + key);

	return ((os_family(os.family) || {}).icon || (os.family ? "edit" : "os_none"));
}

/* THE SYSTEM A FILE IS NAMED AFTER: "windows-11.svg" IS "windows:11", "apple.svg" IS "macos". "": NONE */
const	OS_NAMES = [
	[/\bwin(?=[\d ]|$)/g, "windows "], [/\bwindows(?=\d)/g, "windows "], [/^(?:apple|mac|osx|mac ?os ?x?)(?= |$)/, "macos"], [/^tux\b/, "linux"], [/^red ?hat\b/, "red hat enterprise linux"],
	[/^(?:open ?)?suse\b/, "opensuse"], [/^raspberry ?pi\b(?! os)/, "raspberry pi os"], [/^(arch|kali|alpine|rocky)\b(?! linux)/, "$1 linux"], [/^mint\b/, "linux mint"], [/^proxmox\b(?! ve)/, "proxmox ve"], [/^alma ?linux\b/, "almalinux"], [/^ms ?dos\b/, "ms-dos"]
];

function
	os_from_file(path)
{
	const	name = OS_NAMES.reduce(
		function(text, pair) { return (text.replace(pair[0], pair[1]).replace(/\s+/g, " ").trim()); },
		String(path).split(/[\\/]/).pop().replace(/\.[^.]+$/, "").toLowerCase().replace(/[_\-()]+/g, " ").replace(/\b(?:microsoft|logo|icon|brands?|colou?r|black|white|original|plain|\d+x\d+|\d+px)\b/g, " ").replace(/\s+/g, " ").trim()
	);
	const	os = os_parse(name);
	const	family = os_family(os.family);

	if (!family)
		return ("");

	return (family.id + (family.versions.some(function(one) { return (one.v === os.v); }) ? ":" + os.v : ""));
}

/* ******************************* HOSTNAMES ******************************* */

function
	host_is_field(field)
{
	return (field.key === "hostname" && field.type === "text");
}

/*
** HOW LONG A DEVICE'S HOSTNAME MAY BE: AS ITS SYSTEM WANTS IT. A COMPUTER WHOSE SYSTEM IS NOT
** GIVEN COUNTS AS WINDOWS; A PRINTER, A SWITCH ... HAS NO SUCH FIELD AND MAY BE LONGER.
*/
function
	host_rule(object)
{
	const	os = os_parse(object.fields.os);
	const	family = os_family(os.family);

	if (family)
		return ({most: family.host, name: family.name});

	if (!os.family && type_of(object.type).meta.fields.some(os_is_field))
		return ({most: OS_HOST_WINDOWS, name: "Windows"});

	return ({most: OS_HOST, name: ""});
}

/* ONLY LETTERS A-Z, DIGITS AND "-". A TURKISH OR ACCENTED LETTER BECOMES ITS PLAIN ONE */
function
	host_clean(text)
{
	return (String(text).replace(/\u0131/g, "i").replace(/\u00df/g, "ss").normalize("NFD").replace(/[^A-Za-z0-9-]/g, ""));
}

/* WHAT IS WRONG WITH A HOSTNAME, TO SAY IT. "": NOTHING */
function
	host_problem(text, rule)
{
	if (!text)
		return ("");

	if (host_clean(text) !== text || /^-|-$/.test(text))
		return (t(1721));

	if (text.length > rule.most)
		return (rule.name ? t(1722, rule.most, rule.name) : t(1723, rule.most));

	return (/^\d+$/.test(text) ? t(1724) : "");
}

/* ****************************** THE RACK ****************************** */

/*
** A RACK CABINET IS fields.units HIGH (1 U = 44.45 MM). WHAT IS IN IT HAS object.place, ITS
** LOWEST U (1 IS AT THE BOTTOM, AS THE NUMBERS ON THE CABINET), AND ITS OWN fields.units.
*/
const	RACK_UNITS = 12; /* UNTIL ITS HEIGHT IS GIVEN */
const	RACK_MOST = 60;
const	RACK_HIGH = {server: 2, storage: 2, ups: 2}; /* THE USUAL HEIGHT; ANYTHING ELSE 1 */

function
	rack_is(object)
{
	return (!!object && type_root(object.type) === "rack");
}

/* HOW MANY U A THING IN A RACK TAKES */
function
	rack_high(object)
{
	return (clamp(Math.round(Number(object.fields.units)) || RACK_HIGH[type_root(object.type)] || 1, 1, RACK_MOST));
}

/*
** WHO IS WHERE: {units, given, free, at: {ID: LOWEST U}, cells: [U] = OBJECT}. A SECOND ONE IN
** THE SAME PLACE HAS NONE. IT IS AS HIGH AS WHAT IS IN IT NEEDS, WHATEVER ITS FIELD SAYS.
*/
function
	rack_layout(rack)
{
	const	given = clamp(Math.round(Number(rack.fields.units)) || 0, 0, RACK_MOST);
	const	out = {units: given || RACK_UNITS, given: given, free: 0, at: {}, cells: []};

	object_children(rack.id).forEach(
		function(child)
		{
			const	place = Math.round(Number(child.place)) || 0;
			const	high = rack_high(child);

			if (place < 1 || place + high - 1 > RACK_MOST || !rack_fits(out, place, high, null))
				return ;

			for (var u = place; u < place + high; u++)
				out.cells[u] = child;

			out.at[child.id] = place;
			out.units = Math.max(out.units, place + high - 1);
		}
	);

	for (var u = 1; u <= out.units; u++)
		out.free += out.cells[u] ? 0 : 1;

	return (out);
}

/* NOTHING ELSE IS IN THOSE U (except: IT MAY BE THERE ITSELF) */
function
	rack_fits(layout, place, high, except)
{
	for (var u = place; u < place + high; u++)
		if (layout.cells[u] && layout.cells[u] !== except)
			return (false);

	return (place >= 1);
}

/* "U 7", "U 7-8": WHERE A THING IS IN ITS RACK. "": IT IS IN NONE, OR HAS NO PLACE */
function
	rack_place_text(object)
{
	const	rack = object_of(object.parent);
	const	place = rack_is(rack) && object.place ? rack_layout(rack).at[object.id] : 0;
	const	high = place ? rack_high(object) : 0;

	return (place ? "U " + place + (high > 1 ? "-" + (place + high - 1) : "") : "");
}

/* THE HIGHEST FREE PLACE FOR SOMETHING THAT HIGH. 0: NONE */
function
	rack_spot(layout, high)
{
	for (var place = layout.units - high + 1; place >= 1; place--)
		if (rack_fits(layout, place, high, null))
			return (place);

	return (0);
}

/* ***************************** THE PC CASE ***************************** */

/*
** A DESKTOP PC IS DRAWN OPEN, FROM ITS SIDE: THE MAINBOARD WITH PROCESSOR, RAM AND CARDS, THE
** DRIVE BAYS AT THE FRONT, THE POWER SUPPLY. A PART'S object.place IS "ram:2", THE KIND OF PLACE
** AND WHICH ONE. WITHOUT IT, IT STANDS WHERE SUCH A PART USUALLY IS: A PC THAT SCOPE FOUND IS
** FULL AT ONCE. HOW MANY OF A KIND THERE ARE: pc.case_slots {ram: 2}, ELSE WHAT THE BOARD SAYS,
** ELSE THE USUAL NUMBER.
*/
const	CASE_PLACES = {
	board: {usual: 1, most: 1, takes: ["mainboard"]},
	cpu: {usual: 1, most: 2, takes: ["cpu"]},
	ram: {usual: 4, most: 12, takes: ["ram"]},
	m2: {usual: 1, most: 4, takes: ["disk"]},
	pci: {usual: 3, most: 7, takes: ["gpu", "network_card"]},
	chip: {usual: 0, most: 6, takes: ["network_card", "gpu"]}, /* ON THE BOARD ITSELF, NOT A CARD */
	big: {usual: 1, most: 4, takes: ["optical_drive", "card_reader", "floppy_drive", "disk"]}, /* 5.25" */
	mid: {usual: 2, most: 8, takes: ["disk", "floppy_drive", "card_reader"]}, /* 3.5" */
	small: {usual: 1, most: 8, takes: ["disk"]}, /* 2.5" */
	psu: {usual: 1, most: 1, takes: ["psu"]}
};

function
	case_is(object)
{
	return (!!object && type_root(object.type) === "desktop_pc");
}

/* THE KIND OF PLACE A PART USUALLY HAS. "": IT IS NOT IN THE CASE (A MONITOR, A VPN'S ADAPTER) */
function
	case_home(child)
{
	const	root = type_root(child.type);
	const	words = [child.name, child.fields.kind, child.fields.model, child.fields.brand].join(" ");

	if (root === "disk")
		return (/nvme|m\.2/i.test(words) ? "m2" : /ssd|solid/i.test(words) ? "small" : "mid");

	/* GRAPHICS THAT ARE PART OF THE PROCESSOR ARE NO CARD */
	if (root === "gpu")
		return ((/intel/i.test(words) && !/\barc\b/i.test(words)) || /radeon(?:\(tm\))?(?: (?:rx )?vega(?: ?\d+)?| r\d)? graphics|basic display/i.test(words) ? "chip" : "pci");

	if (root === "network_card")
		return (/tunnel|virtual|vpn|\btap\b|hyper-v|loopback|wireguard|tailscale|bluetooth/i.test(words) ? "" : "chip");

	return ({mainboard: "board", cpu: "cpu", ram: "ram", psu: "psu", optical_drive: "big", card_reader: "mid", floppy_drive: "mid"}[root] || "");
}

function
	case_takes(kind, child)
{
	return (!!CASE_PLACES[kind] && CASE_PLACES[kind].takes.indexOf(type_root(child.type)) >= 0);
}

/* WHAT IS WHERE: {cells: {"ram:1": OBJECT}, at: {ID: "ram:1"}, count: {ram: 4}, known: {ram: true}} */
function
	case_layout(pc)
{
	const	out = {cells: {}, at: {}, count: {}, known: {}};
	const	own = pc.case_slots || {};
	const	parts = object_children(pc.id).sort(function(a, b) { return (String(a.fields.slot || a.name || "").localeCompare(String(b.fields.slot || b.name || ""), undefined, {numeric: true})); });
	const	board = parts.find(function(child) { return (type_root(child.type) === "mainboard"); });

	function
		put(child, kind, number)
	{
		out.cells[kind + ":" + number] = child;
		out.at[child.id] = kind + ":" + number;
	}

	/* THOSE THAT WERE PUT SOMEWHERE FIRST, THE OTHERS IN WHAT IS LEFT */
	parts.forEach(
		function(child)
		{
			const	place = String(child.place || "").split(":");
			const	number = Math.round(Number(place[1])) || 0;

			if (case_takes(place[0], child) && number >= 1 && number <= CASE_PLACES[place[0]].most && !out.cells[place[0] + ":" + number])
				put(child, place[0], number);
		}
	);
	parts.forEach(
		function(child)
		{
			const	kind = out.at[child.id] ? "" : case_home(child);

			if (!kind)
				return ;

			for (var number = 1; number <= CASE_PLACES[kind].most; number++)
				if (!out.cells[kind + ":" + number])
				{
					put(child, kind, number);
					return ;
				}
		}
	);
	Object.keys(CASE_PLACES).forEach(
		function(kind)
		{
			const	said = Number(own[kind]) || (kind === "ram" && board ? Number(board.fields.ram_slots) : 0) || 0;
			const	most = CASE_PLACES[kind].most;
			var		top = 0;

			for (var number = 1; number <= most; number++)
				if (out.cells[kind + ":" + number])
					top = number;

			out.known[kind] = said > 0 || own[kind] === 0;
			out.count[kind] = clamp(Math.max(out.known[kind] ? Math.round(said) : CASE_PLACES[kind].usual, top), 0, most);
		}
	);
	return (out);
}

/* EVERYTHING STAYS WHERE IT IS SEEN NOW: MOVING ONE DOES NOT MAKE ANOTHER JUMP */
function
	case_settle(layout)
{
	Object.keys(layout.at).forEach(function(id) { if (object_of(id)) object_of(id).place = layout.at[id]; });
}

/* WHAT IS WRITTEN ON A PART IN THE DRAWING: "i5-2320", "8 GB", "RTX 3050" */
function
	case_short(child)
{
	const	root = type_root(child.type);
	const	name = object_label(child).replace(/\((?:R|TM)\)|\u00ae|\u2122/gi, " ").replace(/\s+/g, " ").trim();
	const	size = /\d+(?:[.,]\d+)? ?[KMGT]B/i.exec(child.fields.capacity || name);

	if (root === "cpu")
		return (name.replace(/@.*$/, "").replace(/\b(?:\d+th Gen|Intel|AMD|Core|CPU|Processor|\d+-Core|with .*)\b/gi, " ").replace(/\s+/g, " ").trim() || name);

	if ((root === "ram" || root === "disk") && size)
		return (size[0]);

	if (root === "gpu")
		return (name.replace(/\b(?:NVIDIA|GeForce|AMD|Intel)\b/gi, " ").replace(/\s+/g, " ").trim() || name);

	if (root === "psu" && child.fields.power)
		return (String(child.fields.power) + (/^\d+$/.test(child.fields.power) ? " W" : ""));

	return (name);
}

/* 1 = THAT KIND OF THING GOES INTO THIS OBJECT */
function
	object_takes(parent, object)
{
	const	meta = type_of(parent.type).meta;

	return (!!meta.group || meta.children.indexOf(object.type) >= 0 || meta.children.indexOf(type_root(object.type)) >= 0);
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

/*
** DELETES AN OBJECT, WHAT IS INSIDE IT, AND ITS PLACES AND LINKS ON MAPS. WHAT
** STANDS ON A MAP ITSELF (A SWITCH IN A RACK) STAYS THERE.
*/
function
	object_delete(id)
{
	object_children(id).forEach(
		function(child)
		{
			if (object_maps(child.id).length)
				object_put_in(child, null);
			else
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

/*
** SCOPE WROTE "2026-12-21 05:54" IN WORLD TIME (UTC) WITHOUT SAYING SO, AND IT WAS
** READ AS THIS PC'S TIME: HOURS TOO EARLY. NOTHING ELSE EVER WROTE IT THAT WAY.
*/
function
	history_times(list)
{
	(Array.isArray(list) ? list : []).forEach(
		function(entry)
		{
			if (entry && /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(entry.at))
				entry.at = entry.at.replace(" ", "T") + ":00.000Z";
		}
	);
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
	app.undo.push(JSON.stringify({doc: app.doc, map: app.map_id, remote: SYNC.remote.length}));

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
	variant_auto();
	mark_dirty();
	render_all();
}

function
	mark_dirty()
{
	app.dirty = true;
	app.doc.modified = now_text();
	show_title();
	sync_soon();
}

function
	history_step(from, to)
{
	if (!from.length || app.readonly)
		return ;

	to.push(JSON.stringify({doc: app.doc, map: app.map_id, remote: SYNC.remote.length}));

	const	state = JSON.parse(from.pop());

	/* ONLY OUR OWN STEP GOES BACK: WHAT THE OTHERS DID SINCE IS PUT ON AGAIN */
	SYNC.remote.slice(state.remote || 0).forEach(function(op) { sync_put(state.doc, op); });
	vault_history(state.doc);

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
			const	edits = app.doc.objects[id].photo_edits || {};

			(app.doc.objects[id].files || []).forEach(function(file) { used[file] = true; });
			(app.doc.objects[id].photos || []).forEach(function(file) { used[file] = true; });
			log_photo_ids(app.doc.objects[id]).forEach(function(file) { used[file] = true; });

			/* AN EDITED PHOTO KEEPS ITS ORIGINAL AND THE PICTURES PUT OVER IT */
			Object.keys(edits).forEach(
				function(key)
				{
					used[edits[key].base] = true;
					(edits[key].layers || []).forEach(function(layer) { if (layer.file) used[layer.file] = true; });
				}
			);
		}
	);
	app.doc.drawer.forEach(
		function(entry)
		{
			if (entry.file)
				used[entry.file] = true;
		}
	);
	Object.keys(app.doc.cable_photos || {}).forEach(
		function(id)
		{
			(app.doc.cable_photos[id] || []).forEach(function(file) { used[file] = true; });
		}
	);
	Object.keys(app.doc.types).forEach(
		function(id)
		{
			const	type = app.types[id];

			if (!type)
				return ;

			(type.meta.files || []).forEach(function(file) { used[file] = true; });
			(type.meta.photos || []).forEach(function(file) { used[file] = true; });
		}
	);
	/* PHOTOS IN A LOG ENTRY THAT IS STILL BEING WRITTEN */
	Object.keys(LOG_DRAFT.files).forEach(function(file) { used[file] = true; });
	return (Object.keys(used));
}
