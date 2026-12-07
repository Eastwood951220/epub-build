//! Plain-text book parsing: splits a TXT manuscript into chapters and volumes.

use regex::Regex;
use std::sync::OnceLock;

fn default_heading_rules() -> &'static (Regex, Regex) {
    static RULES: OnceLock<(Regex, Regex)> = OnceLock::new();
    RULES.get_or_init(|| {
        let rules: serde_json::Value =
            serde_json::from_str(include_str!("../../shared/heading-rules.json"))
                .expect("valid shared heading rules");
        (
            Regex::new(rules["chapter"].as_str().unwrap()).expect("valid chapter regex"),
            Regex::new(rules["volume"].as_str().unwrap()).expect("valid volume regex"),
        )
    })
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ChapterKind {
    /// 卷/部/篇: a grouping heading that contains chapters.
    Volume,
    /// 章/节/回: a normal chapter.
    Chapter,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Chapter {
    pub title: String,
    pub paragraphs: Vec<String>,
    pub kind: ChapterKind,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Book {
    pub title: String,
    pub chapters: Vec<Chapter>,
}

pub fn parse_book(text: &str, title: &str) -> Book {
    parse_book_inner(text, title, None, None)
}

/// Custom patterns are matched against a trimmed, complete line. When present,
/// they replace the corresponding built-in heading detector.
pub fn parse_book_with_patterns(
    text: &str,
    title: &str,
    chapter_pattern: Option<&str>,
    volume_pattern: Option<&str>,
) -> Result<Book, String> {
    let compile = |pattern: Option<&str>, label: &str| -> Result<Option<Regex>, String> {
        let Some(pattern) = pattern.filter(|value| !value.trim().is_empty()) else {
            return Ok(None);
        };
        let regex = Regex::new(pattern).map_err(|error| format!("{label}正则无效：{error}"))?;
        if regex.is_match("") {
            return Err(format!("{label}正则不能匹配空行"));
        }
        Ok(Some(regex))
    };
    let chapter = compile(chapter_pattern, "章节")?;
    let volume = compile(volume_pattern, "卷")?;
    Ok(parse_book_inner(
        text,
        title,
        chapter.as_ref(),
        volume.as_ref(),
    ))
}

fn parse_book_inner(
    text: &str,
    title: &str,
    chapter_pattern: Option<&Regex>,
    volume_pattern: Option<&Regex>,
) -> Book {
    let mut chapters = Vec::new();
    let mut current = Chapter {
        title: "前言".into(),
        paragraphs: Vec::new(),
        kind: ChapterKind::Chapter,
    };
    let mut paragraph = String::new();
    let mut heading_seen = false;
    let normalized = text
        .trim_start_matches('\u{feff}')
        .replace("\r\n", "\n")
        .replace('\r', "\n");
    for raw in normalized.lines() {
        let line = raw.trim();
        if line.is_empty() {
            flush_paragraph(&mut current, &mut paragraph);
            continue;
        }
        // A heading only starts at a paragraph boundary. Otherwise the line is a
        // hard-wrapped continuation that merely happens to begin with 第…
        let boundary = paragraph.is_empty() || ends_paragraph(&paragraph);
        let kind = if !boundary {
            None
        } else if volume_pattern
            .map_or_else(|| is_volume_heading(line), |pattern| pattern.is_match(line))
        {
            Some(ChapterKind::Volume)
        } else if chapter_pattern.map_or_else(
            || is_chapter_heading(line),
            |pattern| pattern.is_match(line),
        ) {
            Some(ChapterKind::Chapter)
        } else {
            None
        };
        if let Some(kind) = kind {
            flush_paragraph(&mut current, &mut paragraph);
            // Keep explicit headings even without body text; only omit the implicit empty preface.
            if !current.paragraphs.is_empty() || current.kind == ChapterKind::Volume || heading_seen
            {
                chapters.push(current);
            }
            current = Chapter {
                title: line.to_string(),
                paragraphs: Vec::new(),
                kind,
            };
            heading_seen = true;
            continue;
        }
        if paragraph.is_empty() {
            paragraph.push_str(line);
            continue;
        }
        if ends_paragraph(&paragraph) {
            flush_paragraph(&mut current, &mut paragraph);
            paragraph.push_str(line);
            continue;
        }
        if paragraph
            .chars()
            .last()
            .is_some_and(|c| c.is_ascii_alphanumeric())
            && line
                .chars()
                .next()
                .is_some_and(|c| c.is_ascii_alphanumeric())
        {
            paragraph.push(' ');
        }
        paragraph.push_str(line);
    }
    flush_paragraph(&mut current, &mut paragraph);
    if !current.paragraphs.is_empty() || chapters.is_empty() || heading_seen {
        if current.title == "前言" && chapters.is_empty() && !heading_seen {
            current.title = title.to_string();
        }
        chapters.push(current);
    }
    Book {
        title: title.to_string(),
        chapters,
    }
}

/// Characters that finish a paragraph. A line ending with one of these starts a
/// new paragraph on the next line; any other ending means the line was wrapped
/// at a fixed width and the next line continues it.
const PARAGRAPH_END: &str = "。！？!?…～：:“”‘’\"'「」『』（）()【】《》〈〉";
fn ends_paragraph(text: &str) -> bool {
    text.chars()
        .last()
        .is_some_and(|c| PARAGRAPH_END.contains(c))
}

fn flush_paragraph(chapter: &mut Chapter, paragraph: &mut String) {
    if !paragraph.is_empty() {
        chapter.paragraphs.push(std::mem::take(paragraph));
    }
}

fn is_chapter_heading(line: &str) -> bool {
    default_heading_rules().0.is_match(line.trim())
}

pub(crate) fn is_volume_heading(line: &str) -> bool {
    default_heading_rules().1.is_match(line.trim())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_upper_case_chinese_headings() {
        assert!(is_chapter_heading("第壹章 开端"));
        assert!(is_chapter_heading("第贰拾叁回 归途"));
        assert!(is_volume_heading("第壹卷 少年"));
    }
}
