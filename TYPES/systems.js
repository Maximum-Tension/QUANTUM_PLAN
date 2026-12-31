/******************************************************************************\
# JS - systems                                   #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/31 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/31 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/

/*
** OPERATING SYSTEMS AND HOSTNAMES: THE LIST, READING AND WRITING THEM, AND THEIR FIELDS IN THE PAGE.
** QUANTUM PLAN AND SCOPE HAVE THIS FILE BOTH (pack.c PUTS IT BEHIND THE TYPES), SO WHAT EACH OF THEM
** DOES ITS OWN WAY COMES FROM SYSTEMS, WHICH ITS OWN SCRIPT FILLS IN. el(), type_of() AND
** menu_open() ARE THERE IN BOTH, WITH THE SAME ARGUMENTS.
*/
const	SYSTEMS = {
	lang: function() { return ("en"); },
	locked: function() { return (false); }, /* NOTHING MAY BE CHANGED */
	own: function() { return ({}); }, /* THE USER'S OWN SYSTEMS {ID: DEFINITION} */
	things: function() { return ([]); }, /* EVERYTHING THAT HAS fields.os, FOR A NEW NAME */
	change: function(work) { work(); }, /* ONE STEP TO TAKE BACK */
	window: function(title, body, buttons) {}, /* buttons: [{text, kind, run}]; run CLOSES IT WITH close */
	close: function() {}
};

const	OS_TEXT = {
	"en": {
		 1: "Empty",
		 2: "Custom",
		 3: "Its name and version",
		 4: "Which one",
		 5: "Auto update is on",
		 6: "Auto update",
		 7: "Service pack",
		 8: "No service pack",
		 9: "Edition",
		10: "64 or 32-bit",
		11: "Version",
		12: "Only letters (A-Z), digits and -",
		13: "At most {0} characters on {1}",
		14: "At most {0} characters",
		15: "It can't be digits only",
		16: "At the last scan: {0}",
		17: "Custom ...",
		18: "Edit {0} ...",
		19: "Your own operating system",
		20: "Name",
		21: "Versions",
		22: "6, 7, 7.1 (or empty: typed on each PC)",
		23: "Editions",
		24: "Home, Pro (or empty)",
		25: "It has 64 and 32-bit",
		26: "It updates itself",
		27: "Hostname at most",
		28: "characters",
		29: "Icon",
		30: "From a file (.svg, .png) ...",
		31: "Give it a name.",
		32: "{0} is in the list already.",
		33: "{0} is not a picture that can be used.",
		34: "Save",
		35: "Cancel",
		36: "Delete"
	}, /* en */
	"tr": {
		 1: "Boş",
		 2: "Özel",
		 3: "Adı ve sürümü",
		 4: "Hangisi",
		 5: "Otomatik güncelleme açık",
		 6: "Otomatik güncelleme",
		 7: "Hizmet paketi",
		 8: "Hizmet paketi yok",
		 9: "Baskı",
		10: "Mimari",
		11: "Sürüm",
		12: "Yalnız harf (A-Z), rakam ve -",
		13: "{1} için en fazla {0} karakter",
		14: "En fazla {0} karakter",
		15: "Yalnız rakamdan oluşamaz",
		16: "Son taramada: {0}",
		17: "Özel ...",
		18: "{0} düzenle ...",
		19: "Kendi işletim sisteminiz",
		20: "Ad",
		21: "Sürümler",
		22: "6, 7, 7.1 (ya da boş: her PC'de yazılır)",
		23: "Baskılar",
		24: "Home, Pro (ya da boş)",
		25: "64 ve 32 biti var",
		26: "Kendini günceller",
		27: "Bilgisayar adı en fazla",
		28: "karakter",
		29: "Simge",
		30: "Dosyadan (.svg, .png) ...",
		31: "Bir ad verin.",
		32: "{0} zaten listede var.",
		33: "{0} kullanılabilecek bir resim değil.",
		34: "Kaydet",
		35: "Vazgeç",
		36: "Sil"
	} /* tr */
};

function
	os_t(key)
{
	var		text = (OS_TEXT[SYSTEMS.lang()] || OS_TEXT.en)[key] || OS_TEXT.en[key];

	for (var at = 1; at < arguments.length; at++)
		text = text.split("{" + (at - 1) + "}").join(String(arguments[at]));

	return (text);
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
** auto: IT CAN UPDATE ITSELF; free: ITS NUMBER IS TYPED. sign: ITS ICON (OS_LOGOS, OS_PLAIN); A
** VERSION WITHOUT ONE HAS ITS FAMILY'S.
*/
const	OS_BITS = ["64-bit", "32-bit"];
const	OS_HOST_WINDOWS = 15; /* THE NETBIOS NAME */
const	OS_HOST = 63; /* ONE PART OF A DNS NAME */
const	OS_LIST = [
	{id: "windows", name: "Windows", before: "Windows", sign: "windows_11", host: OS_HOST_WINDOWS, versions: [
		{
			v: "11", auto: true, bits: ["64-bit", "ARM64"],
			editions: ["Home", "Home Single Language", "Pro", "Pro Education", "Pro for Workstations", "Education", "Enterprise", "Enterprise LTSC", "IoT Enterprise", "IoT Enterprise LTSC", "SE"],
			builds: {28000: "26H1", 26300: "26H2", 26200: "25H2", 26100: "24H2", 22631: "23H2", 22621: "22H2", 22000: "21H2"},
			releases: ["26H2", "26H1", "25H2", "24H2", "23H2", "22H2", "21H2"]
		},
		{
			v: "10", sign: "windows", auto: true, bits: ["64-bit", "32-bit", "ARM64"],
			editions: ["Home", "Home Single Language", "Pro", "Pro Education", "Pro for Workstations", "Education", "Enterprise", "Enterprise LTSC", "IoT Enterprise", "IoT Enterprise LTSC"],
			builds: {19045: "22H2", 19044: "21H2", 19043: "21H1", 19042: "20H2", 19041: "2004", 18363: "1909", 18362: "1903", 17763: "1809", 17134: "1803", 16299: "1709", 15063: "1703", 14393: "1607", 10586: "1511", 10240: "1507"},
			releases: ["22H2", "21H2", "21H1", "20H2", "2004", "1909", "1903", "1809", "1803", "1709", "1703", "1607", "1511", "1507"]
		},
		{v: "8.1", sign: "windows", editions: ["Home", "Single Language", "Pro", "Enterprise"], bits: OS_BITS},
		{v: "8", sign: "windows", editions: ["Home", "Single Language", "Pro", "Enterprise"], bits: OS_BITS},
		{v: "7", sign: "windows_classic", editions: ["Starter", "Home Basic", "Home Premium", "Professional", "Enterprise", "Ultimate"], services: ["SP1"], builds: {7601: "SP1"}, bits: OS_BITS},
		{v: "Vista", sign: "windows_classic", editions: ["Starter", "Home Basic", "Home Premium", "Business", "Enterprise", "Ultimate"], services: ["SP2", "SP1"], builds: {6002: "SP2", 6001: "SP1"}, bits: OS_BITS},
		{v: "XP", sign: "windows_classic", editions: ["Home Edition", "Professional", "Professional x64 Edition", "Media Center Edition", "Tablet PC Edition"], services: ["SP3", "SP2", "SP1"], bits: OS_BITS},
		{v: "2000", sign: "windows_classic", editions: ["Professional", "Server", "Advanced Server"], services: ["SP4", "SP3", "SP2", "SP1"]},
		{v: "Me", sign: "windows_classic"},
		{v: "98", sign: "windows_classic", editions: ["Second Edition"]},
		{v: "95", sign: "windows_classic"},
		{v: "NT 4.0", sign: "windows_classic", editions: ["Workstation", "Server"], services: ["SP6a", "SP6", "SP5", "SP4", "SP3"]},
		{v: "3.11", sign: "windows_classic"},
		{v: "Embedded Standard 7", sign: "windows_classic", services: ["SP1"], bits: OS_BITS},
		{v: "Mobile", sign: "windows_classic", free: "6.5"},
		{v: "CE", sign: "windows_classic", free: "6.0"}
	]},
	{id: "windows_server", name: "Windows Server", before: "Windows Server", sign: "windows_11", host: OS_HOST_WINDOWS, versions: [
		{v: "2025", editions: ["Essentials", "Standard", "Datacenter"], bits: ["64-bit"]},
		{v: "2022", sign: "windows", editions: ["Essentials", "Standard", "Datacenter"], bits: ["64-bit"]},
		{v: "2019", sign: "windows", editions: ["Essentials", "Standard", "Datacenter"], bits: ["64-bit"]},
		{v: "2016", sign: "windows", editions: ["Essentials", "Standard", "Datacenter"], bits: ["64-bit"]},
		{v: "2012 R2", sign: "windows", editions: ["Foundation", "Essentials", "Standard", "Datacenter"], bits: ["64-bit"]},
		{v: "2012", sign: "windows", editions: ["Foundation", "Essentials", "Standard", "Datacenter"], bits: ["64-bit"]},
		{v: "2008 R2", sign: "windows_classic", editions: ["Foundation", "Web", "Standard", "Enterprise", "Datacenter"], services: ["SP1"], builds: {7601: "SP1"}, bits: ["64-bit"]},
		{v: "2008", sign: "windows_classic", editions: ["Foundation", "Web", "Standard", "Enterprise", "Datacenter"], services: ["SP2", "SP1"], builds: {6002: "SP2", 6001: "SP1"}, bits: OS_BITS},
		{v: "2003 R2", sign: "windows_classic", editions: ["Web", "Standard", "Enterprise", "Datacenter"], services: ["SP2", "SP1"], bits: OS_BITS},
		{v: "2003", sign: "windows_classic", editions: ["Web", "Standard", "Enterprise", "Datacenter"], services: ["SP2", "SP1"], bits: OS_BITS}
	]},
	{id: "linux", name: "Linux", before: "", sign: "linux", host: OS_HOST, versions: [
		{v: "Ubuntu", sign: "ubuntu", free: "24.04 LTS"}, {v: "Ubuntu Server", sign: "ubuntu", free: "24.04 LTS"}, {v: "Debian", sign: "debian", free: "13"}, {v: "Linux Mint", sign: "linux_mint", free: "22"},
		{v: "Pardus", free: "23"}, {v: "Fedora", sign: "fedora", free: "43"}, {v: "Red Hat Enterprise Linux", sign: "red_hat", free: "10"}, {v: "Rocky Linux", sign: "rocky", free: "10"},
		{v: "AlmaLinux", sign: "alma", free: "10"}, {v: "CentOS", sign: "centos", free: "7"}, {v: "openSUSE", sign: "opensuse", free: "Leap 15.6"}, {v: "SUSE Linux Enterprise", sign: "suse", free: "15"},
		{v: "Arch Linux", sign: "arch", free: ""}, {v: "Manjaro", sign: "manjaro", free: ""}, {v: "Zorin OS", sign: "zorin", free: "18"}, {v: "Kali Linux", sign: "kali", free: "2026.1"}, {v: "Alpine Linux", sign: "alpine", free: "3.22"},
		{v: "Raspberry Pi OS", sign: "raspberry_pi", free: "13"}, {v: "Proxmox VE", sign: "proxmox", free: "9"}, {v: "OpenWrt", sign: "openwrt", free: "24.10"}, {v: "ChromeOS", sign: "chrome", free: ""}
	]},
	{id: "macos", name: "macOS", before: "macOS", sign: "apple", host: OS_HOST, versions: [
		{v: "27 Golden Gate"}, {v: "26 Tahoe"}, {v: "15 Sequoia"}, {v: "14 Sonoma"}, {v: "13 Ventura"}, {v: "12 Monterey"}, {v: "11 Big Sur"}, {v: "10.15 Catalina"}, {v: "10.14 Mojave"},
		{v: "10.13 High Sierra"}, {v: "10.12 Sierra"}, {v: "10.11 El Capitan"}, {v: "10.10 Yosemite"}, {v: "10.9 Mavericks"}, {v: "10.8 Mountain Lion"}, {v: "10.7 Lion"}, {v: "10.6 Snow Leopard"}
	]},
	{id: "dos", name: "DOS", before: "", sign: "dos", host: OS_HOST_WINDOWS, versions: [
		{v: "MS-DOS", free: "6.22"}, {v: "PC DOS", free: "7.0"}, {v: "DR-DOS", free: "7.03"}, {v: "FreeDOS", free: "1.4"}
	]},
	{id: "android", name: "Android", before: "Android", sign: "android", host: OS_HOST, versions: [
		{v: "17"}, {v: "16"}, {v: "15"}, {v: "14"}, {v: "13"}, {v: "12"}, {v: "11"}, {v: "10"}, {v: "9"}, {v: "8.1"}, {v: "8.0"}, {v: "7.1"}, {v: "7.0"}, {v: "6.0"}, {v: "5.1"}, {v: "4.4"}
	]},
	{id: "ios", name: "iOS", before: "", sign: "apple", host: OS_HOST, versions: [
		{v: "iOS", free: "27"}, {v: "iPadOS", free: "27"}
	]},
	{id: "bsd", name: "BSD", before: "", sign: "freebsd", host: OS_HOST, versions: [
		{v: "FreeBSD", free: "15.0"}, {v: "OpenBSD", sign: "openbsd", free: "7.8"}, {v: "NetBSD", sign: "netbsd", free: "10.1"}, {v: "pfSense", sign: "pfsense", free: "2.8"}, {v: "OPNsense", sign: "opnsense", free: "26.1"}, {v: "TrueNAS", sign: "truenas", free: "13"}
	]}
];

/* THE FIELD OF A DEVICE THAT HOLDS IT (A PROJECT'S OWN COPY OF A TYPE HAS THE SAME KEY) */
function
	os_is_field(field)
{
	return (field.key === "os" && field.type === "text");
}

/*
** THE USER'S OWN SYSTEMS (os_make) AS FAMILIES OF ONE: SYSTEMS.own() IS {ID: {name, sign OR src AND
** plain, host, versions, editions, bits, auto}}, KEPT IN THE PROJECT.
*/
function
	os_own_list()
{
	const	own = SYSTEMS.own();

	return (
		Object.keys(own).filter(function(id) { return (own[id] && typeof(own[id].name) === "string" && own[id].name !== ""); }).map(
			function(id)
			{
				const	one = own[id];
				const	versions = Array.isArray(one.versions) ? one.versions.map(String) : [];

				return ({
					id: "own:" + id, name: one.name, before: "", sign: "own:" + id, host: Number(one.host) || OS_HOST, own: id,
					versions: [{v: one.name, free: versions[0] || "", releases: versions, editions: Array.isArray(one.editions) ? one.editions.map(String) : [], bits: one.bits ? OS_BITS : [], auto: !!one.auto}]
				});
			}
		).sort(function(a, b) { return (a.name.localeCompare(b.name)); })
	);
}

function
	os_family(id)
{
	return ((/^own:/.test(id) ? os_own_list() : OS_LIST).find(function(one) { return (one.id === id); }) || null);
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
	const	names = function(one) { return (one.before ? [one.before] : one.versions.map(function(version) { return (version.v); }).concat(one.name)); };
	var		text = os.text;
	var		family = null;
	var		longest = 0;
	var		found;

	if (!os.text)
		return (os);

	/* ONE OF THE USER'S OWN IS LOOKED FOR IN THE TEXT AS IT STANDS: ITS NAME MAY HAVE "x64" IN IT */
	os_own_list().forEach(
		function(one)
		{
			if (os_starts(text, [one.name]).length > longest)
			{
				family = one;
				longest = one.name.length;
			}
		}
	);

	if (family && OS_LIST.some(function(one) { return (os_starts(text, names(one)).length > longest); }))
		family = null;

	if (family)
		text = text.slice(longest);
	else
		text = text.replace(/\bmicrosoft\b/gi, " ").replace(/\u00ae|\u2122|\((?:r|tm)\)/gi, " ");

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
	text = text.replace(/\s+/g, " ").trim();

	if (family)
		text = (family.name + " " + text).trim();
	else
	{
		text = text.replace(/^mac ?os x\b|^os x\b|^mac ?os\b/i, "macOS");
		longest = 0;

		/* WHICH ONE: THE LONGEST NAME IT STARTS WITH ("Windows Server", NOT "Windows"; "Linux Mint", NOT "Linux") */
		OS_LIST.forEach(
			function(one)
			{
				const	name = os_starts(text, names(one));

				if (name.length > longest)
				{
					family = one;
					longest = name.length;
				}
			}
		);
	}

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

/* THE KEY OF ITS ICON, FOR os_sign */
function
	os_icon(os)
{
	const	family = os_family(os.family);

	if (!family)
		return (os.family ? "custom" : "none");

	return (os_version(os).sign || family.sign);
}

/* PLAIN SIGNS, FOR WHAT HAS NO LOGO */
const	OS_PLAIN = {
	dos: "<path d=\"M4 4h13l3 3v13H4zM8 4v5h7V4M7 20v-7h10v7\"/>",
	custom: "<path d=\"M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM13.5 7l3.5 3.5\"/>",
	none: "<circle cx=\"12\" cy=\"12\" r=\"8.5\" stroke-dasharray=\"3.4 3.27\"/>",
	window: "<rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M3 9h18M15.5 6.5h.01M18 6.5h.01\"/>",
	prompt: "<rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M7 9l3 3-3 3M12.5 15.5H17\"/>",
	server: "<rect x=\"4\" y=\"3\" width=\"16\" height=\"7.5\" rx=\"1.5\"/><rect x=\"4\" y=\"13.5\" width=\"16\" height=\"7.5\" rx=\"1.5\"/><path d=\"M7.5 6.75h.01M7.5 17.25h.01M11 6.75h5.5M11 17.25h5.5\"/>",
	phone: "<rect x=\"6.5\" y=\"2.5\" width=\"11\" height=\"19\" rx=\"2.5\"/><path d=\"M10.5 18.5h3\"/>",
	chip: "<rect x=\"6\" y=\"6\" width=\"12\" height=\"12\" rx=\"1.5\"/><path d=\"M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3\"/>",
	gear: "<circle cx=\"12\" cy=\"12\" r=\"3.2\"/><path d=\"M12 3v3.2M12 17.8v3.2M3 12h3.2M17.8 12h3.2M5.6 5.6l2.3 2.3M16.1 16.1l2.3 2.3M5.6 18.4l2.3-2.3M16.1 7.9l2.3-2.3\"/>",
	box: "<path d=\"M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9\"/>"
};

/* A LOGO'S OWN COLOUR, UNLESS IT IS TOO DARK OR TOO BRIGHT TO BE SEEN IN ONE OF THE THEMES */
function
	os_color(color)
{
	const	part = function(at) { const value = parseInt(color.slice(at, at + 2), 16) / 255; return (value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4)); };
	const	light = 0.2126 * part(1) + 0.7152 * part(3) + 0.0722 * part(5);

	return (light > 0.045 && light < 0.8 ? color : "");
}

/*
** THE ICON OF ONE OF THE USER'S OWN. ITS PICTURE IS A DATA ADDRESS SHOWN AS AN IMAGE, SO NOTHING IN
** IT CAN RUN OR LOAD; plain: A SHAPE WITHOUT COLOURS, IT TAKES THE COLOUR OF THE TEXT.
*/
function
	os_own_sign(one)
{
	const	src = typeof(one.src) === "string" && /^data:image\/(?:png|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(one.src) ? one.src : "";

	if (src && one.plain)
		return ("<span class=\"icon own\" style=\"--own: url(" + src + ")\"></span>");

	if (src)
		return ("<img class=\"icon own\" alt=\"\" src=\"" + src + "\"/>");

	return (os_sign(/^own:/.test(one.sign) ? "custom" : one.sign));
}

/* AN ICON AS HTML, BY ITS KEY (os_icon): A LOGO, A PLAIN SIGN OR "own:ID" */
function
	os_sign(name)
{
	if (/^own:/.test(name))
		return (os_own_sign(SYSTEMS.own()[name.slice(4)] || {sign: "custom"}));

	if (Object.prototype.hasOwnProperty.call(OS_LOGOS, name))
		return ("<svg class=\"icon os_sign\" viewBox=\"0 0 24 24\"" + (os_color(OS_LOGOS[name].color) ? " style=\"color: " + OS_LOGOS[name].color + "\"" : "") + "><path d=\"" + OS_LOGOS[name].d + "\"/></svg>");

	return ("<svg class=\"icon\" viewBox=\"0 0 24 24\">" + (Object.prototype.hasOwnProperty.call(OS_PLAIN, name) ? OS_PLAIN[name] : OS_PLAIN.custom) + "</svg>");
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
	host_rule(thing)
{
	const	os = os_parse((thing.fields || {}).os);
	const	family = os_family(os.family);

	if (family)
		return ({most: family.host, name: family.name});

	if (!os.family && type_of(thing.type).meta.fields.some(os_is_field))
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
		return (os_t(12));

	if (text.length > rule.most)
		return (rule.name ? os_t(13, rule.most, rule.name) : os_t(14, rule.most));

	return (/^\d+$/.test(text) ? os_t(15) : "");
}

/*
** A HOSTNAME: ONLY WHAT ONE MAY HAVE GETS IN, AND NOT MORE THAN ITS SYSTEM TAKES (host_rule).
** ONE THAT IS WRONG ALREADY STAYS AS IT IS, WITH A LINE THAT SAYS WHAT IS WRONG.
*/
function
	host_field(thing, value, save)
{
	const	rule = host_rule(thing);
	const	box = el("div", "host_field");
	const	input = box.appendChild(el("input", "input"));
	const	count = box.appendChild(el("small", "host_count"));
	const	note = box.appendChild(el("div", "host_note"));
	var		busy = false;

	function
		say(text)
	{
		note.textContent = text;
		note.hidden = !text;
		count.textContent = input.value.length + " / " + rule.most;
		count.classList.toggle("full", input.value.length >= rule.most);
	}

	/* WHAT GOT IN ANOTHER WAY (LETTERS PUT TOGETHER, FILLED IN) IS CLEANED TOO */
	function
		tidy()
	{
		return (host_clean(input.value).replace(/^-+/, "").slice(0, Math.max(rule.most, value.length)));
	}

	input.type = "text";
	input.value = value;
	input.spellcheck = false;
	input.disabled = SYSTEMS.locked();
	input.addEventListener(
		"beforeinput",
		function(event)
		{
			const	data = event.data !== null && typeof(event.data) === "string" ? event.data : (event.dataTransfer ? event.dataTransfer.getData("text/plain") : null);

			/* DELETING, UNDO ... AND LETTERS STILL BEING PUT TOGETHER (THOSE ARE CHECKED AFTER) */
			if (busy || data === null || event.isComposing || event.inputType.indexOf("insert") !== 0)
				return ;

			const	room = rule.most - (input.value.length - (input.selectionEnd - input.selectionStart));
			const	clean = input.selectionStart === 0 ? host_clean(data).replace(/^-+/, "") : host_clean(data);
			const	text = clean.slice(0, Math.max(0, room));

			if (text === data)
				return ;

			event.preventDefault();

			/* NOT value =: CTRL + Z IN THE BOX STILL WORKS */
			if (text)
			{
				busy = true;
				document.execCommand("insertText", false, text);
				busy = false;
			}

			say(clean.length > text.length ? (rule.name ? os_t(13, rule.most, rule.name) : os_t(14, rule.most)) : (data.length !== clean.length ? os_t(12) : ""));
		}
	);
	input.addEventListener("compositionend", function() { input.value = tidy(); say(""); });
	input.addEventListener(
		"input",
		function()
		{
			const	now = input.value.replace(/-$/, "");

			/* "3D-PRINTER" STARTS WITH A DIGIT: ONLY DIGITS IS SAID AT THE END */
			if (!busy)
				say(/^\d+$/.test(now) ? "" : host_problem(now, rule));
		}
	);
	input.addEventListener("change", function() { save(tidy().replace(/-+$/, "")); });
	say(host_problem(value, rule));
	return (box);
}

/* ******************************* ITS FIELD ******************************* */

/* A BUTTON OF THIS FILE: THE TWO APPS' button() TAKE OTHER ARGUMENTS */
function
	os_button(class_name, sign, text, on_click)
{
	const	node = el("button", class_name);

	node.type = "button";
	node.innerHTML = sign ? os_sign(sign) : "";

	if (text)
		node.appendChild(el("span", null, text));

	if (on_click)
		node.addEventListener("click", on_click);

	return (node);
}

/* WHAT IT IS AFTER A PART OF IT CHANGED. WHAT IS NOT TRUE ANY MORE GOES: ANOTHER WINDOWS HAS ANOTHER BUILD */
function
	os_changed(now, change_of)
{
	const	next = Object.assign({}, now, change_of);
	const	family = os_family(next.family);

	if ("family" in change_of && change_of.family !== now.family)
		Object.assign(next, {v: family && family.own ? family.name : "", edition: "", release: "", bits: "", build: "", auto: !!(family && family.own && family.versions[0].auto)});

	if ("v" in change_of && change_of.v !== now.v)
	{
		const	list = os_version(next);
		const	bits = list.bits || [];

		if ((list.editions || []).indexOf(next.edition) < 0)
			next.edition = "";

		if (bits.indexOf(next.bits) < 0)
			next.bits = bits.length === 1 ? bits[0] : "";

		Object.assign(next, {release: "", build: "", auto: !!list.auto});
	}

	if ("release" in change_of || "auto" in change_of)
		next.build = "";

	return (next);
}

/* THE LIST, ONE QUESTION AFTER THE OTHER, WHERE THE FIRST ONE WAS; ESC OR A CLICK BESIDE IT ENDS IT */
function
	os_ask(now, step, x, y, put)
{
	const	list = os_version(now);
	const	family = os_family(now.family);
	var		items = [];
	var		next = "";

	function
		answer(label, change_of, sign)
	{
		items.push({label: label, icon: sign ? "os:" + sign : null, run: function() { const after = os_changed(now, change_of); put(os_text(after)); os_ask(after, next, x, y, put); }});
	}

	if (step === "v")
	{
		next = "edition";

		if (!family.own)
			family.versions.forEach(function(one) { answer(one.v, {v: one.v}, family.versions.some(function(other) { return (!!other.sign); }) ? one.sign || family.sign : ""); });
	}
	else if (step === "edition")
	{
		next = "release";
		(list.editions || []).forEach(function(one) { answer(one, {edition: one}); });
	}
	else if (step === "release")
	{
		next = "bits";

		if (list.auto)
			answer(os_t(5), {auto: true, release: ""});

		if (list.auto && (list.releases || []).length)
			items.push("-");

		if (list.services)
			answer(os_t(8), {release: ""});

		(list.services || list.releases || []).forEach(function(one) { answer(one, {auto: false, release: one}); });
	}
	else if (step === "bits")
	{
		if ((list.bits || []).length > 1)
			list.bits.forEach(function(one) { answer(one, {bits: one}); });
	}
	else
		return ;

	/* NOTHING TO CHOOSE HERE: THE NEXT ONE. THE CLICK THAT ANSWERED THE LAST ONE HAS TO BE OVER */
	if (items.length)
		setTimeout(function() { menu_open(x, y, items); }, 0);
	else
		os_ask(now, next, x, y, put);
}

/*
** THE OPERATING SYSTEM: A BUTTON WITH ITS ICON OPENS THE LIST, WHICH GOES ON WITH ITS VERSION,
** EDITION AND SERVICE PACK OR RELEASE. UNDER IT EACH OF THEM CAN BE CHANGED. A WINDOWS THAT
** UPDATES ITSELF HAS NO RELEASE TO KEEP UP: AUTO UPDATE OFF, AND IT IS TYPED ("26H2").
** save(TEXT) KEEPS IT. WHERE THE APP DOES NOT DRAW THE FIELD ANEW THEN, IT DOES SO ITSELF.
*/
function
	os_field(value, save)
{
	const	os = os_parse(value);
	const	custom = os.family === "custom";
	const	family = custom ? null : os_family(os.family);
	const	version = os_version(os);
	const	box = el("div", "os_field");
	const	pick = box.appendChild(os_button("input os_pick", os_icon(os), custom ? os_t(2) : (family ? family.name : os_t(1))));
	const	rest = el("div", "os_rest");
	var		shown = box; /* THE FIELD AS IT STANDS IN THE PAGE NOW */

	function
		put(text)
	{
		save(text);

		if (!shown.isConnected)
			return ;

		const	fresh = os_field(text, save);

		shown.replaceWith(fresh);
		shown = fresh;
	}

	function
		set(change_of)
	{
		put(os_text(os_changed(os, change_of)));
	}

	function
		part(label, node, now, on_change)
	{
		const	wrap = rest.appendChild(el("label", "os_part"));

		wrap.appendChild(el("span", null, label));
		wrap.appendChild(node);
		node.value = now;
		node.disabled = SYSTEMS.locked();
		node.addEventListener("change", function() { on_change(node.value.replace(/[(),]/g, " ").replace(/\s+/g, " ").trim()); });
		return (wrap);
	}

	function
		choice(label, now, options, on_change)
	{
		const	node = el("select", "input");

		node.appendChild(el("option", null, "\u2014")).value = "";
		options.concat(now && options.indexOf(now) < 0 ? [now] : []).forEach(function(one) { node.appendChild(el("option", null, one)).value = one; });
		part(label, node, now, on_change);
	}

	function
		typed(label, now, hint, options, on_change)
	{
		const	node = el("input", "input");
		const	wrap = part(label, node, now, on_change);

		node.placeholder = hint;

		if (options.length)
		{
			const	list = wrap.appendChild(el("datalist"));

			os_field.count = (os_field.count || 0) + 1;
			list.id = "os_list_" + os_field.count;
			options.forEach(function(one) { list.appendChild(el("option")).value = one; });
			node.setAttribute("list", list.id);
		}
	}

	/* A NEW ONE OF THE USER'S, OR A CHANGED ONE, IS WHAT THIS PC HAS THEN */
	function
		make(id)
	{
		os_make(id, custom ? os.text : "", function(name, left) { put(os_text(Object.assign(os_changed({family: ""}, {family: os_parse(name).family}), left ? {release: left, auto: false} : {}))); });
	}

	pick.disabled = SYSTEMS.locked();
	pick.title = value;
	pick.addEventListener(
		"click",
		function()
		{
			const	at = pick.getBoundingClientRect();
			const	item = function(one) { return ({label: one.name, icon: "os:" + one.sign, run: function() { const after = os_changed(os, {family: one.id}); put(os_text(after)); os_ask(after, "v", at.left, at.bottom + 4, put); }}); };
			const	mine = os_own_list();

			menu_open(
				at.left,
				at.bottom + 4,
				OS_LIST.map(item).concat(
					mine.length ? ["-"] : [],
					mine.map(item),
					["-", {label: os_t(17), icon: "os:custom", run: function() { make(""); }}],
					family && family.own ? [{label: os_t(18, family.name), icon: "os:custom", run: function() { make(family.own); }}] : [],
					[{label: os_t(1), icon: "os:none", run: function() { put(""); }}]
				)
			);
		}
	);

	if (custom)
	{
		const	text = box.appendChild(el("input", "input os_custom"));

		/* ONE THAT THE LIST KNOWS IS SHOWN AS IT THEN */
		text.value = value;
		text.disabled = SYSTEMS.locked();
		text.placeholder = os_t(3);
		text.addEventListener("change", function() { put(text.value.trim()); });
		return (box);
	}

	if (!family)
		return (box);

	if (!family.own)
		choice(os_t(4), os.v, family.versions.map(function(one) { return (one.v); }), function(v) { set({v: v}); });

	if ((version.editions || []).length || os.edition)
		choice(os_t(9), os.edition, version.editions || [], function(edition) { set({edition: edition}); });

	if (version.services)
		choice(os_t(7), os.release, version.services, function(release) { set({release: release}); });
	else if (!version.auto && (typeof(version.free) === "string" || os.release || (!os.v && !family.before)))
		typed(os_t(11), os.release, version.free || "", version.releases || [], function(release) { set({release: release}); });

	if ((version.bits || []).length || os.bits)
		choice(os_t(10), os.bits, version.bits || [], function(bits) { set({bits: bits}); });

	if (version.auto)
	{
		const	wrap = rest.appendChild(el("label", "check_row os_auto"));
		const	auto = wrap.appendChild(el("input"));

		auto.type = "checkbox";
		auto.checked = os.auto;
		auto.disabled = SYSTEMS.locked();
		auto.addEventListener("change", function() { set(auto.checked ? {auto: true, release: ""} : {auto: false}); });
		wrap.appendChild(el("span", null, os_t(6)));

		if (!os.auto)
			typed(os_t(11), os.release, (version.releases || [])[0] || "", version.releases || [], function(release) { set({release: family.own ? release : release.toUpperCase()}); });
		else if (os.release)
			rest.appendChild(el("div", "os_seen", os_t(16, os.release + (os.build ? " (" + os.build + ")" : ""))));
	}

	box.appendChild(rest);
	return (box);
}

/* ************************* THE USER'S OWN SYSTEMS ************************* */

/* A PICTURE FILE AS AN ICON: {src, plain}, OR null */
async function
	os_picture(file)
{
	const	picture = new Image();

	try
	{
		if (/\.svg$/i.test(file.name))
		{
			const	text = await file.text();
			const	src = "data:image/svg+xml;base64," + btoa(Array.from(new TextEncoder().encode(text), function(byte) { return (String.fromCharCode(byte)); }).join(""));
			const	paints = (text.match(/(?:fill|stroke|stop-color)\s*[=:]\s*["']?\s*[^"';\s>]+/gi) || []).filter(function(one) { return (!/[=:]\s*["']?\s*(?:none|currentcolor|inherit|transparent|black|#0{3}(?:0{3})?)$/i.test(one)); });

			if (text.length > 200000)
				return (null);

			picture.src = src;
			await picture.decode();

			/* ONLY BLACK, OR NO COLOUR SAID: A SHAPE, IT WOULD NOT BE SEEN ON A DARK WINDOW */
			return ({src: src, plain: !paints.length && !/<image\b/i.test(text)});
		}

		const	url = URL.createObjectURL(file);
		const	canvas = document.createElement("canvas");
		const	pen = canvas.getContext("2d");

		picture.src = url;
		await picture.decode();

		const	scale = Math.min(64 / picture.naturalWidth, 64 / picture.naturalHeight);

		canvas.width = 64;
		canvas.height = 64;
		pen.imageSmoothingQuality = "high";
		pen.drawImage(picture, (64 - picture.naturalWidth * scale) / 2, (64 - picture.naturalHeight * scale) / 2, picture.naturalWidth * scale, picture.naturalHeight * scale);
		URL.revokeObjectURL(url);
		return ({src: canvas.toDataURL("image/png"), plain: false});
	}
	catch (error)
	{
		return (null);
	}
}

/* THE LIST HAS THIS NAME ALREADY ("Windows 10 Pro"; NOT "Windows 10 Kiosk"), OR ANOTHER OF THE USER'S HAS */
function
	os_known(name, id)
{
	if (os_own_list().some(function(one) { return (one.own !== id && one.name.toLowerCase() === name.toLowerCase()); }))
		return (true);

	const	starts = OS_LIST.some(function(one) { return (os_starts(name, one.before ? [one.before] : one.versions.map(function(version) { return (version.v); }).concat(one.name))); });
	const	os = starts ? os_parse(name) : null;

	if (!os || !os_family(os.family) || os_family(os.family).own)
		return (false);

	const	version = os_version(os);

	return (
		(!os.v || !!version.v) &&
		(!os.edition || (version.editions || []).indexOf(os.edition) >= 0) &&
		(!os.release || /^(?:\d|SP\d)/i.test(os.release))
	);
}

/* THE OWN SYSTEMS THAT THESE THINGS HAVE, TO GO WITH THEM INTO A FILE */
function
	os_own_of(things)
{
	const	own = SYSTEMS.own();
	const	out = {};

	things.forEach(
		function(thing)
		{
			const	family = os_family(os_parse((thing.fields || {}).os).family);

			if (family && family.own)
				out[family.own] = own[family.own];
		}
	);
	return (out);
}

/* THE ONES THAT CAME WITH A FILE. ONE WHOSE NAME IS KNOWN HERE STAYS AS IT IS HERE */
function
	os_own_take(given)
{
	const	own = SYSTEMS.own();

	Object.keys(given && typeof(given) === "object" ? given : {}).forEach(
		function(id)
		{
			const	one = given[id];

			if (one && typeof(one.name) === "string" && one.name.trim() && !os_known(one.name.trim(), ""))
				own[/^\w+$/.test(id) && id !== "__proto__" && !own[id] ? id : os_own_id()] = one;
		}
	);
}

function
	os_own_id()
{
	return (Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36));
}

/* ITS DEFINITION IS KEPT (null: DELETED). WHAT HAS IT UNDER ITS OLD NAME GETS THE NEW ONE */
function
	os_own_keep(id, one)
{
	SYSTEMS.change(
		function()
		{
			const	old = SYSTEMS.own()[id];
			const	mine = old ? SYSTEMS.things().map(function(thing) { return ({thing: thing, os: os_parse(thing.fields.os)}); }).filter(function(pair) { return (pair.os.family === "own:" + id); }) : [];

			if (one)
				SYSTEMS.own()[id] = one;
			else
				delete SYSTEMS.own()[id];

			if (one)
				mine.forEach(function(pair) { pair.thing.fields.os = os_text(Object.assign(pair.os, {v: one.name})); });
		}
	);
}

/*
** THE PANEL OF ONE: ITS ICON, NAME, VERSIONS, EDITIONS ... id "": A NEW ONE, named AFTER text ("RouterOS
** 7" IS "RouterOS"). done(NAME, WHAT text SAID AFTER IT) WHEN IT IS SAVED.
*/
function
	os_make(id, text, done)
{
	const	old = id ? SYSTEMS.own()[id] : null;
	const	one = old ? Object.assign({}, old) : {name: text.replace(/\s+v?\d[\w.]*.*$/, "").trim(), sign: "window", host: OS_HOST};
	const	body = el("div", "os_make");
	const	face = body.appendChild(el("div", "os_face"));
	const	form = body.appendChild(el("div", "fields"));
	const	signs = body.appendChild(el("div", "os_signs"));
	const	wrong = body.appendChild(el("p", "os_wrong"));
	const	file = el("input");

	function
		field(label, node, value, hint)
	{
		form.appendChild(el("label", null, label));
		form.appendChild(node);
		node.value = value;
		node.placeholder = hint || "";
		return (node);
	}

	function
		tick(label, on)
	{
		const	row = el("label", "check_row");
		const	node = row.appendChild(el("input"));

		node.type = "checkbox";
		node.checked = !!on;
		row.appendChild(el("span", null, label));
		form.appendChild(el("span"));
		form.appendChild(row);
		return (node);
	}

	/* WHAT IS PICKED, BIG */
	function
		draw()
	{
		face.innerHTML = os_own_sign(one);
		signs.querySelectorAll(".picked").forEach(function(node) { node.classList.remove("picked"); });

		const	node = one.src ? null : signs.querySelector("[data-sign=\"" + one.sign + "\"]");

		if (node)
			node.classList.add("picked");
	}

	async function
		take(given)
	{
		const	picture = given ? await os_picture(given) : null;

		wrong.textContent = given && !picture ? os_t(33, given.name) : "";

		if (!picture)
			return ;

		Object.assign(one, picture);
		draw();
	}

	const	name = field(os_t(20), el("input", "input"), one.name, "RouterOS");
	const	versions = field(os_t(21), el("input", "input"), (one.versions || []).join(", "), os_t(22));
	const	editions = field(os_t(23), el("input", "input"), (one.editions || []).join(", "), os_t(24));
	const	bits = tick(os_t(25), one.bits);
	const	auto = tick(os_t(26), one.auto);
	const	most = el("div", "os_most");
	const	host = most.appendChild(el("input", "input"));

	form.appendChild(el("label", null, os_t(27)));
	form.appendChild(most);
	host.type = "number";
	host.min = 1;
	host.max = OS_HOST;
	host.value = one.host || OS_HOST;
	most.appendChild(el("span", null, os_t(28)));

	/* EVERY ICON THERE IS, AND ONE FROM A FILE */
	Object.keys(OS_PLAIN).filter(function(key) { return (key !== "none"); }).concat(Object.keys(OS_LOGOS)).forEach(
		function(key)
		{
			const	node = signs.appendChild(os_button("os_pick_sign", key, "", function() { delete one.src; delete one.plain; one.sign = key; draw(); }));

			node.dataset.sign = key;
			node.title = key.replace(/_/g, " ");
		}
	);
	file.type = "file";
	file.accept = ".svg,.png,.ico,.webp,.jpg,.jpeg,.gif,.bmp";
	file.hidden = true;
	file.addEventListener("change", function() { take(file.files[0]); file.value = ""; });
	signs.appendChild(file);
	signs.appendChild(os_button("os_pick_file", "", os_t(30), function() { file.click(); }));

	/* A FILE DROPPED ANYWHERE ON THE PANEL (data-drop: QUANTUM PLAN DOES NOT PUT IT INTO THE PROJECT) */
	body.dataset.drop = "os";
	body.addEventListener("dragover", function(event) { event.preventDefault(); });
	body.addEventListener("drop", function(event) { event.preventDefault(); take(event.dataTransfer.files[0]); });
	draw();

	function
		list_of(node)
	{
		return (node.value.replace(/[()]/g, " ").split(/[,;\n]/).map(function(part) { return (part.replace(/\s+/g, " ").trim().slice(0, 40)); }).filter(function(part, at, all) { return (part && all.indexOf(part) === at); }).slice(0, 60));
	}

	function
		save()
	{
		const	said = name.value.replace(/[(),]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
		const	same = said !== "" && os_known(said, id);

		wrong.textContent = !said ? os_t(31) : same ? os_t(32, said) : "";

		if (!said || same)
		{
			name.focus();
			return ;
		}

		const	key = id || os_own_id();
		const	left = !id && text.toLowerCase().indexOf(said.toLowerCase()) === 0 ? text.slice(said.length).trim() : "";

		os_own_keep(key, {name: said, sign: one.src ? undefined : one.sign || "window", src: one.src, plain: one.src ? !!one.plain : undefined, host: Math.max(1, Math.min(OS_HOST, Math.round(Number(host.value)) || OS_HOST)), versions: list_of(versions), editions: list_of(editions), bits: bits.checked, auto: auto.checked});
		SYSTEMS.close();

		if (!id)
			done(said, left);
	}

	body.addEventListener("keydown", function(event) { if (event.key === "Enter" && event.target.matches("input:not([type=checkbox])")) save(); });
	SYSTEMS.window(old ? old.name : os_t(19), body, (id ? [{text: os_t(36), kind: "danger", run: function() { os_own_keep(id, null); SYSTEMS.close(); }}] : []).concat([{text: os_t(35), run: function() { SYSTEMS.close(); }}, {text: os_t(34), kind: "primary", run: save}]));
}
