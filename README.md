# Pedalcast

Replay a day of public bike rentals in Seoul and test how well a forecast picked the busiest two hours.

[Open Pedalcast](https://winterlabs.srv1165436.hstgr.cloud/pedalcast/) · [Watch the 76-second film](https://winterlabs.srv1165436.hstgr.cloud/pedalcast/watch.html) · [Read the project notes](projects/pedalcast/README.md)

[![Pedalcast film poster](projects/pedalcast/poster.jpg)](https://winterlabs.srv1165436.hstgr.cloud/pedalcast/watch.html)

Built for [Brahmam Global Innovation Grand Challenge 2026](https://globalsummit.brahmaminnovations.org/grand-challenge/). OpenAI Codex developed the project and tests at Ayush Ojha’s request. See the [full credits and limitations](projects/pedalcast/README.md) for the methods, data and tools used.

## Run locally

Use Node.js 22 or newer and Python 3.12 from the repository root. The browser build uses Node's built-in modules.

```sh
npm test
npm run build
npm start
```

Open [the local app](http://127.0.0.1:8090/pedalcast/). The server binds to loopback. The film streams from Winter Labs.

## Browser checks

In a Python virtual environment, run these commands after the build. The test starts its own server for desktop and mobile checks.

```sh
python -m pip install -r test/requirements.txt
python -m playwright install chromium
python test/flows.py pedalcast
```

To test the hosted app and film playback, run `python test/flows.py pedalcast --url https://winterlabs.srv1165436.hstgr.cloud --video`.

## Source and film

The [application source](projects/pedalcast/) matches the [deployed project snapshot](https://github.com/ayushozha/winter-labs-2026/tree/0524324a61fe18e61d0d99b3b5f17f11203f0e9c/projects/pedalcast/) byte for byte. The per-project build and test runner are adapted for this repository.

The [Motion Studio composition](https://github.com/ayushozha/winter-labs-2026/tree/0524324a61fe18e61d0d99b3b5f17f11203f0e9c/motion/pedalcast) includes the creative brief and render checks. [Download the MP4](https://winterlabs.srv1165436.hstgr.cloud/films/pedalcast.mp4) or read the [captions](projects/pedalcast/captions.vtt). The film’s SHA-256 digest is `27c031ecf04d2b1cf3bf8664e67fd9c86866073ae3320fd62290f532b3a42729`.
