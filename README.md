# Evenkeel

Crypto market analysis for Android. The name means staying upright in rough water, which is the goal of every risk setting in the app.

Evenkeel reads public market data from exchanges. It has no exchange API key and cannot place, change or close orders.

## Status

The app source is being prepared for publication. This repository currently holds:

| Path | Contents |
|---|---|
| `index.html`, `signin/` | GitHub Pages site, including the Google sign-in page used by the app |
| `community/` | Realtime Database security rules for the community |

## How sign-in works

Google does not allow sign-in inside a WebView, so the app opens `signin/` in the browser with a one-time key in the URL fragment. After sign-in, the page encrypts the session with that key (AES-GCM) and hands it back through an intent addressed to the Evenkeel package.

The Firebase web config in `signin/signin.js` is public by design. Access is enforced by `community/database.rules.json`.

## Disclaimer

Evenkeel is not financial advice. Signals can and do lose money.
