defvar GlobalLimit = 4;
// <- keyword
//     ^ variable
//                 ^ operator
//                   ^ number

foreach i = 0...3 in {
// <- keyword
//      ^ variable
//           ^ operator
//                ^ keyword
  if true then {
//^ keyword
//   ^ boolean
//        ^ keyword
    dump "active";
//  ^ keyword
//       ^ string
  } else {
//  ^ keyword
    assert false, "unreachable";
//  ^ keyword
//         ^ boolean
  }
}

foreach k = C.Zero...C.Two in def;
// <- keyword
//      ^ variable
//            ^ variable.member
//                ^ operator
//                     ^ variable.member

multiclass DumpMC {
// <- keyword
//         ^ function.macro
  dump "hi";
//^ keyword
//     ^ string
}

let append items = [1], prepend tags = ["a"] in {
// <- keyword
//  ^ keyword
//         ^ property
//                      ^ keyword
//                              ^ property
//                                           ^ keyword
  def Item {
    let append = 42;
//  ^ keyword
//      ^ property
    let prepend = 99;
//  ^ keyword
//      ^ property
    let append append = [5];
//  ^ keyword
//      ^ keyword
//             ^ property
  }
}

let prepend prepend = [1] in def Y;
//  ^ keyword
//          ^ property
//                        ^ keyword
