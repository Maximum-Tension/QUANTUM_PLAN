/******************************************************************************\
# JS - project                                   #       Maximum Tension       #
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
** A PROJECT'S LIFE: THE START SCREEN, A NEW ONE, OPENING ONE (A PROTECTED
** ONE WITH A USB KEY, ITS PASSWORD OR ITS RECOVERY CODE; SOMEONE ELSE HAS
** IT OPEN: READ-ONLY OR TAKE IT OVER), SAVING, LOCKING (WIN+L OR THE LOCK
** BUTTON: IT IS SAVED, CLOSED AND FORGOTTEN), CLOSING THE WINDOW WITH
** CHANGES NOT SAVED, AND PROTECTION (THE PROJECT'S SETTINGS).
*/

const	start_box = DOM.GET.ID("start");
const	start_body = DOM.GET.ID("start_body");

/* ***************************** THE START ****************************** */

/*
** BEHIND THE START CARD: A SLOW FLOW OF THIN LIGHT. A POINT IS PUSHED
** AROUND BY WAVES SEVEN TIMES (DOMAIN WARPING), THEN WHERE TWO WAVES OF IT
** CROSS ZERO A THIN LINE SHINES; OTHER WAVES MAKE LINES FADE AND THICKEN.
** IT RUNS ONLY WHILE THE START IS SHOWN, ABOUT 30 FRAMES A SECOND, AT 3/4
** OF THE SCREEN'S PIXELS. ANIMATIONS OFF: ONE STILL PICTURE. NO WEBGL: THE
** DARK FLOOR ALONE.
*/
const	START_SHADER = "precision highp float;" +
	"uniform vec2 r; uniform float t; uniform float light;" +
	"void main(){" +
	" vec2 p=(gl_FragCoord.xy-.5*r)/r.y*2.4; vec2 q=p; float s=t*.05;" +
	" for(int i=1;i<9;i++){ float f=float(i);" +
	"  p+=vec2(.5/f*sin(f*p.y*1.4+s*1.6+f*1.3),.5/f*cos(f*p.x*1.2-s*1.25+f*.9)); }" +
	" float a=1.-abs(sin(p.x*2.1+p.y*1.3+s*2.)); float b=1.-abs(cos(p.y*2.6-p.x*.7-s*1.4));" +
	" float m=.25+.75*smoothstep(-.3,.9,sin(p.x*.8-p.y*1.1+s*.9+q.x*.6));" +
	" float n=.2+.8*smoothstep(-.2,1.,cos(p.y*.9+p.x*.5-s*.7-q.y*.5));" +
	" float k=mix(18.,60.,.5+.5*sin(p.x*1.3+s));" +
	" float l=pow(a,k)*m+pow(b,k*1.3)*.6*n+(pow(a,5.)*m+pow(b,6.)*n*.6)*.07;" +
	" vec3 c=vec3(l)*vec3(1.,.97,.92);" +
	" gl_FragColor=vec4(mix(c,vec3(.96)-c*.8,light),1.);" +
	"}";
const	start_bg = {gl: null, failed: false, frame: 0, last: 0, begin: 0};

/* SETS WEBGL UP ONCE; false WHEN THERE IS NONE */
function
	start_bg_init()
{
	const	canvas = DOM.GET.ID("start_bg");
	var		gl = null;

	if (start_bg.gl || start_bg.failed)
		return (!!start_bg.gl);

	try
	{
		gl = canvas.getContext("webgl", {antialias: false, depth: false, alpha: false, powerPreference: "low-power"});
	}
	catch (error) {}

	function
		part(kind, text)
	{
		const	one = gl.createShader(kind);

		gl.shaderSource(one, text);
		gl.compileShader(one);
		return (gl.getShaderParameter(one, gl.COMPILE_STATUS) ? one : null);
	}

	const	vertex = gl ? part(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}") : null;
	const	fragment = gl ? part(gl.FRAGMENT_SHADER, START_SHADER) : null;

	if (!vertex || !fragment)
	{
		start_bg.failed = true;
		canvas.hidden = true;
		return (false);
	}

	const	program = gl.createProgram();

	gl.attachShader(program, vertex);
	gl.attachShader(program, fragment);
	gl.linkProgram(program);
	gl.useProgram(program);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());

	/* ONE TRIANGLE BIGGER THAN THE SCREEN */
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(gl.getAttribLocation(program, "a"));
	gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
	start_bg.gl = gl;
	start_bg.program = program;
	start_bg.begin = performance.now();
	return (true);
}

/* ONE PICTURE, AT seconds */
function
	start_bg_draw(seconds)
{
	const	gl = start_bg.gl;
	const	canvas = gl.canvas;
	const	scale = (window.devicePixelRatio || 1) * 0.75;
	const	w = Math.max(1, Math.round(canvas.clientWidth * scale));
	const	h = Math.max(1, Math.round(canvas.clientHeight * scale));

	if (canvas.width !== w || canvas.height !== h)
	{
		canvas.width = w;
		canvas.height = h;
		gl.viewport(0, 0, w, h);
	}

	gl.uniform2f(gl.getUniformLocation(start_bg.program, "r"), w, h);
	gl.uniform1f(gl.getUniformLocation(start_bg.program, "t"), seconds);
	gl.uniform1f(gl.getUniformLocation(start_bg.program, "light"), html.dataset.theme === "light" ? 1 : 0);
	gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function
	start_bg_loop(now)
{
	start_bg.frame = 0;

	if (start_box.hidden || !start_bg.gl || app.page.motion === false)
		return ;

	/* ABOUT 30 A SECOND, AND NOTHING WHILE THE WINDOW IS HIDDEN */
	if (!document.hidden && now - start_bg.last >= 32)
	{
		start_bg.last = now;
		start_bg_draw(40 + (now - start_bg.begin) / 1000 * 1.6);
	}

	start_bg.frame = requestAnimationFrame(start_bg_loop);
}

/* STARTS, STOPS OR REDRAWS IT, AS THE START SCREEN AND THE SETTINGS SAY */
function
	start_bg_update()
{
	if (start_bg.frame)
		cancelAnimationFrame(start_bg.frame);

	start_bg.frame = 0;

	if (start_box.hidden || !start_bg_init())
		return ;

	if (app.page.motion === false)
		start_bg_draw(40);
	else
		start_bg.frame = requestAnimationFrame(start_bg_loop);
}

function
	start_show()
{
	start_box.hidden = false;
	start_body.innerHTML = "";
	html.dataset.project = "0";
	start_bg_update();

	if (app.locked_path)
	{
		start_unlock();
		return ;
	}

	start_body.appendChild(button("button primary wide", "plus", t(701), start_new));
	start_body.appendChild(button("button wide", "folder", t(702), function() { project_open_pick(); }));

	const	recent = (app.page.recent || []).slice(0, 6);

	if (recent.length)
	{
		start_body.appendChild(el("div", "card_sub", t(703)));
		recent.forEach(
			function(entry)
			{
				const	row = el("div", "recent_row");
				const	text = el("div");
				const	picture = el("img", "recent_icon");
				const	forget = button("icon_button small recent_forget", "close", null, function(event) { event.stopPropagation(); recent_forget(entry.path); });

				picture.alt = "";
				forget.title = t(1340);
				row.appendChild(picture);
				text.appendChild(el("b", null, entry.name || entry.path.split(/[\\/]/).pop()));
				text.appendChild(el("small", null, entry.path));
				row.appendChild(text);
				row.appendChild(forget);

				/* RIGHT CLICK: THE SAME, AS A MENU */
				row.addEventListener(
					"contextmenu",
					function(event)
					{
						event.preventDefault();
						menu_open(event.clientX, event.clientY, [{label: t(1340), icon: "close", run: function() { recent_forget(entry.path); }}]);
					}
				);

				/* ITS PICTURE AND A LOCK WHEN IT IS PROTECTED, READ FROM THE FILE */
				call("project.peek", {path: entry.path}).then(
					function(answer)
					{
						if (!answer.ok)
						{
							DOM.CLASS.ADD(row, "missing");
							return ;
						}

						picture.src = "data:image/png;base64," + answer.data.picture;

						if (answer.data.protected)
							forget.insertAdjacentHTML("beforebegin", icon("lock"));
					}
				);
				row.addEventListener("click", function() { project_open_path(entry.path); });
				start_body.appendChild(row);
			}
		);
	}

	if (!bridge.native)
		start_body.appendChild(el("p", "muted", t(704)));
}

/* TAKES A PROJECT OFF THE RECENT LIST (THE FILE ITSELF STAYS WHERE IT IS) */
function
	recent_forget(path)
{
	app.page.recent = (app.page.recent || []).filter(function(entry) { return (entry.path !== path); });
	page_save();
	start_show();
}

/* AFTER A LOCK: THE SAME PROJECT AGAIN (A USB KEY PLUGGED IN OPENS IT) */
function
	start_unlock()
{
	const	path = app.locked_path;

	app.locked_path = null;
	project_open_path(path);
}

/*
** A PROTECTED PROJECT: THE PASSWORD, OR (A LINK BELOW) THE RECOVERY CODE.
** A USB KEY PLUGGED IN LATER: "TRY THE USB KEY AGAIN".
*/
function
	unlock_form(path)
{
	const	secret = el("input", "input");
	const	error = el("div", "form_error");
	const	other = el("a", "link_button", t(1049));
	var		recovery = false;

	start_box.hidden = false;
	start_body.innerHTML = "";
	start_body.appendChild(el("p", null, t(1053, path.split(/[\\/]/).pop())));
	secret.type = "password";
	secret.placeholder = t(706);
	start_body.appendChild(secret);
	start_body.appendChild(error);

	async function
		go(secrets)
	{
		error.textContent = t(718);
		await project_open_with(path, secrets, "normal", error);
	}

	function
		typed()
	{
		if (recovery)
			return ({recovery: secret.value});

		return ({password: secret.value});
	}

	other.href = "#";
	other.addEventListener(
		"click",
		function(event)
		{
			event.preventDefault();
			recovery = !recovery;
			secret.type = recovery ? "text" : "password";
			secret.placeholder = recovery ? t(1050) : t(706);
			secret.value = "";
			other.textContent = recovery ? t(1051) : t(1049);
			secret.focus();
		}
	);
	secret.addEventListener("keydown", function(event) { if (event.key === "Enter") go(typed()); });
	start_body.appendChild(button("button primary wide", "lock", t(707), function() { go(typed()); }));
	start_body.appendChild(button("button wide", "usb", t(1052), function() { go({}); }));
	start_body.appendChild(other);
	start_body.appendChild(button("button wide", null, t(708), start_show));
	setTimeout(function() { secret.focus(); }, 30);
}

function
	start_new()
{
	const	name = el("input", "input");
	const	error = el("div", "form_error");

	start_body.innerHTML = "";
	name.placeholder = t(709);
	[el("label", "muted", t(712)), name, el("p", "muted", t(1056)), error].forEach(function(node) { start_body.appendChild(node); });

	async function
		go()
	{
		error.textContent = "";

		if (!name.value.trim())
		{
			error.textContent = t(714);
			return ;
		}

		var		path = await window.qp.browse("save", name.value.trim() + ".qplan.png");

		if (!path)
			return ;

		if (!/\.png$/i.test(path))
			path += ".qplan.png";

		const	doc = doc_new(name.value.trim());
		const	answer = await call("project.create", {path: path, doc: JSON.stringify(doc)});

		if (!answer.ok)
		{
			error.textContent = answer.error;
			return ;
		}

		project_enter(path, doc, answer.data);
	}

	name.addEventListener("keydown", function(event) { if (event.key === "Enter") go(); });
	start_body.appendChild(button("button primary wide", "plus", t(717), go));
	start_body.appendChild(button("button wide", null, t(901), start_show));
	setTimeout(function() { name.focus(); }, 30);
}

/* ****************************** OPENING ******************************* */

async function
	project_open_pick()
{
	const	path = await window.qp.browse("open", t(702));

	if (path)
		project_open_path(path);
}

/* OPENS A FILE: AT ONCE WHEN IT IS NOT PROTECTED OR A USB KEY OPENS IT */
async function
	project_open_path(path)
{
	const	error = el("div", "form_error");

	start_box.hidden = false;
	start_body.innerHTML = "";
	start_body.appendChild(el("p", null, path.split(/[\\/]/).pop()));
	start_body.appendChild(error);
	error.textContent = t(718);

	const	opened = await project_open_with(path, {}, "normal", error);

	if (opened === "protected")
		unlock_form(path);
	else if (!opened)
		start_body.appendChild(button("button wide", null, t(901), start_show));
}

/*
** true = OPEN NOW, "protected" = IT NEEDS A PASSWORD (NONE WAS GIVEN).
** SOMEONE ELSE HAS IT: READ-ONLY, TAKE IT OVER, OR NOT. SECRETS IS
** {password} OR {recovery} OR {} (A USB KEY, OR NOT PROTECTED).
*/
async function
	project_open_with(path, secrets, mode, error)
{
	const	answer = await call("project.open", {path: path, password: secrets.password || "", recovery: secrets.recovery || "", mode: mode});

	if (answer.ok)
	{
		var		doc = null;

		try
		{
			doc = JSON.parse(answer.data.doc);
		}
		catch (problem)
		{
			error.textContent = t(720);
			return (false);
		}

		project_enter(path, doc_repair(doc), answer.data.state);
		return (true);
	}

	if (answer.code === "locked")
	{
		const	holder = answer.holder || {};
		const	choice = await ask(
			t(721),
			t(722, holder.user || "?", holder.host || "?", holder.time || "?"),
			[
				{text: t(901), value: null},
				{text: t(723), value: "takeover"},
				{text: t(724), value: "readonly", kind: "primary"}
			]
		);

		if (choice)
			return (project_open_with(path, secrets, choice, error));

		error.textContent = "";
		return (false);
	}

	if (answer.code === "protected")
	{
		error.textContent = "";
		return ("protected");
	}

	error.textContent = answer.code === "password" ? t(725) : answer.error;
	return (false);
}

/* THE PROJECT IS OPEN: SHOW IT */
function
	project_enter(path, doc, state)
{
	app.doc = doc;
	app.path = path;
	app.readonly = !!(state && state.readonly);
	app.protected = !!(state && state.protected);
	app.unlocked_by = (state && state.unlocked_by) || "plain";
	app.dirty = false;
	app.undo = [];
	app.redo = [];
	app.map_id = doc.maps[0].id;
	ed.cams = {};
	ed.selection = [];
	ed.link = null;
	types_load();
	start_box.hidden = true;

	/* THE PROJECT'S TOOLS (SEARCH, SAVE, LOCK, THE DOCK) FADE IN */
	html.dataset.project = "1";
	start_bg_update();
	app.page.recent = [{path: path, name: doc.name}].concat((app.page.recent || []).filter(function(entry) { return (entry.path !== path); })).slice(0, 8);
	page_save();
	view_show("map");
	render_all();
	camera_for_map();

	if (app.readonly)
		toast(t(726));

	session_start();
}

/* ************************** WORKING TOGETHER ************************** */

/*
** PEOPLE WITH THE SAME PROJECT OPEN MEET IN ITS SESSION FOLDER ON THE SHARE
** (SESSION.H). EACH ONE KEEPS TWO SMALL FILES THERE:
**   <ID>.who   {id, host, user, color, map, readonly}   EVERY 3 SECONDS
**   <ID>.cur   {map, x, y, kind, sel}                   AS ITS MOUSE MOVES
** THE OTHERS READ THEM (THE FOLDER'S WATCH SAYS WHEN, ELSE EVERY SECOND)
** AND DRAW THEIR CURSORS WITH THEIR PC'S NAME. ONE WHOSE .who STOPS
** CHANGING FOR 12 SECONDS IS GONE. WRITES THAT FAIL: "CONNECTION LOST".
*/
const	SESSION = {
	on: false,
	me: null,
	peers: {},
	seen: {},
	heart: 0,
	poll: 0,
	wait: 0,
	sent: "",
	send_at: 0,
	send_timer: 0,
	failed: 0,
	cursor: null,
	layer: null
};
const	SESSION_COLORS = ["#F5B731", "#4AA3FF", "#FF7A6B", "#7ED957", "#B98CFF", "#3DD6C3", "#FF9F43", "#F368E0"];
const	SESSION_GONE = 12000; /* MS WITHOUT A HEARTBEAT */

/* OUR NAME IN THE FOLDER: THE PC'S NAME AND A FEW RANDOM LETTERS (TWO WINDOWS ON ONE PC DIFFER) */
function
	session_id()
{
	const	host = String((app.state && app.state.computer) || "PC").replace(/[^A-Za-z0-9_-]+/g, "").slice(0, 30) || "PC";

	return (host + "-" + Math.random().toString(36).slice(2, 6));
}

/* A COLOUR OF ITS OWN FOR EACH ONE, FROM ITS NAME */
function
	session_color(id)
{
	var		hash = 0;

	for (var at = 0; at < id.length; at++)
		hash = (hash * 31 + id.charCodeAt(at)) >>> 0;

	return (SESSION_COLORS[hash % SESSION_COLORS.length]);
}

async function
	session_start()
{
	session_stop();

	const	answer = await call("session.join", {});

	if (!answer.ok || !app.doc)
		return ;

	SESSION.on = true;
	SESSION.me = {id: session_id(), host: (app.state && app.state.computer) || "PC", user: (app.state && app.state.user) || "", readonly: !!app.readonly};
	SESSION.me.color = session_color(SESSION.me.id);
	SESSION.peers = {};
	SESSION.seen = {};
	session_heartbeat();
	SESSION.heart = setInterval(session_heartbeat, 3000);
	SESSION.poll = setInterval(session_read, answer.data && answer.data.watch ? 2000 : 1000);
	session_read();
}

/* LEAVING: OUR FILES GO, THE WATCH STOPS, THEIR CURSORS GO */
async function
	session_stop()
{
	const	me = SESSION.me;

	clearInterval(SESSION.heart);
	clearInterval(SESSION.poll);
	clearTimeout(SESSION.send_timer);

	if (!SESSION.on)
		return ;

	SESSION.on = false;
	SESSION.me = null;
	SESSION.peers = {};
	session_draw();
	session_lost(false);

	if (me)
	{
		await call("session.drop", {name: me.id + ".who"});
		await call("session.drop", {name: me.id + ".cur"});
	}

	await call("session.leave", {});
}

/* WRITES ONE OF OUR FILES; TWO FAILING IN A ROW: THE SHARE CAN NOT BE REACHED */
async function
	session_put(name, data)
{
	const	answer = await call("session.put", {name: name, text: JSON.stringify(data)});

	SESSION.failed = answer.ok ? 0 : SESSION.failed + 1;
	session_lost(SESSION.failed >= 2);
	return (answer.ok);
}

/* EVERY 3 SECONDS: WE ARE STILL HERE (AND ON WHICH MAP) */
function
	session_heartbeat()
{
	if (!SESSION.on || !app.doc)
		return ;

	SESSION.me.map = app.map_id;
	SESSION.me.at = Date.now();
	session_put(SESSION.me.id + ".who", SESSION.me);
}

/* OUR CURSOR (MAP POINT AND ITS KIND) AND WHAT WE HAVE SELECTED, AT MOST 8 TIMES A SECOND */
function
	session_cursor_send()
{
	clearTimeout(SESSION.send_timer);

	if (!SESSION.on || !app.doc)
		return ;

	const	wait = 125 - (Date.now() - SESSION.send_at);

	if (wait > 0)
	{
		SESSION.send_timer = setTimeout(session_cursor_send, wait);
		return ;
	}

	const	data = {
		map: app.view === "map" ? app.map_id : null,
		x: SESSION.cursor ? Math.round(SESSION.cursor.x * 10) / 10 : null,
		y: SESSION.cursor ? Math.round(SESSION.cursor.y * 10) / 10 : null,
		kind: SESSION.cursor ? SESSION.cursor.kind : "default",
		sel: app.view === "map" ? ed.selection.slice(0, 50) : []
	};
	const	text = JSON.stringify(data);

	if (text === SESSION.sent)
		return ;

	SESSION.sent = text;
	SESSION.send_at = Date.now();
	session_put(SESSION.me.id + ".cur", data);
}

/* THE MOUSE ON THE MAP: WHERE, AND WHICH CURSOR IT SHOWS (ITS CSS KEYWORD) */
function
	session_mouse(event)
{
	if (!SESSION.on)
		return ;

	SESSION.cursor = event.type === "pointerleave" ? null : Object.assign(to_world(screen_point(event)), {kind: session_cursor_kind()});
	session_cursor_send();
}

/*
** WHICH CURSOR THE MAP SHOWS NOW, AS A CSS KEYWORD: THE MAP SETS IT (A TOOL,
** A HANDLE UNDER THE MOUSE); THE DRAWN CURSOR HIDES THE REAL ONE, SO IT IS
** READ FROM THE MAP, NOT FROM THE PAGE.
*/
function
	session_cursor_kind()
{
	const	inline = String(viewport.style.cursor || "").split(",").pop().trim();

	if (ed.gesture && ed.gesture.kind === "pan")
		return ("grabbing");

	if (viewport.classList.contains("panning"))
		return ("grabbing");

	if (inline && inline !== "none" && inline.indexOf("url(") < 0)
		return (inline);

	if (viewport.classList.contains("tool_hand") || ed.space)
		return ("grab");

	if (ed.tool === "text")
		return ("text");

	if (["room", "line", "pencil", "link"].indexOf(ed.tool) >= 0)
		return ("crosshair");

	return ("default");
}

/* THE SESSION FOLDER CHANGED (OR IT IS TIME TO LOOK): WHAT THE OTHERS WROTE */
function
	session_changed()
{
	clearTimeout(SESSION.wait);
	SESSION.wait = setTimeout(session_read, 40);
}

async function
	session_read()
{
	if (!SESSION.on)
		return ;

	const	answer = await call("session.list", {});
	const	now = Date.now();

	if (!answer.ok || !SESSION.on)
	{
		SESSION.failed++;
		session_lost(SESSION.failed >= 2);
		return ;
	}

	for (const file of answer.data)
	{
		const	dot = file.name.lastIndexOf(".");
		const	id = file.name.slice(0, dot);
		const	kind = file.name.slice(dot + 1);

		if (id === SESSION.me.id || (kind !== "who" && kind !== "cur") || SESSION.seen[file.name] === file.time)
			continue ;

		const	got = await call("session.get", {name: file.name});
		var		data = null;

		SESSION.seen[file.name] = file.time;

		try
		{
			data = got.ok ? JSON.parse(got.data) : null;
		}
		catch (error) {}

		if (!data || !SESSION.on)
			continue ;

		SESSION.peers[id] = SESSION.peers[id] || {id: id, alive: now};
		SESSION.peers[id][kind] = data;

		if (kind === "who")
			SESSION.peers[id].alive = now;
	}

	/* GONE: NO HEARTBEAT FOR A WHILE, OR ITS FILE IS NOT THERE ANY MORE */
	Object.keys(SESSION.peers).forEach(
		function(id)
		{
			const	here = answer.data.some(function(file) { return (file.name === id + ".who"); });

			if (!here || now - SESSION.peers[id].alive > SESSION_GONE)
				delete SESSION.peers[id];
		}
	);
	session_draw();
}

/* THE BAR AT THE TOP: THE SHARE CAN NOT BE REACHED (WORK GOES ON HERE) */
function
	session_lost(on)
{
	var		bar = DOM.GET.ID("session_lost");

	if (!on)
	{
		if (bar)
			bar.remove();

		return ;
	}

	if (bar)
		return ;

	bar = el("div", "session_lost", t(1421));
	bar.id = "session_lost";
	document.body.appendChild(bar);
}

/*
** THE OTHERS ON THIS MAP: THEIR CURSOR (THE SAME ART AS OURS: AN ARROW, A
** HAND, A MOVE ...) WITH THEIR PC'S NAME, AND WHAT THEY HAVE SELECTED, IN
** THEIR COLOUR. CALLED AGAIN WHEN THE VIEW MOVES.
*/
function
	session_draw()
{
	const	layer = session_layer();
	const	keep = {};

	if (!layer)
		return ;

	Object.keys(SESSION.peers).forEach(
		function(id)
		{
			const	peer = SESSION.peers[id];
			const	who = peer.who || {};
			const	cur = peer.cur;
			const	color = who.color || session_color(id);
			const	here = !!cur && cur.map === app.map_id && app.view === "map";

			if (!here)
				return ;

			/* THEIR CURSOR */
			if (cur.x !== null && cur.y !== null)
			{
				var		node = layer.querySelector("[data-peer=\"" + id + "\"]");
				const	at = to_screen({x: cur.x, y: cur.y});

				if (!node)
				{
					node = el("div", "peer_cursor");
					node.dataset.peer = id;
					node.appendChild(el("div", "peer_art"));
					node.appendChild(el("span", "peer_name"));
					layer.appendChild(node);
				}

				if (node.dataset.kind !== cur.kind)
				{
					const	art = session_cursor_art(cur.kind);

					node.dataset.kind = cur.kind;
					node.firstChild.innerHTML = art.svg;
					node.firstChild.style.left = -art.x + "px";
					node.firstChild.style.top = -art.y + "px";

					/* A LITTLE BIGGER THAN OUR OWN, AROUND ITS TIP */
					node.firstChild.style.transformOrigin = art.x + "px " + art.y + "px";
				}

				node.lastChild.textContent = who.host || id;
				node.style.setProperty("--peer", color);
				node.style.transform = "translate(" + Math.round(at.x) + "px, " + Math.round(at.y) + "px)";
				keep["c:" + id] = true;
			}

			/* WHAT THEY HAVE SELECTED */
			(cur.sel || []).forEach(
				function(item_id)
				{
					const	item = item_of(item_id);
					var		box_node = layer.querySelector("[data-peer-sel=\"" + id + ":" + item_id + "\"]");

					if (!item)
						return ;

					const	box = screen_box(item_box(item));

					if (!box_node)
					{
						box_node = el("div", "peer_sel");
						box_node.dataset.peerSel = id + ":" + item_id;
						layer.appendChild(box_node);
					}

					box_node.style.setProperty("--peer", color);
					box_node.style.left = (box.x - 3) + "px";
					box_node.style.top = (box.y - 3) + "px";
					box_node.style.width = (box.w + 6) + "px";
					box_node.style.height = (box.h + 6) + "px";
					keep["s:" + id + ":" + item_id] = true;
				}
			);
		}
	);

	/* THE ONES THAT LEFT OR WENT TO ANOTHER MAP */
	layer.querySelectorAll("[data-peer]").forEach(function(node) { if (!keep["c:" + node.dataset.peer]) node.remove(); });
	layer.querySelectorAll("[data-peer-sel]").forEach(function(node) { if (!keep["s:" + node.dataset.peerSel]) node.remove(); });
	session_count_draw();
}

/* THE LAYER OVER THE MAP THAT HOLDS THEIR CURSORS (MADE ONCE) */
function
	session_layer()
{
	if (SESSION.layer && SESSION.layer.isConnected)
		return (SESSION.layer);

	if (typeof(viewport) === "undefined" || !viewport)
		return (null);

	SESSION.layer = el("div", "peer_layer");
	viewport.appendChild(SESSION.layer);
	viewport.addEventListener("pointermove", session_mouse);
	viewport.addEventListener("pointerleave", session_mouse);
	return (SESSION.layer);
}

/* A CURSOR'S ART FOR ITS CSS KEYWORD: THE DRAWN CURSOR'S OWN, ELSE A PLAIN ARROW */
function
	session_cursor_art(kind)
{
	const	pick = typeof(CURSOR_KEYWORDS) !== "undefined" ? CURSOR_KEYWORDS[kind] || CURSOR_KEYWORDS["default"] : null;
	const	art = pick && typeof(cursor_turned) === "function" ? cursor_turned(Array.isArray(pick) ? pick[0] : pick, Array.isArray(pick) ? pick[1] : 0) : null;

	/*
	** ITS BODY TAKES THEIR COLOUR AND ITS EDGE GOES DARK (THE ART IS A BLACK
	** BODY WITH A WHITE EDGE): A YELLOW ARROW WITH A NAME BESIDE IT.
	*/
	if (art && art.src && art.src.indexOf("<svg") >= 0)
	{
		const	svg = art.src
			.replace(/fill="(black|#000|#000000|white|#fff|#ffffff)"/gi, "fill=\"var(--peer)\" style=\"fill: var(--peer)\"")
			.replace(/stroke="(white|#fff|#ffffff|black|#000|#000000)"/gi, "stroke=\"#16161A\"")
			.replace(/stroke-width="0?\.\d+"/g, "stroke-width=\"1.1\"");

		return ({svg: svg, x: art.x, y: art.y, w: art.w, h: art.h});
	}

	return ({svg: "<svg width=\"22\" height=\"22\" viewBox=\"0 0 22 22\"><path d=\"M3 2l14 8-6 1.5L8 18z\" fill=\"var(--peer)\" stroke=\"#1B1B1F\" stroke-width=\"1.5\" stroke-linejoin=\"round\"/></svg>", x: 3, y: 2, w: 22, h: 22});
}

/* IN THE TITLE BAR: HOW MANY ARE HERE, THEIR PC NAMES ON HOVER */
function
	session_count_draw()
{
	const	ids = Object.keys(SESSION.peers);
	var		chip = DOM.GET.ID("session_count");

	if (!ids.length || !SESSION.on)
	{
		if (chip)
			chip.remove();

		return ;
	}

	if (!chip)
	{
		chip = el("span", "session_count");
		chip.id = "session_count";
		DOM.GET.ID("project_name").insertAdjacentElement("afterend", chip);
	}

	chip.innerHTML = "";
	ids.forEach(
		function(id)
		{
			const	dot = el("i");

			dot.style.background = (SESSION.peers[id].who || {}).color || session_color(id);
			chip.appendChild(dot);
		}
	);
	chip.appendChild(el("span", null, t(1422, ids.length + 1)));
	chip.title = ids.map(function(id) { return ((SESSION.peers[id].who || {}).host || id); }).join("\n");
}

/* ******************************* SAVING ******************************* */

/*
** THE FILE'S PICTURE: THE PROJECT'S OWN ICON (SETTINGS), ELSE WHEN THE
** SETTING SAYS SO A SMALL PICTURE OF THE FIRST MAP, ELSE THE APP'S ICON
** (MAIN.C'S OWN). ANYONE CAN SEE A FILE'S PICTURE WITHOUT ITS PASSWORD.
*/
async function
	map_picture()
{
	const	map = app.doc.maps[0];
	const	box = bounds_of(map.items);

	if (app.doc.icon)
		return (app.doc.icon);

	if (!app.page.file_preview || !box)
		return (null);

	try
	{
		const	size = 256;
		const	scale = Math.min((size - 24) / box.w, (size - 24) / box.h);
		const	canvas = document.createElement("canvas");
		const	context = canvas.getContext("2d");

		canvas.width = size;
		canvas.height = size;
		context.fillStyle = "#1A1B1E";
		context.fillRect(0, 0, size, size);
		context.translate(size / 2 - (box.x + box.w / 2) * scale, size / 2 - (box.y + box.h / 2) * scale);
		context.scale(scale, scale);
		map.items.forEach(
			function(item)
			{
				context.strokeStyle = item.kind === "room" ? (item.color || "#8E93A0") : "#C9CDD6";
				context.fillStyle = item.kind === "room" ? "rgba(255,255,255,0.04)" : "rgba(245,183,49,0.35)";
				context.lineWidth = 2 / scale;
				context.beginPath();
				context.rect(item.x, item.y, item.w, item.h);
				context.fill();
				context.stroke();
			}
		);
		return (canvas.toDataURL("image/png").split(",")[1]);
	}
	catch (error)
	{
		return (null);
	}
}

async function
	project_save()
{
	if (!app.doc || app.readonly)
		return (false);

	const	answer = await call(
		"project.save",
		{
			doc: JSON.stringify(app.doc),
			files: doc_file_ids(),
			preview: await map_picture()
		}
	);

	if (!answer.ok)
	{
		toast_answer(answer);
		return (false);
	}

	app.dirty = false;
	show_title();
	toast(t(727), "good");
	return (true);
}

/* CHANGES NOT SAVED: SAVE, THROW AWAY, OR STAY. 1 = IT MAY CLOSE NOW */
async function
	project_close_asked()
{
	if (!app.doc || !app.dirty || app.readonly)
		return (true);

	const	choice = await ask(
		t(728),
		t(729, app.doc.name),
		[
			{text: t(901), value: null},
			{text: t(730), value: "drop", kind: "danger"},
			{text: t(731), value: "save", kind: "primary"}
		]
	);

	if (choice === "save")
		return (await project_save());

	return (choice === "drop");
}

async function
	project_close()
{
	search_clear();

	/* THE PROJECT'S SETTINGS GO WITH IT (THE APP'S TOO: THE START COMES BACK) */
	settings_close(true);
	await session_stop();
	await call("project.close", {});
	app.doc = null;
	app.path = null;
	app.dirty = false;
	app.undo = [];
	app.redo = [];
	ed.selection = [];
	ed.link = null;
	render_all();
	show_title();
}

/* LOCKS: SAVES WHAT CAN BE SAVED, CLOSES, AND ASKS FOR THE PASSWORD AGAIN */
async function
	project_lock()
{
	if (!app.doc)
		return ;

	const	path = app.path;

	if (app.dirty && !app.readonly)
		await project_save();

	if (modal_is_open())
		modal_close();

	const	locked = app.protected;

	await project_close();

	/* NOT PROTECTED: NOTHING TO UNLOCK, ONLY THE START SCREEN */
	app.locked_path = locked ? path : null;
	start_show();
}

/* THE WINDOW'S CLOSE BUTTON, ALT+F4 OR THE TASKBAR */
async function
	window_close()
{
	if (!(await project_close_asked()))
		return ;

	if (app.doc)
		await call("project.close", {});

	send("win:close");
}

/* A FILE KEPT IN THE PROJECT FROM A PATH, AS IT IS: {id, name, size} OR null */
async function
	te_file_store_path(path)
{
	const	answer = await call("file.add", {path: path});

	if (!answer.ok)
	{
		toast_answer(answer);
		return (null);
	}

	return ({id: answer.data.id, name: answer.data.name, size: answer.data.size, added: now_text()});
}

/* FILES DROPPED FROM EXPLORER: A PROJECT TO OPEN, A TYPE, OR FILES TO ADD */
async function
	files_dropped(paths)
{
	if (!paths || !paths.length)
		return ;

	if (!app.doc)
	{
		project_open_path(paths[0]);
		return ;
	}

	if (app.readonly)
		return ;

	/*
	** THE VARIANT EDITOR IS OPEN: PICTURES ARE THE MODEL'S PHOTOS, ANY OTHER
	** FILE ONE OF ITS FILES (A TYPE WITHOUT A MODEL TAKES NONE).
	*/
	if (app.te)
	{
		const	editor = app.te;

		app.drop_card = null;

		if (!editor.meta.model)
			return ;

		for (const path of paths)
		{
			const	file = /\.(jpe?g|png|webp|bmp|gif)$/i.test(path) ? await picture_store_path(path) : await te_file_store_path(path);

			if (file && app.te === editor)
				te_model_add(file, /\.(jpe?g|png|webp|bmp|gif)$/i.test(path) ? "photos" : "files");
		}

		return ;
	}

	/* DROPPED ON AN OBJECT'S PHOTOS OR FILES CARD: THEY ARE ITS (A PICTURE ON PHOTOS IS A PHOTO) */
	const	card = app.drop_card && Date.now() - app.drop_card.time < 3000 ? app.drop_card : null;

	app.drop_card = null;

	if (card && object_of(card.object))
	{
		for (const path of paths)
		{
			const	picture = /\.(jpe?g|png|webp|bmp|gif)$/i.exec(path);

			if (card.kind === "photos" && picture)
				await photo_add_path(object_of(card.object), path, "image/" + picture[1].toLowerCase().replace("jpg", "jpeg"));
			else
				await file_add_path_to(object_of(card.object), path);
		}

		return ;
	}

	/* DROPPED ON THE MAP: THERE (ELSE THE MIDDLE OF THE VIEW) */
	const	recent = app.drop_at && Date.now() - app.drop_at.time < 3000 ? app.drop_at.world : null;
	const	point = recent || to_world({x: viewport.clientWidth / 2, y: viewport.clientHeight / 2});
	const	placed = [];

	for (const path of paths)
	{
		/* AN OBJECT FILE (FROM SCOPE, OR EXPORTED): ITS OBJECTS COME IN */
		if (/\.png$/i.test(path) && (await object_import_path(path, point, placed)) !== "not_object")
			continue ;

		if (/\.svg$/i.test(path) && app.view === "types")
			await type_import(path);
		else if (app.view === "map" && selected_items().length === 1 && selected_items()[0].kind === "object")
		{
			const	object = object_of(selected_items()[0].object);
			const	picture = /\.(jpe?g|png|webp|bmp|gif)$/i.exec(path);

			/* A PHOTO DROPPED ON A SELECTED OBJECT IS ITS PHOTO, MADE SMALLER */
			if (picture)
				await photo_add_path(object, path, "image/" + picture[1].toLowerCase().replace("jpg", "jpeg"));
			else
				await file_add_path_to(object, path);
		}
		else
			await drawer_add_file(path);
	}

	/* SEVERAL OBJECTS AT ONCE: SIDE BY SIDE, NOT ON TOP OF EACH OTHER */
	if (placed.length)
		items_lay_out(placed, point);
}

/* ***************************** PROTECTION ***************************** */

/* WHAT project.save GETS: THE DOC, THE FILES IT USES, THE FILE'S PICTURE */
async function
	save_args(extra)
{
	icons_prune();

	return (Object.assign(
		{
			doc: JSON.stringify(app.doc),
			files: doc_file_ids(),
			preview: await map_picture()
		},
		extra || {}
	));
}

/* A NEW STATE FROM THE EXE: PROTECTED OR NOT, OPENED BY WHAT */
function
	protect_state(state)
{
	if (!state)
		return ;

	app.protected = !!state.protected;
	app.unlocked_by = state.unlocked_by || "plain";
}

/*
** A CHANGE TO THE WAYS IN: THE EXE WANTS PROOF (THE PASSWORD, THE RECOVERY
** CODE, OR A USB KEY OF THE PROJECT PLUGGED IN). ASKED ONLY WHEN NEEDED.
*/
async function
	auth_call(command, args)
{
	var		answer = await call(command, args);

	if (answer.code !== "auth")
		return (answer);

	const	secret = await ask_text(t(1026), t(1027), "", true);

	if (!secret)
		return ({ok: false, code: "cancel", error: ""});

	answer = await call(command, Object.assign({}, args, {old: secret, recovery: secret}));

	if (answer.code === "auth")
		toast(t(725), "error");

	return (answer);
}

/* TWO PASSWORD BOXES. RESOLVES WITH THE PASSWORD, OR null */
function
	ask_new_password(title, text)
{
	return (new Promise(
		function(resolve)
		{
			const	body = el("div", "stack");
			const	first = el("input", "input");
			const	again = el("input", "input");
			const	error = el("div", "form_error");
			var		answered = false;

			first.type = "password";
			again.type = "password";
			first.placeholder = t(710);
			again.placeholder = t(711);

			if (text)
				body.appendChild(el("p", "muted", text));

			[first, again, error].forEach(function(node) { body.appendChild(node); });

			function
				done()
			{
				if (first.value.length < 8)
				{
					error.textContent = t(715);
					return ;
				}

				if (first.value !== again.value)
				{
					error.textContent = t(716);
					return ;
				}

				answered = true;
				modal_close();
				resolve(first.value);
			}

			again.addEventListener("keydown", function(event) { if (event.key === "Enter") done(); });
			modal_open({
				title: title,
				body: body,
				buttons: [
					{text: t(901), run: function() { modal_close(); }},
					{text: t(1021), kind: "primary", run: done}
				],
				on_close: function()
				{
					if (!answered)
						resolve(null);
				}
			});
			setTimeout(function() { first.focus(); }, 30);
		}
	));
}

/* THE RECOVERY CODE, SHOWN ONCE */
function
	recovery_show(code)
{
	return (new Promise(
		function(resolve)
		{
			const	body = el("div", "stack");

			body.appendChild(el("p", "muted", t(1023)));
			body.appendChild(el("div", "recovery_code", code));
			modal_open({
				title: t(1022),
				body: body,
				buttons: [
					{text: t(1024), icon: "copy", run: function() { call("secret.copy", {text: code}); toast(t(1024), "good"); }},
					{text: t(1025), kind: "primary", run: function() { modal_close(); }}
				],
				on_close: resolve
			});
		}
	));
}

async function
	protect_on()
{
	const	password = await ask_new_password(t(1019, app.doc.name), t(1020));

	if (!password)
		return ;

	const	answer = await call("project.protect", await save_args({password: password}));

	if (!answer.ok)
	{
		toast_answer(answer);
		return ;
	}

	protect_state(answer.data.state);
	app.dirty = false;
	show_title();
	await recovery_show(answer.data.recovery);
	toast(t(1048, app.doc.name), "good");
	settings_draw();
}

async function
	protect_off()
{
	const	go = await ask(t(1011), t(1031), [{text: t(901), value: false}, {text: t(1032), value: true, kind: "danger"}]);

	if (!go)
		return ;

	const	answer = await auth_call("project.unprotect", await save_args());

	if (!answer.ok)
	{
		toast_answer(answer);
		return ;
	}

	protect_state(answer.data.state);
	app.dirty = false;
	show_title();
	toast(t(1033), "good");
	settings_draw();
}

async function
	password_change()
{
	const	password = await ask_new_password(t(1009), null);

	if (!password)
		return ;

	const	answer = await auth_call("project.password", {password: password});

	if (!answer.ok)
		toast_answer(answer);
	else
		toast(t(1030), "good");
}

async function
	recovery_new()
{
	const	answer = await auth_call("project.recovery", {});

	if (!answer.ok)
	{
		toast_answer(answer);
		return ;
	}

	await recovery_show(answer.data.recovery);
	toast(t(1034), "good");
}

async function
	key_add(key)
{
	const	answer = await auth_call("project.key_add", {id: key.id});

	if (!answer.ok)
	{
		toast_answer(answer);
		return ;
	}

	toast(t(1035, key.label), "good");
	settings_draw();
}

async function
	key_remove(slot)
{
	const	go = await ask(t(1014), t(1036, slot.label), [{text: t(901), value: false}, {text: t(1014), value: true, kind: "danger"}]);

	if (!go)
		return ;

	const	answer = await auth_call("project.key_remove", {id: slot.id});

	if (!answer.ok)
		toast_answer(answer);

	settings_draw();
}

/*
** MAKES A USB STICK A KEY: PICK THE STICK, WHOSE IT IS, TYPE "ERASE". THE
** EXE CHECKS IT IS STILL THE SAME STICK, ASKS WINDOWS (UAC), RUNS DISKPART.
*/
async function
	usb_make()
{
	const	answer = await call("usb.list", {});
	const	body = el("div", "stack");
	const	list = el("div", "stick_list");
	const	label = el("input", "input");
	const	confirm = el("input", "input");
	const	error = el("div", "form_error");
	const	word = t(1057);
	var		picked = null;

	if (!answer.ok)
	{
		toast_answer(answer);
		return ;
	}

	body.appendChild(el("p", "muted", t(1038)));
	body.appendChild(list);

	if (!answer.data.length)
		list.appendChild(el("p", "muted", t(1039)));

	answer.data.forEach(
		function(stick)
		{
			const	row = button("stick_row", "usb", null, null);
			const	text = el("div");
			const	notes = [size_text(stick.size)];

			if (stick.letters)
				notes.push(stick.letters);

			if (stick.key)
				notes.push(t(1041));

			if (stick.system)
				notes.push(t(1040));

			text.appendChild(el("b", null, stick.name || "USB"));
			text.appendChild(el("small", null, notes.join(" · ")));
			row.appendChild(text);
			row.disabled = !!stick.system;
			row.addEventListener(
				"click",
				function()
				{
					picked = stick;
					list.querySelectorAll(".stick_row").forEach(function(other) { DOM.CLASS.REMOVE(other, "active"); });
					DOM.CLASS.ADD(row, "active");
				}
			);
			list.appendChild(row);
		}
	);
	label.placeholder = t(1043);
	label.maxLength = 32;
	confirm.placeholder = word;
	body.appendChild(el("label", "muted", t(1042)));
	body.appendChild(label);
	body.appendChild(el("label", "muted", t(1044, word)));
	body.appendChild(confirm);
	body.appendChild(error);
	modal_open({
		title: t(1037),
		body: body,
		buttons: [
			{text: t(901), run: function() { modal_close(); }},
			{
				text: t(1045),
				kind: "danger",
				run: async function()
				{
					error.textContent = "";

					if (!picked)
					{
						error.textContent = t(1058);
						return ;
					}

					if (!label.value.trim())
					{
						error.textContent = t(1042);
						return ;
					}

					if (confirm.value.trim().toUpperCase() !== word.toUpperCase())
					{
						error.textContent = t(1044, word);
						return ;
					}

					error.textContent = t(1046);

					const	made = await call("usb.prepare", {disk: picked.disk, name: picked.name, size: picked.size, label: label.value.trim()});

					if (!made.ok)
					{
						error.textContent = made.error;
						return ;
					}

					modal_close();
					toast(t(1047), "good");
					settings_draw();
				}
			}
		]
	});
}

/* THE "PROTECTION" CARD OF THE SETTINGS: FILLED WHEN project.keys ANSWERS */
async function
	protect_card_fill(box)
{
	const	answer = await call("project.keys", {});

	box.innerHTML = "";

	if (!answer.ok || !app.doc)
		return ;

	protect_state(answer.data.state);

	if (app.readonly)
	{
		box.appendChild(el("p", "muted", t(1055)));
		return ;
	}

	if (!app.protected)
	{
		box.appendChild(setting_row(t(1001), t(1002), button("button primary", "shield", t(1003), protect_on)));
		box.appendChild(setting_row(t(1017), t(1059), button("button", "usb", t(1017), usb_make)));
		return ;
	}

	const	by = {password: t(1006), usb: t(1007), recovery: t(1008)}[app.unlocked_by] || app.unlocked_by;
	const	keys = el("div", "key_list");
	const	slots = answer.data.slots.filter(function(slot) { return (slot.kind === "usb"); });
	const	strangers = answer.data.plugged.filter(function(key) { return (!key.known); });

	box.appendChild(setting_row(t(1004), t(1005, by), el("span", "pill good", t(1004))));
	box.appendChild(setting_row(t(1009), null, button("button", "key", t(1009), password_change)));
	box.appendChild(setting_row(t(1010), t(1060), button("button", "file", t(1010), recovery_new)));
	box.appendChild(el("div", "card_sub", t(1012)));

	if (!slots.length)
		keys.appendChild(el("p", "muted", t(1013)));

	slots.forEach(
		function(slot)
		{
			const	plugged = answer.data.plugged.some(function(key) { return (key.id === slot.id); });

			keys.appendChild(setting_row(slot.label || "USB", plugged ? t(1061) : null, button("button quiet", "trash", t(1014), function() { key_remove(slot); })));
		}
	);
	strangers.forEach(
		function(key)
		{
			keys.appendChild(setting_row(key.label || "USB", t(1015), button("button primary", "plus", t(1016), function() { key_add(key); })));
		}
	);
	box.appendChild(keys);
	box.appendChild(
		el("div", "row end")
	).append(
		button("button", "search", t(1018), function() { settings_draw(); }),
		button("button", "usb", t(1017), usb_make)
	);
	box.appendChild(setting_row(t(1011), t(1062), button("button danger", null, t(1011), protect_off)));
}

/* ***************************** THE ICON ******************************* */

/*
** THE CROPPER: THE PICTURE UNDER A SQUARE FRAME. DRAG IT TO MOVE IT, THE
** WHEEL OR THE SLIDER ZOOMS (OUT TOO: A LOGO GETS ROOM AROUND IT), TURN IT
** BY 90 DEGREES, PICK WHAT IS BEHIND IT (NOTHING, WHITE, DARK). THE PREVIEWS
** ARE WHAT EXPLORER AND THE RECENT LIST SHOW. A PROMISE: THE ICON (PNG
** BASE64, 256 X 256), null WHEN THE PICTURE CAN NOT BE READ, false WHEN IT
** IS CLOSED.
*/
const	CROP_STAGE = 360; /* THE BOARD, IN CSS PIXELS */
const	CROP_FRAME = 280; /* THE SQUARE ON IT THAT BECOMES THE ICON */

function
	icon_crop(base64, mime)
{
	return (new Promise(
		function(resolve)
		{
			const	picture = new Image();

			picture.onerror = function() { resolve(null); };
			picture.onload = function() { icon_crop_open(picture, resolve); };
			picture.src = "data:" + mime + ";base64," + base64;
		}
	));
}

function
	icon_crop_open(picture, resolve)
{
	const	width = picture.naturalWidth || 256;
	const	height = picture.naturalHeight || 256;
	const	body = el("div", "crop_box");
	const	stage = el("canvas", "crop_stage");
	const	side = el("div", "crop_side");
	const	big = el("canvas", "crop_preview big");
	const	small = el("canvas", "crop_preview small");
	const	zoom = el("input", "crop_zoom");
	const	turn_row = el("div", "row");
	const	back = el("div", "crop_backs");
	const	ratio = window.devicePixelRatio || 1;
	const	state = {turn: 0, cx: width / 2, cy: height / 2, k: 1, back: "none", drag: null, done: false};
	var		fit = 1;

	/* THE PICTURE'S SIZE AS IT IS TURNED */
	function
		turned()
	{
		return (state.turn % 2 ? {w: height, h: width} : {w: width, h: height});
	}

	/* COVERS THE FRAME, CENTRED: WHERE IT STARTS, AND AFTER A TURN */
	function
		reset()
	{
		const	size = turned();

		fit = CROP_FRAME / Math.min(size.w, size.h);
		state.k = fit;
		state.cx = size.w / 2;
		state.cy = size.h / 2;
		zoom.value = 100;
	}

	/* THE PICTURE ON A CANVAS: centre AT THE FRAME'S MIDDLE, scale PIXELS FOR EACH OF ITS PIXELS */
	function
		paint(context, centre, scale, frame)
	{
		const	size = turned();

		if (state.back !== "none")
		{
			context.fillStyle = state.back === "white" ? "#FFFFFF" : "#1B1C21";
			context.fillRect(centre - frame / 2, centre - frame / 2, frame, frame);
		}

		context.save();
		context.translate(centre, centre);
		context.scale(scale, scale);
		context.translate(-state.cx, -state.cy);
		context.translate(size.w / 2, size.h / 2);
		context.rotate(state.turn * Math.PI / 2);
		context.imageSmoothingQuality = "high";
		context.drawImage(picture, -width / 2, -height / 2);
		context.restore();
	}

	function
		draw()
	{
		const	context = stage.getContext("2d");
		const	edge = (CROP_STAGE - CROP_FRAME) / 2;

		context.setTransform(ratio, 0, 0, ratio, 0, 0);
		context.clearRect(0, 0, CROP_STAGE, CROP_STAGE);

		/* SEE-THROUGH SHOWS AS SQUARES */
		if (state.back === "none")
			for (var y = 0; y < CROP_STAGE; y += 12)
				for (var x = (y / 12) % 2 ? 12 : 0; x < CROP_STAGE; x += 24)
				{
					context.fillStyle = "rgba(128, 128, 128, 0.16)";
					context.fillRect(x, y, 12, 12);
				}

		paint(context, CROP_STAGE / 2, state.k, CROP_FRAME);

		/* OUTSIDE THE FRAME IS DIMMED */
		context.fillStyle = "rgba(0, 0, 0, 0.55)";
		context.beginPath();
		context.rect(0, 0, CROP_STAGE, CROP_STAGE);
		context.rect(edge, edge, CROP_FRAME, CROP_FRAME);
		context.fill("evenodd");
		context.strokeStyle = "rgba(255, 255, 255, 0.85)";
		context.lineWidth = 1.5;
		context.strokeRect(edge, edge, CROP_FRAME, CROP_FRAME);
		[[big, 96], [small, 24]].forEach(
			function(pair)
			{
				const	one = pair[0].getContext("2d");

				one.setTransform(ratio, 0, 0, ratio, 0, 0);
				one.clearRect(0, 0, pair[1], pair[1]);
				paint(one, pair[1] / 2, state.k * pair[1] / CROP_FRAME, pair[1]);
			}
		);
	}

	/* ZOOMS TO k AROUND A POINT OF THE BOARD (ITS MIDDLE WITHOUT ONE) */
	function
		zoom_to(k, at)
	{
		const	point = at || {x: CROP_STAGE / 2, y: CROP_STAGE / 2};
		const	next = clamp(k, fit * 0.4, fit * 8);
		const	wx = state.cx + (point.x - CROP_STAGE / 2) / state.k;
		const	wy = state.cy + (point.y - CROP_STAGE / 2) / state.k;

		state.cx = wx - (point.x - CROP_STAGE / 2) / next;
		state.cy = wy - (point.y - CROP_STAGE / 2) / next;
		state.k = next;
		zoom.value = Math.round(next / fit * 100);
		draw();
	}

	function
		finish(value)
	{
		if (state.done)
			return ;

		state.done = true;
		resolve(value);
	}

	[[stage, CROP_STAGE], [big, 96], [small, 24]].forEach(
		function(pair)
		{
			pair[0].width = pair[1] * ratio;
			pair[0].height = pair[1] * ratio;
			pair[0].style.width = pair[1] + "px";
			pair[0].style.height = pair[1] + "px";
		}
	);
	stage.addEventListener(
		"pointerdown",
		function(event)
		{
			stage.setPointerCapture(event.pointerId);
			state.drag = {x: event.clientX, y: event.clientY, cx: state.cx, cy: state.cy};
		}
	);
	stage.addEventListener(
		"pointermove",
		function(event)
		{
			if (!state.drag)
				return ;

			state.cx = state.drag.cx - (event.clientX - state.drag.x) / state.k;
			state.cy = state.drag.cy - (event.clientY - state.drag.y) / state.k;
			draw();
		}
	);
	stage.addEventListener("pointerup", function() { state.drag = null; });
	stage.addEventListener(
		"wheel",
		function(event)
		{
			const	box = stage.getBoundingClientRect();

			event.preventDefault();
			zoom_to(state.k * Math.pow(1.0015, -event.deltaY), {x: event.clientX - box.left, y: event.clientY - box.top});
		},
		{passive: false}
	);
	zoom.type = "range";
	zoom.min = 40;
	zoom.max = 800;
	zoom.addEventListener("input", function() { zoom_to(fit * Number(zoom.value) / 100, null); });
	turn_row.appendChild(button("icon_button", "undo", null, function() { state.turn = (state.turn + 3) % 4; reset(); draw(); })).title = t(1383);
	turn_row.appendChild(button("icon_button", "redo", null, function() { state.turn = (state.turn + 1) % 4; reset(); draw(); })).title = t(1384);
	turn_row.appendChild(button("button quiet", "fit", t(1385), function() { reset(); draw(); }));
	[["none", 1386], ["white", 1387], ["dark", 1388]].forEach(
		function(pair)
		{
			const	one = el("button", "crop_back" + (state.back === pair[0] ? " active" : ""), t(pair[1]));

			one.type = "button";
			one.addEventListener(
				"click",
				function()
				{
					state.back = pair[0];
					back.querySelectorAll(".crop_back").forEach(function(node) { node.classList.toggle("active", node === one); });
					draw();
				}
			);
			back.appendChild(one);
		}
	);
	side.appendChild(el("b", "small", t(1389)));
	side.appendChild(el("div", "crop_previews")).append(big, small);
	side.appendChild(el("b", "small", t(1390)));
	side.appendChild(zoom);
	side.appendChild(turn_row);
	side.appendChild(el("b", "small", t(1391)));
	side.appendChild(back);
	side.appendChild(el("p", "muted small", t(1392)));
	body.appendChild(stage);
	body.appendChild(side);
	reset();
	modal_open({
		title: t(1130),
		body: body,
		on_close: function() { finish(false); },
		buttons: [
			{text: t(901), run: function() { finish(false); modal_close(); }},
			{
				text: t(1393),
				icon: "save",
				kind: "primary",
				run: function()
				{
					const	canvas = document.createElement("canvas");

					canvas.width = 256;
					canvas.height = 256;
					paint(canvas.getContext("2d"), 128, state.k * 256 / CROP_FRAME, 256);
					finish(canvas.toDataURL("image/png").split(",")[1]);
					modal_close();
				}
			}
		]
	});
	modal_layer.querySelector(".modal").style.width = "660px";
	draw();
}

async function
	icon_choose()
{
	const	path = await window.qp.browse("open", t(1131));
	const	types = {png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", svg: "image/svg+xml", ico: "image/x-icon"};

	if (!path)
		return ;

	const	answer = await call("disk.read_picture", {path: path});

	if (!answer.ok)
	{
		toast_answer(answer);
		return ;
	}

	const	made = await icon_crop(answer.data, types[path.split(".").pop().toLowerCase()] || "image/png");

	/* THE CROPPER WAS CLOSED: NOTHING CHANGES */
	if (made === false)
		return ;

	if (!made)
	{
		toast(t(1132), "error");
		return ;
	}

	change(function() { app.doc.icon = made; });
	await project_save();
	settings_draw();
}

async function
	icon_remove()
{
	change(function() { delete app.doc.icon; });
	await project_save();
	settings_draw();
}

/* THE ICON ROW OF THE SETTINGS: THE PICTURE, CHOOSE, REMOVE */
function
	icon_row()
{
	const	right = el("div", "row");
	var		picture = el("span", "brand_mark big");

	if (app.doc.icon)
	{
		picture = el("img", "project_icon");
		picture.alt = "";
		picture.src = "data:image/png;base64," + app.doc.icon;
	}

	right.appendChild(picture);

	if (!app.readonly)
	{
		right.appendChild(button("button", "image", t(1131), icon_choose));

		if (app.doc.icon)
			right.appendChild(button("button quiet", "trash", null, icon_remove));
	}

	return (setting_row(t(1130), t(1133), right));
}
