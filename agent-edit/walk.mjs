// Named escapes keep a source checkout independent of the platform's EOL setting.
const prefix = "\uFEFF---\r\ncustom: footbridge # keep\r\n---\r\n\r\n## Walk 🚶\n\r\n\tBy the path  \r\nLast ";
const suffix = " 🌿  ";
export const original = prefix + "footbridge" + suffix;
export const expected = prefix + "gate" + suffix;
export const edit = { before: "Last ", quote: "footbridge", after: " 🌿", text: "gate" };
