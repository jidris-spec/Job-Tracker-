const bucket = "job-attachments";
const publicPrefix = "/storage/v1/object/public/" + bucket + "/";

// Older jobs store a full public URL. Never navigate to a stored URL.
export function attachmentPath(value, projectUrl) {
  let path = value;
  if (/^https?:\/\//i.test(value)) {
    const url = new URL(value);
    if (url.origin !== new URL(projectUrl).origin ||
        !url.pathname.startsWith(publicPrefix)) {
      throw new Error("Unexpected attachment location");
    }
    path = decodeURIComponent(url.pathname.slice(publicPrefix.length));
  }
  if (!path || /[\\/:?#\x00-\x1f]/.test(path) || !/\.(pdf|docx?)$/i.test(path)) {
    throw new Error("Invalid attachment reference");
  }
  return path;
}

export async function uploadAttachment(client, file) {
  const extension = file.name.match(/\.(pdf|docx?)$/i)?.[0];
  if (!extension) throw new Error("Choose a PDF, DOC or DOCX file.");
  const path = crypto.randomUUID() + extension.toLowerCase();
  const { error } = await client.storage.from(bucket).upload(path, file);
  if (error) throw error;
  return path;
}

export async function fetchAttachment(client, value, projectUrl) {
  const path = attachmentPath(value, projectUrl);
  const { data, error } = await client.storage.from(bucket).download(path);
  if (error) throw error;
  return { blob: data, extension: path.slice(path.lastIndexOf(".")) };
}
