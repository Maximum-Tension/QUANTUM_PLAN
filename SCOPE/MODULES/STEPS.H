/******************************************************************************\
# H - STEPS                                      #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/24 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/24 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                      WHAT THE SCAN IS DOING RIGHT NOW                    |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| THE SCAN SAYS WHICH PART IT STARTS (STEPS_BEGIN) AND WHAT IT JUST FOUND  |*|
|*| IN IT (STEPS_ITEM). THE PAGE MAKES A LOADING BAR OF THAT.                |*|
|*|                                                                          |*|
|*| G_STEPS_SAY IS SET BY main.c. IT IS CALLED ON THE SCAN'S OWN THREAD WITH |*|
|*| {step, what, at, of}: "of" IS HOW MANY THE STEP HAS, 0 WHEN NOT KNOWN.   |*|
|*|__________________________________________________________________________|*|
\******************************************************************************/

#ifndef STEPS_H
#define STEPS_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "../../SHARED/COMMON.H"
/******* "^^^^^^^^^^^^^^^^^^^^^"
 * struct S_JSON;
 * static const char	*TEXT_OR(const char *, const char *);
 * static const char	*JSON_TEXT(S_JSON *);
 * static void			JSON_INIT(S_JSON *);
 * static void			JSON_FREE(S_JSON *);
 * static void			JSON_OBJECT_BEGIN(S_JSON *);
 * static void			JSON_OBJECT_END(S_JSON *);
 * static void			JSON_KEY(S_JSON *, const char *);
 * static void			JSON_STRING(S_JSON *, const char *);
 * static void			JSON_INT(S_JSON *, long long);
 */
#include <windows.h>
/******* "^^^^^^^^^"
 * DWORD	GetTickCount(void);
 */
/* **************************** [^] INCLUDES [^] **************************** */

#define STEPS_PAUSE 30 /* MILLISECONDS: NOBODY READS FASTER THAN THAT */

typedef void	(*T_STEPS_SAY)(const char *JSON);

static T_STEPS_SAY	G_STEPS_SAY;
static const char	*G_STEPS_NOW;
static DWORD		G_STEPS_LAST;

static void
	LOCALFUNCTION__STEPS_SEND(const char *WHAT, int AT, int OF)
{
	S_JSON	JSON;

	if ((G_STEPS_SAY == NULL) || (G_STEPS_NOW == NULL))
		return ;

	G_STEPS_LAST = GetTickCount();
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "step");
	JSON_STRING(&JSON, G_STEPS_NOW);
	JSON_KEY(&JSON, "what");
	JSON_STRING(&JSON, TEXT_OR(WHAT, ""));
	JSON_KEY(&JSON, "at");
	JSON_INT(&JSON, AT);
	JSON_KEY(&JSON, "of");
	JSON_INT(&JSON, OF);
	JSON_OBJECT_END(&JSON);
	G_STEPS_SAY(JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
}

/* THE NEXT PART OF THE SCAN. STEP: ONE OF THE NAMES scope.js KNOWS */
static void
	STEPS_BEGIN(const char *STEP)
{
	G_STEPS_NOW = STEP;
	LOCALFUNCTION__STEPS_SEND("", 0, 0);
	G_STEPS_LAST -= STEPS_PAUSE; /* ITS FIRST THING IS SHOWN AT ONCE */
}

/* WHAT WAS JUST FOUND IN IT: NUMBER AT OF OF (0, 0: NOT KNOWN) */
static void
	STEPS_ITEM(const char *WHAT, int AT, int OF)
{
	if (GetTickCount() - G_STEPS_LAST >= STEPS_PAUSE)
		LOCALFUNCTION__STEPS_SEND(WHAT, AT, OF);
}

#endif /* !STEPS_H */
