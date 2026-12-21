/******************************************************************************\
# H - ANSWER                                     #       Maximum Tension       #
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
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                                  ANSWER                                  |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| EVERY COMMAND ANSWERS THE PAGE THE SAME WAY: {"ok":true,"data":...} OR   |*|
|*| {"ok":false,"code":"...","error":"..."}. THE CODE IS FOR THE PAGE TO     |*|
|*| DECIDE WHAT TO DO ("password", "locked", "readonly"), THE ERROR IS THE   |*|
|*| TEXT FOR THE PERSON. EVERY ANSWER IS A NEW STRING: free() IT.            |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [C LANGUAGE]                                                        : *|
|* : 1|                                                                     : *|
|* : 2| return (ANSWER_FAIL("password", "Wrong password"));                 : *|
|* : 3| return (ANSWER_OK_RAW("{\"id\":\"...\"}"));                         : *|
|* : 4| return (ANSWER_OK_JSON(&JSON)); (FREES THE JSON TOO)                : *|
|* : 5|                                                                     : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef ANSWER_H
#define ANSWER_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "../SHARED/COMMON.H"
/******* "^^^^^^^^^^^^^^^^^^"
 * typedef struct S_JSON	S_JSON;
 * static void				JSON_INIT(S_JSON *);
 * static void				JSON_FREE(S_JSON *);
 * static void				JSON_OBJECT_BEGIN(S_JSON *);
 * static void				JSON_OBJECT_END(S_JSON *);
 * static void				JSON_KEY(S_JSON *, const char *);
 * static void				JSON_STRING(S_JSON *, const char *);
 * static void				JSON_BOOL(S_JSON *, int);
 * static void				JSON_RAW(S_JSON *, const char *);
 * static const char		*JSON_TEXT(S_JSON *);
 * static void				ERROR_TEXT(DWORD, char *, size_t);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] ANSWERS [v] **************************** */
static char *
	ANSWER_FAIL(const char *CODE, const char *TEXT)
{
	S_JSON	JSON;
	char	*RESULT;

	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "ok");
	JSON_BOOL(&JSON, 0);
	JSON_KEY(&JSON, "code");
	JSON_STRING(&JSON, CODE);
	JSON_KEY(&JSON, "error");
	JSON_STRING(&JSON, TEXT);
	JSON_OBJECT_END(&JSON);
	RESULT = _strdup(JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
	return (RESULT);
}

/* A WINDOWS ERROR, AS ITS OWN TEXT AFTER WHAT FAILED: "Open: Access denied" */
static char *
	ANSWER_FAIL_WINDOWS(const char *CODE, const char *WHAT, DWORD ERROR_CODE)
{
	char	MESSAGE[512];
	char	TEXT[640];

	ERROR_TEXT(ERROR_CODE, MESSAGE, sizeof(MESSAGE));
	snprintf(TEXT, sizeof(TEXT), "%s: %s", WHAT, MESSAGE);
	return (ANSWER_FAIL(CODE, TEXT));
}

/* DATA IS ALREADY VALID JSON */
static char *
	ANSWER_OK_RAW(const char *DATA)
{
	S_JSON	JSON;
	char	*RESULT;

	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "ok");
	JSON_BOOL(&JSON, 1);
	JSON_KEY(&JSON, "data");
	JSON_RAW(&JSON, DATA);
	JSON_OBJECT_END(&JSON);
	RESULT = _strdup(JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
	return (RESULT);
}

/* THE DATA FROM A JSON BUFFER, WHICH IS FREED HERE */
static char *
	ANSWER_OK_JSON(S_JSON *DATA)
{
	char	*RESULT;

	if (DATA->FAILED)
	{
		JSON_FREE(DATA);
		return (ANSWER_FAIL("memory", "Out of memory"));
	}

	RESULT = ANSWER_OK_RAW(JSON_TEXT(DATA));
	JSON_FREE(DATA);
	return (RESULT);
}
/* ***************************** [^] ANSWERS [^] **************************** */

#endif /* !ANSWER_H */
