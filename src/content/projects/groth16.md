---
title: Groth16 from scratch
summary: A Rust implementation of the Groth16 zero-knowledge proof system over BN254, from constraints to the pairing check.
order: 1
status: complete
repo: https://github.com/0xkryvon/groth16-implementation
commit: ade1e52bddb29fae36afdc277c30c48e06c36df0
stack: [Rust, arkworks, BN254]
---

## Problem

Most people meet Groth16 through a library call that returns a proof. That hides the part that matters for security work: what the trusted setup produces, where the randomness goes, and which equation the verifier really checks. I wanted to be able to answer those questions from code I wrote.

## Approach

I used arkworks for field and curve arithmetic only, and wrote the protocol on top of it: the constraint system, the conversion to polynomials, the setup, the prover and the verifier. Each stage is its own module with its own test file, so it can be read and checked alone.

The demo proves knowledge of values that satisfy `x⁴ + 5x²y² = z`, with `x = 2`, `y = 3` and `z = 196`.

## Architecture

| Module | What it does |
|---|---|
| `r1cs` | Turns sparse constraints into three dense matrices, L, R and O |
| `qap` | Interpolates every matrix column into a polynomial over the points 1 to n, and builds the target polynomial |
| `srs` | Computes powers of tau in G1 and G2 |
| `setup` | Samples the secret values and builds the proving and verifying keys |
| `prover` | Computes the quotient polynomial, adds the blinding values `r` and `s`, and outputs A, B and C |
| `verifier` | Combines the public inputs and checks the pairing equation |

The prover refuses to continue if the witness is wrong: it asserts that `A·B − C` divides exactly by the target polynomial before it builds a proof.

## Results

- The full flow works end to end. The demo prints `Groth16 proof valid: true`.
- All seven tests pass, one per module. The verifier test also changes a public input and checks that the proof is then rejected.

## Limitations

This is a learning implementation. Do not use it to protect anything.

- **The demo hides nothing.** It treats `x` and `y` as public inputs along with `z`, so it shows that a proof is correct, not that it is private.
- **The number of public inputs is not enforced.** The verifying key keeps an element for every wire, so the verifier accepts an input list longer than the circuit's public part.
- **The setup is not a ceremony.** One process samples the secrets, uses them and drops them, without wiping memory.
- **It is slow by design.** Interpolation is plain Lagrange and group sums are done one by one. There is no FFT and no multi-scalar multiplication.
- **Nothing is saved.** Keys and proofs have no serialization format.
