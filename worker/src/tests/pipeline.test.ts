import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chunkExtractedContent } from "../services/chunking/chunker.js";
import { validateFileBytes } from "../services/extraction/file-validation.js";
import { extractTextFile } from "../services/extraction/text.extractor.js";
import { parseVttContent } from "../services/extraction/vtt.extractor.js";
import {
  extractYouTubeVideoId,
  isBlockedIpAddress,
  validateExternalUrl,
} from "../utils/url-security.js";

describe("Backend file validation", () => {
  it("accepts valid PDF header and rejects disguised files", () => {
    const validPdf = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n");
    assert.doesNotThrow(() => validateFileBytes(validPdf, "pdf"));

    const fakePdf = new TextEncoder().encode("not actually a pdf file");
    assert.throws(() => validateFileBytes(fakePdf, "pdf"));
  });

  it("rejects empty or binary text files", () => {
    assert.throws(() => validateFileBytes(new Uint8Array(), "text"));

    const binary = new Uint8Array([65, 66, 0, 67]);
    assert.throws(() => validateFileBytes(binary, "text"));
  });

  it("requires WEBVTT header for VTT files", () => {
    const validVtt = new TextEncoder().encode("WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nHello");
    assert.doesNotThrow(() => validateFileBytes(validVtt, "vtt"));

    const fakeVtt = new TextEncoder().encode("1\n00:00:01,000 --> 00:00:03,000\nSRT not VTT");
    assert.throws(() => validateFileBytes(fakeVtt, "vtt"));
  });
});

describe("Text & VTT extractors", () => {
  it("normalizes line endings and strips control characters", () => {
    const raw = new TextEncoder().encode("Line 1\r\nLine 2\u0007\n\n\n\nLine 3");
    const result = extractTextFile(raw, "Sample TXT");
    assert.equal(result.text, "Line 1\nLine 2\n\nLine 3");
    assert.equal(result.title, "Sample TXT");
  });

  it("parses VTT cues preserving start and end timestamps", () => {
    const rawVtt = [
      "WEBVTT",
      "",
      "NOTE this is a comment",
      "",
      "1",
      "00:00:01.500 --> 00:00:05.000",
      "<v Speaker>Hello <b>world</b>!</v>",
      "",
      "00:01:02.000 --> 00:01:05.250",
      "Second cue text.",
    ].join("\n");

    const segments = parseVttContent(rawVtt);
    assert.equal(segments.length, 2);
    assert.equal(segments[0].startSeconds, 1.5);
    assert.equal(segments[0].endSeconds, 5);
    assert.equal(segments[0].text, "Hello world!");
    assert.equal(segments[1].startSeconds, 62);
    assert.equal(segments[1].endSeconds, 65.25);
  });
});

describe("SSRF URL protection", () => {
  it("blocks private, loopback, and metadata IP addresses", () => {
    assert.equal(isBlockedIpAddress("127.0.0.1"), true);
    assert.equal(isBlockedIpAddress("10.0.0.5"), true);
    assert.equal(isBlockedIpAddress("172.16.0.1"), true);
    assert.equal(isBlockedIpAddress("192.168.1.10"), true);
    assert.equal(isBlockedIpAddress("169.254.169.254"), true);
    assert.equal(isBlockedIpAddress("::1"), true);
    assert.equal(isBlockedIpAddress("::ffff:127.0.0.1"), true);
    assert.equal(isBlockedIpAddress("93.184.216.34"), false);
  });

  it("rejects non-http schemes, localhost, and embedded credentials", async () => {
    await assert.rejects(() => validateExternalUrl("file:///etc/passwd"));
    await assert.rejects(() => validateExternalUrl("http://localhost:3000/secret"));
    await assert.rejects(() => validateExternalUrl("http://127.0.0.1/admin"));
    await assert.rejects(() => validateExternalUrl("https://user:pass@example.com"));
  });

  it("extracts valid YouTube video IDs and rejects other domains", () => {
    assert.equal(
      extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
      "dQw4w9WgXcQ"
    );
    assert.equal(
      extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ"),
      "dQw4w9WgXcQ"
    );
    assert.throws(() => extractYouTubeVideoId("https://evil.com/watch?v=dQw4w9WgXcQ"));
  });
});

describe("LangChain chunker with metadata preservation", () => {
  it("preserves PDF pageNumber across split chunks", async () => {
    const longPage = "Paragraph sentence explaining operating systems concepts. ".repeat(35);
    const chunks = await chunkExtractedContent(
      {
        kind: "pdf",
        title: "OS Notes",
        pages: [
          { kind: "pdf", pageNumber: 1, text: longPage },
          { kind: "pdf", pageNumber: 2, text: "Short page two content." },
        ],
      },
      { chunkSize: 1000, chunkOverlap: 150 }
    );

    assert.ok(chunks.length >= 3);
    assert.equal(chunks[0].pageNumber, 1);
    assert.equal(chunks[chunks.length - 1].pageNumber, 2);
    assert.deepEqual(
      chunks.map((c) => c.chunkIndex),
      chunks.map((_, idx) => idx)
    );
  });

  it("computes accurate multi-segment timestamp ranges for transcripts", async () => {
    const segments = Array.from({ length: 12 }, (_, i) => ({
      kind: "transcript" as const,
      text: `Segment ${i + 1} discusses neural network gradients and learning rates in detail.`,
      startSeconds: i * 10,
      endSeconds: (i + 1) * 10,
    }));

    const chunks = await chunkExtractedContent(
      {
        kind: "transcript",
        title: "Lecture 1",
        sourceUrl: "https://youtu.be/dQw4w9WgXcQ",
        segments,
      },
      { chunkSize: 250, chunkOverlap: 50 }
    );

    assert.ok(chunks.length >= 3);
    assert.equal(chunks[0].startSeconds, 0);
    assert.ok((chunks[0].endSeconds ?? 0) > 10);
    assert.equal(chunks[chunks.length - 1].endSeconds, 120);
    assert.equal(chunks[0].sourceUrl, "https://youtu.be/dQw4w9WgXcQ");

    // Verify deterministic output.
    const secondRun = await chunkExtractedContent(
      {
        kind: "transcript",
        title: "Lecture 1",
        sourceUrl: "https://youtu.be/dQw4w9WgXcQ",
        segments,
      },
      { chunkSize: 250, chunkOverlap: 50 }
    );
    assert.deepEqual(chunks, secondRun);
  });

  it("preserves webpage URL and title metadata", async () => {
    const chunks = await chunkExtractedContent({
      kind: "web",
      segment: {
        kind: "web",
        title: "Supabase RLS Guide",
        sourceUrl: "https://supabase.com/docs/guides/auth/row-level-security",
        text: "Row Level Security lets you control access at the row level.",
      },
    });

    assert.equal(chunks.length, 1);
    assert.equal(chunks[0].title, "Supabase RLS Guide");
    assert.equal(
      chunks[0].sourceUrl,
      "https://supabase.com/docs/guides/auth/row-level-security"
    );
  });
});
