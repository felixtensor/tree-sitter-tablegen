deftype IntList = list<int>;
// <- keyword
//      ^ type.definition
//                ^ type.builtin
//                    ^ punctuation.bracket
//                     ^ type.builtin

class Base<int Width = 8, CustomTy Ref = ?> {
// <- keyword
//    ^ type.definition
//         ^ type.builtin
//             ^ variable.parameter
//                     ^ number
//                        ^ type
//                                 ^ variable.parameter
  field bits<8> encoding = ?;
//^ keyword
//      ^ type.builtin
//           ^ number
//              ^ property
}

defset list<Base> AllItems = {
// <- keyword
//          ^ type
//                ^ constant
  def Derived : Base<Width = 16>;
//^ keyword
//    ^ constant
//            ^ punctuation.delimiter
//              ^ type
//                   ^ variable.parameter
}

multiclass GenPair<string Prefix> : Base<4> {
// <- keyword
//         ^ function.macro
//                        ^ variable.parameter
//                                  ^ type
  defm _sub : OtherPair<Prefix>;
//^ keyword
//            ^ type
}
