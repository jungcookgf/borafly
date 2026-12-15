# Borafly 📁

A cute study organizer for school and *vestibular*: courses as folders, to-dos, a study plan
that works like a spreadsheet (with separate sheets), a calendar, a weekly schedule and an ID card.
Everything stays on your device. You can also back it up to **your own** Google Drive and Google Calendar.

> **Not my original idea.** Borafly is a free recreation **inspired by the Folderly app** (iOS).
> The concept and the original design belong to Folderly and its creators. This project is not affiliated
> with them. I made it as practice while learning to code. If you like the idea, go support the original app.

## Use it

**On the web (any computer or phone):** open **https://jungcookgf.github.io/borafly/**
- On iPhone: Safari → Share → **Add to Home Screen**.
- On a computer (Chrome / Edge): the **install** icon in the address bar.

**On a Mac, in the menu bar:** download **[Borafly-Mac.zip](https://github.com/jungcookgf/borafly/releases/latest/download/Borafly-Mac.zip)**
1. Unzip it and drag **Borafly** to your **Applications** folder.
2. Open it. A folder icon appears in the menu bar: click it to open Borafly, right-click it for Reload, Web size / Phone size and Quit.
3. The first time, macOS may say it can't check the app (it isn't from the App Store). Go to
   **System Settings → Privacy & Security**, scroll down and click **Open Anyway**.

Works on macOS 13 Ventura or newer, Apple Silicon and Intel.

## Your data

Borafly has **no server and no account**. Your things are saved in your browser on that device.
To keep them safe and use them on more than one device, sign in with Google: Borafly then saves a copy
in a hidden folder of **your own** Google Drive, and can show your Google Calendar events.
You can also download a backup file anytime (Settings → Data).

## Google sync: use your own Google sign-in

Google only lets an app sign people in with a **Client ID** that its owner created, and mine only works for me.
So you make your own. It's free, takes about 5 minutes, and you do it once:

1. Go to [Google Cloud](https://console.cloud.google.com/projectcreate) and create a project (any name).
2. Turn on two APIs in that project: [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com)
   and [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com) → **Enable**.
3. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) → **Get started**:
   app name *Borafly*, your email, audience **External**.
   Then in **Audience → Test users**, add your own Gmail (and anyone else who will use your copy).
4. Go to [Clients → Create client](https://console.cloud.google.com/auth/clients):
   - Application type: **Web application**
   - **Authorized JavaScript origins:** `https://jungcookgf.github.io`
     (or your own address if you host your own copy; also add `http://localhost:5190` to run it on your computer)
   - Create, and copy the **Client ID** (it ends in `.apps.googleusercontent.com`).
5. In Borafly, tap **Continue with Google** (or **Settings → Google sign-in setup**), paste your Client ID and connect.

On your other devices, paste it again, or open this link once (with your ID at the end):
`https://jungcookgf.github.io/borafly/?client=YOUR-CLIENT-ID.apps.googleusercontent.com`

Good to know:
- A Client ID is **not a password**. It only works on the addresses you allowed in step 4, and only for your test users.
- While your Google project is in *Testing*, Google shows a "Google hasn't verified this app" screen
  (click **Continue**), and asks you to sign in again about once an hour when you sync.
- Borafly only asks for: your email, **its own hidden folder** in your Drive (it can't see your other files) and your calendar events.

## Host your own copy (optional)

1. **Fork** this repository.
2. In your fork: **Settings → Pages → Source: GitHub Actions**. Every push to `main` publishes it at
   `https://<your-username>.github.io/borafly/`.
3. Use that address as the *Authorized JavaScript origin* in step 4 above.

## Run it on your computer

Needs [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev                    # http://localhost:5190  (add ?seed for sample data)
npm run build                  # the site, ready to publish, in dist/
./macos/scripts/build-app.sh   # the Mac menu bar app (needs Xcode)
```

Made with React, TypeScript and Vite. The menu bar app is SwiftUI/AppKit.

## License

[MIT](LICENSE) for my code. The Folderly name and concept belong to their owners.
