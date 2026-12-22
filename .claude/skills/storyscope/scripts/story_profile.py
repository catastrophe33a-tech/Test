#!/usr/bin/env python3
"""Compare a story's narrative choices with StoryScope's human and AI rates.

  story_profile.py questions [--set core|claude|all]
  story_profile.py report labels.json [--json]

labels.json: {"FEATURE_ID": "value", "MULTI_SELECT_ID": ["a", "b"], ...}
"""
import argparse
import json
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "references" / "features.json"
SKIP = {"n/a", "na", "", "none_applicable"}
# Held-out half of the study's stories: 10th, 50th, 90th percentile of counts.
REFERENCE = {"human": {"ai_common": (9, 14, 19), "human_common": (12, 18, 24)},
             "AI": {"ai_common": (16, 22, 27), "human_common": (5, 10, 16)}}


def lean(option):
    """Which side an option is clearly more common on, or '' if neither."""
    ai, human = option["ai"], option["human"]
    if ai - human >= 8 and ai >= 1.25 * human:
        return "ai"
    if human - ai >= 8 and human >= 1.25 * ai:
        return "human"
    return ""


def find_option(feature, answer):
    """Match an answer to an option: exact, then leading number, then unique prefix."""
    text = str(answer).strip().lower()
    options = feature["options"]
    for o in options:
        if text in (o["value"].lower(), o["label"].lower()):
            return o
    if feature["type"] in ("scale", "ordinal") and text.isdigit():
        hits = [o for o in options if o["label"].startswith(text)]
    else:
        hits = [o for o in options if len(text) >= 4 and o["label"].lower().startswith(text)]
    return hits[0] if len(hits) == 1 else None


def questions(features):
    for f in features:
        kind = " (choose all that apply)" if f["type"] == "multi_select" else ""
        print(f"## {f['id']} {f['name']}{kind}\n{f['question']}")
        if f["how"]:
            print(f"How to judge: {f['how']}")
        print("Values: " + " | ".join(o["label"] for o in f["options"]) + "\n")


def profile(features, labels):
    known = {f["id"]: f for f in features}
    errors = [f"unknown feature ID: {k}" for k in labels if k not in known]
    rows, skipped = [], 0
    for fid, answer in labels.items():
        if fid not in known:
            continue
        f = known[fid]
        answers = answer if isinstance(answer, list) else [answer]
        if len(answers) > 1 and f["type"] != "multi_select":
            errors.append(f"{fid}: takes one value, got {len(answers)}")
            continue
        for a in answers:
            if a is None or str(a).strip().lower() in SKIP:
                skipped += 1
                continue
            o = find_option(f, a)
            if o is None:
                errors.append(f"{fid}: {a!r} is not one of " + " | ".join(x["label"] for x in f["options"]))
                continue
            rows.append({"id": fid, "name": f["name"], "value": o["label"], "human": o["human"],
                         "ai": o["ai"], "claude": o["claude"], "lean": lean(o)})
    return rows, skipped, errors


def report(rows, skipped, labels, total):
    def count(side):
        return len({r["id"] for r in rows if r["lean"] == side})

    print("# Narrative profile\n")
    for side, title in (("ai", "More common in AI stories"), ("human", "More common in human stories")):
        chosen = sorted((r for r in rows if r["lean"] == side), key=lambda r: -abs(r["ai"] - r["human"]))
        print(f"## {title}: {count(side)}\n")
        if chosen:
            print("| Choice | Human % | AI % | Claude % |\n|---|---|---|---|")
            for r in chosen:
                print(f"| {r['name']}: {r['value'].replace('|', '/')} | {r['human']:g} | {r['ai']:g} | {r['claude']:g} |")
        print()
    neutral = len({r["id"] for r in rows} - {r["id"] for r in rows if r["lean"]})
    print(f"Neither: {neutral}. Marked n/a: {skipped}.\n")
    answered = len({r["id"] for r in rows})
    if answered >= 0.9 * total:
        print("Typical counts in the study (10th / median / 90th percentile):\n")
        for who, v in REFERENCE.items():
            print(f"- {who} stories: AI-common {' / '.join(map(str, v['ai_common']))}, "
                  f"human-common {' / '.join(map(str, v['human_common']))}")
        print()
    else:
        print(f"Only {answered} of {total} questions answered, so the study's typical counts do not apply.\n")
    print("The ranges overlap. This describes choices; it cannot show who wrote the story.")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    q = sub.add_parser("questions")
    q.add_argument("--set", choices=["core", "claude", "all"], default="all")
    r = sub.add_parser("report")
    r.add_argument("labels")
    r.add_argument("--json", action="store_true")
    a = p.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    features = json.loads(DATA.read_text(encoding="utf-8"))["features"]
    if a.cmd == "questions":
        questions([f for f in features if a.set in ("all", f["set"])])
        return 0
    try:
        labels = json.loads(Path(a.labels).read_text(encoding="utf-8-sig"))
    except (OSError, ValueError) as e:
        print(f"Cannot read {a.labels}: {e}", file=sys.stderr)
        return 2
    if not isinstance(labels, dict):
        print("labels must be a JSON object of feature ID to value", file=sys.stderr)
        return 2
    rows, skipped, errors = profile(features, labels)
    if errors:
        print("Fix these answers and run again:\n- " + "\n- ".join(errors), file=sys.stderr)
        return 2
    if a.json:
        print(json.dumps({"rows": rows, "skipped": skipped}, ensure_ascii=False, indent=1))
    else:
        report(rows, skipped, labels, len(features))
    return 0


if __name__ == "__main__":
    sys.exit(main())
