# Slay the Spire 2 Analytics

Personal analytics tooling for [Slay the Spire 2](https://store.steampowered.com/app/2868840/) save and run-history data.

## Local data locations (macOS, Steam)

Game install:

```
~/Library/Application Support/Steam/steamapps/common/Slay the Spire 2/
```

User saves and run history (Godot user data):

```
~/Library/Application Support/SlayTheSpire2/
```

Steam account root (64-bit Steam ID):

```
~/Library/Application Support/SlayTheSpire2/steam/76561197993307435/
```

### Run history

Completed runs are stored as **JSON** files named `{unix_timestamp}.run` (plus optional `.run.backup`):

```
~/Library/Application Support/SlayTheSpire2/steam/76561197993307435/profile{N}/saves/history/
```

Save schema versions (from game logs): `RunHistory v12`, `SerializableRun v22`.

### Other related saves (same profile)

| File / folder | Role |
|---------------|------|
| `profile{N}/saves/current_run.save` | In-progress run |
| `profile{N}/saves/progress.save` | Account progress, stats, discoveries (`SerializableProgress v27`) |
| `profile{N}/saves/prefs.save` | Profile prefs (`PrefsSave v2`) |
| `profile{N}/replays/` | Replay data (e.g. `latest.mcr`) |
| `profile.save` / `settings.save` | Last profile id, global settings |
| `logs/godot*.log` | Confirms save paths and `Saved run history: …run` events |

Replace `{N}` with profile slot (`profile1`, `profile2`, …).

### Steam Cloud mirror

Steam also keeps a cloud copy under your numeric Steam3 account folder (app id `2868840`):

```
~/Library/Application Support/Steam/userdata/33041707/2868840/remote/
```

Layout mirrors the `SlayTheSpire2/steam/…` tree (including `profile1/saves/history/*.run`). The live game reads/writes the `SlayTheSpire2` path first; cloud sync updates the `userdata/…/remote/` copy.