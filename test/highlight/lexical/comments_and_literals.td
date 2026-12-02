// Line comment
// <- comment

/* Outer /* inner */ outer */
// <- comment

include "mlir/IR/OpBase.td"
// <- keyword.import
//      ^ string

#ifndef GUARD_TD
// <- keyword.directive
//      ^ constant.macro
#define GUARD_TD
// <- keyword.directive
//      ^ constant.macro
#else
// <- keyword.directive
#endif
// <- keyword.directive

def Literals {
// <- keyword
//  ^ constant
  int dec = 42;
//^ type.builtin
//    ^ property
//        ^ operator
//          ^ number
//            ^ punctuation.delimiter
  int hex = 0xFF;
//          ^ number
  bit flag = true;
//^ type.builtin
//           ^ boolean
  bit unset = ?;
//            ^ constant.builtin
  string msg = "hello\nworld";
//^ type.builtin
//             ^ string
//                   ^ string.escape
  code body = [{ return $x; }];
//^ type.builtin
//               ^ string
//                      ^ variable.parameter
}
