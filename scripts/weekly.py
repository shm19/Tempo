import argparse
import json
import os
import subprocess
import tempfile
from datetime import date, timedelta
from pathlib import Path

root = Path(__file__).resolve().parents[1]
fields = ("tasks", "done", "focusMinutes", "habits", "habitsDone")


def tempo_summary(*day):
    binary = os.environ.get("TEMPO_BIN", root / "bin" / "tempo")
    return json.loads(subprocess.check_output([binary, "summary", *day], cwd=root, timeout=30))


def summary(day):
    record = tempo_summary(day)
    if record.get("date") != day or any(type(record.get(k)) is not int for k in fields):
        raise ValueError("Unexpected summary")
    return dict(date=day, journaled=record.get("journaled") is True,
                **{k: record[k] for k in fields})


def review(days, agent):
    if agent:
        instruction = "Compare two dates using recorded values. Suggest exactly one practical change. Return JSON with string fields comparison and change."
        payload = json.dumps(dict(instruction=instruction, days=days))
        env = {k: os.environ[k] for k in ("PATH", "HOME", "LANG") if k in os.environ}
        with tempfile.TemporaryDirectory() as folder:
            result = subprocess.run(agent, input=payload, text=True, capture_output=True,
                                    cwd=folder, env=env, timeout=120, check=True)
        report = json.loads(result.stdout)
        for key in ("comparison", "change"):
            if not isinstance(report.get(key), str) or not report[key].strip():
                raise ValueError("Incomplete review")
        return report["comparison"], report["change"]
    ordered = sorted(days, key=lambda d: d["focusMinutes"])
    low, high = ordered[0], ordered[-1]
    comparison = " and ".join(f"{d['date']} recorded {d['focusMinutes']} focus minutes" for d in (high, low))
    if high["focusMinutes"] == low["focusMinutes"]:
        return comparison, "Try one timed 15-minute focus block on Monday and record it."
    weekday = date.fromisoformat(low["date"]).strftime("%A")
    return comparison, f"Reserve a 15-minute focus block next {weekday} before opening messages."


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--end", type=date.fromisoformat)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--agent", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    end = args.end or date.fromisoformat(tempo_summary()["date"]) - timedelta(days=1)
    days = [summary((end - timedelta(days=i)).isoformat()) for i in reversed(range(7))]
    comparison, change = review(days, args.agent)
    report = (f"Weekly review · {days[0]['date']} – {days[-1]['date']}\n"
              f"{comparison}\nOne experiment for next week\n{change}\n")
    if args.output:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=args.output.parent, delete=False) as f:
            temp = Path(f.name)
            try:
                f.write(report)
                f.close()
                temp.replace(args.output)
            finally:
                temp.unlink(missing_ok=True)
    else:
        print(report, end="")
