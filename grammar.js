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

// Operator precedence ladder (lowest to highest, matching TGParser::ParseValue).
const PREC = {
  TRAILING_PASTE: 1,
  PASTE: 2,
  SUFFIX: 3,
};

// Global reserved keywords matching `TGLexer::LexIdentifier()` (26 keywords).
// `append` and `prepend` are contextual keywords in `let` statements, not reserved.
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
    $._error_sentinel,
  ],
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

    include_directive: $ => seq('include', $.string_literal),
    preprocessor_directive: $ => choice(
      seq(alias($._preproc_define, '#define'), $.macro_name),
      seq(alias($._preproc_ifdef, '#ifdef'), $.macro_name),
      seq(alias($._preproc_ifndef, '#ifndef'), $.macro_name),
      alias($._preproc_else, '#else'),
      alias($._preproc_endif, '#endif'),
    ),
    // Separate token from `identifier` (word) so reserved keywords remain valid
    // macro names (e.g. `#ifdef include`, per TGLexer::prepLexMacroName).
    macro_name: _ => token(prec(1, /[A-Za-z_][A-Za-z0-9_]*/)),

    // =========================================================================
    // Comments & literals
    // =========================================================================
    line_comment: _ => token(seq('//', /[^\r\n]*/)),

    // Standard identifiers start with `[A-Za-z_]`; leading-digit identifiers
    // (e.g. `3rdX`, `0DTensorOf`, `0X10`) come from the external scanner and
    // surface uniformly as `identifier` via `_identifier`.
    _identifier: $ => choice(alias($._leading_digit_ident, $.identifier), $.identifier),
    identifier: _ => token(/[A-Za-z_][A-Za-z0-9_]*/),
    integer_literal: _ => token(prec(1, /0x[0-9a-fA-F]+|0b[01]+|[+-]?[0-9]+/)),

    // Adjacent string literals concatenate into one node (TGParser::ParseSimpleValue).
    // Inner content is scanned by external `_string_content` before `block_comment` /
    // `line_comment` so comment delimiters inside strings are never hijacked.
    string_literal: $ => prec.left(repeat1($._string_atom)),
    _string_atom: $ => seq('"', repeat(choice($._string_content, $.escape_sequence)), token.immediate('"')),
    escape_sequence: _ => token.immediate(/\\["\\tn']/),

    boolean_literal: _ => choice('true', 'false'),
    unset_value: _ => '?',

    // =========================================================================
    // Types
    // =========================================================================
    _type: $ => choice(
      'bit', 'int', 'string', 'dag', 'code',
      seq('bits', '<', $.integer_literal, '>'),
      seq('list', '<', $._type, '>'),
      $._identifier, // ClassID
    ),
    // Visible alias for highlight and AST queries.
    type: $ => $._type,

    // =========================================================================
    // Declarations & control flow
    // =========================================================================
    class_definition: $ => seq(
      'class', $._identifier, optional($.template_parameters), optional($.parent_class_list), $.body,
    ),
    def_definition: $ => seq('def', optional($.object_name), optional($.parent_class_list), $.body),
    defm_definition: $ => seq('defm', optional($.object_name), $.parent_class_list, ';'),
    // Matches TGParser::ParseValue(..., ParseNameMode): `{` begins the record
    // body rather than a bit-range suffix on the object name.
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
      prec.left(PREC.PASTE, seq($._name_value, '#', $._name_value)),
      prec.left(PREC.TRAILING_PASTE, seq($._name_value, '#')),
    ),
    defset_definition: $ => seq('defset', $.type, $._identifier, '=', '{', repeat($._top_level_item), '}'),
    deftype_definition: $ => seq('deftype', $._identifier, '=', $.type, ';'),
    dump_statement: $ => seq('dump', $._value, ';'),

    foreach_statement: $ => seq(
      'foreach', $._identifier, '=', choice($.range_list, alias($._foreach_range_piece, $.range_piece), $._value), 'in',
      choice(seq('{', repeat($._top_level_item), '}'), $._top_level_item),
    ),

    if_statement: $ => prec.right(seq(
      'if', $._value, 'then', $._if_body, optional(seq('else', $._if_body)),
    )),
    _if_body: $ => choice(seq('{', repeat($._top_level_item), '}'), $._top_level_item),

    let_statement: $ => seq(
      'let', $.let_item, repeat(seq(',', $.let_item)), 'in',
      choice(seq('{', repeat($._top_level_item), '}'), $._top_level_item),
    ),
    _let_field_name: $ => choice(
      $._identifier,
      alias('append', $.identifier),
      alias('prepend', $.identifier),
    ),
    let_item: $ => choice(
      seq($.let_mode, $._let_field_name, optional($.range_list), '=', $._value),
      seq($._let_field_name, optional($.range_list), '=', $._value),
    ),

    multiclass_definition: $ => seq(
      'multiclass', $._identifier, optional($.template_parameters),
      choice(
        seq($.parent_class_list, ';'),
        seq(optional($.parent_class_list), '{', repeat($._multiclass_body_item), '}'),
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
    parent_class: $ => seq($._identifier, optional(seq('<', optional($.argument_list), '>'))),

    body: $ => choice(';', seq('{', repeat($._body_item), '}')),
    _body_item: $ => choice(
      $.field_declaration, $.let_assignment, $.defvar_statement,
      $.assert_statement, $.dump_statement,
    ),

    field_declaration: $ => seq(optional('field'), $.type, $._identifier, optional(seq('=', $._value)), ';'),
    let_assignment: $ => choice(
      seq('let', $.let_mode, $._let_field_name, optional($.range_list), '=', $._value, ';'),
      seq('let', $._let_field_name, optional($.range_list), '=', $._value, ';'),
    ),
    let_mode: _ => choice('append', 'prepend'),
    defvar_statement: $ => seq('defvar', $._identifier, '=', $._value, ';'),
    assert_statement: $ => seq('assert', $._value, ',', $._value, ';'),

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
      prec.left(PREC.PASTE, seq($._value, '#', $._value)),
      prec.left(PREC.TRAILING_PASTE, seq($._value, '#')),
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
    // Emit `$N` (positional) and `$name` as one token inside code literals for uniform highlighting.
    variable_substitution: _ => token.immediate(seq('$', /[A-Za-z0-9_]+/)),

    anonymous_record: $ => seq($._identifier, '<', optional($.argument_list), '>'),
    bits_value: $ => seq('{', commaSepTrailing($._value), '}'),
    list_value: $ => seq('[', commaSepTrailing($._value), ']', optional(seq('<', $.type, '>'))),

    // DAG `(op arg1, arg2, ...)`: operator and first arg are whitespace-separated; trailing comma allowed.
    dag_value: $ => seq('(', $.dag_arg, commaSepTrailing($.dag_arg), ')'),
    dag_arg: $ => choice(seq($._value, optional(seq(':', $.variable_name))), $.variable_name),
    variable_name: _ => token(seq('$', /[A-Za-z_][A-Za-z0-9_]*/)),

    // =========================================================================
    // Suffixes, ranges & slices
    // =========================================================================
    _value_suffix: $ => choice($.value_suffix_braces, $.value_suffix_brackets, $.value_suffix_dot),
    value_suffix_braces: $ => $.range_list,
    value_suffix_brackets: $ => seq(
      '[', $.slice_element, repeat(seq(',', $.slice_element)), optional(','), ']',
    ),
    value_suffix_dot: $ => seq('.', $._identifier),

    range_list: $ => seq('{', $.range_piece, repeat(seq(',', $.range_piece)), '}'),
    range_piece: $ => prec(1, choice(
      $._value,
      seq($._value, '...', $._value),
      seq($._value, '-', $._value),
      seq($._value, $.integer_literal),
    )),
    _foreach_range_piece: $ => choice(
      seq($._value, '...', $._value),
      seq($._value, '-', $._value),
      seq($._value, $.integer_literal),
    ),
    slice_element: $ => choice(
      $._value,
      seq($._value, '...', $._value),
      seq($._value, '-', $._value),
      seq($._value, $.integer_literal),
    ),

    // =========================================================================
    // Templates & arguments
    // =========================================================================
    template_parameters: $ => seq('<', $.template_parameter, repeat(seq(',', $.template_parameter)), '>'),
    template_parameter: $ => seq($.type, $._identifier, optional(seq('=', $._value))),

    argument_list: $ => choice(
      seq($.positional_arguments, optional(seq(',', $.named_arguments))),
      $.named_arguments,
    ),
    positional_arguments: $ => commaSep1($._value),
    named_arguments: $ => commaSep1($.named_argument),
    named_argument: $ => seq($._identifier, '=', $._value),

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
      $.bang_operator, optional(seq('<', $.type, '>')),
      '(', commaSepTrailing($._value), ')',
    ),
    cond_operator_call: $ => seq(
      '!cond', '(', $.cond_clause, repeat(seq(',', $.cond_clause)), optional(','), ')',
    ),
    cond_clause: $ => seq($._value, ':', $._value),
    switch_operator_call: $ => seq(
      '!switch', '(', $._value, ',', repeat1(seq($.switch_clause, ',')), $._value, ')',
    ),
    switch_clause: $ => seq($._value, ':', $._value),
  },
});
