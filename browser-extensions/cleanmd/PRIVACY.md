# CleanMD Privacy Policy

_Last updated: 2026-12-26_

CleanMD is a browser extension that converts the web page you are viewing into Markdown. It is designed to collect as little data as possible: **we do not operate a server for CleanMD, and your page content never leaves your browser.**

## What CleanMD does with data

- **Page content:** When you click "Convert this page to Markdown", CleanMD reads the text of the active tab and converts it to Markdown **locally, inside your browser**. The result is shown in the popup for you to copy or download. Page content, URLs, and browsing history are **not** transmitted to us or to any third party, and are not stored after the popup closes.
- **Free-plan counter:** The number of conversions you have used today is stored locally in your browser (`storage.local`) to enforce the free limit of 15 conversions per day. It never leaves your device and resets daily.
- **License key (Pro only):** If you activate CleanMD Pro, the license key you paste is stored locally in your browser and sent **only to Gumroad** (`https://api.gumroad.com/v2/licenses/verify`) at activation time to verify that the purchase is valid and not refunded. Gumroad's handling of that request is governed by [Gumroad's privacy policy](https://gumroad.com/privacy).

## What CleanMD does not do

- No analytics, telemetry, crash reporting, or tracking of any kind.
- No advertising, no sale or sharing of personal data.
- No remote code: all extension code ships inside the package you install.
- No access to pages you are not actively converting: CleanMD uses the `activeTab` permission, so it can only read a page after you click its toolbar icon.

## Permissions explained

| Permission | Why |
| --- | --- |
| `activeTab` | Read the current page only when you invoke CleanMD |
| `scripting` | Run the local Markdown converter in that tab |
| `storage` | Daily free counter and your license key, on your device only |
| Host access to `api.gumroad.com` | Verify a Pro license key with Gumroad |

## Purchases

CleanMD Pro is sold through Gumroad as a one-time purchase. Payment details are handled entirely by Gumroad; we never see your card number. We receive the order information Gumroad provides to sellers (such as your email address) solely to deliver your license key and provide support.

## Your choices

Uninstalling CleanMD removes all locally stored data (counter and license key). To ask about order information held via Gumroad, or anything in this policy, contact **bailongya080@gmail.com**.

## Changes

If this policy changes, the updated version will be published at this address with a new "Last updated" date.
