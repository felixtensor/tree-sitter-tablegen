# TableGen tree-sitter queries

All shipped queries follow the **standard tree-sitter capture vocabulary** where it fits,
plus five editor-common extensions for TableGen semantics. Captures denote semantic roles,
not theme colors.

| File | Purpose | Status |
| --- | --- | --- |
| `queries/highlights.scm` | Syntax highlighting (core TableGen + MLIR ODS predicates) | Active, assertion-tested |
| `queries/locals.scm` | Scopes (`PushScope()`), definitions, and references | Active, compile-checked |
| `queries/injections.scm` | Selective C++ injection into unambiguous `code` / ODS blocks | Active, compile-checked |
| `queries/tags.scm` | Code navigation tags (`class`, `def`, `defset`, `multiclass`, `deftype`) | Active, validated |
| `queries/folds.scm` | Code folding (`body`, `block`, `multiclass`, `defset`, `code_literal`, `block_comment`) | Active, smoke-tested |
| `queries/indents.scm` | Auto-indentation (`nvim-treesitter` conventions) | Active, smoke-tested |

## Capture Vocabulary

Standard captures used in `queries/highlights.scm` (19 captures):

`@comment` `@keyword` `@operator` `@function.builtin`
`@type` `@type.builtin` `@constant` `@constant.builtin`
`@number` `@boolean` `@string` `@string.escape`
`@property` `@property.builtin`
`@variable` `@variable.member` `@variable.parameter`
`@punctuation.bracket` `@punctuation.delimiter`

Intentional editor-common extensions (allowlisted in CI, 5 captures):

| Capture | CLI fallback | Rationale |
| --- | --- | --- |
| `@keyword.import` | `@keyword` | First-class import highlighting for `include` |
| `@type.definition` | `@type` | Distinguishes `class` and `deftype` definition sites from type references |
| `@keyword.directive` | `@keyword` | Distinguishes preprocessor keywords (`#define`, `#ifdef`, `#ifndef`, `#else`, `#endif`) |
| `@function.macro` | `@function` | Distinguishes `multiclass` definitions from built-in `!op` operators |
| `@constant.macro` | `@constant` | Distinguishes preprocessor macro names from ordinary `def` record constants |

## Highlight Capture Policy

### Core TableGen

| Construct | Capture |
| --- | --- |
| Line and nested block comments | `@comment` |
| Keywords (`class`, `def`, `defm`, `defset`, `deftype`, `defvar`, `multiclass`, `let`, `in`, `foreach`, `if`, `then`, `else`, `assert`, `dump`, `field`, `append`, `prepend`) | `@keyword` |
| `include` | `@keyword.import` |
| Preprocessor directives & macro names | `@keyword.directive`, `@constant.macro` |
| Built-in types (`bit`, `bits`, `int`, `string`, `dag`, `code`, `list`) | `@type.builtin` |
| User types, parent classes, anonymous records | `@type` |
| `class` / `deftype` definition names | `@type.definition` |
| `def` / `defset` definition names | `@constant` |
| `multiclass` definition names | `@function.macro` |
| Bang operators (`!add`, `!cond`, `!switch`, ...) | `@function.builtin` |
| `defvar` / `foreach` bindings | `@variable` |
| Template parameters, named arguments, `$var` substitutions & DAG names | `@variable.parameter` |
| Dot-access fields (`Rec.member`) | `@variable.member` |
| Record field declarations and `let` target fields | `@property` |
| Numbers, booleans, `?` unset value, strings, escapes, code chunks | `@number`, `@boolean`, `@constant.builtin`, `@string`, `@string.escape` |
| Brackets, delimiters, operators (`=`, `#`, `...`, `-`) | `@punctuation.bracket`, `@punctuation.delimiter`, `@operator` |

### MLIR ODS Dialect-Flavor Overrides

Dialect conventions live in `queries/highlights.scm` rather than `grammar.js`:

- Common ODS base classes (`Op`, `Pattern`, `Pat`, `Intrinsic`, `Attr`, `AttrDef`,
  `TypeDef`, `Dialect`, `Interface`, `OpInterface`, `AttrInterface`, `TypeInterface`,
  `Constraint`, `Pred`, `Property`) override `@type` → `@type.builtin`.
- `def` names ending in `Op`, `Type`, or `Attr` override `@constant` → `@type`.
- Common ODS field names (`arguments`, `results`, `regions`, `successors`, `summary`,
  `description`, `hasVerifier`, `hasCanonicalizer`, `hasCanonicalizeMethod`,
  `assemblyFormat`, `extraClassDeclaration`, `builders`, `hasFolder`) override
  `@property` → `@property.builtin` on `field_declaration`, `let_assignment`, and
  `let_item`.

## Language Injections

`queries/injections.scm` injects `cpp` (with `#set! injection.combined`) into
`code_literal` `code_chunk` nodes only in four unambiguous positions:

1. `field_declaration` whose `type:` equals `"code"`.
2. `field_declaration` whose `name:` matches a known C++-carrying ODS key
   (`extraClassDeclaration`, `extraClassDefinition`, `extraTraitClassDeclaration`,
   `extraSharedClassDeclaration`, `builders`, `verify`).
3. `let_assignment` whose `name:` matches those same keys.
4. `let_item` (inside `let ... in`) whose `name:` matches those same keys.

Arbitrary `string` fields (such as `description` or `assemblyFormat`) are excluded so
documentation prose is never mis-highlighted as C++.

## Verification

```sh
# Corpus + highlight assertions (`// ^ capture` under test/highlight/**)
tree-sitter test

# Compile all 6 query files against the grammar
for q in queries/*.scm; do
  tree-sitter query "$q" test/highlight/integration/mlir_ods.td >/dev/null
done

# Validate symbol tags
tree-sitter tags test/highlight/integration/mlir_ods.td

# Validate highlight captures (keep --query-paths *after* source paths; it is variadic)
tree-sitter highlight --check test/highlight/integration/mlir_ods.td --query-paths queries/highlights.scm

# Smoke-test folds and indents captures
tree-sitter query queries/folds.scm test/highlight/integration/mlir_ods.td
tree-sitter query queries/indents.scm test/highlight/statements/control_flow_and_let.td
```

Every capture in `queries/highlights.scm` is covered by `test/highlight/**`.
