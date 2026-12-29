use serde::Deserialize;

/// Same file the UI imports, compiled into the binary.
const CATALOGUE: &str = include_str!("../../src/catalogue.json");

#[derive(Deserialize)]
pub struct App {
    pub id: String,
    homepage: String,
    pricing: Pricing,
    pub install: Option<Install>,
}

#[derive(Deserialize)]
struct Pricing {
    source: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Install {
    pub source: Source,
    pub id: String,
    /// Where the developer hosts downloads. Required for winget packages.
    pub url_prefix: Option<String>,
}

#[derive(Clone, Copy, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Source {
    Winget,
    Msstore,
}

impl Source {
    pub fn name(self) -> &'static str {
        match self {
            Source::Winget => "winget",
            Source::Msstore => "msstore",
        }
    }
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LinkKind {
    Homepage,
    Price,
}

pub fn all() -> Result<Vec<App>, String> {
    serde_json::from_str(CATALOGUE).map_err(|e| e.to_string())
}

pub fn find(id: &str) -> Result<App, String> {
    all()?
        .into_iter()
        .find(|app| app.id == id)
        .ok_or_else(|| format!("unknown app \"{id}\""))
}

pub fn link(id: &str, kind: LinkKind) -> Result<String, String> {
    let app = find(id)?;
    let url = match kind {
        LinkKind::Homepage => app.homepage,
        LinkKind::Price => app.pricing.source,
    };
    if url.starts_with("https://") {
        Ok(url)
    } else {
        Err("link is not HTTPS".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_links_by_id() {
        assert_eq!(
            link("raycast", LinkKind::Price).unwrap(),
            "https://www.raycast.com/pricing"
        );
        assert!(link("start11", LinkKind::Price).is_ok());
        assert!(link("not-an-app", LinkKind::Homepage).is_err());
    }
}
