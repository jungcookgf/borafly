# Borafly 📁✨

My study organizer — made for studying for the vestibular, cute and simple.

**Open it:** https://jungcookgf.github.io/borafly/ — works on phone, iPad and computer.

## What's inside

- 🪪 **Student ID card** — your photo (PNG too), logo, a picture where the name goes, background, colors and labels you choose.
- 📚 **Study plan** like a spreadsheet: subject, discipline, module, topic, book/file, date, questions right/total, and a status for each row
  (Not started · In progress · Review · Questions · Done). Paste rows straight from Google Sheets / Excel, export as .csv.
- 📁 **Courses as folders** with to-dos, files, flashcards (study sets) and links.
- 🗓️ **Calendar** with colored events, Google Calendar sync and .ics import/export (Apple Calendar).
- ⏰ **Weekly schedule** for your classes and study blocks.
- 🎯 **Exam countdown** on the home screen (e.g. "ENEM in 330 days").
- ☁️ **Backup with Google:** your data is saved in a hidden folder of your own Google Drive and comes back on any device.

## Desktop app (Mac menu bar) 🖥️

Borafly can also live in your **Mac menu bar**: click the little folder and it opens right there.

1. Download **Borafly-Mac.zip** from [Releases](../../releases) and unzip it.
2. Drag **Borafly.app** into **Applications** and open it.
3. If macOS says it can't verify the app (it's free, not from the App Store): **System Settings → Privacy & Security → Open Anyway**.
4. Click the folder in the menu bar. **Right-click** it for Reload, Open in browser, Web size / Phone size and Quit.

macOS 13+, Apple Silicon and Intel.

> On iPhone / iPad: open the link in Safari → Share → **Add to Home Screen**.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5190  (add ?seed for sample data)
./macos/scripts/build-app.sh   # builds the menu bar app (needs Xcode)
```

Pushing to `main` publishes the site with GitHub Pages.

Made with love (and AI vibe coding ✨) by [@jungcookgf](https://github.com/jungcookgf)
