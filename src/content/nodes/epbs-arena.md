---
name: epbs-arena
title: Adversarial testbed for proposer-builder separation
order: 2
stack: [Go, Starlark, Python]
question: Do payment and liveness rules hold when a builder lies?
goal: every scenario runs from one command and reports which rules held.
---

A configurable malicious builder on a private multi-client network. It withholds payloads, reveals them late, signs two at once or sends invalid ones, while checks watch payments, liveness and fork choice.
