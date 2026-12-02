# Architecture

Design decisions, public CST/AST contracts, and contributor gates for `tree-sitter-tablegen`.
This document is a reference contract aligned with upstream LLVM `TGLexer.cpp` / `TGParser.cpp`.

## Public AST Surface

These named nodes and `field(...)` names form the public contract consumed by queries,
editors, and bindings. **Do not rename or remove them without explicit review.**
Helper rules prefixed with `_` are implementation detail and excluded from this surface.

> **Field cardinality note:** Fields marked `[*]` or `[+]` are repeated; consumers must
> iterate them with `children_by_field_name(...)`. In addition, fields typed as `_value`
> (for example `value:`, `condition:`, `left:`, `right:`, `start:`, `end:`, `argument:`)
> can emit a base value node followed by one or more `value_suffix_*` siblings when the
> expression has suffixes (`x{0}`, `x[0]`, `x.field`), so callers handling suffixed
> expressions should also use `children_by_field_name(...)`.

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
`unset_value`, `code_chunk`, `variable_substitution`, `variable_name`,
`let_mode`, `bang_operator`.

## Layer Table

| Layer | Implementation | Responsibilities |
| --- | --- | --- |
| **External Scanner** | `src/scanner.c` | Stateless lexical disambiguation that cannot be expressed cleanly in DFA regexes: error-recovery sentinel, raw `[{ ... }]` `code_chunk`, string content protection (`STRING_CONTENT`), line-start preprocessor directive keywords (`PREPROC_*`), arbitrary-depth nested `/* ... */` (`BLOCK_COMMENT`), and leading-digit identifiers (`LEADING_DIGIT_IDENT`). |
| **CFG Grammar** | `grammar.js` | Declarations, statements, control flow, types, values, precedence ladder, `ParseNameMode` object names, global reserved words, contextual `let` keywords, and public AST `field(...)` layout. |
| **Semantic Queries** | `queries/*.scm` | Syntax highlighting (including MLIR ODS dialect conventions), lexical scopes/locals, selective C++ code-block injections, navigation tags, folding, and indentation. |

## Key Design Decisions

### 1. Stateless External Scanner Contract (`src/scanner.c`)

All external tokens are **stateless** (`create` returns `NULL`, `serialize` returns `0`).
`enum TokenType` mirrors `grammar.js` `externals` in exact order and dispatches in strict
priority order:

1. **Error-recovery guard (`ERROR_SENTINEL`)**: returns `false` immediately whenever
   `valid_symbols[ERROR_SENTINEL]` is set, preventing external tokens from firing during
   tree-sitter error recovery.
2. **Code block content (`CODE_CHUNK`)**: does not skip whitespace; consumes until `$<id>`
   or `}]`. Prevents `BLOCK_COMMENT`, `PREPROC_*`, and `LEADING_DIGIT_IDENT` from
   intruding into C++ code inside `[{ ... }]`.
3. **String literal content (`STRING_CONTENT`)**: does not skip whitespace; consumes
   `[^"\\\r\n]+` and returns immediately before extras scanning. Prevents `//`
   (`line_comment`) and `/*` (`BLOCK_COMMENT`) inside strings from being hijacked as
   comments.
4. **Shared whitespace skipping & `FileOrLineStart`**: skips whitespace while tracking
   whether the token starts at column 0 or after `\n`/`\r`.
5. **Line-start preprocessor directives (`PREPROC_*`)**: fires only when
   `at_line_start && lookahead == '#'`, matches `#define`/`#ifdef`/`#ifndef`/`#else`/`#endif`,
   and checks `TGLexer::prepIsDirective()` boundary characters (whitespace, EOF, `//`, or
   `/*`). Placed in `extras` via `preprocessor_directive` so directives can appear between
   any tokens (such as inside parent class lists or record bodies) without hijacking
   inline paste expressions (`foo#endif`, `bar #ifdef`).
6. **Arbitrary-depth nested block comments (`BLOCK_COMMENT`)**: matches
   `TGLexer::SkipCComment()` using a `depth` counter; unclosed comments return `false`.
7. **Leading-digit identifiers (`LEADING_DIGIT_IDENT`)**: matches
   `[0-9]+[A-Za-z_][A-Za-z0-9_]*`, bailing out only on lowercase `0x`/`0b` per
   `TGLexer::LexNumber()`. Exposed uniformly as `identifier` via `_identifier` across all
   identifier positions.

### 2. Expression Precedence & `ParseNameMode`

`grammar.js` enforces a three-level precedence ladder matching `TGParser::ParseValue()`:

- `PREC.SUFFIX` (3): `value_suffix_braces`, `value_suffix_brackets`, `value_suffix_dot`
- `PREC.PASTE` (2): binary `left # right`
- `PREC.TRAILING_PASTE` (1): trailing `left #`

This guarantees that `(P[0] GPR:$val)` and `(foo#bar $a)` bind the suffix/paste to the
DAG operator rather than splitting it across DAG arguments, while `(apply [{ ... }])`
remains safe because `[{` is lexed as a distinct combined token.

For `object_name` (`def <name> { ... }`), the grammar mirrors `TGParser::ParseValue(..., ParseNameMode)`
via `_name_value`, which permits `.id`, `[...]`, and `#` paste suffixes but excludes
`{...}` so that `{` unambiguously begins the record `body`.

### 3. Global Reserved Words & Contextual `let` Keywords

- `RESERVED_KEYWORDS` declares all 26 keywords from `TGLexer::LexIdentifier()` under
  `reserved: { global }`.
- `macro_name` uses a distinct token precedence (`token(prec(1, ...))`) rather than the
  `word` token (`identifier`) so `#ifdef include` and `#define def` remain valid per
  `TGLexer::prepLexMacroName()`.
- `append` and `prepend` are **not** reserved keywords; `let_assignment` and `let_item`
  use explicit two-branch rules with `_let_field_name` so `let append = 42;`,
  `let prepend = 99;`, `let append append = [5];`, and `int append = 1;` all parse
  deterministically without conflicts.

### 4. Strict `TGParser.cpp` Alignment & Intentional Deviations

- `multiclass_definition` allows `;` without `{ ... }` only when `parent_class_list` is
  present (`TGParser.cpp:4514`).
- `defm_definition` requires `parent_class_list` (`TGParser.cpp:4585`).
- `_body_item` permits only `field_declaration`, `let_assignment`, `defvar_statement`,
  `assert_statement`, and `dump_statement` (`TGParser.cpp:3805`).
- `foreach_statement`, `if_statement`, and `let_statement` bodies use a named `block`
  node (`{ repeat(_top_level_item) }`) or a single `_top_level_item`, preventing anonymous
  `{` tokens from binding to statement fields and enabling independent folding of `then`
  and `else` blocks.
- `type` is directly recursive (`list<field('element', $.type)>`), preventing nested
  `bits<N>` or `list<T>` fields from leaking into outer `type` nodes.
- **Intentional editor allowance:** Empty `multiclass MC { }` bodies are accepted
  syntactically for editor ergonomics while editing, even though `TGParser.cpp:4520`
  emits a semantic diagnostic for empty multiclasses.

### 5. Known Out-of-Scope Boundaries

A static syntax tree parser does not evaluate `#define`/`#ifdef` macros. Files that use
conditional compilation to guard syntactically invalid text in disabled branches (e.g.
LLVM's `prep-region-processing.td`) or split balanced delimiters across `#ifdef` branches
(e.g. `predicate-patfags.td`) are out of scope by design.

## Declared Conflicts

| Conflict | Reason |
| --- | --- |
| `[$.positional_arguments]` | In `argument_list`, after a positional argument and `,`, LR(1) cannot distinguish whether the next item is another positional argument (`identifier` as value) or the start of `named_arguments` (`identifier = value`) without looking past `identifier` for `=`. |

No other GLR conflicts are declared.

## Correctness Gates & Checklist for Grammar Changes

Before merging any grammar or scanner change, verify all gates:

1. `tree-sitter generate` succeeds with zero unexpected conflicts and committed
   `src/parser.c`, `src/grammar.json`, `src/node-types.json` have zero diff.
2. `tree-sitter test` passes 100% of `test/corpus/` and `test/highlight/` tests.
3. `tree-sitter fuzz --iterations 5` completes with 0 failures (required whenever
   `src/scanner.c`, `conflicts`, or precedence changes).
4. `tree-sitter parse --quiet --stat 'examples/**/*.td'` passes with 0 failures.
5. All 6 queries in `queries/*.scm` compile cleanly via `tree-sitter query`; `tags.scm`
   passes `tree-sitter tags`; `highlights.scm` passes `tree-sitter highlight --check`
   within the documented 5-capture allowlist.
6. `cargo test` (unit + doctest) passes.
7. Record `STATE_COUNT` and `src/parser.c` size before and after significant changes.
