# CrossClip

A small app that shares the clipboard between your phone and your laptop.

- Copy text on the phone, then paste it on the laptop.
- Copy text on the laptop, then paste it on the phone.

There is no app to install. Open the same page in the browser on both devices. The data is kept in one secret gist on GitHub.

## How it works

1. The app uses your GitHub token to make a secret gist. The gist holds one file: `crossclip.json`.
2. Click "Send my clipboard". The app writes the text from this device clipboard to the gist.
3. On the other device, click "Copy this clip". The app writes that text to the other device clipboard.
4. The app checks the gist every 4 seconds. When a new clip arrives, it shows on the page by itself.

## Setup

### 1. Make a GitHub token

GitHub → Settings → Developer settings → Personal access tokens (classic) → Generate new token (classic)

- Tick only the **`gist`** scope.
- No other scope is needed.
- Keep the token safe. It works only on your gists.

### 2. Put the app online

After this repo is pushed to GitHub: Settings → Pages → Branch: `main`, folder `/ (root)` → Save.

After a short time, the app is at `https://<username>.github.io/<repo>/`.

> The page must open on HTTPS. The clipboard API needs HTTPS.

### 3. First device (for example: laptop)

1. Open the link.
2. Enter the token. Enter a device name (for example: `Laptop`).
3. Leave the sync code empty.
4. Click "Connect".

The app makes a gist. In Settings you can see the **sync code** and the **sync link**.

### 4. Second device (for example: phone)

1. Copy the sync link from Settings on the first device and open it on the phone. (Or copy the sync code and type it in.)
2. Enter the same token. Enter a device name (for example: `Phone`).
3. Click "Connect".

Now both devices use the same gist.

## Use

- **Phone → Laptop:** Copy text on the phone → click "Send my clipboard" on the phone page → the clip shows on the laptop page by itself → click "Copy this clip" and paste it.
- **Laptop → Phone:** Do the same thing in the other direction.

## Notes

- Text only. Images and files are not supported.
- For browser safety, the app reads and writes the clipboard only after a button click. So you need one tap each time.
- A new clip shows by itself only while the page is open.
- On the phone, use "Add to Home screen" in the browser menu to open it like an app.
- The token is stored only in the browser localStorage. "Disconnect" deletes it.
- Anyone with the same token can read and write this gist. Do not share your token.

## Files

- `index.html` — the page
- `style.css` — the design
- `app.js` — the GitHub API logic
