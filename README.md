# Evenkeel

Crypto market analysis for Android. The name means staying upright in rough water, which is the goal of every risk setting in the app.

Evenkeel reads **public** market data from exchanges. It holds no exchange API key and cannot place, change or close orders. Everything it shows is a technical calculation, not financial advice.

## What it does

- A merged market list across ten futures exchanges (Binance first, then MEXC, Bybit, OKX, Bitget, Gate, KuCoin, HTX, BingX, Hyperliquid) and seven spot exchanges. Each coin shows the price of the highest-priority exchange that answers; a picker can show a single exchange instead.
- Live candles, order book, CVD, volume profile, market structure and BTC correlation per pair.
- Automatic entry-zone and signal detection, with a quality filter, plus whale and open-interest alerts.
- A background service that keeps prices and position cards live in the notification shade, and delivers alerts within seconds over a live WebSocket connection.
- Price alarms and a trading journal.
- Black and white themes, and the interface is available in English and sixteen other languages.

## Repository layout

| Path | Contents |
|---|---|
| `src/` | The app itself: a single-page web app (one file per screen) bundled into `build/index.html` by `build.sh`. |
| `android/` | The Android shell. A WebView hosts the page; `java/` holds the network bridge and the background monitor (`Layanan`, `Pantau`, `Sumber`, `Langsung`). `buat-apk.sh` builds the APK. |
| `bahasa/` | Translation source text and the scripts that compile it into `android/assets/bahasa/*.json`. |
| `vendor/` | Third-party libraries (Lightweight Charts, the Inter font) with their licenses. |
| `test/` | Headless tests: screen tests driven through a mock exchange, and Java tests for the monitor and the ten-exchange list. |
| `community/` | Realtime Database security rules for the community, and their test. |
| `docs/` | GitHub Pages site, including the Google sign-in page the app opens in the browser. |

## Building

```sh
bash build.sh            # bundle src/ into build/index.html
bash android/buat-apk.sh # build build/Evenkeel.apk
```

The build needs a JDK and the Android SDK build tools. The signing key is **not** in this repository: `buat-apk.sh` expects your own keystore. Keystores and build outputs are kept out of the repo by `.gitignore`.

## How sign-in works

Google does not allow sign-in inside a WebView, so the app opens `docs/signin/` in the browser with a one-time key in the URL fragment. After sign-in, the page encrypts the session with that key (AES-GCM) and hands it back through an intent addressed to the Evenkeel package.

The Firebase web config in `docs/signin/signin.js` is public by design. Access is enforced by `community/database.rules.json`.

## Disclaimer

Evenkeel is not financial advice. Signals can and do lose money. Use the smallest size you can while you are still learning what works for you.
