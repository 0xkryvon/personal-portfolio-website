---
title: Blockchain CTF infrastructure
summary: A hardened launcher that gives every team its own private Ethereum node behind an authenticated, allowlisted RPC gateway.
order: 3
status: complete
repo: https://github.com/GDGAlgiers/gdg-algiers-blockchain-ctf-infra
commit: e7f16042217c4c86e1e977e3be0b33422a9782f4
stack: [Python, Flask, web3.py, Anvil, Docker, Next.js]
credits:
  - name: TCP1P CTF Blockchain Infra
    url: https://github.com/TCP1P/TCP1P-CTF-Blockchain-Infra
    for: the launcher, instance manager and web app this version hardens
  - name: Paradigm CTF infrastructure
    url: https://github.com/paradigmxyz/paradigm-ctf-infrastructure
    for: the original design and the proof-of-work ticket
---

## Problem

A blockchain challenge gives each team something dangerous: a full Ethereum development node with real RPC access. Players are there to attack, and the node is easier to attack than the contract.

The version I started from had three weak points. It forwarded any method that began with `eth`, `web3` or `net`. The node held unlocked accounts, including the one that deploys the challenge. And knowing an instance's ID was enough to use it.

Together these meant a player could ask the node to send a transaction from the deployer's account, and skip the challenge.

## Approach

I treated the RPC gateway as the security boundary and assumed every request is hostile. The node itself should hold nothing worth stealing, and each request has to earn its way through.

## Architecture

**Lifecycle.** A team solves a proof of work and gets a ticket. The launcher starts a private Anvil node on a random local port, deploys the challenge, and returns an RPC address that only that team can use. The instance ends by itself after 30 minutes.

**The gateway.** Every request passes the checks in the diagram above before it reaches the node:

| Check | What it enforces |
|---|---|
| Token | A random 256-bit token per instance, compared in constant time. The ID alone is not enough |
| Allowlist | 32 named methods. Everything else is refused, including all of Anvil's admin methods |
| Signer | A raw transaction is decoded and its sender recovered. Only the player's account may submit |
| Capacity | 32 calls at a time, 120 requests a minute, no batches, 1 MB per request |

**The node.** Anvil runs with zero unlocked accounts. The launcher funds the deployer over the local connection, signs the deployment itself, and sends it as a raw transaction, exactly as a player would.

**Secrets.** Private keys, the seed and the token stay in memory. What is written to disk has them removed.

**Starting and failing.** A file lock stops one team from starting two instances at once. If a deployment fails, its node is terminated instead of being left running.

**Deployment.** The container listens on the local interface only and expects a TLS proxy in front. It refuses to start without a flag and a public origin, and session cookies are secure by default.

## Results

- The path from a player's request to the deployer's account is closed at three separate layers: the allowlist, the signer check and the node having no unlocked accounts.
- The web app was redesigned to the GDG Algiers CTF identity and names each challenge from its configuration.

## Limitations

- Most of the codebase is TCP1P's. They have since archived this version in favour of its successor, Chainpit.
- Only the Ethereum challenge ships in the repository. The Cairo and Solana code paths are there, but their challenge folders are not, and the deploy-all script still lists them.
- Ethereum instances have no WebSocket access, although the launcher still returns a WebSocket address.
- Because secrets live in memory, restarting the launcher ends every running instance.
- There are no automated tests yet. The gateway's checks deserve them first.
