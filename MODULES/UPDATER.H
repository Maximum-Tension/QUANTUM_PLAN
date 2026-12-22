/******************************************************************************\
# H - UPDATER                                    #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/11/27 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - GPL-3.0   :: Update - 2026/12/22 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/

/*
# THE GITHUB RELEASE AUTO UPDATER, FOR ANY WINDOWS EXE. IT ONLY RUNS WHEN THE
# APP IS STARTED, BEFORE IT DOES ANYTHING ELSE, NEVER WHILE IT RUNS:
# 1. THE APP ASKS GITHUB FOR THE LATEST RELEASE OF UPDATER_REPO. IT UPDATES
#    WHEN THE SHA-256 GITHUB GIVES FOR THAT RELEASE'S UPDATER_ASSET IS NOT THE
#    SHA-256 OF THE RUNNING EXE AND THE RELEASE IS NEWER: NOT AN OLDER DATE
#    THAN UPDATER_VERSION, AND PUBLISHED AFTER THIS EXE WAS BUILT (SO TWO
#    RELEASES ON ONE DAY WORK, AND A NEWER BUILD STAYS EVEN WHEN ITS
#    UPDATER_VERSION WAS NOT CHANGED YET). NO UPDATE: THE APP GOES ON.
# 2. THE NEW EXE IS DOWNLOADED INTO %TMP% AND ITS SHA-256 IS CHECKED AGAINST
#    THE SAME DIGEST AGAIN. A WRONG OR MISSING DIGEST MEANS NO UPDATE.
# 3. THE RUNNING EXE MOVES ITSELF INTO %TMP% ("APP-OLD-...EXE"), THE NEW EXE
#    TAKES ITS NAME AND IS STARTED WITH UPDATER_FLAG AND THE SAME ARGUMENTS,
#    AND THIS ONE CLOSES.
# 4. THE NEW ONE DELETES THE OLD ONE IN %TMP% (UPDATER_CLEAN) AND GOES ON.
# WHEN IT TAKES LONGER THAN A MOMENT, A SMALL WINDOW SAYS WHAT HAPPENS;
# CLOSING IT SKIPS THE UPDATE THIS TIME. TWO SAFETY RULES: A RELEASE WITH AN
# OLDER DATE THAN UPDATER_VERSION IS NEVER INSTALLED, AND AN EXE NEXT TO
# UPDATER_SOURCE_MARK (A TEST BUILD IN THE SOURCE FOLDER) NEVER UPDATES. NO
# NETWORK, A RATE LIMIT, A FOLDER IT CAN NOT WRITE TO OR ANY ERROR: THE APP
# JUST GOES ON AS IT IS.
#
# IN MAIN(), BEFORE ANYTHING ELSE:
#     UPDATER_CLEAN(UPDATED); (UPDATED: UPDATER_FLAG IS ON THE COMMAND LINE)
#     if (!UPDATED && !NO_UPDATE && UPDATER_AT_START())
#         return (0);
# LINK: -lwinhttp -lcomctl32 -lgdi32 -luser32 (bcrypt.dll IS LOADED BY NAME)
*/

#ifndef UPDATER_H
#define UPDATER_H

/* **************************** [v] INCLUDES [v] **************************** */
#include <stddef.h>
/******* """"""""""
 * typedef	size_t;
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* [v] %%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%% /!\ IMPORTANT /!\ */
/*
# THE SETTINGS OF YOUR APP. CHANGE THEM HERE, OR GIVE THEM TO THE COMPILER
# (-DUPDATER_NAME=\"MYAPP\" ...) OR DEFINE THEM BEFORE THIS FILE IS INCLUDED.
# UPDATER_VERSION IS USUALLY THE VERSION TEXT OF YOUR VERSION.H.
*/
#ifndef UPDATER_REPO
#define UPDATER_REPO L"Maximum-Tension/QUANTUM_PLAN" /* GITHUB OWNER/REPO */
#endif /* !UPDATER_REPO */

#ifndef UPDATER_NAME
#define UPDATER_NAME "QUANTUM_PLAN" /* WINDOW TITLE, TEMP FILE NAMES */
#endif /* !UPDATER_NAME */

#ifndef UPDATER_VERSION
/*
# THE SAME DATE AS RESOURCES\VERSIONINFO.RC (WHICH CAN NOT INCLUDE A HEADER):
# CHANGE BOTH FOR A NEW RELEASE.
*/
#define UPDATER_VERSION "20.26.12.22" /* THIS EXE: YY.YY.MM.DD (ITS DAY) */
#endif /* !UPDATER_VERSION */

#ifndef UPDATER_ASSET
#ifdef _WIN64
#define UPDATER_ASSET "QUANTUM_PLAN.exe" /* THE RELEASE FILE IT BECOMES */
#else /* !_WIN64 */
#define UPDATER_ASSET "QUANTUM_PLAN32.exe" /* 32-BIT STAYS 32-BIT */
#endif /* _WIN64 */
#endif /* !UPDATER_ASSET */

#ifndef UPDATER_SOURCE_MARK
/* MAKE.BAT PUTS THE EXE IN BIN\ (MAKE32.BAT IN BIN32\), NEXT TO THE SOURCE */
#define UPDATER_SOURCE_MARK L"..\\SHARED\\COMMON.H"
#endif /* !UPDATER_SOURCE_MARK */

#ifndef UPDATER_FLAG
#define UPDATER_FLAG L"-updated" /* THE NEW EXE IS STARTED WITH THIS */
#endif /* !UPDATER_FLAG */
/* [^] %%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%% /!\ IMPORTANT /!\ */

/* BEFORE ANYTHING ELSE. 1 = THE NEW EXE RUNS NOW: RETURN FROM MAIN() AT ONCE */
extern int	UPDATER_AT_START(void);
/*
# DELETES THE OLD EXE AN UPDATE LEFT IN %TMP%, IN THE BACKGROUND. UPDATED 1:
# IT JUST HAPPENED, SO IT TRIES FOR A FEW SECONDS (THE OLD ONE IS CLOSING).
*/
extern void	UPDATER_CLEAN(int UPDATED);
/*
# ONLY LOOKS, FOR A "CHECK FOR UPDATES" BUTTON; IT NEVER INSTALLS ANYTHING.
# THE UPDATE ITSELF STILL HAPPENS AT THE NEXT START. TAKES A FEW SECONDS:
# CALL IT FROM A THREAD. TAG GETS THE RELEASE NAME.
# 1 = A NEWER RELEASE, 2 = A NEWER RELEASE THIS EXE NEVER INSTALLS (THE
# SOURCE FOLDER, OR A FOLDER IT CAN NOT WRITE), 0 = NOTHING NEWER, OR NO
# ANSWER FROM GITHUB.
*/
extern int	UPDATER_CHECK(char *TAG, size_t TAG_CAP);

#endif /* !UPDATER_H */
