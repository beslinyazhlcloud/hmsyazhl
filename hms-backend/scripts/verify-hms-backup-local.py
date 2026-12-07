"""Restore one protected backup into a new local review database; never alter hms."""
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
if target.hostname not in ('localhost', '127.0.0.1', '::1') or target.port != 5433 or target.path != '/hms' or values['DATABASE_USERNAME'] != 'postgres':
    sys.exit('Unexpected local review configuration')
env = os.environ.copy()
env['PGPASSWORD'] = values['DATABASE_PASSWORD']
env['PGCONNECT_TIMEOUT'] = '5'
psql = r'C:\Program Files\PostgreSQL\18\bin\psql.exe'
restore = r'C:\Program Files\PostgreSQL\18\bin\pg_restore.exe'
base = [psql, '-X', '-w', '-v', 'ON_ERROR_STOP=1', '-h', 'localhost', '-p', '5433', '-U', 'postgres']
copy = 'hms_restore_review_20261202_122740'
backup = Path('backups/hms_20261202_122740/hms.dump')
if not backup.is_file():
    sys.exit('Backup archive missing')
with backup.open('rb') as archive:
    if hashlib.file_digest(archive, 'sha256').hexdigest() != '75c9eebc3b499fa914d26805c57c4d078e2bdab59be648de2f2d7d23c0464882':
        sys.exit('Backup checksum changed; refusing restore')
check = subprocess.run(base + ['-d', 'hms', '-t', '-A', '-c', "SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname='hms_restore_review_20261202_122740')"], env=env, capture_output=True, text=True, check=True)
if check.stdout.strip() != 'f':
    sys.exit('Review database already exists; refusing to overwrite')
subprocess.run(base + ['-d', 'hms', '-c', 'CREATE DATABASE hms_restore_review_20261202_122740'], env=env, check=True)
subprocess.run(base + ['-d', 'hms', '-c', 'REVOKE CONNECT ON DATABASE hms_restore_review_20261202_122740 FROM PUBLIC'], env=env, check=True)
subprocess.run([restore, '-w', '-h', 'localhost', '-p', '5433', '-U', 'postgres', '-d', copy, '--exit-on-error', '--no-owner', '--no-acl', str(backup)], env=env, check=True)
query = "SELECT (SELECT count(*) FROM public.flyway_schema_history), (SELECT count(*) FROM public.permissions), (SELECT count(*) FROM public.role_permissions), (SELECT count(*) FROM public.users), (SELECT count(*) FROM public.patients), (SELECT md5(coalesce(string_agg(id::text || ':' || code, ',' ORDER BY id::text), '')) FROM public.permissions), (SELECT md5(coalesce(string_agg(role_id::text || ':' || permission_id::text, ',' ORDER BY role_id::text, permission_id::text), '')) FROM public.role_permissions)"
def summary(db):
    result = subprocess.run(base + ['-d', db, '-t', '-A', '-c', query], env=env, capture_output=True, text=True, check=True)
    return result.stdout.strip()
if summary('hms') != summary(copy):
    sys.exit('Restored counts or permission-assignment fingerprints differ; do not modify hms')
print('Restore verified against hms: Flyway, user and patient counts and permission/assignment fingerprints match.')
print('Review database:', copy)
