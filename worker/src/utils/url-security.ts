import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { IngestionError } from "../types/ingestion.types.js";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.goog",
]);

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
]);

/**
 * Checks whether an IPv4 address belongs to a private, loopback, link-local,
 * carrier-grade NAT, multicast, or reserved range.
 */
function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }

  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8 (this network)
  if (a === 10) return true; // 10.0.0.0/8 (private)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (private)
  if (a === 192 && b === 0) return true; // 192.0.0.0/24 (reserved)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (private)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmark)
  if (a >= 224) return true; // multicast & reserved

  return false;
}

/**
 * Checks whether an IPv6 address belongs to loopback, link-local,
 * unique-local, multicast, or IPv4-mapped private space.
 */
function isPrivateIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split("%")[0];

  if (ip === "::" || ip === "::1") return true; // unspecified / loopback
  if (ip.startsWith("fc") || ip.startsWith("fd")) return true; // fc00::/7 (unique local)
  if (ip.startsWith("fe8") || ip.startsWith("fe9") || ip.startsWith("fea") || ip.startsWith("feb")) {
    return true; // fe80::/10 (link-local)
  }
  if (ip.startsWith("ff")) return true; // multicast

  // Check IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  if (ip.startsWith("::ffff:")) {
    const mapped = ip.slice("::ffff:".length);
    if (isIP(mapped) === 4) {
      return isPrivateIpv4(mapped);
    }
    return true;
  }

  return false;
}

/**
 * Returns true if an IPv4 or IPv6 literal should be blocked for SSRF safety.
 */
export function isBlockedIpAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return isPrivateIpv4(ip);
  if (family === 6) return isPrivateIpv6(ip);
  return true;
}

/**
 * Validates that an external URL is safe before fetching or sending to a
 * third-party extractor (SSRF protection):
 * - Allows only http/https schemes.
 * - Rejects embedded username/password credentials.
 * - Blocks localhost/internal hostnames.
 * - Resolves DNS and blocks any private, loopback, or metadata IP addresses.
 */
export async function validateExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new IngestionError("The source URL is not valid.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new IngestionError("Only http and https URLs are supported.");
  }

  if (parsed.username || parsed.password) {
    throw new IngestionError("URLs with embedded credentials are not allowed.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new IngestionError("This URL host is not allowed.");
  }

  // If the hostname is already a raw IP literal, check it directly.
  if (isIP(host) !== 0) {
    if (isBlockedIpAddress(host)) {
      throw new IngestionError("Private or local IP addresses are not allowed.");
    }
    return parsed;
  }

  // Resolve DNS records and reject the URL if ANY resolved address is private.
  try {
    const records = await lookup(host, { all: true, verbatim: true });
    if (records.length === 0) {
      throw new IngestionError("Could not resolve the URL hostname.", {
        retryable: true,
      });
    }
    for (const record of records) {
      if (isBlockedIpAddress(record.address)) {
        throw new IngestionError("This URL resolves to a restricted network address.");
      }
    }
  } catch (error) {
    if (error instanceof IngestionError) {
      throw error;
    }
    throw new IngestionError("Could not resolve the URL hostname.", {
      retryable: true,
      cause: error,
    });
  }

  return parsed;
}

/**
 * Validates that a URL is an official YouTube link and extracts its 11-char video ID.
 */
export function extractYouTubeVideoId(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new IngestionError("Invalid YouTube URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new IngestionError("Only http and https YouTube URLs are supported.");
  }

  const host = parsed.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) {
    throw new IngestionError("The provided URL is not a supported YouTube domain.");
  }

  let candidate: string | null;
  if (host === "youtu.be") {
    candidate = parsed.pathname.slice(1).split("/")[0] || null;
  } else if (parsed.pathname === "/watch") {
    candidate = parsed.searchParams.get("v");
  } else {
    const match = parsed.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/);
    candidate = match?.[1] ?? null;
  }

  if (!candidate || !/^[a-zA-Z0-9_-]{11}$/.test(candidate)) {
    throw new IngestionError(
      "Could not find a valid YouTube video ID in the URL."
    );
  }

  return candidate;
}
