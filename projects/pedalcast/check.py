"""Recalculate all tuning losses and test scores with the Python standard library."""
from datetime import date
from itertools import product
from statistics import median, mean
import json
from pathlib import Path

data = {}
for row in json.loads((Path(__file__).resolve().parent/'data'/'seoul.json').read_text(encoding='utf-8')):
    key = date.fromisoformat(row['date'])
    data[key] = (6 if row['holiday'] else key.weekday(), not row['closed'], row['counts'])

def neighbors(day, n, penalty):
    kind = data[day][0]
    distances = []
    for t, (w, full, _) in data.items():
        if t >= day or not full or (w < 5) != (kind < 5):
            continue
        lag = (day-t).days
        distances.append((lag + penalty*(w != kind), lag, t))
    similar = [data[t][2] for _, _, t in sorted(distances)[:n]]
    return list(map(median,zip(*similar)))

def absolute(day, predicted):
    return sum(abs(x-y) for x,y in zip(data[day][2], predicted))

def reference(day, lag, require_full=False):
    prior = date.fromordinal(day.toordinal() - lag)
    while require_full and not data[prior][1]:
        prior = date.fromordinal(prior.toordinal() - lag)
    return data[prior][2]

def blocks(counts):
    return [sum(counts[i:i+2]) for i in range(23)]

def calculate(dates, model):
    errors, gaps = [], []
    for d in dates:
        pred = model(d)
        errors.append(absolute(d,pred))
        if data[d][1]:
            y = blocks(data[d][2])
            choice = blocks(pred)
            gaps.append(max(y)-y[choice.index(max(choice))])
    return (sum(errors), mean(errors)/24, gaps.count(0), mean(gaps) if gaps else None)

validation = sorted(d for d in data if d.month==9)
evaluation = sorted(d for d in data if d.month in [10,11])
assert len(validation)==30 and len(evaluation)==61
tuning = {(n,p):sum(absolute(d,neighbors(d,n,p)) for d in validation) for n,p in product((3,5,7,9),(4,12,24))}
best = min(tuning,key=tuning.get)
assert best==(5,12) and tuning[best]==272551
print('September selection', best, tuning[best])
models = {
    'peers': lambda d: neighbors(d,*best),
    'week': lambda d:reference(d,7),
    'day': lambda d:reference(d,1),
    'openWeek': lambda d:reference(d,7,True)
}
for name,expected,hits,gap in [('peers',374002,27,5575),('week',554404,22,25511),('day',526075,12,31216),('openWeek',472238,24,13931)]:
    loss,mae,actual_hits,actual_gap = calculate(evaluation,models[name])
    print(name,loss,mae,actual_hits,actual_gap)
    assert (loss,actual_hits,round(actual_gap*54))==(expected,hits,gap)
for label,subset in {
    'October':evaluation[:31], 'November':evaluation[31:],
    'Full service':[d for d in evaluation if data[d][1]],
    'Service gaps':[d for d in evaluation if not data[d][1]]
}.items():
    print(label,len(subset),{name:round(calculate(subset,model)[1],2) for name,model in models.items()})
for day in [date(2018,11,d) for d in (8,9,16,17)]:
    observed = blocks(data[day][2])
    predicted = blocks(neighbors(day,*best))
    i = predicted.index(max(predicted))
    print(day, i, max(predicted),observed[i],max(observed))
print('All independent checks passed.')
