/******************************************************************************\
# JS - bridge                                    #       Maximum Tension       #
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
** THE WAY TO MAIN.C: qp.call(), qp.state(), qp.browse() ... AND
** window.webview.send() / .on(). OPENED IN A NORMAL BROWSER (TO WORK ON THE
** PAGE ITSELF) THERE IS NO EXE BEHIND IT: A STAND-IN KEEPS "PROJECTS" IN
** localStorage, WITHOUT ANY ENCRYPTION. IT IS FOR TRYING THE PAGE ONLY.
*/

const	bridge = {
	native: false,
	listeners: {}
};

function
	bridge_start()
{
	bridge.native = typeof(window.qp) === "object" &&
		window.qp !== null &&
		typeof(window.qp.call) === "function";

	if (!bridge.native)
		bridge_mock();
}

/* {ok, code, error, data}: NEVER THROWS */
async function
	call(command, args)
{
	try
	{
		const	answer = await window.qp.call(command, args || {});

		if (typeof(answer) === "string")
			return (JSON.parse(answer));

		return (answer || {ok: false, error: "No answer"});
	}
	catch (error)
	{
		return ({ok: false, code: "bridge", error: String(error)});
	}
}

function
	send(message)
{
	if (window.webview && typeof(window.webview.send) === "function")
		window.webview.send(message);
}

function
	listen(name, callback)
{
	if (window.webview && typeof(window.webview.on) === "function")
		window.webview.on(name, callback);
}

/* THE STAND-IN: THE SAME ANSWERS AS MAIN.C, KEPT IN localStorage */
function
	bridge_mock()
{
	const	store = "qp_mock_";

	function
		read(key, fallback)
	{
		try
		{
			const	text = localStorage.getItem(store + key);

			if (text === null)
				return (fallback);

			return (JSON.parse(text));
		}
		catch (error)
		{
			return (fallback);
		}
	}

	function
		write(key, value)
	{
		try
		{
			localStorage.setItem(store + key, JSON.stringify(value));
		}
		catch (error) {}
	}

	const	mock = {
		open: null,
		readonly: false,
		guest: false,
		by: "plain"
	};

	function
		state()
	{
		const	file = mock.open ? read("files", {})[mock.open] : null;

		return ({open: !!mock.open, path: mock.open, readonly: mock.readonly && !mock.guest, guest: !!mock.guest, untitled: !!mock.untitled, protected: !!(file && file.protected), unlocked_by: mock.by});
	}

	/* THE STAND-IN'S "PLUGGED IN" USB KEYS: [{id, label}] */
	function
		plugged()
	{
		return (read("plugged", []));
	}

	function
		file_now()
	{
		return (mock.open ? read("files", {})[mock.open] : null);
	}

	function
		file_set(file)
	{
		const	files = read("files", {});

		files[mock.open] = file;
		write("files", files);
	}

	/* THE PROOF A CHANGE OF THE WAYS IN WANTS */
	function
		authorized(file, args)
	{
		return (
			file.password === args.old ||
			(file.recovery && file.recovery === String(args.recovery || "").toUpperCase()) ||
			plugged().some(function(key) { return (file.keys.indexOf(key.id) >= 0); })
		);
	}

	function
		recovery_code()
	{
		const	symbols = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
		var		code = "";

		for (var at = 0; at < 25; at++)
			code += (at && at % 5 === 0 ? "-" : "") + symbols[Math.floor(Math.random() * 32)];

		return (code);
	}

	function
		ok(data)
	{
		return ({ok: true, data: data});
	}

	function
		fail(code, text)
	{
		return ({ok: false, code: code, error: text});
	}

	/*
	** THE SESSION FOLDER, PRETENDED: ITS FILES IN localStorage, SO TWO TABS OF
	** THE PREVIEW ARE TWO PCS ON ONE SHARE. A CHANGE IN ONE TAB IS A
	** "session" EVENT IN THE OTHER (THE STORAGE EVENT).
	*/
	const	session_key = "qp_session_";
	const	lock_mine = String(Math.random());

	/* THE PROJECT'S .lock, THE SAME WAY: WHICH TAB SAVES IT */
	const	lock_free = function()
	{
		if (mock.open && localStorage.getItem("qp_lock_" + mock.open) === lock_mine)
			localStorage.removeItem("qp_lock_" + mock.open);
	};

	window.addEventListener("pagehide", lock_free);
	const	session_names = function()
	{
		return (Object.keys(localStorage).filter(function(key) { return (key.indexOf(session_key) === 0); }).map(function(key) { return (key.slice(session_key.length)); }));
	};

	window.addEventListener(
		"storage",
		function(event)
		{
			if (event.key && event.key.indexOf(session_key) === 0 && mock.open && bridge.listeners.session)
				bridge.listeners.session(null);
		}
	);

	const	commands = {
		"session.join": function()
		{
			return (ok({watch: true}));
		},
		"session.put": function(args)
		{
			localStorage.setItem(session_key + args.name, JSON.stringify({text: args.text, time: Date.now()}));
			return (ok(true));
		},
		"session.get": function(args)
		{
			const	one = localStorage.getItem(session_key + args.name);

			if (!one)
				return (fail("gone", "No such session file"));

			return (ok(JSON.parse(one).text));
		},
		"session.list": function()
		{
			return (ok(session_names().map(function(name) { return ({name: name, time: JSON.parse(localStorage.getItem(session_key + name)).time}); })));
		},
		"session.drop": function(args)
		{
			localStorage.removeItem(session_key + args.name);
			return (ok(true));
		},
		"session.leave": function()
		{
			return (ok(true));
		},
		"project.create": function(args)
		{
			const	files = read("files", {});

			mock.untitled = !!args.untitled;

			if (args.untitled)
				args.path = "C:\\Temp\\QUANTUM_PLAN_NEW\\" + uid() + ".qplan.png";

			files[args.path] = {protected: false, doc: args.doc, attachments: {}, keys: []};
			write("files", files);
			lock_free();
			mock.open = args.path;
			mock.readonly = false;
			mock.guest = false;
			mock.by = "plain";
			localStorage.setItem("qp_lock_" + args.path, lock_mine);
			return (ok(state()));
		},
		"project.open": function(args)
		{
			const	files = read("files", {});
			const	file = files[args.path];
			var		by = "plain";

			if (!file)
				return (fail("read", "Open: the file was not found"));

			if (file.protected)
			{
				if (plugged().some(function(key) { return (file.keys.indexOf(key.id) >= 0); }))
					by = "usb";
				else if (args.password && args.password === file.password)
					by = "password";
				else if (args.recovery && String(args.recovery).toUpperCase() === file.recovery)
					by = "recovery";
				else if (!args.password && !args.recovery)
					return (fail("protected", "The project is protected"));
				else
					return (fail("password", "Wrong password"));
			}

			const	lock = localStorage.getItem("qp_lock_" + args.path);

			if (lock && lock !== lock_mine && args.mode === "normal")
				return ({ok: false, code: "locked", error: "Someone else has this project open", holder: {user: "?", host: "?", time: "?"}});

			lock_free();
			mock.open = args.path;
			mock.untitled = false;
			mock.guest = args.mode === "guest";
			mock.readonly = args.mode === "readonly" || mock.guest;
			mock.by = by;

			if (!mock.readonly)
				localStorage.setItem("qp_lock_" + args.path, lock_mine);

			return (ok({state: state(), doc: file.doc}));
		},
		"project.save": function(args)
		{
			const	file = file_now();

			if (!file || mock.readonly)
				return (fail("readonly", "This project is open read-only"));

			file.doc = args.doc;
			file_set(file);
			return (ok(state()));
		},
		"project.place": function(args)
		{
			const	files = read("files", {});

			if (localStorage.getItem("qp_lock_" + args.path))
				return (fail("locked", "Someone else has it open"));

			files[args.path] = files[mock.open];
			delete files[mock.open];
			write("files", files);
			localStorage.removeItem("qp_lock_" + mock.open);
			localStorage.setItem("qp_lock_" + args.path, lock_mine);
			mock.open = args.path;
			mock.untitled = false;
			return (ok(state()));
		},
		"project.protect": function(args)
		{
			const	file = file_now();

			file.protected = true;
			file.password = args.password;
			file.recovery = recovery_code();
			file.keys = [];
			file.doc = args.doc;
			file_set(file);
			mock.by = "password";
			return (ok({state: state(), recovery: file.recovery}));
		},
		"project.unprotect": function(args)
		{
			const	file = file_now();

			if (!authorized(file, args))
				return (fail("auth", "Proof needed"));

			file.protected = false;
			file.doc = args.doc;
			file_set(file);
			mock.by = "plain";
			return (ok({state: state(), recovery: null}));
		},
		"project.password": function(args)
		{
			const	file = file_now();

			if (!authorized(file, args))
				return (fail("auth", "Proof needed"));

			file.password = args.password;
			file_set(file);
			return (ok({state: state(), recovery: null}));
		},
		"project.recovery": function(args)
		{
			const	file = file_now();

			if (!authorized(file, args))
				return (fail("auth", "Proof needed"));

			file.recovery = recovery_code();
			file_set(file);
			return (ok({state: state(), recovery: file.recovery}));
		},
		"project.keys": function()
		{
			const	file = file_now() || {keys: []};
			const	labels = read("labels", {});

			return (ok({
				state: state(),
				slots: [{kind: "password", id: "p", label: ""}, {kind: "recovery", id: "r", label: ""}].concat(file.keys.map(function(id) { return ({kind: "usb", id: id, label: labels[id] || "USB"}); })),
				plugged: plugged().map(function(key) { return ({id: key.id, label: key.label, known: file.keys.indexOf(key.id) >= 0}); })
			}));
		},
		"project.key_add": function(args)
		{
			const	file = file_now();

			if (!authorized(file, args))
				return (fail("auth", "Proof needed"));

			file.keys.push(args.id);
			file_set(file);
			return (ok({state: state(), recovery: null}));
		},
		"project.key_remove": function(args)
		{
			const	file = file_now();

			if (!authorized(file, args))
				return (fail("auth", "Proof needed"));

			file.keys = file.keys.filter(function(id) { return (id !== args.id); });
			file_set(file);
			return (ok({state: state(), recovery: null}));
		},
		"project.peek": function(args)
		{
			const	file = read("files", {})[args.path];
			var		icon = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/Z+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==";

			if (!file)
				return (fail("read", "Open: the file was not found"));

			try
			{
				icon = JSON.parse(file.doc).icon || icon;
			}
			catch (error) {}

			return (ok({picture: icon, protected: !!file.protected}));
		},
		"object.export": function(args)
		{
			const	saved = read("objects", {});

			saved[args.path] = args.json;
			write("objects", saved);
			return (ok(true));
		},
		"object.import": function(args)
		{
			const	saved = read("objects", {})[args.path];

			if (!saved)
				return (fail("not_object", "Not an object file"));

			return (ok({json: saved, files: {}}));
		},
		"file.add_data": function(args)
		{
			return (ok({id: uid() + uid(), name: args.name, size: Math.round(args.data.length * 3 / 4)}));
		},
		"disk.read_picture": function()
		{
			return (fail("read", "Not in the browser preview"));
		},
		"usb.list": function()
		{
			return (ok([
				{disk: 0, name: "Samsung SSD 980", size: 512110190592, letters: "C:", system: true, key: false},
				{disk: 2, name: "Kingston DataTraveler 3.0", size: 15502147584, letters: "E:", system: false, key: false}
			]));
		},
		"usb.keys": function()
		{
			return (ok({keys: plugged().map(function(key) { return (key.label); }), list: plugged().map(function(key) { return ({id: key.id, label: key.label}); }), strange: 0}));
		},
		"vault.make": function()
		{
			mock.vault = {id: uid() + uid(), key: uid() + uid(), stick: null};
			return (ok({id: mock.vault.id}));
		},
		"vault.slot": function(args)
		{
			const	key = plugged().find(function(one) { return (one.id === args.key); });
			const	code = args.kind === "recovery" ? recovery_code() : undefined;
			const	need = {kind: args.kind, vault: mock.vault ? mock.vault.id : "", key: mock.vault ? mock.vault.key : "", stick: args.key, password: args.password, code: code};

			if (!mock.vault)
				return (fail("locked", "The vault is locked"));

			if ((args.kind === "usb" || args.kind === "both") && !key)
				return (fail("missing", "That USB key is not plugged in"));

			return (ok({id: args.key || uid(), kind: args.kind, label: key ? key.label : "", data: btoa(encodeURIComponent(JSON.stringify(need))), code: code}));
		},
		"vault.open": function(args)
		{
			const	slots = args.slots.map(function(slot) { return (JSON.parse(decodeURIComponent(atob(slot.data)))); }).filter(function(slot) { return (slot.vault === args.id); });
			const	here = function(slot) { return (plugged().some(function(key) { return (key.id === slot.stick); })); };
			const	found = slots.find(
				function(slot)
				{
					return (
						slot.kind === "open" ||
						(slot.kind === "usb" && here(slot)) ||
						(slot.kind === "both" && here(slot) && slot.password === args.password) ||
						(slot.kind === "password" && slot.password === args.password) ||
						(slot.kind === "recovery" && args.recovery && slot.code === args.recovery.toUpperCase())
					);
				}
			);

			if (found)
			{
				mock.vault = {id: args.id, key: found.key, stick: found.stick || null};
				return (ok({by: found.kind}));
			}

			if (args.recovery)
				return (fail("wrong", "The recovery code is wrong"));

			if (!slots.some(function(slot) { return (slot.kind === "password"); }) && !slots.some(function(slot) { return (slot.stick && here(slot)); }))
				return (fail("usb", "Its USB key is not plugged in"));

			return (fail(args.password ? "wrong" : "password", "The password is wrong"));
		},
		"vault.lock": function()
		{
			mock.vault = null;
			return (ok(true));
		},
		"vault.here": function()
		{
			return (ok(!mock.vault || !mock.vault.stick || plugged().some(function(key) { return (key.id === mock.vault.stick); })));
		},
		"vault.seal": function(args)
		{
			if (!mock.vault)
				return (fail("locked", "The vault is locked"));

			return (ok(args.items.map(function(item) { return ({id: item.id, data: btoa(encodeURIComponent(JSON.stringify([mock.vault.key, item.id, item.text])))}); })));
		},
		"vault.unseal": function(args)
		{
			if (!mock.vault)
				return (fail("locked", "The vault is locked"));

			return (ok(args.items.map(
				function(item)
				{
					const	what = JSON.parse(decodeURIComponent(atob(item.data)));

					return ({id: item.id, text: what[0] === mock.vault.key && what[1] === item.id ? what[2] : null});
				}
			)));
		},
		"usb.prepare": function(args)
		{
			const	keys = plugged();
			const	labels = read("labels", {});
			const	id = uid() + uid() + uid() + uid();

			keys.push({id: id, label: args.label});
			labels[id] = args.label;
			write("plugged", keys);
			write("labels", labels);
			return (ok({id: id, label: args.label}));
		},
		"project.reload": function()
		{
			return (ok({doc: file_now().doc}));
		},
		"project.lock": function(args)
		{
			const	name = "qp_lock_" + mock.open;

			if (args.mode === "force" || (args.mode === "take" && !localStorage.getItem(name)))
				localStorage.setItem(name, lock_mine);

			mock.guest = localStorage.getItem(name) !== lock_mine;
			mock.readonly = mock.guest;
			return (ok({mine: !mock.guest}));
		},
		"file.take_in": function()
		{
			return (ok(0));
		},
		"project.close": function()
		{
			lock_free();
			mock.open = null;
			mock.untitled = false;
			mock.guest = false;
			mock.readonly = false;
			return (ok(state()));
		},
		"project.state": function()
		{
			return (ok(state()));
		},
		"file.add": function(args)
		{
			const	files = read("files", {});
			const	id = uid() + uid();

			if (!mock.open || !files[mock.open])
				return (fail("readonly", "No project"));

			files[mock.open].attachments[id] = args.path;
			write("files", files);
			return (ok({id: id, name: String(args.path).split(/[\\/]/).pop(), size: 1024}));
		},
		"file.extract": function()
		{
			return (ok(true));
		},
		"file.part": function()
		{
			return (fail("missing", "Not in the browser preview"));
		},
		"file.read": function()
		{
			return (fail("missing", "Not in the browser preview"));
		},
		"launch.command": function(args)
		{
			console.log("RUN", args.program, args.args);
			return (ok(true));
		},
		"launch.rdp": function(args)
		{
			console.log("RDP", args);
			return (ok(true));
		},
		"launch.url": function(args)
		{
			window.open(args.url, "_blank");
			return (ok(true));
		},
		"launch.folder": function(args)
		{
			console.log("FOLDER", args);
			return (ok(true));
		},
		"secret.copy": function(args)
		{
			try
			{
				navigator.clipboard.writeText(args.text);
			}
			catch (error) {}

			return (ok(true));
		},
		"settings.page": function(args)
		{
			write("page", args.text);
			return (ok(true));
		},
		"disk.write_text": function(args)
		{
			const	blob = new Blob([args.text], {type: "text/plain"});
			const	link = document.createElement("a");

			link.href = URL.createObjectURL(blob);
			link.download = String(args.path).split(/[\\/]/).pop();
			link.click();
			return (ok(true));
		},
		"disk.write_base64": function(args)
		{
			const	link = document.createElement("a");

			link.href = "data:application/octet-stream;base64," + args.data;
			link.download = String(args.path).split(/[\\/]/).pop();
			link.click();
			return (ok(true));
		},
		"disk.read_text": function()
		{
			return (fail("missing", "Not in the browser preview"));
		}
	};

	window.qp = {
		call: async function(command, args)
		{
			if (!commands[command])
				return (fail("unknown", "Unknown command"));

			return (commands[command](args || {}));
		},
		state: async function()
		{
			return ({
				glass: false,
				alpha: true,
				updated: null,
				version: "20.26.12.22",
				settings: read("settings", {glass: true, updates: true, language: "", windows: "en"}),
				gpu: read("gpu", 0),
				page: read("page", null),
				maximized: false,
				computer: "BROWSER",
				user: "preview"
			});
		},
		setting: async function(name, value)
		{
			const	settings = read("settings", {glass: true, updates: true, language: "", windows: "en"});

			if (name === "language")
				settings.language = value;
			else if (name === "gpu")
				write("gpu", Number(value));
			else
				settings[name] = value !== "0";

			write("settings", settings);
			return (window.qp.state());
		},
		graphics: async function()
		{
			return ({saving: "", fast: "", running: 0});
		},
		browse: async function(kind, title)
		{
			const	name = window.prompt(title + " (browser preview: a file name)", kind === "save" ? "Project.qplan.png" : "");

			if (!name)
				return (null);

			return ("C:\\Preview\\" + name);
		},
		pdf: async function()
		{
			/* THE BROWSER'S OWN PRINT WINDOW: "SAVE AS PDF" IS IN IT */
			if (typeof(window.qp_print) === "function")
				await window.qp_print();
			else
				window.print();

			return (ok(true));
		},
		update_check: async function()
		{
			return ({result: 0, tag: ""});
		}
	};

	if (!window.webview)
	{
		window.webview = {
			send: function() {},
			on: function(name, callback)
			{
				bridge.listeners[name] = callback;
			}
		};
	}

	document.documentElement.classList.add("preview");
}

/* ***************************** AI AGENTS ****************************** */

/*
** AN AI (CLAUDE, CURSOR ...) WORKS IN THE OPEN PROJECT, WHILE THE USER LETS IT
** (SETTINGS > AI). MAIN.C GIVES US WHAT IT ASKS, ONE TOOL AT A TIME (MODULES\AGENT.H;
** THE TOOLS AS THE AI SEES THEM ARE IN MODULES\AGENT_TOOLS.H), AND TAKES THE ANSWER.
**
** WHAT IT CHANGES GOES THE SAME WAY AS WHAT THE USER CHANGES: ONE STEP TO UNDO, SENT TO
** THE OTHERS IN THE SESSION, NOT SAVED UNTIL SOMEBODY SAVES. IT NEVER GETS A SECRET
** FIELD OR ANYTHING OF THE VAULT, CAN NOT SET THEM, AND CAN NOT MAKE COMMANDS.
*/
const	AGENT = {on: false, client: "AI", steps: [], line: Promise.resolve(), last: 0, timer: 0};
const	AGENT_PICTURES = {png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", webp: "image/webp"};
const	AGENT_PAPERS = ["pdf", "docx", "xlsx", "pptx", "txt", "csv"];
const	AGENT_CELL = 130; /* FROM ONE DEVICE'S LEFT EDGE TO THE NEXT ONE'S */
const	AGENT_CABLES = {network: "#4AA3FF", video: "#B98CFF", usb: "#3DD6C3", power: "#FF7A6B", audio: "#7ED957", other: "#A0A4AE", wireless: "#6FB7FF"};

/* AS THE SETTINGS SAY: THE WAY IN IS OPEN OR SHUT */
async function
	agent_apply()
{
	const	wanted = app.page.agent === true;

	if (wanted !== AGENT.on)
	{
		const	answer = await call(wanted ? "agent.start" : "agent.stop", {});

		if (answer.ok)
			AGENT.on = wanted;
		else
			toast_answer(answer);
	}

	agent_chip_draw(false);
	agent_cursor_draw();
}

/* THE SMALL SIGN IN THE TITLE BAR: AN AI MAY COME IN; LIT WHILE ONE WORKS */
function
	agent_chip_draw(working)
{
	const	chip = DOM.GET.ID("agent_chip");
	const	here = AGENT.last && Date.now() - AGENT.last < 600000;

	clearTimeout(AGENT.timer);
	chip.hidden = !AGENT.on;
	chip.classList.toggle("here", !!here);
	chip.classList.toggle("working", !!working);
	chip.title = here ? t(1649, AGENT.client) : t(1650);

	agent_here_draw();

	if (here)
		AGENT.timer = setTimeout(function() { agent_chip_draw(false); }, 60000);
}

/* WHAT WENT WRONG, SAID TO THE AI IN WORDS */
function
	agent_fail(text)
{
	const	error = new Error(text);

	error.agent = true;
	throw error;
}

/* THE "agent" EVENT: {id, call: {client, tool, args, started}}. ONE AFTER THE OTHER */
function
	agent_asked(message)
{
	AGENT.line = AGENT.line.then(function() { return (agent_work(message)); });
}

/* WHAT AN AI APP CALLS ITSELF, AS PEOPLE KNOW IT ("local-agent-mode-...": THE CLAUDE APP) */
function
	agent_name(name)
{
	if (/claude.*code/i.test(name))
		return ("Claude Code");

	if (/claude|anthropic|^local-agent-mode/i.test(name))
		return ("Claude");

	return (String(name || "").slice(0, 40) || "AI");
}

async function
	agent_work(message)
{
	const	asked = message.call || {};
	var		result;

	AGENT.client = agent_name(asked.client);
	AGENT.last = Date.now();
	agent_chip_draw(true);

	try
	{
		const	run = Object.prototype.hasOwnProperty.call(AGENT_TOOLS, asked.tool) ? AGENT_TOOLS[asked.tool] : null;

		if (!run)
			agent_fail("There is no tool " + asked.tool + ".");

		const	out = await run(asked.args || {}, !!asked.started);

		try
		{
			if (["get_object", "find_objects", "get_map", "see_map"].indexOf(asked.tool) >= 0)
				agent_looked(asked.tool, asked.args || {}, out);
		}
		catch (error) {}

		result = out.content ? out : {content: [{type: "text", text: JSON.stringify(out)}]};
	}
	catch (error)
	{
		result = {content: [{type: "text", text: error.agent ? error.message : "Quantum Plan could not do it: " + error}], isError: true};
	}

	await call("agent.answer", {id: message.id, text: JSON.stringify(result)});
	agent_chip_draw(false);
}

/* THERE IS A PROJECT, OR THE AI HEARS WHY NOT */
function
	agent_open()
{
	if (app.viewer)
		agent_fail("An object file is open by itself in Quantum Plan, not a project.");

	if (!app.doc)
		agent_fail("No project is open in Quantum Plan" + (app.locked_path ? ": it is locked, and only the user can unlock it there." : ". Call get_project for the ones the user opened lately, and open_project to open one."));
}

function
	agent_may_change()
{
	agent_open();

	if (app.page.agent_look)
		agent_fail("The user lets you look only, not change anything (Quantum Plan, Settings > AI).");

	if (app.readonly)
		agent_fail("The project is open read-only: nothing can be changed.");
}

/* --------------------------- FINDING THINGS ---------------------------- */

/* AN OBJECT FROM "$ref", ITS ID OR ITS EXACT NAME */
function
	agent_object(text, refs)
{
	const	key = String(text || "");
	const	id = refs && refs[key] ? refs[key] : key;

	if (app.doc.objects[id])
		return (app.doc.objects[id]);

	const	named = Object.keys(app.doc.objects).map(object_of).filter(function(one) { return (object_label(one).toLowerCase() === key.trim().toLowerCase()); });

	if (named.length === 1)
		return (named[0]);

	if (named.length)
		agent_fail(named.length + " objects are named \"" + key + "\": use an id. " + named.slice(0, 10).map(function(one) { return (one.id + " (" + one.type + ")"); }).join(", "));

	return (agent_fail("There is no object \"" + key + "\". find_objects gives their ids."));
}

/* A MAP FROM "$ref", ITS ID OR NAME; NOTHING: THE ONE ON THE SCREEN */
function
	agent_map(text, refs)
{
	if (text === null || typeof(text) === "undefined" || text === "")
		return (current_map());

	const	id = refs && refs[text] ? refs[text] : text;
	const	map = app.doc.maps.find(function(one) { return (one.id === id); }) || app.doc.maps.find(function(one) { return (one.name.toLowerCase() === String(text).trim().toLowerCase()); });

	return (map || agent_fail("There is no map \"" + text + "\". The maps are: " + app.doc.maps.map(function(one) { return (one.name + " (" + one.id + ")"); }).join(", ")));
}

/* {map, item} OF A FRAME, TEXT OR LINE; {map, link} OF A CABLE */
function
	agent_item(text, refs)
{
	const	id = refs && refs[text] ? refs[text] : text;
	const	map = app.doc.maps.find(function(one) { return (one.items.some(function(item) { return (item.id === id); })); });

	if (!map)
		agent_fail("There is no item \"" + text + "\". get_map gives the ids of frames, texts and lines.");

	return ({map: map, item: map.items.find(function(item) { return (item.id === id); })});
}

function
	agent_link(text, refs)
{
	const	id = refs && refs[text] ? refs[text] : text;
	const	map = app.doc.maps.find(function(one) { return (one.links.some(function(link) { return (link.id === id); })); });

	if (!map)
		agent_fail("There is no cable \"" + text + "\". get_map and get_object give their ids.");

	return ({map: map, link: map.links.find(function(link) { return (link.id === id); })});
}

/* WHERE AN OBJECT STANDS ON A MAP, OR NOTHING */
function
	agent_stand(object, map)
{
	return (map.items.find(function(item) { return (item.object === object.id); }));
}

/* THE ITEM AT A CABLE'S END, AS THE AI KNOWS IT: ITS OBJECT */
function
	agent_end(map, link, end)
{
	const	item = map.items.find(function(one) { return (one.id === link[end]); });
	const	object = item ? object_of(item.object) : null;

	return (object ? {object: object.id, name: object_label(object), port: link[end + "_port"] || null} : null);
}

/* AN OBJECT IN A LINE */
function
	agent_row(object)
{
	const	row = {id: object.id, name: object_label(object), type: object.type};
	const	sub = object_sub(object);
	const	parent = object_of(object.parent);
	const	maps = object_maps(object.id);

	if (sub)
		row.address = sub;

	if (parent)
		row.inside = object_label(parent) + " (" + parent.id + ")";

	if (rack_place_text(object))
		row.rack_unit = rack_place_text(object);

	if (maps.length)
		row.maps = maps.map(function(map) { return (map.name); });

	return (row);
}

/* ------------------------------ LOOKING ------------------------------- */

function
	agent_get_project()
{
	const	recent = (app.page.recent || []).map(function(one) { return ({name: one.name, path: one.path}); });
	const	counts = {};

	if (!app.doc)
		return ({open: false, locked: !!app.locked_path, recent: recent, hint: "open_project opens one of these. A protected one asks the user for its password on the PC."});

	Object.keys(app.doc.objects).forEach(function(id) { const type = app.doc.objects[id].type; counts[type] = (counts[type] || 0) + 1; });
	return ({
		open: true,
		name: app.doc.name,
		path: app.path || null,
		may_change: !app.readonly && !app.page.agent_look,
		unsaved_changes: !!app.dirty,
		language: app.lang,
		maps: app.doc.maps.map(function(map) { return ({id: map.id, name: map.name, objects: map.items.filter(function(item) { return (item.kind === "object"); }).length, cables: map.links.length, on_screen: map.id === app.map_id && app.view === "map"}); }),
		objects_by_type: counts,
		selected: selected_items().map(function(item) { return (item.kind === "object" ? agent_row(object_of(item.object)) : {item: item.id, kind: item.kind, name: item.label || ""}); }),
		expires_in_60_days: expiring_objects(60).slice(0, 30).map(function(one) { return ({object: one.object.id, name: object_label(one.object), what: local(one.field.label), date: one.value, days: one.days}); })
	});
}

/* A TYPE'S FIELD, AS THE AI HAS TO FILL IT */
function
	agent_field(field)
{
	const	row = {key: field.key, name: local(field.label), kind: field.type === "secret" ? "password (only the user can set it)" : field.type};

	if (field.options)
		row.options = field.options.map(function(one) { return (typeof(one) === "string" ? one : one.en); });

	if (os_is_field(field))
		row.write = "\"Windows 11 Pro 64-bit, auto update\" (then no version to keep), \"Windows 10 Pro 22H2 64-bit\", \"Windows 7 Professional SP1 64-bit\", \"Debian 13\", \"macOS 26 Tahoe\"" + os_own_list().map(function(one) { return (", \"" + one.name + (one.versions[0].free ? " " + one.versions[0].free : "") + "\""); }).join("");
	else if (host_is_field(field))
		row.write = "Letters A-Z, digits and - only; at most " + OS_HOST_WINDOWS + " on Windows, " + OS_HOST + " on others";

	return (row);
}

function
	agent_list_types(args)
{
	if (args.type)
	{
		const	type = app.types[args.type] || agent_fail("There is no type \"" + args.type + "\". list_types gives all.");

		return ({
			id: type.meta.id,
			name: local(type.meta.name),
			category: type.meta.category,
			variant_of: type.meta.variant_of || undefined,
			stands_on_maps: type.meta.placeable !== false,
			size: type.meta.size,
			brand_and_model: type.meta.model ? {brand: type.meta.model.brand, model: type.meta.model.model, same_on_every_one: variant_shared(type)} : undefined,
			own_to_this_project: !type.builtin,
			fields: type.meta.fields.map(agent_field),
			ports: (type.meta.ports || []).map(function(port) { return ({key: port.id + (port.count > 1 ? ":1 to " + port.id + ":" + port.count : ":1"), plug: connector_id(port.connector), direction: port.dir || "both", name: port.label ? local(port.label) : undefined}); }),
			can_go_inside_it: type.meta.group ? "anything" : type.meta.children,
			picture: {viewBox: type.view, svg: type.inner.replace(/ xmlns="[^"]*"/g, "").trim().slice(0, 12000)}
		});
	}

	const	list = app.type_list.filter(function(type) { return (!args.search || type_matches(type, args.search)); });

	return ({
		types: list.map(function(type) { return (type.meta.id + ": " + local(type.meta.name) + (type.meta.variant_of ? " (a variant of " + type.meta.variant_of + ")" : "") + (type.meta.placeable === false ? " (a part, goes inside something)" : "")); }),
		cables: args.search ? undefined : Object.keys(CONNECTORS).map(function(id) { return (id + ": " + local(CONNECTORS[id].name)); })
	});
}

/* THE WORDS AN OBJECT IS FOUND BY. NO SECRETS */
function
	agent_words(object)
{
	const	meta = type_of(object.type).meta;

	return (
		[object_label(object), object.type, meta.name.en, meta.name.tr, object.note]
			.concat(meta.fields.filter(function(field) { return (field.type !== "secret"); }).map(function(field) { const value = object.fields[field.key]; return ((field.type === "person" || field.type === "object") && object_of(value) ? object_label(object_of(value)) : value); }))
			.join(" ").toLowerCase()
	);
}

function
	agent_find_objects(args)
{
	agent_open();

	const	words = String(args.search || "").toLowerCase().split(/\s+/).filter(Boolean);
	const	map = args.map ? agent_map(args.map) : null;
	const	inside = args.inside ? agent_object(args.inside) : null;
	const	limit = Math.max(1, Math.min(200, Number(args.limit) || 50));
	const	from = Math.max(0, Number(args.offset) || 0);

	const	found = Object.keys(app.doc.objects).map(object_of).filter(
		function(object)
		{
			if (args.type && object.type !== args.type && type_root(object.type) !== args.type)
				return (false);

			if (map && !agent_stand(object, map))
				return (false);

			if (inside && object.parent !== inside.id)
				return (false);

			const	text = words.length ? agent_words(object) : "";

			return (words.every(function(word) { return (text.indexOf(word) >= 0); }));
		}
	);

	return ({found: found.length, objects: found.slice(from, from + limit).map(agent_row), more: found.length > from + limit || undefined});
}

function
	agent_get_object(args)
{
	agent_open();

	const	object = agent_object(args.object);
	const	meta = type_of(object.type).meta;
	const	fields = {};
	const	secrets = {};
	const	vault = vault_doc();
	const	row = agent_row(object);

	meta.fields.forEach(
		function(field)
		{
			const	value = object.fields[field.key];

			if (field.type === "secret")
				secrets[field.key] = (vault && vault.items.some(function(item) { return (item.id === "f:" + object.id + ":" + field.key); })) || value ? "filled in" : "empty";
			else if (typeof(value) !== "undefined" && value !== null && value !== "")
				fields[field.key] = (field.type === "person" || field.type === "object") && object_of(value) ? object_label(object_of(value)) + " (" + value + ")" : value;
		}
	);
	return (
		Object.assign(
			row,
			{
				type_name: local(meta.name),
				fields: fields,
				empty_fields: meta.fields.filter(function(field) { return (field.type !== "secret" && typeof(fields[field.key]) === "undefined"); }).map(function(field) { return (field.key); }),
				passwords: secrets,
				note: object.note || "",
				contains: object_children(object.id).map(function(one) { return ({id: one.id, name: object_label(one), type: one.type}); }),
				places: object_maps(object.id).map(function(map) { const item = agent_stand(object, map); return ({map: map.name, map_id: map.id, x: item.x, y: item.y, w: item.w, h: item.h}); }),
				ports: ports_of(object).map(
					function(port)
					{
						const	user = port_user(object.id, port.key, null);
						const	other = user ? agent_end(user.map, user.link, user.end === "from" ? "to" : "from") : null;

						return ({key: port.key, name: port_text(port), plug: port.connector, cable: user ? user.link.id : undefined, goes_to: other || undefined});
					}
				),
				cables_without_port: app.doc.maps.reduce(
					function(list, map)
					{
						const	item = agent_stand(object, map);

						return (list.concat(item ? map.links.filter(function(link) { return ((link.from === item.id && !link.from_port) || (link.to === item.id && !link.to_port)); }).map(function(link) { return ({cable: link.id, kind: link.kind, goes_to: agent_end(map, link, link.from === item.id ? "to" : "from")}); }) : []));
					},
					[]
				),
				service_log: log_sorted(object).slice(0, 10).map(function(entry) { return ({date: entry.at, title: entry.title, text: log_text(entry), photos: (entry.body || []).filter(function(part) { return (part.p); }).length || undefined}); }),
				history: (object.history || []).slice(-8).map(function(entry) { return (String(entry.at).slice(0, 10) + " " + history_text(entry)); }),
				photos: variant_list(object, "photos").length,
				files: variant_list(object, "files").filter(function(id) { return (app.doc.files[id]); }).map(function(id) { return ({id: id, name: app.doc.files[id].name, size: app.doc.files[id].size}); })
			}
		)
	);
}

function
	agent_get_map(args)
{
	agent_open();

	const	map = agent_map(args.map);
	const	rooms = map.items.filter(function(item) { return (item.kind === "room"); });
	const	tree = frame_tree(map);

	return ({
		id: map.id,
		name: map.name,
		area: bounds_of(map.items),
		frames: rooms.map(
			function(room)
			{
				return ({id: room.id, name: room.label || "", x: room.x, y: room.y, w: room.w, h: room.h, color: room.color, turned: room.rotate || undefined, in_frame: tree.inside[room.id] || undefined, holds: map.items.filter(function(item) { return (item.kind === "object" && frame_holds(room, item)); }).map(function(item) { return (item.object); })});
			}
		),
		objects: map.items.filter(function(item) { return (item.kind === "object" && object_of(item.object)); }).map(
			function(item)
			{
				const	object = object_of(item.object);
				const	row = {id: object.id, name: object_label(object), type: object.type, x: item.x, y: item.y, w: item.w, h: item.h};

				if (object_sub(object))
					row.address = object_sub(object);

				if (item.locked)
					row.locked = true;

				return (row);
			}
		),
		cables: map.links.map(function(link) { return ({id: link.id, kind: link.kind, other_plug: link.kind_b || undefined, from: agent_end(map, link, "from"), to: agent_end(map, link, "to"), text: link.label || undefined}); }),
		texts: map.items.filter(function(item) { return (item.kind === "text"); }).map(function(item) { return ({id: item.id, text: item.label || "", x: Math.round(item.x), y: Math.round(item.y), size: item.font || 16}); }),
		lines: map.items.filter(function(item) { return (item.kind === "draw"); }).map(function(item) { return ({id: item.id, name: item.label || undefined, x: Math.round(item.x), y: Math.round(item.y), w: Math.round(item.w), h: Math.round(item.h), points: item.points.length <= 6 ? item.points : undefined}); })
	});
}

/* ---------------------------- A PICTURE OF A MAP ----------------------- */

/* AN <svg> TEXT AS AN IMAGE. NOTHING OF THE PAGE'S STYLE GETS INTO IT: THE COLOUR GOES ALONG */
function
	agent_image(text)
{
	return (new Promise(
		function(resolve)
		{
			const	image = new Image();

			image.onload = function() { resolve(image); };
			image.onerror = function() { resolve(null); };
			image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text);
		}
	));
}

async function
	agent_see_map(args)
{
	agent_open();

	const	map = agent_map(args.map);
	const	bounds = bounds_of(map.items.map(function(item) { return (item.kind === "object" ? {x: item.x - 40, y: item.y - 10, w: item.w + 80, h: item.h + 46} : item); }));

	if (!bounds)
		agent_fail("The map \"" + map.name + "\" is empty.");

	const	area = {x: bounds.x - 40, y: bounds.y - 40, w: bounds.w + 80, h: bounds.h + 80};
	const	width = Math.max(400, Math.min(2000, Number(args.width) || 1200));
	const	scale = Math.min(width / area.w, 1600 / area.h, 2);
	const	canvas = document.createElement("canvas");
	const	context = canvas.getContext("2d");
	const	art = {};

	/* THE PICTURES FIRST, EACH KIND ONCE */
	await Promise.all(
		map.items.filter(function(item) { return (item.kind === "object" && object_of(item.object)); }).map(
			async function(item)
			{
				const	one = object_art(object_of(item.object));

				if (art[one.key])
					return ;

				art[one.key] = "coming";
				art[one.key] = await agent_image("<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" viewBox=\"" + one.view + "\" width=\"128\" height=\"128\" style=\"color: #E8EAF0\">" + one.inner + "</svg>");
			}
		)
	);
	canvas.width = Math.round(area.w * scale);
	canvas.height = Math.round(area.h * scale);
	context.fillStyle = "#1E2024";
	context.fillRect(0, 0, canvas.width, canvas.height);
	context.setTransform(scale, 0, 0, scale, -area.x * scale, -area.y * scale);
	context.lineJoin = "round";
	context.lineCap = "round";
	frame_tree(map).paint.forEach(
		function(room)
		{
			const	points = frame_points_world(room);

			context.beginPath();
			points.forEach(function(point) { context.lineTo(point.x, point.y); });
			context.closePath();
			context.strokeStyle = room.color || ROOM_COLORS[0];
			context.fillStyle = context.strokeStyle;
			context.globalAlpha = 0.07;
			context.fill();
			context.globalAlpha = 0.6;
			context.lineWidth = 1.5;
			context.stroke();
			context.globalAlpha = 1;
			context.font = "600 14px sans-serif";
			context.fillText((room.label || "").toUpperCase(), room.x + 16, room.y + 28);
		}
	);

	const	line_draw = function(item)
	{
		context.strokeStyle = item.color || "#C9CDD6";
		context.lineWidth = item.width || 2.5;
		context.stroke(new Path2D(draw_path(item.points)));
	};

	map.items.filter(function(item) { return (item.kind === "draw" && !item.over); }).forEach(line_draw);
	agent_on_map(
		map,
		function()
		{
			map.links.forEach(
				function(link)
				{
					const	a = link.from ? item_of(link.from) : null;
					const	b = link.to ? item_of(link.to) : null;
					const	route = (link.from && !a) || (link.to && !b) ? null : link_route(link, a, b);
					const	kind = connector_of(link.kind);

					if (!route)
						return ;

					context.strokeStyle = kind.custom ? kind.color : AGENT_CABLES[kind.group] || "#A0A4AE";
					context.lineWidth = 2.2;

					/* AS IN style.css: WIRELESS IN SHORT PIECES, A CABLE YOU MADE AS YOU MADE IT */
					context.setLineDash(kind.line === "dotted" ? [0.1, 4] : kind.line === "dashed" ? [7, 4] : connector_id(link.kind) === "vpn" ? [8, 5] : kind.group === "wireless" ? [2, 5] : []);
					context.stroke(new Path2D(route.d));
					context.setLineDash([]);

					if (link.label)
					{
						const	middle = route_middle(route.all);

						context.font = "11px sans-serif";
						context.textAlign = "center";
						context.fillStyle = "#1E2024";
						context.fillRect(middle.x - link.label.length * 3.1 - 5, middle.y - 9, link.label.length * 6.2 + 10, 18);
						context.fillStyle = "#C9CDD6";
						context.fillText(link.label, middle.x, middle.y + 4);
						context.textAlign = "left";
					}
				}
			);
		}
	);
	map.items.forEach(
		function(item)
		{
			const	object = item.kind === "object" ? object_of(item.object) : null;

			if (item.kind === "draw" && item.over)
				line_draw(item);

			if (item.kind === "text")
			{
				context.fillStyle = item.color || "#E8EAF0";
				context.font = (item.font || 16) + "px sans-serif";
				context.fillText(item.label || "", item.x, item.y + (item.font || 16));
			}

			if (!object)
				return ;

			const	image = art[object_art(object).key];
			const	name = object_map_name(object);

			if (image && image !== "coming")
				context.drawImage(image, item.x, item.y, item.w, item.h);

			context.textAlign = "center";
			context.fillStyle = "#E8EAF0";
			context.font = "12px sans-serif";
			context.fillText(name, item.x + item.w / 2, item.y + item.h + 16);
			context.fillStyle = "#9AA0AE";
			context.font = "10.5px sans-serif";
			context.fillText(object_sub(object), item.x + item.w / 2, item.y + item.h + (name ? 30 : 16));
			context.textAlign = "left";
		}
	);

	const	png = canvas.toDataURL("image/png");
	const	data = png.length < 900000 ? png : canvas.toDataURL("image/jpeg", 0.85);

	return ({
		content: [
			{type: "image", data: data.split(",")[1], mimeType: data.slice(5, data.indexOf(";"))},
			{type: "text", text: JSON.stringify({map: map.name, map_id: map.id, left: Math.round(area.x), top: Math.round(area.y), map_pixels_per_picture_pixel: Math.round(1000 / scale) / 1000})}
		]
	});
}

/* ------------------------------ CHANGING ------------------------------- */

/* THE EDITOR'S OWN FUNCTIONS WORK ON THE MAP ON THE SCREEN: ANOTHER ONE TAKES ITS PLACE FOR A MOMENT */
function
	agent_on_map(map, work)
{
	const	was = app.map_id;

	app.map_id = map.id;

	try
	{
		return (work());
	}
	finally
	{
		app.map_id = was;
	}
}

/* WHAT THE USER LOCKED STAYS WHERE AND WHAT IT IS */
function
	agent_not_locked(item, what)
{
	if (item && item.locked)
		agent_fail(what + " is locked: the user does not want it moved or deleted. Ask the user to unlock it.");
}

/* VALUES INTO AN OBJECT'S FIELDS, EACH AS ITS KIND WANTS IT */
/* A FIELD'S VALUE AS IT IS KEPT, OR WHY IT CAN'T BE */
function
	agent_value(field, given, state)
{
	const	key = field.key;
	var		value = given === null || typeof(given) === "undefined" ? "" : typeof(given) === "object" ? JSON.stringify(given) : String(given).trim();

	if (value && field.type === "date" && !/^\d{4}-(0\d|1[0-2])-([0-2]\d|3[01])$/.test(value))
		agent_fail("\"" + key + "\" is a date: YYYY-MM-DD, not \"" + value + "\".");

	if (value && field.type === "number" && !isFinite(Number(value)))
		agent_fail("\"" + key + "\" is a number, not \"" + value + "\".");

	if (value && (field.type === "person" || field.type === "object"))
		value = agent_object(value, state.refs).id;

	if (value && field.type === "select")
	{
		const	option = (field.options || []).find(function(one) { return ([typeof(one) === "string" ? one : one.en, local(one)].some(function(text) { return (String(text).toLowerCase() === value.toLowerCase()); })); });

		if (!option)
			agent_fail("\"" + key + "\" is one of: " + (field.options || []).map(function(one) { return (typeof(one) === "string" ? one : one.en); }).join(", "));

		value = typeof(option) === "string" ? option : option.en;
	}

	return (value.slice(0, 20000));
}

function
	agent_fields(object, values, state)
{
	const	meta = type_of(object.type).meta;

	if (typeof(values) !== "object" || values === null || Array.isArray(values))
		agent_fail("\"fields\" is an object: {\"key\": \"value\"}.");

	Object.keys(values).forEach(
		function(key)
		{
			const	field = meta.fields.find(function(one) { return (one.key === key); });
			var		value = values[key];

			if (!field)
				agent_fail("A " + object.type + " has no field \"" + key + "\". It has: " + meta.fields.filter(function(one) { return (one.type !== "secret"); }).map(function(one) { return (one.key); }).join(", "));

			if (field.type === "secret")
				agent_fail("\"" + key + "\" is a password: only the user can type it, in Quantum Plan.");

			value = agent_value(field, value, state);

			const	variant = variant_linked(object);

			if (variant && variant_shared(variant).indexOf(key) >= 0)
			{
				if (String(object.fields[key] || "") !== value)
				{
					variant_field_set(variant, key, value);
					state.notes.push("\"" + key + "\" of " + object_label(object) + " is shared by every " + local(variant.meta.name) + ": all of them changed.");
				}
			}
			else if (value === "")
				delete object.fields[key];
			else
				object.fields[key] = os_is_field(field) ? os_text(os_parse(value)) : value;
		}
	);

	/* AFTER ALL OF THEM: HOW LONG IT MAY BE DEPENDS ON THE SYSTEM, WHICH MAY COME WITH IT */
	if (values.hostname && meta.fields.some(host_is_field))
	{
		const	rule = host_rule(object);
		const	name = String(object.fields.hostname || "");

		if (host_clean(name) !== name || /^-|-$|^\d+$/.test(name) || name.length > rule.most)
			agent_fail("\"" + name + "\" can't be a hostname: letters A-Z, digits and - only, not at its ends, not only digits, at most " + rule.most + " characters" + (rule.name ? " on " + rule.name : "") + ".");
	}
}

/* AN OBJECT INTO ANOTHER ONE, OR OUT OF IT ("") */
function
	agent_inside(object, text, state)
{
	if (text === "" || text === null)
	{
		object_put_in(object, null);
		return ;
	}

	const	parent = agent_object(text, state.refs);
	const	meta = type_of(parent.type).meta;
	var		up = parent;

	while (up)
	{
		if (up === object)
			agent_fail(object_label(object) + " can not be inside itself.");

		up = object_of(up.parent);
	}

	if (!meta.group && meta.children.indexOf(object.type) < 0 && meta.children.indexOf(type_root(object.type)) < 0)
		agent_fail("A " + object.type + " does not go inside a " + parent.type + ". What does: " + (meta.children.join(", ") || "nothing"));

	object_put_in(object, parent.id);

	/* IN A RACK: THE HIGHEST FREE PLACE, UNTIL rack_unit SAYS WHICH */
	if (rack_is(parent) && !object.place)
		rack_put(rack_layout(parent), object, 0);
}

/* WHICH U OF ITS RACK: THE LOWEST IT TAKES */
function
	agent_rack_unit(object, value)
{
	const	rack = object_of(object.parent);
	const	place = Math.round(Number(value));
	const	high = rack_high(object);

	if (!rack_is(rack))
		agent_fail(object_label(object) + " is not in a rack cabinet: say which one with \"inside\".");

	delete object.place;

	const	layout = rack_layout(rack);

	for (var u = place; u < place + high; u++)
		if (layout.cells[u])
			agent_fail("U " + u + " of " + object_label(rack) + " is taken by " + object_label(layout.cells[u]) + ".");

	if (!(place >= 1) || place + high - 1 > layout.units)
		agent_fail(object_label(rack) + " has U 1 (the bottom) to " + layout.units + ", and " + object_label(object) + " is " + high + " U high.");

	object.place = place;
}

/* A PLACE NOTHING STANDS ON: IN A FRAME (IT GROWS WHEN IT IS FULL), ELSE UNDER WHAT IS ON THE MAP */
function
	agent_spot(map, size, room, state)
{
	const	taken = map.items.filter(function(item) { return (item.kind !== "room" && item.kind !== "draw"); });
	const	bounds = bounds_of(map.items);
	var		row;
	var		column;

	/* ONE EDIT FILLS ROWS FROM ONE PLACE; IT IS NOT LOOKED FOR AGAIN UNDER WHAT IT JUST PUT */
	if (!room && !state.spots[map.id])
		state.spots[map.id] = bounds ? {x: Math.round(bounds.x), y: Math.round(bounds.y + bounds.h + 70)} : {x: 0, y: 0};

	const	start = room ? {x: room.x + 34, y: room.y + 48} : state.spots[map.id];
	const	columns = room ? Math.max(1, Math.floor((room.w - 34) / AGENT_CELL)) : 8;

	for (row = 0; row < 400; row++)
	{
		for (column = 0; column < columns; column++)
		{
			const	spot = {x: Math.round(start.x + column * AGENT_CELL), y: Math.round(start.y + row * AGENT_CELL)};

			if (taken.some(function(item) { return (spot.x < item.x + item.w + 30 && item.x < spot.x + size[0] + 30 && spot.y < item.y + item.h + 40 && item.y < spot.y + size[1] + 40); }))
				continue ;

			if (room && spot.y + size[1] + 44 > room.y + room.h)
			{
				room.h = spot.y + size[1] + 48 - room.y;
				state.items[room.id] = true;
			}

			return (spot);
		}
	}

	return (start);
}

/* A NUMBER THE AI GAVE, OR null WHEN IT GAVE NONE */
function
	agent_number(value, what)
{
	if (value === null || typeof(value) === "undefined")
		return (null);

	if (!isFinite(Number(value)) || Math.abs(Number(value)) > 1000000)
		agent_fail("\"" + what + "\" is a number.");

	return (Math.round(Number(value) * 10) / 10);
}

function
	agent_colour(value)
{
	if (!/^#[0-9a-f]{6}$/i.test(String(value)))
		agent_fail("A colour is #RRGGBB, not \"" + value + "\".");

	return (String(value).toUpperCase());
}

/* STANDS AN OBJECT ON A MAP: WHERE THE AI SAID, OR AT A FREE PLACE */
function
	agent_put(object, op, state)
{
	const	room = op.frame ? agent_item(op.frame, state.refs) : null;
	const	map = room ? room.map : agent_map(op.map, state.refs);
	const	size = type_of(object.type).meta.size;
	const	x = agent_number(op.x, "x");
	const	y = agent_number(op.y, "y");
	const	old = agent_stand(object, map);

	if (room && room.item.kind !== "room")
		agent_fail("\"" + op.frame + "\" is not a frame.");

	agent_not_locked(old, object_label(object));

	const	spot = x === null || y === null ? agent_spot(map, size, room ? room.item : null, state) : {x: x, y: y};
	const	item = old || {id: uid(), kind: "object", object: object.id, x: 0, y: 0, w: agent_number(op.w, "w") || size[0], h: agent_number(op.h, "h") || size[1]};

	item.x = spot.x;
	item.y = spot.y;

	if (!old)
		map.items.push(item);

	state.items[item.id] = true;
	return (item);
}

/* A CABLE'S ENDS INTO THE PORTS THE AI SAID, THE REST INTO FREE ONES THAT FIT */
function
	agent_plug(link, op, state)
{
	["from", "to"].forEach(
		function(end)
		{
			const	wanted = op[end + "_port"];
			const	item = link[end] ? item_of(link[end]) : null;
			const	object = item ? object_of(item.object) : null;

			if (!wanted || !object)
				return ;

			const	port = port_find(object, wanted);

			if (!port)
				agent_fail(object_label(object) + " has no port \"" + wanted + "\". It has: " + (ports_of(object).map(function(one) { return (one.key); }).join(", ") || "none"));

			if (port_user(object.id, port.key, link))
				agent_fail("The port " + port.key + " of " + object_label(object) + " has a cable in it already.");

			if (!connector_fits(link_connector(link, end), port.connector))
			{
				if (end === "to")
					link.kind_b = port.connector;
				else
				{
					link.kind_b = link.kind_b || link.kind;
					link.kind = port.connector;
				}
			}

			link[end + "_port"] = port.key;
		}
	);

	if (link.kind_b === link.kind)
		delete link.kind_b;

	link_ports_auto(link);
	["from", "to"].forEach(
		function(end)
		{
			const	item = link[end] ? item_of(link[end]) : null;

			if (item && item.object && !link[end + "_port"] && connector_of(link.kind).plug && ports_of(object_of(item.object)).length)
				state.notes.push(object_label(object_of(item.object)) + " has no free " + link_connector(link, end) + " port: the cable ends on it without one.");
		}
	);
}

/* WHAT TWO THINGS ARE CONNECTED WITH WHEN THE AI DID NOT SAY: A PLUG BOTH HAVE A FREE PORT FOR */
function
	agent_kind(a, b)
{
	const	free = function(object) { return (ports_of(object).filter(function(port) { return (connector_of(port.connector).group !== "power" && !port_user(object.id, port.key, null)); }).map(function(port) { return (port.connector); })); };
	const	theirs = free(b);
	const	both = free(a).filter(function(id) { return (theirs.indexOf(id) >= 0); });

	return (both.indexOf("rj45") >= 0 || !both.length ? "rj45" : both[0]);
}

function
	agent_connector(value)
{
	const	id = String(value || "").toLowerCase();

	if (!CONNECTORS[id])
		agent_fail("There is no cable \"" + value + "\". There are: " + Object.keys(CONNECTORS).join(", "));

	return (id);
}

/* WHAT IT MADE GETS ITS NAME ("$pc1") */
function
	agent_made(state, op, id, what, name)
{
	if (op.ref)
	{
		const	key = "$" + String(op.ref).replace(/^\$/, "");

		if (state.refs[key])
			agent_fail("The ref \"" + key + "\" is used twice.");

		state.refs[key] = id;
	}

	state.made.push({ref: op.ref ? String(op.ref).replace(/^\$/, "") : undefined, what: what, id: id, name: name || undefined});
}

/* EVERY "do" OF edit_project */
const	AGENT_OPS = {
	add_object: function(op, state)
	{
		const	type_id = agent_type_id(op.type, state.refs);
		const	type = app.types[type_id];

		if (!type)
		{
			const	near = app.type_list.filter(function(one) { return (String(op.type || "").split(/[\s_]+/).some(function(word) { return (word.length > 2 && type_matches(one, word.slice(0, Math.max(3, Math.ceil(word.length * 0.6))))); })); }).map(function(one) { return (one.meta.id); });

			agent_fail("There is no type \"" + op.type + "\"." + (near.length ? " Maybe: " + near.slice(0, 12).join(", ") : " list_types gives all."));
		}

		if (type.meta.placeable === false && !op.inside)
			agent_fail("A " + op.type + " is a part: say what it is \"inside\".");

		const	object = object_new(type_id, null);

		if (typeof(op.name) === "string" && op.name.trim())
			object.name = op.name.trim().slice(0, 200);

		if (op.fields)
			agent_fields(object, op.fields, state);

		if (typeof(op.note) === "string")
			object.note = op.note;

		if (op.show_name === false)
			object.title_off = true;

		if (op.inside)
			agent_inside(object, op.inside, state);

		if (typeof(op.rack_unit) !== "undefined")
			agent_rack_unit(object, op.rack_unit);

		if (!op.inside || op.map || op.frame || typeof(op.x) === "number")
			agent_put(object, op, state);

		state.objects[object.id] = true;
		agent_made(state, op, object.id, "object", object_label(object));
	},
	update_object: function(op, state)
	{
		const	object = agent_object(op.object, state.refs);

		const	type_id = op.type ? agent_type_id(op.type, state.refs) : object.type;

		if (type_id !== object.type)
		{
			if (!app.types[type_id])
				agent_fail("There is no type \"" + op.type + "\".");

			object.type = type_id;

			/* ONE MODEL: WHAT IS THE SAME ON EVERY ONE COMES WITH IT */
			if (app.types[type_id].meta.model)
				variant_fields_push(app.types[type_id], object);

			variant_ports_fix(object);
		}

		if (typeof(op.name) === "string")
			object.name = op.name.trim().slice(0, 200);

		if (op.fields)
			agent_fields(object, op.fields, state);

		if (typeof(op.note) === "string")
			object.note = op.note;

		if (typeof(op.show_name) === "boolean")
		{
			if (op.show_name)
				delete object.title_off;
			else
				object.title_off = true;
		}

		if (typeof(op.inside) !== "undefined")
			agent_inside(object, op.inside, state);

		if (typeof(op.rack_unit) !== "undefined")
			agent_rack_unit(object, op.rack_unit);

		state.objects[object.id] = true;
	},
	place_object: function(op, state)
	{
		const	object = agent_object(op.object, state.refs);

		agent_put(object, op, state);
		state.objects[object.id] = true;
	},
	move: function(op, state)
	{
		const	object = op.object ? agent_object(op.object, state.refs) : null;
		const	map = object ? agent_map(op.map || (object_maps(object.id).length === 1 ? object_maps(object.id)[0].id : ""), state.refs) : null;
		const	found = object ? {map: map, item: agent_stand(object, map)} : agent_item(op.item, state.refs);
		const	item = found.item;

		if (!item)
			agent_fail(object_label(object) + " does not stand on the map \"" + found.map.name + "\": place_object puts it there.");

		agent_not_locked(item, item.label || (object ? object_label(object) : "It"));

		const	x = agent_number(op.x, "x");
		const	y = agent_number(op.y, "y");
		const	dx = x === null ? 0 : x - item.x;
		const	dy = y === null ? 0 : y - item.y;

		/* A FRAME TAKES ALONG WHAT IS IN IT, AS WHEN IT IS DRAGGED */
		if (item.kind === "room" && (dx || dy))
			agent_on_map(
				found.map,
				function()
				{
					const	inside = frame_contents([item], [item]);

					inside.items.forEach(function(one) { one.x += dx; one.y += dy; item_moved(one, dx, dy); state.items[one.id] = true; });
					inside.pivots.forEach(function(pivot) { pivot.link.points[pivot.index] = [pivot.x + dx, pivot.y + dy]; });
				}
			);

		item.x += dx;
		item.y += dy;
		item_moved(item, dx, dy);

		if (item.kind !== "draw" && item.kind !== "text")
		{
			item.w = Math.max(8, agent_number(op.w, "w") || item.w);
			item.h = Math.max(8, agent_number(op.h, "h") || item.h);
		}

		state.items[item.id] = true;
	},
	remove_from_map: function(op, state)
	{
		const	object = agent_object(op.object, state.refs);
		const	map = agent_map(op.map, state.refs);
		const	item = agent_stand(object, map);

		if (!item)
			agent_fail(object_label(object) + " does not stand on the map \"" + map.name + "\".");

		agent_not_locked(item, object_label(object));
		map.items = map.items.filter(function(one) { return (one !== item); });
		map.links = map.links.filter(function(link) { return (link.from !== item.id && link.to !== item.id); });
	},
	delete_object: function(op, state)
	{
		const	object = agent_object(op.object, state.refs);

		object_maps(object.id).forEach(function(map) { agent_not_locked(agent_stand(object, map), object_label(object)); });
		object_delete(object.id);
	},
	connect: function(op, state)
	{
		const	map = agent_map(op.map, state.refs);
		const	ends = ["from", "to"].map(
			function(end)
			{
				const	object = agent_object(op[end], state.refs);
				const	item = agent_stand(object, map);

				if (!item)
					agent_fail(object_label(object) + " does not stand on the map \"" + map.name + "\": a cable is between two things on one map.");

				return ({object: object, item: item});
			}
		);

		if (ends[0].item === ends[1].item)
			agent_fail("A cable goes from one thing to another one.");

		const	link = {id: uid(), from: ends[0].item.id, to: ends[1].item.id, kind: op.kind ? agent_connector(op.kind) : agent_kind(ends[0].object, ends[1].object), label: typeof(op.text) === "string" ? op.text.trim().slice(0, 200) : "", points: []};

		map.links.push(link);
		agent_on_map(map, function() { agent_plug(link, op, state); });
		state.links[link.id] = true;
		agent_made(state, op, link.id, "cable", object_label(ends[0].object) + " " + (link.from_port || "") + " > " + object_label(ends[1].object) + " " + (link.to_port || ""));
	},
	update_cable: function(op, state)
	{
		const	found = agent_link(op.cable, state.refs);
		const	link = found.link;

		if (typeof(op.text) === "string")
			link.label = op.text.trim().slice(0, 200);

		if (op.kind)
		{
			link.kind = agent_connector(op.kind);
			delete link.kind_b;
		}

		/* ANOTHER PLUG OR PORT: THE END IS FREE FIRST */
		["from", "to"].forEach(function(end) { if (op.kind || op[end + "_port"]) link[end + "_port"] = null; });

		if (op.kind || op.from_port || op.to_port)
			agent_on_map(found.map, function() { agent_plug(link, op, state); });

		state.links[link.id] = true;
	},
	delete_cable: function(op, state)
	{
		const	found = agent_link(op.cable, state.refs);

		found.map.links = found.map.links.filter(function(link) { return (link !== found.link); });
	},
	add_frame: function(op, state)
	{
		const	map = agent_map(op.map, state.refs);
		const	room = {id: uid(), kind: "room", x: 0, y: 0, w: 0, h: 0, label: typeof(op.name) === "string" ? op.name.trim().slice(0, 200) : t(135), color: op.color ? agent_colour(op.color) : ROOM_COLORS[0]};

		if (Array.isArray(op.around) && op.around.length)
		{
			const	box = bounds_of(op.around.map(function(one) { const object = agent_object(one, state.refs); return (agent_stand(object, map) || agent_fail(object_label(object) + " does not stand on the map \"" + map.name + "\".")); }));

			Object.assign(room, {x: box.x - 34, y: box.y - 48, w: box.w + 68, h: box.h + 96});
		}
		else
		{
			room.w = Math.max(24, agent_number(op.w, "w") || 440);
			room.h = Math.max(24, agent_number(op.h, "h") || 300);
			room.x = agent_number(op.x, "x");
			room.y = agent_number(op.y, "y");

			if (room.x === null || room.y === null)
			{
				const	box = bounds_of(map.items);

				/* NEXT TO WHAT IS ON THE MAP */
				room.x = box ? Math.round(box.x + box.w + 60) : 0;
				room.y = box ? Math.round(box.y) : 0;
			}
		}

		/* FRAMES GO UNDER EVERYTHING; A FRAME INSIDE A FRAME GOES OVER IT */
		map.items.splice(map.items.filter(function(item) { return (item.kind === "room"); }).length, 0, room);
		state.items[room.id] = true;
		agent_made(state, op, room.id, "frame", room.label);
	},
	add_text: function(op, state)
	{
		const	map = agent_map(op.map, state.refs);
		const	size = Math.max(6, Math.min(400, agent_number(op.size, "size") || 16));
		const	text = String(op.text || "").trim().slice(0, 2000);

		if (!text)
			agent_fail("add_text needs a \"text\".");

		const	item = {id: uid(), kind: "text", x: agent_number(op.x, "x"), y: agent_number(op.y, "y"), w: Math.round(text.length * size * 0.55), h: Math.round(size * 1.3), label: text, font: size};

		if (item.x === null || item.y === null)
			Object.assign(item, agent_spot(map, [item.w, item.h], null, state));

		if (op.color)
			item.color = agent_colour(op.color);

		map.items.push(item);
		state.items[item.id] = true;
		agent_made(state, op, item.id, "text", text.slice(0, 40));
	},
	add_line: function(op, state)
	{
		const	map = agent_map(op.map, state.refs);

		if (!Array.isArray(op.points) || op.points.length < 2 || op.points.length > 2000 || op.points.some(function(one) { return (!Array.isArray(one) || !isFinite(one[0]) || !isFinite(one[1])); }))
			agent_fail("add_line needs \"points\": [[x, y], [x, y], ...].");

		const	item = {id: uid(), kind: "draw", points: op.points.map(function(one) { return ([Number(one[0]), Number(one[1])]); }), width: Math.max(0.5, Math.min(60, agent_number(op.size, "size") || 2.5))};

		if (op.color)
			item.color = agent_colour(op.color);

		if (typeof(op.name) === "string")
			item.label = op.name.trim().slice(0, 200);

		draw_fit(item);
		map.items.push(item);
		state.items[item.id] = true;
		agent_made(state, op, item.id, "line", item.label);
	},
	update_item: function(op, state)
	{
		const	item = agent_item(op.item, state.refs).item;
		const	text = typeof(op.text) === "string" ? op.text : op.name;

		agent_not_locked(item, item.label || "It");

		if (item.kind === "object")
			agent_fail("This is an object: use update_object or move.");

		if (typeof(text) === "string")
			item.label = text.trim().slice(0, 2000);

		if (op.color)
			item.color = agent_colour(op.color);

		if (op.size && item.kind === "text")
			item.font = Math.max(6, Math.min(400, agent_number(op.size, "size")));

		state.items[item.id] = true;
	},
	delete_item: function(op, state)
	{
		const	found = agent_item(op.item, state.refs);

		agent_not_locked(found.item, found.item.label || "It");

		if (found.item.kind === "object")
			agent_fail("This is an object: use remove_from_map or delete_object.");

		found.map.items = found.map.items.filter(function(item) { return (item !== found.item); });
	},
	group: function(op, state)
	{
		const	id = uid();
		const	map = agent_map(op.map, state.refs);
		const	items = (Array.isArray(op.items) ? op.items : []).map(
			function(one)
			{
				const	key = state.refs[one] || one;

				return (map.items.find(function(item) { return (item.id === key); }) || agent_stand(agent_object(one, state.refs), map) || agent_fail("\"" + one + "\" does not stand on the map \"" + map.name + "\"."));
			}
		);

		if (items.length < 2)
			agent_fail("A group needs two \"items\" at least.");

		items.forEach(
			function(item)
			{
				item.group = id;
				delete item.group_name;

				if (typeof(op.name) === "string" && op.name.trim())
					item.group_name = op.name.trim().slice(0, 200);

				state.items[item.id] = true;
			}
		);
	},
	add_map: function(op, state)
	{
		const	map = {id: uid(), name: String(op.name || "").trim().slice(0, 200) || t(167, app.doc.maps.length + 1), kind: "floor", items: [], links: []};

		app.doc.maps.push(map);
		agent_made(state, op, map.id, "map", map.name);
	},
	rename_map: function(op, state)
	{
		const	map = agent_map(op.map, state.refs);

		map.name = String(op.name || "").trim().slice(0, 200) || agent_fail("A map needs a \"name\".");
	},
	delete_map: function(op, state)
	{
		if (!op.map)
			agent_fail("Say which \"map\".");

		const	map = agent_map(op.map, state.refs);

		if (app.doc.maps.length < 2)
			agent_fail("The last map can not be deleted.");

		app.doc.maps = app.doc.maps.filter(function(one) { return (one !== map); });

		if (state.map === map.id)
			state.map = app.doc.maps[0].id;

		app.map_id = state.map;
	},
	add_log: function(op, state)
	{
		const	object = agent_object(op.object, state.refs);

		agent_log(object, op.name, op.text, op.date, []);
		state.objects[object.id] = true;
	},
	add_note: function(op, state)
	{
		const	entry = {id: uid(), title: "", text: "", file: null, links: [], created: now_text(), modified: now_text()};

		if (!String(op.name || "").trim())
			agent_fail("A note needs a name.");

		agent_paper_set(entry, op, state);
		app.doc.drawer.push(entry);
		agent_made(state, op, entry.id, "note", entry.title);
	},
	update_document: function(op, state)
	{
		agent_paper_set(agent_paper(op.document, state.refs), op, state);
	},
	add_type: function(op, state)
	{
		agent_type_add(op, state);
	},
	update_type: function(op, state)
	{
		agent_type_change(op, state);
	}
};

/* ------------------------------ THE DRAWER ------------------------------ */

const	AGENT_TEXT_MOST = 60000; /* LETTERS OF A DOCUMENT IN ONE ANSWER */

/* A NOTE OR DOCUMENT OF THE DRAWER FROM "$ref", ITS ID OR ITS NAME */
function
	agent_paper(text, refs)
{
	const	key = String(text || "");
	const	id = refs && refs[key] ? refs[key] : key;
	const	named = app.doc.drawer.filter(function(one) { return (one.id === id || String(one.title || "").toLowerCase() === key.trim().toLowerCase()); });

	if (named.length === 1)
		return (named[0]);

	if (named.length)
		agent_fail(named.length + " documents are named \"" + key + "\": use an id. " + named.slice(0, 10).map(function(one) { return (one.id); }).join(", "));

	return (agent_fail("There is no document \"" + key + "\" in the Drawer. read_drawer without arguments lists them."));
}

/* WHAT AN AI WRITES IN ONE. WHAT IT DOES NOT NAME STAYS */
function
	agent_paper_set(entry, op, state)
{
	if (typeof(op.name) === "string" && op.name.trim())
		entry.title = op.name.trim().slice(0, 200);

	if (typeof(op.text) === "string")
		entry.text = op.text.slice(0, 200000);

	if (typeof(op.group) === "string" && op.group.trim())
		entry.group = op.group.trim().slice(0, 200);
	else if (typeof(op.group) === "string" || op.group === null)
		delete entry.group;

	if (op.date && !/^\d{4}-(0\d|1[0-2])-([0-2]\d|3[01])$/.test(op.date))
		agent_fail("The date is YYYY-MM-DD, not \"" + op.date + "\".");

	if (op.date)
		entry.date = op.date;
	else if (op.date === "" || op.date === null)
		delete entry.date;

	if (Array.isArray(op.about))
		entry.links = unique_list(op.about.map(function(one) { return (agent_object(one, state.refs).id); }));

	/* PUTTING IT INTO A GROUP IS NOT A CHANGE OF WHAT IT SAYS */
	if (typeof(op.name) === "string" || typeof(op.text) === "string")
		entry.modified = now_text();
}

/* {text} OR {picture, kind} OF A FILE IN THE PROJECT, OR {why} IT CAN'T BE READ */
async function
	agent_file_read(file)
{
	const	ending = file.name.split(".").pop().toLowerCase();

	if (file.size > 40 * 1024 * 1024)
		return ({why: "It is too big to read here (" + size_text(file.size) + ")."});

	const	answer = await call("file.read", {id: file.id});

	if (!answer.ok)
		return ({why: "It could not be read: " + answer.error});

	if (AGENT_PICTURES[ending])
	{
		const	small = await photo_shrink(answer.data, AGENT_PICTURES[ending]);

		return (small ? {picture: small, kind: "image/jpeg"} : {why: "It is not a picture."});
	}

	const	text = await paper_text(file.name, Uint8Array.from(atob(answer.data), function(letter) { return (letter.charCodeAt(0)); }));

	return (text === null ? {why: "The words of a ." + ending + " file can not be read here. Ask the user to give it to you directly."} : {text: text});
}

/* THE LIST OF THE DRAWER, OR ONE OF IT WITH ALL ITS WORDS */
async function
	agent_read_drawer(args)
{
	agent_open();

	const	about = function(entry) { return ((entry.links || []).map(object_of).filter(Boolean).map(function(object) { return ({id: object.id, name: object_label(object)}); })); };
	const	file_row = function(file) { return (file ? {name: file.name, size: file.size} : undefined); };

	if (!args.document)
	{
		const	words = String(args.search || "").toLowerCase().split(/\s+/).filter(Boolean);

		return ({
			documents: app.doc.drawer
				.filter(function(entry) { const text = drawer_words(entry); return (words.every(function(word) { return (text.indexOf(word) >= 0); })); })
				.sort(function(a, b) { return (drawer_day(b).localeCompare(drawer_day(a))); })
				.slice(0, 300)
				.map(function(entry) { return ({id: entry.id, name: entry.title, group: entry.group || undefined, date: entry.date, changed: String(entry.modified).slice(0, 10), file: file_row(app.doc.files[entry.file]), note: String(entry.text || "").slice(0, 200) || undefined, about: about(entry).length ? about(entry) : undefined}); }),
			groups: drawer_groups()
		});
	}

	/* A FILE OF AN OBJECT (get_object GIVES THEIR IDS) CAN BE READ TOO */
	const	owner = app.doc.files[args.document] ? Object.keys(app.doc.objects).map(object_of).find(function(object) { return (variant_list(object, "files").indexOf(args.document) >= 0); }) : null;
	const	entry = owner ? {id: args.document, title: app.doc.files[args.document].name, file: args.document, links: [owner.id], modified: app.doc.files[args.document].added || ""} : agent_paper(args.document);
	const	file = entry.file ? app.doc.files[entry.file] : null;
	const	read = file ? await agent_file_read(file) : {};
	const	whole = [entry.text || "", read.text || ""].filter(Boolean).join("\n\n");
	const	from = Math.max(0, Number(args.offset) || 0);
	const	info = {
		id: entry.id,
		name: entry.title,
		group: entry.group,
		in_the_same_group: entry.group ? drawer_group(entry.group).filter(function(one) { return (one !== entry); }).map(function(one) { return ({id: one.id, name: one.title}); }) : undefined,
		date: entry.date,
		changed: String(entry.modified).slice(0, 10),
		file: file_row(file),
		file_not_read: read.why,
		about: about(entry),
		text: whole.slice(from, from + AGENT_TEXT_MOST),
		more: whole.length > from + AGENT_TEXT_MOST ? "The text goes on: offset " + (from + AGENT_TEXT_MOST) + " of " + whole.length : undefined
	};

	if (read.picture)
		return ({content: [{type: "image", data: read.picture, mimeType: read.kind}, {type: "text", text: JSON.stringify(info)}]});

	return (info);
}

/* ------------------------------ THE CATALOG ----------------------------- */

/* A TYPE'S ID FROM "$ref", ITS ID OR ITS NAME; AS IT IS WHEN THERE IS NONE */
function
	agent_type_id(text, refs)
{
	const	key = String(text || "");

	if (refs && refs[key])
		return (refs[key]);

	if (app.types[key])
		return (key);

	const	named = app.type_list.filter(function(type) { return ([type.meta.name.en, type.meta.name.tr].some(function(name) { return (String(name || "").toLowerCase() === key.trim().toLowerCase()); })); });

	return (named.length === 1 ? named[0].meta.id : key);
}

/*
** A PICTURE AN AI DREW: ONLY SHAPES AND THEIR LOOKS. IT GOES INTO THE PAGE AS IT IS, SO WHAT
** IS NOT IN THESE LISTS IS NOT LET IN AT ALL (svg_clean, FOR FILES, ONLY TAKES OUT WHAT IS KNOWN
** TO BE BAD): NO SCRIPT, NO LINK, NO PICTURE FROM SOMEWHERE ELSE, NO CLASS OF THE PAGE.
*/
const	AGENT_SHAPES = ["g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text", "tspan"];
const	AGENT_LOOKS = [
	"fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-opacity",
	"opacity", "font-size", "font-weight", "font-family", "letter-spacing", "text-anchor"
];
const	AGENT_PLACES = ["d", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "dx", "dy", "width", "height", "points", "transform", "style"];

function
	agent_drawing(text, state)
{
	const	bare = String(text || "").replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->/gi, "").trim();
	const	whole = /^<svg[\s>]/i.test(bare) ? (/^<svg[^>]*\sxmlns=/i.test(bare) ? bare : bare.replace(/^<svg/i, "<svg xmlns=\"http://www.w3.org/2000/svg\"")) : "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\">" + bare + "</svg>";

	if (whole.length > 30000)
		agent_fail("The picture is too long: an icon of some 5 to 20 shapes is enough.");

	const	parsed = new DOMParser().parseFromString(whole, "image/svg+xml");
	const	root = parsed.documentElement;
	const	view = (root.getAttribute("viewBox") || "0 0 64 64").trim();

	if (parsed.querySelector("parsererror") || root.tagName.toLowerCase() !== "svg")
		agent_fail("The picture is not valid SVG.");

	if (!/^-?[\d.]+(?:[\s,]+-?[\d.]+){3}$/.test(view))
		agent_fail("The picture's viewBox is four numbers: 0 0 64 64.");

	root.querySelectorAll("title, desc, metadata").forEach(function(node) { node.remove(); });

	const	shapes = Array.prototype.slice.call(root.querySelectorAll("*"));

	shapes.forEach(
		function(node)
		{
			if (AGENT_SHAPES.indexOf(node.tagName) < 0)
				agent_fail("<" + node.tagName + "> can not be in a picture. Only: " + AGENT_SHAPES.join(", ") + ".");

			Array.prototype.slice.call(node.attributes).forEach(
				function(one)
				{
					if (/url\s*\(|javascript:|expression|@|\\|</i.test(one.value))
						agent_fail("\"" + one.name + "\" of a <" + node.tagName + "> points somewhere else: only plain values.");

					if (AGENT_LOOKS.indexOf(one.name) < 0 && AGENT_PLACES.indexOf(one.name) < 0)
						node.removeAttribute(one.name);
				}
			);

			if (node.hasAttribute("style"))
				node.setAttribute("style", node.getAttribute("style").split(";").map(function(rule) { return (rule.trim()); }).filter(function(rule) { return (AGENT_LOOKS.indexOf(rule.split(":")[0].trim()) >= 0); }).join("; "));
		}
	);

	if (!shapes.some(function(node) { return (node.tagName !== "g"); }))
		agent_fail("There is nothing drawn in the picture.");

	/* THE LINES OF EVERY OTHER ICON, UNLESS IT SAYS OTHERWISE */
	const	look = {fill: "none", stroke: "currentColor", "stroke-width": "2.5", "stroke-linecap": "round", "stroke-linejoin": "round"};
	const	picture = {
		view: view,
		inner: "<g " + Object.keys(look).map(function(name) { const own = root.getAttribute(name); return (name + "=\"" + (own && /^[\w#.%(), -]+$/.test(own) && !/url/i.test(own) ? own : look[name]) + "\""); }).join(" ") + ">" + root.innerHTML.replace(/ xmlns="[^"]*"/g, "") + "</g>"
	};

	agent_drawing_look(picture, state);
	return (picture);
}

/* IS IT IN ITS BOX, AND AS BIG AS THE OTHERS: THE AI HEARS IT, NOTHING IS REFUSED */
function
	agent_drawing_look(picture, state)
{
	const	view = picture.view.split(/[\s,]+/).map(Number);
	const	probe = document.createElementNS("http://www.w3.org/2000/svg", "svg");

	probe.setAttribute("viewBox", picture.view);
	probe.setAttribute("width", "64");
	probe.setAttribute("height", "64");
	probe.style.cssText = "position: fixed; left: -999px; top: 0; visibility: hidden;";
	probe.innerHTML = picture.inner;
	document.body.appendChild(probe);

	const	box = probe.firstChild.getBBox();

	probe.remove();

	if (box.x < view[0] - 0.5 || box.y < view[1] - 0.5 || box.x + box.width > view[0] + view[2] + 0.5 || box.y + box.height > view[1] + view[3] + 0.5)
		state.notes.push("The picture goes out of its box (viewBox " + picture.view + "): what is outside is cut off. It takes x " + Math.round(box.x) + " to " + Math.round(box.x + box.width) + ", y " + Math.round(box.y) + " to " + Math.round(box.y + box.height) + ".");
	else if (Math.max(box.width / view[2], box.height / view[3]) < 0.6)
		state.notes.push("The picture is small: the other icons fill about 52 of the 64 units.");
}

/* ITS PORTS FROM [{plug, count, direction, name, name_tr}]. ONE THE TYPE HAD KEEPS ITS KEY, SO CABLES IN IT STAY */
function
	agent_type_ports(list, before)
{
	const	left = (before || []).slice();
	const	used = {};

	if (!Array.isArray(list) || list.length > 40)
		agent_fail("\"ports\" is a list: [{\"plug\": \"rj45\", \"count\": 4}, ...].");

	return (
		list.map(
			function(one)
			{
				const	plug = agent_connector(one && one.plug);
				const	at = left.findIndex(function(old) { return (connector_id(old.connector) === plug); });
				const	old = at >= 0 ? left.splice(at, 1)[0] : null;
				const	port = {id: old ? old.id : plug, connector: plug, dir: ["in", "out", "both"].indexOf(one.direction) >= 0 ? one.direction : old ? old.dir || "both" : "both", count: clamp(Math.round(Number(one.count) || 1), 1, 64)};
				var		number = 2;

				while (used[port.id] || (!old && (before || []).some(function(other) { return (other.id === port.id); })))
					port.id = plug + "_" + number++;

				used[port.id] = true;

				if (one.name)
					port.label = {en: String(one.name).slice(0, 80), tr: String(one.name_tr || one.name).slice(0, 80)};
				else if (old && old.label)
					port.label = old.label;

				return (port);
			}
		)
	);
}

/* WHAT add_type AND update_type HAVE IN COMMON: NAME, PICTURE, SIZE, PORTS, FIELDS */
function
	agent_type_set(meta, op, state)
{
	if (typeof(op.name) === "string" && op.name.trim())
		meta.name = {en: op.name.trim().slice(0, 100), tr: String(op.name_tr || op.name).trim().slice(0, 100)};
	else if (op.name_tr)
		meta.name.tr = String(op.name_tr).trim().slice(0, 100);

	if (op.w || op.h)
		meta.size = [clamp(Math.round(Number(op.w || op.h) || 64), 16, 640), clamp(Math.round(Number(op.h || op.w) || 64), 16, 640)];

	if (typeof(op.ports) !== "undefined")
		meta.ports = agent_type_ports(op.ports, meta.ports);

	(Array.isArray(op.new_fields) ? op.new_fields : []).slice(0, 40).forEach(
		function(one)
		{
			const	name = String((one && one.name) || "").trim().slice(0, 80);
			const	kind = one && one.kind ? one.kind : "text";
			const	base = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32) || "field";
			var		key = base;
			var		number = 2;

			if (!name)
				agent_fail("A new field needs a \"name\".");

			if (TE_FIELD_KINDS.indexOf(kind) < 0)
				agent_fail("The kind of the field \"" + name + "\" is one of: " + TE_FIELD_KINDS.join(", ") + ".");

			if (kind === "select" && !(Array.isArray(one.options) && one.options.length))
				agent_fail("The field \"" + name + "\" is a select: give its \"options\".");

			if (meta.fields.some(function(field) { return (String(field.label && field.label.en).toLowerCase() === name.toLowerCase()); }))
				agent_fail("It has a field \"" + name + "\" already.");

			while (meta.fields.some(function(field) { return (field.key === key); }))
				key = base + "_" + number++;

			meta.fields.push({key: key, label: {en: name, tr: String(one.name_tr || name).trim().slice(0, 80)}, type: kind, options: kind === "select" ? one.options.map(String).slice(0, 60) : undefined});
		}
	);

	/* A VALUE HERE IS EVERY ONE'S: WHAT EACH DEVICE HAS FOR ITSELF IS SET ON THE DEVICE */
	Object.keys(op.fields || {}).forEach(
		function(key)
		{
			const	field = meta.fields.find(function(one) { return (one.key === key); });

			if (!field)
				agent_fail("It has no field \"" + key + "\". It has: " + meta.fields.map(function(one) { return (one.key); }).join(", "));

			if (!field_sharable(field))
				agent_fail("\"" + key + "\" is different on every device: set it on the object, not in the catalog.");

			const	value = agent_value(field, op.fields[key], state);

			field.default = value || undefined;

			if (meta.model)
			{
				if (key === "brand" || key === "model")
					meta.model[key] = value;
				else
					meta.shared = unique_list((meta.shared || ["brand", "model"]).concat([key])).filter(function(one) { return (value || one !== key); });
			}
		}
	);
}

/* INTO THE PROJECT, CHECKED LIKE A FILE THAT IS IMPORTED */
function
	agent_type_keep(meta, picture)
{
	const	text = type_text(meta, picture);

	if (!type_parse(text))
		agent_fail("That can not be a type.");

	app.doc.types[meta.id] = text;
	types_load();

	/* ONE OF ANOTHER KIND WITH THIS BRAND AND MODEL WOULD NEVER BE CHOSEN */
	const	model = app.types[meta.id].meta.model;
	const	key = model ? model_key(model.brand, model.model) : "";
	const	same = key ? app.type_list.find(function(type) { return (type.meta.id !== meta.id && type.meta.model && type.meta.variant_of === meta.variant_of && model_key(type.meta.model.brand, type.meta.model.model) === key); }) : null;

	if (same)
		agent_fail("\"" + same.meta.id + "\" is this brand and model already.");
}

function
	agent_type_add(op, state)
{
	const	given = op.variant_of ? app.types[agent_type_id(op.variant_of, state.refs)] : null;
	const	root = given ? app.types[type_root(given.meta.id)] : null;

	/* A VARIANT OF ONE MODEL IS NOT LIKE THAT MODEL: IT STARTS FROM THE TYPE ITSELF */
	const	base = given && given.meta.model ? root : given;
	var		meta;

	if (op.variant_of && !given)
		agent_fail("There is no type \"" + op.variant_of + "\". list_types gives all.");

	if (!String(op.name || "").trim())
		agent_fail("A type needs a name, such as its brand and model.");

	if (base)
	{
		meta = JSON.parse(JSON.stringify(base.meta));
		meta.variant_of = root.meta.id;
		["children_since", "model", "shared", "photos", "files", "ports_off", "retired"].forEach(function(key) { delete meta[key]; });

		if (!meta.group && VARIANT_SKIP.indexOf(meta.category) < 0)
		{
			const	brand = meta.fields.find(function(field) { return (field.key === "brand"); });

			meta.model = {brand: brand && brand.default ? String(brand.default) : "", model: ""};
			meta.shared = ["brand", "model"];
			meta.photos = [];
			meta.files = [];
			meta.from_type = base.meta.id;
		}
	}
	else
	{
		if (CATEGORIES.indexOf(op.category) < 0)
			agent_fail("A new kind of thing needs a \"category\": " + CATEGORIES.join(", ") + ". A brand or model of something that is there: \"variant_of\".");

		if (!op.picture)
			agent_fail("A new kind of thing needs a \"picture\".");

		meta = {
			category: op.category,
			placeable: op.category !== "components",
			size: [64, 64],
			dblclick: "window",
			fields: [
				{key: "brand", label: {en: "Brand", tr: "Marka"}, type: "text"},
				{key: "model", label: {en: "Model", tr: "Model"}, type: "text"},
				{key: "serial", label: {en: "Serial number", tr: "Seri numarası"}, type: "text"},
				{key: "location", label: {en: "Where exactly", tr: "Tam yeri"}, type: "text"}
			],
			children: [],
			actions: []
		};
	}

	agent_type_set(meta, op, state);
	meta.id = type_id_from(meta.name.en);
	agent_type_keep(meta, op.picture ? agent_drawing(op.picture, state) : {view: base.view, inner: base.inner});
	agent_made(state, op, meta.id, "type", meta.name.en);

	/* THOSE OF THIS BRAND AND MODEL THAT ARE THERE BECOME IT (variant_auto, AT THE END) */
	const	found = Object.keys(app.doc.objects).map(object_of).filter(function(object) { const match = variant_match(object); return (match && match.meta.id === meta.id && object.variant_off !== meta.id); });

	if (found.length)
		state.notes.push(found.length + " in the project have this brand and model, they are linked to it now: " + found.slice(0, 20).map(object_label).join(", ") + ".");
}

function
	agent_type_change(op, state)
{
	const	id = agent_type_id(op.type, state.refs);
	const	type = app.types[id] || agent_fail("There is no type \"" + op.type + "\". list_types gives all.");
	const	meta = JSON.parse(JSON.stringify(type.meta));

	if (type.builtin)
		state.notes.push("\"" + id + "\" is built in: this project has its own copy of it from now on.");

	agent_type_set(meta, op, state);
	agent_type_keep(meta, op.picture ? agent_drawing(op.picture, state) : {view: type.view, inner: type.inner});
	variant_objects(id).forEach(
		function(object)
		{
			if (meta.model)
				variant_fields_push(app.types[id], object);

			if (typeof(op.ports) !== "undefined")
				variant_ports_fix(object);
		}
	);
}

/* THE ICONS OF SOME TYPES SIDE BY SIDE: BIG, AND AS SMALL AS ON A MAP */
async function
	agent_see_type(args)
{
	const	ids = (Array.isArray(args.types) ? args.types : [args.types]).filter(Boolean).slice(0, 12).map(function(one) { return (agent_type_id(one)); });
	const	across = Math.min(4, ids.length);
	const	canvas = document.createElement("canvas");
	const	context = canvas.getContext("2d");

	if (!ids.length)
		agent_fail("\"types\" is a list of type ids.");

	ids.forEach(function(id) { if (!app.types[id]) agent_fail("There is no type \"" + id + "\". list_types gives all."); });
	canvas.width = across * 260;
	canvas.height = Math.ceil(ids.length / across) * 260;
	context.fillStyle = "#1E2024";
	context.fillRect(0, 0, canvas.width, canvas.height);
	context.textAlign = "center";

	for (let index = 0; index < ids.length; index++)
	{
		const	type = app.types[ids[index]];
		const	x = (index % across) * 260;
		const	y = Math.floor(index / across) * 260;
		const	image = await agent_image("<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" viewBox=\"" + type.view + "\" width=\"320\" height=\"320\" style=\"color: #E8EAF0\">" + type.inner + "</svg>");

		if (image)
		{
			context.drawImage(image, x + 14, y + 24, 164, 164);
			context.drawImage(image, x + 188, y + 74, 64, 64);
		}

		context.fillStyle = "#C9CDD6";
		context.font = "13px sans-serif";
		context.fillText(local(type.meta.name).slice(0, 34), x + 130, y + 226);
	}

	return ({content: [{type: "image", data: canvas.toDataURL("image/png").split(",")[1], mimeType: "image/png"}, {type: "text", text: JSON.stringify({types: ids})}]});
}

/* A LINE IN AN OBJECT'S SERVICE LOG */
function
	agent_log(object, title, text, date, photos)
{
	if (!String(title || "").trim())
		agent_fail("A service log line needs a title: what was done.");

	if (date && !/^\d{4}-(0\d|1[0-2])-([0-2]\d|3[01])$/.test(date))
		agent_fail("The date is YYYY-MM-DD, not \"" + date + "\".");

	object.log = (object.log || []).concat([{id: uid(), at: date || today_text(), title: String(title).trim().slice(0, 200), body: (text ? [{t: String(text).slice(0, 20000)}] : []).concat(photos.map(function(id) { return ({p: id}); }))}]);
}

/*
** ALL OF work IS ONE STEP, OR NOTHING OF IT: WHAT FAILS IN THE MIDDLE PUTS EVERYTHING
** BACK. THE USER MAY BE TYPING OR DRAGGING MEANWHILE: sync_redraw WAITS FOR THAT.
*/
function
	agent_step(title, work)
{
	const	state = {refs: {}, made: [], notes: [], items: {}, objects: {}, links: {}, spots: {}, acts: [], shown: {}, done: {}, map: app.map_id};
	const	undo_was = app.undo.slice();
	const	redo_was = app.redo;

	history_keep();

	const	kept = app.undo[app.undo.length - 1];

	try
	{
		work(state);
	}
	catch (error)
	{
		app.doc = JSON.parse(kept).doc;
		app.map_id = JSON.parse(kept).map;
		app.undo = undo_was;
		app.redo = redo_was;
		types_load();
		editor_selection_clean();
		sync_redraw();
		throw error;
	}

	Object.keys(state.objects).forEach(function(id) { if (object_of(id)) agent_note(object_of(id)); });
	variant_auto();
	types_load();
	editor_selection_clean();
	mark_dirty();
	sync_redraw();
	AGENT.steps = AGENT.steps.concat([kept]).slice(-20);

	/* ONLY WHAT IS SEEN: IT MUST NEVER BREAK WHAT WAS DONE */
	try
	{
		agent_play(state.acts);
	}
	catch (error) {}

	toast(t(1651, AGENT.client, String(title || "").slice(0, 160) || t(1652)), "agent");
	return (state);
}

/* A LINE IN THE OBJECT'S HISTORY. SEVERAL STEPS IN A ROW ARE ONE LINE, NOT TEN */
function
	agent_note(object)
{
	const	last = (object.history || [])[(object.history || []).length - 1];

	if (last && last.text === "ai:" + AGENT.client && Date.now() - new Date(last.at).getTime() < 600000)
		last.at = now_text();
	else
		object_note_history(object, "ai:" + AGENT.client);
}

/* ------------------------ SEEING IT AT WORK --------------------------- */

/*
** IT IS HERE LIKE SOMEBODY ELSE ON ANOTHER PC WOULD BE: ITS NAME AT THE TOP LEFT, AND
** A CURSOR OF ITS OWN ON THE MAP. ITS CHANGES ARE IN THE PROJECT AT ONCE; WHAT IS SEEN
** IS SLOWER: THE CURSOR GOES FROM ONE THING TO THE NEXT, WHAT IS NEW APPEARS AS IT GETS
** THERE, A CABLE DRAWS ITSELF. A CLICK ON ITS NAME: OUR MAP GOES WHERE IT GOES, UNTIL WE
** MOVE THE MAP OURSELVES.
**
** AGENT_EYE.way IS WHERE THE CURSOR HAS TO BE AND WHEN: [{map, x, y, when, text, items}].
*/
const	AGENT_EYE = {follow: false, map: null, way: [], at: null, frame: 0};
const	AGENT_COLOUR = "#F0966B";
const	AGENT_REST = 25000; /* ms: ITS CURSOR GOES WHEN NOTHING HAPPENED FOR SO LONG */
const	AGENT_SAYS = {connect: 1674, delete_object: 1675, delete_item: 1675, delete_cable: 1675, delete_map: 1675, remove_from_map: 1675, add_object: 1673, add_frame: 1673, add_text: 1673, add_line: 1673, add_map: 1673, group: 1676, add_log: 1677};

/* THE THING ON A MAP AN OBJECT IS SEEN AS: ITSELF, OR WHAT IT IS INSIDE. THE MAP ON THE SCREEN FIRST */
function
	agent_seen_as(object)
{
	var		one = object;
	var		count;

	for (count = 0; one && count < 20; count++)
	{
		const	maps = object_maps(one.id);
		const	map = maps.find(function(each) { return (each.id === app.map_id); }) || maps[0];

		if (map)
			return ({map: map.id, item: agent_stand(one, map).id});

		one = object_of(one.parent);
	}

	return (null);
}

/* WHAT ONE OPERATION TOUCHED, IN ORDER: [{map, item OR link, fresh, text}] INTO state.acts */
function
	agent_acts(state, op, gone)
{
	const	text = gone && gone.name ? gone.name : "";
	const	add = function(act)
	{
		const	key = act.link || act.item;

		if (!key || state.shown[key + op.do])
			return ;

		state.shown[key + op.do] = true;
		act.fresh = state.made.some(function(one) { return (one.id === key || one.id === act.object); });
		state.acts.push(act);
	};
	const	fresh = function(set) { return (Object.keys(set).filter(function(id) { return (!state.done[id]); })); };
	const	links = fresh(state.links);
	const	objects = fresh(state.objects);
	const	items = fresh(state.items);

	if (gone && gone.x !== null)
		state.acts.push({map: gone.map, x: gone.x, y: gone.y, text: t(1675, text)});

	objects.forEach(
		function(id)
		{
			const	object = object_of(id);
			const	seen = object ? agent_seen_as(object) : null;

			if (seen)
				add({map: seen.map, item: seen.item, object: id, text: t(AGENT_SAYS[op.do] || 1676, object_label(object))});
		}
	);
	items.forEach(
		function(id)
		{
			const	map = app.doc.maps.find(function(one) { return (one.items.some(function(item) { return (item.id === id); })); });
			const	item = map ? map.items.find(function(one) { return (one.id === id); }) : null;

			/* A THING A FRAME TOOK ALONG, OR ONE THAT IS SHOWN AS ITS OBJECT ALREADY */
			if (item && !state.acts.some(function(act) { return (act.item === id); }) && !(op.do === "move" && item.kind === "object"))
				add({map: map.id, item: id, object: item.object, text: t(AGENT_SAYS[op.do] || 1676, item.kind === "object" ? object_label(object_of(item.object)) : item.label || "")});
		}
	);
	links.forEach(
		function(id)
		{
			const	map = app.doc.maps.find(function(one) { return (one.links.some(function(link) { return (link.id === id); })); });
			const	link = map ? map.links.find(function(one) { return (one.id === id); }) : null;
			const	end = function(which) { return ((agent_end(map, link, which) || {name: "?"}).name); };

			if (link)
				add({map: map.id, link: id, from: link.from, to: link.to, text: t(op.do === "connect" ? 1674 : 1676, end("from") + " > " + end("to"))});
		}
	);
	[state.objects, state.items, state.links].forEach(function(set) { Object.keys(set).forEach(function(id) { state.done[id] = true; }); });
}

/* WHERE SOMETHING IS THAT IS ABOUT TO GO: IT CAN NOT BE LOOKED UP AFTERWARDS */
function
	agent_before(op, refs)
{
	const	middle = function(map, item, name) { return ({map: map.id, x: item.x + item.w / 2, y: item.y + item.h / 2, name: name}); };

	try
	{
		if (op.do === "delete_object" || op.do === "remove_from_map")
		{
			const	object = agent_object(op.object, refs);
			const	seen = agent_seen_as(object);
			const	found = seen ? agent_item(seen.item, refs) : null;

			return (found ? middle(found.map, found.item, object_label(object)) : null);
		}

		if (op.do === "delete_item")
		{
			const	found = agent_item(op.item, refs);

			return (middle(found.map, found.item, found.item.label || ""));
		}

		if (op.do === "delete_cable")
		{
			const	found = agent_link(op.cable, refs);
			const	item = found.map.items.find(function(one) { return (one.id === (found.link.to || found.link.from)); });

			return (item ? middle(found.map, item, found.link.label || "") : null);
		}
	}
	catch (error) {}

	return (null);
}

/* THE MIDDLE OF AN ITEM OF A MAP ON THAT MAP, OR null */
function
	agent_spot_of(map, id)
{
	const	item = map.items.find(function(one) { return (one.id === id); });

	return (item ? {x: item.x + item.w / 2, y: item.y + item.h / 2} : null);
}

/*
** PLAYS WHAT WAS DONE. SOMETHING IS STILL PLAYING: IT COMES AFTER IT, BUT WHO WORKS FAST
** IS NOT KEPT WAITING FOR MORE THAN A FEW SECONDS.
*/
function
	agent_play(acts)
{
	const	now = performance.now();
	const	still = app.page.motion === false;
	const	eye = AGENT_EYE;
	const	list = acts.filter(function(act) { return (app.doc.maps.some(function(map) { return (map.id === act.map); })); });

	if (!list.length)
		return ;

	agent_goes(list);

	const	last = eye.way.length ? eye.way[eye.way.length - 1].when : now;
	const	late = last - now > 5000;
	const	begin = late ? now : Math.max(now, last) + (eye.follow ? 420 : 120);
	const	pace = still ? 0 : clamp(4200 / list.length, 45, 460);

	if (late || still)
		eye.way = [];

	list.forEach(
		function(act, index)
		{
			const	map = app.doc.maps.find(function(one) { return (one.id === act.map); });
			const	when = begin + (index + 1) * pace;
			const	a = act.link ? agent_spot_of(map, act.from) : null;
			const	b = act.link ? agent_spot_of(map, act.to) : null;
			const	spot = act.link ? b || a : act.item ? agent_spot_of(map, act.item) : {x: act.x, y: act.y};

			if (!spot)
				return ;

			/* A CABLE: FIRST TO WHERE IT STARTS, THEN ALONG IT */
			if (a && b)
				eye.way.push({map: act.map, x: a.x, y: a.y, when: when - pace * 0.55, text: act.text, items: [act.from]});

			eye.way.push({map: act.map, x: spot.x, y: spot.y, when: when, text: act.text, items: act.link ? [act.to] : act.item ? [act.item] : []});

			if (act.map === app.map_id && !still)
				agent_reveal(act, Math.max(0, when - now - (act.link ? pace * 0.5 : 60)), pace);
		}
	);

	if (!eye.frame)
		eye.frame = requestAnimationFrame(agent_eye_step);

	agent_here_draw();
}

/* A NEW THING APPEARS WHEN THE CURSOR GETS THERE; A CHANGED ONE LIGHTS UP. ENDS BY ITSELF, WHATEVER HAPPENS */
function
	agent_reveal(act, wait, pace)
{
	const	node = act.link ? ed.link_nodes[act.link] : ed.nodes[act.item];
	const	line = act.link && node ? node.querySelector(".link_line") : null;
	const	glow = "drop-shadow(0 0 9px " + AGENT_COLOUR + ")";
	const	dark = "drop-shadow(0 0 0 transparent)";

	if (!node || typeof(node.animate) !== "function")
		return ;

	if (act.fresh)
		node.animate([{opacity: 0}, {opacity: 1}], {delay: wait, duration: act.link ? 90 : 260, fill: "backwards", easing: "ease-out"});

	node.animate([{filter: dark}, {filter: glow, offset: 0.14}, {filter: glow, offset: 0.4}, {filter: dark}], {delay: wait, duration: 1900, easing: "ease-out"});

	/* A WHOLE CABLE GROWS FROM ITS START TO ITS END (ONE IN PIECES, WI-FI, HAS ITS OWN DASHES) */
	if (line && act.fresh && getComputedStyle(line).strokeDasharray === "none")
	{
		const	length = line.getTotalLength();

		line.animate([{strokeDasharray: length + " " + length, strokeDashoffset: length}, {strokeDasharray: length + " " + length, strokeDashoffset: 0}], {delay: wait, duration: Math.max(140, pace * 0.6), fill: "backwards", easing: "ease-in-out"});
	}
}

/* EVERY FRAME WHILE IT IS ON ITS WAY: ITS CURSOR BETWEEN TWO SPOTS, FAST AND THEN SOFT */
function
	agent_eye_step(now)
{
	const	eye = AGENT_EYE;

	eye.frame = 0;

	while (eye.way.length && eye.way[0].when <= now)
		eye.at = eye.way.shift();

	const	next = eye.way[0];

	if (!next)
		eye.now = eye.at;
	else if (!eye.at || eye.at.map !== next.map)
		eye.now = next;
	else
	{
		const	part = clamp(1 - (next.when - now) / Math.max(1, next.when - Math.max(eye.at.when, next.when - 460)), 0, 1);
		const	soft = part * part * (3 - 2 * part);

		eye.now = {map: next.map, x: eye.at.x + (next.x - eye.at.x) * soft, y: eye.at.y + (next.y - eye.at.y) * soft, text: next.text, items: part > 0.8 ? next.items : []};
	}

	agent_cursor_draw();
	agent_here_draw();

	if (eye.way.length)
	{
		eye.frame = requestAnimationFrame(agent_eye_step);
		return ;
	}

	/* DONE: ITS WORDS GO SOON, ITS CURSOR A WHILE LATER */
	clearTimeout(eye.timer);
	eye.timer = setTimeout(
		function()
		{
			if (eye.now)
				eye.now = Object.assign({}, eye.now, {text: "", items: []});

			agent_cursor_draw();
			agent_here_draw();
			eye.timer = setTimeout(function() { eye.now = null; agent_cursor_draw(); }, AGENT_REST);
		},
		1600
	);
}

/* ITS CURSOR, NAME AND WHAT IT IS ON. ALSO CALLED WHEN THE VIEW MOVES (session_draw) */
function
	agent_cursor_draw()
{
	const	layer = session_layer();
	const	now = AGENT_EYE.now;
	const	here = !!now && !!app.doc && AGENT.on && now.map === app.map_id && app.view === "map";
	var		node = layer ? layer.querySelector(".agent_cursor") : null;

	if (!layer)
		return ;

	layer.querySelectorAll(".agent_sel").forEach(function(one) { one.remove(); });

	if (!here)
	{
		if (node)
			node.remove();

		return ;
	}

	if (!node)
	{
		node = el("div", "peer_cursor agent_cursor");
		node.appendChild(el("div", "peer_art"));
		node.appendChild(el("span", "peer_name"));
		node.style.setProperty("--peer", AGENT_COLOUR);
		layer.appendChild(node);
	}

	const	at = to_screen(now);
	const	name = AGENT.client + (now.text ? " \u00B7 " + now.text : "");

	peer_art_set(node, "default");

	if (node.lastChild.textContent !== name)
		node.lastChild.textContent = name;

	node.style.transform = "translate(" + Math.round(at.x) + "px, " + Math.round(at.y) + "px)";

	/* AT THE RIGHT EDGE ITS WORDS STAND ON THE OTHER SIDE OF IT */
	node.classList.toggle("left", at.x + node.lastChild.offsetWidth + 28 > viewport.clientWidth);
	(now.items || []).forEach(
		function(id)
		{
			const	item = item_of(id);

			if (!item)
				return ;

			const	box = screen_box(item_box(item));
			const	frame_node = el("div", "peer_sel agent_sel");

			frame_node.style.setProperty("--peer", AGENT_COLOUR);
			frame_node.style.left = (box.x - 3) + "px";
			frame_node.style.top = (box.y - 3) + "px";
			frame_node.style.width = (box.w + 6) + "px";
			frame_node.style.height = (box.h + 6) + "px";
			layer.appendChild(frame_node);
		}
	);
}

/* ITS NAME AT THE TOP LEFT, NEXT TO THE OTHERS, WITH WHAT IT IS DOING */
function
	agent_here_draw()
{
	const	here = AGENT.on && !!app.doc && AGENT.last && Date.now() - AGENT.last < 600000;
	const	text = here && AGENT_EYE.now && AGENT_EYE.now.text ? AGENT_EYE.now.text : "";
	var		box = DOM.GET.ID("agent_here");

	if (!here)
	{
		if (box)
			box.remove();

		agent_follow(false);
		return ;
	}

	if (!box)
	{
		box = el("div", "session_people agent_here");
		box.id = "agent_here";
		box.appendChild(button("session_person", "spark", " ", function() { agent_follow(!AGENT_EYE.follow); }));
		box.firstChild.style.setProperty("--peer", AGENT_COLOUR);
		box.appendChild(el("span", "agent_doing"));
		(DOM.GET.ID("session_count") || DOM.GET.ID("project_readonly")).insertAdjacentElement("afterend", box);
	}

	const	name = box.firstChild.lastChild;

	if (name.textContent !== AGENT.client)
		name.textContent = AGENT.client;

	if (box.lastChild.textContent !== text)
		box.lastChild.textContent = text;

	box.firstChild.title = t(AGENT_EYE.follow ? 1679 : 1678, AGENT.client);
	box.firstChild.classList.toggle("on", AGENT_EYE.follow);
}

/* OUR MAP GOES WHERE IT GOES, OR NOT ANY MORE */
function
	agent_follow(on)
{
	const	eye = AGENT_EYE;
	const	old = DOM.GET.ID("agent_following");

	if (eye.follow === !!on)
		return ;

	eye.follow = !!on;
	viewport.classList.toggle("agent_followed", eye.follow);

	if (old)
		old.remove();

	if (eye.follow)
	{
		const	bar = el("div", "agent_following", t(1680, AGENT.client));

		bar.id = "agent_following";
		viewport.appendChild(bar);
		eye.map = null;

		/* TO WHERE IT IS OR WAS */
		const	spot = eye.way[eye.way.length - 1] || eye.now || eye.at;

		if (spot && app.doc.maps.some(function(map) { return (map.id === spot.map); }))
			agent_goes([{map: spot.map, x: spot.x, y: spot.y}]);
	}

	agent_here_draw();
}

/* FOLLOWING: THE MAP IT WORKS ON, AND ALL OF WHAT IT IS DOING IN SIGHT */
function
	agent_goes(acts)
{
	const	eye = AGENT_EYE;
	const	map = app.doc.maps.find(function(one) { return (one.id === acts[acts.length - 1].map); });

	if (!eye.follow || modal_is_open() || app.settings)
		return ;

	/* THE USER WENT SOMEWHERE ELSE MEANWHILE: THEY LEAD THEMSELVES NOW */
	if (eye.map && (app.view !== "map" || app.map_id !== eye.map))
	{
		agent_follow(false);
		return ;
	}

	if (app.view !== "map")
		view_show("map");

	if (app.map_id !== map.id)
		map_show(map.id);

	eye.map = map.id;

	const	boxes = [];

	acts.filter(function(act) { return (act.map === map.id); }).forEach(
		function(act)
		{
			[act.item, act.from, act.to].forEach(function(id) { const item = id ? item_of(id) : null; if (item) boxes.push(item_box(item)); });

			if (!act.item && !act.link)
				boxes.push({x: act.x - 60, y: act.y - 60, w: 120, h: 120});
		}
	);

	const	box = bounds_of(boxes);
	const	wide = viewport.clientWidth;
	const	high = viewport.clientHeight;

	if (!box || !wide || !high)
		return ;

	const	a = to_screen(box);
	const	b = to_screen({x: box.x + box.w, y: box.y + box.h});

	/* IT IS ALL IN SIGHT ALREADY, AND NOT TOO SMALL TO SEE */
	if (a.x > 60 && a.y > 90 && b.x < wide - 60 && b.y < high - 110 && ed.cam.z >= 0.45)
		return ;

	const	z = clamp(Math.min((wide - 260) / box.w, (high - 300) / box.h, Math.max(ed.cam.z, 0.9)), ZOOM_MIN, 1.4);

	camera_glide({kind: "place", x: wide / 2 - (box.x + box.w / 2) * z, y: (high - 20) / 2 - (box.y + box.h / 2) * z, z: z});
}

/* LOOKING IS WORK TOO: WHERE IT LOOKS */
function
	agent_looked(tool, args, out)
{
	const	found = tool === "find_objects" ? (out.objects || []).slice(0, 8).map(function(row) { return (object_of(row.id)); }) : tool === "get_object" ? [object_of(out.id)] : [];

	if (!app.doc || app.viewer)
		return ;

	if (tool === "get_map" || tool === "see_map")
	{
		const	map = agent_map(args.map);
		const	box = bounds_of(map.items);

		if (box)
			agent_play([{map: map.id, x: box.x + box.w / 2, y: box.y + box.h / 2, text: t(1672, map.name)}]);

		return ;
	}

	agent_play(
		found.filter(Boolean).map(
			function(object)
			{
				const	seen = agent_seen_as(object);

				return (seen ? {map: seen.map, item: seen.item, text: t(1672, object_label(object))} : null);
			}
		).filter(Boolean)
	);
}

function
	agent_edit_project(args)
{
	agent_may_change();

	const	list = Array.isArray(args.operations) ? args.operations : [];

	if (!list.length || list.length > 500)
		agent_fail("\"operations\" is a list of 1 to 500 operations.");

	const	state = agent_step(
		args.title,
		function(now)
		{
			list.forEach(
				function(op, index)
				{
					const	run = op && Object.prototype.hasOwnProperty.call(AGENT_OPS, op.do) ? AGENT_OPS[op.do] : null;

					try
					{
						if (!run)
							agent_fail("There is no operation \"" + (op && op.do) + "\". There are: " + Object.keys(AGENT_OPS).join(", "));

						const	gone = agent_before(op, now.refs);

						run(op, now);
						agent_acts(now, op, gone);
					}
					catch (error)
					{
						agent_fail("Operation " + (index + 1) + " (" + (op && op.do) + "): " + error.message.replace(/([^.!?])$/, "$1.") + " Nothing was changed.");
					}
				}
			);
		}
	);

	return ({done: list.length, made: state.made, notes: state.notes.length ? state.notes : undefined, saved: false});
}

/* PHOTOS AND DOCUMENTS FROM THIS PC INTO AN OBJECT, A MODEL OF THE CATALOG OR THE DRAWER */
async function
	agent_add_files(args)
{
	agent_may_change();

	const	drawer = !!args.drawer;
	const	type = args.type ? app.types[agent_type_id(args.type)] || agent_fail("There is no type \"" + args.type + "\". list_types gives all.") : null;
	const	object = drawer || type ? null : agent_object(args.object);
	const	place = drawer ? t(300) : type ? local(type.meta.name) : object_label(object);
	const	paths = Array.isArray(args.paths) ? args.paths.map(String) : [];
	const	photos = [];
	const	papers = [];
	var		index;

	if (!paths.length || paths.length > 20)
		agent_fail("\"paths\" is a list of 1 to 20 files.");

	if (type && !type.meta.model)
		agent_fail("\"" + type.meta.id + "\" is not one brand and model: only such a type has photos and files of its own.");

	for (index = 0; index < paths.length; index++)
	{
		const	name = paths[index].split(/[\\/]/).pop();
		const	ending = name.split(".").pop().toLowerCase();

		if (AGENT_PICTURES[ending])
		{
			const	read = await call("disk.read_picture", {path: paths[index]});
			const	small = read.ok ? await photo_shrink(read.data, AGENT_PICTURES[ending]) : null;
			const	kept = small ? await call("file.add_data", {name: name.replace(/\.[^.]+$/, "") + ".jpg", data: small}) : read;

			if (!small || !kept.ok)
				agent_fail(name + " could not be added: " + (kept.error || "it is not a picture") + ". Nothing was changed.");

			photo_cache[kept.data.id] = "data:image/jpeg;base64," + small;
			photos.push({id: kept.data.id, name: name.replace(/\.[^.]+$/, "") + ".jpg", size: kept.data.size, added: now_text()});
		}
		else if (AGENT_PAPERS.indexOf(ending) >= 0)
		{
			const	kept = await call("file.add", {path: paths[index]});

			if (!kept.ok)
				agent_fail(name + " could not be added: " + kept.error + ". Nothing was changed.");

			papers.push({id: kept.data.id, name: kept.data.name, size: kept.data.size, added: now_text()});
		}
		else
			agent_fail(name + ": only pictures (" + Object.keys(AGENT_PICTURES).join(", ") + ") and documents (" + AGENT_PAPERS.join(", ") + "). Nothing was changed.");
	}

	agent_step(
		args.log_title || t(1653, paths.length, place),
		function(state)
		{
			photos.concat(papers).forEach(function(file) { app.doc.files[file.id] = file; });

			if (drawer)
			{
				photos.concat(papers).forEach(function(file) { app.doc.drawer.push(Object.assign({id: uid(), title: file.name.replace(/\.[^.]+$/, ""), text: "", file: file.id, links: [], created: now_text(), modified: now_text()}, args.group ? {group: String(args.group).trim().slice(0, 200)} : {})); });
				return ;
			}

			if (type)
			{
				const	model = app.types[type.meta.id] || agent_fail("The type was deleted meanwhile.");
				const	meta = JSON.parse(JSON.stringify(model.meta));

				meta.photos = (meta.photos || []).concat(photos.map(function(file) { return (file.id); }));
				meta.files = (meta.files || []).concat(papers.map(function(file) { return (file.id); }));
				variant_meta_save(model, meta);
				return ;
			}

			const	now = object_of(object.id) || agent_fail("The object was deleted meanwhile.");

			papers.forEach(function(file) { variant_list_add(now, "files", file.id); });

			if (args.log_title)
				agent_log(now, args.log_title, args.log_text, args.date, photos.map(function(file) { return (file.id); }));
			else if (photos.length)
				now.photos = (now.photos || []).concat(photos.map(function(file) { return (file.id); }));

			state.objects[now.id] = true;
			agent_acts(state, {do: args.log_title ? "add_log" : "update_object"}, null);
		}
	);
	return ({object: object ? object.id : undefined, type: type ? type.meta.id : undefined, photos: photos.length, files: papers.length, saved: false});
}

function
	agent_undo_edit()
{
	agent_may_change();

	if (!AGENT.steps.length || app.undo[app.undo.length - 1] !== AGENT.steps[AGENT.steps.length - 1])
		agent_fail("Your last change can not be taken back: the user, or somebody else, changed something after it.");

	AGENT.steps.pop();
	undo();
	toast(t(1651, AGENT.client, t(1654)), "agent");
	return ({undone: true});
}

/* MOVES THE USER'S VIEW: ONLY WHEN THE AI IS ASKED TO SHOW SOMETHING */
function
	agent_show_objects(args)
{
	agent_open();

	const	objects = (Array.isArray(args.objects) ? args.objects : []).map(function(one) { return (agent_object(one)); });
	const	map = args.map || !objects.length ? agent_map(args.map) : object_maps(objects[0].id)[0];

	if (!map)
		agent_fail(object_label(objects[0]) + " does not stand on a map.");

	const	items = objects.map(function(object) { return (agent_stand(object, map)); }).filter(Boolean);

	if (modal_is_open())
		agent_fail("The user has a window open in Quantum Plan: the map is behind it.");

	settings_close(true);

	if (app.view !== "map")
		view_show("map");

	if (app.map_id !== map.id)
		map_show(map.id);

	select_exact(items.map(function(item) { return (item.id); }), false);

	if (items.length)
		zoom_selection();
	else
		zoom_fit();

	return ({map: map.name, shown: items.length, not_on_this_map: objects.length - items.length || undefined});
}

async function
	agent_save_project()
{
	agent_may_change();

	if (app.untitled)
		agent_fail("The project was never saved: the user has to press Ctrl + S on the PC and pick a place for it.");

	await project_save();

	if (app.dirty)
		agent_fail("It could not be saved. Quantum Plan shows the user why.");

	return ({saved: true, path: app.path});
}

/* started: THE HELPER JUST STARTED THIS WINDOW: IT SHOWS THE START SCREEN */
async function
	agent_open_project(args, started)
{
	const	path = String(args.path || "").trim();
	var		waited = 0;

	if (app.doc && (!path || (app.path || "").toLowerCase() === path.toLowerCase()))
		return (agent_get_project());

	if (!path)
		return (Object.assign({just_started: started || undefined}, agent_get_project()));

	if (!/\.png$|\.qplan$/i.test(path))
		agent_fail("A project file is NAME.qplan.png.");

	if (app.doc && app.dirty)
		agent_fail("The project \"" + app.doc.name + "\" is open and has changes that are not saved. Ask the user, then save_project first.");

	if (app.doc)
		await project_close();

	start_show();
	project_open_path(path);

	while (!app.doc && waited < 12000)
	{
		await new Promise(function(resolve) { setTimeout(resolve, 250); });
		waited += 250;
	}

	if (!app.doc)
		agent_fail("Quantum Plan waits for the user: the project may need its password, or the file could not be opened.");

	return (agent_get_project());
}

/* THE NAMES IN MODULES\AGENT_TOOLS.H */
const	AGENT_TOOLS = {
	get_project: agent_get_project,
	list_types: agent_list_types,
	find_objects: agent_find_objects,
	get_object: agent_get_object,
	get_map: agent_get_map,
	see_map: agent_see_map,
	see_type: agent_see_type,
	read_drawer: agent_read_drawer,
	edit_project: agent_edit_project,
	add_files: agent_add_files,
	undo_edit: agent_undo_edit,
	show_objects: agent_show_objects,
	save_project: agent_save_project,
	open_project: agent_open_project
};
