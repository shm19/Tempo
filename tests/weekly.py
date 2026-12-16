import json
import os
import sched
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as folder:
    env = dict(os.environ, TEMPO_DB=str(Path(folder) / "review.sqlite3"), TEMPO_TOKEN="secret")
    binary = env.get("TEMPO_BIN", root / "bin" / "tempo")
    subprocess.run([binary, "add", "Private title", "2026-12-14"], env=env, check=True, stdout=subprocess.PIPE)
    command = [sys.executable, str(root / "scripts/weekly.py"), "--end", "2026-12-20"]
    sample = subprocess.check_output(command, env=env, text=True)
    assert "2026-12-14" in sample and "2026-12-20" in sample and "15-minute" in sample
    agent = """
import sys, json, os
payload = json.load(sys.stdin)
days = payload['days']
assert 'Private title' not in str(payload) and 'TEMPO_TOKEN' not in os.environ
assert len(days)==7 and days[0]['tasks']==1 and days[1]['tasks']==0
print(json.dumps(dict(comparison="Monday had one task and Tuesday had none.", change="Schedule a Tuesday review.")))
"""
    def run():
        report = subprocess.check_output(command + ["--agent", sys.executable, "-c", agent], env=env, text=True)
        assert "Monday had one task" in report and "Schedule a Tuesday review." in report
        print("Weekly scheduler and summary-only agent passed")
    scheduler = sched.scheduler()
    scheduler.enter(0, 1, run)
    scheduler.run()
    output = Path(folder) / "report.txt"
    save = command + ["--output", str(output)]
    subprocess.run(save, env=env, check=True)
    failed = subprocess.run(save + ["--agent", sys.executable, "-c", "exit(1)"], env=env, stderr=subprocess.PIPE)
    assert failed.returncode and output.read_text() == sample
    assert output.stat().st_mode & 0o077 == 0
