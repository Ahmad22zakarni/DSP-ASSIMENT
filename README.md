# Signal Lab — local DSP explorer

Interactive web version of `dsp.py`: build discrete-time signals, wire up a system
`x[n] * h[n] = y[n]`, and watch the DTFT convolution property hold in real time.

## Run it

```bash
cd dsp-lab
pip install -r requirements.txt
python app.py
```

Then open **http://127.0.0.1:5000** in your browser.

## What's inside

- `app.py` — Flask server. All the signal generators, the manual convolution
  sum, and the direct-definition DTFT are ported straight from `dsp.py`.
- `templates/index.html` + `static/` — the two-tab UI:
  - **01 SIGNALS** — pick a signal (δ, u, rect, sin, cos, sgn) and drag its
    amplitude / shift / width / frequency to see `x[n]` update live.
  - **02 SYSTEM** — define CH1 `x[n]` and CH2 `h[n]` independently, run the
    convolution, and compare `|Y(f)|` against `|X(f)H(f)|` — the readout at
    the bottom shows the max numerical error between them (should be ~1e-13).

No build step, no database — just Flask + numpy on the backend and Chart.js
on the frontend.
