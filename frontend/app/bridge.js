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
# : License - MIT       :: Update - 2026/12/23 : #    ::::!!!1!!1!!!1!!!::     #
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
			else
				settings[name] = value !== "0";

			write("settings", settings);
			return (window.qp.state());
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
