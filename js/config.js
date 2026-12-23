// App settings. SERVER_URL is the Apps Script web app URL (ends in /exec).
// Claude updates APP_VERSION with every change so you can see which version you're on (Edit > Account).
export const SERVER_URL = 'https://script.google.com/macros/s/AKfycbyViPRMZ0-hUwOZhlkJvZCz4pltxNeiYKFt1Nr05RlqXRZqneVcuNK7hPtVCt0AE1b_7Q/exec';
export const APP_VERSION = '3.8.0';
// Free api.data.gov key for the USDA food lookup, shared by every account. Anyone can see it in the
// public code; the worst misuse is using up its hourly limit (get a new one at api.data.gov/signup).
export const USDA_KEY = 'kGHp7pmRTmWFz7DpWW9BNr7WKRLGdDTQpBcJcHwc';

// The owner's personal routine (habits, push/pull/legs plan, climbing and finger training) is a
// one-tap preset ONLY for these LifeLog usernames (lower case). Every other account starts empty.
export const OWNER_USERNAMES = [];
export const isOwner = (username) => OWNER_USERNAMES.includes(String(username || '').trim().toLowerCase());
