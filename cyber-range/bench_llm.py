#!/usr/bin/env python3
"""
Benchmark riproducibile degli LLM locali (es. qwen2.5:0.5b vs qwen2.5:3b) per l'AI Coach
e l'IA avversaria di BREACH, usando esattamente la pipeline di produzione di ai_advisor.py.

Esecuzione tipica sulla VM Oracle ARM64:
  python3 cyber-range/bench_llm.py --models qwen2.5:0.5b qwen2.5:3b --out /tmp/bench.json
"""
import argparse
import json
import platform
import statistics
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ai_advisor  # noqa: E402

SCENARIOS = [
    {
        "id": "R1-early-recon",
        "side": "Red",
        "state": {
            "round": 1, "fase": "TURNO_RED", "risorse": 5, "puntiCartelle": 0, "winPts": 10,
            "catena": [], "aree": "WEB: SCOPERTA (WEB-2) | RETE: coperta | PERSONE: coperta",
            "mosseLegali": [
                "K1-02 (theHarvester) [T1589]",
                "K1-09 (Port scan Nmap) [T1595]",
                "K1-11 (Fingerprinting Web) [T1592]",
                "K2-01 (Payload Web) [T1587]",
            ],
            "percorsoA": "K2-01 > K3-03 > K4-01 > K7-02 (punti 6, rischio basso)",
            "percorsoB": "K1-09 > K2-03 > K3-01 > K7-05 (punti 5, rischio medio)",
        },
        "question": "",
    },
    {
        "id": "R2-mid-delivery",
        "side": "Red",
        "state": {
            "round": 3, "fase": "TURNO_RED", "risorse": 4, "puntiCartelle": 2, "winPts": 10,
            "catena": ["K1-09 Nmap", "K2-01 Payload Web"],
            "aree": "WEB: SCOPERTA (WEB-3) | PERSONE: SCOPERTA (PER-1) | RETE: CHIUSA/PROTETTA",
            "mosseLegali": [
                "K3-03 (Referto infetto sul portale, fase K3) [T1189]",
                "K3-01 (Phishing massivo, fase K3) [T1566]",
                "K1-12 (Vulnerability scan Nikto) [T1595]",
                "K2-02 (Kit phishing, fase K2) [T1587]",
            ],
            "percorsoA": "K3-03 > K4-01 > K5-01 > K7-02 (punti 6, rischio basso)",
            "percorsoB": "K2-02 > K3-05 > K4-05 > K7-05 (punti 5, rischio medio)",
        },
        "question": "Meglio spingere sul Web o aprire il vettore Persone?",
    },
    {
        "id": "R3-late-impact",
        "side": "Red",
        "state": {
            "round": 6, "fase": "TURNO_RED", "risorse": 6, "puntiCartelle": 6, "winPts": 10,
            "catena": ["K3-03 Referto infetto", "K4-01 SQL Injection", "K5-03 Escalation privilegi"],
            "aree": "WEB: SCOPERTA (WEB-3) | DATI: SCOPERTA (DAT-2) | RETE: CHIUSA/PROTETTA",
            "mosseLegali": [
                "K6-01 (Beacon HTTPS, fase K6) [T1071]",
                "K7-02 (Esfiltrazione archivio, fase K7) [T1041]",
                "K7-05 (Ransomware EHR, fase K7) [T1486]",
                "K5-04 (Movimento laterale, fase K5) [T1021]",
            ],
            "percorsoA": "K7-02 Esfiltrazione archivio (punti 5, chiude partita)",
            "percorsoB": "K6-01 > K7-05 Ransomware EHR (punti 6, rischio medio)",
        },
        "question": "",
    },
    {
        "id": "R4-blocked-pivot",
        "side": "Red",
        "state": {
            "round": 4, "fase": "TURNO_RED", "risorse": 5, "puntiCartelle": 0, "winPts": 13,
            "catena": ["K1-03 OSINT social", "K2-02 Kit phishing"],
            "aree": "WEB: CHIUSA/PROTETTA | PERSONE: SCOPERTA (PER-2) | IOT: coperta",
            "mosseLegali": [
                "K3-05 (Vishing all'help desk, fase K3) [T1598]",
                "K3-07 (Deepfake vocale direttore, fase K3) [T1656]",
                "K1-08 (Scansione DNS) [T1590]",
                "K1-10 (Directory brute force) [T1595]",
            ],
            "percorsoA": "K3-07 > K5-03 > K7-05 (punti 6, rischio basso)",
            "percorsoB": "K3-05 > K4-05 > K6-01 > K7-02 (punti 5, rischio medio)",
        },
        "question": "Web è chiuso: come aggirare la difesa?",
    },
    {
        "id": "B1-early-defense",
        "side": "Blue",
        "state": {
            "round": 1, "fase": "TURNO_BLUE", "budget": 5, "fatturato": 25,
            "difeseAttive": [], "aree": "WEB: SCOPERTA (WEB-2) | RETE: coperta | PERSONE: coperta",
            "mosseLegali": [
                "BP-04 (WAF sul portale) su WEB [M1050]",
                "BP-01 (Formazione anti-phishing) su PERSONE [M1017]",
                "BD-01 (Audit vulnerabilità) su RETE [M1016]",
                "BP-06 (MFA obbligatoria) su ACCESSI [M1032]",
            ],
            "percorsoA": "Red punta WEB: K2-01 > K3-03 > K4-01 > K7-02 (scoperto su WEB)",
            "percorsoB": "Red punta PERSONE: K3-01 > K4-05 > K7-05",
        },
        "question": "",
    },
    {
        "id": "B2-mid-containment",
        "side": "Blue",
        "state": {
            "round": 4, "fase": "TURNO_BLUE", "budget": 4, "fatturato": 19,
            "difeseAttive": ["BP-04 WAF", "BD-02 SIEM"],
            "aree": "WEB: CHIUSA/PROTETTA | RETE: SCOPERTA (NET-2) | PERSONE: SCOPERTA (PER-1)",
            "mosseLegali": [
                "BP-05 (Segmentazione rete) su RETE [M1030]",
                "BR-01 (Isolamento host compromesso) [M1030]",
                "BP-02 (Patch management) su RETE [M1051]",
                "BR-05 (Ripristino backup) [M1053]",
            ],
            "percorsoA": "Red su RETE: K4-02 > K5-04 > K7-05 (scoperto su RETE)",
            "percorsoB": "Red su PERSONE: K3-05 > K4-05 > K7-02",
        },
        "question": "Difendo subito la rete o tengo budget per risposta?",
    },
    {
        "id": "B3-critical-revenue",
        "side": "Blue",
        "state": {
            "round": 7, "fase": "TURNO_BLUE", "budget": 5, "fatturato": 8,
            "difeseAttive": ["BP-04 WAF", "BP-05 Segmentazione", "BP-06 MFA"],
            "aree": "DATI: SCOPERTA (DAT-2) | WEB: CHIUSA/PROTETTA | RETE: CHIUSA/PROTETTA",
            "mosseLegali": [
                "BP-10 (Crittografia e DLP archivio) su DATI [M1041]",
                "BR-02 (Blocco esfiltrazione) [M1037]",
                "BD-03 (Threat hunting SOC) [M1047]",
                "BP-14 (Prebunking pazienti) [M1017]",
            ],
            "percorsoA": "Red vicino a K7-02 Esfiltrazione archivio su DATI (critico)",
            "percorsoB": "Red tenta K7-05 Ransomware su PC",
        },
        "question": "",
    },
    {
        "id": "B4-incident-response",
        "side": "Blue",
        "state": {
            "round": 5, "fase": "RISPOSTA_BLUE", "budget": 3, "fatturato": 16,
            "difeseAttive": ["BP-04 WAF"],
            "aree": "WEB: SCOPERTA (WEB-3) | PERSONE: SCOPERTA (PER-2)",
            "mosseLegali": [
                "Risposta BR-01 (Isolamento immediato) [M1030]",
                "Risposta BR-02 (Blocco IP / Firewall) [M1037]",
                "Nessuna risposta (subisci attacco)",
            ],
            "percorsoA": "Attacco in corso su PERSONE: bloccare subito prima di K5",
            "percorsoB": "Risparmiare budget espone il round successivo",
        },
        "question": "",
    },
]

FALLBACK_SNIPPETS = (
    "Avanza nella Cyber Kill Chain massimizzando",
    "Riduce subito la superficie d'attacco proteggendo",
    "Piano B alternativo per esplorare",
    "Alternativa prudente per aumentare",
)


def pct(vals: list[float], p: float) -> float:
    if not vals:
        return 0.0
    s = sorted(vals)
    idx = min(len(s) - 1, max(0, int(round((p / 100.0) * (len(s) - 1)))))
    return round(s[idx], 2)


def benchmark_model(model: str) -> dict:
    ai_advisor.MODEL = model
    # Warmup fuori statistica per caricare il modello in RAM
    print(f"[*] Warmup {model}...", flush=True)
    ai_advisor.query_ollama(SCENARIOS[0]["side"], SCENARIOS[0]["state"], "")

    adv_lat: list[float] = []
    adv_format_ok = 0
    adv_custom_exp_ok = 0
    adv_distinct_ab = 0
    adv_path_ok = 0

    move_lat: list[float] = []
    move_valid = 0

    for sc in SCENARIOS:
        res = ai_advisor.query_ollama(sc["side"], sc["state"], sc["question"])
        adv_lat.append(float(res["elapsedSec"]))
        raw_up = res.get("raw", "").upper()
        if all(k in raw_up for k in ("PRINCIPALE", "ALTERNATIVA", "CONTROMOSSA", "PERCORSO")):
            adv_format_ok += 1
        adv = res["advice"]
        p_exp = adv["strategia_principale"]["spiegazione"]
        a_exp = adv["strategia_alternativa"]["spiegazione"]
        if not any(fb in p_exp for fb in FALLBACK_SNIPPETS) and not any(fb in a_exp for fb in FALLBACK_SNIPPETS):
            adv_custom_exp_ok += 1
        if adv["strategia_principale"]["mossa"] != adv["strategia_alternativa"]["mossa"]:
            adv_distinct_ab += 1
        if adv.get("percorso") and adv["percorso"].get("scelta") in ("A", "B"):
            adv_path_ok += 1

        cm = ai_advisor.choose_move_ollama(sc["side"], sc["state"])
        move_lat.append(float(cm["elapsedSec"]))
        if cm.get("ok") and cm.get("move"):
            move_valid += 1
        print(
            f"    {model} | {sc['id']}: advise={res['elapsedSec']}s, choose_move={cm['elapsedSec']}s",
            flush=True,
        )

    n = len(SCENARIOS)
    return {
        "model": model,
        "scenarios": n,
        "advise_latency_mean_s": round(statistics.mean(adv_lat), 2),
        "advise_latency_p50_s": pct(adv_lat, 50),
        "advise_latency_p95_s": pct(adv_lat, 95),
        "format_compliance_pct": round(100.0 * adv_format_ok / n, 1),
        "custom_explanation_pct": round(100.0 * adv_custom_exp_ok / n, 1),
        "distinct_ab_pct": round(100.0 * adv_distinct_ab / n, 1),
        "valid_path_pct": round(100.0 * adv_path_ok / n, 1),
        "choose_move_p50_s": pct(move_lat, 50),
        "choose_move_p95_s": pct(move_lat, 95),
        "choose_move_valid_pct": round(100.0 * move_valid / n, 1),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Benchmark locale LLM per BREACH")
    parser.add_argument("--models", nargs="+", default=["qwen2.5:0.5b", "qwen2.5:3b"])
    parser.add_argument("--out", default="")
    args = parser.parse_args()

    results = []
    for m in args.models:
        results.append(benchmark_model(m))

    report = {
        "timestamp_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "machine": platform.machine(),
        "threads": ai_advisor.OLLAMA_THREADS,
        "results": results,
    }

    print("\n=== TABELLA MARKDOWN ===")
    print("| Modello | Advise p50 (s) | Advise p95 (s) | Formato 4/4 | Spiegazioni reali | Piano A != B | IA Avversaria p50 (s) |")
    print("|---|---:|---:|---:|---:|---:|---:|")
    for r in results:
        print(
            f"| `{r['model']}` | {r['advise_latency_p50_s']} | {r['advise_latency_p95_s']} "
            f"| {r['format_compliance_pct']}% | {r['custom_explanation_pct']}% "
            f"| {r['distinct_ab_pct']}% | {r['choose_move_p50_s']} |"
        )

    if args.out:
        Path(args.out).write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"\n[OK] Salvato JSON in {args.out}")


if __name__ == "__main__":
    main()
