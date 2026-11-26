#!/usr/bin/env python3
"""parse_pools.py — Parse official NCVEC question pool PDFs into structured JSON.

Official sources (downloaded 2026-10-24):
  technician: 2026-2030 Pool and Syllabus, Public Release with errata Feb 19 2026
    https://ncvec.org/downloads/2026-2030%20Technician%20Pool%20and%20Syllabus%20Public%20Release%20Feb%2019%202026.pdf
  general: 2023-2027 Pool and Syllabus, Public Release with 6th Errata Feb 4 2026
    https://ncvec.org/downloads/General%20Class%20Pool%20and%20Syllabus%202023-2027%20Public%20Release%20with%206th%20Errata%20Feb%204%202026.pdf
  extra: 2024-2028 Pool and Syllabus, Public Release with 4th Errata Feb 4 2026
    https://ncvec.org/downloads/2024-2028%20Extra%20Class%20Question%20Pool%20and%20Syllabus%20Public%20Release%20with%204th%20Errata%20Feb%204%202026.pdf
Release pages: see PROVENANCE.md next to this file. Pools are public domain (NCVEC QPC).

Usage:
  python3 data/parse_pools.py --pdf-dir <dir with the 3 PDFs>
    → data/pools/{level}.json + data/parse-report.json   (exit 0 iff all checks pass)
  The PDFs are not committed; --pdf-dir defaults to this script's own directory.
  Verified environment: Python 3.14.7 + pypdf 6.21.1 (the version that produced the
  committed JSON; another pypdf release can extract a few glyphs differently).

Parser v2 (2026-11-26, t_7a8e775e) — how a question block is split:
  LINE BY LINE. A line that begins with the next expected option letter ("A. ", then
  "B. ", "C. ", "D. ") starts that option; every other line continues the field being
  read (the stem before option A, otherwise the option above it). A word the PDF
  broke after its hyphen ("quarter-" / "wave") is re-joined without a space.
  v1 matched options with a single-line regex and joined everything else into the
  stem, so when an option wrapped onto a second line its tail was appended to the
  stem and the option was left truncated (e.g. T8D11 stem "...system? retransmission",
  option C ending "...sends a request for").
"""
import argparse, json, re, sys, hashlib
from pathlib import Path
import pypdf
from pypdf import PdfReader

HERE = Path(__file__).resolve().parent
PDF_DIR = HERE                      # overridden by --pdf-dir
OUT = HERE / "pools"                # overridden by --out-dir

POOLS = [
    dict(level="technician", element=2, file="tech_2026-2030_errata_2026-02-19.pdf",
         version="2026-2030", effective="2026-07-01 to 2030-06-30",
         released="2025-12-18", errata="2026-02-19 (4 questions modified, 0 deleted)",
         url="https://ncvec.org/downloads/2026-2030%20Technician%20Pool%20and%20Syllabus%20Public%20Release%20Feb%2019%202026.pdf",
         page="https://ncvec.org/index.php/2026-2030-technician-question-pool",
         exam_questions=35, pass_mark=26),
    dict(level="general", element=3, file="general_2023-2027_errata6_2026-02-04.pdf",
         version="2023-2027", effective="2023-07-01 to 2027-06-30",
         released="2023 (public release)", errata="2026-02-04 6th errata (2 withdrawn; 5 earlier errata)",
         url="https://ncvec.org/downloads/General%20Class%20Pool%20and%20Syllabus%202023-2027%20Public%20Release%20with%206th%20Errata%20Feb%204%202026.pdf",
         page="https://ncvec.org/index.php/2023-2027-general-question-pool-release",
         exam_questions=35, pass_mark=26),
    dict(level="extra", element=4, file="extra_2024-2028_errata4_2026-02-04.pdf",
         version="2024-2028", effective="2024-07-01 to 2028-06-30",
         released="2024 (public release)", errata="2026-02-04 4th errata (E4D05 withdrawn)",
         url="https://ncvec.org/downloads/2024-2028%20Extra%20Class%20Question%20Pool%20and%20Syllabus%20Public%20Release%20with%204th%20Errata%20Feb%204%202026.pdf",
         page="https://ncvec.org/index.php/2024-2028-extra-class-question-pool-release",
         exam_questions=50, pass_mark=37),
]

QID = r"([TGE]\d[A-Z]\d{2})"
QSTART = re.compile(rf"^\s*{QID}\s*\(([A-D])\)", re.M)
DELETED = re.compile(rf"^\s*{QID}\s*[-–—]?\s*Question Deleted", re.M)
SYL = re.compile(r"SUBELEMENT\s+([TGE]\d)\s*[-–—]\s*([^\[]*?)\s*\[(\d+)\s+Exam Questions?\s*[-–—]\s*(\d+)\s*[Gg]roups?\]\s*(?:(\d+)\s*Questions)?", re.M)
# one option line: "A." + text (the text may be empty when the PDF puts it on the next line)
OPT = re.compile(r"^([A-D])\.\s*(.*)$")
# a word broken after its hyphen at a line end: "quarter-", "70-", "1/2-", "A-"
HYPHEN_BREAK = re.compile(r"[\w/]-$")
# ... except a suspended unit ("17- and 12-meter"): the hyphen there is punctuation
SUSPENDED = re.compile(r"(and|or|to)\b")
PARSER = dict(version="v2-2026-11-26", script="data/parse_pools.py", extractor=f"pypdf {pypdf.__version__}")
PAGE_JUNK = re.compile(r"^\s*\d{1,3}/\d{4}\s*$", re.M)
# page header / footer / section-title lines must never end up inside a question block
FURNITURE = re.compile(r"^(?:SUBELEMENT\s|Effective\s+\d|NCVEC\b)|\bQuestion Pool\b|\bSyllabus\b", re.I)


def clean(s: str) -> str:
    s = PAGE_JUNK.sub("", s)
    s = re.sub(r"[ \t]+", " ", s)
    return s.strip()


def join_lines(lines) -> str:
    """Join the wrapped lines of one field into one string."""
    out = ""
    for ln in lines:
        ln = ln.strip()
        if not ln:
            continue
        if not out:
            out = ln
        elif HYPHEN_BREAK.search(out) and re.match(r"\w", ln) and not SUSPENDED.match(ln):
            out += ln
        else:
            out += " " + ln
    return out


def split_block(blk: str, qid: str):
    """Split one question block (text after the 'T8D11 (C)' header, before ~~) into
    (stem, options). Line based: a line starting with the next expected option letter
    starts that option; any other line continues the field read last (the stem before
    option A, otherwise the current option). Raises if the block is not exactly
    stem + A + B + C + D with no stray option-letter line."""
    stem, opts, cur = [], {}, None
    for ln in blk.split("\n"):
        ln = ln.strip()
        if not ln:
            continue
        if FURNITURE.search(ln):
            raise SystemExit(f"{qid}: page furniture inside question block: {ln[:60]!r}")
        m = OPT.match(ln)
        nxt = "ABCD"[len(opts)] if len(opts) < 4 else None
        if m and m.group(1) == nxt:
            cur = m.group(1)
            opts[cur] = [m.group(2)]
        elif m:
            raise SystemExit(f"{qid}: unexpected option line {ln[:50]!r} after {list(opts)}")
        elif cur is None:
            stem.append(ln)
        else:
            opts[cur].append(ln)
    if list(opts) != ["A", "B", "C", "D"]:
        raise SystemExit(f"{qid}: options {list(opts)} != A,B,C,D")
    q, o = join_lines(stem), {k: join_lines(v) for k, v in opts.items()}
    if not q or not all(o.values()):
        raise SystemExit(f"{qid}: empty stem or option q={q[:60]!r} opts={o}")
    return q, o


def parse(meta):
    pdf = PDF_DIR / meta["file"]
    if not pdf.is_file():
        raise SystemExit(f"{meta['level']}: PDF not found: {pdf} (pass --pdf-dir)")
    sha = hashlib.sha256(pdf.read_bytes()).hexdigest()
    text = clean("\n".join((p.extract_text() or "") for p in PdfReader(str(pdf)).pages))

    # Documented withdrawals = errata notes ("GX# – question deleted / removed from use").
    documented = set(re.findall(
        rf"\b([TGE]\d[A-Z]\d{{2}})\s*[–-]+\s*(?:question deleted|removed from use)", text, re.I))

    # Pool body = LAST listing of the first subelement header (earlier ones = syllabus
    # section and errata-quoted syllabus lines that may sit before it).
    first_sub = {"technician": "T1", "general": "G1", "extra": "E1"}[meta["level"]]
    hdrs = [m.start() for m in re.finditer(rf"SUBELEMENT\s+{first_sub}\s*[-–—]", text)]
    if len(hdrs) < 2:
        raise SystemExit(f"{meta['level']}: cannot locate pool body (headers={len(hdrs)})")
    body_at = hdrs[-1]

    # Real syllabus = last counted listing before body.
    syl = {}
    for m in SYL.finditer(text, 0, body_at):
        if m.group(5):
            syl[m.group(1)] = dict(title=m.group(2).strip(), exam=int(m.group(3)),
                                   groups=int(m.group(4)), declared=int(m.group(5)))
    if not syl:
        raise SystemExit(f"{meta['level']}: syllabus section not found")

    body = text[body_at:]
    # Tokenize: live question starts and deleted markers, in document order.
    toks = [(m.start(), "q", m) for m in QSTART.finditer(body)]
    toks += [(m.start(), "del", m) for m in DELETED.finditer(body)]
    toks.sort(key=lambda t: t[0])

    questions, deleted = [], []
    for i, (pos, kind, m) in enumerate(toks):
        end = toks[i + 1][0] if i + 1 < len(toks) else len(body)
        qid = m.group(1)
        if kind == "del":
            deleted.append(qid)
            continue
        blk = body[m.end():end].split("~~")[0]
        qtxt, opts = split_block(blk, qid)
        ref = ""
        rm = re.match(r"\[([0-9A-Za-z.,§()\- ]+)\]\s*", qtxt)
        if rm:
            ref = rm.group(1)
            qtxt = qtxt[rm.end():]
        questions.append(dict(id=qid, sub=qid[:2], group=qid[:3], correct=m.group(2),
                              ref=ref, q=qtxt, options=opts))

    checks, ok = [], True
    for sub, info in sorted(syl.items()):
        actual = sum(1 for q in questions if q["sub"] == sub)
        checks.append(dict(sub=sub, declared=info["declared"], parsed=actual,
                           match=(actual == info["declared"])))
    grp_total = sum(v["groups"] for v in syl.values())
    # The printed syllabus in the final PDFs lags the latest errata: subelements hit by a
    # late withdrawal still show the pre-withdrawal count. So syllabus equality is
    # informational; hard checks are:
    hard = []
    # 1. every group's id sequence is contiguous 1..max (withdrawals keep numbering)
    groups = {}
    for q in questions:
        groups.setdefault(q["group"], set()).add(int(q["id"][3:]))
    for qid in deleted:
        g, n = qid[:3], int(qid[3:])
        groups.setdefault(g, set()).add(n)
    for g, ns in sorted(groups.items()):
        if ns != set(range(1, max(ns) + 1)):
            hard.append(f"group {g} id gap: {sorted(set(range(1, max(ns) + 1)) - ns)}")
    # 2. body deletions exactly equal documented withdrawals
    if set(deleted) != documented:
        hard.append(f"deleted!=documented: body={sorted(deleted)} doc={sorted(documented)}")
    # 3. exam structure: one group per exam question
    if len(groups) != meta["exam_questions"]:
        hard.append(f"groups={len(groups)} != exam questions {meta['exam_questions']}")
    # 4. printed-syllabus lag vs live count must be explained by that subelement's
    #    withdrawals (headers were refreshed at some errata revision, not necessarily the
    #    latest one — e.g. General G1 shows 54 = original 57 minus the first 3
    #    withdrawals, predating the 6th-errata pair)
    for c in checks:
        lag = c["declared"] - c["parsed"]
        withdrawn_here = sum(1 for d in deleted if d[:2] == c["sub"])
        if not 0 <= lag <= withdrawn_here:
            hard.append(f"syllabus lag mismatch {c['sub']}: declared-parsed={lag} "
                        f"withdrawn={withdrawn_here}")
    # 5. wrapped-line regression guard (the v1 symptom): no text may follow the
    #    question mark inside a stem, and no word may be left broken as "xxx- yyy"
    #    or "xxx -yyy" in a stem or an option. A suspended unit as printed in the
    #    PDF ("17- and 12-meter", "26- to 28-day") is punctuation, not a break.
    broken = re.compile(r"[\w/]- (?!(?:and|or|to)\b)\w|[A-Za-z] -[A-Za-z]")
    for q in questions:
        if re.search(r"\?\s+\S", q["q"]):
            hard.append(f"{q['id']}: text after '?' in stem: {q['q'][-70:]!r}")
        for t in (q["q"], *q["options"].values()):
            if broken.search(t):
                hard.append(f"{q['id']}: broken hyphenated word: {t!r}")
    ok &= not hard and len(syl) > 0 and len(questions) > 0

    data = dict(level=meta["level"], element=meta["element"], version=meta["version"],
                effective=meta["effective"], released=meta["released"], errata=meta["errata"],
                source=dict(file=meta["file"], sha256=sha, url=meta["url"], page=meta["page"],
                            fetched="2026-10-24", public_domain=True),
                exam=dict(questions=meta["exam_questions"], pass_mark=meta["pass_mark"],
                          pool_groups=len({q["group"] for q in questions}),
                          syllabus_groups=grp_total),
                counts=dict(usable=len(questions), deleted=len(deleted),
                            deleted_ids=sorted(deleted)),
                syllabus=syl, syllabus_check=checks, hard_errors=hard, questions=questions,
                parser=PARSER)
    return data, ok


def main():
    global PDF_DIR, OUT
    ap = argparse.ArgumentParser(description="Parse official NCVEC question pool PDFs into JSON")
    ap.add_argument("--pdf-dir", default=str(HERE), help="directory holding the 3 PDFs")
    ap.add_argument("--out-dir", default=str(OUT), help="output directory (default data/pools)")
    a = ap.parse_args()
    PDF_DIR, OUT = Path(a.pdf_dir).resolve(), Path(a.out_dir).resolve()
    OUT.mkdir(parents=True, exist_ok=True)
    report, allok = {}, True
    for meta in POOLS:
        data, ok = parse(meta)
        allok &= ok
        (OUT / f"{meta['level']}.json").write_text(json.dumps(data, ensure_ascii=False, indent=1))
        bad = data["hard_errors"]
        report[meta["level"]] = dict(usable=data["counts"]["usable"],
                                     deleted=data["counts"]["deleted"],
                                     deleted_ids=data["counts"]["deleted_ids"],
                                     subelements=len(data["syllabus"]),
                                     groups=data["exam"]["pool_groups"],
                                     exam_q=data["exam"]["questions"],
                                     syllabus_lag=[c for c in data["syllabus_check"]
                                                   if not c["match"]],
                                     errors=bad, all_checks_pass=ok)
        print(f"{meta['level']:11s} usable={data['counts']['usable']:3d} "
              f"deleted={data['counts']['deleted']:2d} groups={data['exam']['pool_groups']:2d} "
              f"checks={'PASS' if ok else 'FAIL ' + str(bad)}")
    (HERE / "parse-report.json").write_text(json.dumps(report, indent=1))
    sys.exit(0 if allok else 1)


if __name__ == "__main__":
    main()
