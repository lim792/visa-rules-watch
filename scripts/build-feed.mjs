#!/usr/bin/env node
/**
 * Build feed.xml from data/changes.json.
 * Node.js only; no third-party packages.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHANGES_PATH = join(ROOT, "data", "changes.json");
const FEED_PATH = join(ROOT, "feed.xml");
const SITE_URL = "https://lim792.github.io/visa-rules-watch/";
const FEED_URL = "https://lim792.github.io/visa-rules-watch/feed.xml";
const MAX_ITEMS = 50;

const CHANGE_TYPE_LABELS = {
  "visa-free-added": "Visa-free access added",
  "visa-free-removed": "Visa-free access removed",
  "stay-length-changed": "Stay length changed",
  "e-visa-eta-introduced": "e-visa or ETA introduced",
  "fee-change": "Fee change",
  "entry-requirement": "Entry requirement",
  suspension: "Suspension",
  other: "Other",
};

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function rfc822Date(isoDate) {
  const date = isoDate ? new Date(`${isoDate}T00:00:00Z`) : new Date();
  if (Number.isNaN(date.getTime())) return new Date().toUTCString();
  return date.toUTCString();
}

function compareNewestFirst(a, b) {
  const dateCmp = String(b.date_announced || "").localeCompare(String(a.date_announced || ""));
  if (dateCmp !== 0) return dateCmp;
  return String(a.id || "").localeCompare(String(b.id || ""));
}

function destinationLabel(change) {
  const countries = Array.isArray(change.countries_affected) ? change.countries_affected : [];
  if (!countries.length) return "Unknown destination";
  return countries.map((country) => country.name || country.iso2).join(", ");
}

function passportLabel(change) {
  if (change.passports_affected === "all") return "All passports";
  if (Array.isArray(change.passports_affected) && change.passports_affected.length) {
    return change.passports_affected.join(", ");
  }
  return "Passports not listed";
}

function itemDescription(change) {
  const parts = [
    `Destination: ${destinationLabel(change)}.`,
    `Passports: ${passportLabel(change)}.`,
    `Type: ${CHANGE_TYPE_LABELS[change.change_type] || change.change_type || "Other"}.`,
  ];
  if (change.summary) parts.push(change.summary);
  if (change.before) parts.push(`Before: ${change.before}`);
  if (change.after) parts.push(`After: ${change.after}`);
  if (change.official_source_url) parts.push(`Official source: ${change.official_source_url}`);
  return parts.join(" ");
}

function lastBuildDate(changes) {
  const stamps = changes
    .map((change) => change.verified_on || change.date_announced)
    .filter(Boolean)
    .sort();
  const latest = stamps.at(-1);
  return latest ? rfc822Date(latest) : null;
}

function buildFeed(changes) {
  const latest = [...changes].sort(compareNewestFirst).slice(0, MAX_ITEMS);
  const lastBuild = lastBuildDate(changes);
  const itemsXml = latest
    .map((change) => {
      const title = `${destinationLabel(change)}: ${change.summary || CHANGE_TYPE_LABELS[change.change_type] || "Visa rule change"}`;
      const link = change.official_source_url || `${SITE_URL}#change-${encodeURIComponent(change.id || "")}`;
      const guid = change.id || link;
      return [
        "    <item>",
        `      <title>${escapeXml(title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="false">${escapeXml(guid)}</guid>`,
        `      <pubDate>${escapeXml(rfc822Date(change.date_announced))}</pubDate>`,
        `      <category>${escapeXml(CHANGE_TYPE_LABELS[change.change_type] || change.change_type || "Other")}</category>`,
        `      <description>${escapeXml(itemDescription(change))}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>Visa Rules Watch</title>",
    `    <link>${escapeXml(SITE_URL)}</link>`,
    "    <description>Daily, source-linked visa rule changes for ordinary travellers</description>",
    "    <language>en-gb</language>",
    lastBuild ? `    <lastBuildDate>${escapeXml(lastBuild)}</lastBuildDate>` : null,
    `    <atom:link href="${escapeXml(FEED_URL)}" rel="self" type="application/rss+xml"/>`,
    itemsXml,
    "  </channel>",
    "</rss>",
    "",
  ]
    .filter((line) => line != null && line !== "")
    .join("\n");
}

function main() {
  const raw = readFileSync(CHANGES_PATH, "utf8");
  const changes = JSON.parse(raw);
  if (!Array.isArray(changes)) {
    throw new Error("data/changes.json must be a JSON array");
  }
  const xml = buildFeed(changes);
  writeFileSync(FEED_PATH, xml, "utf8");
  console.log(`Wrote ${FEED_PATH} with ${Math.min(changes.length, MAX_ITEMS)} item(s).`);
}

main();
