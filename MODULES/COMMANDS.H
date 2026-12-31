/******************************************************************************\
# H - COMMANDS                                   #       Maximum Tension       #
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
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                                 COMMANDS                                 |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| THE LIST OF COMMANDS THE PAGE CAN CALL WITH qp.call(NAME, ARGS). A NAME  |*|
|*| THAT IS NOT HERE IS REFUSED: THE PAGE CAN NOT ASK FOR ANYTHING ELSE.     |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [C LANGUAGE]                                                        : *|
|* : 1|                                                                     : *|
|* : 2| char    *ANSWER;                                                    : *|
|* : 3|                                                                     : *|
|* : 4| ANSWER = COMMAND_RUN("{\"cmd\":\"project.state\",\"args\":{}}");    : *|
|* : 5| free(ANSWER);                                                       : *|
|* : 6|                                                                     : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef COMMANDS_H
#define COMMANDS_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "PROJECT.H"
/******* "^^^^^^^^^"
 * static char	*PROJECT_CREATE(wv_value *);
 * static char	*PROJECT_OPEN(wv_value *);
 * static char	*PROJECT_SAVE(wv_value *);
 * static char	*PROJECT_PLACE(wv_value *);
 * static char	*PROJECT_CLOSE(wv_value *);
 * static char	*PROJECT_RELOAD(wv_value *);
 * static char	*PROJECT_LOCK(wv_value *);
 * static char	*PROJECT_STATE(wv_value *);
 * static char	*PROJECT_FILE_ADD(wv_value *);
 * static char	*PROJECT_FILE_EXTRACT(wv_value *);
 * static char	*PROJECT_FILE_READ(wv_value *);
 * static char	*PROJECT_FILE_PART(wv_value *);
 * static char	*PROJECT_FILE_TAKE_IN(wv_value *);
 */
#include "LAUNCH.H"
/******* "^^^^^^^^"
 * static char	*LAUNCH_RDP(wv_value *);
 * static char	*LAUNCH_URL(wv_value *);
 * static char	*LAUNCH_FOLDER(wv_value *);
 */
#include "CLIPBOARD.H"
/******* "^^^^^^^^^^^"
 * static char	*CLIPBOARD_SECRET(wv_value *);
 */
#include "DISK.H"
/******* "^^^^^^^^"
 * static char	*DISK_WRITE_TEXT(wv_value *);
 * static char	*DISK_WRITE_BASE64(wv_value *);
 * static char	*DISK_READ_TEXT(wv_value *);
 */
#include "SETTINGS.H"
/******* "^^^^^^^^^^"
 * static int	SETTINGS_PAGE_SET(const char *);
 */
#include "VAULT.H"
/******* "^^^^^^^"
 * static char	*VAULT_MAKE(wv_value *);
 * static char	*VAULT_SLOT(wv_value *);
 * static char	*VAULT_OPEN(wv_value *);
 * static char	*VAULT_LOCK(wv_value *);
 * static char	*VAULT_HERE(wv_value *);
 * static char	*VAULT_SEAL(wv_value *);
 * static char	*VAULT_UNSEAL(wv_value *);
 */
#include "SESSION.H"
/******* "^^^^^^^^^"
 * static char	*SESSION_JOIN(wv_value *);
 * static char	*SESSION_PUT(wv_value *);
 * static char	*SESSION_GET(wv_value *);
 * static char	*SESSION_LIST(wv_value *);
 * static char	*SESSION_DROP(wv_value *);
 * static char	*SESSION_LEAVE(wv_value *);
 */
#include "AGENT.H"
/******* "^^^^^^^"
 * static char	*AGENT_START(wv_value *);
 * static char	*AGENT_STOP(wv_value *);
 * static char	*AGENT_ANSWER(wv_value *);
 * static char	*AGENT_WHERE(wv_value *);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] TABLE [v] ****************************** */
typedef char	*(*T_COMMAND)(wv_value *);

typedef struct S_COMMAND
{
	const char	*NAME;
	T_COMMAND	RUN;
}	S_COMMAND;

/* settings.page {text}: THE PAGE'S OWN SETTINGS, AS ONE JSON TEXT */
static char *
	LOCALFUNCTION__SETTINGS_PAGE(wv_value *ARGS)
{
	if (!SETTINGS_PAGE_SET(TEXT_OR(ARG_STRING(ARGS, "text"), "{}")))
		return (ANSWER_FAIL("write", "The settings could not be saved"));

	return (ANSWER_OK_RAW("true"));
}

/* app.icon: THE APP'S ICON (ICON_PNG) AS BASE64, FOR THE TITLE BAR */
static char *
	LOCALFUNCTION__APP_ICON(wv_value *ARGS)
{
	HRSRC	RESOURCE;
	HGLOBAL	LOADED;
	S_JSON	JSON;

	(void)ARGS;
	RESOURCE = FindResourceW(NULL, L"ICON_PNG", (LPCWSTR)RT_RCDATA);
	LOADED = NULL;

	if (RESOURCE != NULL)
		LOADED = LoadResource(NULL, RESOURCE);

	if (LOADED == NULL)
		return (ANSWER_FAIL("missing", "No icon"));

	JSON_INIT(&JSON);
	LOCALFUNCTION__BASE64(
		&JSON,
		(const unsigned char *)LockResource(LOADED),
		SizeofResource(NULL, RESOURCE)
	);
	return (ANSWER_OK_JSON(&JSON));
}

static const S_COMMAND	G_COMMANDS[] = {
	{"project.create", &PROJECT_CREATE},
	{"project.open", &PROJECT_OPEN},
	{"project.save", &PROJECT_SAVE},
	{"project.place", &PROJECT_PLACE},
	{"project.close", &PROJECT_CLOSE},
	{"project.reload", &PROJECT_RELOAD},
	{"project.lock", &PROJECT_LOCK},
	{"project.state", &PROJECT_STATE},
	{"project.protect", &PROJECT_PROTECT},
	{"project.unprotect", &PROJECT_UNPROTECT},
	{"project.password", &PROJECT_PASSWORD},
	{"project.recovery", &PROJECT_RECOVERY_NEW},
	{"project.keys", &PROJECT_KEYS},
	{"project.key_add", &PROJECT_KEY_ADD},
	{"project.key_remove", &PROJECT_KEY_REMOVE},
	{"project.peek", &PROJECT_PEEK},
	{"object.export", &PROJECT_OBJECT_EXPORT},
	{"object.import", &PROJECT_OBJECT_IMPORT},
	{"disk.read_picture", &PROJECT_PICTURE_READ},
	{"usb.list", &USBKEY_LIST},
	{"usb.keys", &USBKEY_KEYS},
	{"usb.prepare", &USBKEY_PREPARE},
	{"file.add", &PROJECT_FILE_ADD},
	{"file.add_data", &PROJECT_FILE_ADD_DATA},
	{"file.extract", &PROJECT_FILE_EXTRACT},
	{"file.read", &PROJECT_FILE_READ},
	{"file.part", &PROJECT_FILE_PART},
	{"file.take_in", &PROJECT_FILE_TAKE_IN},
	{"launch.rdp", &LAUNCH_RDP},
	{"launch.url", &LAUNCH_URL},
	{"launch.folder", &LAUNCH_FOLDER},
	{"launch.command", &LAUNCH_COMMAND},
	{"secret.copy", &CLIPBOARD_SECRET},
	{"vault.make", &VAULT_MAKE},
	{"vault.slot", &VAULT_SLOT},
	{"vault.open", &VAULT_OPEN},
	{"vault.lock", &VAULT_LOCK},
	{"vault.here", &VAULT_HERE},
	{"vault.seal", &VAULT_SEAL},
	{"vault.unseal", &VAULT_UNSEAL},
	{"disk.write_text", &DISK_WRITE_TEXT},
	{"disk.write_base64", &DISK_WRITE_BASE64},
	{"disk.read_text", &DISK_READ_TEXT},
	{"session.join", &SESSION_JOIN},
	{"session.put", &SESSION_PUT},
	{"session.get", &SESSION_GET},
	{"session.list", &SESSION_LIST},
	{"session.drop", &SESSION_DROP},
	{"session.leave", &SESSION_LEAVE},
	{"session.runs", &SESSION_RUNS},
	{"agent.start", &AGENT_START},
	{"agent.stop", &AGENT_STOP},
	{"agent.answer", &AGENT_ANSWER},
	{"agent.where", &AGENT_WHERE},
	{"settings.page", &LOCALFUNCTION__SETTINGS_PAGE},
	{"app.icon", &LOCALFUNCTION__APP_ICON},
	{NULL, NULL}
};
/* ***************************** [^] TABLE [^] ****************************** */

/* ****************************** [v] RUN [v] ******************************* */
/* {"cmd":NAME,"args":{...}} -> THE ANSWER, A NEW STRING (free() IT) */
static char *
	COMMAND_RUN(const char *REQUEST)
{
	wv_value	*PARSED;
	wv_value	*ARGS;
	const char	*NAME;
	char		*ANSWER;
	int			INDEX;

	PARSED = wv_parse(REQUEST);
	NAME = wv_string(wv_get(PARSED, "cmd"));
	ARGS = wv_get(PARSED, "args");
	ANSWER = NULL;

	for (INDEX = 0; (NAME != NULL) && (G_COMMANDS[INDEX].NAME != NULL); INDEX++)
	{
		if (strcmp(G_COMMANDS[INDEX].NAME, NAME) == 0)
		{
			ANSWER = G_COMMANDS[INDEX].RUN(ARGS);
			break ;
		}
	}

	if ((ANSWER == NULL) && (NAME != NULL) && (G_COMMANDS[INDEX].NAME == NULL))
		ANSWER = ANSWER_FAIL("unknown", "Unknown command");

	if (ANSWER == NULL)
		ANSWER = ANSWER_FAIL("args", "A broken request");

	wv_free(PARSED);
	return (ANSWER);
}
/* ****************************** [^] RUN [^] ******************************* */

#endif /* !COMMANDS_H */
