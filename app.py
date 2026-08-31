"""
DSP Signal Lab — local Flask server
Wraps the discrete-time signal / convolution / DTFT logic from dsp.py
behind a small JSON API consumed by the front-end.
"""

from flask import Flask, render_template, request, jsonify
import numpy as np

app = Flask(__name__)

MINRANGE = -20
MAXRANGE = 20
N = np.arange(MINRANGE, MAXRANGE + 1)


# ---------------------------------------------------------------
# Core DSP functions (ported directly from dsp.py)
# ---------------------------------------------------------------

def delta(n, A=1.0, n0=0):
    return A * (n == n0).astype(float)


def unit_step(n, A=1.0, n0=0):
    return A * (n >= n0).astype(float)


def rect_n(n, Nw, A=1.0, n0=0):
    return A * ((n >= n0 - Nw) & (n <= n0 + Nw)).astype(float)


def sine_signal(n, frequency, A=1.0, n0=0):
    return A * np.sin(2 * np.pi * frequency * (n - n0))


def cosine_signal(n, frequency, A=1.0, n0=0):
    return A * np.cos(2 * np.pi * frequency * (n - n0))


def sign_signal(n, A=1.0, n0=0):
    return A * np.sign(n - n0)


def dtft(signal, n_indices, f):
    signal = np.asarray(signal)
    n_indices = np.asarray(n_indices)
    f = np.asarray(f)
    exponent_matrix = np.exp(-1j * 2 * np.pi * np.outer(f, n_indices))
    return exponent_matrix @ signal


def manual_convolution(x, nx, h, nh):
    x = np.asarray(x)
    h = np.asarray(h)
    nx = np.asarray(nx)
    nh = np.asarray(nh)

    ny = np.arange(nx[0] + nh[0], nx[-1] + nh[-1] + 1)
    y = np.zeros(len(ny), dtype=float)
    h_lookup = {int(idx): val for idx, val in zip(nh, h)}

    for i, current_n in enumerate(ny):
        total = 0.0
        for k, x_k in zip(nx, x):
            h_index = int(current_n - k)
            if h_index in h_lookup:
                total += x_k * h_lookup[h_index]
        y[i] = total

    return y, ny


SIGNAL_BUILDERS = {
    "delta": lambda n, p: delta(n, A=p.get("A", 1.0), n0=p.get("n0", 0)),
    "unit_step": lambda n, p: unit_step(n, A=p.get("A", 1.0), n0=p.get("n0", 0)),
    "rect": lambda n, p: rect_n(n, Nw=p.get("N", 3), A=p.get("A", 1.0), n0=p.get("n0", 0)),
    "sine": lambda n, p: sine_signal(n, frequency=p.get("frequency", 0.1), A=p.get("A", 1.0), n0=p.get("n0", 0)),
    "cosine": lambda n, p: cosine_signal(n, frequency=p.get("frequency", 0.1), A=p.get("A", 1.0), n0=p.get("n0", 0)),
    "sign": lambda n, p: sign_signal(n, A=p.get("A", 1.0), n0=p.get("n0", 0)),
}

SIGNAL_LABELS = {
    "delta": "\u03b4[n]",
    "unit_step": "u[n]",
    "rect": "rect[n]",
    "sine": "sin[n]",
    "cosine": "cos[n]",
    "sign": "sgn[n]",
}


def build_signal(spec):
    kind = spec.get("type", "delta")
    builder = SIGNAL_BUILDERS.get(kind, SIGNAL_BUILDERS["delta"])
    values = builder(N, spec)
    return values


def signal_expression(spec):
    kind = spec.get("type", "delta")
    A = spec.get("A", 1.0)
    n0 = spec.get("n0", 0)
    base = SIGNAL_LABELS.get(kind, "x[n]")
    if kind == "rect":
        base = f"rect_{spec.get('N', 3)}[n]"
    if kind in ("sine", "cosine"):
        f = spec.get("frequency", 0.1)
        shift = f" - {n0}" if n0 >= 0 else f" + {-n0}"
        return f"{A:g}\u00b7{base[:3]}(2\u03c0\u00b7{f:g}\u00b7(n{shift}))"
    shift = f" - {n0}" if n0 >= 0 else f" + {-n0}"
    if n0 == 0:
        return f"{A:g}\u00b7{base}"
    return f"{A:g}\u00b7{base.split('[')[0]}[n{shift}]"


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/signal", methods=["POST"])
def api_signal():
    spec = request.get_json(force=True)
    values = build_signal(spec)
    return jsonify({
        "n": N.tolist(),
        "values": values.tolist(),
        "expression": signal_expression(spec),
    })


@app.route("/api/system", methods=["POST"])
def api_system():
    payload = request.get_json(force=True)
    x_spec = payload.get("x", {"type": "unit_step", "A": 2, "n0": 2})
    h_spec = payload.get("h", {"type": "delta", "A": 1, "n0": 1})

    x = build_signal(x_spec)
    h = build_signal(h_spec)

    f = np.linspace(-0.5, 0.5, 801)

    X = dtft(x, N, f)
    H = dtft(h, N, f)

    y_full, ny_full = manual_convolution(x, N, h, N)
    Y_full = dtft(y_full, ny_full, f)

    mask = (ny_full >= MINRANGE) & (ny_full <= MAXRANGE)
    ny = ny_full[mask]
    y = y_full[mask]

    product = X * H
    max_error = float(np.max(np.abs(Y_full - product)))

    return jsonify({
        "n": N.tolist(),
        "x": x.tolist(),
        "h": h.tolist(),
        "ny": ny.tolist(),
        "y": y.tolist(),
        "f": f.tolist(),
        "X_mag": np.abs(X).tolist(),
        "H_mag": np.abs(H).tolist(),
        "Y_mag": np.abs(Y_full).tolist(),
        "product_mag": np.abs(product).tolist(),
        "max_error": max_error,
        "x_expr": signal_expression(x_spec),
        "h_expr": signal_expression(h_spec),
    })


if __name__ == "__main__":
    import os
    port = int(os.environ.get("PORT", 5000))
    app.run(debug=True, host="0.0.0.0", port=port)
