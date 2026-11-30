"""Simulatore di BREACH v2 (Red vs Blue, Clinica Santa Venera).

Giocatori automatici con euristiche semplici. Serve a misurare il bilanciamento,
non a giocare bene: entrambi i lati giocano in modo ragionevole ma non ottimo.

Uso: python3 sim.py [partite_per_configurazione]
"""
import random
import sys
from collections import Counter, defaultdict

# ---------------------------------------------------------------------------
# DATI
# ---------------------------------------------------------------------------
AREAS = ["WEB", "RETE", "PERSONE", "FISICO", "FORNITORI", "IOT"]
VULNS = {  # id: (area, gravità)
    "WEB-1": ("WEB", "Alta"), "WEB-2": ("WEB", "Critica"), "WEB-3": ("WEB", "Alta"),
    "RETE-1": ("RETE", "Critica"), "RETE-2": ("RETE", "Alta"),
    "PERS-1": ("PERSONE", "Alta"), "PERS-2": ("PERSONE", "Media"),
    "FIS-1": ("FISICO", "Media"), "FIS-2": ("FISICO", "Alta"),
    "FORN-1": ("FORNITORI", "Alta"), "FORN-2": ("FORNITORI", "Media"),
    "IOT-1": ("IOT", "Critica"), "IOT-2": ("IOT", "Media"),
}

# Carte Red: id -> dict(phase, cost, P, traces, unlocks, req_ind, req_vuln, ...)
def R(phase, cost, P=0, tr=(), un=(), ind=(), vuln=None, **kw):
    d = dict(phase=phase, cost=cost, P=P, traces=list(tr), unlocks=list(un),
             ind=list(ind), vuln=vuln)
    d.update(kw)
    return d

RED = {
    # K1
    "K1-01": R(1, 1, un=["K2-01", "K3-01"], gain=["I-PERS"], peek="dorks"),
    "K1-02": R(1, 1, un=["K2-01", "K2-06", "K3-01"], gain=["I-PERS"]),
    "K1-03": R(1, 1, un=["K2-03", "K2-06"], gain=["I-PERS", "I-FIS"]),
    "K1-04": R(1, 1, un=["K2-04"], peek=["RETE|IOT"]),
    "K1-05": R(1, 1, un=["K2-05"], ind=["I-PERS"], peek=["PERSONE"]),
    "K1-06": R(1, 1, un=["K2-04"], peek=["WEB"]),
    "K1-07": R(1, 1, xforce=True),
    "K1-08": R(1, 1, un=["K4-08"], gain=["I-FORN"], peek=["FORNITORI"]),
    "K1-09": R(1, 1, tr=["NET"], un=["K2-04"], peek=["RETE", "IOT"], active=True),
    "K1-10": R(1, 1, tr=["WEB"], un=["K7-03", "K2-04"], peek=["WEB"], active=True, webtool=True),
    "K1-11": R(1, 1, tr=["WEB"], un=["K2-04", "K4-03"], peek=["WEB"], gain=["I-PERS"], active=True, webtool=True),
    "K1-12": R(1, 1, tr=["WEB", "WEB"], un=["K2-04", "K4-04"], peek=["WEB"], active=True, webtool=True),
    "K1-13": R(1, 2, tr=["NET", "WEB"], un=["K2-04"], peek=["ANY", "ANY"], active=True),
    "K1-14": R(1, 1, tr=["FIS"], un=["K2-03", "K3-06"], gain=["I-FIS"], peek=["FISICO"], active=True),
    "K1-15": R(1, 1, tr=["UMANO"], un=["K2-06"], peek=["PERSONE"], active=True),
    # K2
    "K2-01": R(2, 1, un=["K3-01", "K3-02", "K3-03"], ind=["I-PERS"]),
    "K2-02": R(2, 2, un=["K3-01", "K3-02", "K7-08"], ind=["I-PERS"]),
    "K2-03": R(2, 1, un=["K3-04"], ind=["I-FIS"]),
    "K2-04": R(2, 1, un=["K4-02", "K4-03", "K4-04", "K4-06", "K4-07"], vuln="SEVERE"),
    "K2-05": R(2, 2, un=["K4-05", "K7-09"], vuln=["PERS-1"], gain=["I-CRED"]),
    "K2-06": R(2, 2, un=["K3-05", "K3-07"], ind=["I-PERS"]),
    # K3
    "K3-01": R(3, 2, 2, ["MAIL", "UMANO"], ["K4-01"], ["I-PERS"]),
    "K3-02": R(3, 3, 3, ["MAIL"], ["K4-01"], ["I-PERS"]),
    "K3-03": R(3, 3, 3, ["WEB"], ["K4-01"]),
    "K3-04": R(3, 2, 2, ["FIS", "END"], ["K4-10"]),
    "K3-05": R(3, 2, 3, ["UMANO", "AUTH"], ["K4-05"], ["I-PERS"], gain=["I-CRED"], vish=True),
    "K3-06": R(3, 3, 3, ["FIS"], ["K4-09", "K4-10"], ["I-FIS"]),
    "K3-07": R(3, 3, 4, ["UMANO"], ["K5-03"], ["I-PERS"]),
    # K4
    "K4-01": R(4, 3, 3, ["END"], ["K5-02", "K5-05"]),
    "K4-02": R(4, 3, 5, ["NET", "AUTH"], ["K5-02", "K5-03", "K5-04"], vuln=["RETE-1"]),
    "K4-03": R(4, 3, 4, ["WEB"], ["K5-01"], vuln=["WEB-1"]),
    "K4-04": R(4, 3, 4, ["WEB", "DATI"], ["K5-01", "K7-01"], vuln=["WEB-3"]),
    "K4-05": R(4, 2, 2, ["AUTH"], ["K5-03", "K5-04"], ["I-CRED"]),
    "K4-06": R(4, 3, 4, ["AUTH"], ["K5-04", "K6-03"], vuln=["IOT-1", "IOT-2"], iot=True),
    "K4-07": R(4, 3, 4, ["AUTH"], ["K5-03", "K5-04"], vuln=["RETE-2"]),
    "K4-08": R(4, 2, 4, ["NET"], ["K5-04", "K5-05"], ["I-FORN"], vuln=["FORN-1", "FORN-2"]),
    "K4-09": R(4, 2, 2, ["FIS"], ["K5-02", "K7-01"], vuln=["FIS-1"]),
    "K4-10": R(4, 3, 3, ["END"], ["K5-02"], vuln=["FIS-2"]),
    # K5
    "K5-01": R(5, 2, 3, ["WEB", "END"], ["K6-01", "K7-01"]),
    "K5-02": R(5, 3, 3, ["END"], ["K6-01", "K6-02"], tough=True),
    "K5-03": R(5, 4, 4, ["AUTH", "END"], ["K6-01", "K6-02", "K7-04", "K7-05"]),
    "K5-04": R(5, 2, 3, ["NET", "AUTH"], ["K5-03", "K6-01"]),
    "K5-05": R(5, 3, 4, ["END"], ["K5-03", "K6-02"]),
    # K6
    "K6-01": R(6, 3, 3, ["NET"], ["K7-01", "K7-02", "K7-05"]),
    "K6-02": R(6, 3, 4, ["NET"], ["K7-02", "K7-04"]),
    "K6-03": R(6, 3, 3, ["NET"], ["K7-06"]),
    # K7
    "K7-01": R(7, 3, 4, ["DATI", "AUTH"], [], act="read1"),
    "K7-02": R(7, 3, 5, ["NET", "DATI"], ["K7-07"], act="exfil2"),
    "K7-03": R(7, 3, 3, ["WEB"], [], vuln=["WEB-2"], act="exfil1"),
    "K7-04": R(7, 4, 5, ["DATI"], [], act="alter"),
    "K7-05": R(7, 3, 6, ["END", "NET", "DATI", "UMANO"], ["K7-07"], act="ransom"),
    "K7-06": R(7, 3, 4, ["NET"], [], act="ddos"),
    "K7-07": R(7, 3, 3, ["SOCIAL"], [], act="extort", social=True),
    "K7-08": R(7, 3, 3, ["SOCIAL"], [], act="fakenews", social=True),
    "K7-09": R(7, 3, 4, ["SOCIAL", "AUTH"], [], ["I-CRED"], act="account", social=True),
}
RED_EXTRA = ["K1-02", "K1-09", "K3-01", "K5-04"]

# Carte Blue
def B(kind, cost, P=None, chk=(), dur=None, slot=False, support=False, **kw):
    d = dict(kind=kind, cost=cost, P=P, chk=set(chk), dur=dur, slot=slot, support=support)
    d.update(kw)
    return d

PERM = 99
BLUE = {
    "BP-01": B("instant", 2, closes={"WEB-1", "WEB-3", "RETE-1"}),
    "BP-02": B("instant", 2, closes={"WEB-2", "RETE-2", "FIS-1", "IOT-1", "IOT-2"}),
    "BP-03": B("slot", 5, 5, ["AUTH"], PERM, True, kill_ind={"I-CRED"}),
    "BP-04": B("slot", 4, 4, ["WEB"], PERM, True, waf=True),
    "BP-05": B("slot", 4, 4, ["NET"], PERM, True),
    "BP-06": B("slot", 3, 3, ["MAIL"], 4, True),
    "BP-07": B("slot", 3, 2, ["MAIL", "UMANO"], 3, True),
    "BP-08": B("slot", 4, 3, ["UMANO", "AUTH"], PERM, True, closes={"PERS-2"}),
    "BP-09": B("slot", 4, 3, ["FIS", "END"], PERM, True, closes={"FIS-2"}, kill_ind={"I-FIS"}),
    "BP-10": B("slot", 4, 3, ["NET"], PERM, True, closes={"FORN-1", "FORN-2"}, kill_ind={"I-FORN"}),
    "BP-11": B("slot", 4, 4, ["AUTH", "END"], PERM, True, minphase=5),
    "BP-12": B("slot", 3, None, [], PERM, True, crypto=True),
    "BP-13": B("slot", 3, None, [], PERM, True, backup=True),
    "BP-14": B("slot", 4, 4, ["SOCIAL"], PERM, True),
    "BD-01": B("slot", 5, None, ["NET", "WEB", "AUTH", "END", "DATI"], PERM, True, support=True),
    "BD-02": B("slot", 4, 3, ["NET"], PERM, True),
    "BD-03": B("slot", 3, 3, ["WEB"], 4, True),
    "BD-04": B("slot", 4, 4, ["END"], 4, True),
    "BD-05": B("slot", 4, 5, ["DATI"], 4, True),
    "BD-06": B("slot", 4, 4, ["SOCIAL"], 4, True),
    "BD-07": B("slot", 2, None, ["FIS"], 4, True, support=True),
    "BD-08": B("slot", 2, None, ["UMANO"], PERM, True, support=True),
    "BD-09": B("instant", 2),
    "BD-10": B("instant", 1, hibp=True),
    "BD-11": B("instant", 2, va=2),
    "BD-12": B("instant", 3, va=3),
    "BD-13": B("response", 3, 6, ["DATI"], minphase=7, honeypot=True),
    "BR-01": B("instant", 2, irplan=True),
    "BR-02": B("response", 3, 4, ["END", "NET"], isolate=True),
    "BR-03": B("instant", 2, hunt=True),
    "BR-04": B("instant", 2, rotate=True),
    "BR-05": B("instant", 2, restore=True),
    "BR-06": B("instant", 1, notify=True),
    "BR-07": B("instant", 2, comms=True),
    "BR-08": B("response", 3, 5, ["SOCIAL"], takedown=True),
    "BR-09": B("response", 2, 4, ["SOCIAL"]),
}
BLUE_EXTRA = ["BP-01", "BP-02", "BP-07", "BR-03", "BR-06", "BR-07"]

PATIENTS = [  # nome, valore, fiducia, speciale
    ("Lombardi", 1, 3, None), ("Ferri", 1, 1, "review"), ("Conti", 2, 2, None),
    ("Russo", 3, 2, None), ("DeLuca", 3, 1, None), ("Bellini", 3, 1, "vip"),
    ("Marino", 2, 2, None), ("Esposito", 2, 3, "dialisi"), ("Greco", 3, 1, None),
    ("Gallo", 1, 2, None), ("Romano", 2, 1, "fake"), ("Ricci", 1, 2, "staff"),
]

AGENTS = {
    "Script kiddie": dict(res=4, win_pts=6),
    "Criminalità org.": dict(res=5, win_pts=10),
    "Hacktivista": dict(res=4, win_pts=None, win_leave=4),
    "Insider": dict(res=3, win_pts=6),
    "APT": dict(res=6, win_pts=12, max_att=3),
}

# ---------------------------------------------------------------------------
# PARTITA
# ---------------------------------------------------------------------------
class Game:
    def __init__(self, agent, cfg, rng):
        self.rng, self.cfg, self.agent = rng, cfg, agent
        self.A = dict(AGENTS[agent]); self.A.update(cfg.get("agents", {}).get(agent, {}))
        # superficie
        self.surface = {}
        for a in AREAS:
            pool = [v for v, (ar, _) in VULNS.items() if ar == a] + ["SAFE"]
            self.surface[a] = rng.choice(pool)
        self.closed = set()
        self.red_known = set()   # aree viste dal Red
        self.blue_known = set()  # aree viste dal Blue
        self.cubes = set()
        # mazzi
        rd = list(RED) + RED_EXTRA
        if cfg.get("toolkit"):
            rd = [c for c in rd if RED[c]["phase"] != 1]
        bd = list(BLUE) + BLUE_EXTRA
        rng.shuffle(rd); rng.shuffle(bd)
        self.rdeck, self.bdeck = rd, bd
        self.rhand, self.bhand = [], []
        self.catena = []
        self.ind = set()
        self.slots = []  # [id, durata_restante, rivelata]
        self.res = self.bud = 0
        # pazienti
        pts = rng.sample(PATIENTS, 8)
        self.pat = [dict(n=n, v=v, f=f, sp=s, out=False, viol=False, timer=None) for n, v, f, s in pts]
        self.fatt = cfg.get("fatt", 20)
        self.points = 0
        self.left = 0
        self.alter_ok = 0
        self.ransom = False
        self.ransom_hit = False
        self.ddos = 0
        self.pending_gdpr = []  # round di scadenza
        self.xforce = False
        self.events = ["wrongmail", "patchtue", "newcve", "news", "xmas", "garante", "newforn", "fakenews"]
        rng.shuffle(self.events)
        self.seen_traces = Counter()
        self.stats = Counter()
        self.max_phase = 0
        if agent == "Insider":
            self.ind |= {"I-PERS", "I-FIS", "I-CRED"}
            self.catena.append("K4-05")
        for c in cfg.get("blue_start", []):
            self.slots.append([c, BLUE[c]["dur"], False])

    # -------------------------------------------------- utilità
    def draw(self, who, n):
        deck, hand = (self.rdeck, self.rhand) if who == "R" else (self.bdeck, self.bhand)
        while len(hand) < n and deck:
            hand.append(deck.pop())

    def vuln_open_known(self, vid):
        a = VULNS[vid][0]
        return self.surface[a] == vid and a in self.red_known and vid not in self.closed

    def unlocked(self):
        u = set()
        for c in self.catena:
            u |= set(RED[c]["unlocks"])
        return u

    def red_cost(self, cid):
        c = RED[cid]; cost = c["cost"]
        if self.agent == "Script kiddie" and (c.get("active") or cid == "K2-04"):
            cost = 0
        if self.agent == "Criminalità org." and cid in ("K7-05", "K7-07"):
            cost -= 1
        if self.agent == "Hacktivista" and c.get("social"):
            cost -= 1
        return max(0, cost)

    def playable(self, cid, unl):
        c = RED[cid]
        if self.agent == "Script kiddie" and cid in ("K2-01", "K2-06", "K3-07"):
            return False
        if self.agent == "APT" and cid == "K7-03":
            return False
        if c["phase"] > 1 and cid not in unl:
            return False
        if any(i not in self.ind for i in c["ind"]):
            return False
        v = c["vuln"]
        if v == "SEVERE":
            if not any(self.vuln_open_known(x) and VULNS[x][1] in ("Alta", "Critica") for x in VULNS):
                return False
        elif v:
            if not any(self.vuln_open_known(x) for x in v):
                return False
        if c.get("xforce") and not any(self.vuln_open_known(x) for x in VULNS):
            return False
        if cid == "K7-07" and not any(p["viol"] for p in self.pat):
            return False
        return True

    def red_value(self, cid):
        """Quanto vale per il Red giocare questa carta adesso."""
        c = RED[cid]
        if c["phase"] == 1:
            gain = sum(1 for g in c.get("gain", []) if g not in self.ind)
            pk = c.get("peek")
            new = 0
            if pk == "dorks":
                new = 1 if "WEB" not in self.red_known and self.surface["WEB"] == "WEB-2" else 0
            elif pk:
                for a in pk:
                    if a == "ANY":
                        new += 1 if len(self.red_known) < 6 else 0
                    elif a == "RETE|IOT":
                        new += 1 if ("RETE" not in self.red_known or "IOT" not in self.red_known) else 0
                    else:
                        new += 1 if a not in self.red_known else 0
            if c.get("webtool") and self.revealed("BP-04"):
                new = 0
            if c.get("xforce"):
                return 3 if not self.xforce else 0
            if gain + new == 0:
                return 0
            return 2 + gain + new - (1 if c.get("active") else 0) * 0.5
        if c["phase"] == 2:
            new_unl = set(c["unlocks"]) - self.unlocked()
            if not new_unl and not set(c.get("gain", [])) - self.ind:
                return 0
            return 6
        # attacchi
        est = self.est_block(cid)
        if est:
            return 0.5  # probabile blocco: solo se non c'è altro
        return 10 + c["phase"] * 2 + c["P"] * 0.3

    def revealed(self, bid):
        return any(s[0] == bid and s[2] for s in self.slots)

    def traces_of(self, cid):
        t = list(RED[cid]["traces"])
        if self.agent == "Insider" and RED[cid]["phase"] >= 3 and "AUTH" not in t:
            t.append("AUTH")
        return t

    def att_P(self, cid):
        c = RED[cid]; P = c["P"]
        if c.get("iot"):
            P = 4 if self.vuln_open_known("IOT-1") else 2
        if c.get("vish") and self.vuln_open_known("PERS-2"):
            P += 1
        if self.agent == "Hacktivista" and c.get("social"):
            P += 1
        return P

    def est_block(self, cid):
        """Il Red stima il blocco guardando solo le difese già rivelate."""
        T = set(self.traces_of(cid)); P = self.att_P(cid)
        sup = sum(1 for s in self.slots if s[2] and BLUE[s[0]]["support"] and BLUE[s[0]]["chk"] & T)
        for s in self.slots:
            b = BLUE[s[0]]
            if s[2] and b["P"] and b["chk"] & T:
                if b["P"] + len(b["chk"] & T) - 1 + min(2, sup) >= P:
                    return True
        return False

    # -------------------------------------------------- difesa
    def defense_options(self, cid):
        """Restituisce opzioni (forza, costo, origine, id) per il Blue."""
        c = RED[cid]; T = self.traces_of(cid); Ts = set(T); P = self.att_P(cid)
        sup = sum(1 for s in self.slots if BLUE[s[0]]["support"] and BLUE[s[0]]["chk"] & Ts)
        sup = min(2, sup)
        opts = []
        def force(b):
            matched = [t for t in T if t in b["chk"]]
            return b["P"] + max(0, len(set(matched)) - 1) + sup
        for s in self.slots:
            b = BLUE[s[0]]
            if b["P"] and b["chk"] & Ts and c["phase"] >= b.get("minphase", 0):
                opts.append((force(b), 0, "slot", s))
        for h in self.bhand:
            b = BLUE[h]
            if b["kind"] == "response" and b["chk"] & Ts and c["phase"] >= b.get("minphase", 0):
                opts.append((force(b), b["cost"], "hand", h))
        return opts, P

    def blue_respond(self, cid):
        opts, P = self.defense_options(cid)
        good = [o for o in opts if o[0] >= P and o[1] <= self.bud]
        if good:
            good.sort(key=lambda o: (o[1], o[0]))
            f, cost, src, ref = good[0]
            self.apply_defense(src, ref, cost, cid)
            return True
        # piano di risposta: somma di due primarie
        if "BR-01" in self.bhand and self.bud >= 2 and len(opts) >= 2:
            opts2 = sorted([o for o in opts if o[1] <= self.bud - 2], key=lambda o: -o[0])
            if len(opts2) >= 2:
                a, b = opts2[0], opts2[1]
                if a[0] + b[0] >= P and a[1] + b[1] + 2 <= self.bud:
                    self.bhand.remove("BR-01"); self.bud -= 2
                    self.apply_defense(*a[2:], a[1], cid)
                    self.apply_defense(*b[2:], b[1], cid)
                    self.stats["irplan"] += 1
                    return True
        return False

    def apply_defense(self, src, ref, cost, cid):
        if src == "slot":
            ref[2] = True
            b = BLUE[ref[0]]
        else:
            self.bhand.remove(ref); self.bud -= cost
            b = BLUE[ref]
            if b.get("isolate"):
                k4 = [c for c in self.catena if RED[c]["phase"] == 4]
                if k4:
                    self.catena.remove(k4[0])
            if b.get("honeypot") and self.rhand:
                self.rhand.pop(self.rng.randrange(len(self.rhand)))
            if b.get("takedown") and "K2-02" in self.catena:
                self.catena.remove("K2-02")
        for i in b.get("kill_ind", ()):
            self.ind.discard(i)

    def blue_plan(self, rnd):
        hand = self.bhand
        # 1) istantanee utili
        acted = True
        while acted:
            acted = False
            for h in list(hand):
                b = BLUE[h]
                if b["kind"] != "instant" or b["cost"] > self.bud:
                    continue
                use = False
                if b.get("closes"):
                    tgt = [a for a in self.blue_known if self.surface[a] in b["closes"] and self.surface[a] not in self.closed]
                    if tgt:
                        self.closed.add(self.surface[tgt[0]]); use = True
                elif b.get("va"):
                    unknown = [a for a in AREAS if a not in self.blue_known]
                    if unknown:
                        unknown.sort(key=lambda a: a not in self.cubes)
                        for a in unknown[:b["va"]]:
                            self.blue_known.add(a)
                        use = True
                elif b.get("hibp"):
                    if "PERSONE" not in self.blue_known or (self.surface["PERSONE"] == "PERS-1" and "PERS-1" not in self.closed):
                        self.blue_known.add("PERSONE")
                        if self.surface["PERSONE"] == "PERS-1":
                            self.closed.add("PERS-1")
                        use = True
                elif b.get("rotate"):
                    if "I-CRED" in self.ind:
                        self.ind.discard("I-CRED")
                        k4 = [c for c in self.catena if RED[c]["phase"] == 4 and "AUTH" in RED[c]["traces"]]
                        if k4:
                            self.catena.remove(k4[0])
                        use = True
                elif b.get("hunt"):
                    siem = any(s[0] == "BD-01" for s in self.slots)
                    lim = 4 + (1 if siem else 0)
                    cand = [c for c in self.catena if RED[c]["phase"] >= 3 and RED[c]["P"] <= lim
                            and not (RED[c].get("tough") and lim < 5)]
                    if cand:
                        cand.sort(key=lambda c: -RED[c]["phase"])
                        self.catena.remove(cand[0]); use = True
                elif b.get("notify"):
                    if self.pending_gdpr:
                        self.pending_gdpr.pop(0); use = True
                elif b.get("restore"):
                    if self.ransom and any(s[0] == "BP-13" for s in self.slots):
                        self.ransom = False; use = True
                elif b.get("comms"):
                    low = sorted([p for p in self.pat if not p["out"] and p["f"] <= 1], key=lambda p: -p["v"])
                    if low:
                        for p in low[:2]:
                            p["f"] += 1
                        use = True
                if use:
                    hand.remove(h); self.bud -= b["cost"]; acted = True
                    break
        # 2) schieramento difese
        self.slots = [s for s in self.slots if s[1] > 0]
        reserve = 0
        if any(BLUE[h]["kind"] == "response" for h in hand):
            reserve = min(3, min(BLUE[h]["cost"] for h in hand if BLUE[h]["kind"] == "response"))
        if self.cfg.get("blue_reserve") is not None:
            reserve = self.cfg["blue_reserve"]
        cands = [h for h in hand if BLUE[h]["kind"] == "slot" and not any(s[0] == h for s in self.slots)]
        prio = {"BD-01": 9, "BP-03": 8, "BP-05": 7, "BD-05": 7, "BP-04": 6, "BD-04": 6, "BD-02": 5,
                "BP-06": 5, "BP-08": 4, "BP-09": 4, "BP-11": 5, "BP-07": 4, "BD-06": 3, "BP-14": 3,
                "BD-03": 4, "BP-10": 3, "BP-13": 3, "BP-12": 3, "BD-07": 2, "BD-08": 2}
        def score(h):
            b = BLUE[h]
            s = prio.get(h, 1) + sum(self.seen_traces[t] for t in b["chk"]) * 1.5
            if b.get("backup") and self.ransom:
                s += 10
            if b.get("closes") and any(self.surface[a] in b["closes"] for a in self.blue_known):
                s += 3
            return s
        cands.sort(key=score, reverse=True)
        for h in cands:
            b = BLUE[h]
            if len(self.slots) >= 5:
                break
            if b["cost"] <= self.bud - reserve or (b["cost"] <= self.bud and reserve and score(h) > 12):
                hand.remove(h); self.bud -= b["cost"]
                self.slots.append([h, b["dur"], False])
                for v in b.get("closes", ()):
                    self.closed.add(v)
                if not b.get("waf"):
                    pass

    # -------------------------------------------------- effetti sui pazienti
    def hit(self, p, dmg):
        if p["out"]:
            return
        p["f"] -= dmg
        if p["f"] <= 0 and p["timer"] is None:
            p["timer"] = 2 if p["sp"] == "dialisi" else 0
        self.check_leave(p)

    def check_leave(self, p):
        if p["timer"] == 0 and not p["out"]:
            p["out"] = True; self.left += 1
            self.fatt -= p["v"] * 2 + (1 if p["sp"] == "review" else 0)

    def violate(self, n, dmg, rnd, kind):
        live = [p for p in self.pat if not p["out"]]
        if self.agent == "Hacktivista":
            live.sort(key=lambda p: (p["f"], -p["v"]))
        else:
            live.sort(key=lambda p: (p["viol"], -p["v"]))
        crypto = any(BLUE[s[0]].get("crypto") for s in self.slots)
        for p in live[:n]:
            d = dmg
            if crypto and kind == "exfil":
                d = 1
            if not p["viol"]:
                p["viol"] = True
                if self.agent != "Hacktivista":
                    self.points += p["v"]
                if p["sp"] == "vip":
                    self.fatt -= 2
                if p["sp"] == "staff":
                    self.ind.add("I-PERS")
            self.hit(p, d)
        self.pending_gdpr.append(rnd + 1)

    def do_action(self, cid, rnd):
        a = RED[cid].get("act")
        prebunk = any(s[0] == "BP-14" for s in self.slots)
        if a == "read1":
            self.violate(1, 1, rnd, "read")
        elif a == "exfil2":
            self.violate(2, 2, rnd, "exfil")
        elif a == "exfil1":
            self.violate(1, 2, rnd, "exfil")
        elif a == "alter":
            self.violate(1, 2, rnd, "alter"); self.fatt -= 2; self.alter_ok += 1
        elif a == "ransom":
            self.ransom = True; self.ransom_hit = True
            for p in self.pat:
                self.hit(p, 1)
            self.pending_gdpr.append(rnd + 1)
        elif a == "ddos":
            self.ddos = 2
        elif a in ("extort", "fakenews", "account"):
            d = 0 if prebunk else 1
            if a == "extort":
                tg = [p for p in self.pat if p["viol"]]
            elif a == "fakenews":
                tg = [p for p in self.pat if p["f"] <= 1 or (p["sp"] == "fake" and p["f"] <= 2)]
            else:
                tg = list(self.pat)
            for p in tg:
                if d:
                    self.hit(p, d)

    # -------------------------------------------------- red
    def peek(self, c, cid):
        pk = c.get("peek")
        if not pk:
            return []
        waf = any(s[0] == "BP-04" for s in self.slots)
        if c.get("webtool") and waf:
            return []
        seen = []
        if pk == "dorks":
            if self.surface["WEB"] == "WEB-2":
                seen = ["WEB"]
        else:
            for a in pk:
                if a == "ANY":
                    un = [x for x in AREAS if x not in self.red_known and x not in seen]
                    if un:
                        seen.append(self.rng.choice(un))
                elif a == "RETE|IOT":
                    seen.append("RETE" if "RETE" not in self.red_known else "IOT")
                else:
                    seen.append(a)
        for a in seen:
            self.red_known.add(a); self.cubes.add(a)
        return seen

    def phase_draw(self, cfg):
        """Mazzi separati per fase: il Red sceglie la fase, guarda le prime 3 e ne tiene 1."""
        if not hasattr(self, "piles"):
            self.piles = defaultdict(list)
            for c in self.rdeck:
                self.piles[RED[c]["phase"]].append(c)
            self.rdeck = [None]  # il mazzo unico non esiste più
        for _ in range(cfg.get("draw_n", 2)):
            unl = self.unlocked()
            # fase di frontiera: la più alta con carte sbloccate che non ho in mano
            want = None
            for ph in range(7, 1, -1):
                if any(c in unl and c not in self.rhand for c in self.piles[ph]):
                    want = ph; break
            if want is None:
                want = 2 if self.piles[2] else 3
            pile = self.piles[want]
            if not pile:
                continue
            top = pile[-3:]
            top.sort(key=lambda c: (self.playable(c, unl) or c in unl, RED[c]["P"]))
            pick = top[-1]
            pile.remove(pick)
            for c in top[:-1]:
                pile.remove(c); pile.insert(0, c)
            self.rhand.append(pick)
        if len(self.rhand) > cfg.get("hand_max", 7):
            unl = self.unlocked()
            self.rhand.sort(key=lambda h: (self.playable(h, unl), RED[h]["phase"]))
            while len(self.rhand) > cfg.get("hand_max", 7):
                self.rhand.pop(0)

    def red_turn(self, rnd):
        attacks = 0
        max_att = self.A.get("max_att", 2)
        played_any_attack = False
        used_tools = set()
        while True:
            unl = self.unlocked()
            cands = []
            pool = list(self.rhand)
            if self.cfg.get("toolkit"):
                pool += [c for c in RED if RED[c]["phase"] == 1 and c not in used_tools]
            for h in pool:
                if self.red_cost(h) > self.res or not self.playable(h, unl):
                    continue
                if RED[h]["phase"] >= 3 and attacks >= max_att:
                    continue
                v = self.red_value(h)
                if v > 0:
                    cands.append((v, h))
            if not cands:
                break
            cands.sort(reverse=True)
            cid = cands[0][1]
            c = RED[cid]
            if cid in self.rhand:
                self.rhand.remove(cid)
            else:
                used_tools.add(cid)
            self.res -= self.red_cost(cid)
            self.stats["red_played"] += 1
            if c["phase"] == 1:
                seen = self.peek(c, cid)
                for g in c.get("gain", []):
                    self.ind.add(g)
                if c.get("xforce"):
                    self.xforce = True
                if c.get("active"):
                    Ts = set(c["traces"])
                    if any(BLUE[s[0]]["chk"] & Ts for s in self.slots):
                        for a in seen:
                            self.blue_known.add(a)
                        self.stats["recon_detected"] += 1
                if cid not in self.catena:
                    self.catena.append(cid)
                continue
            if c["phase"] == 2:
                for g in c.get("gain", []):
                    self.ind.add(g)
                self.catena.append(cid)
                continue
            # attacco
            attacks += 1; played_any_attack = True
            for t in self.traces_of(cid):
                self.seen_traces[t] += 1
            P_bonus = 1 if (self.xforce and c["vuln"]) else 0
            if P_bonus:
                RED_TMP = self.att_P
            blocked = self.blue_respond_bonus(cid, P_bonus)
            if P_bonus:
                self.xforce = False
            if blocked:
                self.stats["blocked"] += 1
                continue
            self.stats["success"] += 1
            self.max_phase = max(self.max_phase, c["phase"])
            for g in c.get("gain", []):
                self.ind.add(g)
            if c["phase"] < 7 or c["unlocks"]:
                self.catena.append(cid)
            if c.get("act"):
                self.do_action(cid, rnd)
                self.stats["act_" + c["act"]] += 1
            if self.red_won():
                return
        if not played_any_attack:
            self.stats["red_idle_rounds"] += 1

    def blue_respond_bonus(self, cid, bonus):
        if not bonus:
            return self.blue_respond(cid)
        orig = RED[cid]["P"]
        RED[cid]["P"] = orig + bonus
        try:
            return self.blue_respond(cid)
        finally:
            RED[cid]["P"] = orig

    # -------------------------------------------------- vittoria
    def red_won(self):
        A = self.A
        if self.fatt <= 0:
            return True
        if A.get("win_pts") and self.points >= A["win_pts"]:
            return True
        if A.get("win_leave") and self.left >= A["win_leave"]:
            return True
        if self.agent == "Criminalità org." and self.ransom_hit and self.fatt <= 10:
            return True
        if self.agent == "APT" and self.alter_ok >= 2:
            return True
        return False

    def cause(self):
        if self.fatt <= 0: return "fatturato"
        if self.agent == "Criminalità org." and self.ransom_hit and self.fatt <= 10: return "ransomware"
        if self.agent == "APT" and self.alter_ok >= 2: return "alterazione"
        if self.A.get("win_leave") and self.left >= self.A["win_leave"]: return "pazienti"
        return "cartelle"

    # -------------------------------------------------- evento
    def event(self, rnd):
        if rnd < 2 or not self.events:
            return {}
        e = self.events.pop()
        mods = {}
        if e == "wrongmail":
            live = [p for p in self.pat if not p["out"]]
            if live:
                self.hit(self.rng.choice(live), 1)
            self.pending_gdpr.append(rnd + 1)
        elif e == "newcve":
            un = [a for a in AREAS if a not in self.red_known]
            if un:
                self.red_known.add(self.rng.choice(un))
        elif e == "news":
            mods["bud"] = 2
        elif e == "xmas":
            mods["bud"] = -1
        elif e == "garante":
            self.fatt -= 3 * len(self.pending_gdpr)
        elif e == "newforn":
            if self.surface["FORNITORI"] in ("SAFE",) or self.surface["FORNITORI"] in self.closed:
                self.surface["FORNITORI"] = self.rng.choice(["FORN-1", "FORN-2"])
                self.red_known.discard("FORNITORI"); self.blue_known.discard("FORNITORI")
        return mods

    # -------------------------------------------------- round
    def play(self):
        cfg = self.cfg
        hand_n = cfg.get("hand", 5)
        for rnd in range(1, cfg.get("rounds", 10) + 1):
            mods = self.event(rnd)
            self.res = min(self.res, 2) + self.A["res"] + cfg.get("red_bonus", 0)
            self.bud = min(self.bud, 2) + cfg.get("blue_bud", 5) + mods.get("bud", 0)
            if cfg.get("phase_piles"):
                self.phase_draw(cfg)
            elif cfg.get("draw_n"):
                for _ in range(cfg["draw_n"]):
                    if self.rdeck:
                        self.rhand.append(self.rdeck.pop())
                if len(self.rhand) > cfg.get("hand_max", 7):
                    unl = self.unlocked()
                    self.rhand.sort(key=lambda h: (self.playable(h, unl), -RED[h]["phase"]))
                    while len(self.rhand) > cfg.get("hand_max", 7):
                        self.rhand.pop(0)
            else:
                self.draw("R", hand_n)
            self.draw("B", hand_n)
            if not self.rhand and not self.rdeck:
                return "Blue", rnd
            self.blue_plan(rnd)
            self.red_turn(rnd)
            if self.red_won():
                self.stats["cause_" + self.cause()] += 1
                return "Red", rnd
            # fine round
            for s in self.slots:
                if s[1] != PERM:
                    s[1] -= 1
            if self.ransom:
                self.fatt -= 2
            if self.ddos:
                self.fatt -= 2; self.ddos -= 1
            for p in self.pat:
                if p["timer"] and p["timer"] > 0:
                    p["timer"] -= 1
                    self.check_leave(p)
            due = [d for d in self.pending_gdpr if d <= rnd]
            self.fatt -= 3 * len(due)
            self.pending_gdpr = [d for d in self.pending_gdpr if d > rnd]
            if cfg.get("mulligan"):
                # scarta fino a N carte inutilizzabili e ripesca
                unl = self.unlocked()
                dead = [h for h in self.rhand if not self.playable(h, unl)][: cfg["mulligan"]]
                for h in dead:
                    self.rhand.remove(h); self.rdeck.insert(0, h)
                self.draw("R", hand_n)
            if self.red_won():
                self.stats["cause_" + self.cause()] += 1
                return "Red", rnd
        return "Blue", cfg.get("rounds", 10)


def run(cfg, n, seed=1):
    out = {}
    for ag in AGENTS:
        rng = random.Random(seed)
        wins = 0; lens = []; st = Counter(); maxph = Counter(); pts = []; fatt = []
        for _ in range(n):
            g = Game(ag, cfg, rng)
            w, r = g.play()
            wins += w == "Red"; lens.append(r); st.update(g.stats)
            maxph[g.max_phase] += 1; pts.append(g.points); fatt.append(g.fatt)
        out[ag] = dict(red=wins / n, rounds=sum(lens) / n, st={k: v / n for k, v in st.items()},
                       k7=sum(v for k, v in maxph.items() if k == 7) / n,
                       pts=sum(pts) / n, fatt=sum(fatt) / n)
    return out


def report(name, res):
    print(f"\n=== {name}")
    print(f"{'Threat Agent':18} {'Red%':>5} {'round':>6} {'K7%':>5} {'punti':>6} {'fatt':>5} {'idle':>5} {'att.ok':>6} {'bloc':>5} {'rilev':>5}")
    for ag, r in res.items():
        s = r["st"]
        print(f"{ag:18} {r['red']*100:5.0f} {r['rounds']:6.1f} {r['k7']*100:5.0f} {r['pts']:6.1f} {r['fatt']:5.1f} "
              f"{s.get('red_idle_rounds',0):5.1f} {s.get('success',0):6.1f} {s.get('blocked',0):5.1f} {s.get('recon_detected',0):5.1f}  "
              + " ".join(f"{k[6:]}={v*100:.0f}%" for k, v in sorted(s.items()) if k.startswith("cause_")))


if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
    import json
    V3 = {"toolkit": True, "phase_piles": True, "draw_n": 3, "hand_max": 7, "fatt": 25,
          "agents": {"Script kiddie": {"win_pts": 5, "res": 5}, "Criminalità org.": {"win_pts": 7},
                     "Hacktivista": {"win_leave": 3, "res": 5}, "Insider": {"win_pts": 5, "res": 3},
                     "APT": {"win_pts": 8}}}
    variants = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {"Regole v3": V3}
    for name, cfg in variants.items():
        report(name, run(cfg, n))
