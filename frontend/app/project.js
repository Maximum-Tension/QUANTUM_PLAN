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
# : License - MIT       :: Update - 2026/12/31 : #    ::::!!!1!!1!!!1!!!::     #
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
** BEHIND THE START CARD: A SLOW FLOW OF WARM LIGHT. A POINT IS PUSHED AROUND
** BY WAVES 14 TIMES (DOMAIN WARPING), THEN WHERE TWO WAVES OF IT CROSS ZERO
** IT SHINES; OTHER WAVES MAKE THE BANDS FADE. THE FIRST BANDS BLEND FROM line
** INTO line_end ALONG THEIR WAY. TEOMAN CHOSE THE VALUES BY EYE.
** IT RUNS ONLY WHILE THE START IS SHOWN, ABOUT 30 FRAMES A SECOND, AT 3/4
** OF THE SCREEN'S PIXELS. SWITCHED OFF (ITS OWN SETTING, OR ALL ANIMATIONS):
** ONE STILL PICTURE OF IT, DRAWN ONCE FOR EACH THEME, AND WEBGL IS LET GO.
** NO WEBGL: THE DARK FLOOR ALONE.
*/
const	START_COLORS = {
	dark: {back: "#000000", line: "#FFB442", line_end: "#FF9900", second: "#FF9900"},
	light: {back: "#F5F5F5", line: "#292F39", line_end: "#292F39", second: "#292F39"}
};
const	START_SPEED = 1.3;
const	START_SHADER = "precision highp float;" +
	"uniform vec2 r; uniform float t; uniform vec3 back,line,line_end,second;" +
	"void main(){" +
	" vec2 p=(gl_FragCoord.xy-.5*r)/r.y*2.95; vec2 q=p; float s=t*.05;" +
	" for(int i=1;i<15;i++){ float f=float(i);" +
	"  p+=vec2(1.5/f*sin(f*p.y*.75+s*1.6+f*1.3),1.5/f*cos(f*p.x*.45-s*1.25+f*.9)); }" +
	" float a=1.-abs(sin(p.x*2.1+p.y*1.3+s*2.)); float b=1.-abs(cos(p.y*2.6-p.x*.7-s*1.4));" +
	" float m=.12+.88*smoothstep(-.3,.9,sin(p.x*.8-p.y*1.1+s*.9+q.x*.6));" +
	" float n=.5+.5*smoothstep(-.2,1.,cos(p.y*.9+p.x*.5-s*.7-q.y*.5));" +
	" vec3 one=mix(line,line_end,.5+.5*sin(p.x*.9-p.y*.6+s*1.1));" +
	" gl_FragColor=vec4(back+(one-back)*(a*a*m*1.2)+(second-back)*(pow(b,.4)*n*.3),1.);" +
	"}";
const	START_STILL = {seconds: 9, w: 1600, h: 1000}; /* THE STILL PICTURE: WHICH MOMENT, HOW BIG */
const	start_bg = {gl: null, failed: false, frame: 0, last: 0, begin: 0, still: {}};

/* THE CANVAS AGAIN, AFTER THE STILL PICTURE TOOK ITS PLACE */
function
	start_bg_canvas()
{
	const	canvas = el("canvas", "start_bg");

	canvas.id = "start_bg";
	canvas.setAttribute("aria-hidden", "true");
	start_box.insertBefore(canvas, start_box.firstChild);
	return (canvas);
}

/* ONE SHADER OVER A WHOLE CANVAS: {gl, program}, null WHEN THERE IS NO WEBGL */
function
	shader_open(canvas, shader)
{
	var		gl = null;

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
	const	fragment = gl ? part(gl.FRAGMENT_SHADER, shader) : null;

	if (!vertex || !fragment)
		return (null);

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
	return ({gl: gl, program: program});
}

/* ONE PICTURE OF IT, AT seconds, w X h PIXELS, IN THE THEME'S COLORS */
function
	shader_paint(one, seconds, w, h)
{
	const	gl = one.gl;
	const	canvas = gl.canvas;
	const	colors = START_COLORS[html.dataset.theme === "light" ? "light" : "dark"];

	if (canvas.width !== w || canvas.height !== h)
	{
		canvas.width = w;
		canvas.height = h;
		gl.viewport(0, 0, w, h);
	}

	gl.uniform2f(gl.getUniformLocation(one.program, "r"), w, h);
	gl.uniform1f(gl.getUniformLocation(one.program, "t"), seconds);
	Object.keys(colors).forEach(
		function(name)
		{
			const	color = parseInt(colors[name].slice(1), 16);

			gl.uniform3f(gl.getUniformLocation(one.program, name), (color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255);
		}
	);
	gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/* THE GRAPHICS CARD HAS NOTHING LEFT TO DO WITH IT */
function
	shader_lose(one)
{
	const	lose = one.gl.getExtension("WEBGL_lose_context");

	if (lose)
		lose.loseContext();
}

/* SETS WEBGL UP ONCE; false WHEN THERE IS NONE */
function
	start_bg_init()
{
	const	canvas = DOM.GET.ID("start_bg") || start_bg_canvas();

	if (start_bg.gl || start_bg.failed)
		return (!!start_bg.gl);

	const	one = shader_open(canvas, START_SHADER);

	if (!one)
	{
		start_bg.failed = true;
		canvas.hidden = true;
		return (false);
	}

	start_bg.gl = one.gl;
	start_bg.program = one.program;
	start_bg.begin = performance.now();
	return (true);
}

/* ONE PICTURE, AT seconds */
function
	start_bg_draw(seconds, size)
{
	const	canvas = start_bg.gl.canvas;
	const	scale = (window.devicePixelRatio || 1) * 0.75;

	shader_paint(
		start_bg,
		seconds,
		size ? size.w : Math.max(1, Math.round(canvas.clientWidth * scale)),
		size ? size.h : Math.max(1, Math.round(canvas.clientHeight * scale))
	);
}

function
	start_bg_loop(now)
{
	start_bg.frame = 0;

	if (start_box.hidden || !start_bg.gl || start_bg_is_still())
		return ;

	/* ABOUT 30 A SECOND, AND NOTHING WHILE THE WINDOW IS HIDDEN */
	if (!document.hidden && now - start_bg.last >= 32)
	{
		start_bg.last = now;
		start_bg_draw((now - start_bg.begin) / 1000 * START_SPEED);
	}

	start_bg.frame = requestAnimationFrame(start_bg_loop);
}

function
	start_bg_is_still()
{
	return (app.page.motion === false || app.page.start_moving === false);
}

/*
** ONE PICTURE IN THE PLACE OF THE CANVAS. IT IS DRAWN ONCE, THEN THE CANVAS
** GOES AND THE GRAPHICS CARD HAS NOTHING LEFT TO DO.
*/
function
	start_bg_still()
{
	const	theme = html.dataset.theme === "light" ? "light" : "dark";
	const	old = DOM.GET.ID("start_bg");
	var		picture = DOM.GET.ID("start_still");

	if (!start_bg.still[theme])
	{
		if (!start_bg_init())
			return ;

		start_bg_draw(START_STILL.seconds, START_STILL);
		start_bg.still[theme] = start_bg.gl.canvas.toDataURL("image/jpeg", 0.88);
	}

	if (start_bg.gl)
	{
		shader_lose(start_bg);
		start_bg.gl = null;
	}

	if (old || DOM.GET.ID("start_bg"))
		DOM.GET.ID("start_bg").remove();

	if (!picture)
	{
		picture = el("img", "start_bg");
		picture.id = "start_still";
		picture.alt = "";
		start_box.insertBefore(picture, start_box.firstChild);
	}

	if (picture.src !== start_bg.still[theme])
		picture.src = start_bg.still[theme];
}

/* STARTS, STOPS OR REDRAWS IT, AS THE START SCREEN AND THE SETTINGS SAY */
function
	start_bg_update()
{
	if (start_bg.frame)
		cancelAnimationFrame(start_bg.frame);

	start_bg.frame = 0;
	vault_mist_update();

	if (start_box.hidden || start_box.classList.contains("leaving"))
		return ;

	if (start_bg_is_still())
	{
		start_bg_still();
		return ;
	}

	const	still = DOM.GET.ID("start_still");

	if (still)
		still.remove();

	if (start_bg_init())
		start_bg.frame = requestAnimationFrame(start_bg_loop);
}

/* THE CARD'S LAST HEIGHT, AND ITS WAY TO THE NEXT ONE WHILE IT IS ON IT */
const	START_GROW = {height: 0, move: null};

/*
** WHATEVER CHANGES IN THE CARD, IT GROWS OR SHRINKS TO ITS NEW HEIGHT FROM WHERE
** IT IS NOW. THE BROWSER CALLS THIS WHEN THE CONTENT'S OWN HEIGHT CHANGED, BEFORE
** IT PAINTS. A MOVE STILL GOING ON ENDS FIRST: IT WOULD HIDE THE REAL HEIGHT.
*/
function
	start_grow()
{
	const	card_box = start_body.parentNode;
	const	height = function() { return (parseFloat(getComputedStyle(card_box).height) || 0); };
	const	going = START_GROW.move && START_GROW.move.playState === "running";
	const	from = going ? height() : START_GROW.height;

	if (START_GROW.move)
		START_GROW.move.cancel();

	const	to = height();

	START_GROW.move = null;
	START_GROW.height = to;

	if (!from || !to || Math.abs(from - to) < 1 || app.page.motion === false)
		return ;

	START_GROW.move = card_box.animate([{height: from + "px"}, {height: to + "px"}], {duration: 320, easing: "cubic-bezier(.22, .7, .2, 1)"});
}

/*
** THE CARD'S CONTENT CHANGES: WHAT WAS THERE FADES AWAY (A COPY OF IT), WHAT
** IS PUT IN AFTER THIS COMES UP ONE LINE AFTER THE OTHER (STYLE.CSS), AND THE
** CARD GROWS OR SHRINKS TO ITS NEW HEIGHT (start_grow).
*/
function
	start_clear()
{
	const	card_box = start_body.parentNode;
	const	moving = app.page.motion !== false && !start_box.hidden && start_body.children.length > 0;

	card_box.querySelectorAll(".start_ghost").forEach(function(node) { node.remove(); });

	if (moving)
	{
		const	ghost = start_body.cloneNode(true);

		ghost.removeAttribute("id");
		ghost.className = "start_body start_ghost";
		ghost.setAttribute("aria-hidden", "true");
		ghost.inert = true;
		ghost.style.top = start_body.offsetTop + "px";
		card_box.appendChild(ghost);
		setTimeout(function() { ghost.remove(); }, 260);
	}

	start_body.innerHTML = "";
	start_body.inert = false;
	delete start_box.dataset.back;
}

/* THE PROJECTS' PICTURES THAT WERE READ ALREADY, BY PATH */
const	START_PICTURES = {};

/* THE PICTURE OF A PROJECT'S FILE, AND WHETHER IT IS PROTECTED. null: NO SUCH FILE */
async function
	start_peek(path)
{
	const	answer = await call("project.peek", {path: path});

	if (!answer.ok)
		return (null);

	START_PICTURES[path] = "data:image/png;base64," + answer.data.picture;
	return ({picture: START_PICTURES[path], protected: answer.data.protected});
}

/*
** THE TOP OF THE CARD: QUANTUM PLAN (path null), OR THE PROJECT THAT WAS PICKED,
** WITH ITS PICTURE, ITS NAME AND THE FOLDER IT IS IN.
*/
function
	start_head(path)
{
	const	head = start_box.querySelector(".start_brand");
	const	mark = head.querySelector(".brand_mark");
	const	picture = DOM.GET.ID("start_picture");
	const	title = head.querySelector("h2");
	const	place = head.querySelector("p");

	if ((head.dataset.path || "") === (path || ""))
		return ;

	head.dataset.path = path || "";
	head.title = path || "";

	function
		picture_show(source)
	{
		picture.src = source || "";
		picture.hidden = !source;
		mark.hidden = !!source;
	}

	if (path)
	{
		const	entry = (app.page.recent || []).find(function(one) { return (one.path === path); });
		const	cut = Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"));

		title.textContent = (entry && entry.name) || path.slice(cut + 1).replace(/(\.qplan)?\.png$/i, "");
		place.removeAttribute("data-lang");
		place.innerHTML = "";
		place.appendChild(el("bdi", null, path.slice(0, Math.max(cut, 0))));
		DOM.CLASS.ADD(place, "start_place");
		picture_show(START_PICTURES[path]);

		if (!START_PICTURES[path])
			start_peek(path).then(function(found) { if (found && head.dataset.path === path) picture_show(found.picture); });
	}
	else
	{
		title.textContent = "Quantum Plan";
		place.setAttribute("data-lang", "30");
		place.textContent = t(30);
		DOM.CLASS.REMOVE(place, "start_place");
		picture_show(null);
	}

	if (app.page.motion !== false && !start_box.hidden)
		head.animate([{opacity: 0, transform: "translateY(8px)"}, {opacity: 1, transform: "none"}], {duration: 300, easing: "cubic-bezier(.22, .7, .2, 1)"});
}

/* THE START GOES AND THE WORKSPACE IS THERE BEHIND IT */
function
	start_hide()
{
	if (start_box.hidden)
		return ;

	clearTimeout(start_hide.timer);

	if (app.page.motion === false)
	{
		start_box.hidden = true;
		glass_send();
		return ;
	}

	start_box.classList.add("leaving");
	glass_send();
	start_hide.timer = setTimeout(function() { start_box.classList.remove("leaving"); start_box.hidden = true; }, 380);
}

function
	start_back()
{
	clearTimeout(start_hide.timer);
	start_box.classList.remove("leaving");
	start_box.hidden = false;

	/* ONCE IT IS ON THE SCREEN: IT NEEDS LESS GLASS BEHIND IT */
	setTimeout(glass_send, 120);
}

function
	start_show()
{
	OPENING.number++;
	start_back();
	start_clear();
	html.dataset.project = "0";
	start_bg_update();

	if (app.locked_path)
	{
		start_unlock();
		return ;
	}

	start_head(null);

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
				start_peek(entry.path).then(
					function(found)
					{
						if (!found)
						{
							DOM.CLASS.ADD(row, "missing");
							return ;
						}

						picture.src = found.picture;

						if (found.protected)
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

/* THE LAST LINE OF THE CARD: BACK TO THE LIST OF PROJECTS (ESC DOES IT TOO) */
function
	start_cancel_add()
{
	start_box.dataset.back = "1";
	start_body.appendChild(button("button wide", null, t(901), start_show));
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

	start_back();
	start_clear();
	start_head(path);
	start_body.appendChild(el("p", null, t(1053)));
	secret.type = "password";
	secret.placeholder = t(706);
	start_body.appendChild(secret);
	start_body.appendChild(error);

	async function
		go(secrets)
	{
		const	typed_one = !!(secrets.password || secrets.recovery);

		error.textContent = t(718);
		DOM.CLASS.ADD(error, "waiting");

		const	opened = await project_open_with(path, secrets, "normal", error);

		DOM.CLASS.REMOVE(error, "waiting");

		if (opened !== "protected" || typed_one)
			return ;

		/* THE USB KEY DID NOT OPEN IT: SAY WHY */
		const	sticks = await call("usb.keys", {});

		if (sticks.ok && sticks.data.keys.length)
			error.textContent = t(1442, sticks.data.keys.join(", "));
		else if (sticks.ok && sticks.data.strange)
			error.textContent = t(1443);
		else
			error.textContent = t(1444);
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
	start_cancel_add();
	setTimeout(function() { secret.focus(); }, 30);
}

/*
** A NEW PROJECT: THE WORKSPACE AT ONCE. IT HAS NO PLACE YET (THE EXE KEEPS IT
** AMONG WINDOWS' TEMPORARY FILES): THE FIRST SAVE ASKS WHERE AND UNDER WHICH
** NAME (project_place).
*/
async function
	start_new()
{
	const	doc = doc_new(t(1477));

	/* A CANCELLED OPENING THAT IS STILL ON ITS WAY ENDS FIRST */
	await OPENING.last;

	const	answer = await call("project.create", {untitled: true, doc: JSON.stringify(doc)});

	if (!answer.ok)
	{
		toast_answer(answer);
		return ;
	}

	project_enter(answer.data.path, doc, answer.data);
}

/* ****************************** OPENING ******************************* */

async function
	project_open_pick()
{
	const	path = await window.qp.browse("open", t(702));

	if (path)
		project_open_path(path);
}

/*
** ONE OPENING AT A TIME. number GOES UP WITH EVERY NEW ONE AND EVERY "CANCEL":
** AN ANSWER THAT COMES FOR AN OLDER NUMBER IS NOT WANTED ANY MORE.
*/
const	OPENING = {number: 0, last: Promise.resolve()};

/* project.open, IN ITS TURN. null: IT WAS CANCELLED (AND CLOSED AGAIN) */
function
	project_open_turn(args)
{
	const	number = OPENING.number;

	async function
		turn()
	{
		if (OPENING.number !== number)
			return (null);

		const	answer = await call("project.open", args);

		if (OPENING.number === number)
			return (answer);

		if (answer.ok)
			await call("project.close", {});

		return (null);
	}

	OPENING.last = OPENING.last.then(turn);
	return (OPENING.last);
}

/*
** OPENS A FILE: AT ONCE WHEN IT IS NOT PROTECTED OR A USB KEY OPENS IT. MOST
** ANSWER RIGHT AWAY: ONLY A SLOW ONE (A BIG FILE, A FAR SHARE) SHOWS "OPENING",
** SO THE CARD DOES NOT SHRINK AND GROW AGAIN ON THE WAY TO THE PASSWORD.
*/
async function
	project_open_path(path)
{
	const	error = el("div", "form_error");

	function
		waiting()
	{
		start_clear();
		start_body.appendChild(error);
		start_cancel_add();
	}

	OPENING.number++;
	start_back();
	start_head(path);
	error.textContent = t(718);
	DOM.CLASS.ADD(error, "waiting");
	start_body.inert = true;

	const	slow = setTimeout(waiting, start_body.children.length ? 400 : 0);
	const	opened = await project_open_with(path, {}, "normal", error);

	clearTimeout(slow);
	DOM.CLASS.REMOVE(error, "waiting");

	if (opened === "cancelled")
		return ;

	start_body.inert = false;

	if (opened === "protected")
		unlock_form(path);
	else if (!opened && /\.png$/i.test(path) && await viewer_open(path))
		return ;
	else if (!opened && !error.isConnected)
		waiting();
}

/* *************************** ONE OBJECT ALONE ************************* */

/*
** AN OBJECT FILE (NAME.png, FROM SCOPE OR "EXPORT AS") OPENED WITHOUT A
** PROJECT: DROPPED ON THE START, ON THE EXE, OR PICKED WITH "OPEN". ITS WINDOW
** IS THE WHOLE APP. BEHIND IT IS A PROJECT WITHOUT A PLACE THAT HOLDS IT; SAVE
** WRITES THE OBJECT BACK INTO ITS OWN FILE. false: IT IS NOT AN OBJECT FILE.
*/
async function
	viewer_open(path)
{
	const	name = path.split(/[\\/]/).pop().replace(/\.png$/i, "");
	const	doc = doc_new(name);
	const	answer = await call("project.create", {untitled: true, doc: JSON.stringify(doc)});

	if (!answer.ok)
		return (false);

	app.viewer = {path: path, id: null};
	app.doc = doc;
	app.map_id = doc.maps[0].id;
	app.readonly = false;
	types_load();

	const	root = await object_import_path(path, null);

	if (!root || root === "not_object")
	{
		app.viewer = null;
		app.doc = null;
		app.dirty = false;
		await call("project.close", {});
		show_title();
		return (false);
	}

	/* COMING IN HERE IS NOT A STEP OF ITS LIFE */
	Object.keys(app.doc.objects).forEach(function(id) { app.doc.objects[id].history.pop(); });
	app.viewer.id = root.id;
	html.dataset.viewer = "1";
	project_enter(answer.data.path, app.doc, answer.data);
	object_window(root.id);
	return (true);
}

/* SAVE: THE OBJECT INTO ITS OWN FILE */
async function
	viewer_save()
{
	const	root = object_of(app.viewer.id);

	if (!root)
		return (false);

	const	answer = await object_export_to(root, app.viewer.path);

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

/*
** true = OPEN NOW, "protected" = IT NEEDS A PASSWORD (NONE WAS GIVEN),
** "cancelled" = SOMEONE WENT BACK MEANWHILE.
** SOMEONE ELSE HAS IT: READ-ONLY, TAKE IT OVER, OR NOT. SECRETS IS
** {password} OR {recovery} OR {} (A USB KEY, OR NOT PROTECTED).
*/
async function
	project_open_with(path, secrets, mode, error)
{
	const	answer = await project_open_turn({path: path, password: secrets.password || "", recovery: secrets.recovery || "", mode: mode});

	if (!answer)
		return ("cancelled");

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

		/* THEY ARE WORKING ON IT NOW: WE JOIN THEM, NOTHING TO ASK */
		const	guest = await project_open_turn({path: path, password: secrets.password || "", recovery: secrets.recovery || "", mode: "guest"});

		if (!guest)
			return ("cancelled");

		if (guest.ok && await session_holder_here())
		{
			try
			{
				project_enter(path, doc_repair(JSON.parse(guest.data.doc)), guest.data.state);
				return (true);
			}
			catch (problem) {}
		}

		await call("project.close", {});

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
	app.guest = !!(state && state.guest);
	app.untitled = !!(state && state.untitled);
	app.protected = !!(state && state.protected);
	app.unlocked_by = (state && state.unlocked_by) || "plain";
	app.dirty = false;
	app.undo = [];
	app.redo = [];
	app.map_id = doc.maps[0].id;
	vault_forget();
	vault_prune(doc);
	sync_begin();
	ed.cams = {};
	ed.selection = [];
	ed.link = null;
	types_load();
	start_hide();

	/* THE PROJECT'S TOOLS (SEARCH, SAVE, LOCK, THE DOCK) FADE IN */
	html.dataset.project = "1";
	start_bg_update();

	if (!app.untitled)
		recent_add();

	view_show("map");
	render_all();
	camera_for_map();

	if (app.readonly)
		toast(t(726));

	/* NOBODY ELSE CAN BE IN ONE THAT HAS NO PLACE YET */
	if (!app.untitled)
		session_start();
}

/* THE OPEN PROJECT ON TOP OF THE START'S LIST */
function
	recent_add()
{
	app.page.recent = [{path: app.path, name: app.doc.name}].concat((app.page.recent || []).filter(function(entry) { return (entry.path !== app.path); })).slice(0, 8);
	page_save();
}

/* ************************** WORKING TOGETHER ************************** */

/*
** PEOPLE WITH THE SAME PROJECT OPEN MEET IN ITS SESSION FOLDER ON THE SHARE
** (SESSION.H). EACH ONE KEEPS ITS OWN SMALL FILES THERE:
**   <ID>.who     WHO IT IS, IF IT SAVES, WHOM IT FOLLOWS   EVERY 3 SECONDS
**   <ID>.cur     ITS CURSOR, ITS VIEW, WHAT IT SELECTED    AS ITS MOUSE MOVES
**   <ID>.ops     WHAT IT CHANGED                           AFTER EACH CHANGE
**   <ID>.m_...   ITS WINDOW, IN PARTS                      WHILE IT IS FOLLOWED
** THE OTHERS READ THEM (THE FOLDER'S WATCH SAYS WHEN, ELSE EVERY SECOND).
** ONE WHOSE .who STOPS CHANGING FOR 12 SECONDS IS GONE. WRITES THAT FAIL:
** "CONNECTION LOST". ONE OF THEM HAS THE PROJECT'S LOCK AND SAVES FOR ALL.
*/
const	SESSION = {
	on: false,
	me: null,
	holder: false, /* WE HAVE THE LOCK: WE SAVE */
	peers: {},
	files: [],
	seen: {},
	queue: {},
	wants: {},
	heart: 0,
	beats: 0,
	poll: 0,
	wait: 0,
	reading: false,
	again: false,
	no_lock: 0,
	locking: false,
	thrown: false,
	sent: "",
	send_at: 0,
	send_timer: 0,
	failed: 0,
	cursor: null,
	pointer: null,
	layer: null
};
const	SESSION_VERSION = 2;
const	SESSION_COLORS = ["#F5B731", "#4AA3FF", "#FF7A6B", "#7ED957", "#B98CFF", "#3DD6C3", "#FF9F43", "#F368E0"];
const	SESSION_GONE = 12000; /* MS WITHOUT A HEARTBEAT */

/* OUR NAME IN THE FOLDER: THE PC'S NAME AND A FEW RANDOM LETTERS (TWO WINDOWS ON ONE PC DIFFER) */
function
	session_id()
{
	const	host = String((app.state && app.state.computer) || "PC").replace(/[^A-Za-z0-9_-]+/g, "").slice(0, 30) || "PC";

	return (host + "-" + Math.random().toString(36).slice(2, 8));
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

/* THE NAME TO SHOW FOR SOMEONE: THEIR PC'S */
function
	session_host(id)
{
	return (((SESSION.peers[id] || {}).who || {}).host || id);
}

/* THE OTHER ONE WHO HAS THE LOCK, OR null */
function
	session_holder()
{
	return (Object.keys(SESSION.peers).find(function(id) { return ((SESSION.peers[id].who || {}).lock); }) || null);
}

/*
** THE PROJECT'S LOCK IS SOMEONE ELSE'S: ARE THEY WORKING ON IT RIGHT NOW, WITH
** A VERSION THAT CAN SHARE? THE FILES' TIMES ARE THE SHARE'S OWN CLOCK, SO A
** FILE OF OURS SAYS WHAT TIME IT IS THERE. RESOLVES WITH THEIR PC'S NAME, OR null.
*/
async function
	session_holder_here()
{
	const	probe = session_id() + ".probe";
	var		host = null;

	if (!(await call("session.join", {})).ok)
		return (null);

	await call("session.put", {name: probe, text: "{}"});

	const	list = await call("session.list", {});
	const	mine = list.ok && list.data.find(function(file) { return (file.name === probe); });

	if (mine)
	{
		for (const file of list.data)
		{
			if (!/\.who$/.test(file.name) || mine.time - file.time > SESSION_GONE)
				continue ;

			const	got = await call("session.get", {name: file.name});

			try
			{
				const	who = JSON.parse(got.data);

				if (who.lock && who.v >= SESSION_VERSION)
					host = who.host;
			}
			catch (error) {}
		}
	}

	await call("session.drop", {name: probe});
	await call("session.leave", {});
	return (host);
}

async function
	session_start()
{
	const	answer = await call("session.join", {});

	if (!answer.ok || !app.doc)
	{
		SYNC.on = false;
		return ;
	}

	SESSION.on = true;
	SESSION.holder = !app.readonly && !app.guest;
	SESSION.me = {
		id: session_id(),
		v: SESSION_VERSION,
		host: (app.state && app.state.computer) || "PC",
		user: (app.state && app.state.user) || "",
		pid: (app.state && app.state.pid) || 0,
		readonly: !!app.readonly,
		lock: SESSION.holder
	};
	SESSION.me.color = session_color(SESSION.me.id);
	SESSION.peers = {};
	SESSION.files = [];
	SESSION.seen = {};
	SESSION.queue = {};
	SESSION.wants = {};
	SESSION.failed = 0;
	SESSION.beats = 0;
	SESSION.no_lock = 0;
	SESSION.thrown = false;
	SESSION.sent = "";
	await session_heartbeat();
	await session_read();

	if (!SESSION.on)
		return ;

	/* TWO WITH THE SAME COLOUR: THE NEW ONE TAKES A FREE ONE */
	const	taken = Object.keys(SESSION.peers).map(function(id) { return ((SESSION.peers[id].who || {}).color); });

	if (taken.indexOf(SESSION.me.color) >= 0)
		SESSION.me.color = SESSION_COLORS.find(function(color) { return (taken.indexOf(color) < 0); }) || SESSION.me.color;

	SESSION.heart = setInterval(session_heartbeat, 3000);
	SESSION.poll = setInterval(session_read, answer.data && answer.data.watch ? 2000 : 1000);

	if (SYNC.unsent)
		sync_push();

	if (app.guest && session_holder())
		toast(t(1431, session_host(session_holder())), "good");
	else if (app.dirty && !app.readonly && !Object.keys(SESSION.peers).length)
		toast(t(1432));
}

/*
** LEAVING: OUR FILES GO, THE WATCH STOPS, THEIR CURSORS GO. CHANGES OF OURS
** THAT NOBODY SAVED YET STAY IN THE FOLDER (.ops) FOR THE ONE WHO SAVES NEXT,
** UNLESS WE CHOSE TO THROW THEM AWAY. ON A SHARE EVERY FILE IS A QUESTION TO THE
** SERVER AND BACK, SO THEY GO TOGETHER, AND also() (THE PROJECT IS CLOSED) WITH
** THEM AS SOON AS OUR LAST CHANGES ARE WRITTEN.
*/
async function
	session_stop(also)
{
	const	me = SESSION.me;

	clearInterval(SESSION.heart);
	clearInterval(SESSION.poll);
	clearTimeout(SESSION.send_timer);
	clearTimeout(SESSION.wait);
	follow_stop(false);

	if (!SESSION.on)
	{
		SYNC.on = false;

		if (also)
			await also();

		return ;
	}

	if (!SESSION.thrown)
		sync_flush();

	const	alone = !Object.keys(SESSION.peers).length;
	const	keep = !SESSION.thrown && SYNC.seq > SYNC.covered;

	await Promise.all(Object.keys(SESSION.queue).map(function(name) { return (SESSION.queue[name].done); }));
	SESSION.on = false;
	SESSION.me = null;
	SESSION.holder = false;
	SESSION.peers = {};
	SYNC.on = false;
	session_draw();
	session_lost(false);

	const	closed = also ? also() : null;
	const	list = await call("session.list", {});
	const	files = list.ok ? list.data : [];

	/*
	** A CHANGE NOBODY SAVED YET IS IN THE FOLDER: IT STAYS, AND THE FILES IT
	** NEEDS. WHEN OTHERS ARE HERE OUR LOG STAYS ANYWAY: THEY MAY NOT HAVE READ
	** ITS LAST LINE YET. THE ONE WHO SAVES TIDIES IT AWAY LATER.
	*/
	const	waits = function(file)
	{
		const	id = file.name.slice(0, -4);

		if (!/\.ops$/.test(file.name) || (SESSION.thrown && alone))
			return (false);

		return (id === me.id ? keep || (!alone && SYNC.seq > 0) : !(alone && (SYNC.seen[id] || 0) <= (SYNC.saved[id] || 0)));
	};
	const	waiting = files.some(waits);

	await session_drop_all(
		files.filter(
			function(file)
			{
				const	own = file.name.slice(0, file.name.lastIndexOf(".")) === me.id;

				return (!waits(file) && (own || alone) && !(waiting && /\.blob$/.test(file.name)));
			}
		).map(function(file) { return (file.name); })
	);
	await call("session.leave", {});
	await closed;
}

/* FILES OF THE SESSION'S FOLDER GO, 8 AT A TIME */
async function
	session_drop_all(names)
{
	const	left = names.slice();

	async function
		next()
	{
		while (left.length)
			await call("session.drop", {name: left.pop()});
	}

	await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map(next));
}

/*
** WRITES ONE OF OUR FILES, ONE WRITE OF A FILE AT A TIME (THE NEWEST WAITING
** ONE GOES NEXT). TWO FAILING IN A ROW: THE SHARE CAN NOT BE REACHED.
*/
function
	session_put(name, data)
{
	const	waiting = SESSION.queue[name];

	if (waiting)
	{
		waiting.next = data;
		return (waiting.done);
	}

	const	one = {next: data, done: null};

	SESSION.queue[name] = one;
	one.done = (async function()
	{
		var		good = false;

		while (one.next !== null)
		{
			const	now = one.next;

			one.next = null;
			good = !!(await call("session.put", {name: name, text: JSON.stringify(now)})).ok;
			SESSION.failed = good ? 0 : SESSION.failed + 1;
		}

		delete SESSION.queue[name];

		if (SESSION.on)
			session_lost(SESSION.failed >= 2);

		return (good);
	})();
	return (one.done);
}

/* EVERY 3 SECONDS: WE ARE STILL HERE (AND ON WHICH MAP) */
async function
	session_heartbeat()
{
	if (!SESSION.on || !app.doc)
		return ;

	SESSION.beats++;
	SESSION.me.map = app.map_id;
	SESSION.me.at = Date.now();
	SESSION.me.lock = SESSION.holder;
	SESSION.me.follow = FOLLOW.id;
	await session_put(SESSION.me.id + ".who", SESSION.me);

	if (!SESSION.on)
		return ;

	/* THE SHARE WAS AWAY: WHAT WE CHANGED MEANWHILE GOES OUT NOW */
	sync_flush();
	sync_prune();

	if (SYNC.unsent && !SESSION.failed)
		sync_push();

	/* IS THE LOCK STILL OURS? (WE WERE AWAY AND SOMEONE ELSE TOOK IT) */
	if (SESSION.holder && SESSION.beats % 3 === 0 && !SESSION.failed)
	{
		const	lock = await call("project.lock", {mode: "check"});

		if (SESSION.on && lock.ok && !lock.data.mine)
			session_became(false);
	}

	if (SESSION.holder && SESSION.beats % 10 === 0)
		session_tidy();
}

/* WE SAVE FOR EVERYONE FROM NOW ON, OR NOT ANY MORE */
function
	session_became(holder)
{
	SESSION.holder = holder;
	app.guest = !holder;
	SESSION.no_lock = 0;

	if (SESSION.me)
		SESSION.me.lock = holder;
}

/*
** NOBODY HERE HAS THE LOCK (THE ONE WHO HAD IT LEFT, OR WAS LOST): THE FIRST
** OF US BY NAME TAKES IT, THE NEXT ONE A LITTLE LATER IF THE FIRST DOES NOT.
** A LOCK LEFT BEHIND BY SOMEONE WHO IS GONE IS TAKEN AFTER 15 SECONDS MORE.
*/
async function
	session_take_over(now)
{
	if (!SESSION.on || SESSION.holder || app.readonly || SESSION.locking)
		return (SESSION.holder);

	if (session_holder())
	{
		SESSION.no_lock = 0;
		return (false);
	}

	SESSION.no_lock = SESSION.no_lock || Date.now();

	const	order = Object.keys(SESSION.peers).filter(function(id) { return (!(SESSION.peers[id].who || {}).readonly); }).concat(SESSION.me.id).sort();
	const	waited = Date.now() - SESSION.no_lock - order.indexOf(SESSION.me.id) * 5000;

	if (!now && waited < 500)
		return (false);

	SESSION.locking = true;

	var		lock = await call("project.lock", {mode: waited > 15000 ? "force" : "take"});

	/* TWO TOOK IT AT THE SAME MOMENT: THE LAST ONE HAS IT, SO LOOK AGAIN */
	if (lock.ok && lock.data.mine)
	{
		await new Promise(function(resolve) { setTimeout(resolve, 400); });
		lock = await call("project.lock", {mode: "check"});
	}

	SESSION.locking = false;

	if (!SESSION.on || !lock.ok || !lock.data.mine)
		return (false);

	session_became(true);
	session_heartbeat();

	if (!now)
		toast(t(1430));

	return (true);
}

/* THE ONE WHO SAVES TIDIES THE FOLDER: FILES OF THOSE WHO ARE GONE, CHANGES THAT ARE SAVED */
async function
	session_tidy()
{
	const	mine = SESSION.files.find(function(file) { return (file.name === SESSION.me.id + ".who"); });

	for (const file of SESSION.files.slice())
	{
		const	dot = file.name.lastIndexOf(".");
		const	id = file.name.slice(0, dot);
		const	kind = file.name.slice(dot + 1);

		if (!SESSION.on || id === SESSION.me.id || SESSION.peers[id] || kind === "blob" || kind === "probe")
			continue ;

		/* A LOG GOES WHEN IT IS SAVED AND A MINUTE OLD: BY THEN EVERYONE HAS READ IT */
		if (kind === "ops" && (!mine || mine.time - file.time < 60000 || SESSION.seen[file.name] !== file.time || (SYNC.seen[id] || 0) > (SYNC.saved[id] || 0)))
			continue ;

		await call("session.drop", {name: file.name});
	}
}

/* OUR CURSOR (MAP POINT AND ITS KIND), OUR VIEW AND WHAT WE HAVE SELECTED, AT MOST 8 TIMES A SECOND */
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

	const	on_map = app.view === "map";
	const	middle = to_world({x: viewport.clientWidth / 2, y: viewport.clientHeight / 2});
	const	data = {
		map: on_map ? app.map_id : null,
		x: SESSION.cursor ? Math.round(SESSION.cursor.x * 10) / 10 : null,
		y: SESSION.cursor ? Math.round(SESSION.cursor.y * 10) / 10 : null,
		kind: SESSION.cursor ? SESSION.cursor.kind : "default",
		sel: on_map ? ed.selection.slice(0, 50) : [],
		cam: on_map ? {x: Math.round(middle.x), y: Math.round(middle.y), z: Math.round(ed.cam.z * 1000) / 1000} : null,
		win: mirror_wanted() ? SESSION.pointer : null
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

	/* SOMETHING IS BEING DRAGGED: THE OTHERS SEE IT MOVE */
	if (ed.gesture && ["move", "resize", "rotate", "radius", "vertex", "line_end", "pivot"].indexOf(ed.gesture.kind) >= 0)
		sync_soon();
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

	if (ed.tool === "line" || ed.tool === "pencil")
		return (ed.space ? "grab" : "pencil");

	if (inline && inline !== "none" && inline.indexOf("url(") < 0)
		return (inline);

	if (viewport.classList.contains("tool_hand") || ed.space)
		return ("grab");

	if (ed.tool === "text")
		return ("text");

	if (ed.tool === "room" || ed.tool === "link")
		return ("crosshair");

	return ("default");
}

/* THE SESSION FOLDER CHANGED (OR IT IS TIME TO LOOK): WHAT THE OTHERS WROTE */
function
	session_changed()
{
	clearTimeout(SESSION.wait);
	SESSION.wait = setTimeout(session_read, 25);
}

/* ONE LOOK AT A TIME; ASKED FOR WHILE LOOKING: ONCE MORE AFTER IT */
async function
	session_read()
{
	if (!SESSION.on)
		return ;

	if (SESSION.reading)
	{
		SESSION.again = true;
		return (SESSION.reading);
	}

	SESSION.reading = (async function()
	{
		do
		{
			SESSION.again = false;
			await session_look();
		}
		while (SESSION.again && SESSION.on);
	})();

	try
	{
		await SESSION.reading;
	}
	finally
	{
		SESSION.reading = false;
	}
}

async function
	session_look()
{
	const	answer = await call("session.list", {});
	const	now = Date.now();
	const	logs = [];

	if (!SESSION.on)
		return ;

	if (!answer.ok)
	{
		SESSION.failed++;
		session_lost(SESSION.failed >= 2);
		return ;
	}

	const	mine = answer.data.find(function(file) { return (file.name === SESSION.me.id + ".who"); });

	SESSION.files = answer.data;

	for (const file of answer.data)
	{
		const	dot = file.name.lastIndexOf(".");
		const	id = file.name.slice(0, dot);
		const	kind = file.name.slice(dot + 1);
		const	part = kind.indexOf("m_") === 0;

		if (id === SESSION.me.id || SESSION.seen[file.name] === file.time)
			continue ;

		if (part ? FOLLOW.id !== id : ["who", "cur", "ops"].indexOf(kind) < 0)
			continue ;

		/* LEFT BEHIND BY ONE WHO WAS GONE BEFORE WE CAME */
		if (kind === "who" && !SESSION.peers[id] && mine && mine.time - file.time > SESSION_GONE)
			continue ;

		if (kind === "cur" && !SESSION.peers[id])
			continue ;

		const	got = await call("session.get", {name: file.name});
		var		data = null;

		if (!SESSION.on)
			return ;

		try
		{
			data = got.ok ? JSON.parse(got.data) : null;
		}
		catch (error) {}

		if (!data)
			continue ;

		SESSION.seen[file.name] = file.time;

		if (kind === "ops")
		{
			logs.push({id: id, data: data});
			continue ;
		}

		if (part)
		{
			follow_part(kind.slice(2), data);
			continue ;
		}

		const	is_new = !SESSION.peers[id];

		/* A WINDOW OF THIS PC THAT WAS ENDED: NOBODY IS THERE, ITS FILES JUST STAYED */
		if (kind === "who" && is_new && await session_is_ghost(data))
		{
			call("session.drop", {name: file.name});
			continue ;
		}

		SESSION.peers[id] = SESSION.peers[id] || {id: id, alive: now};
		SESSION.peers[id][kind] = data;

		if (kind === "who")
		{
			SESSION.peers[id].alive = now;
			session_who(id, data, is_new);
		}
	}

	/* GONE: NO HEARTBEAT FOR A WHILE, OR ITS FILE IS NOT THERE ANY MORE */
	Object.keys(SESSION.peers).forEach(
		function(id)
		{
			const	here = answer.data.some(function(file) { return (file.name === id + ".who"); });

			if (here && now - SESSION.peers[id].alive <= SESSION_GONE)
				return ;

			const	host = session_host(id);

			delete SESSION.peers[id];
			delete SESSION.seen[id + ".who"];
			delete SESSION.seen[id + ".cur"];
			toast(t(1426, host));

			if (FOLLOW.id === id)
				follow_stop(true);
		}
	);

	if (logs.length || SYNC.pending.length)
		await sync_receive(logs, false);

	if (!SESSION.on)
		return ;

	if (SYNC.redraw)
		sync_redraw();

	session_draw();
	mirror_check();
	session_take_over(false);
}

/* A .who OF THIS SAME PC WHOSE WINDOW IS NOT RUNNING ANY MORE (IT CRASHED, OR WAS ENDED) */
async function
	session_is_ghost(who)
{
	if (!SESSION.me || !who.pid || who.host !== SESSION.me.host)
		return (false);

	/* THIS WINDOW'S OWN, FROM THE LAST TIME IT HAD THE PROJECT OPEN */
	if (who.pid === SESSION.me.pid)
		return (true);

	const	runs = await call("session.runs", {pid: who.pid});

	return (runs.ok && runs.data === false);
}

/* SOMEONE'S .who IS NEW: DID THEY SAVE, OR DO THEY WANT US TO */
function
	session_who(id, who, is_new)
{
	if (who.saved && who.saved.at !== (SESSION.peers[id].saved_at || 0))
	{
		SESSION.peers[id].saved_at = who.saved.at;
		sync_saved(who.saved.v);
	}

	if (is_new)
		SESSION.wants[id] = who.want;
	else if (who.want && who.want !== SESSION.wants[id])
	{
		SESSION.wants[id] = who.want;

		if (SESSION.holder)
			setTimeout(function() { project_save(); }, 0);
	}

	/* FOLLOWING STARTED: ITS WINDOW IS SENT (mirror_check) */
	if (who.follow === SESSION.me.id && SESSION.peers[id].told !== true)
	{
		SESSION.peers[id].told = true;
		toast(t(1427, who.host || id));
	}
	else if (who.follow !== SESSION.me.id)
		SESSION.peers[id].told = false;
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

				peer_art_set(node, cur.kind);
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
	agent_cursor_draw();

	if (FOLLOW.id)
		follow_cursor();
}

/* A CURSOR TAKES THE ART OF ITS KIND, ITS TIP ON THE SPOT */
function
	peer_art_set(node, kind)
{
	if (node.dataset.kind === kind)
		return ;

	const	art = session_cursor_art(kind);

	node.dataset.kind = kind;
	node.firstChild.innerHTML = art.svg;
	node.firstChild.style.left = -art.x + "px";
	node.firstChild.style.top = -art.y + "px";

	/* A LITTLE BIGGER THAN OUR OWN, AROUND ITS TIP */
	node.firstChild.style.transformOrigin = art.x + "px " + art.y + "px";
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

/*
** IN THE TITLE BAR: EVERYONE ELSE WHO IS HERE, BY THEIR PC'S NAME IN THEIR
** COLOUR. A CLICK SHOWS WHAT THEY SEE; ONE WHO SEES OURS HAS AN EYE.
*/
function
	session_count_draw()
{
	const	ids = Object.keys(SESSION.peers).sort();
	const	text = JSON.stringify(ids.map(function(id) { const who = SESSION.peers[id].who || {}; return ([id, who.host, who.color, who.follow === (SESSION.me || {}).id, FOLLOW.id === id, who.v]); })) + app.lang;
	var		box = DOM.GET.ID("session_count");

	if (!ids.length || !SESSION.on)
	{
		if (box)
			box.remove();

		return ;
	}

	if (!box)
	{
		box = el("div", "session_people");
		box.id = "session_count";
		DOM.GET.ID("project_readonly").insertAdjacentElement("afterend", box);
	}

	if (box.dataset.shown === text)
		return ;

	box.dataset.shown = text;
	box.innerHTML = "";
	ids.forEach(
		function(id)
		{
			const	who = SESSION.peers[id].who || {};
			const	chip = button("session_person", who.follow === SESSION.me.id ? "eye" : null, session_host(id), function() { if (FOLLOW.id === id) follow_stop(true); else follow_start(id); });

			chip.style.setProperty("--peer", who.color || session_color(id));
			chip.title = t(1423, session_host(id));
			chip.disabled = !(who.v >= SESSION_VERSION);
			chip.classList.toggle("on", FOLLOW.id === id);
			box.appendChild(chip);
		}
	);
}

/* **************************** SHARED EDITS **************************** */

/*
** EVERYONE WORKS ON THEIR OWN COPY OF THE PROJECT. AFTER A CHANGE THE COPY IS
** COMPARED WITH HOW IT WAS (SYNC.base), AND EACH VALUE THAT DIFFERS IS ONE
** SMALL OPERATION IN OUR LOG (.ops):
**   {p: ["objects", ID, "fields", "ip"], v: "10.0.0.5", t: TIME, n: NUMBER}
** d: 1 IS DELETED, a: [..] IS ADDED AT THE END OF A HISTORY. IN A LIST OF
** THINGS WITH AN ID A STEP IS "#ID", AND "@order" IS THE LIST'S ORDER.
**
** THE OTHERS TAKE THE ONES THEY HAVE NOT SEEN. TWO CHANGED THE SAME VALUE: THE
** NEWEST WINS, ON EVERY PC THE SAME WAY, BECAUSE EACH VALUE REMEMBERS WHEN AND
** BY WHOM IT WAS SET (SYNC.stamps). THE TIME NEVER GOES BACK: IT IS ALWAYS
** AFTER THE LAST ONE SEEN, SO A PC WITH A WRONG CLOCK CAN NOT LOSE.
**
** THE FILE KEEPS WHICH OPERATIONS IT ALREADY HOLDS (doc.sync), SO ONE WHO OPENS
** IT TAKES ONLY THE NEWER ONES: CHANGES NOBODY SAVED ARE NOT LOST, EVEN WHEN
** THE ONE WHO MADE THEM CRASHED.
*/
const	SYNC = {
	on: false,
	base: null,
	stamps: {},
	time: 0,
	seq: 0, /* OUR LAST OPERATION'S NUMBER */
	covered: 0, /* THE LAST ONE OF OURS THAT IS SAVED IN THE FILE */
	floor: 0, /* THE LAST ONE OF OURS THAT IS NOT IN OUR LOG ANY MORE */
	log: [],
	seen: {}, /* EACH ONE'S LAST OPERATION WE HAVE */
	saved: {}, /* EACH ONE'S LAST OPERATION THAT IS SAVED IN THE FILE */
	remote: [], /* ALL OF THE OTHERS' WE TOOK: UNDO PUTS THEM BACK ON */
	pending: [],
	unsent: false,
	redraw: false,
	timer: 0
};
const	SYNC_STEP = "\u0001";
const	SYNC_KEEP = 7 * 24 * 3600 * 1000; /* MS A VALUE'S TIME IS REMEMBERED IN THE FILE */

function
	sync_clone(value)
{
	return (typeof(value) === "undefined" ? value : JSON.parse(JSON.stringify(value)));
}

/* A NEW PROJECT IS OPEN: FROM NOW ON EVERY CHANGE IS NOTICED */
function
	sync_begin()
{
	const	kept = app.doc.sync || {};

	delete app.doc.sync;
	clearTimeout(SYNC.timer);
	Object.assign(SYNC, {
		on: true,
		base: sync_clone(app.doc),
		stamps: kept.s || {},
		time: 0,
		seq: 0,
		covered: 0,
		floor: 0,
		log: [],
		seen: Object.assign({}, kept.v),
		saved: Object.assign({}, kept.v),
		remote: [],
		pending: [],
		unsent: false,
		redraw: false,
		timer: 0
	});
	Object.keys(SYNC.stamps).forEach(function(key) { SYNC.time = Math.max(SYNC.time, SYNC.stamps[key][0]); });
}

function
	sync_plain(value)
{
	return (value !== null && typeof(value) === "object" && !Array.isArray(value));
}

/* A LIST OF THINGS THAT EACH HAVE THEIR OWN ID (ITEMS, CABLES, MAPS ...) */
function
	sync_keyed(list)
{
	const	ids = {};

	return (
		Array.isArray(list) &&
		list.every(
			function(one)
			{
				if (!sync_plain(one) || typeof(one.id) !== "string" || ids["#" + one.id])
					return (false);

				ids["#" + one.id] = true;
				return (true);
			}
		)
	);
}

/* WHAT MAKES before INTO after, AS OPERATIONS */
function
	sync_diff(before, after, path, out)
{
	if (before === after)
		return ;

	if (sync_plain(before) && sync_plain(after))
	{
		Object.keys(before).forEach(function(key) { if (typeof(after[key]) === "undefined" && typeof(before[key]) !== "undefined") out.push({p: path.concat(key), d: 1}); });
		Object.keys(after).forEach(
			function(key)
			{
				if (!path.length && (key === "modified" || key === "sync"))
					return ;

				if (typeof(after[key]) === "undefined")
					return ;

				if (typeof(before[key]) === "undefined")
					out.push({p: path.concat(key), v: sync_clone(after[key])});
				else
					sync_diff(before[key], after[key], path.concat(key), out);
			}
		);
		return ;
	}

	if (Array.isArray(before) && Array.isArray(after))
	{
		if (!before.length && !after.length)
			return ;

		if (sync_keyed(before) && sync_keyed(after))
		{
			const	old = {};
			const	now = {};
			const	order = [];

			before.forEach(function(one) { old["#" + one.id] = one; });
			after.forEach(function(one) { now["#" + one.id] = one; });
			before.forEach(
				function(one)
				{
					if (!now["#" + one.id])
						out.push({p: path.concat("#" + one.id), d: 1});
					else
						order.push(one.id);
				}
			);
			after.forEach(
				function(one)
				{
					if (old["#" + one.id])
						sync_diff(old["#" + one.id], one, path.concat("#" + one.id), out);
					else
					{
						out.push({p: path.concat("#" + one.id), v: sync_clone(one)});
						order.push(one.id);
					}
				}
			);

			if (after.some(function(one, at) { return (one.id !== order[at]); }))
				out.push({p: path.concat("@order"), v: after.map(function(one) { return (one.id); })});

			return ;
		}

		/* A HISTORY ONLY GROWS: BOTH SIDES' NEW LINES ARE KEPT */
		if (
			path[path.length - 1] === "history" &&
			after.length > before.length &&
			JSON.stringify(after.slice(0, before.length)) === JSON.stringify(before)
		)
		{
			out.push({p: path, a: sync_clone(after.slice(before.length))});
			return ;
		}
	}

	if (JSON.stringify(before) !== JSON.stringify(after))
		out.push({p: path, v: sync_clone(after)});
}

/* PUTS ONE OPERATION INTO A DOC. false: WHAT IT IS ABOUT IS NOT THERE */
function
	sync_put(doc, op)
{
	const	last = op.p[op.p.length - 1];
	var		node = doc;

	for (let at = 0; at < op.p.length; at++)
	{
		const	step = op.p[at];

		if (step === "__proto__" || step === "constructor" || step === "prototype")
			return (true);

		if (at === op.p.length - 1)
			break ;

		if (Array.isArray(node))
			node = node.find(function(one) { return (one && "#" + one.id === step); });
		else
			node = Object.prototype.hasOwnProperty.call(node, step) ? node[step] : null;

		if (!node || typeof(node) !== "object")
			return (false);
	}

	if (Array.isArray(node))
	{
		if (last === "@order")
		{
			node.sort(
				function(a, b)
				{
					const	x = op.v.indexOf(a.id);
					const	y = op.v.indexOf(b.id);

					return ((x < 0 ? Infinity : x) === (y < 0 ? Infinity : y) ? 0 : (x < 0 ? Infinity : x) - (y < 0 ? Infinity : y));
				}
			);
			return (true);
		}

		const	index = node.findIndex(function(one) { return (one && "#" + one.id === last); });

		if (op.d)
		{
			if (index >= 0)
				node.splice(index, 1);
		}
		else if (index >= 0)
			node[index] = sync_clone(op.v);
		else
			node.push(sync_clone(op.v));

		return (true);
	}

	if (op.d)
		delete node[last];
	else if (op.a)
		node[last] = (Array.isArray(node[last]) ? node[last] : []).concat(sync_clone(op.a)).sort(function(a, b) { return (a.at < b.at ? -1 : a.at > b.at ? 1 : 0); });
	else
		node[last] = sync_clone(op.v);

	return (true);
}

/* 1 = a IS NEWER THAN b ([TIME, WHO]) */
function
	sync_newer(a, b)
{
	return (a[0] !== b[0] ? a[0] > b[0] : a[1] > b[1]);
}

/* A VALUE WAS SET: WHEN AND BY WHOM. WHAT WAS INSIDE IT FORGETS ITS OWN, IF OLDER */
function
	sync_stamp(op, by)
{
	const	key = op.p.join(SYNC_STEP);
	const	stamp = [op.t, by];

	if (op.a)
		return ;

	if (op.p[op.p.length - 1] === "@order")
		stamp.push(op.v);
	else if (op.d || (op.v !== null && typeof(op.v) === "object"))
		Object.keys(SYNC.stamps).forEach(function(one) { if (one.indexOf(key + SYNC_STEP) === 0 && !sync_newer(SYNC.stamps[one], stamp)) delete SYNC.stamps[one]; });

	SYNC.stamps[key] = stamp;
}

/* THE DOC MAY HAVE CHANGED: LOOK SOON (AT MOST 6 TIMES A SECOND) */
function
	sync_soon()
{
	if (SYNC.on && !SYNC.timer)
		SYNC.timer = setTimeout(sync_flush, 160);
}

/* OUR CHANGES SINCE THE LAST TIME GO INTO OUR LOG, AND OUT */
function
	sync_flush()
{
	const	ops = [];

	clearTimeout(SYNC.timer);
	SYNC.timer = 0;

	if (!SYNC.on || !app.doc || app.readonly)
		return ;

	sync_diff(SYNC.base, app.doc, [], ops);

	if (!ops.length)
		return ;

	ops.forEach(
		function(op)
		{
			const	key = op.p.join(SYNC_STEP);

			SYNC.time = Math.max(SYNC.time + 1, Date.now());
			op.t = SYNC.time;
			op.n = ++SYNC.seq;

			/* THE LOG KEEPS ONLY THE LAST ONE OF A VALUE */
			if (!op.a)
				SYNC.log = SYNC.log.filter(
					function(old)
					{
						const	one = old.p.join(SYNC_STEP);

						return (one !== key && one.indexOf(key + SYNC_STEP) !== 0);
					}
				);

			SYNC.log.push(op);
			sync_stamp(op, SESSION.me ? SESSION.me.id : "~");
			sync_put(SYNC.base, op);
		}
	);
	sync_push();
}

/* OUR LOG, WRITTEN TO THE SHARE. RESOLVES WITH true WHEN EVERYTHING IS OUT */
async function
	sync_push()
{
	const	seq = SYNC.seq;

	SYNC.unsent = true;

	if (!SESSION.on)
		return (false);

	const	good = await session_put(SESSION.me.id + ".ops", {from: SYNC.floor, n: seq, ops: SYNC.log});

	if (good && SYNC.seq === seq)
		SYNC.unsent = false;

	return (good);
}

/* WHAT IS SAVED IN THE FILE LEAVES OUR LOG A MINUTE LATER (BY THEN EVERYONE HAS IT) */
function
	sync_prune()
{
	const	kept = SYNC.log.filter(function(op) { return (op.n > SYNC.covered || Date.now() - op.t < 60000); });

	if (kept.length === SYNC.log.length)
		return ;

	SYNC.floor = Math.max.apply(null, SYNC.log.filter(function(op) { return (kept.indexOf(op) < 0); }).map(function(op) { return (op.n); }).concat(SYNC.floor));
	SYNC.log = kept;
	SYNC.unsent = true;
}

/*
** ONE OPERATION OF SOMEONE ELSE. true: DONE (OR A NEWER ONE IS ALREADY HERE),
** false: WHAT IT IS ABOUT IS NOT HERE YET.
*/
function
	sync_take(op, by, touched)
{
	const	stamp = [op.t, by];
	const	key = op.p.join(SYNC_STEP);
	const	back = [];

	SYNC.time = Math.max(SYNC.time, op.t);

	/* THIS VALUE, OR ONE IT IS INSIDE OF, WAS SET LATER */
	for (let at = 1; at <= op.p.length; at++)
	{
		const	known = SYNC.stamps[op.p.slice(0, at).join(SYNC_STEP)];

		if (known && sync_newer(known, stamp))
			return (true);
	}

	/* PARTS OF IT THAT WERE SET LATER ARE PUT BACK AFTER IT */
	if (!op.d && !op.a && op.v !== null && typeof(op.v) === "object")
		Object.keys(SYNC.stamps).forEach(
			function(one)
			{
				if (one.indexOf(key + SYNC_STEP) !== 0 || !sync_newer(SYNC.stamps[one], stamp))
					return ;

				const	path = one.split(SYNC_STEP);
				const	value = sync_value(app.doc, path);

				back.push(typeof(value) === "undefined" ? {p: path, d: 1} : {p: path, v: SYNC.stamps[one][2] || value});
			}
		);

	if (!sync_put(app.doc, op))
		return (false);

	sync_put(SYNC.base, op);
	SYNC.remote.push(op);
	sync_stamp(op, by);
	back.sort(function(a, b) { return (a.p.length - b.p.length); }).forEach(
		function(one)
		{
			sync_put(app.doc, one);
			sync_put(SYNC.base, one);
			SYNC.remote.push(one);
		}
	);
	touched.roots[op.p[0]] = true;

	/* A LIST GOT ONE MORE, OR A NEW ORDER: THE SAME ORDER ON EVERY PC */
	if (/^[#@]/.test(op.p[op.p.length - 1]))
		touched.lists[op.p.slice(0, -1).join(SYNC_STEP)] = true;

	return (true);
}

/* THE VALUE AT A PATH, OR undefined */
function
	sync_value(doc, path)
{
	var		node = doc;

	for (let at = 0; at < path.length; at++)
	{
		if (node === null || typeof(node) !== "object")
			return (undefined);

		if (Array.isArray(node))
			node = path[at] === "@order" ? node.map(function(one) { return (one.id); }) : node.find(function(one) { return (one && "#" + one.id === path[at]); });
		else
			node = node[path[at]];
	}

	return (node);
}

/*
** A LIST'S ORDER, THE SAME ON EVERY PC: AS THE LAST "@order" SAYS, THEN WHAT
** WAS THERE BEFORE, THEN WHAT WAS ADDED SINCE, BY THE TIME IT WAS ADDED.
*/
function
	sync_order(doc, path)
{
	const	list = sync_value(doc, path);
	const	key = path.join(SYNC_STEP) + SYNC_STEP;
	const	order = (SYNC.stamps[key + "@order"] || [])[2] || [];
	const	places = {};

	if (!sync_keyed(list))
		return ;

	list.forEach(
		function(one, index)
		{
			const	stamp = SYNC.stamps[key + "#" + one.id];
			const	at = order.indexOf(one.id);

			places["#" + one.id] = at >= 0 ? [0, at, ""] : stamp ? [2, stamp[0], stamp[1]] : [1, index, ""];
		}
	);
	list.sort(
		function(a, b)
		{
			const	x = places["#" + a.id];
			const	y = places["#" + b.id];

			return (x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0));
		}
	);
}

/* THE LISTS THAT GOT SOMETHING, IN OUR DOC AND IN WHAT IT IS COMPARED WITH */
function
	sync_orders(touched)
{
	Object.keys(touched.lists).forEach(
		function(key)
		{
			sync_order(app.doc, key.split(SYNC_STEP));
			sync_order(SYNC.base, key.split(SYNC_STEP));
		}
	);
}

/*
** THE OTHERS' LOGS: WHAT WE HAVE NOT SEEN IS TAKEN, OLDEST FIRST. A LOG WHOSE
** BEGINNING IS GONE BEFORE WE SAW IT (WE WERE AWAY) IS IN THE FILE BY NOW: IT
** IS READ AGAIN (sync_again).
*/
async function
	sync_receive(logs, was_again)
{
	const	batch = SYNC.pending;
	const	touched = {roots: {}, lists: {}};
	var		taken = 0;

	if (!SYNC.on)
		return ;

	if (!was_again && logs.some(function(log) { return ((log.data.from || 0) > (SYNC.seen[log.id] || 0)); }))
	{
		if (await sync_again())
			return ;
	}

	/* OURS FIRST, SO NOTHING OF OURS IS TAKEN FOR THEIRS */
	sync_flush();
	SYNC.pending = [];
	logs.forEach(
		function(log)
		{
			const	had = Math.max(SYNC.seen[log.id] || 0, log.data.from || 0);

			(log.data.ops || []).forEach(function(op) { if (op.n > had && Array.isArray(op.p) && op.p.length) batch.push({op: op, by: log.id, since: Date.now()}); });
			SYNC.seen[log.id] = Math.max(had, log.data.n || 0);
		}
	);
	batch.sort(function(a, b) { return (a.op.t - b.op.t || (a.by < b.by ? -1 : 1)); });
	batch.forEach(
		function(one)
		{
			if (sync_take(one.op, one.by, touched))
				taken++;
			else if (Date.now() - one.since < 20000)
				SYNC.pending.push(one);
		}
	);

	if (!taken)
		return ;

	sync_orders(touched);

	if (!Object.keys(touched.roots).length)
		return ;

	if (!Array.isArray(app.doc.maps) || !app.doc.maps.length)
		doc_repair(app.doc);

	if (touched.roots.types)
		types_load();
	else if (touched.roots.connectors)
		connectors_load();

	if (!app.readonly)
		app.dirty = true;

	sync_redraw();
}

/* THE FILE IS READ AGAIN, THEN OUR OWN CHANGES THAT ARE NOT IN IT, THEN THE OTHERS' */
async function
	sync_again()
{
	sync_flush();

	const	answer = await call("project.reload", {});
	const	log = SYNC.log;
	const	mine = {seq: SYNC.seq, floor: SYNC.floor, unsent: SYNC.unsent, covered: SYNC.covered, time: SYNC.time};
	var		doc = null;

	if (!answer.ok || !SESSION.on)
		return (false);

	try
	{
		doc = doc_repair(JSON.parse(answer.data.doc));
	}
	catch (error)
	{
		return (false);
	}

	app.doc = doc;
	sync_begin();
	Object.assign(SYNC, mine, {log: log, time: Math.max(mine.time, SYNC.time)});

	const	have = SYNC.seen[SESSION.me.id] || 0;
	const	touched = {roots: {}, lists: {}};

	log.forEach(function(op) { if (op.n > have) sync_take(op, SESSION.me.id, touched); });
	sync_orders(touched);
	SYNC.remote = [];
	app.undo = [];
	app.redo = [];

	/* EVERY LOG IS LOOKED AT AGAIN */
	const	logs = [];

	for (const file of SESSION.files)
	{
		if (!/\.ops$/.test(file.name) || file.name === SESSION.me.id + ".ops")
			continue ;

		const	got = await call("session.get", {name: file.name});

		try
		{
			logs.push({id: file.name.slice(0, -4), data: JSON.parse(got.data)});
		}
		catch (error) {}
	}

	await sync_receive(logs, true);
	types_load();
	sync_redraw();
	return (true);
}

/*
** THE PAGE SHOWS WHAT CAME. SOMEONE TYPING OR DRAGGING HERE IS NOT INTERRUPTED:
** ONLY THE MAP IS DRAWN, THE PANELS FOLLOW WHEN THEY ARE DONE.
*/
function
	sync_redraw()
{
	const	active = document.activeElement;
	const	busy = !!active && (/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) || active.isContentEditable) && (frame.contains(active) || modal_layer.contains(active)) && !active.closest(".title_search");

	show_title();

	if (!busy && !ed.gesture)
	{
		SYNC.redraw = false;
		render_all();
		return ;
	}

	SYNC.redraw = true;

	if (app.view === "map" && !viewport.contains(active))
	{
		map_draw();
		overlay_draw();
	}
}

/* THE FILE'S OWN TEXT: THE DOC, AND WHICH OPERATIONS IT HOLDS */
function
	doc_text()
{
	const	since = Date.now() - SYNC_KEEP;
	const	stamps = {};

	if (!SYNC.on || !SESSION.on)
		return (JSON.stringify(app.doc));

	Object.keys(SYNC.stamps)
		.filter(function(key) { return (SYNC.stamps[key][0] > since); })
		.sort(function(a, b) { return (SYNC.stamps[b][0] - SYNC.stamps[a][0]); })
		.slice(0, 5000)
		.forEach(function(key) { stamps[key] = SYNC.stamps[key]; });
	return (JSON.stringify(Object.assign({}, app.doc, {sync: {v: sync_vector(), s: stamps}})));
}

/* {WHO: THE LAST OPERATION OF THEIRS WE HAVE}, OURS TOO */
function
	sync_vector()
{
	const	vector = {};

	Object.keys(SYNC.seen).forEach(function(id) { if (SESSION.peers[id] || SESSION.files.some(function(file) { return (file.name === id + ".ops"); })) vector[id] = SYNC.seen[id]; });

	/* ONE STILL WAITING FOR ITS PLACE IS NOT IN IT */
	SYNC.pending.forEach(function(one) { vector[one.by] = Math.min(vector[one.by] || 0, one.op.n - 1); });

	if (SESSION.me)
		vector[SESSION.me.id] = SYNC.seq;

	return (vector);
}

/* THE FILE WAS SAVED (BY US OR SOMEONE ELSE) WITH THESE OPERATIONS IN IT */
function
	sync_saved(vector)
{
	SYNC.covered = Math.max(SYNC.covered, vector[SESSION.me.id] || 0);
	Object.keys(vector).forEach(function(id) { SYNC.saved[id] = Math.max(SYNC.saved[id] || 0, vector[id]); });
	sync_flush();

	if (SYNC.seq > SYNC.covered || Object.keys(SYNC.seen).some(function(id) { return (SESSION.peers[id] && SYNC.seen[id] > (vector[id] || 0)); }))
		return ;

	app.dirty = false;
	show_title();

	if (SESSION.me.want)
	{
		clearTimeout(SESSION.want_timer);
		SESSION.me.want = 0;
		toast(t(727), "good");
	}
}

/* CTRL + S OF ONE WHO DOES NOT HAVE THE LOCK: THE ONE WHO HAS IT SAVES */
async function
	session_ask_save()
{
	const	holder = session_holder();

	sync_flush();

	const	out = SYNC.unsent ? await sync_push() : true;

	if (!out || !holder)
	{
		toast(t(1429, holder ? session_host(holder) : "?"), "error");
		return (false);
	}

	SESSION.me.want = Date.now();
	session_heartbeat();
	clearTimeout(SESSION.want_timer);
	SESSION.want_timer = setTimeout(function() { if (SESSION.on && SESSION.me.want) { SESSION.me.want = 0; toast(t(1429, session_host(holder)), "error"); } }, 10000);
	return (true);
}

/* THE PROJECT'S PROTECTION CHANGES ONLY WHEN NOBODY ELSE IS IN IT. true: NOT NOW */
function
	session_in_use()
{
	if (!SESSION.on || (!app.guest && !Object.keys(SESSION.peers).length))
		return (false);

	toast(t(1434), "error");
	return (true);
}

/* PROTECTED ANOTHER WAY: WHAT IS IN THE FOLDER WAS WRITTEN THE OLD WAY AND IS SAVED BY NOW */
async function
	session_rekeyed()
{
	if (!SESSION.on)
		return ;

	SYNC.covered = SYNC.seq;
	SYNC.floor = SYNC.seq;
	SYNC.log = [];
	SYNC.unsent = false;

	for (const file of SESSION.files)
		if (!/\.blob$/.test(file.name))
			await call("session.drop", {name: file.name});

	SESSION.sent = "";
	session_heartbeat();
}

/* ************************ SEEING WHAT THEY SEE ************************ */

/*
** WHILE SOMEONE FOLLOWS US OUR WINDOW GOES INTO THE SESSION FOLDER, AS THE PAGE
** ITSELF (NOT A PICTURE): THE OTHER SIDE DRAWS IT WITH THE SAME STYLE, SHARP AT
** ANY SIZE, WITH EVERY PANEL, MENU, WINDOW AND WHAT IS BEING TYPED. IT IS CUT IN
** PARTS AND ONLY THE PARTS THAT CHANGED ARE WRITTEN AGAIN. PASSWORDS AND THE
** RECOVERY CODE NEVER GO OUT, AND NOTHING OF AN OPEN VAULT: WHAT HAS data-private
** IS A ROW OF DOTS THERE (OR, WITH "cover", A LOCK THAT SAYS SO).
*/
const	MIRROR = {
	observer: null,
	timer: 0,
	dirty: {},
	sent: {},
	scrolled: new Set()
};
const	MIRROR_PARTS = ["map_list", "layer_list", "library_list", "inspector", "object_table", "drawer_list", "type_grid", "modal_layer", "search_drop", "menu"];
const	MIRROR_SKIP = "script, .sprite, .edge, .peer_layer, dynamic-cursor, .follow_view, .session_people, .print_page, #start, #toasts, .vault_text, .vault_mist, .map_pad";

/* DOES ANYONE FOLLOW US */
function
	mirror_wanted()
{
	return (SESSION.on && Object.keys(SESSION.peers).some(function(id) { return ((SESSION.peers[id].who || {}).follow === SESSION.me.id); }));
}

/* {NAME: ITS NODE}: THE LAYERS OF THE MAP AND THE PANELS */
function
	mirror_parts()
{
	const	parts = {};

	Array.from(camera_g.children).forEach(function(node, index) { parts["map" + index] = node; });
	MIRROR_PARTS.forEach(function(id) { if (DOM.GET.ID(id)) parts[id] = DOM.GET.ID(id); });
	return (parts);
}

/* SOMEONE STARTED OR STOPPED FOLLOWING US */
function
	mirror_check()
{
	const	wanted = mirror_wanted();

	if (wanted === !!MIRROR.observer)
		return ;

	if (!wanted)
	{
		MIRROR.observer.disconnect();
		MIRROR.observer = null;
		clearTimeout(MIRROR.timer);
		MIRROR.timer = 0;
		document.removeEventListener("input", mirror_touch, true);
		document.removeEventListener("change", mirror_touch, true);
		document.removeEventListener("scroll", mirror_touch, true);
		document.removeEventListener("pointermove", mirror_pointer, true);
		window.removeEventListener("resize", mirror_touch);

		if (SESSION.on)
			Object.keys(MIRROR.sent).forEach(function(name) { call("session.drop", {name: SESSION.me.id + ".m_" + name}); });

		MIRROR.sent = {};
		return ;
	}

	MIRROR.sent = {};
	MIRROR.dirty = {all: true};
	MIRROR.observer = new MutationObserver(function(list) { list.forEach(function(one) { mirror_touch({target: one.target}); }); });
	MIRROR.observer.observe(document.documentElement, {subtree: true, childList: true, attributes: true, characterData: true});
	document.addEventListener("input", mirror_touch, true);
	document.addEventListener("change", mirror_touch, true);
	document.addEventListener("scroll", mirror_touch, true);
	document.addEventListener("pointermove", mirror_pointer, true);
	window.addEventListener("resize", mirror_touch);
	mirror_send();
}

/* SOMETHING IN THE PAGE CHANGED: WHICH PART IT IS IN GOES OUT SOON */
function
	mirror_touch(event)
{
	const	target = event.target && event.target.nodeType === 3 ? event.target.parentNode : event.target;
	const	node = target && target.nodeType === 1 ? target : null;

	if (node && node.closest(MIRROR_SKIP))
		return ;

	if (event.type === "scroll" && node)
		MIRROR.scrolled.add(node);

	const	parts = mirror_parts();
	const	name = Object.keys(parts).find(function(one) { return (node && parts[one].contains(node)); });

	/* A PART'S OWN FRAME (ITS SCROLL, ITS hidden) IS IN THE SHELL */
	if (name)
		MIRROR.dirty[name] = true;

	if (!name || parts[name] === node)
		MIRROR.dirty.shell = true;

	if (!MIRROR.timer)
		MIRROR.timer = setTimeout(mirror_send, 130);
}

/* WHERE OUR MOUSE IS IN THE WINDOW, AND ITS CURSOR */
function
	mirror_pointer(event)
{
	const	node = event.target;
	var		kind = "default";

	if (node.closest && node.closest("#viewport"))
		kind = session_cursor_kind();
	else if (node.closest && node.closest("input:not([type=checkbox]):not([type=color]), textarea"))
		kind = "text";
	else if (node.closest && node.closest("button, a, label, select, summary, .layer, .tile, [role=button]"))
		kind = "pointer";

	SESSION.pointer = [Math.round(event.clientX), Math.round(event.clientY), kind];
	session_cursor_send();
}

/* A COPY OF A NODE AS IT LOOKS NOW: WHAT IS TYPED, TICKED AND SCROLLED IS WRITTEN INTO IT */
function
	mirror_copy(node, parts)
{
	if (node.nodeType === 3)
		return (node.cloneNode(false));

	if (node.nodeType !== 1 || node.matches(MIRROR_SKIP))
		return (null);

	if (node.tagName === "CANVAS")
	{
		const	picture = document.createElement("img");

		picture.className = node.className;
		picture.setAttribute("style", (node.getAttribute("style") || "") + "; width: " + node.clientWidth + "px; height: " + node.clientHeight + "px");

		try
		{
			picture.setAttribute("src", node.toDataURL("image/webp", 0.8));
		}
		catch (error) {}

		return (picture);
	}

	const	copy = node.cloneNode(false);
	const	part = parts && Object.keys(parts).find(function(name) { return (parts[name] === node); });

	if (MIRROR.scrolled.has(node) && (node.scrollTop || node.scrollLeft))
		copy.setAttribute("data-scroll", node.scrollLeft + "," + node.scrollTop);

	if (part)
	{
		copy.setAttribute("data-part", part);
		return (copy);
	}

	/* A DOCUMENT IS READ FROM THE PROJECT HERE: ITS NAME IS ENOUGH */
	if (node.classList.contains("file_view"))
	{
		copy.className = "file_view none";
		copy.innerHTML = "<p class=\"file_wait muted\">" + escape_html(node.dataset.name) + "</p>";
		return (copy);
	}

	if (node.getAttribute("data-private") === "cover")
	{
		copy.innerHTML = "<div class=\"vault_cover\">" + icon("lock") + "<p>" + escape_html(t(1624)) + "</p></div>";
		return (copy);
	}

	if (node.hasAttribute("data-private"))
	{
		copy.textContent = "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022";
		return (copy);
	}

	if (node.tagName === "INPUT")
	{
		if (node.type === "checkbox" || node.type === "radio")
			copy.toggleAttribute("checked", node.checked);
		else if (node.type === "password")
			copy.setAttribute("value", node.value ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" : "");
		else if (node.type !== "file")
			copy.setAttribute("value", node.value);

		return (copy);
	}

	if (node.tagName === "TEXTAREA")
	{
		copy.textContent = node.value;
		return (copy);
	}

	/* A PHOTO IS IN THE PROJECT: ITS ID IS ENOUGH */
	if (node.tagName === "IMG" && String(node.src).length > 2000)
	{
		const	photo = Object.keys(photo_cache).find(function(id) { return (photo_cache[id] === node.src); });

		if (photo)
		{
			copy.removeAttribute("src");
			copy.setAttribute("data-photo-id", photo);
		}
	}

	for (let child = node.firstChild; child; child = child.nextSibling)
	{
		const	one = mirror_copy(child, parts);

		if (one)
			copy.appendChild(one);
	}

	if (node.tagName === "SELECT")
		Array.from(copy.options).forEach(function(option, index) { option.toggleAttribute("selected", index === node.selectedIndex); });

	return (copy);
}

/* THE PARTS THAT CHANGED ARE WRITTEN */
async function
	mirror_send()
{
	const	dirty = MIRROR.dirty;
	const	parts = mirror_parts();
	const	puts = [];

	/* THE TIMER STAYS SET WHILE THIS RUNS: ONE AT A TIME */
	MIRROR.timer = MIRROR.timer || -1;
	MIRROR.dirty = {};

	if (!SESSION.on || !MIRROR.observer)
		return ;

	Object.keys(parts).forEach(
		function(name)
		{
			if (!dirty.all && !dirty[name])
				return ;

			const	hidden = parts[name].closest("[hidden]");
			const	copy = hidden ? null : mirror_copy(parts[name], null);
			const	text = copy ? copy.innerHTML : "";

			if (MIRROR.sent[name] === text)
				return ;

			MIRROR.sent[name] = text;
			puts.push(session_put(SESSION.me.id + ".m_" + name, {html: text}));
		}
	);

	/* A VIEW THAT WAS HIDDEN IS SHOWN: ITS PARTS WERE NOT SENT */
	if (dirty.all || dirty.shell)
	{
		const	root = {};
		const	body = mirror_copy(document.body, parts);

		Array.from(document.documentElement.attributes).forEach(function(one) { root[one.name] = one.value; });
		Object.keys(parts).forEach(function(name) { if (!dirty.all && !MIRROR.sent[name] && !parts[name].closest("[hidden]") && parts[name].childNodes.length) MIRROR.dirty[name] = true; });

		const	text = JSON.stringify([window.innerWidth, window.innerHeight, root, body.innerHTML]);

		if (MIRROR.sent.shell !== text)
		{
			MIRROR.sent.shell = text;
			puts.push(session_put(SESSION.me.id + ".m_shell", {w: window.innerWidth, h: window.innerHeight, root: root, html: body.innerHTML}));
		}
	}

	await Promise.all(puts);
	MIRROR.timer = 0;

	if (MIRROR.observer && Object.keys(MIRROR.dirty).length)
		MIRROR.timer = setTimeout(mirror_send, 60);
}

/* THE ONE WE FOLLOW: ITS WINDOW IS DRAWN OVER OUR MAP */
const	FOLLOW = {
	id: null,
	view: null,
	page: null, /* THE <iframe>: ITS SCRIPTS CAN NOT RUN */
	parts: {},
	shell: null,
	size: null
};

function
	follow_start(id)
{
	const	who = (SESSION.peers[id] || {}).who || {};

	follow_stop(false);

	/* OUR OWN MENUS AND SELECTION STEP ASIDE */
	menu_close();
	FOLLOW.id = id;
	FOLLOW.parts = {};
	FOLLOW.shell = null;
	FOLLOW.size = null;
	Object.keys(SESSION.seen).forEach(function(name) { if (name.indexOf(id + ".m_") === 0) delete SESSION.seen[name]; });

	const	view = el("section", "follow_view");
	const	bar = el("div", "follow_bar");
	const	stage = el("div", "follow_stage");
	const	page = document.createElement("iframe");
	const	cursor = el("div", "peer_cursor follow_cursor");

	view.style.setProperty("--peer", who.color || session_color(id));
	bar.innerHTML = icon("eye");
	bar.appendChild(el("span", null, t(1424, session_host(id))));
	bar.appendChild(button("follow_stop", "close", t(1425), function() { follow_stop(true); }));
	stage.appendChild(el("div", "follow_wait", t(1435, session_host(id))));

	/* NO "allow-scripts": WHAT COMES FROM THE SHARE IS ONLY LOOKED AT, NEVER RUN */
	page.setAttribute("sandbox", "allow-same-origin");
	page.setAttribute("tabindex", "-1");
	page.className = "follow_page";
	page.srcdoc = "<!DOCTYPE html><html><head><meta charset=\"UTF-8\"/><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'\"/></head><body></body></html>";
	page.addEventListener("load", function() { if (FOLLOW.page !== page) return ; page.dataset.ready = "1"; follow_dress(); follow_shell(); });
	cursor.appendChild(el("div", "peer_art"));
	cursor.appendChild(el("span", "peer_name", session_host(id)));
	cursor.hidden = true;
	stage.appendChild(page);
	stage.appendChild(cursor);
	view.appendChild(bar);
	view.appendChild(stage);
	frame.appendChild(view);
	FOLLOW.view = view;
	FOLLOW.page = page;
	window.addEventListener("resize", follow_fit);
	session_heartbeat();
	session_count_draw();
	session_read();
}

/* BACK TO OUR OWN WINDOW, AT THE PLACE THEY WERE LOOKING AT */
function
	follow_stop(stay)
{
	const	id = FOLLOW.id;
	const	cur = id && (SESSION.peers[id] || {}).cur;

	if (!id)
		return ;

	FOLLOW.id = null;
	FOLLOW.view.remove();
	FOLLOW.view = null;
	FOLLOW.page = null;
	FOLLOW.parts = {};
	FOLLOW.shell = null;
	window.removeEventListener("resize", follow_fit);

	if (!stay || !app.doc)
		return ;

	if (cur && cur.map && cur.cam && app.doc.maps.some(function(map) { return (map.id === cur.map); }))
	{
		app.map_id = cur.map;

		if (app.view !== "map")
			view_show("map");

		ed.cam.z = cur.cam.z;
		ed.cam.x = viewport.clientWidth / 2 - cur.cam.x * cur.cam.z;
		ed.cam.y = viewport.clientHeight / 2 - cur.cam.y * cur.cam.z;
		camera_apply();
		render_all();
	}

	session_heartbeat();
	session_draw();
}

/* THE SAME STYLE AS OURS IN THEIR PAGE; NOTHING IN IT MOVES BY ITSELF */
function
	follow_dress()
{
	const	doc = FOLLOW.page.contentDocument;
	const	style = doc.createElement("style");

	style.textContent = Array.from(document.querySelectorAll("head style")).map(function(one) { return (one.textContent); }).join("\n") +
		"\n*, *::before, *::after { transition: none !important; animation-duration: 1ms !important; animation-delay: 0s !important; cursor: default !important; }\nhtml, body { overflow: hidden !important; }";
	doc.head.appendChild(style);
}

/* ONE PART OF THEIR WINDOW CAME */
function
	follow_part(name, data)
{
	if (!FOLLOW.id)
		return ;

	if (name === "shell")
	{
		FOLLOW.shell = data;
		follow_shell();
		return ;
	}

	FOLLOW.parts[name] = data.html;

	if (FOLLOW.page.dataset.ready && FOLLOW.size)
		follow_fill(name);
}

function
	follow_fill(name)
{
	const	node = FOLLOW.page.contentDocument.querySelector("[data-part=\"" + name + "\"]");

	if (!node || typeof(FOLLOW.parts[name]) !== "string")
		return ;

	const	scroll = [node.scrollLeft, node.scrollTop];

	node.innerHTML = FOLLOW.parts[name];
	node.scrollLeft = scroll[0];
	node.scrollTop = scroll[1];
	follow_finish(node);
}

/* THEIR SCROLL PLACES, AND THE PHOTOS FROM OUR OWN COPY OF THE PROJECT */
function
	follow_finish(root)
{
	root.querySelectorAll("[data-scroll]").forEach(
		function(node)
		{
			const	at = node.getAttribute("data-scroll").split(",");

			node.scrollLeft = Number(at[0]);
			node.scrollTop = Number(at[1]);
		}
	);
	root.querySelectorAll("[data-photo-id]").forEach(
		function(node)
		{
			photo_url(node.getAttribute("data-photo-id")).then(function(url) { if (url) node.src = url; });
		}
	);
}

/* THE WINDOW AROUND THE PARTS: IT IS SET AGAIN, THE PARTS ALREADY DRAWN MOVE INTO IT */
function
	follow_shell()
{
	const	data = FOLLOW.shell;

	if (!data || !FOLLOW.page || !FOLLOW.page.dataset.ready)
		return ;

	const	doc = FOLLOW.page.contentDocument;
	const	root = doc.documentElement;
	const	old = {};
	const	fresh = doc.createElement("body");

	doc.querySelectorAll("[data-part]").forEach(function(node) { old[node.getAttribute("data-part")] = node; });
	fresh.innerHTML = data.html;
	fresh.appendChild(doc.importNode(document.querySelector(".sprite"), true));
	Object.keys(data.root || {}).forEach(function(name) { if (/^(data-[a-z_-]+|style|lang|class)$/.test(name)) root.setAttribute(name, data.root[name]); });

	/* THEIR DESKTOP IS NOT HERE: NO GLASS TO LOOK THROUGH */
	root.dataset.glass = "0";
	root.dataset.alpha = "0";
	fresh.querySelectorAll("[data-part]").forEach(function(node) { if (old[node.getAttribute("data-part")]) node.replaceChildren.apply(node, Array.from(old[node.getAttribute("data-part")].childNodes)); });
	doc.body.replaceWith(fresh);
	Object.keys(FOLLOW.parts).forEach(function(name) { if (!old[name]) follow_fill(name); });
	FOLLOW.size = [data.w, data.h];
	follow_finish(fresh);
	FOLLOW.view.classList.add("ready");
	follow_fit();
}

/* THEIR WINDOW, AS BIG AS IT FITS */
function
	follow_fit()
{
	if (!FOLLOW.page || !FOLLOW.size)
		return ;

	const	stage = FOLLOW.page.parentNode;
	const	scale = Math.min(stage.clientWidth / FOLLOW.size[0], stage.clientHeight / FOLLOW.size[1]);

	FOLLOW.scale = scale;
	FOLLOW.left = Math.round((stage.clientWidth - FOLLOW.size[0] * scale) / 2);
	FOLLOW.top = Math.round((stage.clientHeight - FOLLOW.size[1] * scale) / 2);
	FOLLOW.page.style.width = FOLLOW.size[0] + "px";
	FOLLOW.page.style.height = FOLLOW.size[1] + "px";
	FOLLOW.page.style.transform = "translate(" + FOLLOW.left + "px, " + FOLLOW.top + "px) scale(" + scale + ")";
	follow_cursor();
}

/* THEIR MOUSE, ANYWHERE IN THEIR WINDOW */
function
	follow_cursor()
{
	const	peer = SESSION.peers[FOLLOW.id];
	const	at = peer && peer.cur && peer.cur.win;
	const	node = FOLLOW.view && FOLLOW.view.querySelector(".follow_cursor");

	if (!node)
		return ;

	node.hidden = !at || !FOLLOW.size;

	if (node.hidden)
		return ;

	peer_art_set(node, at[2]);
	node.style.transform = "translate(" + Math.round(FOLLOW.left + at[0] * FOLLOW.scale) + "px, " + Math.round(FOLLOW.top + at[1] * FOLLOW.scale) + "px)";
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

/*
** THE FIRST SAVE OF A NEW PROJECT: WHERE, AND UNDER WHICH NAME. THE PROJECT IS
** NAMED AFTER ITS FILE UNLESS IT WAS GIVEN A NAME ALREADY.
*/
async function
	project_place()
{
	const	old = app.doc.name;
	var		path = await window.qp.browse("save", file_name_of(old) + ".qplan.png");

	if (!path)
		return (false);

	if (!/\.png$/i.test(path))
		path += ".qplan.png";

	/* THE FIRST TIME EVERYTHING GOES THERE: ON A SHARE THAT TAKES A WHILE */
	wait_show(t(1684, path.split(/[\\/]/).pop()), path.slice(0, Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"), 0)));

	if (old === t(1477))
		app.doc.name = path.split(/[\\/]/).pop().replace(/(\.qplan)?\.png$/i, "") || old;

	var		answer = await call("project.save", await save_args());

	if (answer.ok)
		answer = await call("project.place", {path: path});

	/* IT CLOSES AFTER THIS: THE SAME WAITING GOES ON (window_leave) */
	if (!answer.ok || !LEAVING.on)
		wait_hide();

	if (!answer.ok)
	{
		app.doc.name = old;

		if (answer.code === "locked")
			toast(t(1521), "error");
		else
			toast_answer(answer);

		return (false);
	}

	app.path = path;
	app.untitled = false;
	app.dirty = false;
	recent_add();
	session_start();
	show_title();
	settings_draw();
	toast(t(727), "good");
	return (true);
}

/*
** ONE SAVE AT A TIME: ON A SLOW SHARE ONE TAKES SECONDS, AND CTRL + S AGAIN OR THE
** X WOULD ONLY STAND IN LINE BEHIND IT. THE NEXT ONE WAITS, AND IS DONE ALREADY IF
** NOTHING CHANGED SINCE. MEANWHILE THE BUTTON IN THE TITLE BAR TURNS.
*/
const	SAVING = {now: null};

async function
	project_save()
{
	while (SAVING.now)
		if (await SAVING.now && !app.dirty)
			return (true);

	const	turns = !app.untitled;

	SAVING.now = project_write();

	if (turns)
		DOM.CLASS.ADD(DOM.GET.ID("save_button"), "working");

	try
	{
		return (await SAVING.now);
	}
	finally
	{
		SAVING.now = null;
		DOM.CLASS.REMOVE(DOM.GET.ID("save_button"), "working");
	}
}

/* A SAVE THE WHOLE APP WAITS FOR (IT CLOSES AFTER IT). A NEW PROJECT ASKS FOR ITS PLACE FIRST (project_place) */
async function
	project_save_shown()
{
	if (!app.untitled)
		wait_show(t(1684, app.doc.name), project_folder());

	const	good = await project_save();

	if (!good)
		wait_hide();

	return (good);
}

async function
	project_write()
{
	if (!app.doc || app.readonly)
		return (false);

	/* A LOG ENTRY STILL BEING WRITTEN IS KEPT TOO */
	log_draft_commit();

	if (app.viewer)
		return (await viewer_save());

	if (app.untitled)
		return (await project_place());

	/* SOMEONE ELSE HAS THE LOCK: THEY SAVE. NOBODY HAS IT ANY MORE: WE TAKE IT */
	if (app.guest && !(await session_take_over(true)))
		return (await session_ask_save());

	const	preview = await map_picture();

	/* THE OTHERS' LAST CHANGES, AND THE FILES THEY PUT IN */
	if (SESSION.on)
	{
		await session_read();

		const	taken = await call("file.take_in", {files: doc_file_ids()});

		if (!taken.ok)
			toast_answer(taken);
	}

	sync_flush();

	const	vector = sync_vector();
	/* waits: A SMALL MAP AS THE PICTURE IS NO REASON TO SEND HEAVY FILES THROUGH THE NETWORK AGAIN */
	const	args = {
		doc: doc_text(),
		files: doc_file_ids(),
		preview: preview,
		waits: !!preview && !app.doc.icon && !app.picture_now
	};

	/* CHANGED AGAIN WHILE IT IS BEING WRITTEN: change() SAYS SO */
	app.dirty = false;

	const	answer = await call("project.save", args);

	if (!answer.ok)
		app.dirty = true;

	if ((answer.code === "lock_lost" || answer.code === "readonly") && SESSION.on)
	{
		session_became(false);
		await session_heartbeat();
		await session_read();
		return (await session_ask_save());
	}

	if (!answer.ok)
	{
		toast_answer(answer);
		return (false);
	}

	app.picture_now = false;

	/* WITH OTHERS HERE: WHICH CHANGES ARE IN IT, OURS AND THEIRS (sync_saved) */
	if (SESSION.on)
	{
		app.dirty = true;
		SESSION.me.saved = {at: Date.now(), v: vector};
		sync_saved(vector);
		session_heartbeat();
		session_tidy();
	}

	show_title();
	toast(t(727), "good");
	return (true);
}

/* CHANGES NOT SAVED: SAVE, THROW AWAY, OR STAY. 1 = IT MAY CLOSE NOW */
async function
	project_close_asked()
{
	if (!app.doc || app.readonly)
		return (true);

	log_draft_commit();
	await vault_keep();
	sync_flush();

	/* CTRL + S JUST BEFORE THE X: IT IS SAVED WHEN THAT IS OVER, OR IT IS NOT */
	if (SAVING.now)
	{
		wait_show(t(1684, app.doc.name), project_folder());
		await SAVING.now;
		wait_hide();
	}

	/* OTHERS ARE HERE: THEY HAVE OUR CHANGES. THE ONE WHO SAVES SAVES BEFORE IT GOES */
	if (SESSION.on && Object.keys(SESSION.peers).length && !SESSION.failed)
	{
		if (SYNC.unsent)
			await sync_push();

		if (!SYNC.unsent && (!SESSION.holder || !app.dirty || await project_save_shown()))
			return (true);
	}

	if (!app.dirty)
		return (true);

	/* THE SHARE IS AWAY AND THE OTHERS DO NOT HAVE OUR LAST CHANGES */
	if (app.guest && SESSION.failed)
	{
		SESSION.thrown = await ask(t(728), t(1433), [{text: t(901), value: false}, {text: t(730), value: true, kind: "danger"}]) === true;
		return (SESSION.thrown);
	}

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
		return (await project_save_shown());

	SESSION.thrown = choice === "drop";
	return (SESSION.thrown);
}

async function
	project_close()
{
	modal_open.waiting = null;
	vault_forget();
	search_clear();

	/* THE PROJECT'S SETTINGS GO WITH IT (THE APP'S TOO: THE START COMES BACK) */
	settings_close(true);
	wait_show(t(1685, app.doc.name), SESSION.on ? t(1686) : project_folder());
	await project_leave();
	wait_hide();
	app.doc = null;
	app.path = null;
	app.untitled = false;
	app.viewer = null;
	app.dirty = false;
	app.undo = [];
	Object.keys(FILE_THUMBS).forEach(function(id) { delete FILE_THUMBS[id]; });
	app.redo = [];
	AGENT_EYE.way = [];
	AGENT_EYE.now = null;
	AGENT_EYE.at = null;
	agent_follow(false);
	agent_here_draw();
	ed.selection = [];
	ed.link = null;
	pe_close(true);

	if (modal_is_open())
		modal_close();

	delete html.dataset.viewer;
	render_all();
	show_title();
}

/*
** WIN + L, OR WINDOWS LOCKED ITSELF: THE PROJECT LOCKS TOO. UNLESS THE USER WANTS AN AI
** TO GO ON IN IT MEANWHILE (SETTINGS > AI): THEN ONLY THE VAULT LOCKS.
*/
function
	windows_locked()
{
	if (app.page.agent === true && app.page.agent_awake === true)
		return (vault_lock());

	return (project_lock());
}

/* LOCKS: SAVES WHAT CAN BE SAVED, CLOSES, AND ASKS FOR THE PASSWORD AGAIN */
async function
	project_lock()
{
	/* THE VAULT FIRST, ALSO IN A PROJECT THAT STAYS OPEN: WHAT WAS BEING TYPED IS KEPT IN IT */
	await vault_lock();

	/* ONE WITHOUT A PLACE CANNOT BE SAVED WITHOUT ASKING, AND IS NOT PROTECTED: IT STAYS */
	if (!app.doc || app.untitled)
		return ;

	const	path = app.path;

	if (app.dirty && !app.readonly)
		await project_save_shown();

	if (modal_is_open())
		modal_close();

	const	locked = app.protected;

	await project_close();

	/* NOT PROTECTED: NOTHING TO UNLOCK, ONLY THE START SCREEN */
	app.locked_path = locked ? path : null;
	start_show();
}

/*
** THE "LOG OUT" BUTTON: THE PROJECT CLOSES (CHANGES ARE ASKED ABOUT) AND THE
** START COMES BACK. UNLIKE A LOCK, A USB KEY STILL PLUGGED IN DOES NOT OPEN IT.
*/
async function
	project_logout()
{
	if (!app.doc || !(await project_close_asked()))
		return ;

	if (modal_is_open())
		modal_close();

	await project_close();
	app.locked_path = null;
	start_show();
}

/*
** THE WINDOW GOES, OR STARTS AGAIN (command). ONE AT A TIME: A SECOND CLICK ON THE
** X WHILE THE FIRST ONE IS STILL AT WORK CHANGES NOTHING. ON A SLOW SHARE THIS
** TAKES SECONDS, SO IT IS SHOWN (wait_show).
*/
const	LEAVING = {on: false};

async function
	window_leave(command)
{
	if (LEAVING.on || SCENE.wait)
		return ;

	LEAVING.on = true;

	if (!(await project_close_asked()))
	{
		LEAVING.on = false;
		wait_hide();
		return ;
	}

	if (app.doc)
	{
		/* EVERYTHING IS SAVED OR THROWN AWAY BY NOW: NOTHING IS LOST WITHOUT THE REST */
		wait_show(t(1685, app.doc.name), SESSION.on ? t(1686) : project_folder(), {text: t(1688), action: function() { send(command); }});
		await project_leave();
	}

	await scene_out();
	send(command);
}

/* THE WINDOW'S CLOSE BUTTON, ALT+F4 OR THE TASKBAR */
function
	window_close()
{
	return (window_leave("win:close"));
}

/* THE FOLDER THE PROJECT IS IN */
function
	project_folder()
{
	const	path = app.path || "";

	return (app.untitled ? "" : path.slice(0, Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"), 0)));
}

/* OUR FILES IN THE SESSION'S FOLDER GO AND THE PROJECT IS CLOSED, BOTH AT ONCE */
function
	project_leave()
{
	return (session_stop(function() { return (call("project.close", {})); }));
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

	/* ONE OBJECT ALONE IS OPEN: ANOTHER PICTURE DROPPED NEXT TO ITS CARDS IS OPENED INSTEAD */
	if (app.viewer && !(app.drop_card && Date.now() - app.drop_card.time < 3000))
	{
		if (/\.png$/i.test(paths[0]) && await project_close_asked())
		{
			await project_close();
			project_open_path(paths[0]);
		}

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

	/* THE PANEL OF AN OPERATING SYSTEM TAKES ITS ICON ITSELF (os_make) */
	if (card && card.kind === "os")
		return ;

	if (card && card.kind !== "drawer" && object_of(card.object))
	{
		for (const path of paths)
		{
			const	picture = /\.(jpe?g|png|webp|bmp|gif)$/i.exec(path);

			if (card.kind === "log" && picture)
				await log_photo_drop(object_of(card.object), path);
			else if (card.kind === "photos" && picture)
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
			await drawer_add_file(path, card && card.kind === "drawer" ? card.object : "");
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
	sync_flush();

	return (Object.assign(
		{
			doc: doc_text(),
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

/* THE RECOVERY CODE, SHOWN ONCE. text: WHAT IT OPENS (THE PROJECT, WHEN NOT GIVEN) */
function
	recovery_show(code, text)
{
	return (new Promise(
		function(resolve)
		{
			const	body = el("div", "stack");

			body.appendChild(el("p", "muted", text || t(1023)));
			body.appendChild(el("div", "recovery_code", code)).setAttribute("data-private", "");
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
	if (session_in_use())
		return ;

	/* IT NEEDS A PLACE FIRST */
	if (app.untitled && !(await project_save()))
		return ;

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
	await session_rekeyed();
	await recovery_show(answer.data.recovery);
	toast(t(1048, app.doc.name), "good");
	settings_draw();
}

async function
	protect_off()
{
	if (session_in_use())
		return ;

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
	await session_rekeyed();
	toast(t(1033), "good");
	settings_draw();
}

async function
	password_change()
{
	if (session_in_use())
		return ;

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
	if (session_in_use())
		return ;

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
	if (session_in_use())
		return ;

	const	answer = await auth_call("project.key_add", {id: key.id});

	if (!answer.ok)
	{
		/* THE KEY IS MADE BUT THE PROOF WAS NOT GIVEN: "ADD THIS KEY" WAITS IN THE LIST */
		if (answer.code === "cancel" || answer.code === "auth")
			toast(t(1446, key.label), "error");
		else
			toast_answer(answer);

		settings_draw();
		return ;
	}

	toast(t(1035, key.label), "good");
	settings_draw();
}

async function
	key_remove(slot)
{
	if (session_in_use())
		return ;

	const	go = await ask(t(1014), t(1036, slot.label), [{text: t(901), value: false}, {text: t(1014), value: true, kind: "danger"}]);

	if (!go)
		return ;

	const	answer = await auth_call("project.key_remove", {id: slot.id});

	if (!answer.ok)
		toast_answer(answer);

	settings_draw();
}

/*
** MAKES A USB STICK A KEY: PICK THE STICK AND SAY WHOSE IT IS. WHAT IS ON IT
** STAYS (ONE HIDDEN FILE IS ADDED), OR IT IS ERASED AND SPLIT: ONLY THEN
** "ERASE" IS TYPED AND WINDOWS ASKS (UAC). THE EXE CHECKS IT IS THE SAME STICK.
** done: THE VAULT WANTED IT, SO IT GOES ON THERE AND THE PROJECT'S KEYS STAY.
*/
async function
	usb_make(done)
{
	const	answer = await call("usb.list", {});
	const	body = el("div", "stack");
	const	list = el("div", "stick_list");
	const	label = el("input", "input");
	const	confirm = el("input", "input");
	const	error = el("div", "form_error");
	const	word = t(1057);
	const	ways = el("div", "stick_list");
	const	sure = el("div", "stack");
	var		picked = null;
	var		erase = false;
	var		go = null;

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

	/* WHAT HAPPENS TO THE STICK */
	[[false, 1437, 1438], [true, 1439, 1440]].forEach(
		function(way)
		{
			const	row = button("stick_row" + (way[0] === erase ? " active" : ""), way[0] ? "trash" : "shield", null, null);
			const	text = el("div");

			text.appendChild(el("b", null, t(way[1])));
			text.appendChild(el("small", null, t(way[2])));
			row.appendChild(text);
			row.addEventListener(
				"click",
				function()
				{
					erase = way[0];
					ways.querySelectorAll(".stick_row").forEach(function(other) { DOM.CLASS.REMOVE(other, "active"); });
					DOM.CLASS.ADD(row, "active");
					sure.hidden = !erase;
					error.textContent = "";
					go.className = "button " + (erase ? "danger" : "primary");
					go.querySelector("span").textContent = t(erase ? 1045 : 1436);
				}
			);
			ways.appendChild(row);
		}
	);
	body.appendChild(ways);
	sure.hidden = true;
	sure.appendChild(el("label", "muted", t(1044, word)));
	sure.appendChild(confirm);
	body.appendChild(sure);
	body.appendChild(error);

	const	box = modal_open({
		title: t(1037),
		body: body,
		buttons: [
			{text: t(901), run: function() { modal_close(); }},
			{
				text: t(1436),
				kind: "primary",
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

					if (erase && confirm.value.trim().toUpperCase() !== word.toUpperCase())
					{
						error.textContent = t(1044, word);
						return ;
					}

					/* ALREADY A KEY: THIS PROJECT ONLY HAS TO KNOW IT */
					if (!erase && picked.key && typeof(done) === "function")
					{
						modal_close();
						done();
						return ;
					}

					if (!erase && picked.key)
					{
						if (!app.protected || app.guest || app.readonly)
						{
							error.textContent = t(1441);
							return ;
						}

						const	now = await call("project.keys", {});
						const	new_one = now.ok && now.data.plugged.find(function(key) { return (!key.known); });

						if (!new_one)
						{
							error.textContent = t(1445);
							return ;
						}

						modal_close();
						await key_add(new_one);
						return ;
					}

					error.textContent = erase ? t(1046) : "";
					go.disabled = true;

					const	made = await call("usb.prepare", {disk: picked.disk, name: picked.name, size: picked.size, label: label.value.trim(), mode: erase ? "erase" : "keep"});

					go.disabled = false;

					if (!made.ok)
					{
						error.textContent = made.error;
						return ;
					}

					modal_close();

					if (typeof(done) === "function")
					{
						done();
						return ;
					}

					/* MADE IN A PROTECTED PROJECT: IT OPENS THIS ONE AT ONCE (THE PROOF IS ASKED) */
					if (app.doc && app.protected && !app.guest && !app.readonly)
					{
						await key_add(made.data);
						return ;
					}

					toast(t(1047), "good");
					settings_draw();
				}
			}
		]
	});

	go = box.querySelector(".modal_foot .button:last-child");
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
