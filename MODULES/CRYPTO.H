/******************************************************************************\
# H - CRYPTO                                     #       Maximum Tension       #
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
|*|                                  CRYPTO                                  |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| WINDOWS' OWN CRYPTOGRAPHY (BCRYPT), NOTHING WRITTEN BY HAND: A KEY FROM  |*|
|*| A PASSWORD (PBKDF2 WITH SHA-256, WINDOWS 7 AND NEWER), AES-256 IN GCM    |*|
|*| MODE FOR THE DATA (ENCRYPTS AND PROVES NOTHING WAS CHANGED: A WRONG KEY  |*|
|*| OR ONE CHANGED BYTE FAILS) AND RANDOM BYTES FOR SALTS AND NONCES.        |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [C LANGUAGE]                                                        : *|
|* : 1|                                                                     : *|
|* : 2| unsigned char    KEY[CRYPTO_KEY];                                   : *|
|* : 3|                                                                     : *|
|* : 4| CRYPTO_DERIVE("password", SALT, CRYPTO_ITERATIONS, KEY);            : *|
|* : 5| CRYPTO_SEAL(KEY, NONCE, AAD, AAD_SIZE, DATA, SIZE, SEALED, TAG);    : *|
|* : 6| CRYPTO_OPEN(KEY, NONCE, AAD, AAD_SIZE, SEALED, SIZE, DATA, TAG);    : *|
|* : 7| CRYPTO_WIPE(KEY, sizeof(KEY));                                      : *|
|* : 8|                                                                     : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef CRYPTO_H
#define CRYPTO_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include <windows.h>
/******* "^^^^^^^^^"
 * typedef	BYTE;
 * typedef	ULONG;
 * void	SecureZeroMemory(PVOID, SIZE_T);
 */
#include <bcrypt.h>
/******* "^^^^^^^^"
 * #define BCRYPT_AES_ALGORITHM
 * #define BCRYPT_SHA256_ALGORITHM
 * #define BCRYPT_ALG_HANDLE_HMAC_FLAG
 * #define BCRYPT_CHAINING_MODE
 * #define BCRYPT_CHAIN_MODE_GCM
 * #define BCRYPT_USE_SYSTEM_PREFERRED_RNG
 * #define BCRYPT_INIT_AUTH_MODE_INFO(I)
 * typedef	BCRYPT_ALG_HANDLE;
 * typedef	BCRYPT_KEY_HANDLE;
 * typedef	BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO;
 * NTSTATUS	BCryptOpenAlgorithmProvider(
 * 	BCRYPT_ALG_HANDLE *, LPCWSTR, LPCWSTR, ULONG
 * );
 * NTSTATUS	BCryptCloseAlgorithmProvider(BCRYPT_ALG_HANDLE, ULONG);
 * NTSTATUS	BCryptSetProperty(BCRYPT_HANDLE, LPCWSTR, PUCHAR, ULONG, ULONG);
 * NTSTATUS	BCryptGenerateSymmetricKey(
 * 	BCRYPT_ALG_HANDLE, BCRYPT_KEY_HANDLE *, PUCHAR, ULONG, PUCHAR, ULONG, ULONG
 * );
 * NTSTATUS	BCryptDestroyKey(BCRYPT_KEY_HANDLE);
 * NTSTATUS	BCryptEncrypt(
 * 	BCRYPT_KEY_HANDLE, PUCHAR, ULONG, VOID *, PUCHAR, ULONG, PUCHAR, ULONG,
 * 	ULONG *, ULONG
 * );
 * NTSTATUS	BCryptDecrypt(
 * 	BCRYPT_KEY_HANDLE, PUCHAR, ULONG, VOID *, PUCHAR, ULONG, PUCHAR, ULONG,
 * 	ULONG *, ULONG
 * );
 * NTSTATUS	BCryptGenRandom(BCRYPT_ALG_HANDLE, PUCHAR, ULONG, ULONG);
 * NTSTATUS	BCryptDeriveKeyPBKDF2(
 * 	BCRYPT_ALG_HANDLE, PUCHAR, ULONG, PUCHAR, ULONG, ULONGLONG, PUCHAR,
 * 	ULONG, ULONG
 * );
 */
#include <string.h>
/******* "^^^^^^^^"
 * size_t	strlen(const char *);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] SIZES [v] ****************************** */
#define CRYPTO_KEY 32 /* AES-256 */
#define CRYPTO_SALT 16 /* PER FILE, NEW EVERY TIME A PASSWORD IS SET */
#define CRYPTO_NONCE 12 /* PER SECTION, NEW EVERY TIME IT IS WRITTEN */
#define CRYPTO_TAG 16 /* GCM'S PROOF THAT NOTHING WAS CHANGED */
#define CRYPTO_ITERATIONS 600000 /* PBKDF2 ROUNDS: ABOUT HALF A SECOND */
/* ***************************** [^] SIZES [^] ****************************** */

/* **************************** [v] HELPERS [v] ***************************** */
/* ZEROES A KEY OR A PASSWORD IN A WAY THE COMPILER CAN NOT LEAVE OUT */
static void
	CRYPTO_WIPE(void *DATA, size_t SIZE)
{
	if (DATA != NULL)
		SecureZeroMemory(DATA, SIZE);
}

/* 1 = SIZE RANDOM BYTES FROM WINDOWS' OWN GENERATOR */
static int
	CRYPTO_RANDOM(unsigned char *BUFFER, ULONG SIZE)
{
	return (
		BCryptGenRandom(
			NULL,
			BUFFER,
			SIZE,
			BCRYPT_USE_SYSTEM_PREFERRED_RNG
		) == 0
	);
}

/* 1 = KEY IS THE PASSWORD'S KEY FOR THIS SALT (UTF-8 PASSWORD) */
static int
	CRYPTO_DERIVE(
		const char *PASSWORD,
		const unsigned char *SALT,
		ULONG ITERATIONS,
		unsigned char *KEY
	)
{
	BCRYPT_ALG_HANDLE	HMAC;
	int					OK;

	if (
		BCryptOpenAlgorithmProvider(
			&HMAC,
			BCRYPT_SHA256_ALGORITHM,
			NULL,
			BCRYPT_ALG_HANDLE_HMAC_FLAG
		) != 0
	)
		return (0);

	OK = BCryptDeriveKeyPBKDF2(
		HMAC,
		(PUCHAR)PASSWORD,
		(ULONG)strlen(PASSWORD),
		(PUCHAR)SALT,
		CRYPTO_SALT,
		ITERATIONS,
		KEY,
		CRYPTO_KEY,
		0
	) == 0;
	BCryptCloseAlgorithmProvider(HMAC, 0);
	return (OK);
}

/* AN AES KEY IN GCM MODE, OR NULL. FREE IT WITH LOCALFUNCTION__AES_FREE */
static BCRYPT_KEY_HANDLE
	LOCALFUNCTION__AES_KEY(const unsigned char *KEY, BCRYPT_ALG_HANDLE *AES)
{
	BCRYPT_KEY_HANDLE	HANDLE;

	*AES = NULL;
	HANDLE = NULL;

	if (BCryptOpenAlgorithmProvider(AES, BCRYPT_AES_ALGORITHM, NULL, 0) != 0)
		return (NULL);

	if (
		(
			BCryptSetProperty(
				*AES,
				BCRYPT_CHAINING_MODE,
				(PUCHAR)BCRYPT_CHAIN_MODE_GCM,
				sizeof(BCRYPT_CHAIN_MODE_GCM),
				0
			) != 0
		) ||
		(
			BCryptGenerateSymmetricKey(
				*AES,
				&HANDLE,
				NULL,
				0,
				(PUCHAR)KEY,
				CRYPTO_KEY,
				0
			) != 0
		)
	)
	{
		BCryptCloseAlgorithmProvider(*AES, 0);
		*AES = NULL;
		return (NULL);
	}

	return (HANDLE);
}

static void
	LOCALFUNCTION__AES_FREE(BCRYPT_KEY_HANDLE HANDLE, BCRYPT_ALG_HANDLE AES)
{
	if (HANDLE != NULL)
		BCryptDestroyKey(HANDLE);

	if (AES != NULL)
		BCryptCloseAlgorithmProvider(AES, 0);
}

/* THE GCM DETAILS OF ONE CALL: NONCE, EXTRA CHECKED DATA (AAD) AND TAG */
static void
	LOCALFUNCTION__GCM_INFO(
		BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO *INFO,
		const unsigned char *NONCE,
		const unsigned char *AAD,
		ULONG AAD_SIZE,
		unsigned char *TAG
	)
{
	BCRYPT_INIT_AUTH_MODE_INFO(*INFO);
	INFO->pbNonce = (PUCHAR)NONCE;
	INFO->cbNonce = CRYPTO_NONCE;
	INFO->pbAuthData = (PUCHAR)AAD;
	INFO->cbAuthData = AAD_SIZE;
	INFO->pbTag = TAG;
	INFO->cbTag = CRYPTO_TAG;
}
/* **************************** [^] HELPERS [^] ***************************** */

/* ***************************** [v] SEAL [v] ******************************* */
/*
 * ENCRYPTS SIZE BYTES OF PLAIN INTO OUTPUT (THE SAME SIZE) AND WRITES THE TAG.
 * AAD IS NOT ENCRYPTED BUT CHECKED: OPENING WITH ANOTHER AAD FAILS. 1 = DONE.
 */
static int
	CRYPTO_SEAL(
		const unsigned char *KEY,
		const unsigned char *NONCE,
		const unsigned char *AAD,
		ULONG AAD_SIZE,
		const unsigned char *PLAIN,
		ULONG SIZE,
		unsigned char *OUTPUT,
		unsigned char *TAG
	)
{
	BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO	INFO;
	BCRYPT_ALG_HANDLE						AES;
	BCRYPT_KEY_HANDLE						HANDLE;
	ULONG									DONE;
	int										OK;

	HANDLE = LOCALFUNCTION__AES_KEY(KEY, &AES);

	if (HANDLE == NULL)
		return (0);

	LOCALFUNCTION__GCM_INFO(&INFO, NONCE, AAD, AAD_SIZE, TAG);
	DONE = 0;
	OK = BCryptEncrypt(
		HANDLE,
		(PUCHAR)PLAIN,
		SIZE,
		&INFO,
		NULL,
		0,
		OUTPUT,
		SIZE,
		&DONE,
		0
	) == 0;
	LOCALFUNCTION__AES_FREE(HANDLE, AES);
	return (OK && (DONE == SIZE));
}

/* THE OTHER WAY. 0 = A WRONG KEY, A WRONG AAD OR CHANGED BYTES */
static int
	CRYPTO_OPEN(
		const unsigned char *KEY,
		const unsigned char *NONCE,
		const unsigned char *AAD,
		ULONG AAD_SIZE,
		const unsigned char *SEALED,
		ULONG SIZE,
		unsigned char *OUTPUT,
		const unsigned char *TAG
	)
{
	BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO	INFO;
	BCRYPT_ALG_HANDLE						AES;
	BCRYPT_KEY_HANDLE						HANDLE;
	unsigned char							TAG_COPY[CRYPTO_TAG];
	ULONG									DONE;
	int										OK;

	HANDLE = LOCALFUNCTION__AES_KEY(KEY, &AES);

	if (HANDLE == NULL)
		return (0);

	memcpy(TAG_COPY, TAG, CRYPTO_TAG);
	LOCALFUNCTION__GCM_INFO(&INFO, NONCE, AAD, AAD_SIZE, TAG_COPY);
	DONE = 0;
	OK = BCryptDecrypt(
		HANDLE,
		(PUCHAR)SEALED,
		SIZE,
		&INFO,
		NULL,
		0,
		OUTPUT,
		SIZE,
		&DONE,
		0
	) == 0;
	LOCALFUNCTION__AES_FREE(HANDLE, AES);
	return (OK && (DONE == SIZE));
}
/* ***************************** [^] SEAL [^] ******************************* */

#endif /* !CRYPTO_H */
