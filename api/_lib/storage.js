import { BlobServiceClient } from "@azure/storage-blob";
import { get as vercelGet, list as vercelList, put as vercelPut } from "@vercel/blob";
import { Readable } from "node:stream";

const DEFAULT_PROVIDER = "vercel";
const DEFAULT_AZURE_CONTAINER = "patientfinder-archive";

function getSetting(name) {
  return process.env[name] ?? process.env[`APPSETTING_${name}`];
}

function normalizePathname(pathname) {
  return String(pathname || "").replace(/^\/+/, "");
}

function getProvider() {
  return (getSetting("ARCHIVE_STORAGE_PROVIDER") || DEFAULT_PROVIDER).trim().toLowerCase();
}

function getAzureContainerClient() {
  const connectionString = getSetting("AZURE_STORAGE_CONNECTION_STRING");
  if (!connectionString) {
    throw new Error("Missing AZURE_STORAGE_CONNECTION_STRING");
  }

  const containerName = (getSetting("AZURE_STORAGE_CONTAINER") || DEFAULT_AZURE_CONTAINER).trim();
  const serviceClient = BlobServiceClient.fromConnectionString(connectionString);
  return serviceClient.getContainerClient(containerName);
}

async function readStreamToBuffer(stream) {
  if (!stream) return Buffer.alloc(0);

  const chunks = [];

  if (typeof stream.getReader === "function") {
    for await (const chunk of Readable.fromWeb(stream)) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return Buffer.concat(chunks);
}

export async function putJson(pathname, value, options = {}) {
  const normalizedPath = normalizePathname(pathname);
  const body = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  const contentType = options.contentType || "application/json";
  const provider = getProvider();

  if (provider === "azure") {
    const container = getAzureContainerClient();
    await container.createIfNotExists();

    const blockBlobClient = container.getBlockBlobClient(normalizedPath);
    await blockBlobClient.upload(body, Buffer.byteLength(body), {
      blobHTTPHeaders: { blobContentType: contentType },
      overwrite: options.allowOverwrite ?? true,
    });

    const properties = await blockBlobClient.getProperties();
    return {
      provider,
      pathname: normalizedPath,
      uploadedAt: properties.lastModified?.toISOString() ?? null,
    };
  }

  const result = await vercelPut(normalizedPath, body, {
    access: "private",
    contentType,
    addRandomSuffix: options.addRandomSuffix ?? false,
    allowOverwrite: options.allowOverwrite ?? true,
  });

  return {
    provider,
    pathname: result.pathname,
    uploadedAt: result.uploadedAt ?? null,
  };
}

export async function getJson(pathname) {
  const normalizedPath = normalizePathname(pathname);
  const provider = getProvider();

  if (provider === "azure") {
    const container = getAzureContainerClient();
    const blockBlobClient = container.getBlockBlobClient(normalizedPath);
    const exists = await blockBlobClient.exists();
    if (!exists) {
      return { statusCode: 404, pathname: normalizedPath, json: null, uploadedAt: null };
    }

    const download = await blockBlobClient.download();
    const buffer = await readStreamToBuffer(download.readableStreamBody);
    const properties = await blockBlobClient.getProperties();

    return {
      statusCode: 200,
      pathname: normalizedPath,
      json: JSON.parse(buffer.toString("utf8")),
      uploadedAt: properties.lastModified?.toISOString() ?? null,
    };
  }

  const result = await vercelGet(normalizedPath, { access: "private" });
  if (!result || result.statusCode !== 200) {
    return { statusCode: result?.statusCode ?? 404, pathname: normalizedPath, json: null, uploadedAt: null };
  }

  const buffer = await readStreamToBuffer(result.stream);
  return {
    statusCode: result.statusCode,
    pathname: normalizedPath,
    json: JSON.parse(buffer.toString("utf8")),
    uploadedAt: result.uploadedAt ?? null,
  };
}

export async function listJson(prefix) {
  const normalizedPrefix = normalizePathname(prefix);
  const provider = getProvider();

  if (provider === "azure") {
    const container = getAzureContainerClient();
    const blobs = [];

    for await (const blob of container.listBlobsFlat({ prefix: normalizedPrefix })) {
      blobs.push({
        pathname: blob.name,
        uploadedAt: blob.properties.lastModified?.toISOString() ?? null,
      });
    }

    return blobs;
  }

  const result = await vercelList({ prefix: normalizedPrefix });
  return result.blobs.map((blob) => ({
    pathname: blob.pathname,
    uploadedAt: blob.uploadedAt ?? null,
  }));
}

export function getStorageDebugInfo() {
  const provider = getProvider();

  if (provider === "azure") {
    return {
      provider,
      container: getSetting("AZURE_STORAGE_CONTAINER") || DEFAULT_AZURE_CONTAINER,
      hasConnectionString: Boolean(getSetting("AZURE_STORAGE_CONNECTION_STRING")),
    };
  }

  return {
    provider,
    hasVercelBlobToken: Boolean(getSetting("BLOB_READ_WRITE_TOKEN")),
    vercelEnv: process.env.VERCEL_ENV || null,
    vercelUrl: process.env.VERCEL_URL || null,
  };
}
