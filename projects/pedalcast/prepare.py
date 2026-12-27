"""Download the UCI archive, verify the source rows and regenerate the compact local data file."""
from collections import Counter
import csv
from datetime import date, datetime, timedelta
import io
import json
from pathlib import Path
import sys
from urllib.request import urlopen
from zipfile import ZipFile

SOURCE = 'https://archive.ics.uci.edu/static/public/560/seoul+bike+sharing+demand.zip'
FIRST = date(2017, 12, 1)
FILE = Path(__file__).resolve().parent / 'data' / 'seoul.json'

def prepare(data):
    with ZipFile(io.BytesIO(data)) as z:
        raw = z.read('SeoulBikeData.csv').decode('latin-1')
    reader = csv.DictReader(io.StringIO(raw))
    rows = list(reader)
    assert len(rows) == 365 * 24
    assert len(reader.fieldnames) == 14
    result = []
    keys = set()
    off = Counter()
    for i, row in enumerate(rows):
        day = datetime.strptime(row['Date'], '%d/%m/%Y').date()
        hour = int(row['Hour'])
        assert all(str(v).strip() and v is not None for v in row.values())
        assert (day, hour) not in keys
        keys.add((day, hour))
        assert day == FIRST + timedelta(days=i // 24) and hour == i % 24
        rentals = int(row['Rented Bike Count'])
        assert rentals >= 0
        assert row['Holiday'] in ('Holiday', 'No Holiday')
        assert row['Functioning Day'] in ('Yes', 'No')
        if hour == 0:
            result.append(dict(date=day.isoformat(), holiday=row['Holiday']=='Holiday', counts=[], closed=[]))
        record = result[-1]
        assert record['holiday'] == (row['Holiday']=='Holiday')
        if row['Functioning Day']=='No':
            assert rentals == 0
            record['closed'].append(hour)
            off[day.isoformat()] += 1
        record['counts'].append(rentals)
    all_counts = [c for day in result for c in day['counts']]
    print('Rows', len(rows), 'unique hours', len(keys), 'range', min(all_counts), max(all_counts))
    print('Total', sum(all_counts), 'zeroes', all_counts.count(0), 'closed hours', sum(off.values()))
    print('Hours flagged as closed by date', dict(off))
    print('Holiday dates', sum(d['holiday'] for d in result))
    return result

def main():
    args = [s for s in sys.argv[1:] if s != '--check']
    data = Path(args[0]).read_bytes() if args else urlopen(SOURCE, timeout=60).read()
    result = prepare(data)
    text = json.dumps(result, separators=(',', ':')) + '\n'
    if '--check' in sys.argv:
        assert FILE.read_text(encoding='utf-8') == text
        print('All derived records match the archived public rows.')
    else:
        FILE.parent.mkdir(exist_ok=True)
        FILE.write_bytes(text.encode('utf-8'))

if __name__ == '__main__':
    main()
