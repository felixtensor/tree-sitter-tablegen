;; ---------------------------------------------------------------------------
;; TableGen C++ language injections
;; Injects `cpp` into `code_literal` chunks only in unambiguous C++ contexts
;; (`code`-typed fields and known C++-carrying ODS keys), avoiding prose fields
;; such as `description` or `assemblyFormat`.
;; ---------------------------------------------------------------------------

;; `code`-typed field declarations (e.g. `code extraClassDeclaration = [{ ... }];`).
(field_declaration
  type: (type) @_type
  value: (code_literal
    (code_chunk) @injection.content)
  (#eq? @_type "code")
  (#set! injection.language "cpp")
  (#set! injection.combined))

;; Known C++-carrying ODS keys on `field_declaration`, `let_assignment`, and `let_item`.
(field_declaration
  name: (identifier) @_name
  value: (code_literal
    (code_chunk) @injection.content)
  (#match? @_name "^(extraClassDeclaration|extraClassDefinition|extraTraitClassDeclaration|extraSharedClassDeclaration|builders|verify)$")
  (#set! injection.language "cpp")
  (#set! injection.combined))

(let_assignment
  name: (identifier) @_name
  value: (code_literal
    (code_chunk) @injection.content)
  (#match? @_name "^(extraClassDeclaration|extraClassDefinition|extraTraitClassDeclaration|extraSharedClassDeclaration|builders|verify)$")
  (#set! injection.language "cpp")
  (#set! injection.combined))

(let_item
  name: (identifier) @_name
  value: (code_literal
    (code_chunk) @injection.content)
  (#match? @_name "^(extraClassDeclaration|extraClassDefinition|extraTraitClassDeclaration|extraSharedClassDeclaration|builders|verify)$")
  (#set! injection.language "cpp")
  (#set! injection.combined))
