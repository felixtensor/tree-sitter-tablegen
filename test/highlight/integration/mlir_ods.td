include "mlir/IR/OpBase.td"
// <- keyword.import

#ifdef MLIR_MY_OPS
// <- keyword.directive
//     ^ constant.macro

class My_Op<string mnemonic> : Op<MyDialect, mnemonic>;
// <- keyword
//    ^ type.definition
//          ^ type.builtin
//                 ^ variable.parameter
//                             ^ type.builtin

multiclass My_BinaryOps<string name> {
// <- keyword
//         ^ function.macro
  def _bin : My_Op<name>;
}

let summary = "batch arithmetic op" in {
//  ^ property.builtin
  def SubOp : Op<"sub">;
//    ^ type
//            ^ type.builtin
}

def AddOp : Op<"add"> {
// <- keyword
//  ^ type
//          ^ type.builtin
  let summary = "integer addition";
//^ keyword
//    ^ property.builtin
//              ^ string
  let arguments = (ins I32:$lhs, I32:$rhs);
//    ^ property.builtin
//                         ^ variable.parameter
  let results = (outs I32:$res);
//    ^ property.builtin
  let assemblyFormat = "$lhs `,` $rhs attr-dict";
//    ^ property.builtin
  code extraClassDeclaration = [{
//^ type.builtin
//     ^ property.builtin
    int getArity() { return $lhs; }
//  ^ string
//                          ^ variable.parameter
  }];
}

#endif
// <- keyword.directive
