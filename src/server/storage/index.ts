import "server-only";
import path from "node:path";
import { LocalStorage } from "./local";
import { R2Storage } from "./r2";
import type { StorageProvider } from "./types";

let instance: StorageProvider | undefined;

/** Proveedor de almacenamiento según STORAGE_DRIVER. El resto del código no sabe cuál es. */
export function storage(): StorageProvider {
  if (instance) return instance;
  if (process.env.STORAGE_DRIVER === "r2") {
    instance = new R2Storage({
      accountId: required("R2_ACCOUNT_ID"),
      accessKeyId: required("R2_ACCESS_KEY_ID"),
      secretAccessKey: required("R2_SECRET_ACCESS_KEY"),
      originalsBucket: process.env.R2_ORIGINALS_BUCKET ?? "fotdrew-originals",
      publicBucket: process.env.R2_PUBLIC_BUCKET ?? "fotdrew-public",
    });
  } else {
    if (process.env.NODE_ENV === "production") throw new Error("El almacenamiento local no está permitido en producción");
    instance = localStorage();
  }
  return instance;
}

export function localStorage() {
  return new LocalStorage(
    path.resolve(process.env.LOCAL_STORAGE_DIR ?? ".storage"),
    process.env.BETTER_AUTH_SECRET ?? "dev-secret",
    (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  );
}

export function isLocalStorageEnabled() {
  return process.env.NODE_ENV !== "production" && process.env.STORAGE_DRIVER !== "r2";
}

function required(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Falta la variable de entorno ${name}`);
  return v;
}

/** Solo para pruebas: permite inyectar un proveedor falso. */
export function setStorageForTests(s: StorageProvider | undefined) {
  instance = s;
}
