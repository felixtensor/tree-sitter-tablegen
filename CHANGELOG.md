# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> **0.x parse-tree stability.** Before 1.0 the parse-tree (AST) shape is not
> guaranteed stable across releases. Any change that alters the shape of the
> tree — even when the input still parses without error — is called out in a
> dedicated **Breaking AST changes** subsection so query and binding consumers
> can audit it.

## [Unreleased]

## [0.2.0] - 2026-12-02

Full alignment with upstream LLVM `TGLexer.cpp` / `TGParser.cpp`, complete AST
named fields, 6-query editor suite, contract documentation, and `tree-sitter`
0.27.2 binding refresh (1,133/1,133 upstream MLIR/LLVM/Clang/LLDB `.td` files
parse with 0 errors).

### Breaking AST changes
- **grammar:** add semantic `field(...)` names across declarations, statements,
  templates, types, values, ranges, slices, and bang operator calls (see
  `docs/ARCHITECTURE.md`).
- **grammar:** wrap `{ ... }` bodies of `foreach_statement`, `if_statement`,
  and `let_statement` in a named `block` node so statement fields stay
  single-valued and `then`/`else` branches fold independently.
- **grammar:** make `type` directly recursive (`list<field('element', $.type)>`)
  so nested `list<bits<8>>` and `list<list<int>>` never leak inner fields into
  outer `type` nodes.
- **grammar:** align record and control-flow bodies strictly with `TGParser`:
  remove `foreach_statement`/`if_statement` from `_body_item`, tighten
  `foreach`/`if`/`let ... in` bodies to `_top_level_item`, require
  `parent_class_list` on `defm_definition`, and restrict bodyless `;`
  `multiclass_definition` to forms with `parent_class_list`.
- **queries:** converge highlight captures to 19 standard captures plus 5
  documented editor extensions (replacing `@field` → `@variable.parameter`,
  `@property.special` → `@property.builtin`, `@keyword.modifier` → `@keyword`).

### Added
- **grammar:** support `!switch` (`switch_operator_call`, `switch_clause`) and
  zero-argument bang operator calls (e.g. `!instances<Foo>()`).
- **scanner:** add arbitrary-depth nested `/* ... */` block comments and
  line-start preprocessor directives (`#define`, `#ifdef`, `#ifndef`, `#else`,
  `#endif`) in `extras`.
- **grammar:** declare the 26 global reserved keywords from
  `TGLexer::LexIdentifier()`.
- **queries:** ship `queries/tags.scm`, `queries/folds.scm`, and
  `queries/indents.scm`, declare query paths in `tree-sitter.json`, and add the
  `test/highlight/` assertion suite covering 100% of highlight captures.
- **docs:** add `docs/ARCHITECTURE.md`, `docs/QUERIES.md`, and `CHANGELOG.md`.
- **ci:** add query compilation, `tree-sitter tags`, `highlight --check`
  5-capture allowlist, and `folds`/`indents` smoke gates.

### Fixed
- **scanner:** add `ERROR_SENTINEL` guard at scanner entry to prevent external
  tokens from firing during error recovery; fix `-Wconversion` warning.
- **scanner:** scan `_string_content` before comments so `//` and `/* ... */`
  inside strings are never hijacked as comments.
- **scanner/grammar:** allow leading-digit identifiers (`0DTensorOf`, `0X10`,
  `3rdClass`) in every identifier position and restrict hex/binary bailout to
  lowercase `0x`/`0b`.
- **grammar:** allow `dump_statement` inside `multiclass_definition` bodies.
- **grammar:** generalize `range_piece` to `_value` expressions and eliminate
  the `foreach` GLR conflict.
- **grammar:** fix expression precedence for DAG operator suffixes
  (`(P[0] GPR:$val)`) and paste expressions (`(foo#bar $a)`), and add
  `ParseNameMode` handling for `object_name`.
- **grammar:** handle `append` and `prepend` as contextual keywords in `let`
  statements so fields named `append`/`prepend` parse cleanly.
- **queries:** fix `queries/locals.scm` scopes (`if_statement`, `block`) and
  field-qualify definitions to prevent RHS mis-tagging; add `let_item` to MLIR
  ODS `@property.builtin` overrides.

### Changed
- **bindings:** refresh all 7 language bindings for `tree-sitter` 0.27.2
  (`Cargo.toml` edition 2024, Rust doctest with valid TableGen code, and
  Node/Python/Swift/Zig/CMake/Makefile template updates).

## [0.1.0] - 2026-04-21

### Added
- Initial TableGen grammar, stateless external scanner (`code_chunk`,
  `leading_digit_ident`), corpus tests, 160 bundled MLIR/LLVM examples, initial
  `highlights.scm`/`injections.scm`/`locals.scm`, and 7 language bindings.
