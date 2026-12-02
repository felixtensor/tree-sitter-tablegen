;; ---------------------------------------------------------------------------
;; TableGen auto-indentation (`nvim-treesitter` conventions)
;; ---------------------------------------------------------------------------

[
  (body)
  (block)
  (multiclass_definition)
  (defset_definition)
  (list_value)
  (bits_value)
  (dag_value)
  (argument_list)
  (template_parameters)
  (code_literal)
] @indent.begin

[
  "}"
  "]"
  ")"
  ">"
] @indent.branch

[
  "}"
  "]"
  ")"
  ">"
] @indent.end

[
  (line_comment)
  (block_comment)
  (code_chunk)
  (string_literal)
] @indent.ignore
