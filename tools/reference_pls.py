"""Independent NumPy implementation of the PLS-SEM algorithm (Lohmöller), used only to
produce tests/fixtures/reference.json that the JavaScript engine is checked against.

    python tools/reference_pls.py > tests/fixtures/reference.json

Needs numpy only. Casewise deletion of rows with any missing indicator.
"""
import csv, json, sys, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'examples', 'customer_satisfaction.csv')
MODEL = os.path.join(HERE, '..', 'examples', 'customer_satisfaction.model.json')


def load():
    with open(DATA, newline='') as f:
        rows = list(csv.DictReader(f))
    model = json.load(open(MODEL))
    used = [i for c in model['constructs'] for i in c['indicators']]
    rows = [r for r in rows if all(r[i] != '' for i in used)]
    return rows, model


def pls(rows, model, scheme='path', modes=None):
    C = model['constructs']; ids = [c['id'] for c in C]; J = len(C)
    modes = modes or {}
    X = []
    for c in C:
        a = np.array([[float(r[i]) for i in c['indicators']] for r in rows])
        X.append((a - a.mean(0)) / a.std(0, ddof=1))
    n = X[0].shape[0]
    A = np.zeros((J, J))  # A[i, j] = 1 if i -> j
    for p in model['paths']:
        A[ids.index(p['from']), ids.index(p['to'])] = 1
    w = [np.ones(x.shape[1]) for x in X]

    def norm(j):
        y = X[j] @ w[j]; s = y.std(ddof=1); w[j] = w[j] / s; return y / s

    for it in range(3000):
        Y = np.column_stack([norm(j) for j in range(J)])
        R = np.corrcoef(Y, rowvar=False)
        E = np.zeros((J, J))
        for j in range(J):
            pred = np.where(A[:, j] == 1)[0]; succ = np.where(A[j, :] == 1)[0]
            nb = np.concatenate([pred, succ]).astype(int)
            if scheme == 'centroid':
                E[j, nb] = np.sign(R[j, nb])
            elif scheme == 'factor':
                E[j, nb] = R[j, nb]
            else:
                E[j, succ] = R[j, succ]
                if len(pred):
                    E[j, pred] = np.linalg.solve(R[np.ix_(pred, pred)], R[pred, j])
        Z = Y @ E.T
        old = [x.copy() for x in w]
        for j in range(J):
            if X[j].shape[1] == 1:
                w[j] = np.ones(1); continue
            if modes.get(C[j]['name']) == 'B':
                w[j] = np.linalg.solve(X[j].T @ X[j], X[j].T @ Z[:, j])
            else:
                w[j] = X[j].T @ Z[:, j] / (n - 1)
        for j in range(J):
            norm(j)
        if max(np.abs(np.abs(a) - np.abs(b)).max() for a, b in zip(w, old)) < 1e-12:
            break
    Y = np.column_stack([norm(j) for j in range(J)])
    R = np.corrcoef(Y, rowvar=False)
    out = {'n': n, 'weights': {}, 'loadings': {}, 'paths': {}, 'r2': {}}
    for j, c in enumerate(C):
        for k, ind in enumerate(c['indicators']):
            out['weights'][ind] = float(w[j][k])
            out['loadings'][ind] = float(np.corrcoef(X[j][:, k], Y[:, j])[0, 1])
        pred = np.where(A[:, j] == 1)[0]
        if len(pred):
            b = np.linalg.solve(R[np.ix_(pred, pred)], R[pred, j])
            for i, bi in zip(pred, b):
                out['paths'][C[i]['name'] + ' -> ' + c['name']] = float(bi)
            out['r2'][c['name']] = float(b @ R[pred, j])
    # HTMT2: geometric means of absolute indicator correlations (Roemer, Schuberth & Henseler, 2021)
    Xall = np.column_stack(X); off = np.cumsum([0] + [x.shape[1] for x in X])
    Rx = np.abs(np.corrcoef(Xall, rowvar=False))
    def gmean(v): return float(np.exp(np.mean(np.log(v))))
    mono = [gmean(Rx[off[j]:off[j + 1], off[j]:off[j + 1]][np.triu_indices(off[j + 1] - off[j], 1)]) for j in range(J)]
    out['htmt2'] = {}
    for i in range(J):
        for j in range(i + 1, J):
            het = gmean(Rx[off[i]:off[i + 1], off[j]:off[j + 1]].ravel())
            out['htmt2'][C[i]['name'] + ' <-> ' + C[j]['name']] = het / np.sqrt(mono[i] * mono[j])
    # RMS_theta: outer residual covariances between indicators of different (reflective) blocks
    if not modes:
        E = np.column_stack([X[j][:, k] - np.corrcoef(X[j][:, k], Y[:, j])[0, 1] * Y[:, j] for j in range(J) for k in range(X[j].shape[1])])
        blk = np.concatenate([[j] * X[j].shape[1] for j in range(J)])
        T = E.T @ E / (n - 1)
        a, b = np.triu_indices(len(blk), 1); keep = blk[a] != blk[b]
        out['rms_theta'] = float(np.sqrt(np.mean(T[a[keep], b[keep]] ** 2)))
    return out


def descriptives(rows, model):
    from math import erf, sqrt, exp
    used = []
    for c in model['constructs']:
        for i in c['indicators']:
            if i not in used: used.append(i)
    out = {}
    for ind in used:
        x = np.sort(np.array([float(r[ind]) for r in rows])); n = len(x)
        m = x.mean(); s = x.std(ddof=1); d = x - m
        m2, m3, m4 = (d ** 2).mean(), (d ** 3).mean(), (d ** 4).mean()
        g1 = m3 / m2 ** 1.5; g2 = m4 / m2 ** 2 - 3
        z = (x - m) / s; Phi = np.array([0.5 * (1 + erf(v / sqrt(2))) for v in z])
        w = 1 / (12 * n) + np.sum((Phi - (2 * np.arange(1, n + 1) - 1) / (2 * n)) ** 2); ww = w * (1 + 0.5 / n)
        if ww < 0.0275: p = 1 - exp(-13.953 + 775.5 * ww - 12542.61 * ww ** 2)
        elif ww < 0.051: p = 1 - exp(-5.903 + 179.546 * ww - 1515.29 * ww ** 2)
        elif ww < 0.092: p = exp(0.886 - 31.62 * ww + 10.897 * ww ** 2)
        elif ww < 1.1: p = exp(1.111 - 34.242 * ww + 12.832 * ww ** 2)
        else: p = 7.37e-10  # nortest::cvm.test reports this floor beyond W* = 1.1
        out[ind] = {'mean': m, 'median': float(np.median(x)), 'sd': s, 'skewness': g1 * np.sqrt(n * (n - 1)) / (n - 2),
                    'kurtosis': ((n + 1) * g2 + 6) * (n - 1) / ((n - 2) * (n - 3)), 'cvm': float(w), 'cvmP': float(min(1, max(0, p)))}
    return out


if __name__ == '__main__':
    rows, model = load()
    res = {
        'path_A': pls(rows, model, 'path'),
        'centroid_A': pls(rows, model, 'centroid'),
        'factor_A': pls(rows, model, 'factor'),
        'path_ValueB': pls(rows, model, 'path', {'Value': 'B'}),
        'descriptives': descriptives(rows, model),
    }
    json.dump(res, sys.stdout, indent=1)
