"""Create and list-check a protected, non-overwriting backup of the named local database."""
import hashlib
import os
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlsplit

values = {}
for line in Path('.env').read_text().splitlines():
    if '=' in line and not line.lstrip().startswith('#'):
        key, value = line.split('=', 1)
        values[key.strip()] = value.strip().strip('"\'')
target = urlsplit(values['DATABASE_URL'].removeprefix('jdbc:'))
if target.hostname not in ('localhost', '127.0.0.1', '::1') or target.port != 5433 or target.path != '/hms':
    sys.exit('Unexpected database target')
env = os.environ.copy()
env['PGPASSWORD'] = values['DATABASE_PASSWORD']
env['PGCONNECT_TIMEOUT'] = '5'
path = Path('backups/hms_20261202_122740/hms.dump')
if path.exists():
    sys.exit('Refusing to overwrite a backup')
dump = [r'C:\Program Files\PostgreSQL\18\bin\pg_dump.exe', '-w', '-h', 'localhost', '-p', '5433', '-U', values['DATABASE_USERNAME'], '-d', 'hms', '--format=custom', '--file', str(path)]
if subprocess.run(dump, env=env).returncode:
    sys.exit('Backup failed')
if subprocess.run([r'C:\Program Files\PostgreSQL\18\bin\pg_restore.exe', '--list', str(path)], stdout=subprocess.DEVNULL).returncode:
    sys.exit('Archive check failed')
with path.open('rb') as archive:
    digest = hashlib.file_digest(archive, 'sha256').hexdigest()
print('Backup archive:', path.resolve())
print('SHA-256:', digest)
print('Archive listing passed; restore verification pending')
