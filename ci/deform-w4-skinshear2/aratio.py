# aratio.py - (6): member section A, side Y over side X, per build: min, max, count of members with Y/X != 1 (any bit), from <env>/<i>.json 'A'
# usage: python3 aratio.py <envX> <envY> <i> [<i> ...]
import sys, json, os
X, Y = sys.argv[1], sys.argv[2]
for i in sys.argv[3:]:
    px, py = os.path.join(X, i + '.json'), os.path.join(Y, i + '.json')
    if not (os.path.exists(px) and os.path.exists(py)): print(i, 'missing', os.path.exists(px), os.path.exists(py)); continue
    a, b = json.load(open(px)).get('A'), json.load(open(py)).get('A')
    if a is None or b is None or len(a) != len(b): print(i, 'A absent or lengths differ', None if a is None else len(a), None if b is None else len(b)); continue
    r = [(y / x) for x, y in zip(a, b) if x and x > 0]
    zero = sum(1 for x, y in zip(a, b) if not (x and x > 0) and x != y)
    n = sum(1 for x, y in zip(a, b) if x != y)
    print(i, 'members', len(a), 'Y/X min %.6f max %.6f' % (min(r), max(r)), 'differ', n, '(A<=0 on X and differing:', zero, ')')
