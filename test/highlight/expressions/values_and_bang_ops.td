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
  string pasted = "a" # "b";
//                    ^ operator
  dag pattern = (ins I32:$lhs, $rhs);
//^ type.builtin
//                       ^ variable.parameter
//                             ^ variable.parameter
  int member = Rec.field_val;
//                ^ punctuation.delimiter
//                 ^ variable.member
  bits<4> slice = Val{3...0};
//                    ^ number
//                     ^ operator
  bits<4> dash = Val{7 - 4};
//                     ^ operator
  Foo anon = Maker<1>;
//^ type
//           ^ type
}
