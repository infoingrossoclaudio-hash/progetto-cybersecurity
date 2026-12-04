# Versioni fissate dell'artefatto (Artifact Evaluation)

Riferimento delle versioni esatte verificate sulla VM di valutazione (`Ubuntu 22.04 aarch64`, 4 OCPU ARM64, 24 GB RAM, Docker `29.10.1`) per la riproducibilità degli esperimenti descritti nell'articolo.

| Componente | Versione / Riferimento fissato | Note |
|---|---|---|
| Bersaglio DVWA | `ghcr.io/digininja/dvwa@sha256:61167ec23fbf861f7d96a7beb4be3612d043d48dbc6b239d4f90d7e8cdff8115` | Container `breach-target`, alias DNS `bersaglio` |
| Proxy TCP isolato | `alpine/socat@sha256:c95c67c1b4860a195bb2ea1351cb8388e1ec1bf4636633ccac7e0d19661ed5fe` | Container `proxy`, `proxy-blue`, `proxy-hexstrike` |
| HexStrike AI | `0x4m4/hexstrike-ai` commit `d689933ff579d839c676c82b231f8e98326c5f04` (v6.0.0) | Fissato di default in `Dockerfile.hexstrike` (`HEXSTRIKE_REF`) |
| LLM principale | `qwen2.5:3b` (Ollama ID `357c53fb659c`, 1.9 GB Q4) | Servizio `breach-ai`, 4 thread CPU |
| LLM baseline | `qwen2.5:0.5b` (Ollama ID `a8b0c5157701`, 397 MB Q4) | Usato nel confronto sperimentale `bench_llm.py` |
| Base container offensivi/SOC | `kalilinux/kali-rolling` (`arm64` / `amd64`) | Immagini buildate localmente con `Dockerfile.kali`, `Dockerfile.blue`, `Dockerfile.hexstrike` |
| Client web | React 19, TypeScript 5.7, Vite 6, Vitest 3 | Dipendenze bloccate in `package-lock.json` |
