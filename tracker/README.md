# Stats tracker

Gets the numbers at the top of the profile and draws them. Needs [Node.js](https://nodejs.org) 20 or
newer and [Git](https://git-scm.com), and nothing else.

| Stat | From |
| --- | --- |
| Duolingo, Credly | Read from the public profile. Neither address is documented, so they can change |
| TryHackMe, Xbox | Typed into `settings.json`. `null` hides one |
| Email | Only a link, to the address in `settings.json` |

The icons in `icons/` are each site's own favicon, and an envelope for the email.

If a service doesn't answer, its last number stays. To try it without publishing:

```powershell
node tracker/track.mjs
```

## On a PC that is always on

1. Make a key that can only change this repository. Press Enter twice for no password, as nobody is there to type it:

   ```powershell
   ssh-keygen -t ed25519 -f "$HOME\.ssh\profile-stats" -C "profile stats"
   ```

2. Add the contents of `profile-stats.pub` on GitHub, in this repository's Settings > Deploy keys, with
   **Allow write access** on. The file without `.pub` is the secret one and never leaves that PC.
3. Get a copy of the repository that uses the key:

   ```powershell
   git clone -c core.sshCommand="ssh -i ~/.ssh/profile-stats -o IdentitiesOnly=yes" git@github.com:Ezorith/Ezorith.git "$HOME\profile-stats"
   ```

4. Run it every day at 22:00, or as soon as the PC is on again:

   ```powershell
   Register-ScheduledTask "Profile stats" -Trigger (New-ScheduledTaskTrigger -Daily -At 22:00) -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable) -Action (New-ScheduledTaskAction -Execute "cmd.exe" -Argument '/c node tracker\track.mjs --push > track.log 2>&1' -WorkingDirectory "$HOME\profile-stats")
   ```

   It runs while you are signed in to Windows. `track.log` in that folder says how the last time went.
