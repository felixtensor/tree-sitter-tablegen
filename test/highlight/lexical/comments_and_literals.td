// Line comment
// <- comment

/* Outer /* inner */ outer */
// <- comment

/* L1 /* L2 /* L3 /***/ */ L2 */ L1 */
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
#ifdef include
// <- keyword.directive
//     ^ constant.macro
#else
// <- keyword.directive
#endif
// <- keyword.directive
#endif
// <- keyword.directive

class 3rdClass;
// <- keyword
//    ^ type.definition

def 0X10;
// <- keyword
//  ^ constant

def foo#endif;
// <- keyword
//     ^ operator

def Literals {
// <- keyword
//  ^ constant
  #ifdef HAS_EXTRA
//^ keyword.directive
//       ^ constant.macro
  int dec = 42;
//^ type.builtin
//    ^ property
//        ^ operator
//          ^ number
//            ^ punctuation.delimiter
  #endif
//^ keyword.directive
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
  string url = "https://llvm.org /* not comment */";
//                    ^ string
//                               ^ string
  code body = [{ return $x; }];
//^ type.builtin
//               ^ string
//                      ^ variable.parameter
}
