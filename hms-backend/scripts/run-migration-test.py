"""Run the guarded migration test using the local PostgreSQL password file."""
import os
from pathlib import Path
import subprocess
import sys


def fields(line):
    result, part, escaped = [], [], False
    for char in line.rstrip('\r\n'):
        if escaped:
            part.append(char)
            escaped = False
        elif char == '\\':
            escaped = True
        elif char == ':':
            result.append(''.join(part))
            part = []
        else:
            part.append(char)
    if escaped:
        raise ValueError('Invalid PostgreSQL password-file escape')
    result.append(''.join(part))
    return result

path = Path(os.environ['APPDATA']) / 'postgresql' / 'pgpass.conf'
password = None
for line in path.read_text(encoding='utf-8').splitlines():
    if not line or line.startswith('#'):
        continue
    parts = fields(line)
    if len(parts) == 5 and all(a == '*' or a == b for a, b in zip(parts[:4], ('localhost', '5433', 'hms_security_test', 'hms_test_user'))):
        password = parts[4]
        break
if not password:
    sys.exit('No matching password-file entry for the dedicated test database.')
env = os.environ.copy()
env['HMS_MIGRATION_TEST_USER'] = 'hms_test_user'
env['HMS_MIGRATION_TEST_PASSWORD'] = password
common = ['-Dmigration.test=true', '-Dspring.profiles.active=migration-test']
# Migrate and validate the guarded database before any authentication tests use it.
result = subprocess.run(['mvn.cmd', 'test', '-Dtest=PostgreSqlMigrationTest', *common], env=env)
if result.returncode:
    sys.exit(result.returncode)
result = subprocess.run(['mvn.cmd', 'test', *common], env=env)
sys.exit(result.returncode)
