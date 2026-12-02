# tree-sitter-tablegen

[![CI](https://github.com/felixtensor/tree-sitter-tablegen/actions/workflows/ci.yml/badge.svg)](https://github.com/felixtensor/tree-sitter-tablegen/actions/workflows/ci.yml)

[TableGen](https://llvm.org/docs/TableGen/index.html) grammar for [tree-sitter](https://github.com/tree-sitter/tree-sitter).

## Coverage

Verified against upstream `llvm-project` (MLIR, LLVM, Clang, LLDB):

| Corpus | Files | Parsed | Pass Rate |
| --- | ---: | ---: | ---: |
| Bundled examples (`examples/**/*.td`) | 160 | 160 | 100.00% |
| MLIR (`mlir/include/mlir/**/*.td`) | 344 | 344 | 100.00% |
| LLVM IR, Targets & Include (`llvm/{include,lib/Target}/**/*.td`) | 660 | 660 | 100.00% |
| Clang (`clang/include/clang/**/*.td`) | 99 | 99 | 100.00% |
| LLDB (`lldb/{source,include,tools}/**/*.td`) | 30 | 30 | 100.00% |
| **Total upstream production `.td` files** | **1,133** | **1,133** | **100.00%** |

## Development

```sh
npm install
npm run compile
npm test
npm run test:examples
npm run fuzz
```

## References

- [tree-sitter](https://github.com/tree-sitter/tree-sitter) — General-purpose parsing library
- [TableGen Programmer's Reference](https://llvm.org/docs/TableGen/ProgRef.html)
- [tblgen — Description to C++ Code](https://llvm.org/docs/CommandGuide/tblgen.html)
- [TableGen Syntax — MLIR](https://mlir.llvm.org/docs/DefiningDialects/Operations/#tablegen-syntax)

## License

[Apache-2.0 WITH LLVM-exception](./LICENSE)
