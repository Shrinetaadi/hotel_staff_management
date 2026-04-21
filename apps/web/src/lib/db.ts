import { getDb as getDbFromPackage } from "@osm/db";

export function getDb() {
  return getDbFromPackage(process.env.DATABASE_URL);
}
