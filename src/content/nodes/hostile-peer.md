---
name: hostile-peer
title: Peer-to-peer denial-of-service and isolation framework
order: 3
stack: [Go, Rust, Prometheus, Grafana]
question: How does a client cope when its neighbours attack it?
goal: a reproducible comparison of at least three clients under the same load.
---

Attackers for both network layers, devp2p and libp2p, driven by scenario files: malformed and oversized messages, gossip spam, and eclipse attempts. It measures memory, processor, bandwidth and bans, and refuses any target that is not private.
