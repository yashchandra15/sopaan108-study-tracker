import Link from 'next/link'
import {AuthShell} from '../auth-ui'
export const metadata={title:'Privacy | Sopaan108',description:'How Sopaan108 handles account and study data.'}
export default function Privacy(){
 return <AuthShell><article className="privacy-copy">
 <h1>Privacy notice</h1>
 <p>This notice describes how the Sopaan108 study tracker handles information, based on the application’s current code.</p>
 <h2>Information the app uses</h2>
 <ul><li>Account details: your email address and display name, or the identity details supplied by Google when you use Google sign-in. Supabase Auth handles passwords and authentication tokens. When you set a new password after a recovery link, the app forwards it to Supabase Auth; it is not included in the stored study plan.</li><li>Study data: goals, target dates, tasks, notes, schedules, study time, scores, revision history, habits and streaks. This information is stored in a plan linked to your account.</li><li>Pomodoro World stores timers, preferences, focus sessions and notes under your account. This browser keeps an account-specific copy and unsynced changes for offline use. Background uploads stay on this device. On shared devices, sync first, sign out and clear site data. Browser notifications are optional.</li><li>Journal photos: photos you choose to attach are compressed to JPEG and stored in a private Supabase Storage bucket, in your account’s folder.</li><li>Session cookies keep you signed in, and a short-lived recovery cookie supports password resets. Your appearance preference is stored in your browser.</li></ul>
 <h2>How information is used and shared</h2>
 <p>Sopaan108 uses the information to authenticate you, load and save your plan and journal, calculate reminders and progress, and display your selected goal. Supabase provides authentication, the database and file storage. Vercel hosts the app and handles web requests. Google processes sign-in if you choose it. Account emails are sent through Supabase Auth and its configured email delivery service.</p>
 <p>The application uses account-specific database and storage access rules. Calendar export downloads a file to your device; importing it into another service is your choice. The code contains no advertising or analytics integration. Hosting/provider dashboard settings may differ from the code.</p>
 <p>Guest plans, music links and optional device diagnostics stay in this browser. Importing guest tasks or minutes into a signed-in plan requires confirmation. Public timer files and visited backgrounds and sounds can be cached for offline use. YouTube and Spotify players load only after permission and a playback request. These providers may receive connection details and use cookies. Withdraw permission in Sound Studio. <Link href="/terms">Terms of use</Link></p>
 <h2>Sopaan Community</h2>
 <p>Community profiles are optional. A username and role identify you in groups you join. Your profile visibility, hours, presence and shared task titles can be adjusted in Profile &amp; privacy. Rank Board participation is off by default for each exam. Once enabled with shared hours, eligible timer history for that goal is used to calculate rankings. Other participants can see shared achievements and activity. Manual time, email addresses and private study notes are excluded.</p>
 <p>Invitations give access to a circle in the same exam and year. Circle administrators and moderators can manage codes, members and announcements. Share codes carefully. Reports go to the site administrators. Account deletion removes your profile and memberships. Report records can remain with account identifiers removed.</p>
 <h2>Managing your information</h2>
 <p>You can edit your plan, goal and journal in the app. Settings includes Delete my account, which requests permanent removal of the signed-in account, its saved plan and journal photos. If removal cannot finish, you will be prompted to retry. Copies you exported, hosting logs and provider backups are not removed by this in-app action.</p>
 <h2>Details the site owner must verify</h2>
 <p>This notice is not a complete legal assessment. The site owner should confirm the privacy contact, applicable privacy rights, provider and SMTP configuration, hosting/database regions, log and backup retention, and when deleted records disappear from provider backups. These details are not established by the source code.</p>
 <p><a className="btn" href="/login">Back to sign in</a></p>
 </article></AuthShell>
}
