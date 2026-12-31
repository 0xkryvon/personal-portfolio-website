---
name: bal-diff
title: Block access list differential fuzzer
order: 1
stack: [Rust, Python, Docker]
question: Can one block be valid for one client and invalid for another?
goal: a planted bug in a patched client is caught, and shrunk to a small reproduction automatically.
---

Generates transactions that fight over the same storage, corrupts their access lists, and submits the same block to several execution clients through the Engine API. Then it compares verdicts, state roots and errors.
