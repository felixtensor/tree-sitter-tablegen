# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-02

### Breaking Changes

- **Complete AST `field(...)` contract**: added semantic field names across all
  declarations, statements, templates, types, values, ranges, slices, and bang operator
  calls (see `docs/ARCHITECTURE.md`).
- **New `block` node**: `{ ... }` bodies of `foreach_statement`, `if_statement`, and
  `let_statement` now wrap statements in a named `block` node, keeping statement fields
  single-valued and enabling independent folding of `then` and `else` branches.
- **Direct-recursive `type` node**: removed the hidden `_type` indirection so nested
  `list<bits<8>>` and `list<list<int>>` produce nested `(type element: (type ...))`
  without leaking inner `size:` fields to outer types.
- **Strict `TGParser.cpp` grammar alignment**:
  - Removed `foreach_statement` and `if_statement` from record `_body_item`.
  - Tightened `foreach`/`if`/`let ... in` bodies to `_top_level_item` (removing
    `field_declaration` and `let_assignment`).
  - Required `parent_class_list` on `defm_definition`.
  - Restricted bodyless `;` `multiclass_definition` to forms with `parent_class_list`.
- **Highlight capture convergence**: replaced `@field` → `@variable.parameter`,
  `@property.special` → `@property.builtin`, and `@keyword.modifier` → `@keyword`,
  limiting non-standard captures to the 5 allowlisted editor extensions.

### Added

- `!switch` bang operator (`switch_operator_call` and `switch_clause`).
- Arbitrary-depth nested `/* ... */` block comments in the external scanner.
- Line-start preprocessor directives (`#define`, `#ifdef`, `#ifndef`, `#else`, `#endif`)
  scanned in `src/scanner.c` and placed in `extras` so they work in any token gap.
- Global 26-keyword `reserved` table matching `TGLexer::LexIdentifier()`.
- Complete 6-query suite: added `queries/tags.scm`, `queries/folds.scm`, and
  `queries/indents.scm`, and declared query paths in `tree-sitter.json`.
- `test/highlight/` assertion suite covering 100% of captures in `queries/highlights.scm`.
- Contract documentation (`docs/ARCHITECTURE.md`, `docs/QUERIES.md`, `CHANGELOG.md`).
- CI query gates for all 6 queries, `tree-sitter tags`, `tree-sitter highlight --check`
  allowlist enforcement, and `folds`/`indents` smoke checks.

### Fixed

- Added `ERROR_SENTINEL` guard at the entry of `src/scanner.c` to prevent spurious
  external tokens during error recovery.
- Moved `_string_content` into `src/scanner.c` before comment scanning so `"// ..."` and
  `"/* ... */"` inside string literals are never hijacked as comments.
- Allowed leading-digit identifiers (`0DTensorOf`, `1DTensorOf`, `0X10`) in every
  identifier position and restricted hex/binary integer bailout to lowercase `0x`/`0b`.
- Added `dump_statement` inside `multiclass_definition` bodies and allowed
  zero-argument bang operator calls (e.g., `!instances<Foo>()`).
- Generalized `range_piece` to arbitrary `_value` expressions and eliminated the
  `foreach` GLR conflict.
- Fixed expression precedence for DAG operator suffixes (`(P[0] GPR:$v)`) and paste
  expressions (`(foo#bar $a)`), with `ParseNameMode` handling for `object_name`.
- Handled `append` and `prepend` as contextual keywords in `let` statements so fields
  named `append`/`prepend` parse cleanly.
- Fixed `queries/locals.scm` scopes (`if_statement`, `block`) and field-qualified
  definitions to prevent RHS identifier mis-tagging.

### Changed

- Refreshed language bindings to align with `tree-sitter` 0.27.2 (`Cargo.toml`
  edition 2024, Rust doctest with valid TableGen input, Node/Python/Swift/Zig/Makefile
  template updates).

## [0.1.0] - 2026-04-21

### Added

- Initial TableGen grammar, stateless external scanner (`code_chunk`,
  `leading_digit_ident`), corpus test suite, 160 bundled MLIR/LLVM examples, initial
  `highlights.scm`/`injections.scm`/`locals.scm`, and 7 language bindings.
