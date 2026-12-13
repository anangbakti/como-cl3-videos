import type { SubtitleCue } from '../data/subtitles';

export interface SubtitleSegment {
  text: string;
  highlighted: boolean;
}

/**
 * Parses an SRT timestamp like "00:01:23,456" or "00:01:23.456" into seconds.
 */
export function parseSrtTimestamp(raw: string): number {
  const match = raw.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!match) {
    return NaN;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const ms = Number(match[4].padEnd(3, '0'));
  return hours * 3600 + minutes * 60 + seconds + ms / 1000;
}

/**
 * Parses standard .srt text content into SubtitleCue[] sorted by start time.
 */
export function parseSrtContent(content: string): SubtitleCue[] {
  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) {
    return [];
  }

  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      continue;
    }

    const timingIndex = lines.findIndex((line) => line.includes('-->'));
    if (timingIndex === -1 || timingIndex >= lines.length - 1) {
      continue;
    }

    const [startStr, endStr] = lines[timingIndex].split('-->');
    if (!startStr || !endStr) {
      continue;
    }

    const start = parseSrtTimestamp(startStr);
    const end = parseSrtTimestamp(endStr);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      continue;
    }

    const text = lines
      .slice(timingIndex + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim()
      .toUpperCase();

    if (!text) {
      continue;
    }

    cues.push({
      id: cues.length + 1,
      start,
      end,
      text,
    });
  }

  return cues.sort((a, b) => a.start - b.start);
}

/**
 * Finds the currently active subtitle cue at a given timestamp in seconds.
 */
export function getActiveSubtitle(cues: SubtitleCue[], time: number): SubtitleCue | null {
  for (let i = 0; i < cues.length; i += 1) {
    const cue = cues[i];
    if (time >= cue.start && time <= cue.end) {
      return cue;
    }
  }
  return null;
}

/**
 * Splits a subtitle cue into plain and yellow-highlighted segments,
 * wrapping neatly into at most 2 balanced lines for 9:16 mobile legibility.
 */
export function buildSubtitleLines(cue: SubtitleCue, maxCharsPerLine = 20): SubtitleSegment[][] {
  const fullText = cue.text.trim();
  if (!fullText) {
    return [];
  }

  const highlight = cue.highlight?.trim();
  let highlightStart = -1;
  let highlightEnd = -1;

  if (highlight) {
    highlightStart = fullText.toUpperCase().indexOf(highlight.toUpperCase());
    if (highlightStart !== -1) {
      highlightEnd = highlightStart + highlight.length;
    }
  }

  // Decide line split cleanly (prefer putting highlight on second line when phrase is long)
  let rawLines: { text: string; offset: number }[] = [];

  if (fullText.length <= maxCharsPerLine) {
    rawLines = [{ text: fullText, offset: 0 }];
  } else if (
    highlightStart > 2 &&
    highlightEnd === fullText.length &&
    highlightStart <= maxCharsPerLine + 2 &&
    fullText.length - highlightStart <= maxCharsPerLine + 2
  ) {
    const line1 = fullText.slice(0, highlightStart).trimEnd();
    const line2 = fullText.slice(highlightStart).trimStart();
    rawLines = [
      { text: line1, offset: 0 },
      { text: line2, offset: fullText.indexOf(line2, line1.length) },
    ];
  } else {
    // Balanced word-boundary split near midpoint
    const mid = Math.floor(fullText.length / 2);
    let bestSplit = -1;
    let bestDist = Infinity;
    for (let i = 0; i < fullText.length; i += 1) {
      if (fullText[i] === ' ') {
        const dist = Math.abs(i - mid);
        if (dist < bestDist) {
          bestDist = dist;
          bestSplit = i;
        }
      }
    }
    if (bestSplit !== -1) {
      const line1 = fullText.slice(0, bestSplit);
      const line2 = fullText.slice(bestSplit + 1);
      rawLines = [
        { text: line1, offset: 0 },
        { text: line2, offset: bestSplit + 1 },
      ];
    } else {
      rawLines = [{ text: fullText, offset: 0 }];
    }
  }

  return rawLines.map(({ text, offset }) => {
    if (highlightStart === -1) {
      return [{ text, highlighted: false }];
    }

    const lineStart = offset;
    const lineEnd = offset + text.length;
    const overlapStart = Math.max(lineStart, highlightStart);
    const overlapEnd = Math.min(lineEnd, highlightEnd);

    if (overlapStart >= overlapEnd) {
      return [{ text, highlighted: false }];
    }

    const segments: SubtitleSegment[] = [];
    if (overlapStart > lineStart) {
      segments.push({
        text: text.slice(0, overlapStart - lineStart),
        highlighted: false,
      });
    }
    segments.push({
      text: text.slice(overlapStart - lineStart, overlapEnd - lineStart),
      highlighted: true,
    });
    if (overlapEnd < lineEnd) {
      segments.push({
        text: text.slice(overlapEnd - lineStart),
        highlighted: false,
      });
    }
    return segments;
  });
}
