/******************************************************************************\
# JS - ui                                        #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/19 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/19 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/

/*
** THE SMALL PIECES EVERY PART USES: MAKING ELEMENTS, MESSAGES IN THE
** CORNER, THE RIGHT CLICK MENU, DIALOGS, EDITING A NAME IN PLACE.
*/

const	menu_box = DOM.GET.ID("menu");
const	modal_layer = DOM.GET.ID("modal_layer");
const	toast_box = DOM.GET.ID("toasts");

/* AN ELEMENT WITH A CLASS AND A TEXT */
function
	el(tag, class_name, text)
{
	const	node = DOM.CREATE.ELEMENT(tag);

	if (class_name)
		node.className = class_name;

	if (text !== null && typeof(text) !== "undefined")
		node.textContent = text;

	return (node);
}

/* AN ICON OF THE PAGE'S SPRITE, AS SVG TEXT */
function
	icon(name)
{
	return ("<svg class=\"icon\"><use href=\"#i_" + name + "\"/></svg>");
}

function
	button(class_name, icon_name, text, on_click)
{
	const	node = el("button", class_name);

	node.type = "button";
	node.innerHTML = (icon_name ? icon(icon_name) : "");

	if (text)
		node.appendChild(el("span", null, text));

	if (on_click)
		node.addEventListener("click", on_click);

	return (node);
}

/* ****************************** TOASTS ******************************** */

function
	toast(text, kind)
{
	const	node = el("div", "toast " + (kind || ""), text);

	toast_box.appendChild(node);
	setTimeout(
		function()
		{
			node.remove();
		},
		kind === "error" ? 6000 : 3200
	);
}

/* AN ANSWER OF main.c THAT FAILED, SAID IN THE CORNER */
function
	toast_answer(answer)
{
	toast((answer && answer.error) || t(900), "error");
}

/* ******************************* MENUS ******************************** */

/*
** ITEMS: {label, icon, keys, danger, run} OR "-" FOR A LINE. OPENS AT THE
** MOUSE, INSIDE THE WINDOW; ANY CLICK OUTSIDE OR ESC CLOSES IT.
*/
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

			const	node = button("menu_item" + (item.danger ? " danger" : ""), item.icon, item.label);

			if (item.keys)
				node.appendChild(el("kbd", null, item.keys));

			node.addEventListener(
				"click",
				function()
				{
					menu_close();
					item.run();
				}
			);
			menu_box.appendChild(node);
		}
	);
	menu_box.hidden = false;

	const	box = menu_box.getBoundingClientRect();

	menu_box.style.left = clamp(x, 8, window.innerWidth - box.width - 8) + "px";
	menu_box.style.top = clamp(y, 8, window.innerHeight - box.height - 8) + "px";
}

function
	menu_close()
{
	menu_box.hidden = true;
}

/* ****************************** DIALOGS ******************************* */

const	modal_stack = [];

/* A DIALOG: {title, body (node), buttons: [{text, kind, run}], big, on_close} */
function
	modal_open(options)
{
	const	box = el("div", "modal" + (options.big ? " big" : "") + (options.class_name ? " " + options.class_name : ""));
	const	head = el("div", "modal_head");
	const	body = el("div", "modal_body");

	if (options.head)
		head.appendChild(options.head);
	else
		head.appendChild(el("h3", null, options.title || ""));

	head.appendChild(button("icon_button small", "close", null, function() { modal_close(); }));
	box.appendChild(head);

	if (options.body)
		body.appendChild(options.body);

	box.appendChild(body);

	if (options.buttons && options.buttons.length)
	{
		const	foot = el("div", "modal_foot");

		options.buttons.forEach(
			function(spec)
			{
				const	node = button("button " + (spec.kind || ""), spec.icon, spec.text, spec.run);

				foot.appendChild(node);
			}
		);
		box.appendChild(foot);
	}

	modal_layer.innerHTML = "";
	modal_layer.appendChild(box);
	modal_layer.hidden = false;
	modal_stack.push(options);

	const	first = box.querySelector("input, textarea, select");

	if (first)
		setTimeout(function() { first.focus(); }, 20);

	return (box);
}

function
	modal_close()
{
	const	options = modal_stack.pop();

	modal_layer.hidden = true;
	modal_layer.innerHTML = "";

	if (options && options.on_close)
		options.on_close();
}

function
	modal_is_open()
{
	return (!modal_layer.hidden);
}

/* A QUESTION. RESOLVES WITH THE CHOSEN BUTTON'S VALUE, OR null */
function
	ask(title, text, choices)
{
	return (new Promise(
		function(resolve)
		{
			var		answered = false;

			modal_open({
				title: title,
				body: el("p", null, text),
				buttons: choices.map(
					function(choice)
					{
						return ({
							text: choice.text,
							kind: choice.kind,
							run: function()
							{
								answered = true;
								modal_close();
								resolve(choice.value);
							}
						});
					}
				),
				on_close: function()
				{
					if (!answered)
						resolve(null);
				}
			});
		}
	));
}

/* ONE LINE OF TEXT (OR A PASSWORD). RESOLVES WITH IT, OR null */
function
	ask_text(title, label, value, password)
{
	return (new Promise(
		function(resolve)
		{
			const	body = el("div", "stack");
			const	input = el("input", "input");
			var		answered = false;

			input.type = password ? "password" : "text";
			input.value = value || "";

			if (label)
				body.appendChild(el("label", "muted", label));

			body.appendChild(input);

			function
				done()
			{
				answered = true;
				modal_close();
				resolve(input.value);
			}

			input.addEventListener(
				"keydown",
				function(event)
				{
					if (event.key === "Enter")
						done();
				}
			);
			modal_open({
				title: title,
				body: body,
				buttons: [
					{text: t(901), run: function() { modal_close(); }},
					{text: t(902), kind: "primary", run: done}
				],
				on_close: function()
				{
					if (!answered)
						resolve(null);
				}
			});
			setTimeout(function() { input.select(); }, 30);
		}
	));
}

/* ************************** EDITING IN PLACE ************************** */

/*
** AN INPUT OVER A TEXT OF THE MAP (A ROOM'S NAME, A LABEL), AT ITS PLACE
** ON THE SCREEN. ENTER OR A CLICK AWAY KEEPS IT, ESC THROWS IT AWAY.
*/
function
	edit_in_place(rect, value, font_size, on_done)
{
	const	input = el("input", "input");
	var		finished = false;

	input.value = value;
	input.style.position = "fixed";
	input.style.left = rect.left + "px";
	input.style.top = rect.top + "px";
	input.style.width = Math.max(rect.width, 160) + "px";
	input.style.height = Math.max(rect.height, 30) + "px";
	input.style.fontSize = Math.max(font_size, 12) + "px";
	input.style.zIndex = 60;
	input.style.borderColor = "var(--blue)";
	input.style.background = "#1F2026";
	document.body.appendChild(input);
	input.focus();
	input.select();

	function
		finish(keep)
	{
		if (finished)
			return ;

		finished = true;
		input.remove();

		if (keep && input.value !== value)
			on_done(input.value);
	}

	input.addEventListener(
		"keydown",
		function(event)
		{
			event.stopPropagation();

			if (event.key === "Enter")
				finish(true);
			else if (event.key === "Escape")
				finish(false);
		}
	);
	input.addEventListener("blur", function() { finish(true); });
}
