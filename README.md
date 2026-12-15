# Kraamhulp

A simple, free web app for logging a newborn's care: feedings (breast, bottle, pumping), diapers, temperature, weight and notes. Works great on a phone and can be added to your home screen.

**Live app:** https://YOURNAME.github.io/kraamhulp/

## Features

- Quick-entry buttons for feedings, wet/dirty diapers, temperature, weight and notes
- Timeline and daily overview
- Multiple babies (e.g. twins) in one log
- Alerts for temperature, time since last feeding and weight loss (thresholds adjustable in settings)
- Light, dark or automatic theme
- Share one log with a partner or maternity nurse

## How your data is stored

There is no server and no database. Everything is saved in a Google Sheet in **your own Google Drive**, and the app talks to Google directly from your browser. It only requests the `drive.file` permission, so it can only touch the spreadsheet it created or that you pick. See the [privacy policy](privacy.html) and [terms](terms.html).

## Using the app

1. Open the link and sign in with Google.
2. Let the app create a new log, or pick an existing one.
3. Add a baby in **Instellingen** (Settings) and start logging.
4. To collaborate, share the spreadsheet in Google Drive with the other person. They open the app, sign in and choose the shared log.

> Not medical advice. If you are worried about your baby's health, contact your doctor, midwife or local health service.

## Self-hosting on GitHub Pages

### 1. Publish the files

1. Create a public repository and upload `index.html`, `privacy.html` and `terms.html` to the root.
2. Go to **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.

### 2. Set up Google Cloud

1. Create a project at [console.cloud.google.com](https://console.cloud.google.com). The **project number** is your `APP_ID`.
2. Enable **Google Sheets API**, **Google Drive API** and **Google Picker API**.
3. **Google Auth Platform → Branding:** add the app name, your email, the home page, privacy policy and terms links, and `github.io` as authorized domain. No logo needed.
4. **Data Access:** add the scope `.../auth/drive.file` (non-sensitive, no verification needed).
5. **Audience:** set user type to External and click **Publish app**, otherwise logins expire after 7 days.
6. **Credentials → OAuth client ID** (Web application): add `https://YOURNAME.github.io` as authorized JavaScript origin (no path, no trailing slash). This is your `CLIENT_ID`.
7. **Credentials → API key:** restrict it to websites `https://YOURNAME.github.io/*` and to the **Picker API** only. This is your `API_KEY`.

### 3. Fill in the config

In `index.html`, near the top of the script, replace:

```js
const CLIENT_ID = 'JOUW_CLIENT_ID.apps.googleusercontent.com';
const API_KEY   = 'JOUW_API_KEY';
const APP_ID    = 'JOUW_PROJECTNUMMER';
```

Also replace `CONTACT_EMAIL` in `privacy.html` and `terms.html` with your email address. Commit, wait about a minute, and your app is live.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `origin_mismatch` / `redirect_uri_mismatch` | The authorized JavaScript origin must be exactly `https://YOURNAME.github.io` |
| File picker does not open | Enable the Picker API and check the API key restrictions |
| Asked to log in again after a week | App is still in *Testing*; publish it to production |
| "Google hasn't verified this app" | Normal for your own app: click **Advanced → Go to Kraamhulp** |
| Old version still showing | Hard refresh (Ctrl+Shift+R) |

## Project structure

```
index.html    the whole app (HTML, CSS, JS)
privacy.html  privacy policy
terms.html    terms of service
README.md     this file
```

## License

Add a license of your choice (for example MIT) or keep it private to you.
