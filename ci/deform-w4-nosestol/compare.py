# compare.py card.json master.json - per card / build: which fingerprints differ from the fixture on each side, the gear,
# and for every item whose 4-s state differs between the two trees: the CG move (mass-weighted mean of the nodes, m), the
# largest node move (m), and the attitude change (the best-fit rotation between the two node clouds about their CGs,
# Kabsch on mass weights: total angle, and pitch / roll / yaw in the solver's axes: x aft-or-fore, y up, z side).
import json, sys, numpy as np
A = json.load(open(sys.argv[1])); B = json.load(open(sys.argv[2]))
def rot(P, Q, w):
    cp = (P * w[:, None]).sum(0) / w.sum(); cq = (Q * w[:, None]).sum(0) / w.sum()
    H = ((P - cp) * w[:, None]).T @ (Q - cq); U, S, Vt = np.linalg.svd(H); d = np.sign(np.linalg.det(Vt.T @ U.T))
    R = Vt.T @ np.diag([1, 1, d]) @ U.T
    ang = np.degrees(np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1)))
    # small-angle components: rotation about z (pitch, the side axis), x (roll), y (yaw)
    return cq - cp, ang, np.degrees(np.arctan2(R[1, 0], R[0, 0])), np.degrees(np.arctan2(R[2, 1], R[2, 2])), np.degrees(np.arcsin(np.clip(-R[2, 0], -1, 1)))
rows = []
for grp in ('cards', 'builds'):
    for k in A[grp]:
        a, b = A[grp][k], B[grp][k]
        P = np.array(b['p']).reshape(-1, 3); Q = np.array(a['p']).reshape(-1, 3); w = np.array(b['m'])
        same = a['flyHash'] == b['flyHash']
        r = dict(grp=grp, k=k, gear=a['gear'], card={x: a[x] for x in ('def', 'fly', 'draw', 'check') if x in a}, master={x: b[x] for x in ('def', 'fly', 'draw', 'check') if x in b},
                 sameFly=same, repeat=(a['flyRepeat'], b['flyRepeat']), massSame=a['m'] == b['m'])
        if not same and P.shape == Q.shape:
            dc, ang, pit, rol, yaw = rot(P, Q, w)
            r.update(cg=float(np.linalg.norm(dc)), cgv=[round(float(x), 4) for x in dc], nodeMax=float(np.linalg.norm(Q - P, axis=1).max()), ang=float(ang), pitch=float(pit), roll=float(rol), yaw=float(yaw))
        rows.append(r)
json.dump(rows, sys.stdout, indent=0)
