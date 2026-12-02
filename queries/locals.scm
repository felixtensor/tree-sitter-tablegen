;; ---------------------------------------------------------------------------
;; TableGen scopes, definitions, and references
;; Scopes match LLVM `TGParser` `PushScope()` boundaries (`defset_definition`
;; intentionally does not introduce a new scope).
;; ---------------------------------------------------------------------------

;; ── Scopes ──────────────────────────────────────────────────────────────────
(class_definition) @local.scope
(multiclass_definition) @local.scope
(def_definition) @local.scope
(foreach_statement) @local.scope
(let_statement) @local.scope
(if_statement) @local.scope
(block) @local.scope

;; ── Definitions ─────────────────────────────────────────────────────────────
(class_definition
  name: (identifier) @local.definition)

(def_definition
  name: (object_name
    (identifier) @local.definition))

(multiclass_definition
  name: (identifier) @local.definition)

(deftype_definition
  name: (identifier) @local.definition)

(defset_definition
  name: (identifier) @local.definition)

(template_parameter
  name: (identifier) @local.definition)

(defvar_statement
  name: (identifier) @local.definition)

(foreach_statement
  variable: (identifier) @local.definition)

(field_declaration
  name: (identifier) @local.definition)

;; ── References ──────────────────────────────────────────────────────────────
(identifier) @local.reference
(variable_substitution) @local.reference
(variable_name) @local.reference
