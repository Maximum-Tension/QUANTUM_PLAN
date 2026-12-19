/******************************************************************************\
# C - PACK                                       #       Maximum Tension       #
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
|*|                                   PACK                                   |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| PUTS EVERY .svg OF A FOLDER INTO ONE JAVASCRIPT ARRAY OF STRINGS, SORTED |*|
|*| BY NAME: THE BUILT-IN TYPES (TYPES\) BECOME bin\types.js, AND MAKE.bat   |*|
|*| THEN COMPILES IT INTO THE EXE WITH html2c LIKE THE REST OF THE PAGE.     |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [COMMAND LINE]                                                      : *|
|* : 1|                                                                     : *|
|* : 2| pack TYPES qp_builtin_types > bin\types.js                          : *|
|* : 3|                                                                     : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

/* **************************** [v] INCLUDES [v] **************************** */
#include <stdio.h>
/******* "^^^^^^^"
 * FILE	*fopen(const char *, const char *);
 * int	fclose(FILE *);
 * int	fgetc(FILE *);
 * int	printf(const char *, ...);
 * int	fprintf(FILE *, const char *, ...);
 * int	putchar(int);
 */
#include <stdlib.h>
/******* "^^^^^^^^"
 * void	*realloc(void *, size_t);
 * void	free(void *);
 * void	qsort(void *, size_t, size_t, int (*)(const void *, const void *));
 */
#include <string.h>
/******* "^^^^^^^^"
 * size_t	strlen(const char *);
 * int		strcmp(const char *, const char *);
 * char	*strcpy(char *, const char *);
 */

#ifdef _WIN32 /* WINDOWS: FindFirstFile */
#include <windows.h>
/******* "^^^^^^^^^"
 * HANDLE	FindFirstFileA(LPCSTR, LPWIN32_FIND_DATAA);
 * BOOL	FindNextFileA(HANDLE, LPWIN32_FIND_DATAA);
 * BOOL	FindClose(HANDLE);
 */
#else /* !_WIN32 */
#include <dirent.h>
/******* "^^^^^^^^"
 * DIR				*opendir(const char *);
 * struct dirent	*readdir(DIR *);
 * int				closedir(DIR *);
 */
#endif /* _WIN32 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] NAMES [v] ****************************** */
#define PACK_MAX_FILES 4096
#define PACK_MAX_NAME 260

static char	G_NAMES[PACK_MAX_FILES][PACK_MAX_NAME];
static int	G_COUNT;

/* 1 = THE NAME ENDS WITH ".svg" (ANY CASE) */
static int
	IS_SVG(const char *NAME)
{
	size_t	LENGTH;

	LENGTH = strlen(NAME);

	if (LENGTH < 5)
		return (0);

	NAME += LENGTH - 4;
	return (
		(NAME[0] == '.') &&
		((NAME[1] == 's') || (NAME[1] == 'S')) &&
		((NAME[2] == 'v') || (NAME[2] == 'V')) &&
		((NAME[3] == 'g') || (NAME[3] == 'G'))
	);
}

static void
	ADD_NAME(const char *NAME)
{
	if (
		(G_COUNT >= PACK_MAX_FILES) ||
		(strlen(NAME) >= PACK_MAX_NAME) ||
		!IS_SVG(NAME)
	)
		return ;

	strcpy(G_NAMES[G_COUNT], NAME);
	G_COUNT++;
}

static int
	COMPARE_NAMES(const void *A, const void *B)
{
	return (strcmp((const char *)A, (const char *)B));
}

/* EVERY .svg OF THE FOLDER INTO G_NAMES. 0 = THE FOLDER COULD NOT BE READ */
static int
	READ_FOLDER(const char *FOLDER)
{
#ifdef _WIN32 /* WINDOWS */
	WIN32_FIND_DATAA	FOUND;
	HANDLE				SEARCH;
	char				PATTERN[PACK_MAX_NAME * 2];

	snprintf(PATTERN, sizeof(PATTERN), "%s\\*.svg", FOLDER);
	SEARCH = FindFirstFileA(PATTERN, &FOUND);

	if (SEARCH == INVALID_HANDLE_VALUE)
		return (0);

	do
		ADD_NAME(FOUND.cFileName);
	while (FindNextFileA(SEARCH, &FOUND));

	FindClose(SEARCH);
#else /* !_WIN32 */
	DIR				*SEARCH;
	struct dirent	*FOUND;

	SEARCH = opendir(FOLDER);

	if (SEARCH == NULL)
		return (0);

	while ((FOUND = readdir(SEARCH)) != NULL)
		ADD_NAME(FOUND->d_name);

	closedir(SEARCH);
#endif /* _WIN32 */
	qsort(G_NAMES, (size_t)G_COUNT, PACK_MAX_NAME, &COMPARE_NAMES);
	return (1);
}
/* ***************************** [^] NAMES [^] ****************************** */

/* ***************************** [v] WRITE [v] ****************************** */
/* ONE FILE AS A JAVASCRIPT STRING: QUOTES, BACKSLASHES AND LINES ESCAPED */
static int
	WRITE_STRING(const char *PATH)
{
	FILE	*FILE_IN;
	int		C;

	FILE_IN = fopen(PATH, "rb");

	if (FILE_IN == NULL)
		return (0);

	putchar('"');

	while ((C = fgetc(FILE_IN)) != EOF)
	{
		if (C == '\r')
			continue ;

		if (C == '\n')
			printf("\\n");
		else if ((C == '"') || (C == '\\'))
			printf("\\%c", C);
		else if (C == '\t')
			printf("\\t");
		else if (C == '<')
			printf("\\x3C"); /* "</script>" CAN NOT END THE PAGE'S SCRIPT */
		else
			putchar(C);
	}

	putchar('"');
	fclose(FILE_IN);
	return (1);
}

int
	main(int ARGC, char **ARGV)
{
	char	PATH[PACK_MAX_NAME * 2];
	int		INDEX;

	if (ARGC < 3)
	{
		fprintf(stderr, "usage: %s <folder> <variable>\n", ARGV[0]);
		return (1);
	}

	if (!READ_FOLDER(ARGV[1]))
	{
		fprintf(stderr, "pack: cannot read %s\n", ARGV[1]);
		return (1);
	}

	printf("var\t\t%s = [\n", ARGV[2]);

	for (INDEX = 0; INDEX < G_COUNT; INDEX++)
	{
#ifdef _WIN32 /* WINDOWS */
		snprintf(PATH, sizeof(PATH), "%s\\%s", ARGV[1], G_NAMES[INDEX]);
#else /* !_WIN32 */
		snprintf(PATH, sizeof(PATH), "%s/%s", ARGV[1], G_NAMES[INDEX]);
#endif /* _WIN32 */
		printf("\t");

		if (!WRITE_STRING(PATH))
		{
			fprintf(stderr, "pack: cannot open %s\n", PATH);
			return (1);
		}

		if (INDEX + 1 < G_COUNT)
			printf(",");

		printf("\n");
	}

	printf("];\n");
	return (0);
}
/* ***************************** [^] WRITE [^] ****************************** */
