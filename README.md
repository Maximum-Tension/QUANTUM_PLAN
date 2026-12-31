# QUANTUM_PLAN
Quantum Plan - IT Planner

<p align="center">
 <img src="https://raw.githubusercontent.com/Maximum-Tension/QUANTUM_PLAN/main/IMG/CONTENT.png" alt="CONTENT" style="width: 100%;"/>
</p>

**QUANTUM_PLAN (Quantum Plan)** is the map of a company's IT: every PC, server, switch, printer, phone and machine, where it stands, what is inside it and how it is connected, in one file (encrypted once you protect it), in one small exe built on **webview-c**.

I had the network in a Visual Paradigm drawing, the IPs in my head and the reports in folders. When an access point died nobody knew which controller managed it, and a server lost its address because nothing said it had to be static. This puts all of it in one place I can search.

* **Everything is an object of a type.** A PC, a RAM stick, a person, a loom. A map only says where it stands, so one object can stand on several maps, or on none (in stock, or inside another one).
* **Types are files, not code.** Each type is one .svg: its picture, and in its metadata its fields, what can go inside it and what a double click does. A new monitor, a new machine: a new file.
* **Edits like Figma.** The wheel scrolls, `CTRL` + wheel zooms at the mouse, dragging snaps to the others with red guides, eight handles resize.
* **The project file is a PNG.** `NAME.qplan.png` shows the project's own icon in Explorer; the project is inside it.
* **Protected when you say so.** A password, your USB keys and a recovery code: **any one of them opens it**, and a USB key plugged in opens it without asking anything.
* **Everyone edits, one saves.** Keep it on the server's SMB share and work on it together, live ([how](#working-together)). A hidden `.lock` file next to it says who writes the file.
* **A vault for the secrets.** Passwords, outside IPs, Tailscale and licenses, encrypted on their own: opened with your USB key, a password, either or both ([how](#the-vault)).
* **SCOPE finds what is in a PC.** A second small exe looks at a PC (the case and what is inside it, monitors, keyboards and mice, USB sticks and disks, printers) and saves each one as an object file to drop on Quantum Plan.
* **Double click connects.** INWAY, Remote Desktop, the firewall's page or the shared folders, from the object itself.
* **One exe.** The page and the types are compiled in. It updates itself from the GitHub releases when it starts.

<details>
  <summary><strong>Table of Contents</strong></summary>

- [Build](#build)
- [Updates](#updates)
- [How To Use](#how-to-use)
  - [The Map](#the-map)
  - [Objects In Objects](#objects-in-objects)
  - [Hardware Total](#hardware-total)
  - [Service Log](#service-log)
  - [Cables And Ports](#cables-and-ports)
  - [Packs](#packs)
  - [Photos](#photos)
  - [Objects In And Out](#objects-in-and-out)
  - [One Object Alone](#one-object-alone)
  - [Search](#search)
  - [Drawer](#drawer)
  - [Locking](#locking)
  - [Protection](#protection)
  - [The Vault](#the-vault)
  - [The Icon](#the-icon)
  - [AI](#ai)
  - [Appearance](#appearance)
- [The Project File](#the-project-file)
- [Types](#types)
  - [Variants](#variants)
    - [A Variant From a Device](#a-variant-from-a-device)
  - [The Type Editor](#the-type-editor)
  - [Actions](#actions)
- [SCOPE](#scope)
- [What Comes Next](#what-comes-next)
- [Files](#files)
- [Licenses](#licenses)
- [Extras](#extras)

</details>

---

# Build

Everything it needs is in this folder. You need MinGW-w64 (64-bit) with `gcc` and `windres` on the PATH.

```sh
MAKE.bat
```

> **The result is `bin\QUANTUM_PLAN.exe`.**
>
> **Set `DEBUG=1` at the top of `MAKE.bat` for `F12` and right click > Inspect.**

For the 32-bit exe, set `MINGW32` at the top of `MAKE32.bat` to the `bin` folder of a 32-bit MinGW-w64 (i686), then run `MAKE32.bat`. The result is `bin32\QUANTUM_PLAN32.exe`.

It needs the Microsoft Edge WebView2 Runtime, which Windows 10 and 11 already have. There is no Internet Explorer window: it runs on the IT team's own PCs.

**SCOPE** builds the same way from its own folder: `SCOPE\MAKE.bat` gives `SCOPE\bin\QUANTUM_PLAN_SCOPE.exe`, `SCOPE\MAKE32.bat` the 32-bit `QUANTUM_PLAN_SCOPE32.exe`.

**Drop a project on `QUANTUM_PLAN.exe`** (or on its shortcut) and it opens. The same with **Open with** and from the command line: `QUANTUM_PLAN.exe "C:\IT\MAP.qplan.png"`. A project dropped on the start screen opens too. **One object file (`NAME.png`) opens the same ways, on its own**: see [One Object Alone](#one-object-alone).

`QUANTUM_PLAN.exe -debug` writes the web library's log to `QUANTUM_PLAN_LOG.txt` and turns on `F12`.

---

# Updates

The same updater as USRMNGR and INWAY: **only when it opens, before the window, never while you work.** It asks GitHub for the latest release and compares the SHA-256 GitHub gives for `QUANTUM_PLAN.exe` (`QUANTUM_PLAN32.exe` for the 32-bit one) with its own. A release with an older date is never installed, and an exe in `bin\` or `bin32\` next to the source never updates itself. `-noupdate` skips it once.

To make a release: set the date in `RESOURCES\VERSIONINFO.rc` **and** `UPDATER_VERSION` in `MODULES\UPDATER.H` (`20.26.12.22`), build both exes, and upload them to a GitHub release whose tag starts with the same date, named exactly `QUANTUM_PLAN.exe` and `QUANTUM_PLAN32.exe`.

> **A private repository answers nobody without a token,** so the updater finds nothing there and the app just opens. It works once the releases are public.

---

# How To Use

**Two kinds of settings, each in a window of its own**: the app's (**the gear at the top right**, or **`CTRL` + `,`**: language, updates, appearance, and **About**, with its atom (it leans towards the cursor, click it), the version, the license, the source and where to ask for help) and the open project's (**the gear in the dock**: its icon, its file, protection). Sections are on the left; the picked one's tab slides to it.

The start screen has a slow flow of amber light behind a glass card (**Settings > Appearance > Moving backgrounds** puts one still picture there instead, for a slow PC). Its recent projects each have an **X** (on hover, or right click) that takes one off the list; the file stays where it is. Search, save and lock wait, invisible, until a project is open, then fade in with the dock. **A picked project takes the top of the card**: its picture, its name and the folder it is in, while it opens and while it asks for the password. **Cancel** or `ESC` goes back to the list.

Start it, **New project**, and you are in the workspace. **The first save (`CTRL` + `S`) asks where it goes and under which name** (`NAME.qplan.png`). Until then it is among Windows' temporary files on this PC, so photos and files already work; closing it without saving deletes it. **A new project is not protected**: turn it on in **Project settings > Protection**. **Projects never go into this repository**: `.gitignore` refuses them.

## The Map

Drag a type from **Library** onto the map. Draw frames with `F`, lines with `L`, anything with the pencil (`P`: it follows your hand like a pen on a string, so a slow shaky move comes out smooth and a fast one is followed closely), and cables with `C`. The right panel shows what is selected: the object, its actions as round buttons (the first one is usually the INWAY command), its fields, what is inside it, its connections, notes, files, history and position. Under an object stands **its name** (else its hostname) and its IP; **clear its name and nothing stands there**, and its cables come in right under it. **Show on workspace**, under an object's name in **Details**, takes its name off the map (for the mouse next to every PC); select several and one box does it for all of them.

| Key                                   | What it does                                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------- |
| `V`                                   | Move: select, drag, resize                                                   |
| `H`, or hold `SPACE`                  | Hand: drag the view                                                          |
| `F`                                   | Draw a frame: everything inside it moves with it                             |
| `L`, `SHIFT`, `CTRL`                  | Line, it snaps; `SHIFT`: 8 directions, `CTRL`: free                          |
| `P`                                   | Pencil: draw or write anything                                               |
| `T`                                   | Write a text on the map                                                      |
| `C`                                   | Cable: click an object, click the map for every bend, click the other object |
| `SHIFT`, `CTRL` while drawing a cable | 8 directions; a right angle                                                  |
| `BACKSPACE` while drawing a cable     | Take back the last bend                                                      |
| Wheel, `SHIFT` + wheel                | Scroll up and down, left and right                                           |
| `CTRL` + wheel                        | Zoom at the mouse                                                            |
| **`SHIFT` + `1`**                     | Fit everything                                                               |
| `SHIFT` + `2`                         | Fit the selection                                                            |
| `CTRL` + `0`                          | Zoom to 100%                                                                 |
| `CTRL` + `+`, `CTRL` + `-`            | Twice as near, or half                                                       |
| `SHIFT` + click, drag a box           | Select more                                                                  |
| `ALT` + drag                          | Duplicate while dragging, a frame with all that is in it                     |
| `SHIFT` while dragging                | Only straight across or down                                                 |
| `CTRL` while dragging                 | No snapping                                                                  |
| Arrows, `SHIFT` + arrows              | Nudge by 1, by 10                                                            |
| `CTRL` + `D`                          | Duplicate                                                                    |
| `CTRL` + `C`, `CTRL` + `V`            | Copy, paste at the mouse                                                     |
| `CTRL` + `]`, `CTRL` + `[`            | Bring to front, send to back                                                 |
| `DEL`, `ALT` + `DEL`                  | Delete (a frame with all that is in it), only the frame                      |
| `ENTER`, double click                 | Open the object window                                                       |
| `F2`                                  | Rename, right on the map (it follows when you zoom or move)                  |
| `F11`                                 | The whole screen, and back (maximized stops at the taskbar)                  |
| `CTRL` + `Z`, `CTRL` + `SHIFT` + `Z`  | Undo, redo                                                                   |
| **`CTRL` + `S`**                      | Save                                                                         |
| `CTRL` + `K`                          | Search everything (the top bar)                                              |
| `ESC`                                 | Back to Move, then select nothing                                            |
| `CTRL` + `G`, `CTRL` + `SHIFT` + `G`  | Group lines and texts, or pack objects; undo it                              |
| `CTRL` + `SHIFT` + `L`                | Lock or unlock what is selected                                              |
| **`CTRL` + `L`**                      | Lock the vault at once, or open it                                           |
| `ENTER` on a frame                    | Edit its shape (`ENTER` or `ESC` when done)                                  |

**The view glides** as in Visual Universe: the wheel, zooming, fitting and going to a search result all slow down softly at the end, and turns of the wheel add up. **The whole map is one layer that the graphics card moves**, so nothing is drawn again on the way, however full the map is. With **Animations** off it jumps.

Resizing works as in Figma: drag a corner, or **anywhere on an edge** of what is selected. **A line has two ends instead**: drag one, and it snaps like the line tool (`SHIFT`: 8 directions, `CTRL`: free). **Drawing or resizing a frame snaps** its corner and edges to the other items' edges and middles (`CTRL`: free, `SHIFT` while drawing: a square).

**Frames turn, round and change shape.** Just outside a corner the cursor turns: drag to **rotate** it (`SHIFT`: 15 degree steps; it catches on the straight ones). **What is in it turns with it**: lines and frames turn, cable bends go along, and objects move around with it but stay upright (`ALT`: the frame alone). The small dot in from each corner sets the **corner radius**. **Double click its edge** (or `ENTER`, or right click > **Edit shape**) to edit its corners like a Figma vector: drag a corner (**it snaps** to the edges, middles and corners of the other items and to its own frame's corners, with the red guides; `SHIFT`: straight, `CTRL`: free), click the dot in the middle of a side for a new corner, or **drag a side** to move it with both its corners. **Drag a box around several corners to pick them** (`SHIFT` or `CTRL` + click: one more, or one less): they move together, with the arrow keys too, and `DEL` removes them. **Drop a corner on the one next to it and they become one** (a ring shows it; `CTRL` keeps both). The right panel has its rotation and radius too, and **Make it straight and square** undoes both. The cursors are Visual Universe's, engine and art, and they turn with the frame.

**The Layers list** is what is on the map. **Double click a name to change it there** (an object, a frame, a line, a group); double click its picture and it opens. **The arrow in front of a group or a frame folds it**, `ALT` + click folds or unfolds all of them. What you folded stays folded on your PC only. **`SHIFT` + click picks every row** from the last one you clicked to this one, `CTRL` + click adds or takes out one. **A frame that stands in another one is listed in it** (a floor, its rooms, the desks in them), and is always in front of it on the map. **Drag a row to change the order** (what is higher is in front on the map), into a group or out of it, into a frame or out of it (it moves there on the map too). A frame goes into a frame as well, with all that is in it, and so do several picked things together, unless one of them is bigger than the frame. **A copied frame has all of it too** (`ALT` + drag, `CTRL` + `D`, `CTRL` + `C` and `V`): its frames, texts and lines, new devices like the ones in it, and the cables between them. **A deleted frame takes all that is in it along**, locked or not; `ALT` + `DEL` (or right click) deletes only the frame. Drag one of several picked rows and all of them go. After the last row of a group, the mouse further left means after the group, not in it.

**Select several and change them together.** The right panel has the **colour** of the frames, texts and drawings among them, their **X, Y, W and H**, rotation and corner radius (frames), size (texts), thickness (drawings) and the **lock**. What is not the same for all of them says **Mixed**; what you type or pick is everyone's. Locked ones do not move.

**Lock** what you are done with (`CTRL` + `SHIFT` + `L`, right click, the lock in **Layers**, or the switch in the right panel): it can no longer be picked on the map, moved or deleted, and a drag over it selects around it. Layers can still pick it, and right clicking it on the map offers **Unlock**.

**Several object files dropped at once** stand side by side where they were dropped, in rows of up to six with room for their names, and stay selected.

**Pick the cable before you draw it**: while the cable tool (`C`) is on, the right panel shows every plug, and new cables get the one picked there. **You draw it yourself, click by click**: click an object, click the map for every bend (the wire keeps following the mouse), click the other object to finish. **The cable tool stays on** for the next cable (`ESC` or `V` stops it), and the panel shows the last cable to open it. **Right click stops it where it is**: the cable stays with a loose end; click that end later to go on. When an object moves, only the piece up to its nearest bend follows. Hover a cable and it lights up from end to end. **Select an object and its cables glow** in their own colours while the others step back, so you can follow them through a busy corner. There are no dots on the bends: hover one and it shows. Drag it to move it (every cable meeting there moves with it), click it with the cable tool to start another cable from it, double click a cable to add a bend, right click a bend to remove it. **Give it a name** (right click > **Name the cable**, or double click its name) and the name stands on the cable. **Cables on one side of an object stand side by side**: each comes in straight at its own place, with its plug seen, instead of all meeting in one point. A last piece that runs along that side slides over to its place (only on the map; the bend you drew stays where it is).

**Maps** on the left: one for the network, one per floor, one for the factories. A map's objects are the same objects everywhere: rename a PC on one map and it is renamed on all.

## Objects In Objects

Double click a PC: its window opens. **Inside it** holds what its type allows (a processor, RAM sticks, disks, monitors, programs, shared folders). Double click one of those and it opens in the same window; the path at the top goes back (`PC > RAM`). What was put in and when is on its **History**. **History** says what happened to it and when: hover a line to change its words and time, or to take it out.

**The operating system is picked, not typed.** The button in **Details** opens a list, each with its own logo: Windows, Windows Server, Linux (Ubuntu, Debian, Pardus, Fedora ...), macOS, DOS, Android, iOS, BSD, or **Empty**. It goes on by itself with the version, the edition (Home, Pro ...), the service pack of the older ones, and 64 or 32-bit; each part can be changed under the button later. **Windows 10 and 11 have Auto update**: on, and there is no version to keep up by hand; off, and you write it (`26H2`). It stands with its sign at the top of the right panel too.

**Not in the list? Custom ... makes your own**: its icon (one of the logos and signs there, or your own `.svg` or `.png`), its name, its versions and editions, if it has 64 and 32-bit, if it updates itself, and how long a hostname may be on it. It is in the list from then on, and kept in the project. **Edit** changes it: a new name goes to every PC that has it. SCOPE has the same list and the same window, and what you make there comes along with the PC.

**A hostname takes only what a hostname may have**: letters A-Z, digits and `-`. `Ç` becomes `C`, a space does not get in, and it stops at the limit of its system: **15 characters on Windows** (the old NetBIOS name), 63 on the others. One that is wrong already is not touched, a line under it says what is wrong.

**Hardware first, software under it**: the parts (processor, RAM, disks ...) and the programs (with their own icons, from SCOPE) stand under their own headings. **Click one to pick it**, `CTRL` + click picks one more, `SHIFT` + click all between, and **`DEL` deletes the picked ones** (right click too). A click anywhere else lets them go, so `DEL` is the map's again.

**A rack cabinet is drawn as it stands there**: its height units with their numbers (**1 is at the bottom**), what is in them as high as it is, and what is free. Type how high the cabinet is, then:

* **Click a free place** to put something new there, or **Something in the project** for a device you already have. That one **stays on its map with its cables** and gets its place in the rack too.
* **Drag** a device up or down. The place it would go to is marked, red when it does not fit.
* **Right click** changes how many U it takes, or takes it out of the rack (it stays in the project). Its height is also in its fields.
* The small front of each one shows its **sockets** (the ones with a cable are lit), the **disk bays** of a server or a storage (lit: a disk is in it), and what stands on a **shelf**.

**A desktop PC is drawn open, from its side**: the mainboard with its processor, RAM sticks and cards, the drive bays at the front, the power supply. What SCOPE found stands where it usually is: an NVMe disk on the board, an SSD in a 2.5" bay, a graphics card in a PCIe slot, graphics that are part of the processor on the board itself. Then make it like the real one:

* **Click an empty place** to put something there. The same menu has **One more place like this** and **This PC does not have this place**: a small case with one bay and two RAM slots has exactly those.
* **Drag a part** to the slot it is really in. Onto another one, and they change places; red, and it does not go there.
* The power supply is **at the bottom or, in older cases, at the top** (right click it).

How many **RAM slots** the board has is a field of the mainboard; SCOPE fills it in from the BIOS. Then it says how many are free, before you buy a stick.

**A power supply** is a part of a PC or a server like its RAM: watts, efficiency (80 PLUS ...), size, brand, model and warranty. SCOPE can not find it: a normal PC does not tell Windows which one it has.

**Icons are kept once**: a program's icon is stored one time in the project, and every PC that has the program points to it; an icon nothing points to any more is dropped when the project is saved.

## Hardware Total

**The RAM, disks, processors and graphics cards inside a device are added up**: `16 GB (2 × 8 GB)`, `2.47 TB`, `6 cores, 12 threads`. The card is in a device's window and in the right panel. With nothing selected the right panel adds up **the whole map**, and **Objects** adds up **the list as it is found now**: search for `type:servers` and it says how much RAM the servers have. Capacities are read as you write them (`8 GB`, `8GB`, `2x16GB`, `1.5 TB`); a part without one is counted and said.

## Service Log

A computer, a server, a network device, a machine or a printer has a **Service log** in its window: **what was done to it, by date**. **New entry** has a date, a title, and one area where **text and photos stand together**: write, paste a picture with `CTRL` + `V` between two lines, write on. A photo dropped on the card goes into the entry too. Closing the window or saving the project keeps what you were writing; only **Cancel** drops it.

**Maintenance** is work that comes back: **dust cleaning** (every 6 months), **thermal paste** (every 24), or one of your own. It shows when it was done last and **when it is due again**, red when it is late. **Done today** writes it into the log and counts from there. What is due is under **Ending soon** with the warranties, and `expires:60` finds it.

## Cables And Ports

A cable is **what it really is**: HDMI, VGA, DisplayPort, DVI, USB-A, USB-B, USB-C, micro and mini USB, Lightning, RJ45, RJ11, fiber, SFP, a Schuko plug, IEC C13 / C5 / C7, a DC barrel, a 3.5 mm jack, XLR, serial (RS-232), RS-485 (screw terminal), SATA, and with no plug Wi-Fi, Bluetooth, VPN and a wireless USB receiver. **Each family has its colour** (network blue, video purple, USB teal, power red, audio green), and **each end shows its plug from the front**, as if it pointed at you, so you see at a glance which cable it is. A cable is **small, medium or large** (its plugs and its line): pick it in the cable tool's panel for the next cables, or on a selected cable.

**Every type has its ports**: a desktop PC has an RJ45, HDMI, DisplayPort and VGA out, six USB-A, a USB-C, two audio jacks and its power input; a monitor has HDMI, DisplayPort and VGA in. When a cable ends on an object **it plugs into a free port that fits**. Select a cable to change each end's plug and which port it is in. An object's **Ports** card shows every port, which way it goes and what is plugged into it (click it to open that cable). **Add a port** gives one object more (a PC with an extra graphics card), and the bin on a port's row takes it away from that object only (a monitor with only VGA); its type keeps it, a cable in it is unplugged, and **Bring back** returns what you took away. A cable has **two tips**: select it and its **From** and **To** each show their object, **their plug** and their port, so a printer cable reads USB-A at the PC and USB-B at the printer. Change either tip there (HDMI to DVI); the other keeps its own. **An end changes by itself when it has to**: a cable meeting an object with no free port for its plug, but a free one of the same family, takes that plug there, as a real cable does. Draw a USB-A cable to a printer and its printer end is USB-B; a Schuko plug to a PC ends in C13; RJ45 to a phone with only its RJ11 line free ends in RJ11. An end you picked by hand stays as it is. A wireless receiver is a USB stick: it goes into a USB-A port.

**Make your own cable** when one is missing (RJ12, M12, Profibus ...): in the cable tool's panel, **Your cables > New cable**. Give it a name, **its colour** and **its line** (solid, dashed or dotted), and **its plug**: start from any built-in plug, or **import an .svg** of its face (with a body behind it if you like). The preview shows the cable with its plug on both ends while you change it. Untick **It has a plug** for a link without a plug (like Wi-Fi). It is in every list at once: the cable tool, a selected cable, and the ports of the type editor and of **Add a port**, so a type can have a port of it and the cable plugs in. The pencil on it (or a right click) changes it or takes it away; its cables then become Ethernet, and `CTRL` + `Z` brings it back. Your cables travel inside the project file.

**Every kind of cable can have photos**: select a cable and its **How ... looks** card shows how that kind of cable really looks (an RJ45, a Profibus plug). Add one there or in **New cable**.

New types for the desks: **floor box** (data and power), **wall socket**, **power strip** (and its variant, a **3-way extension cord**), **USB hub** and **drawing tablet**. **Splitters** make several out of one: a **3-way plug**, with the variants **HDMI**, **VGA**, **network (RJ45)**, **phone (RJ11)** and **audio (3.5 mm)** splitter; each has its one input and its outputs as real ports. For phones: a **desk phone** has an RJ11 line socket (and RJ45 for an IP phone), a **phone exchange (PBX)** has 4 outside lines and 16 extensions on RJ11, and a **phone socket** is the RJ11 jack on the wall. A **converter** shows its two ports on its ends: **USB to RS-232**, with the variants **USB to RS-485**, **RJ45 to RJ11** and **HDMI to VGA**. A **USB stick (flash drive)** plugs into a USB-A port, with its capacity and label; its variants are a **USB Wi-Fi adapter** (its MAC and Wi-Fi standard) and a **license key (dongle)** with the software it unlocks (CODESYS, TIA Portal ...), its license number, who it is licensed to, **when it ends** (warned about like a warranty) and the PC it is used on. An **external disk**, a **DVD drive**, a **card reader (SD)** and a **floppy drive** plug into USB too; the last three can also be **inside a PC, a laptop or a server**. A keyboard, a mouse, a keyboard and mouse set or a drawing tablet says **how it connects** (USB, wireless, Bluetooth, PS/2) and **which battery it takes** (AA, AAA, AAAA, CR2032, built-in), how many, and when they were changed.

## Packs

**Lines snap** like in Figma: an end jumps onto the end of another line or stroke, or onto the corners, edge middles and centres of frames and objects (a small ring shows it), else it lines up on the same X or Y. Hold `SHIFT` for 8 directions (it still snaps along that direction), `CTRL` to draw freely. Select a few lines, strokes, texts or frames and press **`CTRL` + `G`**: they become **one group** that is picked and moved as one. Double click one line inside it to pick it alone. In **Layers** the group is one row with its items under it: the row picks the whole group, an item's row picks only that item, and **`CTRL` + `SHIFT` + `G`** takes the group apart.

For things packed together: select a few objects on the map (a case, its monitor, its keyboard) and press **`CTRL` + `G`** (or right click > **Pack together**). They go into one **pack** where they stood; its picture is small copies of what is in it, and their connections now end at the pack.

**Double click the pack**: a small box beside it lists what is inside. Double click one there: a PC goes one step deeper (its RAM, processor ...), anything else does what its own double click does. **`CTRL` + `SHIFT` + `G`** puts them back on the map where they were.

## Photos

Every object has **Photos**: pictures of the device itself. **A photo is made smaller before it goes in** (1600 px on its longest side, JPEG), so a 6 MB phone photo is a few hundred KB in the project. **Drop photos on its Photos card** (it lights up), or anywhere with the object selected, and they become its photos; files dropped on its **Files** card are its files. **Static and own photos.** On a device linked to a variant, the variant's photos are **static** (an amber dot: every one of the model shows them); new ones are **its own**, next to them. **Click a photo to pick it** (`CTRL`: one more, `SHIFT`: all between), and the buttons under them work on the picked ones:

| What                   | It does                                                                    |
| ---------------------- | -------------------------------------------------------------------------- |
| **Make static**        | Its own picked photos go to the variant: every one of the model shows them |
| **Remove from static** | The variant lets go of them; only this device keeps them                   |
| `DEL`                  | Its own picked photos go; a static one is only **hidden on this device**   |
| `CTRL` + `DEL`         | A static one leaves the variant too (every device of the model)            |
| **Bring back**         | Static photos hidden on this device come back                              |

**Double click a photo to edit it**: write on it (**Text**, `T`), draw (**Pen**, `P`), point at a damage (**Arrow**, `A`), or put another picture over it (**Picture**, `I`: drag its corner to size it). Pick the colour and the size at the top; `V` moves a layer, a double click changes a text, `DEL` removes the picked layer, `CTRL` + `Z` / `CTRL` + `Y` undo and redo. The wheel zooms around the mouse, dragging the empty photo (or holding `SPACE`) moves the view, **Fit** shows it all. **Save photo** makes a new picture for **this device only**: a static photo stays as it is on the variant, this device shows its edit. The original and the layers are kept, so it opens again as it was left.

**`CTRL` + `V` pastes a picture** from the clipboard (a screenshot, a copied image) as a photo of the selected object, or of the one whose window is open. **`CTRL` + `C` on the map wins over an older picture**: it also takes the place of what was on Windows' clipboard, so the next `CTRL` + `V` pastes the copied objects; copy a new picture and it is a photo again.

## Working Together

**Open the same project from a shared folder on more PCs at once and work on it together.** The second one to open it joins the first, with nothing to ask or set up. There is no server: the PCs meet in a hidden folder next to the project, `.NAME.qplan.png.session`, so it works anywhere the share works, other subnets and a VPN too. The last one to leave takes that folder along.

* **Live cursors.** Every one's cursor moves on the map with **its PC's name** beside it, in its own colour, and what it has selected is outlined in that colour.
* **Shared edits.** A change shows on every PC in about a second, a drag while it is still moving. Two people can edit the same device: each field is on its own, and when both change the same field the last one wins, the same way on every PC. `CTRL` + `Z` takes back only your own steps.
* **See what they see.** Click a PC's name in the title bar and its whole window is in yours: the map where they are, their open panels, windows and menus, what they are typing and where their mouse is. `ESC` brings you back, at the place they were looking at. They are told when someone looks, and the one looking has an eye on its name. Passwords, recovery codes and what is in an open vault are never sent.
* **One saves for all.** The one who opened it first has the lock and writes the file. `CTRL` + `S` works on every PC: it asks that one to save. When it leaves, it saves first and the next one takes over by itself.
* **A slow share is seen, not guessed.** While a save, closing or logging out waits for the folder, the app's icon stands in the middle with what it is doing and for how long. A share that does not answer at all gets a **Close anyway** button: everything is saved or thrown away by then. `CTRL` + `S` turns a ring around the save button.
* **The connection is lost.** A bar says so and work goes on. When the share is back, both sides' changes are put together.
* **Nothing is lost.** Changes nobody saved yet wait in the hidden folder, even after a crash, and come back when the project is opened again.

In a **protected** project everything in that folder is encrypted with the project's key. Its protection can only change while nobody else is in it.

> **Everyone needs the same version of Quantum Plan.** Next to an older one, a project opens read-only as before.

> **Next:** a direct fast connection between the PCs when the firewall lets it, and passwords that can only view.

## Objects In And Out

**Export as** is at the top of an object's window, in the right click menu of the objects selected on the map, and in **Objects** (there it takes the whole list, as it is found now):

| Kind                      | What it is                                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Quantum Plan object, .png | To bring it into another project, or to open on its own (below)                                                          |
| Excel, .xlsx              | A sheet each for the summary, devices, hardware, programs, people, maintenance, service log and cables, ready to filter  |
| PDF, .pdf                 | A page (or more) for each device: details, photos, hardware and its total, programs, cables, notes, service log, history |
| Word, .docx               | The same, to edit                                                                                                        |
| Text, .txt                | The same, plain (photos by their names)                                                                                  |

**Office is not needed to make them.** They are not encrypted, so **secret fields are never in them**. **PDF and Word have the photos**, those in the service log between its text. **Programs are in a blue table with their icons**, hardware in an amber one. More than one device: a **Summary** comes first, with the RAM and disks of all of them; in Excel each device's RAM and disks are numbers (GB), so they can be added up and sorted.

A **Quantum Plan object** is `NAME.png`, a picture of its icon with the object inside it, **with everything in it** (a PC with its RAM), its files (a printer's driver) and its photos. More than one go into a folder you pick.

**Drop such a file on the window** (or **Objects > Import objects**) and it comes into the project with new ids; its files come in too. SCOPE writes the same files.

## One Object Alone

**An object file opens without a project**: drop `NAME.png` on the start screen or on `QUANTUM_PLAN.exe`, or pick it with **Open a project**. Its window becomes the whole app, and everything in it works: fields, parts, ports, photos, the service log, **Export as**, and `CTRL` + `Z` / `CTRL` + `Y`. `CTRL` + `S` writes it back into the same file. The way out is the **log out** button at the top. (Dropped on an open project, the same file comes into that project.)

## Search

**Type in the search bar at the top** (`CTRL` + `K`): the list opens under it, and **what it finds lights up on the map while the rest dims**. `unifi router` lights only the UniFi routers. A pack lights up when something inside it is found. `ESC` clears it, and so does the **X** at the right of every search box. **Objects** lists everything in the project too.

| Search         | Finds                                                       |
| -------------- | ----------------------------------------------------------- |
| `atlas srv01`  | Every word somewhere: name, type, any field, notes          |
| `type:printer` | A type, by its id, its name or its category                 |
| `has:mikro`    | Objects with something inside them called Mikro             |
| `ip:10.40.0`   | One field: any field's key, then what it holds              |
| `expires:60`   | A warranty, license or maintenance due in 60 days, or late  |
| `in:office`    | Standing on a map whose name has "office"                   |
| `nomap:`       | On no map and inside nothing: in stock                      |

**Export as** > **CSV** writes the list as it is found now, for other programs.

## Drawer

Reports, manuals and notes, each one linked to the objects it is about. A file dropped on the window goes into the project, encrypted. Dropped while a PC is selected, it goes to that PC (a driver to its printer, a picture to its desk).

**Drag one onto another and they are a group**: a report in two languages, its older versions. The group is one card with a line for each; its name is what their titles have in common, and you can type another one right there (double click it later). Drag a line out to take it out, drag more in, drop files from Explorer on it, or press its `+`. When one of a group is open, the others are one click away.

**Open one and you see what is in it**, no other program needed:

| File                        | How it is shown                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------- |
| Pictures, GIFs              | As they are; a click shows them at their own size. Their card has a small picture too |
| Videos, sound               | With a player (`.mp4`, `.webm`, `.mov`, `.mp3`, `.wav` ... what Edge can play)        |
| `.pdf`                      | In the reader WebView2 has inside: search, zoom, print                                |
| `.docx`                     | **As pages, like Word prints them**: styles, lists, tables, pictures, header, footer  |
| `.xlsx`                     | Its sheets as tables                                                                  |
| `.pptx`, `.txt`, `.csv` ... | Their words                                                                           |

Nothing is written on the disk for that: the file is decrypted into memory and forgotten when the window closes. **No Word is needed on the PC**; a line can stand on another page than in Word. `CTRL` + wheel zooms. **The files of a device** (a manual, a driver's `.pdf`) open the same way with a click.

**Give it its own date**: an incident report has the day it happened, not the day you put it in. The Drawer is in the order of those dates.

## Locking

The `.lock` file is hidden, so Explorer does not show it. It stays next to the project (not in `%TEMP%`) because the other PCs must see it.

**Log out**, at the top right, closes the project (it asks about changes not saved), forgets its key and goes back to the start: a USB key still plugged in does not open it again by itself.

**`WIN` + `L`** saves what can be saved, closes the project and forgets its key. Opening it again tries the USB keys plugged in first; only when none opens it does it ask for the password (or the recovery code). Closing the window with changes not saved asks first.

## Protection

**Project settings > Protection > Protect this project** asks for a password, encrypts every part of the file and shows a **recovery code once**: print it, keep it in the safe. The old backups were not encrypted, so they are deleted.

| Way in            | How                                                                      |
| ----------------- | ------------------------------------------------------------------------ |
| A USB key         | Plugged in: the project opens by itself, nothing is asked                |
| The password      | When no USB key is at hand                                               |
| The recovery code | `XXXXX-XXXXX-XXXXX-XXXXX-XXXXX`, when the password is forgotten too      |

Changing the password, a new recovery code, adding or removing a USB key: each one asks for proof first (the password, the recovery code, or a key of this project plugged in), so nobody at an unlocked PC can change them. **They are instant**: only the small `qpKy` chunk is written again, and the backups get it too.

### Making A USB Key

**Project settings > Protection > Make a USB key** lists the USB sticks (never a disk Windows is on) and asks whose key it is. **One stick can open every project** you add it to, and reading it needs no administrator. Made in a protected project, it is added to that project at once. In any other project press **Add this key** once, in the same place. If a stick does not open a project, the unlock screen says why. There are two ways:

* **Keep what is on it.** Nothing is erased and Windows asks nothing: one small hidden file, `QPKEY.BIN`, is added. Its secret only works together with **that stick's own serial numbers**, so the file copied to another stick or a disk opens nothing. Formatting the stick, or deleting the file, ends the key.
* **Erase and split.** The stick is erased (`ERASE` has to be typed, and Windows asks for permission) and DiskPart gives it one big normal exFAT partition again and a small `QPKEY` partition at the end, with no drive letter, so Explorer does not show it. Formatting the normal partition does not end the key.

Splitting without erasing is not possible on most sticks: Windows can shrink only NTFS, and sticks are exFAT or FAT32.

> **Whoever holds the stick holds the key**, both ways, as with a door key. Lost one? Remove it from the project's keys.
>
> **Erase and split** needs Windows 10 1703 or newer (sticks with more than one partition), and some cheap sticks refuse GPT.

A hidden partition is out of sight, not a safe: anyone with the stick and Disk Management can copy the key. Keep the sticks like keys.

## The Vault

**The lock in the dock.** **Green and shut: nobody can read what is in it**, not even someone who has the project open. **Red and open: you can.** It has its own encryption, so it is safe in a project that is not protected too.

**Set up the vault** asks what opens it. **The vault's settings** (the gear in it) change that later:

| Way                  | What it needs                                                   |
| -------------------- | --------------------------------------------------------------- |
| USB key only         | Your USB key plugged in. **Pulled out, the vault locks**        |
| Password             | A password, typed each time                                     |
| USB key or password  | Either one                                                      |
| USB key and password | Both together: one without the other opens nothing              |
| Directly             | Nothing, one click. Only the project's own password protects it |

A **recovery code** is shown once when it is made. **Without one, a lost USB key or a forgotten password means what is inside is gone.**

| Entry         | What it holds                                    |
| ------------- | ------------------------------------------------ |
| Password      | User name, password, web address                 |
| Static IP     | An **outside** IP: mask, gateway, DNS, provider  |
| Tailscale     | Its IP, machine name, tailnet, account, auth key |
| Remote access | Address or ID, user name, password               |
| Wi-Fi         | Network name, password                           |
| License       | The key, and until when it is valid              |
| Note          | Any text                                         |

**An entry can belong to a device.** Then it is in that device's panel and window too, and under it on the map. **The secret fields of the devices** (an admin login, a Wi-Fi password, a license key) are in the vault as well: shut, the field is a green lock, and a click on it opens the vault without leaving the map.

**A click on a value copies it.** It stays out of Windows' clipboard history and leaves the clipboard after 30 seconds. The dice next to a password box makes a strong one.

* **It locks by itself** when nobody uses the app for 10 minutes (1 to 60, or never), with **`WIN` + `L`**, when the project closes, and when the USB key that opened it is pulled out. An entry being written is kept first.
* **Someone who follows you never sees it.** In the place of the list there is a lock, a field is a row of dots, and the lines on the map are not there.
* **It stays out of every export**, object files, the search and the project's picture.
* **Hide the window from screen captures** (off at first) leaves the window out of screenshots, recordings and INWAY while the vault is open. **Leave it off when you work on that PC through INWAY**: you would not see the window either.
* **Everyone in the project opens it for himself.** Changes reach the others like any other, still encrypted.
* **`CTRL` + `Z` brings back a secret**, never an old way in, and never a deleted vault.

> **While it is open, whoever sits at the PC can read it.** `CTRL` + `L` before you stand up.

## The Icon

**Project settings > This project > Icon**: pick any picture and **crop it before it is used**: drag it under the square frame, zoom with the wheel or the slider (zoom out for room around a logo), turn it by 90 degrees, and pick what is behind it (nothing, white or dark). The previews show it as Explorer and the recent list will; **Use this icon** makes it 256 x 256. It is the file's picture in Explorer and on the start screen's recent projects (with a lock when the project is protected). **Anyone sees it without the password.**


## AI

I can say "add the new printer to Accounting and connect it to the switch", send a photo of its label from my phone, and it is on the map. **Settings > AI > Let an AI work here** opens the door; it is shut until you do.

It works with every AI app that speaks **MCP** (Model Context Protocol): Claude, Claude Code, Cursor, Codex ... **Tell the app once** how to start its helper, which is the same exe without a window. The settings page has this ready to copy:

```json
{
  "mcpServers": {
    "quantum_plan": {
      "command": "C:\\IT\\QUANTUM_PLAN.exe",
      "args": ["--mcp"]
    }
  }
}
```

| Tool           | What it does                                                               |
| -------------- | -------------------------------------------------------------------------- |
| `get_project`  | What is open: maps, how many of what, what is selected, what expires soon  |
| `list_types`   | Every type and cable; the fields and ports of one type                     |
| `find_objects` | Finds devices, people and programs by words, type, map or what they are in |
| `get_object`   | Everything about one: fields, ports, what is plugged in, service log       |
| `get_map`      | What stands on a map, with its places, frames and cables                   |
| `see_map`      | A picture of a map, so it can check its own work                           |
| `see_type`     | The icons of types side by side, to check one it drew                      |
| `read_drawer`  | The Drawer's list, a note, or the words of a document in it                |
| `edit_project` | Up to 500 changes in one step: add, move, connect, fill in, delete         |
| `add_files`    | Photos and documents of this PC into an object, a model or the Drawer      |
| `undo_edit`    | Takes its own last change back                                             |
| `show_objects` | Moves your view to something                                               |
| `save_project` | Saves                                                                      |
| `open_project` | Starts Quantum Plan, opens a project                                       |

* **You see it work.** Its name is at the top left with what it is doing, and it has a cursor of its own on the map: new things appear one after the other as it gets to them, cables draw themselves. **Click its name and your map goes where it goes**, until you move the map yourself (or `ESC`). A note in the corner says what it did, and the object's history says so too. **Each step is one `CTRL` + `Z`**. If one part of a step fails, nothing of it happens. Nothing is saved until somebody saves.
* **It adds to the Catalog.** Send it a photo of a printer and say "add this": it takes the brand and model off the photo, counts the sockets, **draws an icon in the style of the others** and makes it a variant of the printer. A device of that model that is already in the project is linked to it. The [Type Editor](#the-type-editor) opens what it made like any other type.
* **It reads the Drawer**: notes, `.docx`, `.xlsx`, `.pptx`, text files and pictures (not `.pdf`), and the files of an object. It can write notes too: "translate this one and put them in a group".
* **It never gets a password.** Not the secret fields, not [the vault](#the-vault), also not while the vault is open. It can not fill them in either. **A password written in a note is not hidden from it**: put it in the vault.
* **What you locked stays put**, and it can not add commands or programs to run. A picture it draws is shapes only: no script, no link.
* **Look only** lets it read and nothing else.
* **Only AI apps of your own Windows account, on this PC.** Nothing listens on the network.
* **From your phone:** Quantum Plan and the AI app stay open on the PC. **Stay open while Windows is locked** keeps the project open when the screen locks; without it the project is saved and closed, as always. The vault locks either way.

With more than one Quantum Plan open, it works in the one you looked at last.

> **Building it yourself:** an AI app keeps the exe it started open, and `gcc` can not write over an open exe. Give the AI app a copy outside `bin\`.

## Appearance

**Settings > General** has the language and updates; **Settings > Appearance** the theme (**Windows' own**, dark or light), **Glass** (the desktop blurred behind the window; off is a solid window), **Animations** (also how it starts: the core of the icon you clicked, on the desktop, in Start, on the taskbar or in Explorer, flies to the middle and the window unfolds out of it; closing folds it up again), the **Moving backgrounds** of the start screen and the locked vault (off: one still picture, and the graphics card rests), the **Drawn cursor** (the app's own cursor that turns with what it points at; off: Windows' cursors) the **Cursor swing** (its little swing as it moves; on the map Windows itself shows the turned picture, so moving the mouse there costs the graphics card next to nothing) and, on a PC with two, the **Graphics card** that draws the app: the one that saves power or the fast one, after a restart (Windows makes the glass's blur itself, on the card the screen is plugged into).
---

# The Project File

A real PNG. Explorer shows the project's icon as its picture; without one, the app's icon (or, when **Project settings > Map as the file's picture** is on, a small picture of the first map). **Anyone sees that picture without the password.**

The project is in PNG chunks of its own, which every picture viewer skips:

* **`qpHd`** the head: the magic, the version, whether it is protected, and the project's random id.
* **`qpKy`** only when protected: the project key, locked once for each way in (PBKDF2-SHA256, 600 000 rounds for a password or the recovery code, then AES-256-GCM).
* **`qpSc`** one per part: the data (the maps and every object, as JSON) and every file put in it. Not protected, a part is kept as it is. Protected, **each one is encrypted on its own with AES-256-GCM** with the project key, with its own nonce, and checked together with the head and its own id: a part copied into another project does not open.

**The vault is inside the data**, already encrypted: a random key of its own, locked once for each way in as in `qpKy` (a USB key together with a password is one of them), and every secret on its own with AES-256-GCM, checked together with the vault's id and its own. The key stays in the exe and never reaches the page.

Saving writes the data again and **copies the files as they are**, so a 500 MB driver is never encrypted twice. Turning protection on or off is the one time every part is written again. A file nobody uses any more is dropped at the next save. A file added goes in at once, where `IEND` was.

**Big drivers are fine, also on a share.** What goes through the network:

* **Opening** reads the data and the first bytes of each file, never the files themselves. A driver or a photo is read when somebody opens it.
* **Saving**, with more than 16 MB of files in the project, writes only the new data at the end of the file and then crosses the old data out (`qpNo`). A 236 MB driver stays where it is. **The old data counts until the new one is safely on the disk**, so a lost connection or a crash in the middle loses nothing but that save.
* **Now and then a save writes the whole file**: when 64 MB of old parts are in it (or a quarter of its files, if that is more), and when its picture changes. Until then, what was deleted is still in the file.

One file can be 512 MB at most.

Every save keeps the data of the one before in `.bak1`, up to `.bak10`: the map's last ten states, each one a project of its own with the same ways in. **They are in `%TEMP%\QUANTUM_PLAN\` on the PC that saved**, named after the project with a number from its folder (`test.qplan.png.76581222.bak1`), so two projects of the same name stay apart. Backups an older version left next to a project move there on the next save. To go back, copy one out and rename it to `.qplan.png`. Windows' disk cleanup can empty `%TEMP%`, so copy out the ones you want to keep.

---

# Types

The built-in ones are in `TYPES\`. **Catalog** in the dock shows them all by category, like Library. A type with variants is one card with them fanned up to its right: click it and the whole family opens in a row of its own (it closes again when you leave the Catalog). A search finds a variant by its type too ("monitor" finds "AOC 2280W"), and by its brand and model. **Export** writes one out, **Import .svg types** reads one back into the project (it travels inside the file).

**A plain picture works too** (a FontAwesome icon, anything from a drawing program): import it and pick what it is for, **the picture of a type that is there** (its fields stay) or **a new type** named after the file. Black icons take the theme's colour.

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
 <metadata id="qp_type"><![CDATA[
{
 "id": "switch",
 "name": {"en": "Switch", "tr": "Switch"},
 "category": "network",
 "placeable": true,
 "size": [64, 64],
 "dblclick": "window",
 "fields": [
  {"key": "ip", "label": {"en": "IP address", "tr": "IP adresi"}, "type": "ip"},
  {"key": "warranty_until", "label": {"en": "Warranty until", "tr": "Garanti bitişi"}, "type": "date", "expiry": true}
 ],
 "children": [],
 "actions": [
  {"id": "web", "label": {"en": "Open admin page", "tr": "Yönetim sayfasını aç"}, "run": "url", "url": "{web_url|https://{ip}}", "icon": "web"}
 ]
}
 ]]></metadata>
 <g fill="none" stroke="currentColor" stroke-width="2.5">...</g>
</svg>
```

* **Field types:** `text`, `ip`, `mac`, `number`, `date`, `select` (with `options`), `textarea`, `person`, `object` and `secret` (in [the vault](#the-vault)). A date with `"expiry": true` shows up under **Ending soon**.
* **`children`** are the type ids that can go inside it. **`placeable: false`** keeps a part (a RAM stick) off the maps.
* **Draw with `currentColor`**, so the picture follows the theme. `style="fill: var(--qp_accent, #F5B731)"` is the amber.
* **What goes into the page is cleaned first**: no scripts, no event attributes, no `<style>`, no links out of the file.
* **`ports`** are its plugs: `{"id": "hdmi", "connector": "hdmi", "dir": "out", "count": 2}`. `dir` is `in`, `out` or `both`; a `label` names it (`WAN`, `PoE`).
* **`variant_of`** makes it a variant of another type (an HP printer of `printer`).
* **A built-in type that gets a new field gives it to the models already in a project**, once, when the project is opened: `"step": 2` on the type, `"since": 2` on the new field. `"was": ["Size (inch)"]` on a field is its old name. Values are never changed, a name you gave yourself stays, and a field you took out does not come back.

## Variants

**Right click a type in Library** to see its variants: Printer has **HP printer**, **Brother printer** and **Label printer**. Drag one onto the map or double click it, the same as any type. A small number on a tile says how many variants it has, and a search finds them too (by their type's name as well).

### A Variant From a Device

I have twenty monitors of the same model. I don't want to put the same photos and manuals on each of them, so one of them becomes a variant and the others follow it.

**Right click a device on the map > Add as variant.** The type editor opens with everything from it already filled in: its brand and model as the name, its picture, its fields, its ports (the ones you took away on it stay away), its photos and its files. Change what you want and press **Save to project**.

**Or make one by hand**: **New variant** (the **+**) on a type in the **Catalog** or in Library's right click box. Its **Same model** card takes its brand and model, which fields are shared and their values, and **its photos and files** (drivers, manuals): drop pictures and files from Explorer on the editor, or paste a picture with `CTRL` + `V`. Devices of that brand and model, on the map already or later, link to it.

* **It links by itself.** That device, and every other one of the same kind with **the same brand and model** (any case, any spaces), is linked to the variant. One scanned in later with SCOPE, imported, or typed in by hand links too. A new one from Library already has the brand and model in it.
* **Linked ones share.** Their photos (with a small amber dot), files and ports come from the variant. A photo or file added on any of them goes to all of them, and a port taken away or added is taken away or added on all of them. **Shared fields** are the ones that describe the model (brand, model, size, year ...: what was filled in on it when it was made). They are amber on every linked device, and **changing one on any of them changes the variant and all of them**. Its own fields (serial number, IP, user, place, dates, notes) stay its own. **Same model** in the variant's editor says which fields are shared, and **fills in their values for the model** (size, year, a choice from its list): every linked device gets them when it is saved.
* **One click to unlink.** The device's head says **Linked**, with how many more there are, and has **Unlink** (or right click > **Unlink**). It keeps its own copy of the photos, files and ports, its cables stay plugged in, and it does not link itself to that variant again. **Link** brings it back.
* **Not computers.** PCs, laptops and servers are never linked: two of one model still have different parts. People and groups neither.

Exporting a linked device writes it on its own, with the photos, files and ports in it, so another project links it to its own variant of that model. Deleting the variant in the **Catalog** unlinks its devices first.

## The Type Editor

**Catalog > New type**, **Edit** on a type, or **New variant** in its right click box opens the type editor. On the left a small drawing board: **rectangle** (`R`), **ellipse** (`O`), **line** (`L`), **pen** (`P`, click the corners, click the first one to close it, `ENTER` to end), **pencil** (`B`) and **text** (`T`). It draws on a 64 x 64 grid (`ALT`: off the grid, `SHIFT`: a square, a circle, 8 directions). Drag a shape to move it and its corners to stretch it; it keeps clean numbers, not transforms. Pick its fill and line (**the theme's colour**, **the accent** or a colour), thickness, see-through and corners, and bring it forward or back. **Add SVG picture** puts a FontAwesome icon (any plain .svg) in the middle.

| Key                                      | What it does                     |
| ---------------------------------------- | -------------------------------- |
| `CTRL` + `Z`, `CTRL` + `Y`               | Undo, redo                       |
| `CTRL` + `D`                             | A copy of the shape              |
| Arrows, `SHIFT` + arrows                 | Nudge the shape                  |
| `DELETE`                                 | Remove the shape                 |
| `CTRL` + `S`                             | Save to the project              |
| `ESC`                                    | Let go of the shape, then close  |

On the right: its **names** (English, Turkish), **category**, **what it is a variant of**, its size on the map, its **fields** (name, kind, choices, an end date that is warned about) and its **ports**. **Save to project** keeps it in this project (over a built-in type of the same id); **Export** writes the .svg, so it can go into `TYPES\` and be built into the app for every project.

## Actions

`"{hostname|ip}"` is the hostname, or the IP when there is none. `"{web_url|https://{ip}}"` a whole text with a field in it. `"{parent.hostname}"` a field of the object it is inside. `"dblclick"` names the action a double click runs (`"window"` opens the object window). `"retired": true` takes a built-in type out of the Library, projects that already use it still show it.

| `run`     | What it starts                                           | Fields it uses    |
| --------- | -------------------------------------------------------- | ----------------- |
| `command` | A program with its arguments (`INWAY -c {hostname\|ip}`) | `program`, `args` |
| `rdp`     | Windows' Remote Desktop                                  | `target`          |
| `url`     | The default browser, http:// and https:// only           | `url`             |
| `folder`  | A shared folder in Explorer, \\\\PC\\share only          | `path`            |

Every object has an **Actions** card: its type's actions, and **its own**. **New action** makes one (a command such as `INWAY.exe` `-c OFIS-PC {hostname}`, a web page, a folder ...), and the star picks what a double click runs.

**A command runs a program, and a project can come from someone else**, so the first time a command runs, the whole line is shown and asked: **Only now**, or **Always** (kept on this PC). A program named without a folder is looked for next to Quantum Plan first (`INWAY` where INWAY is found), then where Windows looks.

An object in another factory gets **Reach through (INWAY)**: the Tailscale address of a PC there. Use it in its command, `INWAY -c {via} {hostname}`, for INWAY's own "through another PC". There is no separate INWAY action any more: an older project's INWAY actions become this same command when it opens.

---

# SCOPE

**`QUANTUM_PLAN_SCOPE.exe` goes to a PC on a stick.** It installs nothing and needs no administrator. **While it looks, a bar and a list of steps show what it is at** ("Programs: Figma, 57 / 160"). Then it lists what it found:

| What                       | How it is found                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| The PC (desktop or laptop) | Its maker, model, serial, IP, MAC, and Windows (`11 Pro 25H2`, does it update itself); laptops by their case type     |
| Inside it                  | Processor, every RAM stick, mainboard, disks (SSD, NVMe, HDD), graphics, network cards, shared folders, programs      |
| Drives inside it           | The DVD drive, the card reader (SD), the floppy drive                                                                 |
| Its ports, **used or not** | USB from Windows (what a person can reach), network cards, and VGA, HDMI, DisplayPort, serial and audio from the BIOS |
| Monitors                   | Maker, model, serial, resolution (1920 x 1080), year and cable, from the monitor itself (EDID); not a laptop's screen |
| Keyboards and mice         | By their USB vendor and product; **the two on one wireless receiver are one "keyboard and mouse" object**             |
| Plugged in on USB          | Sticks (by the name you gave them), external disks, DVD drives, card readers, floppy drives, each one its own object  |
| Printers                   | Only real machines, with their IP and driver: **not** Print to PDF, XPS, OneNote, fax or a Remote Desktop's printers  |

**The ports are counted, not only the ones in use**: double click the PC, they are under **Ports**. Each number says where it is from: Windows, the BIOS, or the graphics driver. **Check them before you save**: some BIOSes leave their list empty or wrong, and the driver knows which picture ports there are but not how many. Change a number and it is yours. In Quantum Plan the PC then has exactly those ports, instead of the usual ones of its type.

**A laptop is read more carefully**: its camera, Bluetooth and card reader sit on USB ports inside it that many boards call sockets, and the DisplayPort its driver knows goes out of the USB-C. Neither is counted. Empty USB ports without a USB 3 side are often no real sockets either: of those it takes only as many as a laptop usually has. **An older or cheap board** often does not say which USB ports of its chipset are really on the case: SCOPE then takes the usual number of a PC (or more, when more are in use) instead of everything the chipset could have. **A number still wrong?** Double click the PC and press **Copy what SCOPE saw**: it copies what Windows, the BIOS and the driver said (no serial numbers), to put in an issue.

**Programs come with their own icons** (the one Windows shows for them, 32 x 32); one without an icon has the program picture. Inside a PC its parts come first and its programs under their own heading.

Each line has a check box. All are checked but **the stick SCOPE runs from**. **Double click one** to change its fields (the operating system is picked from the same list as in Quantum Plan) and what is inside it (double click a part to open it), and **Add a file** puts a driver or a manual in it. **Save the checked ones** writes each one into a folder as `NAME.png`; drop them on Quantum Plan.

---

# What Comes Next

* **Force connect** with the INWAY code kept in the vault.
* **NAS**: the project on the NAS, as on the SMB share.
* **More types from photos of the real setups.**

---

# Files

| File                     | What it is                                                           |
| ------------------------ | -------------------------------------------------------------------- |
| `main.c`                 | The window, the bindings, Explorer drop, Win+L, the updater at start |
| `MODULES/COMMANDS.H`     | The list of commands the page can call                               |
| `MODULES/PROJECT.H`      | The project file: PNG chunks, protection, key slots, lock, backups   |
| `MODULES/VAULT.H`        | The vault: its key, the ways in, sealing and opening each secret     |
| `MODULES/USBKEY.H`       | USB keys: finding them, making one with DiskPart                     |
| `MODULES/CRYPTO.H`       | BCrypt: PBKDF2-SHA256 key, AES-256-GCM, random bytes                 |
| `MODULES/LAUNCH.H`       | Commands (INWAY too), Remote Desktop, web pages, shared folders      |
| `MODULES/CLIPBOARD.H`    | Copying a secret, kept out of clipboard history, cleared in 30 s     |
| `MODULES/DISK.H`         | Text, .csv, .svg, .xlsx and .docx out, a type file in                |
| `MODULES/ANSWER.H`       | The {ok, code, error, data} answers                                  |
| `MODULES/SETTINGS.H`     | Settings and the window's place, in the registry                     |
| `MODULES/AGENT.H`        | AI agents: the pipe to the window, and the helper that speaks MCP    |
| `MODULES/AGENT_TOOLS.H`  | What an AI is told, and the tools it has                             |
| `MODULES/WINDOW.H`       | Taskbar click, maximized to the taskbar, `F11`, unseen until ready   |
| `MODULES/GRAPHICS.H`     | Which graphics card draws the page, on a PC with two                 |
| `MODULES/SPLASH.H`       | The icon and its electrons, on the screen before the page is         |
| `MODULES/ORIGIN.H`       | Finds the icon that was clicked: our own, on the screen by the mouse |
| `MODULES/UPDATER.H`      | The auto updater's settings (`updater.c` next to it)                 |
| `SHARED/COMMON.H`        | JSON text, UTF-8, Windows error text (shared with SCOPE)             |
| `SHARED/OBJFILE.H`       | An object file: write and read (Quantum Plan and SCOPE)              |
| `SCOPE/main.c`           | SCOPE's window and its calls                                         |
| `SCOPE/MODULES/SCAN.H`   | What is in the PC: WMI, the registry, USB names                      |
| `SCOPE/MODULES/PORTS.H`  | How many ports the PC has: USB hubs, BIOS (SMBIOS), graphics driver  |
| `SCOPE/MODULES/DRIVES.H` | USB sticks and disks, DVD and floppy drives, card readers            |
| `SCOPE/MODULES/SYSTEM.H` | Which Windows it has: edition, version, service pack, auto update    |
| `SCOPE/MODULES/STEPS.H`  | What the scan is doing now, for the loading bar                      |
| `SCOPE/MODULES/WMI.H`    | Asking Windows (WMI) from C                                          |
| `SCOPE/MODULES/EXPORT.H` | SCOPE's object files                                                 |
| `SCOPE/frontend/`        | SCOPE's page (it uses Quantum Plan's style.css)                      |
| `TYPES/`                 | The built-in types, one .svg each                                    |
| `TYPES/systems.js`       | Operating systems and hostnames, for Quantum Plan and SCOPE          |
| `TYPES/systems_icons.js` | Their logos                                                          |
| `frontend/index.html`    | The page, with markers main.c fills                                  |
| `frontend/style.css`     | The look: dark glass and amber                                       |
| `frontend/lang.js`       | Every text, English and Turkish                                      |
| `frontend/app/`          | bridge, core, ui, editor, inspector, views, project, script          |
| `frontend/js/JS.js`      | My JS framework                                                      |
| `TOOLS/html2c.c`         | Turns the page's files into C strings, without their comments        |
| `TOOLS/pack.c`           | Puts every TYPES\\*.svg into one array, and the .js after it         |
| `RESOURCES/`             | Icon, manifest, version details                                      |
| `WEBVIEW/`               | webview-c, its Windows files                                         |
| `MAKE.bat`, `MAKE32.bat` | Build the 64-bit and the 32-bit exe                                  |

---

# Licenses

**QUANTUM_PLAN is MIT licensed** (see [`LICENSE`](LICENSE)). The parts it carries keep their own licenses:

| Part                  | Where                    | License                                                             |
| --------------------- | ------------------------ | ------------------------------------------------------------------- |
| webview-c             | `WEBVIEW/`               | MIT (`WEBVIEW/LICENSE`)                                             |
| WebView2 SDK headers  | `WEBVIEW/ms.webview2/`   | Microsoft, BSD style (`WEBVIEW/ms.webview2/LICENSE`)                |
| Simple Icons          | `TYPES/systems_icons.js` | CC0 1.0 ([site](https://simpleicons.org))                           |
| Material Design Icons | `TYPES/systems_icons.js` | Apache 2.0 ([license](https://www.apache.org/licenses/LICENSE-2.0)) |

**The logos of the operating systems are not mine**: each name and logo belongs to its owner, and is there only to say which system a PC has. None of them made or approved this program. The Windows ones are from Material Design Icons, the others from Simple Icons, unchanged. Some of those have terms of their own: Debian (CC BY-SA 3.0, Software in the Public Interest), Rocky Linux (CC BY-SA 4.0), Android (CC BY 3.0, Google) and Fedora ([its guidelines](https://fedoraproject.org/wiki/Legal:Trademark_guidelines)). Tux is by Larry Ewing and The GIMP.

**No Microsoft file is in the exe**: webview-c finds the PC's WebView2 and starts it by itself, without `WebView2Loader.dll`.

---

# Extras

`bin\`, `bin32\` and `FRONTEND.H` are not in the repository: `MAKE.bat` and `MAKE32.bat` make them.

If something is wrong, open an issue: **[Issues][__ISSUES__]**

© 2026 Teoman Deniz

[__ISSUES__]: https://github.com/Maximum-Tension/QUANTUM_PLAN/issues
