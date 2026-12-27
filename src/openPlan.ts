// A host owns one session per open file. Storage must check the revision atomically.
type Version = { id: string; revision: string };
type Plan = Version & { text: string };
type Receipt = { status: "saved"; file: Plan } | { status: "conflict" };
type Write = (base: Version, text: string) => Promise<Receipt>;
type Result = "clean" | "conflict";

// In Unicode mode the range matches unpaired surrogates, leaving valid pairs intact.
function validKey(value: string) {
  return typeof value === "string" && value.length > 0 && !/[\0\uD800-\uDFFF]/u.test(value);
}

export function openPlan(opened: Plan, write: Write) {
  const { id } = opened;
  if (!validKey(id) || !validKey(opened.revision)) throw new TypeError("Invalid file or revision");
  let revision = opened.revision;
  let confirmed = opened.text;
  let draft = confirmed;
  let pending: Promise<Result> | undefined;
  let stopped: { status: "conflict" } | { status: "failed"; error: unknown } | undefined;

  async function drain(): Promise<Result> {
    try {
      while (draft !== confirmed) {
        const sent = draft;
        const receipt = await write({ id, revision }, sent);
        if (receipt.status === "conflict") {
          stopped = { status: "conflict" };
          return "conflict";
        }
        const file = receipt.file;
        if (receipt.status !== "saved" || file.id !== id || file.text !== sent ||
            !validKey(file.revision) || file.revision === revision) {
          throw new Error("Unexpected save receipt");
        }
        // Acknowledge only what we sent. The editor may already have a newer draft.
        revision = file.revision;
        confirmed = sent;
      }
      return "clean";
    } catch (error) {
      // The write may have committed. Keep editing possible, but require a fresh review.
      stopped = { status: "failed", error };
      throw error;
    } finally {
      pending = undefined;
    }
  }

  return {
    onSave(fileId: string, text: string) {
      if (fileId !== id) throw new Error("Edit belongs to a different file");
      draft = text;
    },
    get text() {
      return draft;
    },
    get dirty() {
      return !!stopped || !!pending || draft !== confirmed;
    },
    flush(): Promise<Result> {
      if (stopped?.status === "conflict") return Promise.resolve("conflict");
      if (stopped?.status === "failed") return Promise.reject(stopped.error);
      // Publish the in-flight promise before calling the host, even if it throws immediately.
      return pending ??= Promise.resolve().then(drain);
    },
  };
}
