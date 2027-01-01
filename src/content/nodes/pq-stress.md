---
name: pq-stress
title: Stress lab for post-quantum transactions
order: 5
status: complete
repo: https://github.com/0xkryvon/post-quantum-dos-lab.git
stack: [Rust, Python]
question: What do larger, slower signatures cost a node under attack?
goal: a report of what an attack costs both sides, before and after each defence.
---

Benchmarks post-quantum signature schemes against ECDSA, adds an experimental verification path on a private chain, then floods the mempool with large and invalid transactions to test early checks and per-peer limits.
