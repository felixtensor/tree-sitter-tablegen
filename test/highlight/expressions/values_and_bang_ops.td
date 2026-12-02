def Exprs {
  int sum = !add(1, 2);
//          ^ function.builtin
//              ^ punctuation.bracket
//               ^ number
//                ^ punctuation.delimiter
  int chosen = !cond(true: 1, false: 0);
//             ^ function.builtin
//                   ^ boolean
//                       ^ punctuation.delimiter
  int mapped = !switch(k, 0: 1, 2: 3, 9);
//             ^ function.builtin
  list<Foo> all = !instances<Foo>();
//                ^ function.builtin
//                           ^ type
  string pasted = "a" # "b";
//                    ^ operator
  dag pattern = (ins I32:$lhs, $rhs);
//^ type.builtin
//                       ^ variable.parameter
//                             ^ variable.parameter
  dag sliced = (P[0] GPR:$val);
//               ^ punctuation.bracket
//                ^ number
//                 ^ punctuation.bracket
//                       ^ variable.parameter
  dag pasted_op = (foo#bar $a);
//                    ^ operator
//                         ^ variable.parameter
  int member = Rec.field_val;
//                ^ punctuation.delimiter
//                 ^ variable.member
  bits<4> slice = Val{3...0};
//                    ^ number
//                     ^ operator
  bits<4> dash = Val{7 - 4};
//                     ^ operator
  bits<1> glc = cpol{CPolBit.GLC};
//                          ^ punctuation.delimiter
//                           ^ variable.member
  Foo anon = Maker<1>;
//^ type
//           ^ type
}
