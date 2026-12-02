;; ---------------------------------------------------------------------------
;; TableGen symbol navigation tags
;; ---------------------------------------------------------------------------

;; ── Definitions ─────────────────────────────────────────────────────────────
(class_definition
  name: (identifier) @name) @definition.class

(def_definition
  name: (object_name
    (identifier) @name)) @definition.constant

(defset_definition
  name: (identifier) @name) @definition.constant

(multiclass_definition
  name: (identifier) @name) @definition.macro

(deftype_definition
  name: (identifier) @name) @definition.type

;; ── References ──────────────────────────────────────────────────────────────
(parent_class
  name: (identifier) @name) @reference.class

(anonymous_record
  name: (identifier) @name) @reference.class
