deftype IntList = list<int>;
// <- keyword
//      ^ type.definition
//                ^ type.builtin
//                    ^ punctuation.bracket
//                     ^ type.builtin

deftype ByteList = list<bits<8>>;
//                 ^ type.builtin
//                      ^ type.builtin
//                           ^ number

deftype Matrix = list<list<Base>>;
//               ^ type.builtin
//                    ^ type.builtin
//                         ^ type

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
  CustomTy alias_val = Maker<1>;
//^ type
//         ^ property
//                     ^ type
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
  def TensorRec : 0DTensorOf<[I32]>;
//                ^ type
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

multiclass DerivedPair<string Prefix> : GenPair<Prefix>;
// <- keyword
//         ^ function.macro
//                                      ^ type
