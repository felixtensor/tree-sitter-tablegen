#include "tree_sitter/parser.h"
#include <string.h>
#include <wctype.h>

enum TokenType {
  CODE_CHUNK,
  STRING_CONTENT,
  LEADING_DIGIT_IDENT,
  BLOCK_COMMENT,
  PREPROC_DEFINE,
  PREPROC_IFDEF,
  PREPROC_IFNDEF,
  PREPROC_ELSE,
  PREPROC_ENDIF,
  ERROR_SENTINEL,
};

static inline bool is_ident_continue(int32_t c) {
  return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') ||
         (c >= '0' && c <= '9') || c == '_';
}

static inline bool is_ident_start(int32_t c) {
  return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || c == '_';
}

static inline void advance(TSLexer *lexer) { lexer->advance(lexer, false); }

// Scan raw text inside `[{ ... }]` until `$<id>` or `}]`.
// A bare `$` not followed by an identifier char (e.g. `$._`) stays in the
// chunk.
static bool scan_code_chunk(TSLexer *lexer) {
  bool consumed_any = false;
  while (!lexer->eof(lexer)) {
    if (lexer->lookahead == '$') {
      lexer->mark_end(lexer);
      advance(lexer);
      if (is_ident_continue(lexer->lookahead)) {
        if (consumed_any) {
          lexer->result_symbol = CODE_CHUNK;
          return true;
        }
        return false;
      }
      consumed_any = true;
      lexer->mark_end(lexer);
      continue;
    }
    if (lexer->lookahead == '}') {
      lexer->mark_end(lexer);
      advance(lexer);
      if (lexer->lookahead == ']') {
        if (consumed_any) {
          lexer->result_symbol = CODE_CHUNK;
          return true;
        }
        return false;
      }
      consumed_any = true;
      lexer->mark_end(lexer);
      continue;
    }
    advance(lexer);
    consumed_any = true;
    lexer->mark_end(lexer);
  }

  if (consumed_any) {
    lexer->result_symbol = CODE_CHUNK;
    return true;
  }
  return false;
}

// Consume `[^"\\\r\n]+` without skipping whitespace so `//` and `/*` inside
// string literals are never hijacked as comments by `extras`.
static bool scan_string_content(TSLexer *lexer) {
  bool consumed_any = false;
  while (!lexer->eof(lexer) && lexer->lookahead != '"' &&
         lexer->lookahead != '\\' && lexer->lookahead != '\n' &&
         lexer->lookahead != '\r') {
    advance(lexer);
    consumed_any = true;
  }
  if (consumed_any) {
    lexer->mark_end(lexer);
    lexer->result_symbol = STRING_CONTENT;
    return true;
  }
  return false;
}

// Match `TGLexer::prepIsDirective()` trailing boundary: EOF, whitespace, or
// comment start (`//`, `/*`).
static bool is_preproc_boundary(TSLexer *lexer) {
  if (lexer->eof(lexer)) {
    return true;
  }
  int32_t c = lexer->lookahead;
  if (c == ' ' || c == '\t' || c == '\r' || c == '\n') {
    return true;
  }
  if (c == '/') {
    advance(lexer);
    return lexer->lookahead == '/' || lexer->lookahead == '*';
  }
  return false;
}

// Match line-start `#define`, `#ifdef`, `#ifndef`, `#else`, `#endif`.
static bool scan_preprocessor_directive(TSLexer *lexer,
                                        const bool *valid_symbols) {
  if (lexer->lookahead != '#') {
    return false;
  }
  advance(lexer);

  char buf[8];
  unsigned len = 0;
  while (!lexer->eof(lexer) && is_ident_continue(lexer->lookahead)) {
    if (len < sizeof(buf) - 1) {
      buf[len] = (char)lexer->lookahead;
    }
    len++;
    advance(lexer);
  }
  if (len >= sizeof(buf)) {
    return false;
  }
  buf[len] = '\0';

  TSSymbol token;
  if (len == 6 && memcmp(buf, "define", 6) == 0) {
    token = PREPROC_DEFINE;
  } else if (len == 5 && memcmp(buf, "ifdef", 5) == 0) {
    token = PREPROC_IFDEF;
  } else if (len == 6 && memcmp(buf, "ifndef", 6) == 0) {
    token = PREPROC_IFNDEF;
  } else if (len == 4 && memcmp(buf, "else", 4) == 0) {
    token = PREPROC_ELSE;
  } else if (len == 5 && memcmp(buf, "endif", 5) == 0) {
    token = PREPROC_ENDIF;
  } else {
    return false;
  }

  if (!valid_symbols[token]) {
    return false;
  }

  lexer->mark_end(lexer);
  if (!is_preproc_boundary(lexer)) {
    return false;
  }

  lexer->result_symbol = token;
  return true;
}

// Match arbitrary-depth nested `/* ... */` (`TGLexer::SkipCComment()`).
static bool scan_block_comment(TSLexer *lexer) {
  if (lexer->lookahead != '/') {
    return false;
  }
  advance(lexer);
  if (lexer->lookahead != '*') {
    return false;
  }
  advance(lexer);

  unsigned depth = 1;
  while (!lexer->eof(lexer)) {
    if (lexer->lookahead == '/') {
      advance(lexer);
      if (lexer->lookahead == '*') {
        advance(lexer);
        depth++;
      }
    } else if (lexer->lookahead == '*') {
      advance(lexer);
      if (lexer->lookahead == '/') {
        advance(lexer);
        depth--;
        if (depth == 0) {
          lexer->mark_end(lexer);
          lexer->result_symbol = BLOCK_COMMENT;
          return true;
        }
      }
    } else {
      advance(lexer);
    }
  }
  return false;
}

// Match `[0-9]+[A-Za-z_][A-Za-z0-9_]*`. Per `TGLexer::LexNumber()`, only
// lowercase `0x`/`0b` introduce hex/binary integers; `0X...`/`0B...` are
// idents.
static bool scan_leading_digit_ident(TSLexer *lexer) {
  if (lexer->lookahead < '0' || lexer->lookahead > '9') {
    return false;
  }
  bool first_zero = lexer->lookahead == '0';
  advance(lexer);
  if (first_zero && (lexer->lookahead == 'x' || lexer->lookahead == 'b')) {
    return false;
  }
  while (lexer->lookahead >= '0' && lexer->lookahead <= '9') {
    advance(lexer);
  }
  if (!is_ident_start(lexer->lookahead)) {
    return false;
  }
  while (is_ident_continue(lexer->lookahead)) {
    advance(lexer);
  }
  lexer->mark_end(lexer);
  lexer->result_symbol = LEADING_DIGIT_IDENT;
  return true;
}

void *tree_sitter_tablegen_external_scanner_create(void) { return NULL; }

void tree_sitter_tablegen_external_scanner_destroy(void *payload) {
  (void)payload;
}

unsigned tree_sitter_tablegen_external_scanner_serialize(void *payload,
                                                         char *buffer) {
  (void)payload;
  (void)buffer;
  return 0;
}

void tree_sitter_tablegen_external_scanner_deserialize(void *payload,
                                                       const char *buffer,
                                                       unsigned length) {
  (void)payload;
  (void)buffer;
  (void)length;
}

bool tree_sitter_tablegen_external_scanner_scan(void *payload, TSLexer *lexer,
                                                const bool *valid_symbols) {
  (void)payload;

  // Bail out during error recovery (when all external tokens are marked valid).
  if (valid_symbols[ERROR_SENTINEL]) {
    return false;
  }

  // Raw content tokens: never skip whitespace or scan comments/directives.
  if (valid_symbols[CODE_CHUNK]) {
    return scan_code_chunk(lexer);
  }
  if (valid_symbols[STRING_CONTENT]) {
    return scan_string_content(lexer);
  }

  // Skip leading whitespace while tracking `FileOrLineStart`.
  bool at_line_start = (lexer->get_column(lexer) == 0);
  while (!lexer->eof(lexer) && iswspace((wint_t)lexer->lookahead)) {
    if (lexer->lookahead == '\n' || lexer->lookahead == '\r') {
      at_line_start = true;
    }
    lexer->advance(lexer, true);
  }

  if (at_line_start && lexer->lookahead == '#') {
    return scan_preprocessor_directive(lexer, valid_symbols);
  }
  if (valid_symbols[BLOCK_COMMENT] && lexer->lookahead == '/') {
    return scan_block_comment(lexer);
  }
  if (valid_symbols[LEADING_DIGIT_IDENT] && lexer->lookahead >= '0' &&
      lexer->lookahead <= '9') {
    return scan_leading_digit_ident(lexer);
  }

  return false;
}
