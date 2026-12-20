# LifeLog: installation guide

LifeLog is a personal tracker for nutrition, habits, workouts, climbing and finger training. It runs as a web app on your iPhone Home Screen and laptop, works offline, and is free to host.

- **Accounts**: everyone signs in with their own username and password. Each account's data is kept in its own spreadsheet, and the app only ever shows you your own data.
- **Invite code**: new accounts need your invite code, so only people you share it with can join.
- **Updates**: once GitHub is connected to Claude, you message Claude the change you want and it updates the app for you.

Setup takes about 20 minutes, in four parts:

| Part | Where | What you get |
|---|---|---|
| A | Google Sheets | the server that stores accounts and data |
| B | GitHub | the app's web address, plus automatic updates from Claude |
| C | Your iPhone and laptop | the app installed and your account created |
| D | Friends (optional) | their own accounts |

---

## Part A: Google server (about 5 minutes)

1. Go to **sheets.new** to create a blank Google Sheet. Name it **LifeLog server**.
2. Click **Extensions › Apps Script**. A code editor opens in a new tab.
3. Select everything in the editor and delete it. Open `apps-script/Code.gs` from the LifeLog folder, copy all of it, and paste it in.
4. Near the top, find `const INVITE_CODE = 'CHANGE-ME';` and replace `CHANGE-ME` with a code you'll give friends (for example `crimp-2026`). Keep the quotes.
5. Click **Save** (the disk icon).
6. Click **Deploy › New deployment**. Click the gear next to *Select type* and choose **Web app**. Set:
   - **Execute as:** Me
   - **Who has access:** Anyone
7. Click **Deploy**, then **Authorize access**, and choose your Google account.
   - You'll see "Google hasn't verified this app". That appears for every personal script. Click **Advanced › Go to LifeLog server (unsafe)**, then **Allow**.
   - It asks to manage spreadsheets because it creates one spreadsheet per account.
8. Copy the **Web app URL** (it ends in `/exec`) and keep it handy for Part B.

"Who has access: Anyone" only means the app can reach the script. The script still requires a username and password for every request, and the invite code to create an account.

## Part B: GitHub (about 5 minutes, plus a message to Claude)

1. Create a free account at **github.com** (skip if you have one).
2. Click **+** (top right) › **New repository**.
   - Name: `lifelog`
   - Choose **Public**. GitHub Pages hosting is free for public repositories. Only the app's code goes here, never your data.
   - Tick **Add a README file**.
   - Click **Create repository**.
3. Connect GitHub to Claude: on claude.ai go to **Settings › Connectors › GitHub** (or https://claude.ai/customize/connectors/integration-github) and click **Connect**. When GitHub asks which repositories Claude can use, choose **Only select repositories** › `lifelog` › **Install & Authorize**.
4. Message Claude something like:
   > GitHub is connected. Repo: YOUR-GITHUB-NAME/lifelog. Server URL: https://script.google.com/macros/s/…/exec

   Claude adds your server URL to the app, uploads all the files to the repository, and tells you when it's done.
5. Back on GitHub, in the `lifelog` repository, go to **Settings › Pages**. Under *Build and deployment*, choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
6. Wait 1–2 minutes and refresh that page. It shows your app's address: `https://YOUR-GITHUB-NAME.github.io/lifelog/`.

## Part C: Install and create your account

**iPhone**
1. Open your app's address in **Safari**.
2. Tap **Share** (the square with an arrow) › **Add to Home Screen** › **Add**.
3. Open **LifeLog** from the Home Screen.
4. Tap **Create account**. Choose a username and password and enter your invite code.
5. Choose **Example setup** to start with your push/pull/legs schedule, climbing, finger training and habits, or **Start empty** to build your own.

**Laptop**
1. Open the same address in Chrome or Safari. In Chrome you can also click the install icon in the address bar to get a separate app window.
2. Tap **Sign in** with the same username and password. Your data appears.

## Part D: Friends

Send friends your app's address and the invite code. Each friend:
1. Opens the address on their phone and adds it to their Home Screen (Part C, steps 1–3).
2. Taps **Create account** with their own username and password and your invite code.
3. Picks **Start empty** (or the example setup).

Each person only ever sees their own data in the app. The spreadsheets live in your Google Drive (Drive › "LifeLog data - username"), so as the owner you could open a friend's spreadsheet there. The data isn't encrypted.

To remove someone: open the **LifeLog server** sheet, delete their row in the `_users` tab, and delete their "LifeLog data" spreadsheet from Drive.

---

## Asking Claude for changes
Message Claude in any chat, for example: "Update my LifeLog (repo YOUR-NAME/lifelog): add a sleep habit with hours". Claude makes the change, tests it and pushes it to GitHub. About a minute later, everyone's app shows **"Update ready. Tap to load the new version."**

Most changes need nothing more from you. Rarely, a change also needs the Google script updated. In that case Claude will say so and give you the exact steps: paste the new code, then **Deploy › Manage deployments › edit › New version**.

## Your data
- Everything saves on the device first, so the app works with no signal and syncs when you're back online.
- Your spreadsheet has one tab per kind of record (foodlog, weight, set, climb, …), with readable columns. Claude can read it through the Google Sheets connector. `SCHEMA.md` describes every field.
- **Edit › Data & sync › Export** downloads a full backup at any time.
- **Edit › Account** has password changes and sign out. Changing your password signs out your other devices.
- Eight wrong passwords in a row lock that account for 15 minutes.
