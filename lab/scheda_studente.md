# Scheda studente — Laboratorio BREACH

Nome: _______________________  Data: ____________  Bersaglio (IP Metasploitable): ____________

Compila una riga per ogni esercizio svolto. Nella colonna **Difesa** scrivi la carta/mitigazione di BREACH che avrebbe fermato l'attacco: è il collegamento tra ciò che hai fatto (attacco) e ciò che il Blue Team farebbe (difesa).

## 1. Ricognizione
| Esercizio | Comando usato | Cosa hai trovato | Tecnica ATT&CK | Difesa che lo ferma |
|---|---|---|---|---|
| Scansione porte (Nmap) | | | T1595 / T1046 | |
| Scansione web (Dirb/Nikto) | | | T1595.002 | |

Porte aperte più interessanti che hai trovato: ______________________________________________

## 2-4. Primo accesso
| Esercizio | Comando / modulo Metasploit | Hai ottenuto la shell? (sì/no) | Utente ottenuto | Difesa |
|---|---|---|---|---|
| vsftpd backdoor | | | | Patch (M1051) |
| Samba usermap | | | | Patch, segmentazione |
| Tomcat default | | | | Hardening (M1027), MFA |
| Hydra SSH | | | | MFA, blocco tentativi |

## 5. SQL injection (DVWA)
- Injection a mano provata: ________________________________  Ha funzionato? ______
- Database trovati con sqlmap: _____________________________________________________
- Utenti/hash estratti dalla tabella `users`: ______________________________________
- **Prova della difesa:** rimetti DVWA su security **high** e riprova. Risultato: __________________
- Tecnica ATT&CK: T1190 / T1213 · Difese: codice sicuro, WAF (M1050), DLP (M1057)

## 6. Dopo la shell
| Comando | A cosa serve | Cosa hai visto |
|---|---|---|
| `id`, `uname -a` | capire dove sei | |
| `cat /etc/passwd` | elenco utenti | |
| `cat /etc/shadow` | hash password | |
| `netstat -tulpn` | servizi attivi | |

## Conclusioni (da discutere in classe)
1. Quale attacco ti è sembrato più facile? Perché Metasploitable era così vulnerabile?
   
2. Per ciascun attacco riuscito, quale singola difesa l'avrebbe fermato del tutto?
   
3. Cosa cambia tra l'attacco "simulato" nel gioco BREACH e quello "reale" nel laboratorio?
   
4. Dopo aver messo DVWA su security **high**, quali attacchi non funzionano più? Cosa ti dice questo sul valore di scrivere codice sicuro?

---

Ricorda: **spegni le macchine** a fine esercitazione e non usare mai questi strumenti fuori dal laboratorio.
