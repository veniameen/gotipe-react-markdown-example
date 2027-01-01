# Submit Markdown with FormData

An article can look right in the editor even when the form sends the wrong format.
[MarkdownField](MarkdownField.tsx) keeps the Markdown from
[MarkdownFile](../src/MarkdownFile.tsx) in a named hidden input. Try it in a React
client component at the root of this example.

```tsx
import { MarkdownField } from "./form/MarkdownField";

export function ArticleForm() {
  return (
    <form onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      console.log(JSON.stringify(data.get("content")));
    }}>
      <MarkdownField name="content" defaultValue={"## Draft\r\n\r\n- [ ] Send  [plan](./plan.md)  "} />
      <button type="submit">Save</button>
    </form>
  );
}
```

Check the task. Click **Review Markdown** and **Save**. Then choose **Back to editing**
and save again. Both console lines should show the same string, including the two
spaces at the end.

```json
"## Draft\r\n\r\n- [x] Send  [plan](./plan.md)  "
```

Review shows the source as plain text and keeps the editor mounted. A `readOnly`
field displays its source and participates in the form. A `disabled` field is omitted.
Use a new React `key` when switching records. The field reads `defaultValue` on mount.

This checks the string in the browser. The example logs sample text and sends
nothing. Remove logging for private documents. Check line endings again after
encoding and storage. Validate permissions and the submitted value on the server.

## Where did the extra carriage returns come from?

An LF file can look unchanged in the editor and still pick up a carriage return
before every newline. Run this in the browser console with sample text.

```js
const data = new FormData();
data.set("content", "Draft\nNext");
const multipart = await new Response(data).formData();
const json = await Response.json({ content: data.get("content") }).json();
console.log(JSON.stringify([data.get("content"), multipart.get("content"), json.content]));
```

In Chromium we got `["Draft\nNext","Draft\r\nNext","Draft\nNext"]`.
The first value came from the form. The second went through multipart encoding
and decoding. The third went through JSON. All three stayed in memory.
If your API accepts JSON, use the Markdown string as a JSON field and check
the stored copy against the original before promising an exact round trip.

## Run the browser test

Install the root dependencies with `npm ci --ignore-scripts`. Then reuse the
[existing Chromium setup](../.github/ready-editor/browser/package.json).
Run these commands from the repository root or the extracted React ZIP.

```sh
npm ci --prefix .github/ready-editor/browser --ignore-scripts --no-audit --no-fund
.github/ready-editor/browser/node_modules/.bin/playwright-core install --only-shell chromium
./node_modules/.bin/tsc -p form
node --test form/form.test.mjs
```

[The test](form.test.mjs) compares complete form entries after a checkbox edit,
a second submission, a reversal and a typed heading change. It also checks that
HTML-looking text stays literal. The browser only sees an in-memory build.
