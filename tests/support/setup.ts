import { config } from "dotenv";

// Las pruebas usan su propia base de datos (DATABASE_URL_TEST) y almacenamiento local.
config({ path: ".env", quiet: true });
if (process.env.DATABASE_URL_TEST) process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
process.env.STORAGE_DRIVER = "local";
process.env.LOCAL_STORAGE_DIR = ".storage-test";
