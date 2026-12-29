//! Installs through winget, after checking where winget would download from.

use crate::catalogue::{self, Install, Source};
use crate::process::{hidden, system32};
use serde::Serialize;
use std::sync::Mutex;

/// Only one install at a time.
static INSTALLING: Mutex<()> = Mutex::new(());

/// Checks for installed apps take turns, because they share one temporary file.
static LISTING: Mutex<()> = Mutex::new(());

/// winget's "a package version is already installed" exit codes.
const ALREADY_INSTALLED: [u32; 2] = [0x8A15_0061, 0x8A15_010D];

#[derive(Debug, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum InstallResult {
    Installed,
    AlreadyInstalled,
}

pub fn install(id: &str) -> Result<InstallResult, String> {
    let _guard = INSTALLING
        .try_lock()
        .map_err(|_| "Another install is still running.".to_string())?;
    let app = catalogue::find(id)?;
    let package = app
        .install
        .ok_or("This app has no official package. Use its website instead.")?;

    check_source(&package)?;

    let output = winget(&[
        "install",
        "--id",
        &package.id,
        "--exact",
        "--source",
        package.source.name(),
        "--no-upgrade",
        "--accept-package-agreements",
        "--accept-source-agreements",
        "--disable-interactivity",
    ])?;
    match output.code {
        0 => Ok(InstallResult::Installed),
        code if ALREADY_INSTALLED.contains(&code) => Ok(InstallResult::AlreadyInstalled),
        code => Err(format!(
            "winget couldn't install it (code 0x{code:08X}). {}",
            last_line(&output.text)
        )),
    }
}

/// Refuses a winget package whose installer isn't hosted where the developer publishes it.
/// winget itself then checks the download against the package's hash.
/// Store packages are fixed by product ID and served by Microsoft.
pub fn check_source(package: &Install) -> Result<(), String> {
    if package.source == Source::Msstore {
        return Ok(());
    }
    let prefix = package
        .url_prefix
        .as_deref()
        .ok_or("The catalogue doesn't say where this app is officially hosted.")?;
    let output = winget(&[
        "show",
        "--id",
        &package.id,
        "--exact",
        "--source",
        "winget",
        "--accept-source-agreements",
        "--disable-interactivity",
    ])?;
    if output.code != 0 {
        return Err(format!("winget couldn't find it. {}", last_line(&output.text)));
    }
    let urls = installer_urls(&output.text);
    if !urls.is_empty() && urls.iter().all(|url| url.starts_with(prefix)) {
        Ok(())
    } else {
        Err("Stopped: the download isn't from the developer's known address. Use the website instead.".into())
    }
}

/// Finds installer links by file type, because winget translates its field labels.
fn installer_urls(text: &str) -> Vec<&str> {
    const TYPES: [&str; 8] = [
        ".exe", ".msi", ".msix", ".msixbundle", ".appx", ".appxbundle", ".appinstaller", ".zip",
    ];
    text.split_whitespace()
        .filter(|word| word.starts_with("https://") || word.starts_with("http://"))
        .filter(|url| {
            let url = url.to_ascii_lowercase();
            TYPES.iter().any(|kind| url.ends_with(kind))
        })
        .collect()
}

/// Catalogue IDs of the apps winget recognises on this PC.
pub fn installed() -> Result<Vec<String>, String> {
    let _turn = LISTING.lock().unwrap_or_else(|e| e.into_inner());
    // `winget list` is a table that can cut IDs short; `export` writes them in full.
    let file = std::env::temp_dir().join(format!("restyler-installed-{}.json", std::process::id()));
    let path = file.to_string_lossy().into_owned();
    let result = winget(&[
        "export",
        "--output",
        &path,
        "--accept-source-agreements",
        "--disable-interactivity",
    ]);
    let json = std::fs::read_to_string(&file);
    let _ = std::fs::remove_file(&file);
    let output = result?;
    let json = json.map_err(|_| {
        format!("winget couldn't list installed apps (code 0x{:08X}). {}", output.code, last_line(&output.text))
    })?;
    let packages = exported_ids(&json)?;

    Ok(catalogue::all()?
        .into_iter()
        .filter(|app| {
            app.install.as_ref().is_some_and(|package| {
                packages.iter().any(|id| id.eq_ignore_ascii_case(&package.id))
            })
        })
        .map(|app| app.id)
        .collect())
}

fn exported_ids(json: &str) -> Result<Vec<String>, String> {
    let export: serde_json::Value =
        serde_json::from_str(json.trim_start_matches('\u{feff}')).map_err(|e| e.to_string())?;
    let sources = export["Sources"].as_array().ok_or("Unexpected winget export.")?;
    Ok(sources
        .iter()
        .filter_map(|source| source["Packages"].as_array())
        .flatten()
        .filter_map(|package| package["PackageIdentifier"].as_str())
        .map(String::from)
        .collect())
}

struct Output {
    code: u32,
    text: String,
}

fn winget(args: &[&str]) -> Result<Output, String> {
    let output = hidden("winget")
        .args(args)
        .current_dir(system32())
        .output()
        .map_err(|_| "winget isn't available. Install \"App Installer\" from the Microsoft Store.".to_string())?;
    Ok(Output {
        code: output.status.code().unwrap_or(-1) as u32,
        text: String::from_utf8_lossy(&output.stdout).into_owned(),
    })
}

fn last_line(text: &str) -> &str {
    text.lines().map(str::trim).rfind(|line| !line.is_empty()).unwrap_or("")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_installer_links_whatever_the_language() {
        let text = "Startseite: https://example.com/\n  Installationsprogramm-URL: https://example.com/a/App.Msix\n";
        assert_eq!(installer_urls(text), ["https://example.com/a/App.Msix"]);
        assert!(installer_urls("No package found").is_empty());
    }

    #[test]
    fn reads_ids_from_every_export_source() {
        let json = r#"{"Sources":[{"Packages":[{"PackageIdentifier":"A.B"}]},{"Packages":[{"PackageIdentifier":"9X"}]}]}"#;
        assert_eq!(exported_ids(json).unwrap(), ["A.B", "9X"]);
        assert!(exported_ids("{}").is_err());
    }

    #[test]
    fn refuses_apps_without_a_package() {
        assert!(install("start11").is_err());
        assert!(install("not-an-app").is_err());
    }

    /// Reads from winget but installs nothing: `cargo test -- --ignored`
    #[test]
    #[ignore = "needs winget and a network connection"]
    fn live_every_package_comes_from_its_official_address() {
        for app in catalogue::all().unwrap() {
            if let Some(package) = app.install {
                check_source(&package).unwrap_or_else(|e| panic!("{}: {e}", app.id));
            }
        }
    }

    #[test]
    #[ignore = "needs winget and a network connection"]
    fn live_refuses_an_unexpected_address() {
        let mut package = catalogue::find("windhawk").unwrap().install.unwrap();
        package.url_prefix = Some("https://somewhere-else.example/".into());
        assert!(check_source(&package).unwrap_err().starts_with("Stopped"));
    }

    #[test]
    #[ignore = "needs winget"]
    fn live_lists_installed_apps() {
        println!("installed: {:?}", installed().unwrap());
    }

    #[test]
    #[ignore = "needs winget"]
    fn live_overlapping_checks_all_succeed() {
        let failures: Vec<_> = (0..8)
            .flat_map(|_| {
                let checks: Vec<_> = (0..3).map(|_| std::thread::spawn(installed)).collect();
                checks.into_iter().filter_map(|check| check.join().unwrap().err())
            })
            .collect();
        assert!(failures.is_empty(), "{failures:#?}");
    }
}
