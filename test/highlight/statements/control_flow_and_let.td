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

let append items = [1], prepend tags = ["a"] in {
// <- keyword
//  ^ keyword
//         ^ property
//                      ^ keyword
//                              ^ property
//                                           ^ keyword
  def Item {
    let append items = [2];
//  ^ keyword
//      ^ keyword
//             ^ property
  }
}
