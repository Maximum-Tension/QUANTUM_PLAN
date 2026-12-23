/******************************************************************************\
# H - VAULT                                      #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/23 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/23 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                                 THE VAULT                                |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| PASSWORDS AND OTHER SECRETS OF A PROJECT, ENCRYPTED ON THEIR OWN: ALSO   |*|
|*| IN A PROJECT THAT IS NOT PROTECTED, AND ALSO FOR SOMEONE WHO HAS THE     |*|
|*| PROJECT OPEN.                                                            |*|
|*|                                                                          |*|
|*| THE VAULT HAS ITS OWN RANDOM KEY. EACH SECRET IS SEALED WITH IT BY       |*|
|*| ITSELF (AES-256-GCM, WITH THE VAULT'S AND THE SECRET'S ID CHECKED: ONE   |*|
|*| CAN NOT BE PUT IN ANOTHER'S PLACE), AND THE PAGE KEEPS THE SEALED TEXT   |*|
|*| IN THE PROJECT LIKE ANY OTHER VALUE. THE KEY STAYS HERE AND NEVER GOES   |*|
|*| TO THE PAGE.                                                             |*|
|*|                                                                          |*|
|*| THE KEY IS IN THE PROJECT ONLY LOCKED, ONCE FOR EACH WAY IN (A "SLOT",   |*|
|*| AS PROJECT.H MAKES THEM): A PASSWORD, A USB KEY, A USB KEY TOGETHER WITH |*|
|*| A PASSWORD, A RECOVERY CODE. "OPEN" IS THE ONE THAT NEEDS NOTHING: IT    |*|
|*| PROTECTS NOTHING BY ITSELF, AND THE PAGE SAYS SO.                        |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [PAGE (JAVASCRIPT)]                                                 : *|
|* : 1|                                                                     : *|
|* : 2| await qp.call("vault.make", {});               {id}                 : *|
|* : 3| await qp.call("vault.slot", {kind, password, key});                 : *|
|* : 4| await qp.call("vault.open", {id, slots, password, recovery});       : *|
|* : 5| await qp.call("vault.seal", {items: [{id, text}]});                 : *|
|* : 6| await qp.call("vault.unseal", {items: [{id, data}]});               : *|
|* : 7| await qp.call("vault.lock", {});                                    : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef VAULT_H
#define VAULT_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "PROJECT.H"
/******* "^^^^^^^^^"
 * #define PROJECT_HEAD
 * #define PROJECT_ID
 * #define PROJECT_SLOT
 * #define PROJECT_SLOT_LABEL
 * #define PROJECT_MAX_SLOTS
 * #define PROJECT_SLOT_PASSWORD
 * #define PROJECT_SLOT_USB
 * #define PROJECT_SLOT_RECOVERY
 * #define PROJECT_SLOT_BOTH
 * #define PROJECT_SLOT_OPEN
 * #define PROJECT_RECOVERY
 * static DWORD	LOCALFUNCTION__GET32(const unsigned char *);
 * static void	LOCALFUNCTION__BASE64(
 * 	S_JSON *, const unsigned char *, size_t
 * );
 * static void	LOCALFUNCTION__ID_TEXT(const unsigned char *, char *);
 * static int	LOCALFUNCTION__ID_PARSE(const char *, unsigned char *);
 * static void	LOCALFUNCTION__SECRET_TEXT(const unsigned char *, char *);
 * static int	LOCALFUNCTION__RECOVERY_CLEAN(const char *, char *);
 * static int	LOCALFUNCTION__RECOVERY_NEW(char *);
 * static int	LOCALFUNCTION__SLOT_MAKE(
 * 	unsigned char *, DWORD, const unsigned char *, const char *,
 * 	const char *, const unsigned char *, const unsigned char *
 * );
 * static int	LOCALFUNCTION__SLOT_TRY(
 * 	const unsigned char *, const char *,
 * 	const unsigned char *, unsigned char *
 * );
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] STATE [v] ****************************** */
#define VAULT_PASSWORD 1024 /* THE LONGEST PASSWORD, IN BYTES */
#define VAULT_MAX_TEXT 0X100000 /* 1 MB: ONE SECRET */

/* THE VAULT THAT IS OPEN NOW (ONE AT A TIME) */
static struct
{
	CRITICAL_SECTION	LOCK;
	int					OPEN;
	unsigned char		HEAD[PROJECT_HEAD]; /* "QPVAULT" 1, THE VAULT'S ID */
	unsigned char		KEY[CRYPTO_KEY];
	unsigned char		STICK[USBKEY_ID]; /* THE USB KEY THAT OPENED IT */
	int					HAS_STICK;
}	G_VAULT;

static void
	VAULT_INIT(void)
{
	InitializeCriticalSection(&G_VAULT.LOCK);
}

/* THE KEY IS GONE FROM MEMORY. THE CALLER HOLDS G_VAULT.LOCK */
static void
	LOCALFUNCTION__VAULT_FORGET(void)
{
	CRYPTO_WIPE(G_VAULT.KEY, sizeof(G_VAULT.KEY));
	CRYPTO_WIPE(G_VAULT.HEAD, sizeof(G_VAULT.HEAD));
	G_VAULT.OPEN = 0;
	G_VAULT.HAS_STICK = 0;
}

static void
	LOCALFUNCTION__VAULT_HEAD(const unsigned char *ID, unsigned char *HEAD)
{
	memset(HEAD, 0, PROJECT_HEAD);
	memcpy(HEAD, "QPVAULT\1", 8);
	memcpy(HEAD + 8, ID, PROJECT_ID);
}

/* A USB KEY'S SECRET AND A PASSWORD AS ONE: NEITHER ALONE IS ENOUGH */
static void
	LOCALFUNCTION__VAULT_JOIN(
		const unsigned char *SECRET,
		const char *PASSWORD,
		char *TEXT
	)
{
	LOCALFUNCTION__SECRET_TEXT(SECRET, TEXT);
	TEXT[USBKEY_SECRET * 2] = '\n';
	strcpy(TEXT + USBKEY_SECRET * 2 + 1, PASSWORD);
}

#define VAULT_JOINED (USBKEY_SECRET * 2 + 2 + VAULT_PASSWORD)
/* ***************************** [^] STATE [^] ****************************** */

/* ***************************** [v] WAYS IN [v] **************************** */
/* vault.make: A NEW VAULT, OPEN, WITH NO WAY IN YET (vault.slot ADDS THEM) */
static char *
	VAULT_MAKE(wv_value *ARGS)
{
	unsigned char	ID[PROJECT_ID];
	char			TEXT[PROJECT_ID * 2 + 1];
	int				OK;
	S_JSON			JSON;

	(void)ARGS;
	EnterCriticalSection(&G_VAULT.LOCK);
	LOCALFUNCTION__VAULT_FORGET();
	OK = CRYPTO_RANDOM(ID, PROJECT_ID) &&
		CRYPTO_RANDOM(G_VAULT.KEY, CRYPTO_KEY);

	if (OK)
	{
		LOCALFUNCTION__VAULT_HEAD(ID, G_VAULT.HEAD);
		G_VAULT.OPEN = 1;
	}

	LeaveCriticalSection(&G_VAULT.LOCK);

	if (!OK)
		return (ANSWER_FAIL("crypto", "Windows gave no random numbers"));

	LOCALFUNCTION__ID_TEXT(ID, TEXT);
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "id");
	JSON_STRING(&JSON, TEXT);
	JSON_OBJECT_END(&JSON);
	return (ANSWER_OK_JSON(&JSON));
}

/*
 * vault.slot {kind, password, key}: ONE WAY INTO THE VAULT THAT IS OPEN, FOR
 * THE PAGE TO KEEP: {id, kind, label, data}. kind: "password", "usb" (key: A
 * USB KEY PLUGGED IN NOW), "both", "open", "recovery" (THE CODE IS IN code,
 * THIS ONCE).
 */
static char *
	VAULT_SLOT(wv_value *ARGS)
{
	static const char	*KINDS[] = {
		"", "password", "usb", "recovery", "both", "open"
	};
	S_USBKEY			PLUGGED[USBKEY_MAX];
	unsigned char		SLOT[PROJECT_SLOT];
	unsigned char		ID[USBKEY_ID];
	char				SECRET[VAULT_JOINED];
	char				CODE[PROJECT_RECOVERY + 8];
	char				TEXT[PROJECT_ID * 2 + 1];
	char				LABEL[PROJECT_SLOT_LABEL + 1];
	const char			*PASSWORD;
	const char			*WANTED;
	const char			*STICK_LABEL;
	DWORD				KIND;
	int					COUNT;
	int					ONE;
	int					NEEDS_STICK;
	int					OK;
	S_JSON				JSON;

	WANTED = TEXT_OR(ARG_STRING(ARGS, "kind"), "");
	PASSWORD = TEXT_OR(ARG_STRING(ARGS, "password"), "");

	for (KIND = PROJECT_SLOT_OPEN; KIND > 0; KIND--)
		if (strcmp(KINDS[KIND], WANTED) == 0)
			break ;

	if (KIND == 0)
		return (ANSWER_FAIL("args", "Which way in?"));

	if (
		((KIND == PROJECT_SLOT_PASSWORD) || (KIND == PROJECT_SLOT_BOTH)) &&
		((PASSWORD[0] == '\0') || (strlen(PASSWORD) >= VAULT_PASSWORD))
	)
		return (ANSWER_FAIL("args", "A password is needed"));

	NEEDS_STICK = (KIND == PROJECT_SLOT_USB) || (KIND == PROJECT_SLOT_BOTH);
	COUNT = 0;
	ONE = 0;
	STICK_LABEL = NULL;
	CODE[0] = '\0';

	if (NEEDS_STICK)
	{
		if (!LOCALFUNCTION__ID_PARSE(ARG_STRING(ARGS, "key"), ID))
			return (ANSWER_FAIL("args", "Which USB key?"));

		COUNT = USBKEY_PLUGGED(PLUGGED, USBKEY_MAX);

		for (ONE = 0; ONE < COUNT; ONE++)
			if (memcmp(PLUGGED[ONE].ID, ID, USBKEY_ID) == 0)
				break ;

		if (ONE >= COUNT)
		{
			CRYPTO_WIPE(PLUGGED, sizeof(PLUGGED));
			return (ANSWER_FAIL("missing", "That USB key is not plugged in"));
		}

		STICK_LABEL = PLUGGED[ONE].LABEL;
	}

	OK = 1;

	if (KIND == PROJECT_SLOT_USB)
		LOCALFUNCTION__SECRET_TEXT(PLUGGED[ONE].SECRET, SECRET);
	else if (KIND == PROJECT_SLOT_BOTH)
		LOCALFUNCTION__VAULT_JOIN(PLUGGED[ONE].SECRET, PASSWORD, SECRET);
	else if (KIND == PROJECT_SLOT_RECOVERY)
		OK = LOCALFUNCTION__RECOVERY_NEW(CODE) &&
			LOCALFUNCTION__RECOVERY_CLEAN(CODE, SECRET);
	else if (KIND == PROJECT_SLOT_OPEN)
		strcpy(SECRET, "open");
	else
		strcpy(SECRET, PASSWORD);

	EnterCriticalSection(&G_VAULT.LOCK);
	OK = OK && G_VAULT.OPEN;

	if (OK && NEEDS_STICK)
		OK = LOCALFUNCTION__SLOT_MAKE(
			SLOT, KIND, ID, SECRET, STICK_LABEL, G_VAULT.HEAD, G_VAULT.KEY
		);
	else if (OK)
		OK = LOCALFUNCTION__SLOT_MAKE(
			SLOT, KIND, NULL, SECRET, NULL, G_VAULT.HEAD, G_VAULT.KEY
		);

	LeaveCriticalSection(&G_VAULT.LOCK);
	CRYPTO_WIPE(PLUGGED, sizeof(PLUGGED));
	CRYPTO_WIPE(SECRET, sizeof(SECRET));

	if (!OK)
	{
		CRYPTO_WIPE(CODE, sizeof(CODE));
		return (ANSWER_FAIL("locked", "The vault is locked"));
	}

	LOCALFUNCTION__ID_TEXT(SLOT + 8, TEXT);
	memcpy(LABEL, SLOT + 100, PROJECT_SLOT_LABEL);
	LABEL[PROJECT_SLOT_LABEL] = '\0';
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "id");
	JSON_STRING(&JSON, TEXT);
	JSON_KEY(&JSON, "kind");
	JSON_STRING(&JSON, KINDS[KIND]);
	JSON_KEY(&JSON, "label");
	JSON_STRING(&JSON, LABEL);
	JSON_KEY(&JSON, "data");
	LOCALFUNCTION__BASE64(&JSON, SLOT, PROJECT_SLOT);

	if (CODE[0] != '\0')
	{
		JSON_KEY(&JSON, "code");
		JSON_STRING(&JSON, CODE);
	}

	JSON_OBJECT_END(&JSON);
	CRYPTO_WIPE(CODE, sizeof(CODE));
	return (ANSWER_OK_JSON(&JSON));
}

/* THE PAGE'S SLOTS AS BYTES, ONE AFTER THE OTHER. HOW MANY */
static DWORD
	LOCALFUNCTION__VAULT_SLOTS(wv_value *LIST, unsigned char *SLOTS)
{
	unsigned char	*BYTES;
	const char		*TEXT;
	DWORD			SIZE;
	DWORD			COUNT;
	int				AT;

	COUNT = 0;

	for (AT = 0; (AT < wv_count(LIST)) && (COUNT < PROJECT_MAX_SLOTS); AT++)
	{
		TEXT = wv_string(wv_get(wv_at(LIST, AT), "data"));

		if (TEXT == NULL)
			continue ;

		SIZE = 0;
		BYTES = OBJFILE_BASE64(TEXT, strlen(TEXT), &SIZE);

		if ((BYTES != NULL) && (SIZE == PROJECT_SLOT))
			memcpy(SLOTS + PROJECT_SLOT * COUNT++, BYTES, PROJECT_SLOT);

		free(BYTES);
	}

	return (COUNT);
}

/*
 * vault.open {id, slots, password, recovery}: TRIES WHAT NEEDS NOTHING, THE
 * USB KEYS PLUGGED IN (ALONE, OR WITH THE PASSWORD), THE PASSWORD, THE RECOVERY
 * CODE. ITS ANSWER: {by}. WHEN IT DOES NOT OPEN, THE CODE SAYS WHAT IS MISSING:
 * "usb" (ONE OF ITS USB KEYS), "password", OR "wrong" (WHAT WAS TYPED).
 */
static char *
	VAULT_OPEN(wv_value *ARGS)
{
	S_USBKEY		PLUGGED[USBKEY_MAX];
	unsigned char	SLOTS[PROJECT_MAX_SLOTS * PROJECT_SLOT];
	unsigned char	HEAD[PROJECT_HEAD];
	unsigned char	KEY[CRYPTO_KEY];
	unsigned char	STICK[USBKEY_ID];
	unsigned char	ID[PROJECT_ID];
	char			SECRET[VAULT_JOINED];
	char			CLEAN[PROJECT_RECOVERY + 1];
	const char		*PASSWORD;
	const char		*RECOVERY;
	const char		*BY;
	unsigned char	*SLOT;
	DWORD			KIND;
	DWORD			COUNT;
	DWORD			AT;
	int				FOUND;
	int				ONE;
	int				OK;
	int				WANTS_STICK;
	int				WANTS_PASSWORD;
	int				STICK_HERE;
	int				HAS_STICK;
	S_JSON			JSON;

	PASSWORD = TEXT_OR(ARG_STRING(ARGS, "password"), "");
	RECOVERY = TEXT_OR(ARG_STRING(ARGS, "recovery"), "");

	if (
		!LOCALFUNCTION__ID_PARSE(ARG_STRING(ARGS, "id"), ID) ||
		(strlen(PASSWORD) >= VAULT_PASSWORD)
	)
		return (ANSWER_FAIL("args", "Which vault?"));

	LOCALFUNCTION__VAULT_HEAD(ID, HEAD);
	COUNT = LOCALFUNCTION__VAULT_SLOTS(wv_get(ARGS, "slots"), SLOTS);
	FOUND = USBKEY_PLUGGED(PLUGGED, USBKEY_MAX);
	BY = "";
	OK = 0;
	WANTS_STICK = 0;
	WANTS_PASSWORD = 0;
	STICK_HERE = 0;
	HAS_STICK = 0;

	for (AT = 0; !OK && (AT < COUNT); AT++)
	{
		SLOT = SLOTS + AT * PROJECT_SLOT;
		KIND = LOCALFUNCTION__GET32(SLOT);

		if (KIND == PROJECT_SLOT_OPEN)
		{
			OK = LOCALFUNCTION__SLOT_TRY(SLOT, "open", HEAD, KEY);
			BY = "open";
		}
		else if (KIND == PROJECT_SLOT_PASSWORD)
			WANTS_PASSWORD = 1;
		else if ((KIND == PROJECT_SLOT_USB) || (KIND == PROJECT_SLOT_BOTH))
		{
			WANTS_STICK = 1;

			for (ONE = 0; !OK && (ONE < FOUND); ONE++)
			{
				if (memcmp(SLOT + 8, PLUGGED[ONE].ID, USBKEY_ID) != 0)
					continue ;

				STICK_HERE = 1;

				if (KIND == PROJECT_SLOT_USB)
					LOCALFUNCTION__SECRET_TEXT(PLUGGED[ONE].SECRET, SECRET);
				else if (PASSWORD[0] != '\0')
					LOCALFUNCTION__VAULT_JOIN(
						PLUGGED[ONE].SECRET, PASSWORD, SECRET
					);
				else
					continue ;

				OK = LOCALFUNCTION__SLOT_TRY(SLOT, SECRET, HEAD, KEY);
				HAS_STICK = OK;
				memcpy(STICK, PLUGGED[ONE].ID, USBKEY_ID);

				if (KIND == PROJECT_SLOT_USB)
					BY = "usb";
				else
					BY = "both";
			}
		}
	}

	CRYPTO_WIPE(PLUGGED, sizeof(PLUGGED));
	CRYPTO_WIPE(SECRET, sizeof(SECRET));

	for (AT = 0; !OK && (PASSWORD[0] != '\0') && (AT < COUNT); AT++)
	{
		SLOT = SLOTS + AT * PROJECT_SLOT;

		if (LOCALFUNCTION__GET32(SLOT) == PROJECT_SLOT_PASSWORD)
			OK = LOCALFUNCTION__SLOT_TRY(SLOT, PASSWORD, HEAD, KEY);

		BY = "password";
	}

	if (!OK && LOCALFUNCTION__RECOVERY_CLEAN(RECOVERY, CLEAN))
	{
		for (AT = 0; !OK && (AT < COUNT); AT++)
		{
			SLOT = SLOTS + AT * PROJECT_SLOT;

			if (LOCALFUNCTION__GET32(SLOT) == PROJECT_SLOT_RECOVERY)
				OK = LOCALFUNCTION__SLOT_TRY(SLOT, CLEAN, HEAD, KEY);

			BY = "recovery";
		}
	}

	CRYPTO_WIPE(CLEAN, sizeof(CLEAN));

	if (!OK)
	{
		CRYPTO_WIPE(KEY, sizeof(KEY));

		if (RECOVERY[0] != '\0')
			return (ANSWER_FAIL("wrong", "The recovery code is wrong"));

		if (WANTS_STICK && !STICK_HERE && !WANTS_PASSWORD)
			return (ANSWER_FAIL("usb", "Its USB key is not plugged in"));

		if (PASSWORD[0] != '\0')
			return (ANSWER_FAIL("wrong", "The password is wrong"));

		return (ANSWER_FAIL("password", "The password is needed"));
	}

	EnterCriticalSection(&G_VAULT.LOCK);
	LOCALFUNCTION__VAULT_FORGET();
	memcpy(G_VAULT.HEAD, HEAD, PROJECT_HEAD);
	memcpy(G_VAULT.KEY, KEY, CRYPTO_KEY);
	G_VAULT.HAS_STICK = HAS_STICK;

	if (HAS_STICK)
		memcpy(G_VAULT.STICK, STICK, USBKEY_ID);

	G_VAULT.OPEN = 1;
	LeaveCriticalSection(&G_VAULT.LOCK);
	CRYPTO_WIPE(KEY, sizeof(KEY));
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "by");
	JSON_STRING(&JSON, BY);
	JSON_OBJECT_END(&JSON);
	return (ANSWER_OK_JSON(&JSON));
}

/* vault.lock: THE KEY IS FORGOTTEN */
static char *
	VAULT_LOCK(wv_value *ARGS)
{
	(void)ARGS;
	EnterCriticalSection(&G_VAULT.LOCK);
	LOCALFUNCTION__VAULT_FORGET();
	LeaveCriticalSection(&G_VAULT.LOCK);
	return (ANSWER_OK_RAW("true"));
}

/*
 * vault.here: false WHEN THE VAULT WAS OPENED WITH A USB KEY AND THAT ONE IS
 * NOT PLUGGED IN ANY MORE. THE PAGE ASKS WHEN WINDOWS SAYS A DEVICE CHANGED.
 */
static char *
	VAULT_HERE(wv_value *ARGS)
{
	S_USBKEY		PLUGGED[USBKEY_MAX];
	unsigned char	STICK[USBKEY_ID];
	int				WANTED;
	int				COUNT;
	int				ONE;
	int				HERE;

	(void)ARGS;
	EnterCriticalSection(&G_VAULT.LOCK);
	WANTED = G_VAULT.OPEN && G_VAULT.HAS_STICK;
	memcpy(STICK, G_VAULT.STICK, USBKEY_ID);
	LeaveCriticalSection(&G_VAULT.LOCK);

	if (!WANTED)
		return (ANSWER_OK_RAW("true"));

	COUNT = USBKEY_PLUGGED(PLUGGED, USBKEY_MAX);
	HERE = 0;

	for (ONE = 0; ONE < COUNT; ONE++)
		if (memcmp(PLUGGED[ONE].ID, STICK, USBKEY_ID) == 0)
			HERE = 1;

	CRYPTO_WIPE(PLUGGED, sizeof(PLUGGED));

	if (HERE)
		return (ANSWER_OK_RAW("true"));

	return (ANSWER_OK_RAW("false"));
}
/* ***************************** [^] WAYS IN [^] **************************** */

/* ***************************** [v] SECRETS [v] **************************** *\
 * ONE SEALED SECRET: 12 BYTES NONCE, 16 BYTES TAG, THEN THE TEXT (UTF-8), AS
 * BASE64. ITS AAD IS THE VAULT'S HEAD AND THE SECRET'S ID.
\* ***************************** [v] SECRETS [v] **************************** */
#define VAULT_FRONT (CRYPTO_NONCE + CRYPTO_TAG)
#define VAULT_AAD (PROJECT_HEAD + 128)

/* THE AAD OF ONE SECRET; ITS SIZE, 0 = THE ID IS TOO LONG OR MISSING */
static ULONG
	LOCALFUNCTION__VAULT_AAD(const char *ID, unsigned char *AAD)
{
	const size_t	LENGTH = strlen(TEXT_OR(ID, ""));

	if ((LENGTH == 0) || (LENGTH > 128))
		return (0);

	memcpy(AAD, G_VAULT.HEAD, PROJECT_HEAD);
	memcpy(AAD + PROJECT_HEAD, ID, LENGTH);
	return ((ULONG)(PROJECT_HEAD + LENGTH));
}

/* "data" OF ONE SECRET INTO JSON. 1 = SEALED */
static int
	LOCALFUNCTION__VAULT_SEAL_ONE(
		S_JSON *JSON,
		const char *ID,
		const char *TEXT
	)
{
	unsigned char	AAD[VAULT_AAD];
	unsigned char	*SEALED;
	ULONG			AAD_SIZE;
	size_t			SIZE;
	int				OK;

	SIZE = strlen(TEXT_OR(TEXT, ""));
	AAD_SIZE = LOCALFUNCTION__VAULT_AAD(ID, AAD);

	if ((AAD_SIZE == 0) || (TEXT == NULL) || (SIZE > VAULT_MAX_TEXT))
		return (0);

	SEALED = (unsigned char *)malloc(VAULT_FRONT + SIZE + 1);

	if (SEALED == NULL)
		return (0);

	OK = CRYPTO_RANDOM(SEALED, CRYPTO_NONCE) &&
		CRYPTO_SEAL(
			G_VAULT.KEY,
			SEALED,
			AAD,
			AAD_SIZE,
			(const unsigned char *)TEXT,
			(ULONG)SIZE,
			SEALED + VAULT_FRONT,
			SEALED + CRYPTO_NONCE
		);

	if (OK)
	{
		JSON_OBJECT_BEGIN(JSON);
		JSON_KEY(JSON, "id");
		JSON_STRING(JSON, ID);
		JSON_KEY(JSON, "data");
		LOCALFUNCTION__BASE64(JSON, SEALED, (DWORD)(VAULT_FRONT + SIZE));
		JSON_OBJECT_END(JSON);
	}

	free(SEALED);
	return (OK);
}

/* THE OTHER WAY: "text", OR null WHEN IT CAN NOT BE OPENED */
static void
	LOCALFUNCTION__VAULT_UNSEAL_ONE(
		S_JSON *JSON,
		const char *ID,
		const char *DATA
	)
{
	unsigned char	AAD[VAULT_AAD];
	unsigned char	*SEALED;
	char			*TEXT;
	ULONG			AAD_SIZE;
	DWORD			SIZE;
	int				OK;

	SIZE = 0;
	SEALED = NULL;
	TEXT = NULL;
	OK = 0;
	AAD_SIZE = LOCALFUNCTION__VAULT_AAD(ID, AAD);

	if ((AAD_SIZE > 0) && (DATA != NULL))
		SEALED = OBJFILE_BASE64(DATA, strlen(DATA), &SIZE);

	if ((SEALED != NULL) && (SIZE >= VAULT_FRONT))
		TEXT = (char *)calloc(1, SIZE - VAULT_FRONT + 1);

	if (TEXT != NULL)
		OK = CRYPTO_OPEN(
			G_VAULT.KEY,
			SEALED,
			AAD,
			AAD_SIZE,
			SEALED + VAULT_FRONT,
			SIZE - VAULT_FRONT,
			(unsigned char *)TEXT,
			SEALED + CRYPTO_NONCE
		);

	JSON_OBJECT_BEGIN(JSON);
	JSON_KEY(JSON, "id");
	JSON_STRING(JSON, TEXT_OR(ID, ""));
	JSON_KEY(JSON, "text");

	if (OK)
		JSON_STRING(JSON, TEXT);
	else
		JSON_NULL(JSON);

	JSON_OBJECT_END(JSON);

	if (TEXT != NULL)
		CRYPTO_WIPE(TEXT, SIZE - VAULT_FRONT);

	free(TEXT);
	free(SEALED);
}

/* vault.seal {items: [{id, text}]} -> [{id, data}] */
static char *
	VAULT_SEAL(wv_value *ARGS)
{
	wv_value	*LIST;
	wv_value	*ONE;
	int			AT;
	int			OK;
	S_JSON		JSON;

	LIST = wv_get(ARGS, "items");
	JSON_INIT(&JSON);
	JSON_ARRAY_BEGIN(&JSON);
	EnterCriticalSection(&G_VAULT.LOCK);
	OK = G_VAULT.OPEN;

	for (AT = 0; OK && (AT < wv_count(LIST)); AT++)
	{
		ONE = wv_at(LIST, AT);
		OK = LOCALFUNCTION__VAULT_SEAL_ONE(
			&JSON, wv_string(wv_get(ONE, "id")), wv_string(wv_get(ONE, "text"))
		);
	}

	LeaveCriticalSection(&G_VAULT.LOCK);
	JSON_ARRAY_END(&JSON);

	if (!OK)
	{
		JSON_FREE(&JSON);
		return (ANSWER_FAIL("locked", "The vault is locked"));
	}

	return (ANSWER_OK_JSON(&JSON));
}

/* vault.unseal {items: [{id, data}]} -> [{id, text OR null}] */
static char *
	VAULT_UNSEAL(wv_value *ARGS)
{
	wv_value	*LIST;
	wv_value	*ONE;
	int			AT;
	int			OK;
	S_JSON		JSON;

	LIST = wv_get(ARGS, "items");
	JSON_INIT(&JSON);
	JSON_ARRAY_BEGIN(&JSON);
	EnterCriticalSection(&G_VAULT.LOCK);
	OK = G_VAULT.OPEN;

	for (AT = 0; OK && (AT < wv_count(LIST)); AT++)
	{
		ONE = wv_at(LIST, AT);
		LOCALFUNCTION__VAULT_UNSEAL_ONE(
			&JSON, wv_string(wv_get(ONE, "id")), wv_string(wv_get(ONE, "data"))
		);
	}

	LeaveCriticalSection(&G_VAULT.LOCK);
	JSON_ARRAY_END(&JSON);

	if (!OK)
	{
		JSON_FREE(&JSON);
		return (ANSWER_FAIL("locked", "The vault is locked"));
	}

	return (ANSWER_OK_JSON(&JSON));
}
/* ***************************** [^] SECRETS [^] **************************** */

#endif /* !VAULT_H */
