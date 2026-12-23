# minimal_repin.py master_fixture.json.gz nosestol_probe_card.json out.json.gz - master's COMMITTED fixture with ONLY the
# `fly` field of the records whose 4-s flight moved on the card replaced by the card's own fpFly (computed by
# nosestol_probe.js on the card tree from the STORED spec, exactly as GATE STOL section 1 rebuilds it); every other byte of
# every record is master's. Prints what it replaced.
import gzip, json, sys
F = json.loads(gzip.open(sys.argv[1]).read()); P = json.load(open(sys.argv[2]))
n = 0
for grp in ('cards', 'builds'):
    for k, r in P[grp].items():
        if not r['fly']:                       # the card's fpFly differs from the stored record
            old = F[grp][k]['fly']; F[grp][k]['fly'] = r['flyHash']; n += 1
            print(f"{grp[:-1]:5s} {k:14s} fly {old} -> {r['flyHash']}")
with gzip.open(sys.argv[3], 'wb') as g: g.write(json.dumps(F).encode())
print('replaced', n)
