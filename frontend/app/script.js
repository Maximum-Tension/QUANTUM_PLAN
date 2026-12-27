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
# : License - MIT       :: Update - 2026/12/26 : #    ::::!!!1!!1!!!1!!!::     #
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

/* WHERE THE GLASS GOES: THE FRAME, IN WINDOW PIXELS, WITH ITS ROUND CORNER */
function
	glass_send()
{
	const	ratio = window.devicePixelRatio || 1;
	const	box = frame.getBoundingClientRect();
	var		corner = 16;

	if (!app.state || !app.state.alpha)
		return ;

	if (html.dataset.maximized === "1")
		corner = 0;

	send("win:glass:" + [box.left, box.top, box.width, box.height, corner].map(function(value) { return (Math.round(value * ratio)); }).join(","));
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
	if (ctrl && (key === "z" || key === "y") && app.viewer && !typing(event) && !app.pe && modal_layer.querySelector(".object_modal"))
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
		duplicate_items(selected_items(), 24, 24);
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

	/* A FRAME'S SHAPE BEING EDITED: DELETE TAKES ITS PICKED CORNER, ENTER IS DONE */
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
		delete_selection();
		return ;
	}

	if (key.indexOf("Arrow") === 0 && !app.readonly)
	{
		const	step = event.shiftKey ? 10 : 1;

		event.preventDefault();
		nudge(
			key === "ArrowLeft" ? -step : (key === "ArrowRight" ? step : 0),
			key === "ArrowUp" ? -step : (key === "ArrowDown" ? step : 0)
		);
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
	editor_start();
	views_start();
	window_start();
	drop_start();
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
			if (CHILD_PICK.ids.length && !event.target.closest(".tile[data-child], .menu"))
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
	call("app.icon", {}).then(
		function(answer)
		{
			if (!answer.ok)
				return ;

			document.documentElement.style.setProperty("--app_icon", "url(\"data:image/png;base64," + answer.data + "\")");
			document.documentElement.dataset.icon = "1";
		}
	);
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
}

DOM.START(main);
