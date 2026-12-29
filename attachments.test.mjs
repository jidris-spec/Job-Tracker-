import test from "node:test";
import assert from "node:assert/strict";
import { attachmentPath, uploadAttachment, fetchAttachment } from "./src/api/attachments.mjs";

const origin = "https://example.supabase.co";
const legacy = origin + "/storage/v1/object/public/job-attachments/";
function mock(api) {
  return { storage: { from(bucket) {
    assert.equal(bucket, "job-attachments");
    return api;
  } } };
}

test("upload stores a random object name without personal details", async () => {
  const file = { name: "Example Applicant.DOCX" };
  let saved;
  const path = await uploadAttachment(mock({ upload(name, body) {
    assert.equal(body, file);
    saved = name;
    return { error: null };
  } }), file);
  assert.equal(path, saved);
  assert.match(path, /^[a-f0-9-]{36}\.docx$/);
});

test("old URLs and new names use the private download client", async () => {
  for (const ref of [legacy + "old%20cv.pdf", "old cv.pdf"]) {
    const client = mock({ download(path) {
      assert.equal(path, "old cv.pdf");
      return { data: "sample", error: null };
    } });
    assert.deepEqual(await fetchAttachment(client, ref, origin),
      { blob: "sample", extension: ".pdf" });
  }
});

test("invalid references are rejected", () => {
  for (const ref of ["../cv.pdf", "x.html", "https://other.invalid/file.pdf",
    origin + "/other/cv.pdf", legacy + "sub%2Fcv.pdf"]) {
    assert.throws(() => attachmentPath(ref, origin));
  }
});

test("storage errors are surfaced without a public fallback", async () => {
  const denied = () => ({ error: new Error("denied") });
  const client = mock({ download: denied, upload: denied });
  await assert.rejects(fetchAttachment(client, "cv.pdf", origin), /denied/);
  await assert.rejects(uploadAttachment(client, { name: "cv.pdf" }), /denied/);
});
