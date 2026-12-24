/* ---------------------------------------------------------------------------
 * wv_unpack.inl - the library's own JavaScript, taken out of its packing
 *
 * What the library runs inside a page is 300 KB of text. An exe carries less
 * than a third of that: tools/html2c -pack makes wv_guest_js.h,
 * wv_legacy_js.h and wv_webkit_js.h out of the files in webview/js/, and
 * webview_js() gives such a text back, letter for letter. It takes 2 or 3 ms,
 * once, and only for a script that is needed.
 *
 * HOW IT WORKS
 *
 *   The text is a row of letters and repeats, where a repeat says "the 14
 *   letters that stood here 512 letters ago". All of it is told by answering
 *   yes or no: is a repeat next? is its length longer than 2? and so on.
 *
 *   For every question there is a chance of a yes, which starts at one half
 *   and moves a little towards each answer that comes. An answer that was
 *   likely costs much less than a bit: all of them together are one long
 *   number between 0 and 1, and each answer picks a part of what is left of
 *   that range, a large part if it was likely (arithmetic coding).
 *
 *   The packer sees the same text and learns the same chances, so none of
 *   them has to be stored. It asks in the same order: pack() in html2c.c.
 *
 * Included by webview.h. Not meant to be compiled on its own.
 * -------------------------------------------------------------------------*/

/* the chance of a yes to each question, in 65536ths */
struct webview_chances {
  unsigned short repeat[4];       /* a repeat? By what the last two were */
  unsigned short again;           /* from as far back as the one before? */
  unsigned short length[2][32];   /* how many bits its length has, */
  unsigned short length_top[2][32][3]; /* ...and the first two of them */
  unsigned short distance[3][32]; /* how far back, by the length */
  unsigned short distance_top[32][3];
  unsigned short letter[256][256]; /* by the letter before it */
};

struct webview_unpacker {
  const unsigned char *next;
  unsigned int low, high; /* what is left of the range */
  unsigned int number;    /* where in it the packed number is */
  struct webview_chances chances;
};

static int webview_unpack_yes(struct webview_unpacker *u,
                              unsigned short *chance) {
  unsigned int range = u->high - u->low;
  unsigned int middle = u->low + (range >> 16) * *chance +
                        (((range & 0xffff) * *chance) >> 16);
  int yes = (u->number <= middle);
  if (yes) {
    u->high = middle;
    *chance += (65535 - *chance) >> 4;
  } else {
    u->low = middle + 1;
    *chance -= *chance >> 4;
  }
  while (((u->low ^ u->high) >> 24) == 0) { /* the first byte is settled */
    u->low <<= 8;
    u->high = (u->high << 8) | 255;
    u->number = (u->number << 8) | *u->next++;
  }
  return yes;
}

/* 1 or more: how many bits it has after its first, then those bits. The two
   highest are worth learning, the others are as good as random. */
static int webview_unpack_number(struct webview_unpacker *u,
                                 unsigned short *bits,
                                 unsigned short (*top)[3]) {
  int value = 1;
  int n = 0;
  int i;
  while (webview_unpack_yes(u, &bits[n])) {
    n++;
  }
  for (i = 0; i < n; i++) {
    unsigned short even = 32768;
    unsigned short *chance = (i == 0)   ? &top[n][0]
                             : (i == 1) ? &top[n][1 + (value & 1)]
                                        : &even;
    value = value * 2 + webview_unpack_yes(u, chance);
  }
  return value;
}

/* malloc'ed, or NULL when there is no memory */
static char *webview_unpack(const unsigned char *packed) {
  int size = (packed[0] << 16) | (packed[1] << 8) | packed[2];
  struct webview_unpacker *u =
      (struct webview_unpacker *)malloc(sizeof(struct webview_unpacker));
  char *text = (char *)malloc((size_t)size + 1);
  struct webview_chances *c;
  size_t i;
  int distance = 1;
  int before = 0; /* what the last two were, a repeat is a 1 */
  int at = 0;
  if ((u == NULL) || (text == NULL)) {
    free(u);
    free(text);
    return NULL;
  }
  c = &u->chances;
  for (i = 0; i < sizeof(*c) / sizeof(unsigned short); i++) {
    ((unsigned short *)c)[i] = 32768;
  }
  u->low = 0;
  u->high = 0xffffffff;
  u->number = 0;
  u->next = packed + 3;
  for (i = 0; i < 4; i++) {
    u->number = (u->number << 8) | *u->next++;
  }
  while (at < size) {
    if (webview_unpack_yes(u, &c->repeat[before])) {
      int again = webview_unpack_yes(u, &c->again);
      int length =
          webview_unpack_number(u, c->length[again], c->length_top[again]) + 1;
      if (!again) {
        distance = webview_unpack_number(
            u, c->distance[(length < 4) ? length - 2 : 2], c->distance_top);
      }
      for (; length > 0; length--, at++) {
        text[at] = text[at - distance];
      }
      before = (before * 2 + 1) & 3;
    } else { /* a letter, from its highest bit to its lowest */
      unsigned short *chance =
          c->letter[(at > 0) ? (unsigned char)text[at - 1] : 0];
      int letter = 1;
      while (letter < 256) {
        letter = letter * 2 + webview_unpack_yes(u, &chance[letter]);
      }
      text[at++] = (char)(letter & 255);
      before = (before * 2) & 3;
    }
  }
  text[size] = '\0';
  free(u);
  return text;
}

/* The text of one of the packed scripts, WEBVIEW_JS_GUEST_HOST for example.
   It stays unpacked until the program ends, as every page needs it again.
   A header made without -pack holds the text itself, which is fine too. */
static const char *webview_js(const unsigned char *packed) {
  static struct webview_script {
    const unsigned char *packed;
    char *text;
    struct webview_script *next;
  } *known = NULL;
  struct webview_script *s;
  if (packed[0] >= 32) { /* a letter; packed, it is the size, up to 2 MB */
    return (const char *)packed;
  }
  for (s = known; s != NULL; s = s->next) {
    if (s->packed == packed) {
      return s->text;
    }
  }
  s = (struct webview_script *)malloc(sizeof(struct webview_script));
  if (s != NULL) {
    s->packed = packed;
    s->text = webview_unpack(packed);
    s->next = known;
    if (s->text != NULL) {
      known = s;
      return s->text;
    }
    free(s);
  }
  return ""; /* no memory */
}
