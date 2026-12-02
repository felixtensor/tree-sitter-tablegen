#include "tree_sitter/parser.h"
#include <wctype.h>

enum TokenType {
  CODE_CHUNK,
  STRING_CONTENT,
  LEADING_DIGIT_IDENT,
  BLOCK_COMMENT,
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

static bool scan_code_chunk(TSLexer *lexer) {
  // Scan chunk content until `$<id>` (variable substitution) or
  // `}]` (end of code literal, matched as a combined token by the CFG).
  // A bare `$` not followed by an identifier char is part of the chunk
  // (e.g. `$._` literal text in op assembly format).
  bool consumed_any = false;
  while (!lexer->eof(lexer)) {
    if (lexer->lookahead == '$') {
      // Peek without consuming: only stop if it begins a substitution.
      lexer->mark_end(lexer);
      advance(lexer);
      int32_t after = lexer->lookahead;
      if (is_ident_continue(after)) {
        // Real substitution boundary — emit chunk so far.
        if (consumed_any) {
          lexer->result_symbol = CODE_CHUNK;
          return true;
        }
        return false;
      }
      // Bare `$` — include it and keep scanning.
      consumed_any = true;
      lexer->mark_end(lexer);
      continue;
    }
    if (lexer->lookahead == '}') {
      lexer->mark_end(lexer);
      advance(lexer);
      if (lexer->lookahead == ']') {
        // `}]` closes the block — stop chunk here.
        if (consumed_any) {
          lexer->result_symbol = CODE_CHUNK;
          return true;
        }
        return false;
      }
      // Bare `}` inside code — include it in the chunk.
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

static bool scan_string_content(TSLexer *lexer) {
  // Do not skip whitespace. Consume `[^"\\\r\n]+` so comment delimiters
  // (`//`, `/*`) inside string literals are never hijacked by extras.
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

static bool scan_block_comment(TSLexer *lexer) {
  // Matches `TGLexer::SkipCComment()`: arbitrary-depth nested `/* ... */`.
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

static bool scan_leading_digit_ident(TSLexer *lexer) {
  // Leading-digit identifier: `[0-9]+[A-Za-z_][A-Za-z0-9_]*`.
  // Emitted only here because tree-sitter's built-in lexer can't outrank
  // `integer_literal` (whose precedence wins ties) without losing on hex/bin
  // tokens. We require at least one digit followed by a letter/underscore
  // before committing, so plain numeric tokens stay with `integer_literal`.
  if (lexer->lookahead < '0' || lexer->lookahead > '9') {
    return false;
  }
  bool first_zero = lexer->lookahead == '0';
  advance(lexer);
  if (first_zero && (lexer->lookahead == 'x' || lexer->lookahead == 'X' ||
                     lexer->lookahead == 'b' || lexer->lookahead == 'B')) {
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

  // 1. Error recovery guard: never emit external tokens during recovery.
  if (valid_symbols[ERROR_SENTINEL]) {
    return false;
  }

  // 2. Inside `[{ ... }]` code literals: never skip whitespace or scan extras.
  if (valid_symbols[CODE_CHUNK]) {
    return scan_code_chunk(lexer);
  }

  // 3. Inside `"..."` string literals: never skip whitespace or scan comments.
  if (valid_symbols[STRING_CONTENT]) {
    return scan_string_content(lexer);
  }

  // 4. Skip whitespace for regular external tokens.
  while (!lexer->eof(lexer) && iswspace((wint_t)lexer->lookahead)) {
    lexer->advance(lexer, true);
  }

  // 5. Nested block comment `/* ... */`.
  if (valid_symbols[BLOCK_COMMENT] && lexer->lookahead == '/') {
    return scan_block_comment(lexer);
  }

  // 6. Leading-digit identifier `[0-9]+[A-Za-z_][A-Za-z0-9_]*`.
  if (valid_symbols[LEADING_DIGIT_IDENT] && lexer->lookahead >= '0' &&
      lexer->lookahead <= '9') {
    return scan_leading_digit_ident(lexer);
  }

  return false;
}
