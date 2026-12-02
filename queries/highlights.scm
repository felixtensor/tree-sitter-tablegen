;; ---------------------------------------------------------------------------
;; TableGen syntax highlighting
;; For Neovim (nvim-treesitter), Helix, Zed, and other tree-sitter-compatible
;; editors. Captures use standard tree-sitter names plus five documented
;; editor-common extensions: @keyword.import, @type.definition,
;; @keyword.directive, @function.macro, and @constant.macro.
;;
;; Ordering rule: tree-sitter highlighting is last-match-wins on the same node,
;; so MLIR ODS dialect-flavor overrides appear at the bottom.
;; ---------------------------------------------------------------------------

;; ── Comments ────────────────────────────────────────────────────────────────
(line_comment) @comment
(block_comment) @comment

;; ── Keywords & preprocessor ─────────────────────────────────────────────────
[
  "class"
  "def"
  "defm"
  "defset"
  "deftype"
  "defvar"
  "multiclass"
  "let"
  "in"
  "foreach"
  "if"
  "then"
  "else"
  "assert"
  "dump"
  "field"
] @keyword

(let_mode) @keyword

"include" @keyword.import

[
  "#define"
  "#ifdef"
  "#ifndef"
  "#else"
  "#endif"
] @keyword.directive

(macro_name) @constant.macro

;; ── Types ───────────────────────────────────────────────────────────────────
[
  "bit"
  "bits"
  "int"
  "string"
  "dag"
  "code"
  "list"
] @type.builtin

(type
  name: (identifier) @type)

;; ── Literals & code blocks ──────────────────────────────────────────────────
(integer_literal) @number
(string_literal) @string
(escape_sequence) @string.escape
(boolean_literal) @boolean
(unset_value) @constant.builtin
(code_chunk) @string

;; ── Bang operators & variables ──────────────────────────────────────────────
(bang_operator) @function.builtin
"!cond" @function.builtin
"!switch" @function.builtin

;; `$foo` / `$0` substitutions inside code literals and `$name` in DAGs.
(variable_substitution) @variable.parameter
(variable_name) @variable.parameter

;; ── Declarations & bindings ─────────────────────────────────────────────────
(class_definition
  name: (identifier) @type.definition)

(deftype_definition
  name: (identifier) @type.definition)

(def_definition
  name: (object_name
    (identifier) @constant))

(defset_definition
  name: (identifier) @constant)

(multiclass_definition
  name: (identifier) @function.macro)

(defvar_statement
  name: (identifier) @variable)

(foreach_statement
  variable: (identifier) @variable)

(template_parameter
  name: (identifier) @variable.parameter)

;; ── References & member accesses ────────────────────────────────────────────
(parent_class
  name: (identifier) @type)

(anonymous_record
  name: (identifier) @type)

(field_declaration
  name: (identifier) @property)

(let_assignment
  name: (identifier) @property)

(let_item
  name: (identifier) @property)

(named_argument
  name: (identifier) @variable.parameter)

(value_suffix_dot
  field: (identifier) @variable.member)

;; ── Punctuation & operators ─────────────────────────────────────────────────
[
  "{"
  "}"
  "["
  "]"
  "("
  ")"
  "<"
  ">"
] @punctuation.bracket

[
  ","
  ";"
  ":"
  "."
] @punctuation.delimiter

[
  "="
  "#"
  "..."
  "-"
] @operator

;; ── MLIR ODS dialect-flavor overrides ───────────────────────────────────────
;; Dialect conventions stay in queries rather than grammar rules.

(parent_class
  name: (identifier) @type.builtin
  (#match? @type.builtin "^(Op|Pattern|Pat|Intrinsic|Attr|AttrDef|TypeDef|Dialect|Interface|OpInterface|AttrInterface|TypeInterface|Constraint|Pred|Property)$"))

(def_definition
  name: (object_name
    (identifier) @type)
  (#match? @type "Op$|Type$|Attr$"))

(field_declaration
  name: (identifier) @property.builtin
  (#match? @property.builtin "^(arguments|results|regions|successors|summary|description|hasVerifier|hasCanonicalizer|hasCanonicalizeMethod|assemblyFormat|extraClassDeclaration|builders|hasFolder)$"))

(let_assignment
  name: (identifier) @property.builtin
  (#match? @property.builtin "^(arguments|results|regions|successors|summary|description|hasVerifier|hasCanonicalizer|hasCanonicalizeMethod|assemblyFormat|extraClassDeclaration|builders|hasFolder)$"))

(let_item
  name: (identifier) @property.builtin
  (#match? @property.builtin "^(arguments|results|regions|successors|summary|description|hasVerifier|hasCanonicalizer|hasCanonicalizeMethod|assemblyFormat|extraClassDeclaration|builders|hasFolder)$"))
