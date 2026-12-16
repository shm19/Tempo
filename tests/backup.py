import os
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
fake_docker = """
import os, shutil, subprocess, sys
volume = os.environ["FAKE_VOLUME"]
args = sys.argv[1:]
assert args[0] == "compose"
def host(path):
    return path.replace("/data", volume, 1)
if args[1] == "exec":
    assert args[2:4] == ["-T", "tempo"]
    command = [host(a) if a.startswith("/data/") else a for a in args[4:]]
    if command[0] == "tempo":
        command[0] = os.environ["TEMPO_BIN"]
    subprocess.run(command, env=dict(os.environ, TEMPO_DB=os.path.join(volume, "tempo.sqlite3")), check=True)
elif args[1] == "cp":
    shutil.copy(host(args[2].split(":", 1)[1]), args[3])
else:
    sys.exit("unexpected docker call")
"""
with tempfile.TemporaryDirectory() as folder:
    folder = Path(folder)
    volume, snapshots, remote, fakes = (folder / n for n in ("volume", "snapshots", "remote", "fakes"))
    for d in (volume, snapshots, remote, fakes):
        d.mkdir()
    (fakes / "docker").write_text("#!" + sys.executable + "\n" + fake_docker)
    (fakes / "docker").chmod(0o755)
    binary = os.environ.get("TEMPO_BIN", str(root / "bin" / "tempo"))
    env = dict(os.environ, PATH=f"{fakes}:{os.environ['PATH']}", FAKE_VOLUME=str(volume), TEMPO_BIN=binary,
               TEMPO_DB=str(volume / "tempo.sqlite3"), TEMPO_BACKUP_DIR=str(snapshots), TEMPO_BACKUP_KEEP="2",
               TEMPO_BACKUP_REMOTE=str(remote) + "/")
    subprocess.run([binary, "add", "Backed up task", "2026-12-16"], env=env, check=True, stdout=subprocess.PIPE)
    for age, stale in enumerate(("tempo-2000-01-01T000000.sqlite3", "tempo-2000-01-02T000000.sqlite3")):
        (snapshots / stale).write_text("old")
        os.utime(snapshots / stale, (age, age))
    made = Path(subprocess.check_output(["sh", str(root / "scripts/backup.sh")], env=env, text=True).strip())
    assert made.stat().st_mode & 0o077 == 0
    kept = sorted(p.name for p in snapshots.iterdir())
    assert kept == sorted(["tempo-2000-01-02T000000.sqlite3", made.name]), kept
    assert sorted(p.name for p in remote.iterdir()) == sorted(p.name for p in snapshots.iterdir())
    assert [p.name for p in volume.iterdir() if p.name.startswith("tempo-")] == []
    titles = [r[0] for r in sqlite3.connect(f"file:{made}?immutable=1", uri=True).execute("select title from items")]
    assert any("Backed up task" in t for t in titles)
    missing = subprocess.run(["sh", str(root / "scripts/backup.sh")], env={k: v for k, v in env.items() if k != "TEMPO_BACKUP_DIR"},
                             stderr=subprocess.PIPE, text=True)
    assert missing.returncode and "TEMPO_BACKUP_DIR" in missing.stderr
    print("Backup snapshot, rotation and remote sync passed")
