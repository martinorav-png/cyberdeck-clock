# Individual screen previews

Serve the repository over HTTP from the Raspberry Pi or another computer on the same network:

```sh
python3 -m http.server 8000 --bind 0.0.0.0
```

Open these URLs on the Pi (replace `HOST` with the serving computer's LAN IP, or `localhost` if serving on the Pi):

- Top / pulsar map: `http://HOST:8000/stack/preview.html?screen=top`
- Middle / field: `http://HOST:8000/stack/preview.html?screen=middle`
- Bottom / earth: `http://HOST:8000/stack/preview.html?screen=bottom`
- All screens with explanations and speed controls: `http://HOST:8000/stack/preview.html`

The individual views fill the browser viewport, preserve the 1024 × 600 aspect ratio, and show no controls. Use Chromium full-screen (F11) or kiosk mode to hide browser chrome:

```sh
chromium --kiosk 'http://localhost:8000/stack/preview.html?screen=top'
```

Each panel uses the Pi's local system time. Keep device clocks and timezones aligned if using multiple Pis. The preview currently loads Three.js from jsDelivr, so an internet connection is required. No WebGL renderer is started for these flat canvas previews.
