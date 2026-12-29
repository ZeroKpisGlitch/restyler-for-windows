# ReStyleR for Windows

A Windows desktop app that brings customisation apps together. It shows what each one costs before you choose it, suggests free alternatives, warns about clashes, and installs from official sources only.

![ReStyleR showing the Seelen UI page, with a warning that it clashes with ExplorerPatcher](docs/screenshot.png)

## Install

Download `ReStyleR_0.1.0_x64-setup.exe` from this repository's Releases page and run it. It needs 64-bit Windows, installs for your account only and doesn't ask for admin rights. If Microsoft's WebView2 is missing, setup downloads it.

The installer isn't signed, so Windows may warn you about an unknown publisher. **If Smart App Control is on, it can block ReStyleR from installing or opening.** That happened in our own testing. Please don't turn off Smart App Control just for this app: wait for a signed version. Only run a copy downloaded from this repository. The release notes list its SHA-256 checksum, which you can compare with:

```powershell
Get-FileHash .\ReStyleR_0.1.0_x64-setup.exe
```

Prices were read from each app's official page on the date shown in the app. Check the official page before you pay. ReStyleR isn't affiliated with any of the apps it lists.

This is an early version. Please report problems on the Issues page.

## What has been tested

Last updated 29 December 2026, on one Windows 11 Pro PC, with Smart App Control off unless stated.

| Part | Status |
| --- | --- |
| Filters, totals, clashes, swapping to free apps | Run: `npm test`, 9 of 9 pass |
| Rust catalogue, source check and restore result handling | Run: `cargo test`, 11 of 11 pass, including 4 that use winget for real |
| Release app | Built and run: list, icons and screenshots, light and dark themes with the title bar, paid warning, clash warning, install dialog, refusing unknown apps |
| Recognising an app that is installed | Run in the release app: it found Windhawk. The other apps weren't installed |
| Whole interface, from the app list to a finished install, at four window sizes | Run in headless Edge with a **simulated** backend: 37 of 37 checks pass |
| Installer (`ReStyleR_0.1.0_x64-setup.exe`) | Run silently on the same PC: installed for one user, 14 of 14 checks passed on the installed app, then uninstalled. An earlier build, under the old name ReStyle, was also installed and updated by hand. A PC without WebView2 is **not tested** |
| Smart App Control | With it on, Windows blocked the unsigned app from opening |
| Installing an app from ReStyleR | Run by hand once: Windhawk installed without problems. That was an earlier build; the install code is the same. The other apps are **not run** |
| Creating a restore point | Run by hand once, before the Windhawk install, and it worked. Restoring from it, and the messages for System Protection being off or a recent restore point, are **not run for real** |
| Opening websites and System Protection from the app | **Not run** |
| Clash rules | Based on which part of Windows each app changes. The apps were **not** installed together to confirm |

## Build it

On Windows you need [Node.js](https://nodejs.org/) 22.6 or later, [Rust](https://rustup.rs/), and Visual Studio Build Tools with "Desktop development with C++". Smart App Control can block the build, and can also block the finished app unless it is signed.

```powershell
npm install
npm run dev            # interface only, at http://localhost:1420
npm run tauri dev      # desktop app
npm run tauri build    # installer
npm run licenses       # after changing a dependency
```

Tests:

```powershell
npm test
cd src-tauri
cargo test
cargo test -- --ignored   # looks packages up in winget; installs nothing
```

Rust writes the paths of the folders it was built in into the app, which can include your Windows username. Before building a copy to share, hide them:

```powershell
$env:CARGO_ENCODED_RUSTFLAGS = "--remap-path-prefix=$env:USERPROFILE=~"
```

## How it keeps installs safe

- The interface sends only an app ID. Rust looks up the package and web addresses in its own copy of the catalogue.
- Before a winget install, Rust checks that the download address starts with the developer's address (`install.urlPrefix`) and stops if it doesn't. Winget then checks the file's hash.
- Apps without a current official package, such as Start11 v3 and Wallpaper Engine, open their website instead.
- Apps that change the taskbar or Explorer offer a restore point first. Success is only reported if Windows lists a new one.
- Installed apps count towards clash warnings, but only if winget recognises them. Start11 and Wallpaper Engine aren't detected.

## Where things are

- `src/catalogue.json`: the apps. Used by both the interface and Rust.
- `src/setup.ts`: filters, totals, clashes and swapping to free apps.
- `src/App.tsx`: the window: app list, setup bar and which dialog is open.
- `src/Detail.tsx`, `src/dialogs.tsx`, `src/Price.tsx`: the app page, the dialogs and price details.
- `src/media.ts`, `src/media/`: official icons and screenshots. [CREDITS.md](CREDITS.md) lists where each came from and its terms.
- `src/Art.tsx`: shows an app's icon and picture, with our own symbol or drawing where the official one can't be used.
- `src/logo.svg`: the logo. After changing it, run `npx tauri icon src/logo.svg -o icons-new`, then copy `icon.ico` and `icon.png` into `src-tauri/icons`.
- `src/theme.tsx`, `src/styles.css`: light and dark themes. All colours are at the top of `styles.css`.
- `src/native.ts`: calls to Rust.
- `src-tauri/src/install.rs`: source check, installs and finding installed apps.
- `src-tauri/src/restore.rs`: restore points.

## Code signing policy

ReStyleR isn't signed yet. We plan to apply to the SignPath Foundation, which signs open-source projects for free. If it accepts ReStyleR, this will apply to every signed release:

> Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

- **Author, reviewer and approver:** [ZeroKpisGlitch](https://github.com/ZeroKpisGlitch), who maintains the project.
- Changes from anyone else are reviewed before they are accepted.
- Signed files are built only by [this repository's build workflow](.github/workflows/build.yml), on GitHub's computers, from the code published here.
- The approver checks and approves each release by hand before it is signed.

## Privacy

ReStyleR has no accounts, adverts or tracking, and sends nothing to its developer. Your setup and theme are saved only on your PC.

It uses these services, which have their own privacy terms:

- **winget and the Microsoft Store:** ReStyleR asks winget which apps are installed each time it opens, and uses it to check and install the apps you choose. winget can contact Microsoft to do this, and the Store source is sent your PC's region. Installers are downloaded from each app's developer or from Microsoft.
- **WebView2:** this Microsoft component displays the app's window, and setup downloads it from Microsoft if it's missing. See [Microsoft's privacy statement](https://privacy.microsoft.com/privacystatement).
- **Websites:** links open in your browser only when you click them.

## Licence

ReStyleR is free software under the [GNU General Public License, version 3](LICENSE): anyone can use, change and share it, as long as they share their version's code under the same licence. Artwork from other apps is listed in [CREDITS.md](CREDITS.md), and the libraries inside ReStyleR in [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt). All three are installed with the app.

## Adding an app

Copy an existing entry in `catalogue.json`, then run `npm test`, which checks it.

- `pricing.model`: `free`, `freemium` (free and paid versions), `trial` or `paid`.
- `pricing.options`: the amount and currency the official page shows. Don't convert it. The first option is used in totals.
- `pricing.source` and `pricing.lastChecked`: the official page, and when you read it. After 90 days the app says the price may be out of date.
- `pricing.confirmed`: set to `false` if you couldn't see the price on the official page. The app then marks it.
- `slot`: set this when an app takes over the taskbar and Start menu (`taskbar`) or the wallpaper (`wallpaper`). Two apps in the same slot trigger a warning.
- `altersShell`: set this when an app changes the taskbar or Explorer, so a restore point is offered.
- `freeAlternatives`: IDs of free apps, best match first.
- `install`: the winget or Microsoft Store package. Leave it out if there isn't an official one.
