;; Comments
(line_comment) @comment
(block_comment) @comment

;; Keywords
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

;; Preprocessor
[
  "#define"
  "#ifdef"
  "#ifndef"
  "#else"
  "#endif"
] @keyword.directive

(macro_name) @constant.macro

;; Types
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

;; Literals
(integer_literal) @number
(string_literal) @string
(escape_sequence) @string.escape
(boolean_literal) @boolean
(unset_value) @constant.builtin

;; Bang operators
(bang_operator) @function.builtin
"!cond" @function.builtin
"!switch" @function.builtin

;; Variable substitution (`$foo` / `$0` inside code_literal; `$bare` in DAG)
(variable_substitution) @variable.parameter
(variable_name) @variable.parameter

;; Code blocks
(code_chunk) @string

;; Declarations & bindings (field-qualified)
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

;; References & member accesses (field-qualified)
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

;; Punctuation & operators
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

;; ─── MLIR ODS dialect-flavor predicates ──────────────────────────────────────
;; Dialect-specific highlighting lives in queries rather than grammar rules.

;; Common MLIR ODS base classes
(parent_class
  name: (identifier) @type.builtin
  (#match? @type.builtin "^(Op|Pattern|Pat|Intrinsic|Attr|AttrDef|TypeDef|Dialect|Interface|OpInterface|AttrInterface|TypeInterface|Constraint|Pred|Property)$"))

;; ODS def names following the Op / Type / Attr suffix convention
(def_definition
  name: (object_name
    (identifier) @type)
  (#match? @type "Op$|Type$|Attr$"))

;; Common ODS built-in field names (declarations and let overrides)
(field_declaration
  name: (identifier) @property.builtin
  (#match? @property.builtin "^(arguments|results|regions|successors|summary|description|hasVerifier|hasCanonicalizer|hasCanonicalizeMethod|assemblyFormat|extraClassDeclaration|builders|hasFolder)$"))

(let_assignment
  name: (identifier) @property.builtin
  (#match? @property.builtin "^(arguments|results|regions|successors|summary|description|hasVerifier|hasCanonicalizer|hasCanonicalizeMethod|assemblyFormat|extraClassDeclaration|builders|hasFolder)$"))
