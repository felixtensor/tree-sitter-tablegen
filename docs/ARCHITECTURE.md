# Architecture

Design decisions, public CST/AST contracts, and contributor gates for `tree-sitter-tablegen`.
This document is a reference contract aligned with upstream LLVM `TGLexer.cpp` and `TGParser.cpp`,
not a changelog or status report.

## Public AST Surface

These named nodes and `field(...)` names form the contract consumed by queries, editors,
and bindings. **Do not rename or remove them without explicit review.** Helper rules
prefixed with `_` are implementation detail and excluded from this surface.

> **Field cardinality:** Fields marked `[*]` or `[+]` are repeated; consumers must iterate
> them with `children_by_field_name(...)`. Fields typed as `_value` (`value:`, `condition:`,
> `left:`, `right:`, `start:`, `end:`, `argument:`) can also emit a base value node followed
> by one or more `value_suffix_*` siblings (`x{0}`, `x[0]`, `x.field`), so callers handling
> suffixed expressions should likewise use `children_by_field_name(...)`.

### Directives & Top-Level Declarations

| Node | Fields (`name: rule [cardinality]`) | Example |
| --- | --- | --- |
| `source_file` | *(top-level items)* | — |
| `include_directive` | `path: string_literal [1]` | `include "mlir/IR/OpBase.td"` |
| `preprocessor_directive` | `name: macro_name [?]` (`#define`/`#ifdef`/`#ifndef`) | `#ifdef OP_BASE` / `#endif` |
| `class_definition` | `name: identifier [1]`, `parameters: template_parameters [?]`, `parents: parent_class_list [?]`, `body: body [1]` | `class Foo<int x> : Bar<x> { ... }` |
| `def_definition` | `name: object_name [?]`, `parents: parent_class_list [?]`, `body: body [1]` | `def MyOp : Op<"foo"> { ... }` |
| `defm_definition` | `name: object_name [?]`, `parents: parent_class_list [1]` | `defm Add : BinOp<...>;` |
| `defset_definition` | `type: type [1]`, `name: identifier [1]`, `body: _top_level_item [*]` | `defset list<C> G = { def A; }` |
| `deftype_definition` | `name: identifier [1]`, `type: type [1]` | `deftype MyT = list<int>;` |
| `multiclass_definition` | `name: identifier [1]`, `parameters: template_parameters [?]`, `parents: parent_class_list [?]`, `body: _multiclass_body_item [*]` | `multiclass M<int N> : Base<N>;` |

### Statements & Control Flow

| Node | Fields (`name: rule [cardinality]`) | Example |
| --- | --- | --- |
| `body` | *(record body items, or `;`)* | `{ int x = 1; }` / `;` |
| `block` | *(top-level items inside `{ ... }`)* | `{ def A; def B; }` |
| `field_declaration` | `type: type [1]`, `name: identifier [1]`, `value: _value [?]` | `field int x = 1;` |
| `let_assignment` | `mode: let_mode [?]`, `name: identifier [1]`, `range: range_list [?]`, `value: _value [1]` | `let append items{3-0} = [1];` |
| `let_statement` | `binding: let_item [+]`, `body: block \| _top_level_item [1]` | `let x = 1 in { def A; }` |
| `let_item` | `mode: let_mode [?]`, `name: identifier [1]`, `range: range_list [?]`, `value: _value [1]` | `append x = [1]` |
| `defvar_statement` | `name: identifier [1]`, `value: _value [1]` | `defvar v = 42;` |
| `dump_statement` | `value: _value [1]` | `dump "msg";` |
| `assert_statement` | `condition: _value [1]`, `message: _value [1]` | `assert cond, "err";` |
| `foreach_statement` | `variable: identifier [1]`, `iterable: range_list \| range_piece \| _value [1]`, `body: block \| _top_level_item [1]` | `foreach i = 0...3 in { def X; }` |
| `if_statement` | `condition: _value [1]`, `consequence: block \| _top_level_item [1]`, `alternative: block \| _top_level_item [?]` | `if c then { ... } else { ... }` |

### Inheritance, Templates & Arguments

| Node | Fields (`name: rule [cardinality]`) | Example |
| --- | --- | --- |
| `parent_class_list` | *(one or more `parent_class`)* | `: Base<1>, Trait` |
| `parent_class` | `name: identifier [1]`, `arguments: argument_list [?]` | `Op<"foo", [Pure]>` |
| `template_parameters` | *(one or more `template_parameter`)* | `<int N = 0>` |
| `template_parameter` | `type: type [1]`, `name: identifier [1]`, `default: _value [?]` | `int N = 0` |
| `argument_list` | *(positional and/or named arguments)* | `1, 2, name = "x"` |
| `positional_arguments` | *(comma-separated `_value`)* | `1, 2` |
| `named_arguments` | *(comma-separated `named_argument`)* | `ExtraPreds = []` |
| `named_argument` | `name: identifier [1]`, `value: _value [1]` | `ExtraPreds = []` |

### Types, Values & Expressions

| Node | Fields (`name: rule [cardinality]`) | Example |
| --- | --- | --- |
| `type` | `size: integer_literal [?]` (`bits<N>`), `element: type [?]` (`list<T>`), `name: identifier [?]` (`ClassID`) | `bits<8>`, `list<bits<8>>`, `MyClass` |
| `object_name` | *(`ParseNameMode` value expression)* | `Prefix#Suffix`, `Value.Name` |
| `paste_expression` | `left: _value [1]`, `right: _value [?]` | `Prefix # Suffix`, `A#` |
| `anonymous_record` | `name: identifier [1]`, `arguments: argument_list [?]` | `0DTensorOf<[I32]>` |
| `bits_value` | *(comma-separated `_value`)* | `{1, 0, 1, 0}` |
| `list_value` | `element_type: type [?]` | `[]<dag>` |
| `dag_value` | `operator: dag_arg [1]`, `argument: dag_arg [*]` | `(ins I32:$lhs, I32:$rhs)` |
| `dag_arg` | `value: _value [?]`, `name: variable_name [?]` | `I32:$lhs`, `$lhs` |
| `code_literal` | *(`code_chunk` and `variable_substitution`)* | `[{ return $x; }]` |
| `variable_substitution` | `name: substitution_name [1]` | `$x`, `$0`, `$_builder` |
| `value_suffix_braces` | *(`range_list`)* | `x{7-0}` |
| `value_suffix_brackets` | *(one or more `slice_element`)* | `xs[0...3]` |
| `value_suffix_dot` | `field: identifier [1]` | `VTI.Unsigned` |
| `range_list` | *(one or more `range_piece`)* | `{ 0-3, 5 }` |
| `range_piece` / `slice_element` | `start: _value [1]`, `end: _value [?]` | `7...0`, `CPolBit.GLC` |
| `bang_operator_call` | `operator: bang_operator [1]`, `type: type [?]`, `argument: _value [*]` | `!cast<string>(x)`, `!instances<Foo>()` |
| `cond_operator_call` | `clause: cond_clause [+]` | `!cond(a: 1, true: 0)` |
| `cond_clause` | `condition: _value [1]`, `value: _value [1]` | `a: 1` |
| `switch_operator_call` | `key: _value [1]`, `clause: switch_clause [+]`, `default: _value [1]` | `!switch(VT, v2f32: v2i32, untyped)` |
| `switch_clause` | `pattern: _value [1]`, `value: _value [1]` | `v2f32: v2i32` |

Leaf tokens: `line_comment`, `block_comment`, `identifier`, `macro_name`,
`integer_literal`, `string_literal`, `escape_sequence`, `boolean_literal`,
`unset_value`, `code_chunk`, `substitution_name`, `variable_name`,
`let_mode`, `bang_operator`.

## Layer Table

| Layer | Implementation | Responsibilities |
| --- | --- | --- |
| **External Scanner** | `src/scanner.c` | Stateless lexical disambiguation outside DFA regexes: error-recovery sentinel, raw `[{ ... }]` chunks, string content protection, line-start preprocessor directives, arbitrary-depth nested `/* ... */` comments, and leading-digit identifiers. |
| **CFG Grammar** | `grammar.js` | Declarations, statements, control flow, types, values, precedence ladder, `ParseNameMode` object names, global reserved words, contextual `let` keywords, and public AST `field(...)` layout. |
| **Semantic Queries** | `queries/*.scm` | Syntax highlighting (core TableGen + MLIR ODS predicates), scopes/locals, selective C++ injections, navigation tags, folding, and indentation. |

## Key Design Decisions

### Stateless External Scanner (`src/scanner.c`)

All external tokens are stateless (`create` returns `NULL`, `serialize` returns `0`).
`enum TokenType` mirrors `grammar.js` `externals` in exact order and dispatches in
priority order:

| Token | Role |
| --- | --- |
| `ERROR_SENTINEL` | Never emitted; returns `false` immediately during error recovery. |
| `CODE_CHUNK` | Raw content inside `[{ ... }]` up to `$<id>` or `}]` (no whitespace skipping). |
| `STRING_CONTENT` | Consumes `[^"\\\r\n]+` before `extras` so `//` and `/*` inside strings never lex as comments. |
| `PREPROC_*` | Matches line-start `#define`, `#ifdef`, `#ifndef`, `#else`, `#endif` with `TGLexer::prepIsDirective()` boundary checks; placed in `extras` via `preprocessor_directive` so directives work in any token gap without hijacking inline paste (`foo#endif`). |
| `BLOCK_COMMENT` | Matches arbitrary-depth nested `/* ... */` (`TGLexer::SkipCComment()`); returns `false` if unclosed. |
| `LEADING_DIGIT_IDENT` | Matches `[0-9]+[A-Za-z_][A-Za-z0-9_]*`, yielding only to lowercase `0x`/`0b` per `TGLexer::LexNumber()`, and aliases uniformly to `identifier` via `_identifier`. |

Do not add scanner tokens or state unless pure grammar cannot express the syntax safely.

### Expression Precedence & `ParseNameMode`

`grammar.js` enforces a three-level precedence ladder matching `TGParser::ParseValue()`:

- `PREC.SUFFIX` (3): `value_suffix_braces`, `value_suffix_brackets`, `value_suffix_dot`
- `PREC.PASTE` (2): binary `left # right`
- `PREC.TRAILING_PASTE` (1): trailing `left #`

This binds `(P[0] GPR:$val)` and `(foo#bar $a)` to the DAG operator while keeping
`(apply [{ ... }])` safe because `[{` is a combined token. For `object_name`, `_name_value`
mirrors `TGParser::ParseValue(..., ParseNameMode)` by permitting `.id`, `[...]`, and `#`
suffixes while excluding `{...}` so `{` starts the record `body`.

### Reserved Words & Contextual `let` Keywords

- `RESERVED_KEYWORDS` declares all 26 keywords from `TGLexer::LexIdentifier()` under
  `reserved: { global }`.
- `macro_name` uses `token(prec(1, ...))` rather than the `word` token (`identifier`), so
  `#ifdef include` and `#define def` remain valid per `TGLexer::prepLexMacroName()`.
- `append` and `prepend` are contextual in `let`; explicit two-branch rules in
  `let_assignment` and `let_item` with `_let_field_name` parse `let append = 42;`,
  `let append append = [5];`, and `int append = 1;` without conflicts.

### Upstream `TGParser` Alignment & Boundaries

- `multiclass_definition` permits bodyless `;` only with `parent_class_list`
  (`TGParser::ParseMultiClass()`). Empty `multiclass MC { }` bodies are intentionally
  accepted syntactically for editor ergonomics while editing.
- `defm_definition` requires `parent_class_list` (`TGParser::ParseDefm()`).
- `_body_item` permits only `field_declaration`, `let_assignment`, `defvar_statement`,
  `assert_statement`, and `dump_statement` (`TGParser::ParseObjectBody()`).
- `foreach_statement`, `if_statement`, and `let_statement` wrap `{ ... }` in a named
  `block` node so statement fields stay single-valued and `then`/`else` fold independently.
- `type` is directly recursive (`list<field('element', $.type)>`) so nested `bits<N>` and
  `list<T>` fields never leak into outer `type` nodes.
- **Out-of-scope preprocessor evaluation:** A static parser does not evaluate
  `#define`/`#ifdef` branches; files guarding syntactically invalid text or splitting
  balanced delimiters across `#ifdef` branches are out of scope by design.

## Declared Conflicts

| Conflict | Reason |
| --- | --- |
| `[$.positional_arguments]` | In `argument_list`, after a positional argument and `,`, LR(1) cannot distinguish another positional argument (`identifier`) from the start of `named_arguments` (`identifier = value`) without looking past `identifier` for `=`. |

## Correctness Gates

All gates must pass before merge:

1. **`tree-sitter generate`** — zero unresolved conflicts and zero diff on `src/`.
2. **`npm run test` (`tree-sitter test`)** — 100% pass across `test/corpus/` and `test/highlight/`.
3. **`npm run fuzz`** — rebuilds and fuzzes the full corpus with 0 failures (`fuzz.yml` in CI).
4. **`npm run test:examples`** — zero failures across all checked-in `examples/**/*.td`.
5. **Query validation (CI)** — all 6 `queries/*.scm` compile, `tree-sitter tags` validates,
   `tree-sitter highlight --check` stays within the 5-capture allowlist, and `folds`/`indents` smoke-test cleanly.
6. **Bindings & packaging** — `cargo test` (unit + doctest), CI binding checks, and `package-check.yml` (crates.io/PyPI/npm/Wasm/Node) pass; `src/scanner.c`
   compiles cleanly under strict C11 warnings (`-Wall -Wextra -Wpedantic -Wconversion -Werror`).

## Checklist for Grammar Changes

1. Add minimal positive and false-positive/error corpus cases in `test/corpus/` (plus `:cst`
   cases when external tokens alias existing named nodes) and highlight regressions in
   `test/highlight/` when highlighting behavior is affected.
2. Run `tree-sitter generate`, `npm run test:all`, `npm run fuzz`, and query checks;
   record `STATE_COUNT` and `src/parser.c` size before and after significant changes.
3. Justify any new declared conflict in both `grammar.js` and the table above.
4. Update this document, `docs/QUERIES.md`, and `CHANGELOG.md` whenever the Public AST
   Surface or query vocabulary changes.
