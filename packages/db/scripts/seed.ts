import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { getDb, closeDb, users, allowedEmailDomains } from "../src/index";

async function main() {
  const db = getDb();
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "changeme123";
  const domain = email.split("@")[1];
  if (!domain) {
    throw new Error("Invalid SEED_ADMIN_EMAIL");
  }

  const [existing] = await db.select().from(users).where(eq(users.email, email));
  if (!existing) {
    const passwordHash = await bcrypt.hash(password, 10);
    await db.insert(users).values({
      email,
      passwordHash,
      name: "Super Admin",
      role: "super_admin",
    });
    console.log("Created super admin:", email);
  } else {
    console.log("Super admin already exists:", email);
  }

  const [dom] = await db
    .select()
    .from(allowedEmailDomains)
    .where(eq(allowedEmailDomains.domain, domain));
  if (!dom) {
    await db.insert(allowedEmailDomains).values({ domain });
    console.log("Allowed email domain:", domain);
  }

  await closeDb();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
