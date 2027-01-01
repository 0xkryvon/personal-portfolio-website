---
name: fork-sentinel
title: Early warning for consensus divergence
order: 4
status: complete
repo: https://github.com/0xkryvon/client-divergence-monitor.git
stack: [Go, TypeScript, SQL, Prometheus]
question: How fast can you notice that clients no longer agree?
goal: an induced split is detected, explained and replayed, with measured detection time and false alarms.
---

Watches heads, state roots and participation across client pairs, and ignores ordinary short reorganisations. When clients really split, it saves the block, logs and traces, then rebuilds the failure locally.
