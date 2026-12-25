# Job Search Desk user guide

You can use the dashboard on its own. Add Interview Notes when you want local file history or transcription.

[Start the desk](#1-start-the-desk) · [Track a job](#2-track-a-job) · [Link a résumé](#3-link-the-exact-résumé) · [Interviews](#4-prepare-for-an-interview) · [Lessons](#6-turn-feedback-into-practice) · [Backup](#7-back-up-and-restore) · [Troubleshooting](#troubleshooting)

## 1. Start the desk

Install Git, Node.js 24 and npm. If you already use Node.js 22, version 22.22.1 or later on that line is supported. In a terminal, check `node --version` and `npm --version`. The instructions use a Linux shell. Run the following once.

```sh
git clone https://github.com/towkneed/job-search-desk.git
cd job-search-desk
bash install-dependencies.sh
cd web
npm run demo
```

Type `http://127.0.0.1:4317` in your browser. Keep this terminal running. On a narrow screen, use the menu button to open the sidebar.

**First five minutes.** In the demo, open **Juniper Relay** from the priority queue. Look at **Interviews** and find the scheduled architecture review. Close the job and go to **Lessons learned**. Expand **Blue Finch Labs** and select **Open interview** for the technical panel. Write “Explain the monthly cost before showing the design” in the practice field and save. The reminder should clear and the practice task should appear.

**Start your own desk.** Press Ctrl+C in the terminal to stop the demo. From the same `web` directory run `npm start`, then refresh the browser. Confirm the sidebar says **My desk**. Your own desk starts empty. Start it the same way each time. The demo database disappears when stopped. Desktop copies and downloaded files persist even during a demo. Use only sample files for practice.

Chrome may offer to install the site as an app. That gives you a separate window. It still needs the server. Use the exact address above so links and browser storage stay together.

## 2. Track a job

1. Select **Add job**, enter the employer and role, and choose a stage. **Lead** works for an opening you are still evaluating.
2. Add a requisition number, posting URL and source URL when available. Use **End client** when a recruiter represents another organization. If you see a possible duplicate, compare the requisition and representation terms before saving a second job.
3. Enter one concrete next action, such as “Send portfolio after the screen,” and a follow-up date. Star the job to keep it in the priority queue. A date is a dashboard reminder and does not send email.
4. In **Contacts & files** add the recruiter and any representation notes. Click **Save changes**. Reopen the job from **Opportunities** to see its permanent ID.
5. After applying, set **Applied** and the application date. Use **Submitted** if an agency confirms it sent you to the client. Move the job into **Interview**, **Offer**, **On hold** or **Closed** as appropriate. Record the reason for closing. Silence alone need not close a lead.

**Pipeline** lets you change a card’s stage with its dropdown. Confirm the new stage in the editor and save. **History** lists recorded changes. It cannot undo an edit. If another window updated a job, preserve your unsaved text before reopening.

| Where to look | What it shows |
| --- | --- |
| Overview | Priority work, upcoming interviews and reviews still due |
| Opportunities | Search, stage filters, sorting and the full job list |
| Recruiters | Records with a contact or representation note |
| Documents | Jobs with a label, URL or local link, plus recovery by code |
| Job roundups | Opportunities where you entered a source URL |
| Insights | Activity and debrief counts |
| Data & backups | CSV, JSON, install help and sharing guidance |

## 3. Link the exact résumé

Follow [desktop setup](../desktop/README.md) on Ubuntu first. Save the job before linking a file. For an older application, download the actual sent attachment. For a new application, choose the same PDF or DOCX you send.

1. Open **Contacts & files → Local documents**. Click **Select file** beside Résumé or Cover letter. Allow the browser to open Interview Notes.
2. Select a PDF or DOCX up to 25 MB. Interview Notes saves an independent local snapshot immediately. Check the job ID, filename and date. The time is when you archived the file.
3. Choose **Link to Job Desk**. A matching recent request saves automatically. If a new tab asks you to confirm, compare the employer and version and select **Save link**. Look for the saved version ID. Save other edits separately.
4. Refresh **Documents**. Reopen the job and select **Open**. Interview Notes verifies the copy before asking whether to launch the desktop viewer.

**Change** creates a new copy or lets you choose an earlier one. Cancel the file chooser to select an existing version. **History** next to the file lists local copies. **Unlink** followed by **Save changes** removes the reference from the desk. It leaves the archive intact.

**Recovery if the dashboard refreshes or no job is listed.** In Interview Notes select the existing copy and choose **Copy link code**. Leave that window open. In the desk go to **Documents → Link a file from Interview Notes**. Paste the code, choose **Find job**, verify the job and version, then **Save link**. No second file selection is necessary.

The optional text label and external URL are stored in the database. Never paste a local path there. Marking a job Applied cannot detect which attachment you sent.

## 4. Prepare for an interview

1. Open the job, select **Interviews → Add interview**, and enter the local date, time, round, contact and preparation notes. Save the job before syncing.
2. On the same computer open Interview Notes and select **Sync IDs**. Your default browser downloads a small JSON list. If needed, use **Open ID file…** to select that download. A full dashboard export has a different format.
3. Select the job and round. Confirm the résumé version. Use **Open résumé** to review the same copy the interviewer received. **Custom ID** works offline, but does not create a new job or interview.
4. Have your questions ready. A useful preparation note is “Which system owns each field, and how do missed updates get recovered?”

## 5. Record notes with permission

Ask everyone before using transcription. Follow the interview rules. If anyone declines, leave capture off and write your notes afterward. Permission to transcribe locally does not automatically include sharing the transcript elsewhere.

| Call setup | Microphone | Computer output |
| --- | --- | --- |
| Meeting and headset on this Ubuntu PC | Headset microphone | Corresponding playback source ending in .monitor |
| Call on another computer with speakers | Room microphone near the speakers | Off |
| In person | Room microphone | Off |

Close unrelated audio and notifications. **Check audio** measures levels for 12 seconds without playback. It does not play a tone. Multiple streams can mean a meeting application is also using the input. Verify the other participant can hear you. A second PC cannot capture sound confined to the first PC’s headphones.

Choose **Prepare engine**, check the source meters, confirm permission and press **Start**. Recognition arrives in batches. Mic and Output are source names, not verified speaker identities. Muting a meeting can leave local microphone capture active. Use **Stop & finish** before private conversation. Wait for the saved filename. Review names, technical terms and the opening and closing words.

**Open local folder** shows the JSON transcript. **Export copy** offers text, Markdown, JSON and WebVTT. The application processes audio in memory. See [privacy and storage](privacy.md) for what is retained.

## 6. Turn feedback into practice

Set the interview status to **Completed**, **Canceled**, or reschedule it. Past scheduled interviews prompt you to confirm attendance. For a completed interview, record separate notes for what happened and what the interviewer actually said.

| Field | Fictional example |
| --- | --- |
| Observation | The panel asked twice how the service recovered missed updates. |
| Feedback | “Could you walk through a failed batch?” |
| Lesson | Show the failure path before describing performance tuning. |
| Practice | Draw the retry sequence and explain it in 90 seconds. |
| Topic | Reliability |

Save a lesson or practice step to clear the review reminder. Use consistent topic names to see patterns in **Lessons learned**. A transcript is optional. If sharing is permitted, use **Import transcript** on the correct interview, review and redact the text, then save. Saving places that text in the desk database.

## 7. Back up and restore

Use **Data & backups** for portable exports. JSON includes saved transcript text. CSV is a flat opportunity list. Neither export includes your local document bytes. **Copy brief** can include company names, job IDs, actions and interview details. Read it before pasting elsewhere.

For a complete local backup, finish any recording, close Interview Notes and stop the server with Ctrl+C. Copy the entire hidden folder `~/.local/share/job-search-desk/` to private storage. Include version metadata and keep permissions. Back up `~/.config/job-search-desk/origin` separately if configured.

To restore, stop both apps, preserve a copy of the current folder, and restore the backed-up folder under the same account. Restart, check a familiar job, sync IDs and open a known version. The interface has no full JSON restore button. Hosted records require a separate backup from the hosting environment.

## Troubleshooting

| Symptom | First check |
| --- | --- |
| Missing demoJobs export on Node 22 | From the repository root run `git pull --ff-only`, then `bash install-dependencies.sh`. Restart with `npm --prefix web run demo`. |
| tsc, vite or tsx missing | Check Node.js and npm. Stop the server, return to the repository root and run `bash install-dependencies.sh`. See [dependency setup](dependencies.md#installer-modes). |
| Browser cannot connect | Keep npm start running and use 127.0.0.1 port 4317. Stop any other demo first. |
| A blank desk after restart | Look for My desk versus Demo desk. Verify the OS user and database location. |
| File button does nothing | Rerun bash install.sh in desktop, check the browser permission, or use the recovery code in section 3. |
| Linked copy unavailable | Restore both the document and its version.json on this PC. The desk cannot reconstruct the bytes. |
| ID list is stale | Save the job, sync again and select the newest matching download. |
| GPU fails to load | Use CPU mode and run bash check.sh before the call. |
| Audio meter is quiet | Check the active output profile and .monitor source. Refresh sources after device changes. |
| No change after linking | Compare the saved version and job ID. Use the recovery path in section 3 if the return landed in another profile. |
