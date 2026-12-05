/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

// ---------------------------------------------------------------------------
// Grammar DSL helpers (pure expansion; keep generated grammar.json flat)
// ---------------------------------------------------------------------------

// prettier-ignore
/** @param {RuleOrLiteral} rule */
const commaSep1 = rule => seq(rule, repeat(seq(',', rule)));

// prettier-ignore
/** @param {RuleOrLiteral} rule */
const commaSepTrailing = rule => optional(seq(rule, repeat(seq(',', rule)), optional(',')));

// Rule-level precedence (higher binds tighter, matching TGParser::ParseValue):
//   3 — SUFFIX:         value suffixes (`{...}`, `[...]`, `.field`) bind tightest
//   2 — PASTE:          binary `left # right` paste binds tighter than trailing `#`
//   1 — TRAILING_PASTE: trailing `left #` (empty RHS in class/def names)
const PREC = {
  TRAILING_PASTE: 1,
  PASTE: 2,
  SUFFIX: 3,
};

// All 26 keywords from LLVM `TGLexer::LexIdentifier()`.
// `append` and `prepend` are contextual in `let` statements, not reserved.
const RESERVED_KEYWORDS = [
  'int', 'bit', 'bits', 'string', 'list', 'code', 'dag',
  'class', 'def', 'true', 'false', 'foreach', 'defm', 'defset', 'deftype',
  'multiclass', 'field', 'let', 'in', 'defvar', 'include',
  'if', 'then', 'else', 'assert', 'dump',
];

// prettier-ignore
export default grammar({
  name: 'tablegen',
  extras: $ => [/\s+/, $.line_comment, $.block_comment, $.preprocessor_directive],
  // Match keyword literals against `identifier` so reserved words are never silently lexed as identifiers.
  word: $ => $.identifier,
  reserved: {
    global: _ => RESERVED_KEYWORDS,
  },
  externals: $ => [
    $.code_chunk,
    $._string_content,
    $._leading_digit_ident,
    $.block_comment,
    $._preproc_define,
    $._preproc_ifdef,
    $._preproc_ifndef,
    $._preproc_else,
    $._preproc_endif,
    // Never emitted or referenced in rules; valid only in error recovery.
    $._error_sentinel,
  ],
  // Load-bearing GLR conflict; rationale in docs/ARCHITECTURE.md.
  conflicts: $ => [
    [$.positional_arguments], // `,` after positional arg: next positional arg vs named args
  ],

  rules: {
    // =========================================================================
    // Top level & directives
    // =========================================================================
    source_file: $ => repeat($._top_level_item),
    _top_level_item: $ => choice(
      $.include_directive,
      $.class_definition, $.def_definition, $.defm_definition,
      $.defset_definition, $.deftype_definition,
      $.defvar_statement, $.dump_statement, $.assert_statement,
      $.foreach_statement, $.if_statement, $.let_statement,
      $.multiclass_definition,
    ),

    include_directive: $ => seq('include', field('path', $.string_literal)),
    preprocessor_directive: $ => choice(
      seq(alias($._preproc_define, '#define'), field('name', $.macro_name)),
      seq(alias($._preproc_ifdef, '#ifdef'), field('name', $.macro_name)),
      seq(alias($._preproc_ifndef, '#ifndef'), field('name', $.macro_name)),
      alias($._preproc_else, '#else'),
      alias($._preproc_endif, '#endif'),
    ),
    // Distinct from `identifier` (word) so reserved keywords remain valid
    // macro names (e.g. `#ifdef include`, per `TGLexer::prepLexMacroName`).
    macro_name: _ => token(prec(1, /[A-Za-z_][A-Za-z0-9_]*/)),

    // =========================================================================
    // Comments & literals
    // =========================================================================
    line_comment: _ => token(seq('//', /[^\r\n]*/)),

    // Standard identifiers match `[A-Za-z_][A-Za-z0-9_]*`; leading-digit forms
    // (`3rdX`, `0DTensorOf`, `0X10`) come from the external scanner and alias
    // uniformly to `identifier`.
    _identifier: $ => choice(alias($._leading_digit_ident, $.identifier), $.identifier),
    identifier: _ => token(/[A-Za-z_][A-Za-z0-9_]*/),
    integer_literal: _ => token(prec(1, /0x[0-9a-fA-F]+|0b[01]+|[+-]?[0-9]+/)),

    // Adjacent string atoms concatenate into one literal (`TGParser::ParseSimpleValue`).
    // External `_string_content` runs before comments so `//` and `/*` inside
    // strings are never hijacked by `extras`.
    string_literal: $ => prec.left(repeat1($._string_atom)),
    _string_atom: $ => seq('"', repeat(choice($._string_content, $.escape_sequence)), token.immediate('"')),
    escape_sequence: _ => token.immediate(/\\["\\tn']/),

    boolean_literal: _ => choice('true', 'false'),
    unset_value: _ => '?',

    // =========================================================================
    // Types
    // =========================================================================
    type: $ => choice(
      'bit', 'int', 'string', 'dag', 'code',
      seq('bits', '<', field('size', $.integer_literal), '>'),
      seq('list', '<', field('element', $.type), '>'),
      field('name', $._identifier), // ClassID
    ),

    // =========================================================================
    // Declarations & control flow
    // =========================================================================
    class_definition: $ => seq(
      'class',
      field('name', $._identifier),
      optional(field('parameters', $.template_parameters)),
      optional(field('parents', $.parent_class_list)),
      field('body', $.body),
    ),
    def_definition: $ => seq(
      'def',
      optional(field('name', $.object_name)),
      optional(field('parents', $.parent_class_list)),
      field('body', $.body),
    ),
    defm_definition: $ => seq(
      'defm',
      optional(field('name', $.object_name)),
      field('parents', $.parent_class_list),
      ';',
    ),

    // Matches `TGParser::ParseValue(..., ParseNameMode)`: `{` starts the
    // record `body` rather than a bit-range suffix on `object_name`.
    object_name: $ => $._name_value,
    _name_value: $ => choice(
      $._name_suffixed_value,
      alias($._name_paste_expression, $.paste_expression),
    ),
    _name_suffixed_value: $ => choice(
      $._simple_value,
      prec.left(PREC.SUFFIX, seq($._simple_value, repeat1(choice($.value_suffix_brackets, $.value_suffix_dot)))),
    ),
    _name_paste_expression: $ => choice(
      prec.left(PREC.PASTE, seq(field('left', $._name_value), '#', field('right', $._name_value))),
      prec.left(PREC.TRAILING_PASTE, seq(field('left', $._name_value), '#')),
    ),

    defset_definition: $ => seq(
      'defset',
      field('type', $.type),
      field('name', $._identifier),
      '=', '{', repeat(field('body', $._top_level_item)), '}',
    ),
    deftype_definition: $ => seq(
      'deftype',
      field('name', $._identifier),
      '=',
      field('type', $.type),
      ';',
    ),
    dump_statement: $ => seq('dump', field('value', $._value), ';'),

    block: $ => seq('{', repeat($._top_level_item), '}'),

    foreach_statement: $ => seq(
      'foreach',
      field('variable', $._identifier),
      '=',
      field('iterable', choice($.range_list, alias($._foreach_range_piece, $.range_piece), $._value)),
      'in',
      field('body', choice($.block, $._top_level_item)),
    ),

    if_statement: $ => prec.right(seq(
      'if',
      field('condition', $._value),
      'then',
      field('consequence', choice($.block, $._top_level_item)),
      optional(seq('else', field('alternative', choice($.block, $._top_level_item)))),
    )),

    let_statement: $ => seq(
      'let',
      field('binding', $.let_item),
      repeat(seq(',', field('binding', $.let_item))),
      'in',
      field('body', choice($.block, $._top_level_item)),
    ),
    // Two explicit branches in `let_item` and `let_assignment` let contextual
    // `append`/`prepend` act as either `let_mode` or field name without conflicts.
    _let_field_name: $ => choice(
      $._identifier,
      alias('append', $.identifier),
      alias('prepend', $.identifier),
    ),
    let_item: $ => choice(
      seq(
        field('mode', $.let_mode),
        field('name', $._let_field_name),
        optional(field('range', $.range_list)),
        '=',
        field('value', $._value),
      ),
      seq(
        field('name', $._let_field_name),
        optional(field('range', $.range_list)),
        '=',
        field('value', $._value),
      ),
    ),

    // Empty `{ }` bodies are accepted syntactically for editor ergonomics;
    // bodyless `;` requires `parent_class_list` per `TGParser::ParseMultiClass`.
    multiclass_definition: $ => seq(
      'multiclass',
      field('name', $._identifier),
      optional(field('parameters', $.template_parameters)),
      choice(
        seq(field('parents', $.parent_class_list), ';'),
        seq(optional(field('parents', $.parent_class_list)), '{', repeat(field('body', $._multiclass_body_item)), '}'),
      ),
    ),
    _multiclass_body_item: $ => choice(
      $.def_definition, $.defm_definition, $.defvar_statement, $.dump_statement,
      $.foreach_statement, $.if_statement, $.let_statement, $.assert_statement,
    ),

    // =========================================================================
    // Inheritance & record bodies
    // =========================================================================
    parent_class_list: $ => seq(':', $.parent_class, repeat(seq(',', $.parent_class))),
    parent_class: $ => seq(
      field('name', $._identifier),
      optional(seq('<', optional(field('arguments', $.argument_list)), '>')),
    ),

    body: $ => choice(';', seq('{', repeat($._body_item), '}')),
    _body_item: $ => choice(
      $.field_declaration, $.let_assignment, $.defvar_statement,
      $.assert_statement, $.dump_statement,
    ),

    field_declaration: $ => seq(
      optional('field'),
      field('type', $.type),
      field('name', $._identifier),
      optional(seq('=', field('value', $._value))),
      ';',
    ),
    let_assignment: $ => choice(
      seq(
        'let',
        field('mode', $.let_mode),
        field('name', $._let_field_name),
        optional(field('range', $.range_list)),
        '=',
        field('value', $._value),
        ';',
      ),
      seq(
        'let',
        field('name', $._let_field_name),
        optional(field('range', $.range_list)),
        '=',
        field('value', $._value),
        ';',
      ),
    ),
    let_mode: _ => choice('append', 'prepend'),
    defvar_statement: $ => seq('defvar', field('name', $._identifier), '=', field('value', $._value), ';'),
    assert_statement: $ => seq('assert', field('condition', $._value), ',', field('message', $._value), ';'),

    // =========================================================================
    // Values & expressions
    // =========================================================================
    _value: $ => choice(
      $._suffixed_value,
      $.paste_expression,
    ),
    _suffixed_value: $ => choice(
      $._simple_value,
      prec.left(PREC.SUFFIX, seq($._simple_value, repeat1($._value_suffix))),
    ),
    paste_expression: $ => choice(
      prec.left(PREC.PASTE, seq(field('left', $._value), '#', field('right', $._value))),
      prec.left(PREC.TRAILING_PASTE, seq(field('left', $._value), '#')),
    ),

    _simple_value: $ => choice(
      $.integer_literal, $.string_literal, $.boolean_literal, $.unset_value,
      $.bits_value, $.list_value, $.dag_value, $.anonymous_record,
      $.bang_operator_call, $.cond_operator_call, $.switch_operator_call,
      prec.dynamic(1, $.code_literal),
      $._identifier,
    ),

    code_literal: $ => seq(
      token(seq('[', '{')),
      repeat(choice($.code_chunk, $.variable_substitution)),
      token(seq('}', ']')),
    ),
    // Split `$N` / `$name` into an anonymous `"$"` prefix and a dedicated
    // `substitution_name` child (distinct from `identifier` so generic
    // identifier rules and reserved keywords never hijack `$if` / `$x`).
    // Keeping `variable_substitution` as the parent preserves compatibility
    // for `(variable_substitution)` captures while letting sub-token queries
    // target `"$"` and `name:` separately.
    variable_substitution: $ => seq(
      token.immediate('$'),
      field('name', alias(token.immediate(/[A-Za-z0-9_]+/), $.substitution_name)),
    ),

    anonymous_record: $ => seq(
      field('name', $._identifier),
      '<', optional(field('arguments', $.argument_list)), '>',
    ),
    bits_value: $ => seq('{', commaSepTrailing($._value), '}'),
    list_value: $ => seq(
      '[', commaSepTrailing($._value), ']',
      optional(seq('<', field('element_type', $.type), '>')),
    ),

    // Operator and first arg are whitespace-separated; trailing comma allowed.
    dag_value: $ => seq('(', field('operator', $.dag_arg), commaSepTrailing(field('argument', $.dag_arg)), ')'),
    dag_arg: $ => choice(
      seq(field('value', $._value), optional(seq(':', field('name', $.variable_name)))),
      field('name', $.variable_name),
    ),
    variable_name: _ => token(seq('$', /[A-Za-z_][A-Za-z0-9_]*/)),

    // =========================================================================
    // Suffixes, ranges & slices
    // =========================================================================
    _value_suffix: $ => choice($.value_suffix_braces, $.value_suffix_brackets, $.value_suffix_dot),
    value_suffix_braces: $ => $.range_list,
    value_suffix_brackets: $ => seq(
      '[', $.slice_element, repeat(seq(',', $.slice_element)), optional(','), ']',
    ),
    value_suffix_dot: $ => seq('.', field('field', $._identifier)),

    range_list: $ => seq('{', $.range_piece, repeat(seq(',', $.range_piece)), '}'),
    // `prec(1)` prefers `range_list` over `bits_value` in `foreach` without a conflict.
    range_piece: $ => prec(1, choice(
      field('start', $._value),
      seq(field('start', $._value), '...', field('end', $._value)),
      seq(field('start', $._value), '-', field('end', $._value)),
      seq(field('start', $._value), field('end', $.integer_literal)),
    )),
    // Two-bound only so single-value `foreach` iterables (e.g. `[1, 2]`) stay `_value`.
    _foreach_range_piece: $ => choice(
      seq(field('start', $._value), '...', field('end', $._value)),
      seq(field('start', $._value), '-', field('end', $._value)),
      seq(field('start', $._value), field('end', $.integer_literal)),
    ),
    slice_element: $ => choice(
      field('start', $._value),
      seq(field('start', $._value), '...', field('end', $._value)),
      seq(field('start', $._value), '-', field('end', $._value)),
      seq(field('start', $._value), field('end', $.integer_literal)),
    ),

    // =========================================================================
    // Templates & arguments
    // =========================================================================
    template_parameters: $ => seq('<', $.template_parameter, repeat(seq(',', $.template_parameter)), '>'),
    template_parameter: $ => seq(
      field('type', $.type),
      field('name', $._identifier),
      optional(seq('=', field('default', $._value))),
    ),

    argument_list: $ => choice(
      seq($.positional_arguments, optional(seq(',', $.named_arguments))),
      $.named_arguments,
    ),
    positional_arguments: $ => commaSep1($._value),
    named_arguments: $ => commaSep1($.named_argument),
    named_argument: $ => seq(field('name', $._identifier), '=', field('value', $._value)),

    // =========================================================================
    // Bang operators
    // =========================================================================
    bang_operator: _ => choice(
      '!add', '!and', '!cast', '!con', '!dag', '!div', '!empty', '!eq', '!exists', '!filter',
      '!find', '!foldl', '!foreach', '!ge', '!getdagarg', '!getdagname', '!getdagop', '!getdagopname',
      '!gt', '!head', '!if', '!initialized', '!instances', '!interleave', '!isa', '!le',
      '!listconcat', '!listflatten', '!listremove', '!listsplat', '!logtwo', '!lt', '!match',
      '!mul', '!ne', '!not', '!or', '!range', '!repr', '!setdagarg', '!setdagname',
      '!setdagop', '!setdagopname', '!shl', '!size', '!sort', '!sra', '!srl', '!strconcat', '!sub',
      '!subst', '!substr', '!tail', '!tolower', '!toupper', '!xor',
    ),
    bang_operator_call: $ => seq(
      field('operator', $.bang_operator),
      optional(seq('<', field('type', $.type), '>')),
      '(', commaSepTrailing(field('argument', $._value)), ')',
    ),
    cond_operator_call: $ => seq(
      '!cond', '(',
      field('clause', $.cond_clause),
      repeat(seq(',', field('clause', $.cond_clause))),
      optional(','),
      ')',
    ),
    cond_clause: $ => seq(field('condition', $._value), ':', field('value', $._value)),
    switch_operator_call: $ => seq(
      '!switch', '(',
      field('key', $._value), ',',
      repeat1(seq(field('clause', $.switch_clause), ',')),
      field('default', $._value),
      ')',
    ),
    switch_clause: $ => seq(field('pattern', $._value), ':', field('value', $._value)),
  },
});
