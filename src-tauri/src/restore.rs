//! Creates a Windows restore point, which needs the user to accept a UAC prompt.

use crate::process::{hidden, system32};
use serde::Serialize;

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum RestoreResult {
    Created,
    /// Windows skipped it because one was made recently (24 hours by default).
    Recent,
    /// System Protection is off for the Windows drive.
    Disabled,
    Cancelled,
    Failed,
}

/// Runs as administrator. Checkpoint-Computer can skip or fail without an error,
/// so success is only reported when a new restore point actually shows up.
const ELEVATED: &str = r#"
$ErrorActionPreference = 'Stop'
function Get-Last { [int](Get-ComputerRestorePoint | Measure-Object -Property SequenceNumber -Maximum).Maximum }
try {
    $before = Get-Last
    Checkpoint-Computer -Description 'Before ReStyleR changes' -RestorePointType MODIFY_SETTINGS -WarningVariable skipped -WarningAction SilentlyContinue
    if ((Get-Last) -gt $before) { exit 10 }
    if ($skipped) { exit 11 }
    exit 13
} catch {
    # 0x80070422: the service is disabled, which is how Windows reports System Protection being off.
    if ($_.Exception.HResult -eq 0x80070422 -or $_.FullyQualifiedErrorId -like '*ServiceDisabled*') { exit 12 }
    exit 13
}
"#;

pub fn create() -> Result<RestoreResult, String> {
    let powershell = system32().join(r"WindowsPowerShell\v1.0\powershell.exe");
    let launcher = format!(
        "try {{ $p = Start-Process -FilePath '{}' -Verb RunAs -WindowStyle Hidden -Wait -PassThru \
         -ArgumentList '-NoProfile -NonInteractive -EncodedCommand {}'; exit $p.ExitCode }} catch {{ exit 14 }}",
        powershell.display(),
        encode(ELEVATED),
    );
    let status = hidden(&powershell)
        .args(["-NoProfile", "-NonInteractive", "-EncodedCommand", &encode(&launcher)])
        .status()
        .map_err(|e| e.to_string())?;
    Ok(from_exit_code(status.code()))
}

fn from_exit_code(code: Option<i32>) -> RestoreResult {
    match code {
        Some(10) => RestoreResult::Created,
        Some(11) => RestoreResult::Recent,
        Some(12) => RestoreResult::Disabled,
        Some(14) => RestoreResult::Cancelled,
        _ => RestoreResult::Failed,
    }
}

/// Opens Windows' own System Protection settings.
pub fn open_settings() -> Result<(), String> {
    // Goes through Explorer because the settings page asks for administrator rights itself.
    hidden(system32().with_file_name("explorer.exe"))
        .arg(system32().join("SystemPropertiesProtection.exe"))
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// PowerShell's -EncodedCommand format: base64 of UTF-16LE.
fn encode(script: &str) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let bytes: Vec<u8> = script.encode_utf16().flat_map(u16::to_le_bytes).collect();
    bytes
        .chunks(3)
        .flat_map(|chunk| {
            let n = chunk.iter().fold(0u32, |n, b| n << 8 | u32::from(*b)) << (8 * (3 - chunk.len()));
            (0..4).map(move |i| {
                if i <= chunk.len() {
                    ALPHABET[(n >> (18 - 6 * i) & 63) as usize] as char
                } else {
                    '='
                }
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_like_powershell() {
        assert_eq!(encode("dir"), "ZABpAHIA");
        assert_eq!(encode("exit"), "ZQB4AGkAdAA=");
    }

    #[test]
    fn only_a_confirmed_restore_point_counts_as_created() {
        assert_eq!(from_exit_code(Some(10)), RestoreResult::Created);
        for code in [None, Some(0), Some(1), Some(13)] {
            assert_eq!(from_exit_code(code), RestoreResult::Failed);
        }
    }

    /// Checks the script's syntax without running it.
    #[test]
    fn elevated_script_parses() {
        let check = format!(
            "$e = $null; [void][Management.Automation.Language.Parser]::ParseInput(@'\n{ELEVATED}\n'@, [ref]$null, [ref]$e); exit $e.Count"
        );
        let status = hidden(system32().join(r"WindowsPowerShell\v1.0\powershell.exe"))
            .args(["-NoProfile", "-EncodedCommand", &encode(&check)])
            .status()
            .unwrap();
        assert_eq!(status.code(), Some(0));
    }
}
