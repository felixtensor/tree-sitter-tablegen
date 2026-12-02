# tree-sitter-tablegen

[![CI](https://github.com/felixtensor/tree-sitter-tablegen/actions/workflows/ci.yml/badge.svg)](https://github.com/felixtensor/tree-sitter-tablegen/actions/workflows/ci.yml)

[TableGen](https://llvm.org/docs/TableGen/index.html) grammar for [tree-sitter](https://github.com/tree-sitter/tree-sitter),
aligned with upstream LLVM `TGLexer.cpp` and `TGParser.cpp`.

## Documentation

- [Architecture & Public AST Surface](docs/ARCHITECTURE.md) — named nodes, `field(...)` contracts, scanner invariants, and contributor gates.
- [Queries & Highlight Policy](docs/QUERIES.md) — capture vocabulary, MLIR ODS predicates, C++ injections, tags, folds, and indents.
- [Changelog](CHANGELOG.md) — release history and breaking AST changes.

## Coverage

Verified against upstream `llvm-project` (MLIR + LLVM + Clang + LLDB):

| Corpus | Files | Parsed | Pass Rate |
| --- | ---: | ---: | ---: |
| Bundled repository examples (`examples/**/*.td`) | 160 | 160 | 100.00% |
| MLIR (`mlir/include/mlir/**/*.td`) | 344 | 344 | 100.00% |
| LLVM IR & Target & Include (`llvm/{include,lib/Target}/**/*.td`) | 660 | 660 | 100.00% |
| Clang (`clang/include/clang/**/*.td`) | 99 | 99 | 100.00% |
| LLDB (`lldb/{source,include,tools}/**/*.td`) | 30 | 30 | 100.00% |
| **Total upstream production `.td` files** | **1,133** | **1,133** | **100.00%** |

## Development

```bash
tree-sitter generate
tree-sitter test
tree-sitter parse --quiet --stat 'examples/**/*.td'
cargo test
```

## References

- [tree-sitter](https://github.com/tree-sitter/tree-sitter) — General-purpose parsing library
- [TableGen Programmer's Reference](https://llvm.org/docs/TableGen/ProgRef.html)
- [tblgen - Description to C++ Code](https://llvm.org/docs/CommandGuide/tblgen.html)
- [TableGen Syntax - MLIR](https://mlir.llvm.org/docs/DefiningDialects/Operations/#tablegen-syntax)

## License

[Apache-2.0 WITH LLVM-exception](./LICENSE)
