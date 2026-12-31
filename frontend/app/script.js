/******************************************************************************\
# JS - script                                    #       Maximum Tension       #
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
** THE START OF THE PAGE: THE WINDOW'S FRAME (TITLE BAR, EDGES, GLASS), THE
** DOCK, THE KEYBOARD, AND DRAWING EVERYTHING AGAIN AFTER A CHANGE.
*/

const	html = DOM.GET.ID("html");
const	frame = DOM.GET.ID("frame");
const	title_bar = DOM.GET.ID("title_bar");
const	project_name = DOM.GET.ID("project_name");
const	project_dirty = DOM.GET.ID("project_dirty");
const	project_readonly = DOM.GET.ID("project_readonly");
const	drop_veil = DOM.GET.ID("drop_veil");

/* ****************************** DRAWING ******************************* */

function
	render_all()
{
	const	has = !!app.doc;

	DOM.GET.ID("dock").style.visibility = has ? "" : "hidden";

	if (!has)
	{
		inspector_box.innerHTML = "";
		map_list.innerHTML = "";
		layer_list.innerHTML = "";
		layer_rooms.innerHTML = "";
		layer_links.innerHTML = "";
		layer_items.innerHTML = "";
		ed.nodes = {};
		ed.link_nodes = {};
		overlay_svg.innerHTML = "";
		return ;
	}

	vault_check();
	editor_selection_clean();
	maps_draw();

	if (app.view === "map")
	{
		map_draw();
		layers_draw();
		library_draw();
		inspector_draw();
	}
	else if (app.view === "objects")
		objects_draw();
	else if (app.view === "drawer")
		drawer_draw();
	else if (app.view === "types")
		types_draw();
	else if (app.view === "vault")
		vault_draw();

	settings_draw();

	DOM.GET.ID("undo_button").disabled = !app.undo.length || app.readonly;
	DOM.GET.ID("redo_button").disabled = !app.redo.length || app.readonly;
	object_window_refresh();
	show_title();
}

function
	show_title()
{
	project_name.textContent = app.doc ? app.doc.name : "";
	project_dirty.hidden = !(app.doc && app.dirty);
	project_readonly.hidden = !(app.doc && app.readonly);
	document.title = app.doc ? app.doc.name + (app.dirty ? " •" : "") + " — Quantum Plan" : "Quantum Plan";
}

function
	view_show(name)
{
	/* THE CATALOG FORGETS WHICH FAMILIES WERE OPENED WHEN IT IS LEFT */
	if (app.view === "types" && name !== "types")
		app.catalog_open = {};

	app.view = name;
	["map", "objects", "drawer", "vault", "types"].forEach(
		function(view)
		{
			DOM.GET.ID("view_" + view).hidden = view !== name;
		}
	);
	document.querySelectorAll(".dock_button").forEach(
		function(node)
		{
			DOM.CLASS[node.dataset.view === name ? "ADD" : "REMOVE"](node, "active");
		}
	);
	render_all();

	if (name === "map")
		setTimeout(overlay_draw, 0);
}

/* **************************** THE WINDOW ****************************** */

/*
** WHERE THE GLASS GOES: THE FRAME, IN WINDOW PIXELS, WITH ITS ROUND CORNER. WINDOWS
** BLURS IT ANEW WHENEVER SOMETHING MOVES OVER IT, EVEN THE CURSOR. THE START IS
** SOLID, SO THERE ONLY THE TITLE BAR HAS GLASS (ITS LOWER CORNERS ARE BEHIND THE
** START).
*/
function
	glass_send()
{
	const	ratio = window.devicePixelRatio || 1;
	const	box = frame.getBoundingClientRect();
	const	solid = !start_box.hidden && !start_box.classList.contains("leaving") && html.dataset.scene !== "1";
	var		corner = 16;
	var		height = box.height;

	if (!app.state || !app.state.alpha)
		return ;

	/* WHILE IT UNFOLDS OR FOLDS UP THE GLASS IS WHERE IT IS (scene_open_set) */
	if (SCENE.folding)
		return ;

	if (html.dataset.maximized === "1")
		corner = 0;

	if (solid)
		height = DOM.GET.ID("title_bar").getBoundingClientRect().bottom - box.top + corner + 2;

	send("win:glass:" + [box.left, box.top, box.width, height, corner].map(function(value) { return (Math.round(value * ratio)); }).join(","));
}

/* ************************** COMING AND GOING ************************** */

/*
** THE APP'S ICON WITH ELECTRONS AROUND IT. IT IS THERE BEFORE THE PAGE IS
** (SPLASH.H), THE WINDOW UNFOLDS OUT OF IT AND IT FLIES TO ITS PLACE. ON THE WAY
** OUT IT COMES BACK TO THE MIDDLE, WAITS THERE WHILE SOMETHING IS WRITTEN, AND
** THE WINDOW FOLDS UP INTO IT. IT ALSO SHOWS WHAT IS GOING ON WHENEVER THE WHOLE
** APP HAS TO WAIT (wait_show).
**
** x, y: ITS MIDDLE, size: ITS ICON IN PIXELS, wide: HOW FAR ITS ELECTRONS ARE OUT
** (0 - 1), seen: 0 - 1. scene_draw DRAWS THE SAME ORBITS AS SPLASH.H.
*/
const	SCENE = {
	box: null,
	canvas: null,
	icon: null,
	raf: 0,
	begin: 0, /* performance.now() OF ITS TIME 0 */
	x: 0,
	y: 0,
	size: 96,
	wide: 0,
	seen: 1,
	folding: false,
	played: false, /* THE WAY IN IS OVER (OR THERE WAS NONE) */
	wait: null
};
const	SCENE_SIDE = 240;
const	SCENE_ICON = 96;

/* "ANIMATIONS" OFF, WINDOWS' OWN SETTING FOR IT, OR NOBODY IS LOOKING */
function
	scene_still()
{
	return (
		(app.page && app.page.motion === false) ||
		(app.state && app.state.alpha === false) || /* A WINDOW THAT CAN NOT BE SEEN THROUGH */
		document.hidden ||
		(!!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)
	);
}

function
	scene_make()
{
	if (SCENE.box)
		return ;

	SCENE.box = el("div", "scene");
	SCENE.canvas = el("canvas", "scene_mark");
	SCENE.canvas.width = SCENE_SIDE * 2;
	SCENE.canvas.height = SCENE_SIDE * 2;
	SCENE.box.setAttribute("aria-hidden", "true");
	SCENE.box.appendChild(SCENE.canvas);
	document.body.appendChild(SCENE.box);
	SCENE.raf = requestAnimationFrame(scene_loop);
}

function
	scene_drop()
{
	cancelAnimationFrame(SCENE.raf);

	if (SCENE.box)
		SCENE.box.remove();

	SCENE.box = null;
	SCENE.canvas = null;
}

function
	scene_loop(now)
{
	SCENE.raf = requestAnimationFrame(scene_loop);
	scene_draw(now - SCENE.begin);
}

/* HALF OF THE RINGS AND ELECTRONS: BEHIND THE ICON, OR BEFORE IT */
function
	scene_orbits(context, time, front)
{
	const	middle = SCENE_SIDE / 2;

	function
		spot(orbit, angle)
	{
		const	tilt = orbit * Math.PI / 3;
		const	along = Math.cos(angle) * 98 * SCENE.wide;
		const	across = Math.sin(angle) * 33 * SCENE.wide;

		return ([middle + along * Math.cos(tilt) - across * Math.sin(tilt), middle + along * Math.sin(tilt) + across * Math.cos(tilt)]);
	}

	for (let orbit = 0; orbit < 3; orbit++)
	{
		context.globalAlpha = 0.16 * SCENE.wide;
		context.strokeStyle = "#F5B731";
		context.lineWidth = 1.2;
		context.beginPath();
		context.ellipse(middle, middle, 98 * SCENE.wide, 33 * SCENE.wide, orbit * Math.PI / 3, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
		context.stroke();

		for (let dot = 52; dot >= 0; dot--)
		{
			const	angle = time / 1500 * 2 * Math.PI + orbit * 2 * Math.PI / 3 - dot * 0.025;
			const	how = 1 - dot / 53;

			if ((Math.sin(angle) >= 0) !== front)
				continue ;

			const	at = spot(orbit, angle);

			if (dot === 0)
			{
				const	glow = context.createRadialGradient(at[0], at[1], 0, at[0], at[1], 10);

				glow.addColorStop(0, "rgba(245, 183, 49, 0.55)");
				glow.addColorStop(0.5, "rgba(245, 183, 49, 0.14)");
				glow.addColorStop(1, "rgba(245, 183, 49, 0)");
				context.globalAlpha = SCENE.wide;
				context.fillStyle = glow;
				context.beginPath();
				context.arc(at[0], at[1], 10, 0, Math.PI * 2);
				context.fill();
			}

			context.globalAlpha = how * how * SCENE.wide;
			context.fillStyle = dot === 0 ? "#FFF3D0" : "#F5B731";
			context.beginPath();
			context.arc(at[0], at[1], 0.8 + 2.4 * how, 0, Math.PI * 2);
			context.fill();
		}
	}
}

/* THE MARK, TIME MS AFTER IT BEGAN, AND WHERE IT IS */
function
	scene_draw(time)
{
	const	context = SCENE.canvas.getContext("2d");
	const	from = (SCENE_SIDE - SCENE_ICON) / 2;
	const	scale = SCENE.size / SCENE_ICON;

	context.setTransform(2, 0, 0, 2, 0, 0);
	context.clearRect(0, 0, SCENE_SIDE, SCENE_SIDE);

	if (SCENE.wide > 0.01)
		scene_orbits(context, time, false);

	context.globalAlpha = 1;

	if (SCENE.icon)
		context.drawImage(SCENE.icon, from, from, SCENE_ICON, SCENE_ICON);
	else
	{
		context.fillStyle = "#F5B731";
		context.beginPath();
		context.roundRect(from, from, SCENE_ICON, SCENE_ICON, 24);
		context.fill();
	}

	if (SCENE.wide > 0.01)
		scene_orbits(context, time, true);

	SCENE.canvas.style.transform = "translate(" + (SCENE.x - SCENE_SIDE / 2) + "px, " + (SCENE.y - SCENE_SIDE / 2) + "px) scale(" + scale + ")";
	SCENE.canvas.style.opacity = SCENE.seen;
}

/*
** HOW FAR THE WINDOW IS UNFOLDED: 0 IS AS SMALL AS THE ICON IN ITS MIDDLE, 1 IS
** ALL OF IT. WINDOWS' GLASS BEHIND IT GOES ALONG. inside: HOW MUCH OF WHAT IS IN
** IT IS THERE (0 - 1), ITS PARTS ONE AFTER THE OTHER.
*/
function
	scene_open_set(open, inside)
{
	const	box = frame.getBoundingClientRect();
	const	ratio = window.devicePixelRatio || 1;
	const	whole = html.dataset.maximized === "1" ? 0 : 16;
	const	small = SCENE_ICON - 6;
	const	wide = small + (box.width - small) * open;
	const	high = small + (box.height - small) * Math.pow(open, 1.15);
	const	left = (box.width - wide) / 2;
	const	top = (box.height - high) / 2;
	const	corner = 22 + (whole - 22) * open;

	SCENE.folding = open < 1;
	html.dataset.scene = "1";
	[["--in_a", 0], ["--in_b", 0.18], ["--in_c", 0.36]].forEach(function(part) { frame.style.setProperty(part[0], Math.max(0, Math.min(1, (inside - part[1]) / 0.64))); });
	frame.style.clipPath = open < 1 ? "inset(" + top + "px " + left + "px " + top + "px " + left + "px round " + corner + "px)" : "";

	if (app.state && app.state.alpha)
		send("win:glass:" + (open > 0.02 ? [box.left + left, box.top + top, wide, high, corner].map(function(value) { return (Math.round(value * ratio)); }).join(",") : ""));

	if (open >= 1 && inside >= 1)
	{
		delete html.dataset.scene;
		["--in_a", "--in_b", "--in_c"].forEach(function(name) { frame.style.removeProperty(name); });
		glass_send();
	}
}

/*
** step(0 - 1) ON EVERY PICTURE FOR SOME TIME. RESOLVES WHEN IT IS OVER, ALSO WHEN
** NO PICTURE COMES ANY MORE (THE WINDOW WAS MINIMIZED MEANWHILE).
*/
function
	scene_play(length, step)
{
	return (new Promise(
		function(resolve)
		{
			const	begin = performance.now();
			var		over = false;

			function
				end()
			{
				if (over)
					return ;

				over = true;
				clearTimeout(late);
				step(1);
				resolve();
			}

			function
				next()
			{
				const	now = (performance.now() - begin) / length;

				if (over)
					return ;

				if (now >= 1)
				{
					end();
					return ;
				}

				step(Math.max(0, now));
				requestAnimationFrame(next);
			}

			const	late = setTimeout(end, length + 400);

			next();
		}
	));
}

/* A PART OF A TIME: 0 BEFORE from, 1 AFTER to, AND SOFT AT BOTH ENDS OR ONLY AT THE LAST ONE */
function
	scene_part(now, from, to, both)
{
	const	at = Math.max(0, Math.min(1, (now - from) / (to - from)));

	if (both)
		return (at < 0.5 ? 4 * at * at * at : 1 - Math.pow(2 - 2 * at, 3) / 2);

	return (1 - Math.pow(1 - at, 4));
}

/* WHERE THE ICON LIVES NOW: ON THE START'S CARD, OR IN THE TITLE BAR */
function
	scene_home()
{
	const	big = start_box.querySelector(".app_logo");

	if (!start_box.hidden && !start_box.classList.contains("leaving") && !big.hidden)
		return (big);

	return (DOM.GET.ID("title_bar").querySelector(".app_logo"));
}

function
	scene_middle()
{
	const	box = frame.getBoundingClientRect();

	return ({x: box.left + box.width / 2, y: box.top + box.height / 2});
}

/* THE MARK ON ITS WAY: how 0 IS THE MIDDLE, 1 IS ITS HOME (THE REAL ONE HIDES MEANWHILE) */
function
	scene_fly(home, how)
{
	var		box = home.getBoundingClientRect();
	const	middle = scene_middle();

	/* IT WENT AWAY MEANWHILE (THE START WAS LEFT) */
	if (!box.width)
		box = DOM.GET.ID("title_bar").querySelector(".app_logo").getBoundingClientRect();

	SCENE.x = middle.x + (box.left + box.width / 2 - middle.x) * how;
	SCENE.y = middle.y + (box.top + box.height / 2 - middle.y) * how;
	SCENE.size = SCENE_ICON + (box.width - SCENE_ICON) * how;
}

/*
** THE PAGE IS DRAWN: THE WINDOW MAY BE SEEN ("shown" COMES WHEN IT IS). BY THEN IT
** IS FOLDED UP BEHIND THE ICON, SO THE FIRST PICTURE IS ALREADY RIGHT. html HAS
** data-coming FROM THE START: NOTHING ELSE WAS EVER DRAWN.
*/
function
	scene_ready()
{
	if (!scene_still())
	{
		scene_make();
		SCENE.begin = performance.now();
		SCENE.wide = 1;
		scene_fly(scene_home(), 0);
		scene_open_set(0, 0);
	}

	delete html.dataset.coming;
	send("win:ready");
	setTimeout(function() { scene_in(0); }, 2500); /* IT MAY WAIT FOR THE SPLASH (REVEAL IN main.c) */
}

/*
** THE WAY IN. THE WINDOW IS SEEN FROM NOW ON, FOLDED UP BEHIND THE ICON THAT WAS
** THERE ALREADY; time: HOW LONG THAT ONE HAS BEEN TURNING.
*/
async function
	scene_in(time)
{
	if (SCENE.played)
		return ;

	SCENE.played = true;
	SCENE.begin = performance.now() - (time || 0);

	if (scene_still())
	{
		scene_drop();
		scene_open_set(1, 1);
		return ;
	}

	const	home = scene_home();

	scene_make();
	scene_fly(home, 0);
	SCENE.wide = 1;
	SCENE.seen = 1;
	home.style.visibility = "hidden";
	scene_open_set(0, 0);
	scene_draw(time || 0);
	await scene_play(
		900,
		function(now)
		{
			scene_open_set(scene_part(now, 0.1, 0.82), Math.max(0, Math.min(1, (now - 0.3) / 0.7)));
			scene_fly(home, scene_part(now, 0.12, 0.72, true));
			SCENE.wide = 1 - scene_part(now, 0.08, 0.5, true);
		}
	);
	home.style.visibility = "";

	/* SOMETHING IS BEING WAITED FOR ALREADY: IT HAS THE MARK NOW */
	if (!SCENE.wait)
		scene_drop();
}

/* THE WAY OUT: EVERYTHING GOES INTO THE ICON, AND THE ICON IS GONE */
async function
	scene_out()
{
	const	wait = SCENE.wait;

	/* NOT SEEN YET: IT IS NOT NEEDED ANY MORE. ON ITS WAY TO THE MIDDLE: IT ARRIVES FIRST */
	if (wait)
	{
		clearTimeout(wait.timer);
		clearInterval(wait.clock);
		await wait.flight;
	}

	if (scene_still())
		return ;

	const	waited = !!wait && wait.shown;
	const	home = scene_home();

	if (!waited)
	{
		scene_make();
		SCENE.begin = performance.now();
		home.style.visibility = "hidden";
	}

	html.dataset.leaving = "1";

	if (wait)
		wait.box.classList.add("going");

	await scene_play(
		waited ? 480 : 560,
		function(now)
		{
			SCENE.size = SCENE_ICON;

			if (!waited)
			{
				scene_fly(home, 1 - scene_part(now, 0, 0.62, true));
				SCENE.wide = scene_part(now, 0.25, 0.6) * (1 - scene_part(now, 0.7, 1, true));
			}
			else
				SCENE.wide = 1 - scene_part(now, 0.35, 0.95, true);

			scene_open_set(Math.min(0.999, 1 - scene_part(now, 0.08, 0.78, true)), 1 - Math.min(1, now / 0.4));

			const	gone = scene_part(now, 0.78, 1, true);

			SCENE.size = SCENE.size * (1 - gone * 0.3);
			SCENE.seen = 1 - gone;
			frame.style.opacity = Math.max(0, 1 - gone * 1.8);

			if (gone > 0.3 && app.state && app.state.alpha)
				send("win:glass:");
		}
	);
}

/* ****************************** WAITING ******************************* */

/*
** THE WHOLE APP WAITS FOR SOMETHING SLOW (A SAVE ON A SHARE, LEAVING IT): WHAT IT
** IS, WHERE, AND FOR HOW LONG ALREADY. NOTHING IS SHOWN IF IT IS OVER IN A
** MOMENT. more: ANOTHER WORD ABOUT IT (THE FOLDER). way_out: {text, action}, A
** BUTTON THAT COMES WHEN IT TAKES VERY LONG.
*/
function
	wait_show(text, more, way_out)
{
	var		wait = SCENE.wait;

	if (!wait)
	{
		wait = {box: el("div", "wait_veil"), begin: performance.now(), shown: false};
		wait.box.setAttribute("role", "status");
		wait.text = el("b", "wait_text");
		wait.more = el("small", "wait_more");
		wait.bar = el("i", "wait_bar");
		wait.foot = el("div", "wait_foot");
		[wait.text, wait.more, wait.bar, wait.foot].forEach(function(node) { wait.box.appendChild(node); });
		wait.box.addEventListener("pointerdown", function(event) { event.stopPropagation(); });
		wait.timer = setTimeout(wait_open, 180);
		wait.clock = setInterval(wait_tick, 500);
		SCENE.wait = wait;

		/* NOTHING CAN BE CHANGED UNDER IT, NOT EVEN BEFORE IT IS SEEN */
		html.dataset.waiting = "1";

		if (document.activeElement && document.activeElement !== document.body)
			document.activeElement.blur();
	}

	wait.text.textContent = text;
	wait.where = more || "";
	wait.way_out = way_out || null;
	wait.step = performance.now();
	wait.foot.innerHTML = "";
	wait_tick();
}

/* IT TAKES LONGER THAN A MOMENT: THE ICON COMES TO THE MIDDLE, THE REST GOES DIM */
function
	wait_open()
{
	const	wait = SCENE.wait;

	if (!wait)
		return ;

	const	home = scene_home();

	wait.shown = true;
	wait.home = home;
	frame.appendChild(wait.box);
	scene_make();
	SCENE.begin = performance.now();
	SCENE.seen = 1;
	home.style.visibility = "hidden";

	if (scene_still())
	{
		scene_fly(home, 0);
		SCENE.wide = 1;
		return ;
	}

	SCENE.wide = 0;
	wait.flight = scene_play(
		460,
		function(now)
		{
			if (SCENE.wait !== wait)
				return ;

			scene_fly(home, 1 - scene_part(now, 0, 1, true));
			SCENE.wide = scene_part(now, 0.4, 1);
		}
	);
}

function
	wait_tick()
{
	const	wait = SCENE.wait;

	if (!wait)
		return ;

	const	seconds = Math.floor((performance.now() - wait.step) / 1000);

	wait.more.textContent = seconds >= 5 ? t(1687, seconds) : wait.where;

	if (seconds >= 12 && wait.way_out && !wait.foot.firstChild)
		wait.foot.appendChild(button("button", null, wait.way_out.text, wait.way_out.action));
}

/* IT IS OVER, AND THE APP GOES ON: THE ICON GOES HOME */
function
	wait_hide()
{
	const	wait = SCENE.wait;

	if (!wait)
		return ;

	clearTimeout(wait.timer);
	clearInterval(wait.clock);
	SCENE.wait = null;
	delete html.dataset.waiting;

	if (!wait.shown)
		return ;

	wait.home.style.visibility = "";

	if (scene_still())
	{
		wait.box.remove();
		scene_drop();
		return ;
	}

	const	home = scene_home();

	home.style.visibility = "hidden";
	wait.box.classList.add("going");
	scene_play(
		360,
		function(now)
		{
			if (SCENE.wait)
				return ;

			scene_fly(home, scene_part(now, 0, 1, true));
			SCENE.wide = 1 - scene_part(now, 0, 0.6);
		}
	).then(
		function()
		{
			home.style.visibility = "";
			wait.box.remove();

			if (!SCENE.wait)
				scene_drop();
		}
	);
}

/* THE BUTTON SAYS WHAT A CLICK DOES: BIGGER, OR BACK */
function
	max_button_draw()
{
	const	button = DOM.GET.ID("max_button");
	const	is_big = html.dataset.maximized === "1";

	button.querySelector("use").setAttribute("href", is_big ? "#i_restore" : "#i_max");
	button.setAttribute("aria-label", t(is_big ? 1683 : 1682));
}

/* F11: THE WHOLE SCREEN, AND BACK. FROM ANYWHERE, A NAME BEING TYPED TOO */
function
	key_full(event)
{
	if (event.key !== "F11")
		return ;

	event.preventDefault();

	if (!event.repeat)
		send("win:full");
}

function
	state_apply(state)
{
	if (!state)
		return ;

	app.state = Object.assign(app.state || {}, state);
	html.dataset.maximized = state.maximized ? "1" : "0";
	max_button_draw();
	html.dataset.alpha = state.alpha === false ? "0" : "1";
	setTimeout(glass_send, 0);
	look_apply();
}

function
	lang_choose()
{
	const	settings = (app.state && app.state.settings) || {};

	app.lang = settings.language || settings.windows || "en";

	if (!lang_table[app.lang])
		app.lang = "en";

	apply_lang();
	max_button_draw();
}

function
	window_start()
{
	var		last_down = 0;

	title_bar.addEventListener(
		"mousedown",
		function(event)
		{
			const	now = Date.now();

			if (event.button !== 0 || event.target.closest("button, .title_search"))
				return ;

			if (now - last_down < 350)
			{
				last_down = 0;
				send("win:max");
				return ;
			}

			last_down = now;
			send("win:move");
		}
	);
	document.querySelectorAll("[data-win]").forEach(
		function(node)
		{
			node.addEventListener("click", function() { send("win:" + node.dataset.win); });
		}
	);
	DOM.GET.ID("close_button").addEventListener("click", window_close);
	document.querySelectorAll(".edge").forEach(
		function(edge)
		{
			edge.addEventListener(
				"mousedown",
				function(event)
				{
					if (event.button === 0)
						send("win:size:" + edge.dataset.hit);
				}
			);
		}
	);
	window.addEventListener("resize", function() { send("win:state"); glass_send(); if (app.page && app.page.motion === false) start_bg_update(); });
	listen("state", state_apply);
	listen("session_lock", windows_locked);
	listen("agent", agent_asked);
	listen("close_request", window_close);
	listen("shown", function(data) { scene_in(data && data.time); });
	listen("dropped", files_dropped);
	listen("session", session_changed);

	/* SOMETHING CAME FROM THE OTHERS WHILE WE WERE TYPING: THE PANELS SHOW IT NOW */
	document.addEventListener("focusout", function() { if (SYNC.redraw) setTimeout(function() { if (SYNC.redraw && app.doc) sync_redraw(); }, 60); });
}

/* ***************************** KEYBOARD ******************************* */

function
	typing(event)
{
	const	tag = (event.target.tagName || "").toLowerCase();

	return (tag === "input" || tag === "textarea" || tag === "select" || event.target.isContentEditable);
}

function
	on_key_down(event)
{
	const	ctrl = event.ctrlKey || event.metaKey;
	const	key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

	/* LOOKING AT SOMEONE ELSE'S WINDOW: ESC GOES BACK, OUR MAP'S KEYS WAIT */
	if (FOLLOW.id && !modal_is_open())
	{
		if (key === "Escape")
			follow_stop(true);
		else if (ctrl && key === "s")
			project_save();
		else if (!ctrl)
			return ;

		event.preventDefault();
		return ;
	}

	/* THE PHOTO EDITOR HAS ITS OWN KEYS (A DIALOG OVER IT TAKES THEM FIRST) */
	if (app.pe && !modal_is_open())
	{
		pe_key(event);
		return ;
	}

	/* THE TYPE EDITOR HAS ITS OWN KEYS */
	if (app.te)
	{
		te_key(event);
		return ;
	}

	/* THE SETTINGS WINDOW: ESC SHUTS IT, THE MAP'S KEYS WAIT */
	if (app.settings && !modal_is_open())
	{
		if (key === "Escape")
			settings_close(false);

		return ;
	}

	/* CTRL + , : THE APP'S SETTINGS */
	if (ctrl && event.key === ",")
	{
		event.preventDefault();
		settings_open("app");
		return ;
	}

	if (key === "Escape" && app.variant_pop)
	{
		variants_close();
		return ;
	}

	if (key === "Escape")
	{
		if (!menu_box.hidden)
			menu_close();
		else if (!modal_is_open() && !start_box.hidden && start_box.dataset.back)
			start_show();
		else if (modal_is_open() && app.viewer && modal_layer.querySelector(".object_modal"))
		{
			/* ONE OBJECT ALONE: ITS WINDOW IS THE APP. ESC GOES UP, FROM A PART TO ITS DEVICE */
			if (object_window.stack.length > 1)
				object_window_show(object_window.stack.slice(0, -1));
		}
		else if (modal_is_open())
			modal_close();
		else if (AGENT_EYE.follow && !ed.gesture)
			agent_follow(false);
		else if (ed.gesture)
		{
			ed.gesture = null;
			overlay_draw();
		}
		else if (link_drawing_back(true))
			return ;
		else if (ed.shape_edit)
			shape_edit(null);
		else if (ed.tool !== "move")
			tool_set("move");
		else if (ed.selection.length || ed.link)
			select([], false);

		return ;
	}

	/* CTRL + L: THE VAULT, LOCKED AT ONCE OR OPENED (ALSO WHILE TYPING IN IT) */
	if (ctrl && !event.shiftKey && key === "l" && app.doc)
	{
		event.preventDefault();

		if (vault_is_open() || !modal_is_open() || modal_layer.querySelector(".object_modal"))
			vault_toggle();

		return ;
	}

	/* CTRL + SHIFT + L: LOCKS WHAT IS SELECTED, OR UNLOCKS IT */
	if (ctrl && event.shiftKey && key === "l" && app.doc && app.view === "map" && !typing(event))
	{
		event.preventDefault();
		lock_selection();
		return ;
	}

	if (ctrl && key === "g" && app.doc && app.view === "map" && !typing(event))
	{
		event.preventDefault();

		if (event.shiftKey)
			ungroup_selection();
		else
			group_selection();

		return ;
	}

	if (ctrl && key === "s")
	{
		event.preventDefault();
		project_save();
		return ;
	}

	if (ctrl && key === "k" && app.doc)
	{
		event.preventDefault();
		palette_open(null);
		return ;
	}

	/* DEL ON THINGS PICKED INSIDE AN OBJECT (ITS WINDOW OR ITS CARD): THEY GO, NOT THE MAP'S */
	if (key === "Delete" && app.doc && !typing(event) && children_pick_delete())
	{
		event.preventDefault();
		return ;
	}

	/* DEL ON PICKED PHOTOS: OFF THIS OBJECT; CTRL + DEL: A STATIC ONE OFF ITS VARIANT TOO */
	if (key === "Delete" && app.doc && !typing(event) && photos_pick_delete(ctrl))
	{
		event.preventDefault();
		return ;
	}

	/* ONE OBJECT ALONE: ITS WINDOW IS ALWAYS OPEN, SO ITS STEPS GO BACK FROM IN IT */
	if (
		ctrl && (key === "z" || key === "y") && !typing(event) && !app.pe &&
		(
			(app.viewer && modal_layer.querySelector(".object_modal")) ||
			/* THE LISTS, THE DRAWER AND THE CATALOG: AS ON THE MAP */
			(app.doc && app.view !== "map" && !app.te && !modal_is_open())
		)
	)
	{
		event.preventDefault();

		if (key === "y" || event.shiftKey)
			redo();
		else
			undo();

		return ;
	}

	if (typing(event) || modal_is_open() || !app.doc || app.view !== "map")
		return ;

	if (key === " " && !ed.space)
	{
		ed.space = true;
		viewport.classList.add("panning");
		event.preventDefault();
		return ;
	}

	if (ctrl && key === "z")
	{
		event.preventDefault();

		if (event.shiftKey)
			redo();
		else
			undo();

		return ;
	}

	if (ctrl && key === "y")
	{
		event.preventDefault();
		redo();
		return ;
	}

	if (ctrl && key === "a")
	{
		event.preventDefault();
		select(current_map().items.map(function(item) { return (item.id); }), false);
		return ;
	}

	if (ctrl && key === "c")
	{
		copy_selection();
		return ;
	}

	if (ctrl && key === "x" && !app.readonly)
	{
		copy_selection();
		delete_selection();
		return ;
	}

	/*
	** CTRL + V: A PICTURE ON THE CLIPBOARD IS A PHOTO (THE "paste" EVENT
	** COMES RIGHT AFTER THIS AND SAYS SO); ANYTHING ELSE PASTES WHAT WAS COPIED.
	*/
	if (ctrl && key === "v" && !app.readonly)
	{
		app.paste_waiting = true;
		setTimeout(function() { if (app.paste_waiting) { app.paste_waiting = false; paste(); } }, 40);
		return ;
	}

	if (ctrl && key === "d" && !app.readonly)
	{
		event.preventDefault();
		duplicate_selection();
		return ;
	}

	if (ctrl && (key === "]" || key === "["))
	{
		event.preventDefault();
		order_selection(key === "]");
		return ;
	}

	if (ctrl && key === "0")
	{
		event.preventDefault();
		zoom_full();
		return ;
	}

	/* TWICE AS NEAR, OR HALF, AS IN VISUAL UNIVERSE */
	if (ctrl && (key === "=" || key === "+" || key === "-"))
	{
		event.preventDefault();
		zoom_center(key === "-" ? 0.5 : 2);
		return ;
	}

	if (event.shiftKey && (event.code === "Digit1" || event.code === "Digit2"))
	{
		if (event.code === "Digit1")
			zoom_fit();
		else
			zoom_selection();

		return ;
	}

	/* A FRAME'S SHAPE BEING EDITED: DELETE TAKES ITS PICKED CORNERS, ENTER IS DONE */
	if (ed.shape_edit && !typing(event) && app.view === "map")
	{
		if (key === "Delete" || key === "Backspace")
		{
			event.preventDefault();
			shape_point_delete();
			return ;
		}

		if (key === "Enter")
		{
			shape_edit(null);
			return ;
		}
	}

	/* ENTER ON ONE FRAME: ITS SHAPE CAN BE EDITED */
	if (key === "Enter" && !typing(event) && app.view === "map" && selected_items().length === 1 && selected_items()[0].kind === "room")
	{
		shape_edit(selected_items()[0]);
		return ;
	}

	/* A CABLE BEING DRAWN: BACKSPACE TAKES BACK ITS LAST BEND POINT */
	if ((key === "Backspace" || key === "Delete") && ed.drawing && !typing(event))
	{
		event.preventDefault();
		link_drawing_back(false);
		return ;
	}

	if ((key === "Delete" || key === "Backspace") && !app.readonly)
	{
		delete_selection(event.altKey);
		return ;
	}

	if (key.indexOf("Arrow") === 0 && !app.readonly)
	{
		const	step = event.shiftKey ? 10 : 1;

		const	dx = key === "ArrowLeft" ? -step : (key === "ArrowRight" ? step : 0);
		const	dy = key === "ArrowUp" ? -step : (key === "ArrowDown" ? step : 0);

		event.preventDefault();

		if (!shape_points_nudge(dx, dy))
			nudge(dx, dy);

		return ;
	}

	if (key === "Enter" && selected_items().length === 1 && selected_items()[0].kind === "object")
	{
		object_window(selected_items()[0].object);
		return ;
	}

	if (key === "F2" && selected_items().length === 1 && !app.readonly)
	{
		rename_item(selected_items()[0]);
		return ;
	}

	if (ctrl || event.altKey)
		return ;

	const	tools = {v: "move", h: "hand", f: "room", r: "room", t: "text", c: "link", l: "line", p: "pencil"};

	if (tools[key] && (!app.readonly || key === "v" || key === "h"))
		tool_set(tools[key]);
}

function
	on_key_up(event)
{
	if (event.key === " ")
	{
		ed.space = false;
		viewport.classList.remove("panning");
	}
}

/* ******************************** MAIN ******************************** */

/* NO CARD LIT UP FOR A DROP ANY MORE */
function
	drop_cards_off()
{
	document.querySelectorAll(".drop_here").forEach(function(node) { node.classList.remove("drop_here"); });
}

/*
** FILES DRAGGED IN FROM EXPLORER: THE PAGE HANDS THEM TO WEBVIEW2 WITH
** postMessageWithAdditionalObjects, AND MAIN.C SENDS THEIR PATHS BACK
** ("dropped"). TYPES AND OBJECTS DRAGGED INSIDE THE PAGE ARE NOT FILES.
*/
function
	drop_start()
{
	var		depth = 0;

	function
		has_files(event)
	{
		return (event.dataTransfer && Array.prototype.indexOf.call(event.dataTransfer.types, "Files") >= 0);
	}

	window.addEventListener("dragenter", function(event) { if (has_files(event)) { depth++; drop_veil.hidden = false; } });
	window.addEventListener("dragleave", function(event) { if (has_files(event) && --depth <= 0) { depth = 0; drop_veil.hidden = true; drop_cards_off(); } });
	window.addEventListener(
		"dragover",
		function(event)
		{
			if (!has_files(event))
				return ;

			event.preventDefault();

			/* WHERE FILES ARE DROPPED ON THE MAP: THEIR OBJECTS STAND THERE */
			if (viewport.contains(event.target))
				app.drop_at = {world: to_world(screen_point(event)), time: Date.now()};
			else
				app.drop_at = null;

			/* OVER AN OBJECT'S PHOTOS OR FILES: THEY GO THERE */
			const	over = event.target.closest ? event.target.closest("[data-drop]") : null;

			document.querySelectorAll(".drop_here").forEach(function(node) { if (node !== over) node.classList.remove("drop_here"); });

			if (over)
				over.classList.add("drop_here");

			app.drop_card = over ? {kind: over.dataset.drop, object: over.dataset.object, time: Date.now()} : null;
		}
	);
	window.addEventListener(
		"drop",
		function(event)
		{
			if (!has_files(event))
				return ;

			event.preventDefault();
			depth = 0;
			drop_veil.hidden = true;
			drop_cards_off();

			if (window.chrome && window.chrome.webview && window.chrome.webview.postMessageWithAdditionalObjects)
				window.chrome.webview.postMessageWithAdditionalObjects("qp:drop", event.dataTransfer.files);
		}
	);
}

async function
	main()
{
	bridge_start();

	if (!bridge.native && !/scene/.test(window.location.hash))
		delete html.dataset.coming;

	editor_start();
	views_start();
	window_start();
	drop_start();
	/* THE WHOLE APP WAITS: NO KEY REACHES ANYTHING */
	document.addEventListener(
		"keydown",
		function(event)
		{
			if (html.dataset.waiting !== "1" && html.dataset.leaving !== "1")
				return ;

			event.stopPropagation();
			event.preventDefault();
		},
		true
	);
	document.addEventListener("keydown", key_full, true);
	document.addEventListener("keydown", on_key_down);
	document.addEventListener("keyup", on_key_up);
	document.addEventListener("keyup", pe_key_up);
	/* CTRL + C ON THE MAP: THE MARK OF WHAT WAS COPIED GOES ON WINDOWS' CLIPBOARD (copy_selection) */
	document.addEventListener(
		"copy",
		function(event)
		{
			if (typing(event) || !app.copy_pending || !event.clipboardData)
				return ;

			event.clipboardData.setData("text/plain", app.copy_pending);
			event.preventDefault();
			app.copy_pending = null;
		}
	);
	document.addEventListener(
		"paste",
		function(event)
		{
			const	text = event.clipboardData ? event.clipboardData.getData("text/plain") : "";

			if (typing(event) || !app.doc)
				return ;

			/* WHAT WAS COPIED ON THE MAP: IT IS PASTED (THE KEY ALREADY ASKED FOR THAT) */
			if (text.indexOf(CLIP_MARK) === 0)
				return ;

			if (photo_paste(event))
			{
				event.preventDefault();
				app.paste_waiting = false;
			}
		}
	);
	document.addEventListener("mousedown", function(event) { if (!menu_box.hidden && !menu_box.contains(event.target)) menu_close(); });
	document.addEventListener("mousedown", function(event) { if (app.variant_pop && !app.variant_pop.contains(event.target)) variants_close(); });

	/* A CLICK ANYWHERE ELSE LETS GO OF THE THINGS PICKED INSIDE AN OBJECT (SO DEL IS THE MAP'S AGAIN) */
	document.addEventListener(
		"mousedown",
		function(event)
		{
			if (CHILD_PICK.ids.length && !event.target.closest("[data-child], .menu"))
			{
				CHILD_PICK.ids = [];
				children_pick_paint();
			}

			if (PHOTO_PICK.ids.length && !event.target.closest(".photo_thumb[data-photo], .photo_tools, .menu"))
			{
				PHOTO_PICK.ids = [];
				photos_pick_paint();
			}
		}
	);
	document.querySelectorAll(".dock_button[data-view]").forEach(function(node) { node.addEventListener("click", function() { view_show(node.dataset.view); }); });
	DOM.GET.ID("project_settings").addEventListener("click", function() { settings_open("project"); });
	DOM.GET.ID("app_settings").addEventListener("click", function() { settings_open("app"); });
	DOM.GET.ID("save_button").addEventListener("click", project_save);
	DOM.GET.ID("lock_button").addEventListener("click", project_logout);
	vault_start();
	search_start();
	layer_drag_start();
	rails_start();

	if (window.ResizeObserver)
		new ResizeObserver(start_grow).observe(start_body);

	try
	{
		state_apply(await window.qp.state());

		if (app.state.page)
			app.page = Object.assign(app.page, JSON.parse(app.state.page));
	}
	catch (error) {}

	lang_choose();
	look_apply();

	if (window.matchMedia)
		window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", look_apply);

	/* THE APP'S OWN ICON IN THE TITLE BAR (THE BROWSER PREVIEW HAS NONE) */
	const	drawn = call("app.icon", {}).then(
		async function(answer)
		{
			if (!answer.ok)
				return ;

			const	picture = new Image();

			document.documentElement.style.setProperty("--app_icon", "url(\"data:image/png;base64," + answer.data + "\")");
			document.documentElement.dataset.icon = "1";
			picture.src = "data:image/png;base64," + answer.data;
			await picture.decode();
			SCENE.icon = picture;
		}
	).catch(function() {});
	types_load();
	render_all();
	DOM.GET.ID("agent_chip").addEventListener("click", function() { settings_open("app", "agent"); });
	agent_apply();

	/* STARTED WITH A PROJECT (DROPPED ON THE EXE, "OPEN WITH", A SHORTCUT): IT OPENS */
	if (app.state && app.state.open)
		project_open_path(app.state.open);
	else
		start_show();

	if (app.state && app.state.updated)
		toast(t(10, app.state.updated), "good");

	/* THE BROWSER PREVIEW IS SEEN FROM THE BEGINNING: NOTHING TO UNFOLD */
	if (!bridge.native && !/scene/.test(window.location.hash))
	{
		SCENE.played = true;
		return ;
	}

	await Promise.race([drawn, new Promise(function(resolve) { setTimeout(resolve, 800); })]);
	scene_ready();
}

DOM.START(main);
